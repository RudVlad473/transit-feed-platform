type Rgb = readonly [number, number, number];

const formatCssColour = ([red, green, blue]: Rgb): string =>
    `rgb(${red.toString()} ${green.toString()} ${blue.toString()})`;

export const LegendEntry = ({ label, colour }: { readonly label: string; readonly colour: Rgb }) => (
    <li className="flex items-center gap-2 leading-6 capitalize">
        <span
            aria-hidden="true"
            className="h-1 w-5 rounded-full"
            style={{ backgroundColor: formatCssColour(colour) }}
        />

        {label}
    </li>
);
