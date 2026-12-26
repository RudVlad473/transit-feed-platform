import { resolveClasses } from "@/shared/ui";

/**
 * The props of a part of the interface that "Hide interface" takes away: faded out and out of reach of a pointer, the
 * Tab key and a screen reader, but still mounted, so that nothing typed into it is lost.
 */
export const getHidablePartProps = (isHidden: boolean, className: string) => ({
    inert: isHidden,
    className: resolveClasses(className, "transition-opacity motion-reduce:transition-none", isHidden && "opacity-0"),
});
