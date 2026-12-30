// Builds the whole app into one file, index.html: CSS at the top, JavaScript at the bottom.
//   node tools/build.mjs [--url U --key K --out F]
import { build } from "esbuild";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const arg = (n) => { const i = process.argv.indexOf("--" + n); return i > 0 ? process.argv[i + 1] : null; };
const read = (p) => readFileSync(path.join(root, p), "utf8");
const cfg = JSON.parse(read("almanac.config.json"));
const { version } = JSON.parse(read("version.json"));
const out = await build({
  entryPoints: [path.join(root, "src/main.js")], bundle: true, format: "iife", target: ["es2020", "safari15"], minify: true, write: false, legalComments: "none",
  define: { __URL__: JSON.stringify(arg("url") ?? cfg.url), __KEY__: JSON.stringify(arg("key") ?? cfg.key), __TALLY__: JSON.stringify(arg("tally") ?? cfg.tally), __SPOTTER__: JSON.stringify(arg("spotter") ?? cfg.spotter), __VERSION__: JSON.stringify(version) },
});
const js = out.outputFiles[0].text.replace(/<\/script/gi, "<\\/script");
const html = read("src/index.template.html").replace("/*__CSS__*/", () => read("src/style.css")).replace("/*__JS__*/", () => js);
const file = arg("out") ? path.resolve(arg("out")) : path.join(root, "index.html");
writeFileSync(file, html);
console.log(`built ${file} · ${Math.round(html.length / 1024)} KB · ${version}`);
