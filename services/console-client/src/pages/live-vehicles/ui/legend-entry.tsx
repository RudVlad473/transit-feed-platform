import { resolveClasses } from "@/shared/ui";

export const LegendEntry = ({ label, swatch }: { readonly label: string; readonly swatch: string }) => (
    <li className="flex items-center gap-2 leading-6 capitalize">
        <span aria-hidden="true" className={resolveClasses("h-1 w-5 rounded-full", swatch)} />

        {label}
    </li>
);
