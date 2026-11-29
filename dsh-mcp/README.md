# dsh-mcp — BitWave's MCP tools inside DeepSeek Harness

A configuration-only DSH bundle (`@local/bitwave-mcp`) that connects this checkout's
existing MCP server, [`agent/mcp-server.mjs`](agent/mcp-server.mjs), over stdio.

It ships no JavaScript of its own: the patch inserts the installed
`@deepseek-ai/dsh-mcp-client` row with a stdio command. BitWave already owns the server,
the six tools and the envelope, so there is nothing here to keep in sync — the bundle is
wiring, not implementation.

## The tools it exposes

Each appears to the model as `mcp__bitwave__<tool>`:

| Tool | Purpose |
|---|---|
| `manifest` | capability manifest (tools, selectors, error codes) |
| `analyze_register` | popcount, hex/bin, unary ops for one register |
| `evaluate_lane` | `Z = A <op> B` for one lane |
| `compare_operands` | bitwise/arithmetic comparison of two operands |
| `parse_dataset` | CSV/TSV text → parsed columns/rows |
| `build_deeplink` | canonical `#bw=` link from a `.bitwave` document |

Every result is the same JSON envelope the CLI prints and the browser bridge returns:
one implementation in `src/core/agent-tools.ts`, three transports.

## Configuration

`cordis.patch.yml` holds two absolute, machine-local paths:

```yaml
command: node
args: ['C:\Users\trevor\Documents\BitWave\agent\mcp-server.mjs']
cwd: 'C:\Users\trevor\Documents\BitWave'
failOnStartupError: true
```

Edit both if the checkout moves. `failOnStartupError` makes a broken connection fail
activation loudly rather than exposing an empty tool list.

The server needs **Node ≥ 23.6** because it imports `.ts` modules directly (native type
stripping). It needs no browser, no server and no network.

## Verify it yourself

The server's handshake is independent of the harness:

```powershell
# initialize + tools/list over stdio, from the repo root
node agent/cli.mjs selftest      # CLI + MCP + vectors
```

Then use the tools in the app. They appear as soon as the bundle activates — in this
session they became callable mid-conversation, without a restart. Ask for
`mcp__bitwave__compare_operands` on `8ADEFEDA85210125` and `FFFFFFFF00000000`; the
canonical answer is `7521012585210125` with popcount 20 and truth counts `23 11 9 21`.

## Limitations

- **Windows-absolute paths.** A linked local bundle for one checkout, not a redistributable
  package.
- **The server must stay runnable.** If `src/core` or `agent/mcp-server.mjs` changes
  incompatibly, the connection fails; the patch, not the code, is what you edit.
- **Tools are read-only.** The six tools compute; they never mutate a document. Changing
  the instrument is still the browser bridge's job (`window.bitwave` setters), which this
  bundle does not expose.
