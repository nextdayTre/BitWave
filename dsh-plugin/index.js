/**
 * Host half of the BitWave page bundle.
 *
 * The page itself is a Client module (`client.js`), which the browser loads from
 * the `dsh.client` entry in package.json. Nothing runs on the Host side: the
 * instrument is a self-contained document and needs no server, route or tool.
 *
 * Kept as a real apply so the bundle has a normal plugin row in Plugins, with
 * the title, description and detail document from `locale/en.json`.
 */

export function apply() {
  // Intentionally empty: this bundle contributes UI only.
}
