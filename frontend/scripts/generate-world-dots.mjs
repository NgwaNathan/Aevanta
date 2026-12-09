// One-time generator for the decorative dotted world map used in the network
// section. Output: public/assets/aevanta/graphics/world-dots.svg (committed).
// Re-run with: node scripts/generate-world-dots.mjs
import { writeFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { geoContains, geoEquirectangular } from "d3-geo";
import { feature } from "topojson-client";

const require = createRequire(import.meta.url);
const land = feature(require("world-atlas/land-110m.json"), "land");

const W = 1000;
const H = 500;
const STEP = 9; // grid spacing in px
const projection = geoEquirectangular().fitSize([W, H], { type: "Sphere" });

const dots = [];
for (let y = STEP / 2; y < H; y += STEP) {
  for (let x = STEP / 2; x < W; x += STEP) {
    const [lon, lat] = projection.invert([x, y]);
    if (lat < -58 || lat > 80) continue; // drop Antarctica & far north for a cleaner silhouette
    if (geoContains(land, [lon, lat])) dots.push(`M${x.toFixed(1)} ${y.toFixed(1)}h0`);
  }
}

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" fill="none"><path d="${dots.join("")}" stroke="#48484F" stroke-width="3.2" stroke-linecap="round"/></svg>\n`;
mkdirSync(new URL("../public/assets/aevanta/graphics/", import.meta.url), { recursive: true });
writeFileSync(new URL("../public/assets/aevanta/graphics/world-dots.svg", import.meta.url), svg);
console.log(`world-dots.svg: ${dots.length} dots, ${(svg.length / 1024).toFixed(1)} KB`);
