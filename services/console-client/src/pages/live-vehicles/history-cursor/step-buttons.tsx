import { useShallow } from "zustand/react/shallow";

import { Button } from "@/shared/ui";

import { CURSOR_KIND } from "./cursor-kind";
import { CURSOR_MOVE } from "./cursor-move-kind";
import { CURSOR_STEPS } from "./cursor-steps";
import { useCursorStore } from "./cursor-store";

export type StepButtonsProps = {
    readonly readNowMs: () => number;
    /** A step forward reached the present, and the button that took it is disabled. */
    readonly onLiveReached: () => void;
};

// A finger's cells share the row's width; a pointer's are as wide as their words.
const CELL_CLASSES =
    "h-10.5 min-w-0 flex-1 px-0 tabular-nums first:rounded-l-mark last:rounded-r-mark " +
    "wide:h-8.5 wide:min-w-14 wide:flex-none wide:px-3";

/** The cursor's steps back and forward, as one row of cells. */
export const StepButtons = ({ readNowMs, onLiveReached }: StepButtonsProps) => {
    const { targetKind, move } = useCursorStore(
        useShallow((state) => ({ targetKind: state.target.kind, move: state.move })),
    );

    const handleStep = (stepMs: number) => {
        move({ kind: CURSOR_MOVE.STEP, stepMs }, readNowMs());
    };
    const handleStepForward = (stepMs: number) => {
        handleStep(stepMs);
        if (useCursorStore.getState().target.kind === CURSOR_KIND.LIVE) {
            onLiveReached();
        }
    };

    return (
        <div
            role="group"
            aria-label="Step time"
            // No hidden overflow: it would cut off the focus ring of a cell.
            className="flex items-stretch gap-px rounded-control border border-cell-line bg-cell-line"
        >
            {CURSOR_STEPS.BACK.map((step) => (
                <Button
                    key={step.name}
                    variant="cell"
                    className={CELL_CLASSES}
                    // The name ends with what the button shows, so that voice control finds it (WCAG 2.5.3).
                    aria-label={`${step.name}, ${step.label}`}
                    onClick={() => {
                        handleStep(step.stepMs);
                    }}
                >
                    {step.label}
                </Button>
            ))}

            <span aria-hidden="true" className="w-0.5 bg-cell-divider" />

            {CURSOR_STEPS.FORWARD.map((step) => (
                <Button
                    key={step.name}
                    variant="cell"
                    className={CELL_CLASSES}
                    aria-label={`${step.name}, ${step.label}`}
                    disabled={targetKind === CURSOR_KIND.LIVE}
                    onClick={() => {
                        handleStepForward(step.stepMs);
                    }}
                >
                    {step.label}
                </Button>
            ))}
        </div>
    );
};
