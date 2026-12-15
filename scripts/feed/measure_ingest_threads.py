"""Show what the ingest process is doing during a Stage age stall, window by window.

Per WINDOW seconds it prints: the Stage age at ingest of the reports in that window (ingest_time -
event_time, from the console SSE stream), the unread bytes on the ingest process's MQTT socket
(peak), the ingest cgroup's CPU use and throttled share, the MAIN thread's own scheduler state
(share of samples in R running, S sleeping, D uninterruptible) and its CPU / run-queue
delay, and the host's memory, io and cpu pressure-stall time in the window (PSI totals, in
percent of the window). Read-only: /proc, /sys/fs/cgroup, one HTTP GET.

It reads this host's /proc and the Stage age of a live feed, so it runs on the host the cluster runs
on, against a live feed. The nonprod cluster on netcup-hsl carries one only while the flag
`live-feed` is on, and from the developer's machine the ingest's process is not in /proc.

usage: mise run feed:measure-ingest-threads TOTAL_SECONDS [WINDOW_SECONDS]
       python -I scripts/feed/measure_ingest_threads.py TOTAL_SECONDS [WINDOW_SECONDS]
Run it beside measure_stage_age.py at a busy hour (07:00-09:00 or 15:30-17:00 Helsinki).
"""

import glob
import http.client
import json
import statistics
import sys
import time
import tomllib
from collections import Counter
from datetime import datetime
from pathlib import Path

MQTT_PORT_HEX = "075B"  # 1883


def seconds(value: str) -> float:
    return datetime.fromisoformat(value.replace("Z", "+00:00")).timestamp()


def ingest_pid() -> int | None:
    for path in glob.glob("/proc/[0-9]*/cmdline"):
        try:
            with open(path, "rb") as f:
                if b"hfp_feed_ingest" in f.read():
                    return int(path.split("/")[2])
        except OSError:
            continue
    return None


def cgroup_stat(pid: int) -> dict[str, int]:
    with open(f"/proc/{pid}/cgroup") as f:
        rel = f.read().strip().split(":", 2)[2]
    out = {}
    with open(f"/sys/fs/cgroup{rel}/cpu.stat") as f:
        for line in f:
            k, v = line.split()
            out[k] = int(v)
    return out


def main_state(pid: int) -> str:
    try:
        with open(f"/proc/{pid}/task/{pid}/stat") as f:
            return f.read().rsplit(")", 1)[1].split()[0]
    except OSError:
        return "?"


def main_sched(pid: int) -> tuple[int, int]:
    with open(f"/proc/{pid}/task/{pid}/schedstat") as f:
        cpu_ns, delay_ns, _ = f.read().split()
    return int(cpu_ns), int(delay_ns)


def psi_total_us(name: str) -> tuple[int, int]:
    """(some total, full total) in microseconds."""
    some = full = 0
    with open(f"/proc/pressure/{name}") as f:
        for line in f:
            kind, *rest = line.split()
            total = int(dict(p.split("=") for p in rest)["total"])
            if kind == "some":
                some = total
            else:
                full = total
    return some, full


def mqtt_rx_queue(pid: int) -> int:
    try:
        with open(f"/proc/{pid}/net/tcp") as f:
            next(f)
            for line in f:
                cols = line.split()
                if cols[2].endswith(":" + MQTT_PORT_HEX) and cols[3] == "01":
                    return int(cols[4].split(":")[1], 16)
    except OSError:
        pass
    return 0


def snapshot(pid: int) -> dict:
    return {
        "cg": cgroup_stat(pid),
        "sched": main_sched(pid),
        "mem": psi_total_us("memory"),
        "io": psi_total_us("io"),
        "cpu": psi_total_us("cpu"),
        "t": time.time(),
    }


def load_console_port() -> int:
    settings_file = Path(__file__).resolve().parents[2] / "project.toml"
    settings = tomllib.loads(settings_file.read_text(encoding="utf-8"))
    return int(settings["nonprod"]["console_port"])


def main() -> None:
    total = float(sys.argv[1])
    window = float(sys.argv[2]) if len(sys.argv) > 2 else 5.0
    conn = http.client.HTTPConnection("127.0.0.1", load_console_port(), timeout=60)
    conn.request("GET", "/api/v1/vehicle-positions/stream")
    resp = conn.getresponse()
    start = time.time()
    pid = ingest_pid()
    if pid is None:
        print("no hfp-feed-ingest process found on this host", flush=True)
        return
    prev = snapshot(pid)
    stage_ages: list[float] = []
    states: Counter[str] = Counter()
    rx_peak = 0
    last_sample = 0.0
    print(
        "utc     n/s  med_age p90_age max_age  load1 cores thr%  |"
        " main thr: R% S% D%  cpu_s delay_s | rxq_max_B |"
        " PSI% of window: mem some/full  io some/full  cpu some",
        flush=True,
    )
    while time.time() - start < total:
        raw = resp.readline()
        if not raw:
            print("stream closed", flush=True)
            break
        if raw.startswith(b"data: {") and b'"event_time"' in raw:
            d = json.loads(raw[6:])
            stage_ages.append(seconds(d["ingest_time"]) - seconds(d["event_time"]))
        now = time.time()
        if now - last_sample >= 0.02:
            last_sample = now
            states[main_state(pid)] += 1
            rx_peak = max(rx_peak, mqtt_rx_queue(pid))
        if now - prev["t"] >= window:
            if ingest_pid() != pid:
                stamp = time.strftime("%H:%M:%S", time.gmtime(now))
                print(f"{stamp} ingest process changed (container restarted)", flush=True)
                break
            cur = snapshot(pid)
            dt = cur["t"] - prev["t"]
            cores = (cur["cg"]["usage_usec"] - prev["cg"]["usage_usec"]) / 1e6 / dt
            periods = cur["cg"]["nr_periods"] - prev["cg"]["nr_periods"]
            thr = (
                (cur["cg"]["nr_throttled"] - prev["cg"]["nr_throttled"]) / periods * 100
                if periods
                else 0.0
            )
            n = sum(states.values()) or 1
            cpu_s = (cur["sched"][0] - prev["sched"][0]) / 1e9
            delay_s = (cur["sched"][1] - prev["sched"][1]) / 1e9
            with open("/proc/loadavg") as f:
                load1 = f.read().split()[0]

            psi = {
                (kind, idx): (cur[kind][idx] - prev[kind][idx]) / 1e6 / dt * 100
                for kind in ("mem", "io", "cpu")
                for idx in (0, 1)
            }

            if stage_ages:
                q = (
                    statistics.quantiles(stage_ages, n=10)
                    if len(stage_ages) >= 10
                    else [max(stage_ages)] * 9
                )
                stage_age_text = (
                    f"{statistics.median(stage_ages):7.2f} {q[8]:7.2f} {max(stage_ages):7.2f}"
                )
            else:
                stage_age_text = "    n/a     n/a     n/a"
            stamp = time.strftime("%H:%M:%S", time.gmtime(now))
            r, s, d_state = (states[k] / n * 100 for k in ("R", "S", "D"))
            print(
                f"{stamp} {len(stage_ages) / dt:5.0f} {stage_age_text}"
                f" {load1:>6} {cores:5.2f} {thr:4.0f}  |"
                f"  {r:3.0f} {s:3.0f} {d_state:3.0f} {cpu_s:6.2f} {delay_s:6.2f} |"
                f" {rx_peak:8d} | {psi['mem', 0]:5.0f} {psi['mem', 1]:5.0f}"
                f"  {psi['io', 0]:5.0f} {psi['io', 1]:5.0f}  {psi['cpu', 0]:5.0f}",
                flush=True,
            )
            prev = cur
            stage_ages = []
            states = Counter()
            rx_peak = 0


if __name__ == "__main__":
    main()
