import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const project = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dist = path.join(project, "dist");
const origin = "https://digigrowsherine.com";
const excludedDirectories = new Set(["admin", "dashboard", "api", "internal", "private"]);

const escapeXml = (value) => value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");

const files = [];
const walk = async (directory) => {
  for (const entry of await fs.readdir(directory, { withFileTypes: true })) {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) await walk(fullPath);
    else if (entry.isFile() && entry.name === "index.html") files.push(fullPath);
  }
};
await walk(dist);

const urls = new Map();
for (const file of files) {
  const html = await fs.readFile(file, "utf8");
  if (/name=["']robots["'][^>]+content=["'][^"']*noindex/i.test(html) || /content=["'][^"']*noindex[^"']*["'][^>]+name=["']robots["']/i.test(html)) continue;
  const canonical = html.match(/<link[^>]+rel=["']canonical["'][^>]+href=["']([^"']+)["']/i)?.[1];
  if (!canonical || !canonical.startsWith(`${origin}/`) && canonical !== origin) continue;
  const relative = path.relative(dist, file).split(path.sep).join("/");
  const parts = relative === "index.html" ? [] : relative.split("/").slice(0, -1);
  if (parts.some((part) => excludedDirectories.has(part.toLowerCase()))) continue;
  urls.set(canonical, true);
}

const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${[...urls.keys()].sort().map((url) => `  <url><loc>${escapeXml(url)}</loc></url>`).join("\n")}\n</urlset>\n`;
await fs.writeFile(path.join(dist, "sitemap.xml"), xml, "utf8");
console.log(`Generated ${urls.size} canonical URLs in dist/sitemap.xml`);
