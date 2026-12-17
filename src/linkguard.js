// App-link guard (isolated world): keeps navigation inside Firefox.
(() => {
  const NS = globalThis.__metaFix;
  const APP_SCHEME = /^(fb|fb-messenger|fb-messenger-share|instagram|intent|market|itms-apps|itms-appss):/i;
  const STORE_HTTP = /^https?:\/\/(play\.google\.com\/store|apps\.apple\.com|itunes\.apple\.com|app\.adjust\.com|[a-z0-9-]+\.onelink\.me)\b/i;
  const APP_PROMPT_TEXT = /\bopen (?:in )?(?:the )?(?:facebook|messenger|instagram)?\s*app\b/i;

  // Returns a web URL, "" to block, or null if the URL is not app-related.
  NS.rewriteAppUrl = (raw) => {
    if (!raw) return null;
    const url = String(raw).trim();
    if (STORE_HTTP.test(url)) return "";
    if (!APP_SCHEME.test(url)) return null;

    if (/^intent:/i.test(url)) {
      const fb = url.match(/S\.browser_fallback_url=([^;]+)/);
      if (fb) {
        try {
          const dest = decodeURIComponent(fb[1]);
          if (/^https?:/i.test(dest) && !STORE_HTTP.test(dest)) return dest;
        } catch (_) {}
        return "";
      }
      const m = url.match(/^intent:\/\/([^#]*)#Intent;(?:[^;]*;)*?scheme=(https?);/i);
      if (m) return `${m[2]}://${m[1]}`;
      return "";
    }

    let m;
    if ((m = url.match(/^fb:\/\/(?:profile|user)\/(\d+)/i))) return `https://m.facebook.com/profile.php?id=${m[1]}`;
    if ((m = url.match(/^fb:\/\/page\/(\d+)/i))) return `https://m.facebook.com/${m[1]}`;
    if ((m = url.match(/^fb:\/\/group\/(\d+)/i))) return `https://m.facebook.com/groups/${m[1]}/`;
    if ((m = url.match(/^fb:\/\/event\/(\d+)/i))) return `https://m.facebook.com/events/${m[1]}/`;
    if ((m = url.match(/^fb:\/\/facewebmodal\/f\?href=([^&]+)/i))) {
      try {
        const dest = decodeURIComponent(m[1]);
        if (/^https?:\/\//i.test(dest) && !STORE_HTTP.test(dest)) return dest;
      } catch (_) {}
      return "";
    }
    if ((m = url.match(/^instagram:\/\/user\?username=([\w.]+)/i))) return `https://www.instagram.com/${m[1]}/`;
    if ((m = url.match(/^instagram:\/\/(?:tag|explore\/tags)\/?\??(?:name=)?([\w]+)/i))) return `https://www.instagram.com/explore/tags/${m[1]}/`;
    return ""; // no known web equivalent: block, stay in Firefox
  };

  const sendBridge = (url) => {
    try {
      const p = browser.runtime.sendMessage({ type: "open-messenger-bridge", url });
      if (p && typeof p.catch === "function") p.catch(() => {});
    } catch (_) {}
  };

  const handle = (e) => {
    if (NS.isProtectedPage?.()) return;
    const rawHref = e.target?.closest?.("a[href]")?.getAttribute("href");
    if (rawHref) {
      if (/^fb-messenger:|^fb:\/\/(?:messaging|messenger)(?:\/|$)/i.test(rawHref)) {
        e.preventDefault();
        e.stopImmediatePropagation();
        NS.log("messenger link -> bridge", rawHref);
        sendBridge(rawHref);
        return;
      }
      const target = NS.rewriteAppUrl(rawHref);
      if (target !== null) {
        e.preventDefault();
        e.stopImmediatePropagation();
        NS.log("app link", rawHref, "->", target || "(blocked)");
        if (target) location.assign(target);
        return;
      }
    }

    // Non-anchor "Open in app" controls: block the app launch; the page stays in Firefox.
    const control = e.target?.closest?.('button, [role="button"], [role="link"]');
    if (!control || control.closest("[data-mf-ui]")) return;
    const label = (control.getAttribute("aria-label") || control.textContent || "").replace(/\s+/g, " ").trim();
    if (label.length && label.length <= 80 && APP_PROMPT_TEXT.test(label)) {
      e.preventDefault();
      e.stopImmediatePropagation();
      NS.log("blocked app prompt control:", label);
    }
  };
  document.addEventListener("click", handle, true);
  document.addEventListener("auxclick", handle, true);

  // Remove hidden iframes / meta refreshes that fire app schemes on load.
  const sweep = (root) => {
    for (const el of root.querySelectorAll?.("iframe[src], meta[http-equiv='refresh']") || []) {
      const src = el.tagName === "IFRAME" ? el.getAttribute("src") : (el.content || "").split(/url=/i)[1];
      if (src && NS.rewriteAppUrl(src) !== null) { NS.log("removed launcher", el.tagName, src); el.remove(); }
    }
  };
  new MutationObserver((muts) => {
    for (const m of muts) for (const n of m.addedNodes) if (n.nodeType === 1) {
      if (n.matches?.("iframe, meta")) sweep(n.parentNode || document); else sweep(n);
    }
  }).observe(document, { childList: true, subtree: true });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => sweep(document), { once: true });
  else sweep(document);
})();
