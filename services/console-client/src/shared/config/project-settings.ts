/** The shape of project.toml's tables the client reads; vite.config.ts injects the parsed file. */
type ProjectSettings = {
    readonly map: { readonly style_url: string };
    readonly trail: {
        readonly seconds: number;
        readonly max_points: number;
        readonly max_gap_seconds: number;
    };
    readonly playhead: { readonly delay_seconds: number; readonly ease: number };
    readonly halt: { readonly departure_metres: number };
    readonly vehicle: { readonly age_limit_seconds: number };
    readonly staleness: { readonly threshold_seconds: number };
    readonly history: { readonly days: number };
};

declare const __PROJECT_SETTINGS__: ProjectSettings;

export const PROJECT_SETTINGS: ProjectSettings = __PROJECT_SETTINGS__;
