const fs = require("node:fs");
const path = require("node:path");
const sharp = require("sharp");

const root = path.join(__dirname, "..");
const source = path.join(root, "build", "icon.svg");
const target = path.join(root, "build", "icon.png");

fs.mkdirSync(path.dirname(target), { recursive: true });
sharp(source).resize(512, 512).png().toFile(target).then(() => {
  console.log("Created build/icon.png.");
});
