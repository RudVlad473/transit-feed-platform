import { WarningIcon } from "@/shared/ui";

/** Says that the map's positions are old. */
export const StalenessBanner = ({ isUp }: { readonly isUp: boolean }) => (
    // Stays mounted and only its text comes and goes, so a screen reader announces the change. No seconds in it.
    <div role="alert" className="w-full text-body wide:w-100">
        {isUp ? (
            <p className="flex animate-rise items-center gap-2.5 rounded-panel bg-stale px-3 py-2.5 font-semibold text-stale-ink shadow-banner wide:h-9 wide:justify-center wide:py-0">
                <WarningIcon />
                Data is stale: the map shows the last positions
            </p>
        ) : null}
    </div>
);
