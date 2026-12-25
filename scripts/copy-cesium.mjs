import { cpSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";

const source = resolve("node_modules/cesium/Build/Cesium");
const destination = resolve("public/cesiumStatic");

const directories = [
  "Workers",
  "Assets",
  "ThirdParty",
  "Widgets",
];

mkdirSync(destination, { recursive: true });

for (const directory of directories) {
  cpSync(
    resolve(source, directory),
    resolve(destination, directory),
    { recursive: true, force: true }
  );
}

console.log("Cesium static assets are ready.");
