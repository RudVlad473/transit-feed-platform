export type ClientConfig = { readonly mapStyleUrl: string };

export type ClientConfigResult =
    { readonly ok: true; readonly config: ClientConfig } | { readonly ok: false; readonly reason: string };

const CONFIG_PATH = "/config.json";

export const parseClientConfig = (value: unknown): ClientConfigResult => {
    if (typeof value !== "object" || value === null || Array.isArray(value)) {
        return { ok: false, reason: "config.json must be a JSON object" };
    }
    const styleUrl = (value as Record<string, unknown>).map_style_url;
    if (typeof styleUrl !== "string") {
        return { ok: false, reason: "config.json map_style_url must be a string" };
    }
    let parsed: URL;
    try {
        parsed = new URL(styleUrl);
    } catch (error) {
        if (error instanceof TypeError) {
            return { ok: false, reason: "config.json map_style_url must be an absolute URL" };
        }
        throw error;
    }
    if (parsed.protocol !== "https:") {
        return { ok: false, reason: "config.json map_style_url must be an https URL" };
    }
    return { ok: true, config: { mapStyleUrl: styleUrl } };
};

/** Reads the runtime configuration the manifest mounts at /config.json. Never rejects. */
export const fetchClientConfig = async (): Promise<ClientConfigResult> => {
    let body: unknown;
    try {
        const response = await fetch(CONFIG_PATH);
        if (!response.ok) {
            return { ok: false, reason: `${CONFIG_PATH} answered HTTP ${String(response.status)}` };
        }
        body = await response.json();
    } catch (error) {
        if (error instanceof TypeError || error instanceof SyntaxError) {
            return { ok: false, reason: `${CONFIG_PATH} could not be read: ${error.message}` };
        }
        throw error;
    }
    return parseClientConfig(body);
};
