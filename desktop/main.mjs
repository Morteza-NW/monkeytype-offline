// Electron entry point for the offline Monkeytype desktop app.
// Starts the local API + static file server on a random loopback port and
// opens the app window pointed at it. All data lives in the OS app-data dir.
import { app, BrowserWindow, shell } from "electron";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const __dirname = fileURLToPath(new URL(".", import.meta.url));
const runtime = join(__dirname, "runtime");

const { startServer } = await import(
  pathToFileURL(join(runtime, "server", "src", "index.mjs")).href
);

let server;
let win;

async function createWindow() {
  server = await startServer({
    dataDir: join(app.getPath("userData"), "data"),
    distDir: join(runtime, "dist"),
    port: 0,
  });

  win = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 800,
    minHeight: 600,
    title: "Monkeytype Offline",
    backgroundColor: "#323437",
    autoHideMenuBar: true,
    icon: join(runtime, "icon.png"),
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  // external links (github/docs) open in the system browser
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith("http://") || url.startsWith("https://")) {
      void shell.openExternal(url);
    }
    return { action: "deny" };
  });

  win.webContents.on("will-navigate", (event, url) => {
    if (!url.startsWith(server.url)) {
      event.preventDefault();
      if (url.startsWith("http://") || url.startsWith("https://")) {
        void shell.openExternal(url);
      }
    }
  });

  await win.loadURL(server.url);
}

app.whenReady().then(createWindow);

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});

app.on("before-quit", async () => {
  if (server) {
    try {
      await server.close();
    } catch {
      // ignore close errors on quit
    }
  }
});
