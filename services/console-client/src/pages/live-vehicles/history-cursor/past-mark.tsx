import { PastIcon } from "@/shared/ui";

import { CURSOR_KIND } from "./cursor-kind";
import { useCursorStore } from "./cursor-store";
import { readTypedInstant } from "./format-helsinki-time";
import { PastDistance } from "./past-distance";
import { isUnanswered } from "./resolve-cursor-status";
import { useCursorStatus } from "./use-cursor-status";

/* eslint-disable react/jsx-newline -- Prettier removes the blank line between the spans of one sentence again */
/** Says at the top of the page that the map shows the past, and how far back. Nothing while live. */
export const PastMark = ({ readNowMs }: { readonly readNowMs: () => number }) => {
    const target = useCursorStore((state) => state.target);
    const status = useCursorStatus();
    if (target.kind === CURSOR_KIND.LIVE) {
        return null;
    }

    return (
        <div className="flex w-full flex-col items-center gap-1 text-center text-shadow-over-map">
            <p className="flex items-center justify-center gap-1.5 text-caption font-semibold tracking-eyebrow text-past uppercase wide:gap-2">
                <PastIcon className="size-3 wide:size-3.5" />

                <span>
                    Viewing the past <span className="text-past-dim">·</span>{" "}
                    <span className="font-medium">Helsinki time</span>
                </span>
            </p>

            <PastDistance
                readNowMs={readNowMs}
                atMs={"atMs" in target ? target.atMs : readTypedInstant(target.localTime)}
                isLoading={isUnanswered(status)}
            />
        </div>
    );
};
