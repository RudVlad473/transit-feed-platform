import { describe, expect, it } from "vitest";

import { parseClientConfig } from "./fetch-client-config";

describe("parseClientConfig accepts", () => {
    it("an object whose map_style_url is an https URL, and returns it as mapStyleUrl", () => {
        const result = parseClientConfig({ map_style_url: "https://tiles.openfreemap.org/styles/dark" });

        expect(result).toEqual({
            ok: true,
            config: { mapStyleUrl: "https://tiles.openfreemap.org/styles/dark" },
        });
    });

    it("an object with further keys, which it ignores", () => {
        const result = parseClientConfig({
            map_style_url: "https://tiles.example.org/style.json",
            other: 1,
        });

        expect(result).toEqual({
            ok: true,
            config: { mapStyleUrl: "https://tiles.example.org/style.json" },
        });
    });
});

describe("parseClientConfig rejects", () => {
    it("an http URL, naming the https requirement", () => {
        const result = parseClientConfig({ map_style_url: "http://tiles.openfreemap.org/styles/dark" });

        expect(result.ok).toBe(false);
        expect(!result.ok && result.reason).toContain("https");
    });

    it("a javascript URL", () => {
        expect(parseClientConfig({ map_style_url: "javascript:alert(1)" })).toEqual({
            ok: false,
            reason: "config.json map_style_url must be an https URL",
        });
    });

    it("a missing map_style_url, naming the key", () => {
        const result = parseClientConfig({});

        expect(result.ok).toBe(false);
        expect(!result.ok && result.reason).toContain("map_style_url");
    });

    it.each([42, null, true, ["https://tiles.openfreemap.org/styles/dark"], {}])(
        "a map_style_url that is not a string: %j",
        (map_style_url) => {
            const result = parseClientConfig({ map_style_url });

            expect(result.ok).toBe(false);
            expect(!result.ok && result.reason).toContain("map_style_url");
        },
    );

    it("a string that is not a URL", () => {
        expect(parseClientConfig({ map_style_url: "not a url" })).toEqual({
            ok: false,
            reason: "config.json map_style_url must be an absolute URL",
        });
    });

    it("an empty string", () => {
        expect(parseClientConfig({ map_style_url: "" })).toEqual({
            ok: false,
            reason: "config.json map_style_url must be an absolute URL",
        });
    });

    it.each([
        ["array", [{ map_style_url: "https://tiles.example.org/s.json" }]],
        ["null", null],
        ["string", "https://tiles.example.org/s.json"],
        ["number", 7],
    ])("a value that is not an object: %s", (_name, value) => {
        expect(parseClientConfig(value)).toEqual({ ok: false, reason: "config.json must be a JSON object" });
    });
});
