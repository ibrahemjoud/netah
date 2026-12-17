// Shared helpers for all content scripts (isolated world).
(() => {
  const NS = (globalThis.__metaFix = globalThis.__metaFix || {});
  NS.debug = false;
  NS.hiddenEls = new Set();
  NS.debugSections = {};

  const MODAL_SELECTOR = '[role="dialog"], [role="alertdialog"], [aria-modal="true"]';
  const SHELL_SELECTOR = 'main, nav, header, [role="main"], [role="navigation"], [role="banner"]';

  const debugByUrl = (() => {
    try {
      return new URLSearchParams(location.search).get("mfdebug") === "1" || location.hash === "#mfdebug";
    } catch (_) { return false; }
  })();

  NS.log = (...args) => { if (NS.debug) console.debug("[Netah]", ...args); };

  // --- Local debug panel (no personal content; structure/state only) ---
  let debugBox = null;
  NS.setDebugSection = (name, lines) => {
    NS.debugSections[name] = lines;
    if (NS.debug) NS.renderDebug();
  };
  NS.renderDebug = () => {
    if (!NS.debug) {
      if (debugBox) { debugBox.remove(); debugBox = null; }
      return;
    }
    const lines = [];
    for (const name of Object.keys(NS.debugSections)) lines.push(...NS.debugSections[name]);
    if (!lines.length) {
      if (debugBox) { debugBox.remove(); debugBox = null; }
      return;
    }
    const host = document.documentElement || document.body;
    if (!host) return;
    if (!debugBox || !debugBox.isConnected) {
      debugBox = document.createElement("div");
      debugBox.id = "mf-debug";
      debugBox.dataset.mfUi = "1";
      debugBox.style.cssText =
        "position:fixed;left:6px;bottom:84px;z-index:2147483647;max-width:min(92vw,420px);" +
        "max-height:38vh;overflow:auto;padding:6px 8px;border-radius:6px;background:rgba(0,0,0,.8);" +
        "color:#fff;font:11px/1.35 monospace;white-space:pre-wrap;word-break:break-word;" +
        "pointer-events:none;opacity:.95";
      host.appendChild(debugBox);
    }
    debugBox.textContent = lines.join("\n");
  };

  NS.ready = browser.storage.local.get({ debug: false }).then((v) => {
    NS.debug = !!v.debug || debugByUrl;
    NS.renderDebug();
  });
  browser.storage.onChanged.addListener((changes) => {
    if (changes.debug) {
      NS.debug = !!changes.debug.newValue || debugByUrl;
      NS.renderDebug();
    }
  });

  // Never touch authentication, payment or security flows.
  const PROTECTED_PATH = /\/(login|checkpoint|two_step_verification|two_factor|security|payments?|recover|accounts\/(login|emailsignup|password))/i;
  NS.isProtectedPage = () => PROTECTED_PATH.test(location.pathname);
  NS.containsSensitiveInput = (el) =>
    !!el.querySelector('input[type="password"], input[autocomplete*="one-time-code"], input[name="approvals_code"]');

  NS.isFloating = (el) => {
    const pos = getComputedStyle(el).position;
    return pos === "fixed" || pos === "sticky";
  };

  NS.hide = (el, reason) => {
    if (!el || el.dataset.mfHidden) return false;
    el.dataset.mfHidden = reason;
    el.style.setProperty("display", "none", "important");
    NS.hiddenEls.add(el);
    NS.log("hid element:", reason, el);
    return true;
  };

  // Keep an overlay/backdrop wrapper, but never climb into the app shell.
  NS.findOverlayAncestor = (el) => {
    for (let n = el; n && n !== document.body && n !== document.documentElement; n = n.parentElement) {
      const modal = !!n.matches?.(MODAL_SELECTOR);
      if (modal || NS.isFloating(n)) {
        let top = n;
        while (top.parentElement && top.parentElement !== document.body && top.parentElement !== document.documentElement) {
          const p = top.parentElement;
          if (!NS.isFloating(p)) break;
          if (p.matches(SHELL_SELECTOR) || p.querySelector(SHELL_SELECTOR)) break;
          top = p;
        }
        return top;
      }
    }
    return null;
  };

  NS.looksLikeShell = (el) => !!el?.matches?.(SHELL_SELECTOR) || !!el?.querySelector?.(SHELL_SELECTOR);

  // Scroll lock is applied through a stylesheet class while one of our hidden overlays
  // is still in the DOM, then cleanly removed. No permanent inline !important overrides.
  let scrollStyleAdded = false;
  const ensureScrollStyle = () => {
    if (scrollStyleAdded) return;
    scrollStyleAdded = true;
    const style = document.createElement("style");
    style.id = "mf-scroll-style";
    style.textContent =
      "html[data-mf-scroll-unlocked], html[data-mf-scroll-unlocked] body {" +
      "overflow:auto !important;overflow-y:auto !important;}" +
      "html[data-mf-scroll-unlocked] body {position:static !important;touch-action:auto !important;}";
    (document.head || document.documentElement).appendChild(style);
  };
  NS.updateScrollLock = () => {
    for (const el of NS.hiddenEls) if (!el.isConnected) NS.hiddenEls.delete(el);
    const root = document.documentElement;
    const count = NS.hiddenEls.size;
    if (!root) return count;
    if (count > 0) {
      ensureScrollStyle();
      root.setAttribute("data-mf-scroll-unlocked", "1");
    } else {
      root.removeAttribute("data-mf-scroll-unlocked");
    }
    return count;
  };

  const textOf = (el) => (el.innerText || el.textContent || "").replace(/\s+/g, " ").trim().toLowerCase();

  const checkAppLinkOverlay = (a, rules) => {
    const box = NS.findOverlayAncestor(a);
    if (!box || NS.containsSensitiveInput(box)) return false;
    const modal = box.matches(MODAL_SELECTOR) || !!box.querySelector(MODAL_SELECTOR);
    if (!modal) {
      if (NS.looksLikeShell(box)) return false;
      if (box.getBoundingClientRect().height > window.innerHeight * 0.65) return false;
    }
    return NS.hide(box, "app-link overlay");
  };

  const checkDialog = (el, rules) => {
    if (el.dataset.mfHidden || NS.containsSensitiveInput(el)) return false;
    const t = textOf(el);
    if (!t || t.length > (rules.maxTextLength || 400)) return false;
    if (!rules.textPatterns.some((re) => re.test(t))) return false;
    const box = NS.findOverlayAncestor(el) || el;
    if (box !== el) {
      if (NS.containsSensitiveInput(box)) return false;
      if (NS.looksLikeShell(box) && !box.matches(MODAL_SELECTOR)) return false;
    }
    return NS.hide(box, "app-prompt dialog");
  };

  const checkBanner = (el, rules) => {
    if (!(el instanceof Element) || el.dataset.mfHidden) return false;
    if (!NS.isFloating(el)) return false;
    if (el.matches(SHELL_SELECTOR) || el.querySelector(SHELL_SELECTOR)) return false;
    if (NS.containsSensitiveInput(el)) return false;
    const t = textOf(el);
    if (!t || t.length > (rules.maxBannerTextLength || 260)) return false;
    if (!rules.textPatterns.some((re) => re.test(t))) return false;
    return NS.hide(el, "app-prompt banner");
  };

  // rules: { appLinkSelector, textPatterns: [RegExp], maxTextLength, maxBannerTextLength }
  NS.start = (rules) => {
    const pending = new Set();
    let initial = true;
    let scheduled = false;

    const run = () => {
      if (NS.isProtectedPage()) { NS.updateScrollLock(); return; }
      const roots = initial ? [document.documentElement] : [...pending];
      initial = false;
      pending.clear();

      // Dialogs are few: scan them on every pass, including ones whose text changed in place.
      for (const el of document.querySelectorAll(MODAL_SELECTOR)) {
        try { checkDialog(el, rules); } catch (e) { NS.log("dialog check error", e); }
      }

      // App-store links and app-link overlays are checked in the initial tree and in added subtrees.
      for (const r of roots) {
        if (!(r instanceof Element) || !r.isConnected) continue;
        try {
          if (r.matches(rules.appLinkSelector)) checkAppLinkOverlay(r, rules);
          for (const a of r.querySelectorAll(rules.appLinkSelector)) checkAppLinkOverlay(a, rules);
        } catch (e) { NS.log("app-link check error", e); }
      }

      // Floating banners: walk the initial tree once, then only newly added subtrees (bounded).
      const seen = new Set();
      let budget = 3500;
      const skipWalk = (el) =>
        !(el instanceof Element) || seen.has(el) || el.matches("script,style,link,meta,template,noscript,svg,head");
      const walk = (start) => {
        if (!(start instanceof Element) || seen.has(start) || budget <= 0) return;
        const stack = [start];
        while (stack.length && budget > 0) {
          const el = stack.pop();
          if (skipWalk(el)) continue;
          seen.add(el);
          budget--;
          try { checkBanner(el, rules); } catch (e) { NS.log("banner check error", e); }
          for (const c of el.children) stack.push(c);
        }
      };
      for (const r of roots) walk(r);

      const hidden = NS.updateScrollLock();
      NS.log("cleanup pass:", { roots: roots.length, hidden, budget });
    };

    const schedule = () => {
      if (scheduled) return;
      scheduled = true;
      setTimeout(() => {
        scheduled = false;
        try { run(); } catch (e) { NS.log("cleanup error", e); }
      }, 150);
    };

    const attach = () => {
      const target = document.documentElement;
      if (!target) return;
      new MutationObserver((muts) => {
        for (const m of muts) {
          if (m.type === "attributes") {
            if (m.target instanceof Element) pending.add(m.target);
          } else {
            for (const n of m.addedNodes) if (n instanceof Element) pending.add(n);
          }
        }
        schedule();
      }).observe(target, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ["role", "aria-modal"],
      });
      schedule();
    };
    if (document.documentElement) attach();
    else document.addEventListener("DOMContentLoaded", attach, { once: true });
    NS.ready.then(() => NS.log("cleanup started on", location.hostname));
  };
})();
