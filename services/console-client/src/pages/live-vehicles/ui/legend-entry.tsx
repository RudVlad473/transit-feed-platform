import { ChipSwatch, resolveClasses } from "@/shared/ui";

export const LegendEntry = ({ label, swatch }: { readonly label: string; readonly swatch: string }) => (
    <li className="flex items-center gap-1.25 wide:gap-1.5">
        <ChipSwatch className={resolveClasses("w-3 wide:w-3.5", swatch)} />

        {label}
    </li>
);
