import { useRef } from "react";

import { CursorAnnouncement } from "./cursor-announcement";
import { PastPanel } from "./past-panel";
import { TimeSection } from "./time-section";

// Fri 11 Dec 2026, 14:32:07 in Helsinki, which the stories of the panels take as the present.
const PRESENT_MS = Date.parse("2026-12-11T14:32:07+02:00");

const readPresentMs = () => PRESENT_MS;

/**
 * What the panels' stories show: the panel's place over the whole window, what a screen reader is told, and the time
 * section that a panel's button hands the focus to, as on the page.
 */
export const PastPanelStoryDemo = () => {
    const trackRef = useRef<HTMLInputElement>(null);

    return (
        <div className="fixed inset-0 bg-canvas">
            <PastPanel
                readNowMs={readPresentMs}
                onMoved={() => {
                    trackRef.current?.focus();
                }}
            />

            <CursorAnnouncement />

            <div className="absolute inset-x-4 bottom-4">
                <TimeSection readNowMs={readPresentMs} legend={null} trail={null} trackRef={trackRef} />
            </div>
        </div>
    );
};
