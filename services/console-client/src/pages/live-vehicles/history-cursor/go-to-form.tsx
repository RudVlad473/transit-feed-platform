import { isEqual } from "es-toolkit";
import { useState } from "react";

import { Button, Select, TimeField } from "@/shared/ui";

import { useIsWide } from "../ui/use-is-wide";
import { CURSOR_KIND, type CursorTarget } from "./cursor-kind";
import { CURSOR_MOVE } from "./cursor-move-kind";
import { useCursorStore } from "./cursor-store";
import { formatHelsinkiLocalTime } from "./format-helsinki-time";
import { createDayOptions } from "./helsinki-days";
import { usePresentDate } from "./use-present-time";

export type GoToFormProps = {
    readonly readNowMs: () => number;
    /** The form moved the cursor. */
    readonly onDone: () => void;
};

type Fields = { readonly date: string; readonly time: string };

/** The day and time a cursor target stands at; `nowMs` stands in for the present while it is live. */
const toFields = (target: CursorTarget, nowMs: number): Fields => {
    const atMs = target.kind === CURSOR_KIND.PAST && "atMs" in target ? target.atMs : nowMs;
    const localTime = "localTime" in target ? target.localTime : formatHelsinkiLocalTime(atMs);
    const [date = "", time = ""] = localTime.split("T");
    return { date, time };
};

/**
 * Takes the cursor to a day and a Helsinki time. The fields start from the cursor's own and follow it, except over an
 * edit, which stays until the cursor moves. While live they hold the moment it became live: a field that changed each
 * second could not be typed in.
 */
export const GoToForm = ({ readNowMs, onDone }: GoToFormProps) => {
    const size = useIsWide() ? "regular" : "touch";
    const target = useCursorStore((state) => state.target);
    const move = useCursorStore((state) => state.move);
    const today = usePresentDate(readNowMs);
    const [form, setForm] = useState(() => ({ target, fields: toFields(target, readNowMs()) }));
    if (form.target !== target) {
        const next = toFields(target, readNowMs());
        // The answer to a typed time replaces the target and leaves the cursor where it is: an edit stays.
        const isSameMoment = isEqual(next, toFields(form.target, readNowMs()));
        setForm({ target, fields: isSameMoment ? form.fields : next });
    }
    const { date, time } = form.fields;

    const edit = (fields: Partial<Fields>) => {
        setForm({ target, fields: { ...form.fields, ...fields } });
    };
    const handleDayChange = (next: string) => {
        edit({ date: next });
    };
    const handleTimeChange = (next: string) => {
        edit({ time: next });
    };
    const handleSubmit = () => {
        if (time === "") {
            return;
        }
        move({ kind: CURSOR_MOVE.LOCAL_TIME, date, time }, readNowMs());
        onDone();
    };

    return (
        <div role="group" aria-label="Go to" className="flex items-center gap-2">
            {/* The phone shows the fields alone; the group keeps the name. */}
            <span aria-hidden="true" className="hidden text-label whitespace-nowrap text-ink-muted wide:inline">
                Go to
            </span>

            {/* No hidden overflow: it would cut off the focus ring of a cell. */}
            <div className="flex flex-1 items-stretch gap-px rounded-control border border-cell-line bg-cell-line wide:flex-none">
                <Select
                    label="Day"
                    // Noon by UTC of a Helsinki date is that same date there.
                    options={createDayOptions(Date.parse(`${today}T12:00:00Z`))}
                    value={date}
                    onValueChange={handleDayChange}
                    size={size}
                    // A finger's parts share the row's width.
                    className="min-w-0 flex-1 wide:w-30 wide:flex-none"
                />

                <TimeField
                    label="Time, Helsinki"
                    value={time}
                    onValueChange={handleTimeChange}
                    onSubmit={handleSubmit}
                    size={size}
                    className="w-36"
                />

                <Button
                    variant="cell"
                    size={size}
                    className="w-14 wide:h-8.5 wide:w-12"
                    onClick={() => {
                        handleSubmit();
                    }}
                >
                    Go
                </Button>
            </div>
        </div>
    );
};
