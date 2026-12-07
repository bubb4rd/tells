import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { OTHER_TOOL_RULES } from "../src/check.mjs";
import { RULES as RENDER_RULES } from "../src/render.mjs";
import { RULES as SAME_RULES } from "../src/same.mjs";
import { RULES as CONSISTENT_RULES } from "../src/consistent.mjs";
import { RULES as CLICK_RULES } from "../src/click.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const bin = path.join(here, "..", "bin", "tells.mjs");
const fixtures = path.join(here, "fixtures");

function check(...args) {
  const r = spawnSync(process.execPath, [bin, "check", "--json", ...args], { encoding: "utf8" });
  return { code: r.status, out: JSON.parse(r.stdout) };
}

const ruleIds = spawnSync(process.execPath, [bin, "rules", "check"], { encoding: "utf8" })
  .stdout.trim().split("\n").map((l) => l.split(/\s+/)[0]);

test("every check rule has a fixture", () => {
  const have = readdirSync(path.join(fixtures, "check")).map((f) => f.replace(/\.html$/, ""));
  assert.deepEqual([...have].sort(), [...ruleIds].sort());
});

for (const id of ruleIds) {
  test(`${id} fires on its fixture`, () => {
    const { out } = check(path.join(fixtures, "check", `${id}.html`));
    assert.ok(out.hits.some((h) => h.rule === id), `expected ${id}, got ${out.hits.map((h) => h.rule).join(", ") || "nothing"}`);
  });
}

test("clean page has no hits and exits 0", () => {
  const { code, out } = check(path.join(fixtures, "clean"));
  assert.deepEqual(out.hits, []);
  assert.equal(code, 0);
});

test("errors exit 1", () => {
  assert.equal(check(path.join(fixtures, "check", "glass.html")).code, 1);
});

test("warnings exit 0, or 1 with --strict", () => {
  const file = path.join(fixtures, "check", "uppercase.html");
  assert.equal(check(file).code, 0);
  assert.equal(check("--strict", file).code, 1);
});

test("tells-ok and slop-ok both allow a hit with a reason", () => {
  const { code, out } = check(path.join(fixtures, "suppressed.html"));
  assert.deepEqual(out.hits, []);
  assert.deepEqual(out.allowed.map((a) => a.rule).sort(), ["dot-triplet", "glass"]);
  assert.equal(code, 0);
});

test("tells-ok for render, same, consistent and click rules is accepted by check, and rule lists stay in sync", () => {
  const expected = [...RENDER_RULES, ...SAME_RULES, ...CONSISTENT_RULES, ...CLICK_RULES].map((r) => r.id).sort();
  assert.deepEqual([...OTHER_TOOL_RULES].sort(), expected);
  const { out: sameFile } = check(path.join(fixtures, "same", "copy", "two", "tokens.css"));
  assert.ok(!sameFile.hits.some((h) => h.rule === "ok-unknown"), `unexpected ok-unknown: ${JSON.stringify(sameFile.hits)}`);
  const { out: renderFile } = check(path.join(fixtures, "render-ok", "suppressed.html"));
  assert.ok(!renderFile.hits.some((h) => h.rule === "ok-unknown"), `unexpected ok-unknown: ${JSON.stringify(renderFile.hits)}`);
  assert.ok(renderFile.hits.some((h) => h.rule === "ok-reason"), "bare tells-ok on render rule should still flag ok-reason");
});

test("availability lines, a header clock and parenthesised section numbers are caught; a log of timestamps isn't", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "tells-check-"));
  const studio = path.join(dir, "studio.html");
  writeFileSync(studio, `<header><span>Now booking, Q1 2027</span>\n<span>Stockholm 14:32:07 CET</span></header>\n<h2>(01) About</h2>\n<p>Available for select projects from March.</p>\n`);
  const lines = (out, rule) => out.hits.filter((h) => h.rule === rule).map((h) => h.line);
  const a = check(studio).out;
  assert.deepEqual(lines(a, "status-theatre"), [1, 4]);
  assert.deepEqual(lines(a, "decorative-data"), [2]);
  assert.deepEqual(lines(a, "numbered-section"), [3]);
  const log = path.join(dir, "log.html");
  writeFileSync(log, `<table>\n${["14:32:07 UTC", "14:32:09 UTC", "14:33:41 UTC", "14:35:02 UTC"].map((t) => `<tr><td>${t}</td><td>GET /orders 200</td></tr>`).join("\n")}\n</table>\n<p>Booked for 2 April (12) and paid.</p>\n`);
  assert.deepEqual(check(log).out.hits, []);
  rmSync(dir, { recursive: true, force: true });
});

test("an eyebrow class and a fake countdown are caught however they're styled", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "tells-check-"));
  const file = path.join(dir, "league.html");
  writeFileSync(file, `<p class="eyebrow">Season 04</p>\n<h2>Standings</h2>\n<svg><text x="0" y="10">00:42 to close</text></svg>\n<div class="kicker-small">Week 9</div>\n`);
  const { out } = check(file);
  const lines = (rule) => out.hits.filter((h) => h.rule === rule).map((h) => h.line);
  assert.deepEqual(lines("eyebrow-copy"), [1, 4]);
  assert.deepEqual(lines("status-theatre"), [3]);
});

test("HTML built in script strings is linted; plain scripts are skipped", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "tells-check-js-"));
  const screen = path.join(dir, "screen.js");
  writeFileSync(screen, [
    "window.Screens.home = function (v) {",
    "  v.innerHTML =",
    "    '<div class=\"head\">' +",
    "      '<h1>Releases</h1>' +",
    "      '<p class=\"sub\">' + esc(sub) + '</p>' +",
    "      '<button class=\"btn\" type=\"button\">Get started</button>' +",
    "    '</div>' +",
    "    `<ul>${rows.map((r) => `<li>${r.name}</li>`).join(\"\")}</ul>`;",
    "};",
  ].join("\n"));
  writeFileSync(path.join(dir, "server.js"), "const help = 'Use <kbd>⌘K</kbd>';\nexport const x = 1;\n");
  writeFileSync(path.join(dir, "screen.test.js"), Array(6).fill("const a = '<button>Get started</button>';").join("\n"));
  const { out } = check(dir);
  assert.deepEqual(out.files.map((f) => path.basename(f)), ["screen.js"]);
  assert.deepEqual(out.hits.map((h) => `${h.rule}:${h.line}`), ["generic-cta:6"]);
});

test(".tellsrc declares real shortcuts; any other is still flagged", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "tells-check-rc-"));
  writeFileSync(path.join(dir, ".tellsrc"), JSON.stringify({ shortcuts: ["⌘K", "Cmd+Shift+3"] }));
  const file = path.join(dir, "nav.html");
  writeFileSync(file, [
    "<a href=\"#\">Search <kbd>⌘K</kbd></a>",
    "<a href=\"#\">Reel Intel <kbd>⇧⌘3</kbd></a>",
    "<a href=\"#\">Instagram <kbd>⌘3</kbd></a>",
  ].join("\n"));
  const { out } = check(file);
  assert.deepEqual(out.hits.map((h) => `${h.rule}:${h.line}`), ["fake-shortcut:3"]);
  assert.deepEqual(out.allowed.map((h) => `${h.rule}:${h.line}`), ["fake-shortcut:1", "fake-shortcut:2"]);
});

test(".tellsrc allow needs a known rule and a reason, and stays listed as allowed", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "tells-check-rc-"));
  writeFileSync(path.join(dir, ".tellsrc"), JSON.stringify({ allow: { "default-font": "Inter is the licensed brand face", "made-up": "x", "em-dash": "" } }));
  const file = path.join(dir, "page.html");
  writeFileSync(file, "<style>body { font-family: Inter, sans-serif; }</style>\n<p>One — two — three</p>\n");
  const { out } = check(file);
  assert.ok(out.allowed.some((h) => h.rule === "default-font" && /licensed brand face/.test(h.reason)));
  assert.ok(!out.hits.some((h) => h.rule === "default-font"));
  assert.ok(out.hits.some((h) => h.rule === "ok-unknown" && /made-up/.test(h.snippet)));
  assert.ok(out.hits.some((h) => h.rule === "ok-reason" && /em-dash/.test(h.snippet)));
  assert.ok(out.hits.some((h) => h.rule === "em-dash"), "an allow with no reason doesn't allow");
});

test("side-tab catches a stripe drawn with an inset shadow", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "tells-check-"));
  const file = path.join(dir, "nav.css");
  writeFileSync(file, ".nav a[aria-current] { box-shadow: inset 2px 0 0 var(--accent); }\n.card { box-shadow: inset 0 0 0 1px var(--line); }\n");
  const { out } = check(file);
  assert.deepEqual(out.hits.filter((h) => h.rule === "side-tab").map((h) => h.line), [1]);
});

test("stock-theme fires on untouched v3 HSL tokens and stays quiet when re-skinned or suppressed", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "tells-stock-theme-"));
  try {
    const stockV3 = path.join(dir, "stock-v3.css");
    writeFileSync(stockV3, `:root {\n  --background: 0 0% 100%;\n  --foreground: 222.2 84% 4.9%;\n  --primary: 222.2 47.4% 11.2%;\n  --border: 214.3 31.8% 91.4%;\n  --radius: 0.5rem;\n}\n`);
    assert.ok(check(stockV3).out.hits.some((h) => h.rule === "stock-theme"));

    const reskinned = path.join(dir, "reskinned.css");
    writeFileSync(reskinned, `:root {\n  --background: oklch(1 0 0);\n  --foreground: #1c1a17;\n  --primary: #b4441c;\n  --muted-foreground: #5f584e;\n  --border: #d9d4ca;\n  --radius: 0.25rem;\n}\n`);
    assert.deepEqual(check(reskinned).out.hits, []);

    const suppressed = path.join(dir, "suppressed.css");
    writeFileSync(suppressed, `:root {\n  --background: oklch(1 0 0);\n  /* tells-ok: stock-theme internal admin tool uses default neutral tokens */\n  --foreground: oklch(0.145 0 0);\n  --primary: oklch(0.205 0 0);\n  --border: oklch(0.922 0 0);\n}\n`);
    const res = check(suppressed);
    assert.deepEqual(res.out.hits, []);
    assert.deepEqual(res.out.allowed.map((a) => a.rule), ["stock-theme"]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
