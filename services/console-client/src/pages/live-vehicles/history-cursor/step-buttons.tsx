import { useShallow } from "zustand/react/shallow";

import { Button } from "@/shared/ui";

import { getServerNowMs } from "../latency/server-clock-store";
import { CURSOR_KIND } from "./cursor-kind";
import { CURSOR_MOVE } from "./cursor-move-kind";
import { CURSOR_STEPS } from "./cursor-steps";
import { useCursorStore } from "./cursor-store";

export type StepButtonsProps = {
    readonly readNowMs: () => number;
    /** A step forward reached the present, and the button that took it is disabled. */
    readonly onLiveReached: () => void;
    readonly size?: "regular" | "touch";
};

export const StepButtons = (_props: Partial<StepButtonsProps>) => {
    const { targetKind, move, returnToLive } = useCursorStore(
        useShallow((state) => ({
            targetKind: state.target.kind,
            move: state.move,
            returnToLive: state.returnToLive,
        })),
    );

    const handleStep = (stepMs: number) => {
        move({ kind: CURSOR_MOVE.STEP, stepMs }, getServerNowMs());
    };
    const handleLiveClick = () => {
        returnToLive();
    };

    return (
        <div className="flex flex-wrap gap-px">
            {CURSOR_STEPS.BACK.map((step) => (
                <Button
                    key={step.name}
                    variant="cell"
                    // The name ends with what the button shows, so that voice control finds it (WCAG 2.5.3).
                    aria-label={`${step.name}, ${step.label}`}
                    onClick={() => {
                        handleStep(step.stepMs);
                    }}
                >
                    {step.label}
                </Button>
            ))}

            {CURSOR_STEPS.FORWARD.map((step) => (
                <Button
                    key={step.name}
                    variant="cell"
                    aria-label={`${step.name}, ${step.label}`}
                    disabled={targetKind === CURSOR_KIND.LIVE}
                    onClick={() => {
                        handleStep(step.stepMs);
                    }}
                >
                    {step.label}
                </Button>
            ))}

            {targetKind === CURSOR_KIND.PAST && (
                <Button variant="warm" className="ml-4" onClick={handleLiveClick}>
                    Back to live
                </Button>
            )}
        </div>
    );
};
