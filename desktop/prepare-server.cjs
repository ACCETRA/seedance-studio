const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const standalone = path.join(root, ".next", "standalone");
const staticSource = path.join(root, ".next", "static");
const staticTarget = path.join(standalone, ".next", "static");

if (!fs.existsSync(standalone)) throw new Error("Missing .next/standalone. Run next build first.");
fs.rmSync(staticTarget, { recursive: true, force: true });
fs.mkdirSync(path.dirname(staticTarget), { recursive: true });
fs.cpSync(staticSource, staticTarget, { recursive: true });

const publicSource = path.join(root, "public");
if (fs.existsSync(publicSource)) {
  const publicTarget = path.join(standalone, "public");
  fs.rmSync(publicTarget, { recursive: true, force: true });
  fs.cpSync(publicSource, publicTarget, { recursive: true });
}

// electron-builder intentionally ignores folders named node_modules even in
// extraResources. Keep the traced standalone dependencies under a neutral
// name; the desktop main process adds it to Node's runtime lookup path.
const nodeModules = path.join(standalone, "node_modules");
const serverModules = path.join(standalone, "server_modules");
fs.rmSync(serverModules, { recursive: true, force: true });
if (!fs.existsSync(nodeModules)) throw new Error("The standalone build is missing traced dependencies.");
fs.renameSync(nodeModules, serverModules);

console.log("Prepared the standalone Next.js server for desktop packaging.");
