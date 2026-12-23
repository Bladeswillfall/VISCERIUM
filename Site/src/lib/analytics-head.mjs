// Use Rybbit's native opt-out key for all configured usage analytics.
export const analyticsOptOutKey = 'disable-rybbit';

export function analyticsHead(analytics) {
  const scripts = [];
  if (analytics?.cloudflare?.enabled) {
    scripts.push({
      type: 'module',
      src: `https://static.cloudflareinsights.com/beacon.min.js?token=${encodeURIComponent(analytics.cloudflare.token)}`,
    });
  }
  if (analytics?.rybbit?.enabled) {
    scripts.push({
      src: `${analytics.rybbit.host}/api/script.js`,
      'data-site-id': analytics.rybbit.siteId,
      fetchpriority: 'low',
    });
  }
  if (!scripts.length) return [];

  return [{
    tag: 'script',
    attrs: { id: 'usage-analytics-init' },
    content: `
      (() => {
        const key = ${JSON.stringify(analyticsOptOutKey)};
        function allowed() {
          try { return localStorage.getItem(key) === null; }
          catch { return false; }
        }
        const enabled = allowed();
        // Reload other open pages and restored history entries when the preference changes.
        function sync() {
          if (allowed() !== enabled) location.reload();
        }
        window.addEventListener('storage', (event) => {
          if (event.key === key || event.key === null) sync();
        });
        window.addEventListener('pageshow', (event) => {
          if (event.persisted) sync();
        });
        if (!enabled) return;
        for (const attrs of ${JSON.stringify(scripts).replaceAll('<', '\\u003c')}) {
          const script = document.createElement('script');
          for (const [name, value] of Object.entries(attrs)) script.setAttribute(name, value);
          document.head.append(script);
        }
      })();
    `,
  }];
}
