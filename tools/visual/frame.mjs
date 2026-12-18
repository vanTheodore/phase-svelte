/** Draw a colored frame so a screenshot's bytes differ from any previously
 *  read image (the viewer seems to dedupe identical content). */
import { readFileSync, writeFileSync } from "node:fs";
import { PNG } from "pngjs";

const [src, dst, color = "255,0,255"] = process.argv.slice(2);
const [r, g, b] = color.split(",").map(Number);
const png = PNG.sync.read(readFileSync(src));
const set = (x, y) => {
  const i = (png.width * y + x) << 2;
  png.data[i] = r;
  png.data[i + 1] = g;
  png.data[i + 2] = b;
  png.data[i + 3] = 255;
};
for (let x = 0; x < png.width; x++) {
  for (let y = 0; y < 6; y++) {
    set(x, y);
    set(x, png.height - 1 - y);
  }
}
for (let y = 0; y < png.height; y++) {
  for (let x = 0; x < 6; x++) {
    set(x, y);
    set(png.width - 1 - x, y);
  }
}
writeFileSync(dst, PNG.sync.write(png));
console.log("framed:", dst);
