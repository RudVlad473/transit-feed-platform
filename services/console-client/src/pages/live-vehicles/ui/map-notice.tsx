import { clsx } from "clsx";

import { MapOffIcon, Panel, type PanelProps } from "@/shared/ui";

/** The panel that stands where the map would be, clear of what the overlay holds around it. */
export const MapNotice = ({
    hasTimeBelow,
    ...props
}: Pick<PanelProps, "children" | "role" | "actions"> & {
    /** Whether the overlay's time place is taken, which the panel then stays above. */
    readonly hasTimeBelow: boolean;
}) => (
    <div
        className={clsx(
            "absolute inset-x-4 flex items-center justify-center wide:inset-0",
            hasTimeBelow ? "top-50 bottom-80.5" : "top-37.5 bottom-15",
        )}
    >
        <Panel {...props} look="notice" heading="Map unavailable" icon={<MapOffIcon className="size-6" />} />
    </div>
);
