import { Button, Panel, PastIcon, SkipToEndIcon } from "@/shared/ui";

import { useIsWide } from "../ui/use-is-wide";
import { CURSOR_STATUS } from "./cursor-status-kind";
import { PANEL_HEADINGS } from "./panel-headings";

/** Says that the moment's picture has been refused and is still asked for, and offers the way back to live. */
export const WaitingPanel = ({ onBackToLive }: { readonly onBackToLive: () => void }) => {
    const size = useIsWide() ? "regular" : "touch";
    const handleClick = () => {
        onBackToLive();
    };

    return (
        <Panel
            look="history"
            eyebrow="No answer yet"
            icon={<PastIcon className="size-3.5" />}
            heading={PANEL_HEADINGS[CURSOR_STATUS.WAITING]}
            actions={
                <Button variant="warm" size={size} onClick={handleClick}>
                    <SkipToEndIcon />
                    Back to live
                </Button>
            }
        >
            <p>
                The latest minutes can take a while to arrive, and after a restart of the server several minutes. The
                page keeps trying.
            </p>
        </Panel>
    );
};
