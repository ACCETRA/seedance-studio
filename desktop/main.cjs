const { app, BrowserWindow, ipcMain, safeStorage, shell } = require("electron");
const { spawn } = require("node:child_process");
const crypto = require("node:crypto");
const fs = require("node:fs");
const http = require("node:http");
const net = require("node:net");
const path = require("node:path");

const DEFAULT_DEV_PORT = 3000;
const CONNECTION_ENV = {
  modelark: { key: "ARK_API_KEY", baseUrl: "ARK_BASE_URL" },
  fal: { key: "FAL_KEY" },
  replicate: { key: "REPLICATE_API_TOKEN" },
  openai: { key: "OPENAI_API_KEY" },
  google: { key: "GOOGLE_API_KEY" },
  runway: { key: "RUNWAYML_API_SECRET" },
  luma: { key: "LUMAAI_API_KEY" },
  stability: { key: "STABILITY_API_KEY" },
  bfl: { key: "BFL_API_KEY" },
  huggingface: { key: "HF_TOKEN" },
};

let mainWindow = null;
let devServer = null;
let activePort = DEFAULT_DEV_PORT;
let connectionState = { version: 1, connections: {} };

function credentialFile() {
  return path.join(app.getPath("userData"), "credentials.bin");
}

async function readConnections() {
  const file = credentialFile();
  if (!fs.existsSync(file)) return { version: 1, connections: {} };
  try {
    const encrypted = fs.readFileSync(file);
    const available = await safeStorage.isAsyncEncryptionAvailable();
    if (!available) return { version: 1, connections: {} };
    const result = await safeStorage.decryptStringAsync(encrypted);
    const parsed = JSON.parse(result.result);
    if (!parsed || typeof parsed !== "object" || typeof parsed.connections !== "object") {
      throw new Error("Invalid credential store");
    }
    if (result.shouldReEncrypt) await writeConnections(parsed);
    return parsed;
  } catch (error) {
    console.error("Could not open the credential store:", error);
    return { version: 1, connections: {} };
  }
}

async function writeConnections(state) {
  const available = await safeStorage.isAsyncEncryptionAvailable();
  if (!available) throw new Error("Secure credential storage is unavailable on this device.");
  fs.mkdirSync(app.getPath("userData"), { recursive: true });
  const encrypted = await safeStorage.encryptStringAsync(JSON.stringify(state));
  fs.writeFileSync(credentialFile(), encrypted);
}

function applyConnectionsToEnvironment() {
  for (const [id, connection] of Object.entries(connectionState.connections)) {
    const env = CONNECTION_ENV[id];
    if (!env || !connection.apiKey) continue;
    process.env[env.key] = connection.apiKey;
    if (env.baseUrl && connection.baseUrl) process.env[env.baseUrl] = connection.baseUrl;
  }
}

function publicConnections() {
  return Object.values(connectionState.connections).map((connection) => ({
    id: connection.id,
    label: connection.label,
    capabilities: connection.capabilities,
    baseUrl: connection.baseUrl || "",
    modelHint: connection.modelHint || "",
    configured: Boolean(connection.apiKey),
    keyPreview: connection.apiKey
      ? `${connection.apiKey.slice(0, 3)}${"•".repeat(7)}${connection.apiKey.slice(-3)}`
      : "",
    custom: Boolean(connection.custom),
  }));
}

function validateConnection(input) {
  if (!input || typeof input !== "object") throw new Error("Invalid connection.");
  const label = String(input.label || "").trim().slice(0, 60);
  const apiKey = String(input.apiKey || "").trim().slice(0, 4096);
  const baseUrl = String(input.baseUrl || "").trim().slice(0, 500);
  const modelHint = String(input.modelHint || "").trim().slice(0, 200);
  const capabilities = ["image", "video"].filter((kind) => input.capabilities?.includes(kind));
  if (!label) throw new Error("Give this connection a name.");
  if (!apiKey) throw new Error("Enter an API key.");
  if (baseUrl && !/^https?:\/\//i.test(baseUrl)) throw new Error("Base URL must start with http:// or https://.");
  if (!capabilities.length) throw new Error("Choose image, video, or both.");
  const requestedId = String(input.id || "");
  const id = CONNECTION_ENV[requestedId]
    ? requestedId
    : requestedId.startsWith("custom-")
      ? requestedId
      : `custom-${crypto.randomUUID()}`;
  return { id, label, apiKey, baseUrl, modelHint, capabilities, custom: !CONNECTION_ENV[id] };
}

function findFreePort(start = 32110) {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.unref();
    server.on("error", () => resolve(findFreePort(start + 1)));
    server.listen(start, "127.0.0.1", () => {
      const port = server.address().port;
      server.close(() => resolve(port));
    });
    server.on("error", reject);
  });
}

function waitForServer(port, timeoutMs = 45000) {
  const started = Date.now();
  return new Promise((resolve, reject) => {
    const check = () => {
      const req = http.get(`http://127.0.0.1:${port}`, (res) => {
        res.resume();
        resolve();
      });
      req.on("error", () => {
        if (Date.now() - started > timeoutMs) reject(new Error("The local app server did not start."));
        else setTimeout(check, 250);
      });
      req.setTimeout(1000, () => req.destroy());
    };
    check();
  });
}

function startDevelopmentServer(port) {
  const nextCli = path.join(__dirname, "..", "node_modules", "next", "dist", "bin", "next");
  devServer = spawn(process.execPath, [nextCli, "dev", "-p", String(port), "-H", "127.0.0.1"], {
    cwd: path.join(__dirname, ".."),
    env: { ...process.env, ELECTRON_RUN_AS_NODE: "1", SEEDANCE_DESKTOP: "1" },
    stdio: "inherit",
    windowsHide: true,
  });
  devServer.on("exit", (code) => {
    if (!app.isQuitting && code && code !== 0) console.error(`Next.js exited with code ${code}.`);
  });
}

function startProductionServer(port) {
  const serverRoot = path.join(process.resourcesPath, "app-server");
  process.env.NODE_PATH = path.join(serverRoot, "server_modules");
  require("node:module").Module._initPaths();
  process.env.NODE_ENV = "production";
  process.env.PORT = String(port);
  process.env.HOSTNAME = "127.0.0.1";
  process.env.SEEDANCE_DESKTOP = "1";
  process.env.SEEDANCE_STORAGE_ROOT = app.getPath("userData");
  process.chdir(serverRoot);
  require(path.join(serverRoot, "server.js"));
}

function createWindow(port) {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 1040,
    minHeight: 700,
    show: false,
    frame: false,
    title: "Seedance Studio",
    backgroundColor: "#f5f5f7",
    icon: path.join(__dirname, "..", "build", "icon.png"),
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  mainWindow.setMenuBarVisibility(false);
  if (process.platform === "win32" && typeof mainWindow.setBackgroundMaterial === "function") {
    mainWindow.setBackgroundMaterial("mica");
  }
  mainWindow.loadURL(`http://127.0.0.1:${port}`);
  mainWindow.once("ready-to-show", () => mainWindow?.show());
  mainWindow.on("maximize", () => mainWindow?.webContents.send("window:maximized", true));
  mainWindow.on("unmaximize", () => mainWindow?.webContents.send("window:maximized", false));
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) void shell.openExternal(url);
    return { action: "deny" };
  });
  mainWindow.webContents.on("will-navigate", (event, url) => {
    if (url !== `http://127.0.0.1:${port}/`) event.preventDefault();
  });
}

function registerIpc() {
  ipcMain.handle("window:minimize", () => mainWindow?.minimize());
  ipcMain.handle("window:toggle-maximize", () => {
    if (!mainWindow) return false;
    if (mainWindow.isMaximized()) mainWindow.unmaximize();
    else mainWindow.maximize();
    return mainWindow.isMaximized();
  });
  ipcMain.handle("window:close", () => mainWindow?.close());
  ipcMain.handle("window:is-maximized", () => mainWindow?.isMaximized() || false);
  ipcMain.handle("app:open-output", () => {
    const output = path.join(app.getPath("userData"), "output");
    fs.mkdirSync(output, { recursive: true });
    return shell.openPath(output);
  });
  ipcMain.handle("connections:list", () => publicConnections());
  ipcMain.handle("connections:save", async (_event, input) => {
    const connection = validateConnection(input);
    connectionState.connections[connection.id] = connection;
    await writeConnections(connectionState);
    applyConnectionsToEnvironment();
    return publicConnections();
  });
  ipcMain.handle("connections:remove", async (_event, id) => {
    const key = String(id || "");
    const env = CONNECTION_ENV[key];
    if (env) {
      delete process.env[env.key];
      if (env.baseUrl) delete process.env[env.baseUrl];
    }
    delete connectionState.connections[key];
    await writeConnections(connectionState);
    return publicConnections();
  });
}

app.whenReady().then(async () => {
  app.setAppUserModelId("studio.seedance.desktop");
  connectionState = await readConnections();
  applyConnectionsToEnvironment();
  registerIpc();
  activePort = app.isPackaged ? await findFreePort() : DEFAULT_DEV_PORT;
  if (app.isPackaged) startProductionServer(activePort);
  else startDevelopmentServer(activePort);
  await waitForServer(activePort);
  if (process.argv.includes("smoke-test")) {
    console.log(`Seedance Studio smoke test passed on port ${activePort}.`);
    app.exit(0);
    return;
  }
  createWindow(activePort);
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});

app.on("before-quit", () => {
  app.isQuitting = true;
  if (devServer && !devServer.killed) devServer.kill();
});

app.on("activate", () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow(activePort);
});
