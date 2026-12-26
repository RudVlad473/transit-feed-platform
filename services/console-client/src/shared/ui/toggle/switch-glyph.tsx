/** A switch drawn inside a Toggle, which it follows. The button says whether it is pressed. */
export const SwitchGlyph = () => (
    <span
        aria-hidden="true"
        className="relative h-4.5 w-7.5 shrink-0 rounded-mark bg-toggle-off transition-colors group-aria-pressed:bg-ink"
    >
        <span className="absolute top-0.5 left-0.5 size-3.5 rounded-sharp bg-ink transition-transform group-aria-pressed:translate-x-3 group-aria-pressed:bg-toggle-on-ink" />
    </span>
);
