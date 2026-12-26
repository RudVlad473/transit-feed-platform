import { useShallow } from "zustand/react/shallow";

import { Button } from "@/shared/ui";

import { getServerNowMs } from "../latency/server-clock-store";
import { CURSOR_KIND } from "./cursor-kind";
import { CURSOR_STEPS } from "./cursor-steps";
import { useCursorStore } from "./cursor-store";

export const StepButtons = () => {
    const { targetKind, stepBy, returnToLive } = useCursorStore(
        useShallow((state) => ({
            targetKind: state.target.kind,
            stepBy: state.stepBy,
            returnToLive: state.returnToLive,
        })),
    );

    const handleStep = (stepMs: number) => {
        stepBy(stepMs, getServerNowMs());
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
                    aria-label={step.name}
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
                    aria-label={step.name}
                    disabled={targetKind === CURSOR_KIND.LIVE}
                    onClick={() => {
                        handleStep(step.stepMs);
                    }}
                >
                    {step.label}
                </Button>
            ))}

            <Button variant="warm" className="ml-4" onClick={handleLiveClick}>
                Back to live
            </Button>
        </div>
    );
};
