import { describe, expect, it } from "vitest";

import { createSnapshotUrl } from "./create-snapshot-url";

describe("createSnapshotUrl", () => {
    it.each([
        ["an instant as at, in UTC", { atMs: 1796969700000 }, "at=2026-12-11T06%3A15%3A00.000Z"],
        [
            "a typed day and time as local_time",
            { localTime: "2026-12-11T08:15:00" },
            "local_time=2026-12-11T08%3A15%3A00",
        ],
    ])("asks for %s", (_name, moment, query) => {
        const url = createSnapshotUrl(moment);

        expect(url).toBe(`http://127.0.0.1:18473/api/v1/snapshots:lookup?${query}`);
    });
});
