import fs from "node:fs";
import { build } from "vite";
import { build as bundle } from "esbuild";
await build({ build: { outDir: "dist/client" } });
const assets = {};
for (const path of fs.readdirSync("dist/client", { recursive: true })) {
  const file = "dist/client/" + path;
  if (fs.statSync(file).isFile())
    assets["/" + path.replaceAll("\\", "/")] = fs
      .readFileSync(file)
      .toString("base64");
}
fs.mkdirSync("dist/.openai", { recursive: true });
fs.copyFileSync(".openai/hosting.json", "dist/.openai/hosting.json");
await bundle({
  entryPoints: ["worker.mjs"],
  outfile: "dist/server/index.js",
  bundle: true,
  format: "esm",
  define: { ASSET_DATA: JSON.stringify(assets) },
});
