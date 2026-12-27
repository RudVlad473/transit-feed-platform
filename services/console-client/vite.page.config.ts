/*
 * Serves the built page on this machine, for the browser tests and the probes, with the headers Vercel sends it
 * (vercel.json). One thing differs from the deployed policy: the API origin of this build, the tunnel to nonprod,
 * is added to connect-src.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { defineConfig } from "vite";

import { findApiOrigin, projectSettings } from "./vite.config";

type VercelConfig = { headers: { source: string; headers: { key: string; value: string }[] }[] };

const readVercelHeaders = (): Record<string, string> => {
    const file = fileURLToPath(new URL("./vercel.json", import.meta.url));
    const { headers: rules } = JSON.parse(readFileSync(file, "utf8")) as VercelConfig;
    // vite preview takes one set of headers for every path, so a rule for some paths only is not served as written.
    if (rules.some((rule) => rule.source !== "/(.*)")) {
        throw new Error("vercel.json has a header rule for some paths only, which this server cannot apply");
    }
    const headers = rules.flatMap((rule) => rule.headers).map(({ key, value }) => [key, value]);
    return Object.fromEntries(headers) as Record<string, string>;
};

const addApiOrigin = (headers: Record<string, string>, origin: string): Record<string, string> => {
    const policy = headers["Content-Security-Policy"];
    if (!policy?.includes("connect-src ")) {
        throw new Error("vercel.json has no Content-Security-Policy with a connect-src");
    }
    return { ...headers, "Content-Security-Policy": policy.replace("connect-src ", `connect-src ${origin} `) };
};

const { nonprod } = projectSettings as { nonprod: { page_port: number } };

export default defineConfig({
    preview: {
        host: "127.0.0.1",
        port: nonprod.page_port,
        strictPort: true,
        headers: addApiOrigin(readVercelHeaders(), findApiOrigin()),
    },
});
