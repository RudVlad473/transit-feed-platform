import { Button, resolveClasses, SkipToEndIcon } from "@/shared/ui";

import { useIsWide } from "../ui/use-is-wide";
import { CURSOR_KIND } from "./cursor-kind";
import { useCursorStore } from "./cursor-store";

/** Says the page is live, or is the way back to it from a past moment. */
export const LiveButton = ({
    onReturned,
}: {
    /** The button that was pressed is disabled from now on. */
    readonly onReturned: () => void;
}) => {
    const size = useIsWide() ? "regular" : "touch";
    const kind = useCursorStore((state) => state.target.kind);
    const returnToLive = useCursorStore((state) => state.returnToLive);
    const isLive = kind === CURSOR_KIND.LIVE;

    const handleClick = () => {
        returnToLive();
        onReturned();
    };

    return (
        <Button
            variant={isLive ? "outline" : "warm"}
            size={size}
            disabled={isLive}
            // One width, so that nothing beside it moves when it changes.
            className={resolveClasses(
                "w-32",
                isLive ? "bg-transparent text-ink-dim disabled:opacity-100" : "animate-rise",
            )}
            onClick={handleClick}
        >
            <SkipToEndIcon />

            {isLive ? "Live" : "Back to live"}
        </Button>
    );
};
