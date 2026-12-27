import { expect } from "storybook/test";

import preview from "#.storybook/preview";

/*
 * IBM Plex Serif's capital height is 698 of 1000 units (its OS/2 table), so at 100 px a capital's middle stands
 * 34.9 px above the baseline.
 */
const CAPITAL_MIDDLE_PX = 34.9;

const WEIGHTS = [
    { weight: "400", className: "font-normal" },
    { weight: "500", className: "font-medium" },
    { weight: "600", className: "font-semibold" },
] as const;

/* Large, so that the browser's rounding of the metrics to whole pixels is small beside what is measured. */
const Lines = () => (
    <div className="leading-none" style={{ fontSize: 100 }}>
        {WEIGHTS.map(({ weight, className }) => (
            <p key={weight} data-testid={weight} className={className}>
                <span>
                    H{/* A box of no height stands on the baseline. */}
                    <span className="inline-block size-0" />
                </span>
            </p>
        ))}
    </div>
);

const meta = preview.meta({
    title: "app/Fonts",
    component: Lines,
});

export const CapitalsInTheMiddle = meta.story({
    play: async ({ canvas }) => {
        await document.fonts.ready;

        for (const { weight } of WEIGHTS) {
            const line = canvas.getByTestId(weight).getBoundingClientRect();
            const baseline = canvas.getByTestId(weight).querySelector("span > span")?.getBoundingClientRect().bottom;
            const capitalMiddle = Number(baseline) - CAPITAL_MIDDLE_PX;

            await expect(document.fonts.check(`${weight} 100px "IBM Plex Serif"`)).toBe(true);
            await expect(Math.abs(capitalMiddle - (line.top + line.height / 2))).toBeLessThan(0.6);
        }
    },
});
