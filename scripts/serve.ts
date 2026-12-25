/** Tiny static server for dist/ (bun run dev [port]). Mimics host behaviour: no-cache html, immutable hashed files. */
import { extname, resolve, sep } from "node:path";
const root = resolve(process.cwd(), "dist");
const port = Number(process.argv[2] ?? process.env.PORT ?? 8080);
const types: Record<string, string> = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".json": "application/json", ".webmanifest": "application/manifest+json", ".png": "image/png", ".svg": "image/svg+xml", ".css": "text/css", ".woff2": "font/woff2" };
Bun.serve({
  port,
  async fetch(req) {
    let decoded: string;
    try {
      decoded = decodeURIComponent(new URL(req.url).pathname);
    } catch {
      return new Response("bad path", { status: 400 });
    }
    if (decoded === "/") decoded = "/index.html";
    const full = resolve(root, "." + decoded);
    if (full !== root && !full.startsWith(root + sep)) return new Response("bad path", { status: 400 });
    const f = Bun.file(full);
    if (!(await f.exists())) return new Response("not found", { status: 404 });
    const hashed = /\.[\w-]{8,10}\.(js|json|svg|woff2)$/.test(decoded);
    return new Response(f, { headers: { "content-type": types[extname(full)] ?? "application/octet-stream", "cache-control": hashed ? "public, max-age=31536000, immutable" : "no-cache" } });
  },
});
console.log(`http://localhost:${port}`);
