/*!
 * Apple Style for Mermaid — keeps diagrams on the site palette.
 *
 * jekyll-theme-chirpy 7.4.1 renders Mermaid with `theme: 'default'` (light)
 * or `'dark'` and offers no hook for theme variables. This file is loaded
 * synchronously from `_includes/metadata-hook.html`, before the theme's
 * deferred `post.min.js`, and it wraps `mermaid.initialize` so the theme's
 * own call — and the one it repeats after each light/dark toggle — renders
 * with the tokens below instead. Nothing is rendered twice.
 */
(() => {
  /* --- Small accessibility repairs on theme markup -------------
     The theme puts aria-expanded on the collapse <div> as well as on its
     trigger, which is invalid ARIA (axe: aria-allowed-attr, critical), and
     it leaves horizontally scrolling regions out of the tab order. */
  const fixA11y = () => {
    document.querySelectorAll('.collapse[aria-expanded]').forEach((el) => {
      if (el.tagName !== 'BUTTON' && !el.getAttribute('role')) el.removeAttribute('aria-expanded');
    });

    const scrollers = document.querySelectorAll(
      '.content div[class^="language-"] .highlight, .content pre.mermaid, .content .table-wrapper'
    );
    scrollers.forEach((el) => {
      if (el.scrollWidth <= el.clientWidth) return;
      el.setAttribute('tabindex', '0');
      if (!el.getAttribute('role')) el.setAttribute('role', 'group');
      if (!el.getAttribute('aria-label')) el.setAttribute('aria-label', '可横向滚动的内容');
    });

    /* The theme names the previous/next post links only "上一篇"/"下一篇",
       so their accessible name does not contain the visible title. */
    nameNavs();

    document.querySelectorAll('.post-navigation a[aria-label]').forEach((a) => {
      const visible = (a.textContent || '').replace(/\s+/g, ' ').trim();
      const label = a.getAttribute('aria-label');
      if (visible && !label.includes(visible)) a.setAttribute('aria-label', `${label}：${visible}`);
    });
  };

  /* Chirpy puts three <nav> landmarks on an article page and labels only the
     breadcrumb and the prev/next one, so "landmark-unique" fires on every post.
     Name the rest by what they hold. */
  const nameNavs = () => {
    const navs = [
      ['aside#sidebar nav', '站点导航'],
      ['#toc', '文章目录'],
      ['#related-posts nav', '相关文章'],
    ];
    navs.forEach(([selector, label]) => {
      document.querySelectorAll(selector).forEach((nav) => {
        if (!nav.getAttribute('aria-label')) nav.setAttribute('aria-label', label);
      });
    });
  };

  const fixA11ySoon = () => window.setTimeout(fixA11y, 250);

  window.addEventListener('load', fixA11ySoon, { once: true });
  window.addEventListener('message', (event) => {
    if (event.origin !== window.location.origin) return;
    fixA11ySoon();
  });

  /* --- PWA: let an installed device pick up a new deploy ----------------
     jekyll-theme-chirpy ships a byte-identical sw.min.js on every build, so
     the browser never reinstalls it and a phone can keep serving the old
     stylesheet from the old cache indefinitely. When a service worker
     controls this page, compare the stylesheet it has cached with the one the
     server has now, and drop the stale cache once. Guarded per session so a
     failed comparison can never loop. */
  const refreshPwaCache = async () => {
    if (!('serviceWorker' in navigator) || !navigator.serviceWorker.controller) return;
    // One forced reload per session is enough; this only guards a reload loop.
    if (sessionStorage.getItem('aa-pwa-reloaded') === '1') return;

    const link = [...document.querySelectorAll('link[rel="stylesheet"]')].find((l) =>
      /jekyll-theme-chirpy\.css/.test(l.href)
    );
    if (!link) return;

    try {
      const url = new URL(link.href);
      const head = await fetch(`${url.pathname}?aa=${Date.now()}`, { method: 'HEAD', cache: 'no-store' });
      const now = head.headers.get('etag') || head.headers.get('content-length');
      if (!now) return;

      const keys = (await caches.keys()).filter((k) => k.startsWith('chirpy-'));
      for (const key of keys) {
        const cached = await (await caches.open(key)).match(url.href);
        const then = cached && (cached.headers.get('etag') || cached.headers.get('content-length'));
        if (then && then !== now) {
          sessionStorage.setItem('aa-pwa-reloaded', '1');
          await Promise.all(keys.map((k) => caches.delete(k)));
          window.location.reload();
          return;
        }
      }
    } catch {
      /* offline, or a browser without the Cache API: leave it alone */
    }
  };

  window.addEventListener('load', refreshPwaCache, { once: true });

  /* --- Mermaid palette ----------------------------------------- */
  const FONT =
    '-apple-system, BlinkMacSystemFont, "SF Pro Text", "SF Pro Display", "Helvetica Neue", "Segoe UI", system-ui, "PingFang SC", "Hiragino Sans GB", "Noto Sans SC", "Microsoft YaHei", sans-serif';

  const SOFT_NODES =
    '.node rect, .node polygon, .node path { rx: 8; ry: 8; }' +
    '.cluster rect { rx: 10; ry: 10; }' +
    '.edgeLabel rect { rx: 4; ry: 4; }';

  // 4px-grid spacing on every diagram family, and no auto-shrinking: on a
  // narrow screen the diagram keeps its type size and the wrapper scrolls.
  const LAYOUT = {
    flowchart: {
      htmlLabels: true,
      curve: 'basis',
      useMaxWidth: false,
      nodeSpacing: 40,
      rankSpacing: 48,
      padding: 12,
    },
    sequence: { useMaxWidth: false, actorMargin: 48, boxMargin: 8, mirrorActors: false },
    gantt: { useMaxWidth: false },
    journey: { useMaxWidth: false },
    timeline: { useMaxWidth: false },
    class: { useMaxWidth: false },
    state: { useMaxWidth: false },
    er: { useMaxWidth: false },
    pie: { useMaxWidth: false, textPosition: 0.6 },
    mindmap: { useMaxWidth: false },
    gitGraph: { useMaxWidth: false },
  };

  const LIGHT = {
    ...LAYOUT,
    theme: 'base',
    themeCSS: SOFT_NODES,
    fontFamily: FONT,
    themeVariables: {
      fontFamily: FONT,
      fontSize: '16px',
      background: '#f5f5f7',
      primaryColor: '#ffffff',
      primaryTextColor: '#1d1d1f',
      primaryBorderColor: '#86868b',
      secondaryColor: '#e8e8ed',
      secondaryTextColor: '#1d1d1f',
      secondaryBorderColor: '#d2d2d7',
      tertiaryColor: '#f2f2f7',
      tertiaryTextColor: '#1d1d1f',
      tertiaryBorderColor: '#e5e5ea',
      lineColor: '#86868b',
      textColor: '#1d1d1f',
      mainBkg: '#ffffff',
      nodeBorder: '#86868b',
      nodeTextColor: '#1d1d1f',
      clusterBkg: '#e8e8ed',
      clusterBorder: '#d2d2d7',
      titleColor: '#1d1d1f',
      edgeLabelBackground: '#f5f5f7',
      labelBackground: '#f5f5f7',
      noteBkgColor: '#e8f1ff',
      noteTextColor: '#1d1d1f',
      noteBorderColor: '#0071e3',
      actorBkg: '#ffffff',
      actorBorder: '#86868b',
      actorTextColor: '#1d1d1f',
      actorLineColor: '#86868b',
      signalColor: '#86868b',
      signalTextColor: '#1d1d1f',
      labelBoxBkgColor: '#e8e8ed',
      labelBoxBorderColor: '#d2d2d7',
      labelTextColor: '#1d1d1f',
      loopTextColor: '#1d1d1f',
      activationBkgColor: '#f2f2f7',
      activationBorderColor: '#86868b',
      sequenceNumberColor: '#ffffff',
      pie1: '#007aff',
      pie2: '#34c759',
      pie3: '#ff9500',
      pie4: '#ff2d55',
      pie5: '#af52de',
      pie6: '#5ac8fa',
      pie7: '#a2845e',
      pie8: '#8e8e93',
      pieTitleTextSize: '14px',
      pieSectionTextSize: '13px',
      pieLegendTextSize: '13px',
    },
  };

  const DARK = {
    ...LAYOUT,
    theme: 'base',
    themeCSS: SOFT_NODES,
    fontFamily: FONT,
    themeVariables: {
      fontFamily: FONT,
      fontSize: '16px',
      background: '#000000',
      primaryColor: '#1c1c1e',
      primaryTextColor: '#f5f5f7',
      primaryBorderColor: '#636366',
      secondaryColor: '#2c2c2e',
      secondaryTextColor: '#f5f5f7',
      secondaryBorderColor: '#48484a',
      tertiaryColor: '#1c1c1e',
      tertiaryTextColor: '#f5f5f7',
      tertiaryBorderColor: '#3a3a3c',
      lineColor: '#98989d',
      textColor: '#f5f5f7',
      mainBkg: '#1c1c1e',
      nodeBorder: '#636366',
      nodeTextColor: '#f5f5f7',
      clusterBkg: '#1c1c1e',
      clusterBorder: '#3a3a3c',
      titleColor: '#f5f5f7',
      edgeLabelBackground: '#000000',
      labelBackground: '#000000',
      noteBkgColor: '#0a2a4a',
      noteTextColor: '#f5f5f7',
      noteBorderColor: '#0a84ff',
      actorBkg: '#1c1c1e',
      actorBorder: '#636366',
      actorTextColor: '#f5f5f7',
      actorLineColor: '#98989d',
      signalColor: '#98989d',
      signalTextColor: '#f5f5f7',
      labelBoxBkgColor: '#1c1c1e',
      labelBoxBorderColor: '#3a3a3c',
      labelTextColor: '#f5f5f7',
      loopTextColor: '#f5f5f7',
      activationBkgColor: '#2c2c2e',
      activationBorderColor: '#636366',
      sequenceNumberColor: '#1c1c1e',
      pie1: '#0a84ff',
      pie2: '#30d158',
      pie3: '#ff9f0a',
      pie4: '#ff375f',
      pie5: '#bf5af2',
      pie6: '#64d2ff',
      pie7: '#ac8e68',
      pie8: '#98989d',
      pieTitleTextSize: '14px',
      pieSectionTextSize: '13px',
      pieLegendTextSize: '13px',
    },
  };

  const isDark = () => {
    const mode = document.documentElement.getAttribute('data-mode');
    if (mode) return mode === 'dark';
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  };

  const patch = (api) => {
    if (!api || typeof api.initialize !== 'function' || api.cfPatched) return api;
    const initialize = api.initialize.bind(api);
    api.initialize = (options) => {
      // Keep whatever the caller asked for, except the parts Apple Style owns.
      initialize({ ...options, ...(isDark() ? DARK : LIGHT) });
    };
    api.cfPatched = true;
    return api;
  };

  // Mermaid arrives from the CDN bundle later and assigns `window.mermaid`,
  // so wrap the property now and patch the API the moment it is assigned.
  if (window.mermaid) {
    patch(window.mermaid);
  } else {
    let api;
    Object.defineProperty(window, 'mermaid', {
      configurable: true,
      get: () => api,
      set: (value) => {
        api = patch(value);
      },
    });
  }
})();
