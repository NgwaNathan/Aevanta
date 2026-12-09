// Lists every image under public/assets/aevanta/images so <ImageSlot> knows which
// slots have real photography. Runs automatically before `dev` and `build`.
import { readdirSync, statSync, writeFileSync } from "node:fs";
import { join, relative, sep } from "node:path";

const root = new URL("..", import.meta.url).pathname;
const publicDir = join(root, "public");
const imagesDir = join(publicDir, "assets/aevanta/images");
const out = join(root, "src/config/media-manifest.json");
const exts = /\.(jpe?g|png|webp|avif)$/i;

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return walk(path);
    return exts.test(name) ? ["/" + relative(publicDir, path).split(sep).join("/")] : [];
  });
}

const files = walk(imagesDir).sort();
writeFileSync(out, JSON.stringify({ files }, null, 2) + "\n");
console.log(`media: ${files.length} image(s) registered`);
