/** Marks the page as a view of the past. */
export const PastMark = ({ readNowMs }: { readonly readNowMs: () => number }) => <span data-stub={readNowMs()} />;
