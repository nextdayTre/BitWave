# dsh-plugin — BitWave as a DeepSeek Harness page

A self-contained DSH bundle (`@local/bitwave-page`) that adds a **BitWave** entry to the
left sidebar and renders the shipped single-file instrument as a full page.

## What you get

Byte for byte, the shipped `bitwave-v2.html`: the wave canvas, nibble strip, source table,
truth table, lane management, dataset import, LFO, Record and expression operands. Same
UI, same behaviour — with the differences listed below.

Select **BitWave** in the left sidebar to replace the conversation with the instrument;
select a conversation, or press **Back to chat** in the strip above it, to go back.

## Why an embedded document

The instrument is a single self-contained HTML file that needs no server, no network and no
bundle. Embedding those bytes is both the highest-fidelity option and the one that cannot
drift: regenerating from a new `bitwave-v2.html` is one command.

The trade is that an embedded document keeps its own visual identity instead of inheriting
the app's theme tokens and locale, which is the usual guidance for plugin pages. For an
instrument whose whole output is a drawn waveform, fidelity was the priority.

## Differences from the standalone file

- **Appearance does not follow light/dark.** BitWave is dark by design; the strip above it
  does follow the theme.
- **Links do not work.** The instrument mirrors settled state into its own URL fragment.
  Inside the app that fragment belongs to an embedded document, so the copy-deeplink button
  in the help panel (`?` → `agent` tab) yields a link that cannot restore the view. Open
  `bitwave-v2.html` directly when you want to share a state.
- **Autosave uses this app's storage**, under the instrument's own key
  (`bitwave.autosave.v2`). It does not touch BitWave project files and it survives a reload
  of the app — but the write is debounced by 650 ms and leaving the page unmounts the
  instrument without a navigation event, so the last edit can be lost if you leave
  immediately after making it.
- **Keyboard focus belongs to the instrument while it has it.** Host shortcuts are inert
  until focus leaves, which is why the strip carries **Back to chat**.
- **Not sandboxed.** The embedded document runs in the app's origin because the instrument
  needs storage and a canvas; it is the same code you already run from `file://`.
- **English only.** Page strings are literals; the bundle ships one locale.

## Updating it

The page is generated from the built artifact, never edited by hand:

```powershell
npm run build                       # rebuild bitwave-v2.html from src/
node dsh-plugin/build.mjs           # re-inline it into client.js
node dsh-plugin/build.mjs --check   # CI: is client.js current?
node dsh-plugin/verify-client.mjs   # headless checks on the module contract
```

## Files

| file | role |
|---|---|
| `package.json` | bundle manifest: `dsh.bundle.patch` + `dsh.client` |
| `cordis.patch.yml` | inserts the UI-only plugin row |
| `index.js` | Host half; `apply()` is intentionally empty |
| `client.template.js` | the page: sidebar entry + `main` slot; source of truth |
| `client.js` | GENERATED — `bitwave-v2.html` inlined into the template |
| `build.mjs` | generator, with `--check` |
| `verify-client.mjs` | headless checks: loader contract, slots, byte-identical embed |
| `locale/en.json` | title and description for the Plugins UI |
| `icon.svg` | sidebar glyph (five nibble bars) |
| `README.md` | this file, shown as the bundle's detail page |

## Where it lives in the app

| Surface | Slot | Contract |
|---|---|---|
| Left-sidebar entry | `sidebar.panellist` | `{id: 'bitwave', order: 5, label}` + icon component |
| Page body | `main` | `{key: 'bitwave'}`, rendered when the layout's `entryKey` matches |

Both come from the app's own UI contract, verified against DSH `0.2.2-rc.3` — the same pair
the shipped Plugins and Schedule pages use.

## Install

From the app: **Plugins → Add plugin → local directory → this folder**. Or, with a session
that has the plugin manager tool:

```
plugin_manager action=install_bundle target=<absolute path to dsh-plugin>
```

It is a linked local directory, so re-running the generator updates the installed bundle in
place; a replaced Client module needs an app restart to load the new generation.
