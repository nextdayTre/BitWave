/**
 * Generates client.js by inlining the shipped bitwave-v2.html into the page
 * module. One implementation, one artifact: the page renders exactly the bytes
 * `npm run build` produces, so the embedded instrument can never drift from the
 * standalone one.
 *
 *   node dsh-plugin/build.mjs            write client.js
 *   node dsh-plugin/build.mjs --check    verify client.js is current (exit 1)
 */

import { readFileSync, writeFileSync, existsSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = dirname(here);

const artifactPath = join(root, "bitwave-v2.html");
const templatePath = join(here, "client.template.js");
const outputPath = join(here, "client.js");

const MARKER = "/*__BITWAVE_HTML__*/ null";
const HEADER =
  "// GENERATED FILE — do not edit. Source: dsh-plugin/client.template.js\n" +
  "// Regenerate with `node dsh-plugin/build.mjs` after `npm run build`.\n";

function fail(message) {
  console.error(`build.mjs: ${message}`);
  process.exit(1);
}

if (!existsSync(artifactPath)) fail(`missing ${artifactPath} — run \`npm run build\` first.`);

const html = readFileSync(artifactPath, "utf8");
const template = readFileSync(templatePath, "utf8");

// Sanity: refuse to embed something that is not the single-file instrument.
if (html.length < 50_000) fail(`bitwave-v2.html is only ${html.length} bytes; expected the built artifact.`);
if (!html.includes("<html")) fail("bitwave-v2.html does not look like a document.");
if (!html.includes("window.bitwave")) fail("bitwave-v2.html has no window.bitwave bridge; is it a stale build?");
if (!template.includes(MARKER)) fail(`client.template.js is missing the ${MARKER} marker.`);

// A JS string literal that is safe for any Unicode the artifact contains.
const literal = JSON.stringify(html).replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");

const output = `${HEADER}${template.replace(MARKER, () => literal)}`;

if (process.argv.includes("--check")) {
  if (!existsSync(outputPath)) fail("client.js is missing; run `node dsh-plugin/build.mjs`.");
  const current = readFileSync(outputPath, "utf8");
  if (current !== output) {
    fail(
      `client.js is stale (${statSync(outputPath).size} bytes on disk, ${output.length} expected); ` +
        "run `node dsh-plugin/build.mjs`.",
    );
  }
  console.log(`client.js is current (${output.length} bytes; ${html.length} from bitwave-v2.html).`);
  process.exit(0);
}

writeFileSync(outputPath, output);
console.log(`wrote client.js (${output.length} bytes; inlined ${html.length} from bitwave-v2.html).`);
