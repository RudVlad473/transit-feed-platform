import { clsx } from "clsx";
import { isNil } from "es-toolkit";
import type { Ref } from "react";

import { Button, ChevronIcon, resolveClasses } from "@/shared/ui";

import { CURSOR_KIND, type CursorTarget } from "./cursor-kind";
import { useCursorStore } from "./cursor-store";
import { formatCursorMoment } from "./format-cursor-moment";
import { isUnanswered } from "./resolve-cursor-status";
import { useCursorStatus } from "./use-cursor-status";
import { usePresentTime } from "./use-present-time";

export type TimeReadoutProps = {
    readonly readNowMs: () => number;
    /** Where a drag of the track has got to, shown before it is asked for; null while there is none. */
    readonly draggedTarget: CursorTarget | null;
    /** The phone's: the readout is the button that opens "Go to". Without it, the readout is text. */
    readonly goTo?: { readonly isOpen: boolean; readonly onToggle: () => void };
    /** For moving the focus to that button. */
    readonly buttonRef?: Ref<HTMLButtonElement>;
};

/** The moment the cursor is at, the present while live. */
export const TimeReadout = ({ readNowMs, draggedTarget, goTo, buttonRef }: TimeReadoutProps) => {
    const target = useCursorStore((state) => state.target);
    const presentMs = usePresentTime(readNowMs);
    const shown = draggedTarget ?? target;
    const isLive = shown.kind === CURSOR_KIND.LIVE;
    const moment = formatCursorMoment(shown, presentMs);
    // A moment under a drag has not been asked for, so nothing of it is loading.
    const isSkeleton = isUnanswered(useCursorStatus()) && isNil(draggedTarget);

    if (isNil(goTo)) {
        return (
            <span
                className={clsx(
                    "text-readout font-medium whitespace-nowrap tabular-nums",
                    isSkeleton && "animate-skeleton",
                )}
            >
                {moment}
            </span>
        );
    }
    return (
        <Button
            {...(isNil(buttonRef) ? {} : { ref: buttonRef })}
            size="touch"
            aria-expanded={goTo.isOpen}
            aria-label={`${isLive ? "Live," : "Showing"} ${moment}. Go to a time`}
            className="min-w-0 flex-1 justify-start whitespace-nowrap tabular-nums"
            onClick={() => {
                goTo.onToggle();
            }}
        >
            <span className={clsx(!isLive && "text-past-text", isSkeleton && "animate-skeleton")}>{moment}</span>

            <ChevronIcon className={resolveClasses("ml-auto shrink-0 text-ink-muted", goTo.isOpen && "rotate-180")} />
        </Button>
    );
};
