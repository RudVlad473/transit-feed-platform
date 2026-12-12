import { once } from "node:events";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";

import { describe, expect, it } from "vitest";

import { fetchBasemapStyle } from "./fetch-basemap-style";

const STYLE_URL = `data:application/json,${encodeURIComponent(
    '{"version":8,"sources":{},"layers":[{"id":"water","type":"fill"}]}',
)}`;

/** The URL of a port that was just closed, so that a request to it is refused. */
const createRefusedUrl = async (): Promise<string> => {
    const server = createServer().listen(0, "127.0.0.1");
    await once(server, "listening");
    const { port } = server.address() as AddressInfo;
    const closed = once(server, "close");
    server.close();
    await closed;
    return `http://127.0.0.1:${port.toString()}/style.json`;
};

describe("fetchBasemapStyle", () => {
    it("returns null when the request does not reach the host", async () => {
        const styleUrl = await createRefusedUrl();

        const style = await fetchBasemapStyle(styleUrl, ["symbol"]);

        expect(style).toBeNull();
    });

    it("returns null when the answer is not OK, even with a style as its body", async () => {
        const server = createServer((_request, response) => {
            response.writeHead(404, { "content-type": "application/json" });
            response.end('{"version":8,"sources":{},"layers":[{"id":"water","type":"fill"}]}');
        }).listen(0, "127.0.0.1");
        await once(server, "listening");
        const { port } = server.address() as AddressInfo;

        const style = await fetchBasemapStyle(`http://127.0.0.1:${port.toString()}/style.json`, ["symbol"]);

        server.close();
        expect(style).toBeNull();
    });

    it("returns null when the body is not JSON", async () => {
        const styleUrl = "data:application/json,%3Chtml%3E";

        const style = await fetchBasemapStyle(styleUrl, ["symbol"]);

        expect(style).toBeNull();
    });

    it("rethrows an error it does not expect", async () => {
        // Reading the list throws, so the removal of the layers fails with neither a TypeError nor a SyntaxError.
        const droppedTypes = Object.defineProperty(["symbol"], 0, {
            get: () => {
                throw new RangeError("unexpected");
            },
        });

        const style = fetchBasemapStyle(STYLE_URL, droppedTypes);

        await expect(style).rejects.toThrow(RangeError);
    });
});
