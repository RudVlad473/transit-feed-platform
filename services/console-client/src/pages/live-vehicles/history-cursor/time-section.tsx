import { type ReactNode, type RefObject, useRef, useState } from "react";

import { useIsWide } from "../ui/use-is-wide";
import type { CursorTarget } from "./cursor-kind";
import { GoToForm } from "./go-to-form";
import { LiveButton } from "./live-button";
import { StepButtons } from "./step-buttons";
import { TimeReadout } from "./time-readout";
import { TimeTrack } from "./time-track";

export type TimeSectionProps = {
    readonly readNowMs: () => number;
    /** What stands over the track: the vehicles' legend at the left, the trail's length at the right. */
    readonly legend: ReactNode;
    readonly trail: ReactNode;
    /** The track's input, so that what stands outside the section can hand the focus to it. */
    readonly trackRef: RefObject<HTMLInputElement | null>;
};

// A stable function, so that it takes the focus when the form appears and not on each render.
const focusFirstControl = (element: HTMLElement | null) => {
    element?.querySelector("button")?.focus();
};

/** The bottom of the page: what the vehicles' marks mean, and everything that moves the time cursor. */
export const TimeSection = ({ readNowMs, legend, trail, trackRef }: TimeSectionProps) => {
    const isWide = useIsWide();
    // Kept here because the readout follows the drag as the track does.
    const [draggedTarget, setDraggedTarget] = useState<CursorTarget | null>(null);
    const [isGoToOpen, setIsGoToOpen] = useState(false);
    const readoutRef = useRef<HTMLButtonElement>(null);

    const handleDrag = (target: CursorTarget | null) => {
        setDraggedTarget(target);
    };
    // The button that was pressed is disabled now; the focus goes to the track rather than being lost.
    const handleLiveShown = () => {
        trackRef.current?.focus();
    };
    const handleGoToToggle = () => {
        setIsGoToOpen(!isGoToOpen);
    };
    const handlePhoneGoToDone = () => {
        setIsGoToOpen(false);
        readoutRef.current?.focus();
    };

    const steps = <StepButtons readNowMs={readNowMs} onLiveReached={handleLiveShown} />;
    const live = <LiveButton onReturned={handleLiveShown} />;

    return (
        <section aria-label="Time" className="flex w-full flex-col text-label text-ink">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-shadow-over-map wide:gap-x-4">
                {legend}

                <div className="ml-auto">{trail}</div>
            </div>

            <div className="mt-0.5 wide:mt-3">
                <TimeTrack
                    readNowMs={readNowMs}
                    draggedTarget={draggedTarget}
                    onDrag={handleDrag}
                    inputRef={trackRef}
                />
            </div>

            {isWide ? (
                <div className="mt-3 flex items-center gap-4">
                    {/* The two outer parts share what the steps leave, so the steps stand in the middle. */}
                    <div className="flex flex-1 text-shadow-over-map">
                        <TimeReadout readNowMs={readNowMs} draggedTarget={draggedTarget} />
                    </div>

                    {steps}

                    <div className="flex flex-1 items-center justify-end gap-4">
                        <GoToForm readNowMs={readNowMs} onDone={() => null} />

                        {live}
                    </div>
                </div>
            ) : (
                <div className="mt-2 flex flex-col gap-2">
                    <div className="flex items-center gap-2">
                        <TimeReadout
                            readNowMs={readNowMs}
                            draggedTarget={draggedTarget}
                            goTo={{ isOpen: isGoToOpen, onToggle: handleGoToToggle }}
                            buttonRef={readoutRef}
                        />

                        {live}
                    </div>

                    {isGoToOpen ? (
                        <div ref={focusFirstControl} className="animate-rise">
                            <GoToForm readNowMs={readNowMs} onDone={handlePhoneGoToDone} />
                        </div>
                    ) : (
                        steps
                    )}
                </div>
            )}
        </section>
    );
};
