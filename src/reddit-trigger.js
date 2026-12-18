// Reddit mobile web: offer an old.reddit.com desktop bridge and turn app CTAs
// ("Open App", "Get the app", reddit:// links, store links) into browser-tab
// bridge opens instead of app launches.
(() => {
  const NS = globalThis.__metaFix;
  const AUTH_PATH = /^\/(?:login|register|account|password|signup)(?:\/|$)/i;
  const APP_CTA =
    /^(?:(?:open|get|download|launch|use|view|see)(?: the)? app(?: now)?|(?:open|continue|view|see) in(?: the)? app|(?:open|get|download|launch|view|see)(?: the)? app to .+)$/i;
  let fab = null;

  const isAuthPage = () => AUTH_PATH.test(location.pathname);

  const refreshDebug = (extra) => {
    const path = location.pathname.replace(/[?#].*$/, "").replace(/\/comments\/[^/]+.*/, "/comments/:id").slice(0, 50);
    const lines = [
      "reddit: loaded",
      `site: ${location.hostname}${path}`,
      `oldRedditButton: ${fab ? "shown" : "hidden"}`,
    ];
    if (extra) lines.push(extra);
    NS?.setDebugSection?.("reddit", lines);
  };

  const openBridge = (url) => {
    NS?.log?.("Reddit -> old.reddit bridge", url);
    try {
      const p = browser.runtime.sendMessage({ type: "open-reddit-bridge", url });
      if (p && typeof p.catch === "function") p.catch(() => {});
    } catch (_) {}
  };

  const ensureFab = () => {
    if (isAuthPage() || !document.body) {
      if (fab) { fab.remove(); fab = null; }
      return;
    }
    if (fab && fab.isConnected) return;
    fab = document.createElement("button");
    fab.id = "mf-reddit-desktop";
    fab.dataset.mfUi = "1";
    fab.type = "button";
    fab.textContent = "Old Reddit";
    fab.setAttribute("aria-label", "Open this Reddit page in old Reddit desktop view");
    fab.style.cssText =
      "position:fixed;right:12px;bottom:calc(env(safe-area-inset-bottom,0px) + 76px);z-index:2147483647;" +
      "background:#1a1a1b;color:#fff;border:1px solid rgba(255,255,255,.35);border-radius:20px;padding:9px 13px;" +
      "font:600 13px system-ui,sans-serif;box-shadow:0 2px 8px rgba(0,0,0,.45);user-select:none;" +
      "-webkit-user-select:none;touch-action:manipulation";
    fab.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      refreshDebug("action: tapped button");
      openBridge(location.href);
    });
    document.body.appendChild(fab);
  };

  document.addEventListener("click", (e) => {
    if (!(e.target instanceof Element) || e.target.closest("[data-mf-ui]")) return;
    const el = e.target.closest('a, button, [role="button"]');
    if (!el) return;
    const href = el.getAttribute("href") || "";
    const appHref =
      /^(?:reddit|intent|market|itms-apps|itms-appss):/i.test(href) ||
      /^https?:\/\/(?:play\.google\.com\/store|apps\.apple\.com|itunes\.apple\.com)/i.test(href);
    const aria = (el.getAttribute("aria-label") || "").replace(/\s+/g, " ").trim();
    const text = (el.innerText || el.textContent || "").replace(/\s+/g, " ").trim();
    const appCta = [aria, text].some((label) => label.length > 0 && label.length <= 48 && APP_CTA.test(label));
    if (!appHref && !appCta) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    NS?.log?.("Reddit app CTA intercepted:", aria || text || href);
    refreshDebug("action: app CTA -> old.reddit");
    openBridge(location.href);
  }, true);

  const boot = () => {
    ensureFab();
    refreshDebug();
    setInterval(() => { ensureFab(); refreshDebug(); }, 2000);
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot, { once: true });
  else boot();
})();
