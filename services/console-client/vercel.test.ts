/*
 * The Content-Security-Policy of vercel.json, which only a real browser enforces. Without one of these entries the
 * page is served and its `commit` meta tag reads right, while the map stays blank or the server cannot be asked.
 */
import { describe, expect, it } from "vitest";

import vercel from "./vercel.json";
import { projectSettings } from "./vite.config";

const { map } = projectSettings as { map: { style_url: string } };

const listSources = (directive: string): string[] => {
    const policy = vercel.headers
        .flatMap((rule) => rule.headers)
        .find((header) => header.key === "Content-Security-Policy");
    const entry = policy?.value.split(";").map((part) => part.trim().split(" "));
    return entry?.find(([name]) => name === directive)?.slice(1) ?? [];
};

describe("the page's Content-Security-Policy", () => {
    it.each([
        // MapLibre starts its tile worker from a script of the page's own origin, not from a blob.
        { directive: "worker-src", source: "'self'" },
        { directive: "worker-src", source: "blob:" },
        // MapLibre and React write inline styles.
        { directive: "style-src", source: "'unsafe-inline'" },
        { directive: "connect-src", source: "https://nonprod.hsl-rudvlad473.duckdns.org" },
        { directive: "connect-src", source: "https://hsl-rudvlad473.duckdns.org" },
    ])("allows $source in $directive", ({ directive, source }) => {
        const sources = listSources(directive);

        expect(sources).toContain(source);
    });

    it("allows the page to connect to the origin of the map style", () => {
        const styleOrigin = new URL(map.style_url).origin;

        const sources = listSources("connect-src");

        expect(sources).toContain(styleOrigin);
    });
});
