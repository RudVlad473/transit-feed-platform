export type GoToFormProps = {
    readonly readNowMs: () => number;
    readonly onDone: () => void;
    readonly size?: "regular" | "touch";
};

export const GoToForm = (_props: GoToFormProps) => <div role="group" aria-label="Go to" />;
