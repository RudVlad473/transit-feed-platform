import { Select as BaseSelect } from "@base-ui/react/select";
import { isNil } from "es-toolkit";

import { cellFieldClasses } from "../cell-field-classes";
import { ChevronIcon } from "../icons/chevron-icon";
import { resolveClasses } from "../resolve-classes";

export type SelectProps = {
    /** The select's accessible name. */
    readonly label: string;
    readonly options: readonly { readonly value: string; readonly label: string }[];
    readonly value: string;
    readonly onValueChange: (value: string) => void;
    readonly size?: "regular" | "touch";
    readonly className?: string;
};

export const Select = ({ label, options, value, onValueChange, size = "regular", className }: SelectProps) => {
    const handleValueChange = (next: string | null) => {
        // Base UI's null is "nothing chosen", which no option here stands for.
        if (!isNil(next)) {
            onValueChange(next);
        }
    };

    return (
        <BaseSelect.Root items={options} value={value} onValueChange={handleValueChange}>
            <BaseSelect.Trigger
                aria-label={label}
                className={resolveClasses(
                    cellFieldClasses({ size }),
                    "inline-flex cursor-pointer items-center justify-between gap-2 whitespace-nowrap",
                    className,
                )}
            >
                <BaseSelect.Value />

                <BaseSelect.Icon>
                    <ChevronIcon className="text-ink-muted" />
                </BaseSelect.Icon>
            </BaseSelect.Trigger>

            {/* Drawn in the body, so that no parent of the button clips the list. */}
            <BaseSelect.Portal>
                <BaseSelect.Positioner sideOffset={4} alignItemWithTrigger={false} className="z-20">
                    <BaseSelect.Popup className="max-h-(--available-height) min-w-(--anchor-width) overflow-y-auto rounded-control border border-cell-line bg-notice py-1 font-serif text-body text-ink">
                        {options.map((option) => (
                            <BaseSelect.Item
                                key={option.value}
                                value={option.value}
                                className={resolveClasses(
                                    "flex cursor-pointer items-center px-3 whitespace-nowrap focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ink-strong data-highlighted:bg-control-hover data-selected:font-semibold data-selected:text-past",
                                    size === "touch" ? "h-11" : "h-8.5",
                                )}
                            >
                                <BaseSelect.ItemText>{option.label}</BaseSelect.ItemText>
                            </BaseSelect.Item>
                        ))}
                    </BaseSelect.Popup>
                </BaseSelect.Positioner>
            </BaseSelect.Portal>
        </BaseSelect.Root>
    );
};
