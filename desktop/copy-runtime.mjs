// Copies the local API server and the built frontend into desktop/runtime so
// electron-builder can package a self-contained app directory.
import { cpSync, existsSync, mkdirSync, rmSync, copyFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const desktop = fileURLToPath(new URL(".", import.meta.url));
const root = join(desktop, "..");
const runtime = join(desktop, "runtime");

const serverSrc = join(root, "server");
const distSrc = join(root, "frontend", "dist");
if (!existsSync(join(distSrc, "index.html"))) {
  console.error("Missing frontend/dist — build the frontend first (vite build).");
  process.exit(1);
}

rmSync(runtime, { recursive: true, force: true });
mkdirSync(runtime, { recursive: true });
cpSync(serverSrc, join(runtime, "server"), { recursive: true });
cpSync(distSrc, join(runtime, "dist"), { recursive: true });
copyFileSync(
  join(root, "frontend", "static", "images", "mt-icon-512.png"),
  join(runtime, "icon.png"),
);
console.log("runtime prepared:", runtime);
