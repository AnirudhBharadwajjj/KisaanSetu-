import { api } from "./api.mjs";
const assets = ASSET_DATA;
const types = {
  html: "text/html; charset=utf-8",
  js: "text/javascript",
  css: "text/css",
  webp: "image/webp",
  woff2: "font/woff2",
  woff: "font/woff",
  txt: "text/plain",
};
export default {
  async fetch(req, env) {
    const path = new URL(req.url).pathname;
    if (path.startsWith("/api/")) return api(req, env.DB);
    const key = [
      "/",
      "/admin",
      "/farmer",
      "/aggregation",
      "/marketplace",
    ].includes(path)
      ? "/index.html"
      : path;
    if (!Object.hasOwn(assets, key))
      return new Response("Missing", { status: 404 });
    return new Response(
      Uint8Array.from(atob(assets[key]), (c) => c.charCodeAt(0)),
      {
        headers: {
          "Content-Type":
            types[key.split(".").pop()] || "application/octet-stream",
          "Cache-Control": key.startsWith("/assets/")
            ? "private,max-age=86400"
            : "no-cache",
        },
      },
    );
  },
};
