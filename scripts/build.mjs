#!/usr/bin/env node
/**
 * ZeroGreed Production Asset Bundler & Minifier
 * Combines modular JS sources into static/dist/app.min.js and minifies static/basic.css
 * into static/dist/style.min.css using esbuild — zero framework overhead, pure static deploy.
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const DIST_DIR = path.join(ROOT, "static", "dist");

const JS_ORDER = [
  "static/i18n.js",
  "static/modules/cache.js",
  "static/modules/quotes.js",
  "static/modules/chart_engine.js",
  "static/modules/formatters.js",
  "static/modules/financial_engine.js",
  "static/modules/fundamental_screener.js",
  "static/modules/financials_ui.js",
  "static/modules/color_picker.js",
  "static/indicators.js",
  "static/live_crypto.js",
  "static/drawings.js",
  "static/cloud.js",
  "static/modules/owner_analytics.js",
  "static/auth_ui.js",
  "static/app.js",
];

const CSS_SRC = path.join(ROOT, "static", "basic.css");
const JS_TMP = path.join(DIST_DIR, ".app.concat.js");
const JS_OUT = path.join(DIST_DIR, "app.min.js");
const CSS_OUT = path.join(DIST_DIR, "style.min.css");

fs.mkdirSync(DIST_DIR, { recursive: true });

// 1. Validate syntax of every source module individually before bundling
let rawJsTotal = 0;
const parts = [];
for (const rel of JS_ORDER) {
  const full = path.join(ROOT, rel);
  execFileSync(process.execPath, ["--check", full], { stdio: "inherit" });
  const content = fs.readFileSync(full, "utf8");
  rawJsTotal += Buffer.byteLength(content, "utf8");
  parts.push(`/* === ${rel} === */\n${content}\n;`);
}

fs.writeFileSync(JS_TMP, parts.join("\n"), "utf8");

// 2. Minify JS & CSS via esbuild (target ES2020 for modern fast browsers)
execFileSync(
  process.env.ESBUILD_BINARY_PATH || "npx",
  [
    ...(process.env.ESBUILD_BINARY_PATH ? [] : ["--yes", "esbuild@0.25"]),
    JS_TMP,
    "--minify",
    "--target=es2020",
    "--charset=utf8",
    `--outfile=${JS_OUT}`,
  ],
  { stdio: "inherit" }
);
fs.unlinkSync(JS_TMP);

execFileSync(
  process.env.ESBUILD_BINARY_PATH || "npx",
  [
    ...(process.env.ESBUILD_BINARY_PATH ? [] : ["--yes", "esbuild@0.25"]),
    CSS_SRC,
    "--minify",
    "--charset=utf8",
    `--outfile=${CSS_OUT}`,
  ],
  { stdio: "inherit" }
);

// 3. Validate minified JS syntax & print compression report
execFileSync(process.execPath, ["--check", JS_OUT], { stdio: "inherit" });

const rawCss = fs.readFileSync(CSS_SRC);
const minJs = fs.readFileSync(JS_OUT);
const minCss = fs.readFileSync(CSS_OUT);
const gzJs = zlib.gzipSync(minJs, { level: 9 }).length;
const gzCss = zlib.gzipSync(minCss, { level: 9 }).length;
const brJs = zlib.brotliCompressSync(minJs).length;
const brCss = zlib.brotliCompressSync(minCss).length;

const kb = (n) => (n / 1024).toFixed(1) + " KB";
const pct = (a, b) => Math.round((1 - b / a) * 100) + "%";

console.log("\n=== ZeroGreed Build Summary ===");
console.log(`JS  (${JS_ORDER.length} files -> 1): ${kb(rawJsTotal)} -> ${kb(minJs.length)} (-${pct(rawJsTotal, minJs.length)}) | gzip ${kb(gzJs)} | brotli ${kb(brJs)}`);
console.log(`CSS (1 file)      : ${kb(rawCss.length)} -> ${kb(minCss.length)} (-${pct(rawCss.length, minCss.length)}) | gzip ${kb(gzCss)} | brotli ${kb(brCss)}`);
