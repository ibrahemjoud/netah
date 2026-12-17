(() => {
  const NS = globalThis.__metaFix;
  const BUILTIN = [
    'a[href^="/messages"]',
    'a[href*="facebook.com/messages"]',
    'a[href*="messenger.com"]',
    'a[href^="fb-messenger:"]',
    '[aria-label="Messenger"]',
    '[aria-label="Messages"]',
    '[aria-label^="Messenger,"]',
    '[aria-label^="Messages,"]',
    '#messages_jewel a',
    '[data-sigil*="messenger"]',
  ];

  let custom = [];
  let alwaysShowFab = false;
  let fab = null;
  let picking = false;
  let pressTimer = null;
  let longPressed = false;
  let pickHandler = null;
  let pickTimer = null;
  let lastAction = "idle";

  const valid = (s) => { try { document.createDocumentFragment().querySelector(s); return true; } catch (_) { return false; } };
  const allSelectors = () => [...BUILTIN, ...custom.filter(valid)];
  const selectorList = () => allSelectors().join(",");

  const isVisible = (el) => {
    if (!(el instanceof Element) || !el.isConnected) return false;
    if (el.closest("[data-mf-ui]")) return false;
    const cs = getComputedStyle(el);
    if (cs.display === "none" || cs.visibility === "hidden" || cs.visibility === "collapse") return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  };

  const findVisibleIcon = () => {
    let list;
    try { list = document.querySelectorAll(selectorList()); } catch (_) { return null; }
    for (const el of list) if (isVisible(el)) return el;
    return null;
  };

  const iconPresent = () => !!findVisibleIcon();

  const openBridge = (url) => {
    try {
      const p = browser.runtime.sendMessage({ type: "open-messenger-bridge", url });
      if (p && typeof p.catch === "function") p.catch(() => {});
    } catch (_) {}
  };

  const refreshDebug = () => {
    const icon = findVisibleIcon();
    const label = icon ? (icon.getAttribute("aria-label") || icon.getAttribute("href") || "").slice(0, 48) : "";
    NS.setDebugSection?.("trigger", [
      "trigger: loaded",
      `site: ${location.hostname}${location.pathname.replace(/[?#].*$/, "").slice(0, 40)}`,
      `visibleIcon: ${icon ? icon.tagName.toLowerCase() + (label ? " (" + label + ")" : "") : "no"}`,
      `fab: ${fab ? "shown" : "hidden"} | alwaysFab: ${alwaysShowFab} | picking: ${picking}`,
      `last: ${lastAction}`,
    ]);
  };

  const toast = (text) => {
    const t = document.createElement("div");
    t.dataset.mfUi = "1";
    t.textContent = text;
    t.style.cssText =
      "position:fixed;left:50%;bottom:90px;transform:translateX(-50%);background:#222;color:#fff;" +
      "padding:10px 14px;border-radius:10px;z-index:2147483647;font:14px sans-serif;max-width:80vw;text-align:center";
    document.documentElement.appendChild(t);
    setTimeout(() => t.remove(), 3500);
  };

  const escAttr = (v) => v.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\n/g, "\\a ");
  const cssPath = (el) => {
    if (el.id) return "#" + CSS.escape(el.id);
    const tag = el.tagName.toLowerCase();
    const al = el.getAttribute("aria-label");
    if (al) return `${tag}[aria-label="${escAttr(al)}"]`;
    const href = el.getAttribute("href");
    if (href && href.length < 80) return `${tag}[href="${escAttr(href)}"]`;
    const parts = [];
    for (let n = el, i = 0; n && n.nodeType === 1 && n !== document.body && n.parentElement && i < 4; n = n.parentElement, i++) {
      const same = [...n.parentElement.children].filter((c) => c.tagName === n.tagName);
      parts.unshift(n.tagName.toLowerCase() + (same.length > 1 ? `:nth-of-type(${same.indexOf(n) + 1})` : ""));
    }
    return parts.join(" > ");
  };

  const stopPicking = (message) => {
    if (pickHandler) document.removeEventListener("click", pickHandler, true);
    pickHandler = null;
    if (pickTimer) clearTimeout(pickTimer);
    pickTimer = null;
    picking = false;
    if (message) toast(message);
    refreshDebug();
  };

  const startPicking = () => {
    if (picking) return;
    picking = true;
    refreshDebug();
    toast("Tap the Messenger icon to teach the extension (20s)");
    pickHandler = async (e) => {
      if (!(e.target instanceof Element) || e.target.closest("[data-mf-ui]")) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      const el = e.target.closest('a,button,[role="button"],[role="link"]') || e.target;
      const sel = cssPath(el);
      stopPicking();
      if (!valid(sel)) { toast("Could not build a selector for that element"); return; }
      const { customSelectors } = await browser.storage.local.get({ customSelectors: [] });
      await browser.storage.local.set({ customSelectors: [...new Set([...customSelectors, sel])] });
      NS.log("learned selector", sel);
      lastAction = "learned selector";
      toast("Saved. Tapping that icon now opens Messenger.");
      updateFab();
    };
    document.addEventListener("click", pickHandler, true);
    pickTimer = setTimeout(() => stopPicking("Icon picker timed out"), 20000);
  };

  function updateFab() {
    if (!document.body) return;
    const need = alwaysShowFab || !iconPresent();
    if (need && !fab) {
      fab = document.createElement("button");
      fab.id = "mf-fab";
      fab.dataset.mfUi = "1";
      fab.type = "button";
      fab.textContent = "Messages";
      fab.setAttribute("aria-label", "Open Messenger (long-press to pick the icon)");
      fab.style.cssText =
        "position:fixed;right:14px;bottom:calc(env(safe-area-inset-bottom,0px) + 16px);z-index:2147483646;" +
        "background:#0a7cff;color:#fff;border:0;border-radius:24px;padding:12px 18px;font:600 15px system-ui,sans-serif;" +
        "box-shadow:0 2px 8px rgba(0,0,0,.35);user-select:none;-webkit-user-select:none;touch-action:manipulation";
      fab.addEventListener("pointerdown", () => {
        longPressed = false;
        if (picking) return;
        pressTimer = setTimeout(() => { longPressed = true; startPicking(); }, 650);
      });
      for (const ev of ["pointerup", "pointercancel"]) fab.addEventListener(ev, () => clearTimeout(pressTimer));
      fab.addEventListener("contextmenu", (e) => e.preventDefault());
      fab.addEventListener("click", (e) => {
        e.stopPropagation();
        if (longPressed) return;
        lastAction = "fab -> inbox";
        refreshDebug();
        openBridge();
      });
      document.body.appendChild(fab);
    } else if (!need && fab) {
      fab.remove();
      fab = null;
    }
    refreshDebug();
  }

  // --- capture-phase tap detection ---
  document.addEventListener("click", (e) => {
    if (picking || !(e.target instanceof Element) || e.target.closest("[data-mf-ui]")) return;
    let hit = null;
    try { hit = e.target.closest(selectorList()); } catch (_) {}
    if (!hit) return;
    const a = hit.closest("a[href]") || hit.querySelector("a[href]");
    let raw = a ? (a.getAttribute("href") || a.href || null) : null;
    if (raw && /^javascript:/i.test(raw)) raw = null;
    e.preventDefault();
    e.stopImmediatePropagation();
    lastAction = raw ? "tap -> thread/link" : "tap -> inbox";
    NS.log("Messenger tap ->", raw || "(inbox)", hit);
    refreshDebug();
    openBridge(raw || undefined);
  }, true);

  browser.storage.local.get({ customSelectors: [], alwaysShowFab: false }).then((v) => {
    custom = v.customSelectors || [];
    alwaysShowFab = !!v.alwaysShowFab;
    updateFab();
  });
  browser.storage.onChanged.addListener((c) => {
    if (c.customSelectors) custom = c.customSelectors.newValue || [];
    if (c.alwaysShowFab) alwaysShowFab = !!c.alwaysShowFab.newValue;
    updateFab();
  });

  const boot = () => {
    updateFab();
    setInterval(updateFab, 2000);
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot, { once: true });
  else boot();
})();
