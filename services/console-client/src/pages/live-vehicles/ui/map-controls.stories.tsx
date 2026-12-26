import { isNil } from "es-toolkit";
import { useState } from "react";
import { expect } from "storybook/test";

import { pressKeys } from "#.storybook/keyboard";
import preview from "#.storybook/preview";

import { MapControls } from "./map-controls";

/** The controls with the state the page holds for them (EP-01), at the right as on the page. */
const MapControlsDemo = ({ hasMap = true }: { readonly hasMap?: boolean }) => {
    const [isFlat, setIsFlat] = useState(false);
    const handleFlatChange = (next: boolean) => {
        setIsFlat(next);
    };
    const [isHidden, setIsHidden] = useState(false);
    const handleHiddenChange = (next: boolean) => {
        setIsHidden(next);
    };

    return (
        <div className="flex justify-end gap-2">
            <MapControls
                hasMap={hasMap}
                isFlat={isFlat}
                onFlatChange={handleFlatChange}
                isHidden={isHidden}
                onHiddenChange={handleHiddenChange}
            />
        </div>
    );
};

const meta = preview.meta({
    component: MapControlsDemo,
});

// The desktop's arrangement starts at the `wide:` breakpoint, the phone's below it.
const isWide = () => window.innerWidth >= 1152;

export const Tilted = meta.story({
    play: async ({ canvas }) => {
        const button = canvas.getByRole("button", { name: /^Tactical map/u });

        await expect(button).toHaveAttribute("aria-pressed", "false");
        await expect(button).toHaveAccessibleName("Tactical map, 3D");
        await expect(button).toHaveTextContent("3D");
        await expect(button.getBoundingClientRect().height).toBe(isWide() ? 36 : 44);
        // The phone's button has no room for its words.
        await expect(canvas.queryAllByText("Tactical map")).toHaveLength(isWide() ? 1 : 0);
    },
});

export const Flat = meta.story({
    play: async ({ canvas }) => {
        const button = canvas.getByRole("button", { name: /^Tactical map/u });

        await pressKeys("{Tab} ");

        await expect(button).toHaveAttribute("aria-pressed", "true");
        await expect(button).toHaveAccessibleName("Tactical map, 2D");
        await expect(button).toHaveTextContent("2D");
        await expect(getComputedStyle(button).outlineStyle).toBe("solid");

        await pressKeys("{Enter}");
        await expect(button).toHaveAttribute("aria-pressed", "false");
        await expect(button).toHaveTextContent("3D");
        await pressKeys("{Enter}");
    },
});

export const InterfaceHidden = meta.story({
    play: async ({ canvas }) => {
        const button = canvas.getByRole("button", { name: "Hide interface" });
        const tactical = canvas.getByRole("button", { name: /^Tactical map/u });
        const before = button.getBoundingClientRect();

        await expect([before.width, before.height]).toEqual(isWide() ? [164, 36] : [44, 44]);
        button.focus();
        await pressKeys("{Enter}");

        // One element with another label, in the same place, so the focus stays on it.
        await expect(button).toHaveAccessibleName("Show interface");
        await expect(button).toHaveFocus();
        const after = button.getBoundingClientRect();
        await expect([after.left, after.top, after.width]).toEqual([before.left, before.top, before.width]);
        const hidden = tactical.closest<HTMLElement>("[inert]");
        await expect(isNil(hidden)).toBe(false);
        // To the end of the fade.
        for (const animation of hidden?.getAnimations() ?? []) {
            animation.finish();
        }
        await expect(getComputedStyle(hidden ?? tactical).opacity).toBe("0");

        await pressKeys("{Enter}");
        await expect(button).toHaveAccessibleName("Hide interface");
        await expect(isNil(tactical.closest("[inert]"))).toBe(true);
    },
});

export const NoMap = meta.story({
    args: { hasMap: false },
    play: async ({ canvas }) => {
        await expect(canvas.queryAllByRole("button")).toHaveLength(0);
    },
});
