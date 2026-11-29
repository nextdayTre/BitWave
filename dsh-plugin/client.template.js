// Source for client.js. `node dsh-plugin/build.mjs` inlines bitwave-v2.html at
// the marker below and writes client.js. Edit this file, never client.js.
window.__ModuleLoader__.load({
  id: '@local/bitwave-page',
  factory(require) {
    const React = require('react');
    const h = React.createElement;

    /** Left-sidebar panel id; also the `main` slot key that renders the page. */
    const PANEL_ID = 'bitwave';

    /**
     * The shipped single-file instrument (bitwave-v2.html), inlined verbatim by
     * the build step. It is a complete document — no network, no build deps — so
     * the page can embed it without a route, an asset server or a second origin.
     */
    const HTML = /*__BITWAVE_HTML__*/ null;

    const label = 'BitWave';

    const STATUS = 'links inert · share from bitwave-v2.html';
    const STATUS_TITLE =
      'BitWave mirrors its state into its own URL fragment, which does nothing inside the app. ' +
      'Open bitwave-v2.html directly to make a shareable link.';

    const messageStyle = {
      padding: 16,
      color: 'var(--dsw-alias-label-primary)',
      font: 'inherit',
      fontSize: 13,
      lineHeight: '18px',
    };

    /**
     * Diagnostic state for the sidebar label. A panel is only reachable if a
     * `main` entry with a matching key exists — the layout throws on an
     * unregistered panel id — so when that registration fails the entry is dead
     * and there is no page in which to report it. The label renders either way,
     * so it carries the state.
     */
    let mainState = 'pending';
    let mainError = '';

    function panelLabel() {
      if (mainState === 'ok') return label;
      if (mainState === 'failed') return `${label} ✗ ${mainError.slice(0, 48)}`;
      return `${label} …`;
    }

    /** Sidebar glyph: five nibble bars, the instrument's own visual signature. */
    function BitWaveIcon({ size = 18 }) {
      return h(
        'svg',
        {
          viewBox: '0 0 24 24',
          width: size,
          height: size,
          fill: 'none',
          stroke: 'currentColor',
          strokeWidth: 1.8,
          strokeLinecap: 'round',
          'aria-hidden': true,
          style: { display: 'block' },
        },
        h('path', { d: 'M4 9v6' }),
        h('path', { d: 'M8 6v12' }),
        h('path', { d: 'M12 8v8' }),
        h('path', { d: 'M16 5v14' }),
        h('path', { d: 'M20 10v4' }),
      );
    }

    /**
     * Build the page. It closes over `ctx` so the strip can offer the one exit a
     * keyboard user cannot reach: while focus is inside the embedded document the
     * host's shortcuts are inert, so "Back to chat" is the reliable way out.
     *
     * Chrome uses host theme tokens, so it follows light and dark switching; the
     * embedded instrument keeps its own colours by design.
     */
    function createPage(ctx) {
      /**
       * Cordis throws on property access to a service the plugin does not inject
       * (`cannot get property "layout" without inject`), and `createPage` runs
       * while building the registration arguments — so touching `ctx.layout`
       * here would kill the `main` registration before it happened. `ctx.get` is
       * the documented optional-service lookup and cannot throw that way.
       */
      function layout() {
        try {
          return typeof ctx.get === "function" ? ctx.get("layout") : undefined;
        } catch {
          return undefined;
        }
      }

      function backToChat() {
        try {
          layout()?.selectPanel(null);
        } catch {
          // The layout owns navigation; if it refuses, the sidebar still works.
        }
      }

      function renderPage() {
        const canNavigate = typeof layout()?.selectPanel === "function";

        if (typeof HTML !== 'string' || HTML.length === 0) {
          return h(
            'div',
            { style: messageStyle },
            'BitWave has no embedded instrument — run `node dsh-plugin/build.mjs` and restart.',
          );
        }

        return h(
          'div',
          {
            style: {
              display: 'flex',
              flexDirection: 'column',
              flex: '1 1 auto',
              height: '100%',
              minHeight: 0,
              background: 'var(--dsw-alias-bg-base)',
              font: 'inherit',
            },
          },
          h(
            'div',
            {
              style: {
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                flex: '0 0 auto',
                height: 32,
                padding: '0 12px',
                borderBottom: '0.5px solid var(--dsw-alias-border-l3)',
                fontSize: 12,
                lineHeight: '16px',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
              },
            },
            h(
              'span',
              {
                style: {
                  flex: '0 0 auto',
                  fontWeight: 600,
                  color: 'var(--dsw-alias-label-primary)',
                },
              },
              label,
            ),
            canNavigate &&
              h(
                'button',
                {
                  type: 'button',
                  onClick: backToChat,
                  style: {
                    flex: '0 0 auto',
                    height: 22,
                    padding: '0 8px',
                    borderRadius: 6,
                    border: '0.5px solid var(--dsw-alias-border-l2)',
                    background: 'transparent',
                    color: 'var(--dsw-alias-label-secondary)',
                    font: 'inherit',
                    fontSize: 12,
                    lineHeight: '20px',
                    cursor: 'pointer',
                  },
                },
                'Back to chat',
              ),
            h('span', { style: { flex: '1 1 auto', minWidth: 0 } }),
            h(
              'span',
              {
                title: STATUS_TITLE,
                style: {
                  flex: '0 1 auto',
                  minWidth: 0,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  color: 'var(--dsw-alias-label-tertiary)',
                },
              },
              STATUS,
            ),
          ),
          h('iframe', {
            srcDoc: HTML,
            title: label,
            style: {
              flex: '1 1 auto',
              display: 'block',
              width: '100%',
              minHeight: 0,
              border: 0,
              background: 'var(--dsw-alias-bg-base)',
            },
          }),
        );
      }

      return function BitWavePage() {
        try {
          return renderPage();
        } catch (error) {
          return h(
            'div',
            { style: messageStyle },
            `BitWave page failed to render: ${String((error && error.message) || error)}`,
          );
        }
      };
    }

    return {
      inject: ['slots'],
      apply(ctx) {
        // The left-sidebar entry. Clicking it selects PANEL_ID, which the layout
        // resolves to the `main` entry registered below.
        ctx.slots.inject('sidebar.panellist', () =>
          ctx.slots.register(
            {
              name: 'sidebar.panellist',
              id: PANEL_ID,
              order: 5,
              label: panelLabel,
            },
            BitWaveIcon,
          ),
        );

        // The page body, keyed by the same id the layout passes as `entryKey`.
        // A failure here is otherwise invisible, so record it for the label.
        ctx.slots.inject('main', () => {
          try {
            const dispose = ctx.slots.register({ name: 'main', key: PANEL_ID }, createPage(ctx));
            mainState = 'ok';
            return dispose;
          } catch (error) {
            mainState = 'failed';
            mainError = String((error && error.message) || error);
            return () => {};
          }
        });
      },
    };
  },
});
