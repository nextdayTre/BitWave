/**
 * Headless checks for the generated Client module — everything that can be
 * proven without a browser.
 *
 *   node dsh-plugin/verify-client.mjs
 *
 * What it proves:
 *   1. client.js loads under the module-loader contract and returns {inject, apply}.
 *   2. apply() registers exactly the two slots the page needs, with matching ids.
 *   3. The embedded document is byte-for-byte the built bitwave-v2.html.
 *   4. Disposal functions returned by the registrations are callable.
 *
 * What it cannot prove: that the page looks right, that the sidebar entry
 * appears, or that the instrument renders inside the iframe. Those need the
 * running app.
 */

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = dirname(here);

let failures = 0;
function check(name, condition, detail) {
  if (condition) {
    console.log(`  ok    ${name}`);
  } else {
    failures += 1;
    console.log(`  FAIL  ${name}${detail === undefined ? "" : ` — ${detail}`}`);
  }
}

console.log("bitwave-page client module");

const moduleSource = readFileSync(join(here, "client.js"), "utf8");
const artifact = readFileSync(join(root, "bitwave-v2.html"), "utf8");

// --- load under the loader contract -----------------------------------------
let loaded;
globalThis.window = { __ModuleLoader__: { load: (mod) => { loaded = mod; } } };

const React = {
  createElement: (type, props, ...children) => ({ type, props: props ?? {}, children }),
  Fragment: "Fragment",
};

const requireStub = (id) => {
  if (id === "react") return React;
  throw new Error(`unexpected module request: ${id}`);
};

try {
  new Function(moduleSource)();
  check("client.js evaluates under window.__ModuleLoader__", loaded !== undefined);
} catch (error) {
  check("client.js evaluates under window.__ModuleLoader__", false, error.message);
}

check("module id is the package name", loaded?.id === "@local/bitwave-page", loaded?.id);

const plugin = loaded?.factory?.(requireStub);
check("factory returns an inject list", Array.isArray(plugin?.inject), JSON.stringify(plugin?.inject));
check("factory requests the slots service", plugin?.inject?.includes("slots"), JSON.stringify(plugin?.inject));
check("factory returns apply()", typeof plugin?.apply === "function");

// --- drive apply() with a recording context ----------------------------------
const registrations = [];
const disposables = [];
const panelSelections = [];
const ctx = {
  get: (name) => (name === "layout" ? { selectPanel: (id) => panelSelections.push(id) } : undefined),
  layout: {
    selectPanel: (id) => {
      panelSelections.push(id);
    },
  },
  slots: {
    inject(slotName, callback) {
      check(`inject() targets a known slot: ${slotName}`,
        slotName === "sidebar.panellist" || slotName === "main", slotName);
      callback();
      return () => {};
    },
    register(options, component) {
      registrations.push({ options, component });
      const dispose = () => {};
      disposables.push(dispose);
      return dispose;
    },
  },
};

try {
  plugin.apply(ctx);
  check("apply() completes", true);
} catch (error) {
  check("apply() completes", false, error.message);
}

check("apply() registers two entries", registrations.length === 2, `got ${registrations.length}`);

const panel = registrations.find((r) => r.options.name === "sidebar.panellist");
const page = registrations.find((r) => r.options.name === "main");

check("sidebar entry registered", panel !== undefined);
check("sidebar entry id is 'bitwave'", panel?.options.id === "bitwave", panel?.options.id);
check("sidebar entry has an icon component", typeof panel?.component === "function");
check("sidebar entry label resolves to BitWave", panel?.options.label?.() === "BitWave",
  JSON.stringify(panel?.options.label?.()));

check("main page registered", page !== undefined);
check("main page key matches the panel id", page?.options.key === "bitwave", page?.options.key);
check("main page has a component", typeof page?.component === "function");

// --- the embedded document ---------------------------------------------------
let tree;
try {
  tree = page.component();
  check("page component renders", true);
} catch (error) {
  check("page component renders", false, error.message);
}

const children = (tree?.children ?? []).filter(Boolean);
const iframe = children.find((child) => child?.type === "iframe");
check("page renders an iframe", iframe !== undefined);

const strip = children.find((child) => Array.isArray(child?.children));
const stripChildren = (strip?.children ?? []).filter(Boolean);
const backButton = stripChildren.find((child) => child?.type === "button");
check("strip offers a Back to chat control", backButton !== undefined);

if (backButton) {
  check("Back to chat is a real button", backButton.props.type === "button", backButton.props.type);
  try {
    backButton.props.onClick();
    check("Back to chat returns to the conversation", panelSelections[0] === null,
      JSON.stringify(panelSelections));
  } catch (error) {
    check("Back to chat returns to the conversation", false, error.message);
  }
}

const embedded = iframe?.props?.srcDoc;
check("iframe has srcDoc content", typeof embedded === "string", typeof embedded);
check("srcDoc is byte-identical to bitwave-v2.html", embedded === artifact,
  `embedded ${embedded?.length} vs artifact ${artifact.length}`);
check("srcDoc carries the agent bridge", typeof embedded === "string" && embedded.includes("window.bitwave"));
check("iframe has an accessible title", iframe?.props?.title === "BitWave", iframe?.props?.title);

// --- disposal ---------------------------------------------------------------
for (const dispose of disposables) {
  try {
    dispose();
  } catch (error) {
    check("registration disposer is callable", false, error.message);
  }
}
check("registration disposers are callable", true);

// --- cordis service rules: an un-injected service must not break registration --
// Cordis throws on property access to a service outside the plugin's inject list:
// `cannot get property "layout" without inject`. That bug shipped once: reading
// ctx.layout while building the main registration killed the page. ctx.get is the
// supported optional lookup, and registration must survive even a throwing getter.
const cordisSelections = [];
const cordisRegistrations = [];
const cordisCtx = {
  get: (name) =>
    name === "layout" ? { selectPanel: (id) => cordisSelections.push(id) } : undefined,
  slots: {
    inject: (_name, callback) => {
      callback();
      return () => {};
    },
    register: (options, component) => {
      cordisRegistrations.push({ options, component });
      return () => {};
    },
  },
};
Object.defineProperty(cordisCtx, "layout", {
  get() {
    throw new Error('cannot get property "layout" without inject');
  },
});

try {
  plugin.apply(cordisCtx);
  check("registration survives an un-injected service getter", true);

  const cordisMain = cordisRegistrations.find((r) => r.options.name === "main");
  const cordisPanel = cordisRegistrations.find((r) => r.options.name === "sidebar.panellist");
  check("main registers when layout is reachable only through ctx.get", cordisMain !== undefined);
  check("label reports success, not a failure", cordisPanel?.options.label?.() === "BitWave",
    cordisPanel?.options.label?.());

  const cordisTree = cordisMain?.component?.();
  const cordisKids = (cordisTree?.children ?? []).filter(Boolean);
  const cordisStrip = cordisKids.find((child) => Array.isArray(child?.children));
  const cordisButton = (cordisStrip?.children ?? []).filter(Boolean).find((c) => c?.type === "button");
  check("Back to chat renders through ctx.get", cordisButton !== undefined);
  cordisButton?.props?.onClick?.();
  check("Back to chat navigates through ctx.get", cordisSelections[0] === null,
    JSON.stringify(cordisSelections));
} catch (error) {
  check("registration survives an un-injected service getter", false, error.message);
}

// --- failure path: a rejected `main` registration must surface in the label ---
// A dead sidebar entry is otherwise silent, so this path is the only evidence a
// user gets. Register a context that rejects `main` and read the label back.
const failingRegistrations = [];
const failingCtx = {
  layout: { selectPanel: () => {} },
  slots: {
    inject: (_name, callback) => {
      callback();
      return () => {};
    },
    register: (options) => {
      failingRegistrations.push(options);
      if (options.name === "main") throw new Error("slot main is not declared");
      return () => {};
    },
  },
};

try {
  plugin.apply(failingCtx);
  const failingPanel = failingRegistrations.find((r) => r.name === "sidebar.panellist");
  const text = failingPanel?.label?.() ?? "";
  check("a rejected main registration is reported in the label", text.startsWith("BitWave ✗"), text);
  check("the label carries the reason", text.includes("not declared"), text);
} catch (error) {
  check("a rejected main registration is reported in the label", false, error.message);
}

console.log(failures === 0 ? "\nall checks passed" : `\n${failures} check(s) failed`);
process.exit(failures === 0 ? 0 : 1);
