import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { Store, defaultDataPath } from "./store.mjs";
import { createApi } from "./api.mjs";

/**
 * Starts the local API + static file server on the given port (0 = random
 * free port). Resolves with the server and its URL.
 *
 * @param {{ dataDir: string, distDir?: string, port?: number, host?: string }} options
 */
export async function startServer({ dataDir, distDir, port = 0, host = "127.0.0.1" }) {
  mkdirSync(dataDir, { recursive: true });
  const store = new Store(defaultDataPath(dataDir));
  const server = createApi({ store, distDir });

  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, host, () => resolve());
  });

  const address = server.address();
  const actualPort = typeof address === "object" && address !== null ? address.port : port;
  const url = `http://${host}:${actualPort}`;

  return {
    server,
    store,
    url,
    close: () =>
      new Promise((resolve) => {
        server.close(() => resolve());
        server.closeAllConnections?.();
      }),
  };
}

/** CLI entry: `node server/src/index.mjs [--data-dir=...] [--dist=...] [--port=8080]` */
const isMain = process.argv[1] !== undefined && import.meta.url.endsWith(process.argv[1].replace(/\\/g, "/").split("/").pop() ?? "");

if (isMain) {
  const args = Object.fromEntries(
    process.argv.slice(2).map((arg) => {
      const [k, v] = arg.replace(/^--/, "").split("=");
      return [k, v ?? "true"];
    }),
  );
  const dataDir = args["data-dir"] ?? join(process.cwd(), ".data");
  const distDir = args["dist"] ?? join(process.cwd(), "frontend", "dist");
  const port = Number(args.port ?? 8080);
  const { url } = await startServer({ dataDir, distDir, port });
  console.log(`Monkeytype Offline is running at ${url}`);
  console.log(`Data file: ${join(dataDir, "monkeytype-offline-data.json")}`);
}
