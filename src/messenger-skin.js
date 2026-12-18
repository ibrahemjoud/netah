(() => {
  const NS = globalThis.__metaFix;
  const root = document.documentElement;
  if (!root) return;

  let skinQuery = null;
  try { skinQuery = new URLSearchParams(location.search).get("mfskin"); } catch (_) {}
  let storedEnabled = true;
  let prefLoaded = false;

  // --- viewport: only touch it once <head> exists, so the page's own tag cannot win by accident ---
  const ensureViewport = () => {
    if (!document.head) return;
    const want = "width=device-width, initial-scale=1, viewport-fit=cover";
    const headMetas = [...document.head.querySelectorAll('meta[name="viewport"]')];
    if (!headMetas.length) {
      const m = document.createElement("meta");
      m.id = "mf-viewport";
      m.name = "viewport";
      m.content = want;
      document.head.appendChild(m);
    } else {
      for (const m of headMetas) if (m.content !== want) m.content = want;
    }
    for (const m of document.querySelectorAll('meta[name="viewport"]')) {
      if (m.parentElement !== document.head) m.remove();
    }
  };

  // --- keyboard-aware height (never write 0px) ---
  const setVh = () => {
    const h = (window.visualViewport && window.visualViewport.height) || window.innerHeight;
    if (h > 0) root.style.setProperty("--mf-vh", Math.round(h) + "px");
  };
  setVh();
  window.visualViewport?.addEventListener("resize", setVh);
  window.visualViewport?.addEventListener("scroll", setVh);
  window.addEventListener("resize", setVh);

  document.addEventListener("focusin", (e) => {
    if (!root.hasAttribute("data-mf-skin") || !(e.target instanceof Element)) return;
    if (e.target.matches('[role="textbox"], [contenteditable="true"], textarea, input')) {
      setTimeout(() => { try { e.target.scrollIntoView({ block: "end" }); } catch (_) {} }, 300);
    }
  });

  const currentView = () => {
    const p = location.pathname;
    let focus = null;
    try { focus = new URLSearchParams(location.search).get("focus_target"); } catch (_) {}
    // Messenger's own "Chats" link is /messages/t/<id>/?focus_target=1 (same path as a thread).
    if (focus === "1" && /^\/messages\/(?:e2ee\/)?t\//.test(p)) return "inbox";
    if (/^\/messages\/(?:e2ee\/)?t\//.test(p)) return "thread";
    if (/^\/messages\/?$/.test(p)) return "inbox";
    return null;
  };

  const usable = (el) => {
    if (!(el instanceof Element) || !el.isConnected) return false;
    const r = el.getBoundingClientRect();
    return r.width >= 40 && r.height >= 40;
  };

  const hasBox = (el) => {
    if (!(el instanceof Element) || !el.isConnected) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  };

  // --- back bar (thread view only) ---
  let bar = null;
  let forceInbox = false;
  let forcedHref = null;
  const ensureBar = () => {
    if (bar && bar.isConnected) return;
    if (!document.body) return;
    bar = document.createElement("div");
    bar.id = "mf-bar";
    bar.dataset.mfUi = "1";
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = "‹ Chats";
    b.setAttribute("aria-label", "Back to chats");
    b.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      // Messenger's /t/<id>/ route keeps rendering the conversation even when we
      // navigate to its own "Chats" link. Toggle to the already-rendered thread list
      // in-place instead; opening a thread clears this state.
      forceInbox = true;
      forcedHref = location.href;
      NS.log("back to chats (in-place)");
      apply();
    });
    bar.appendChild(b);
    document.body.appendChild(bar);
  };

  // --- find the structural pane we want ---
  const THREAD_LINKS = 'a[href^="/messages/t/"], a[href^="/messages/e2ee/t/"], a[href*="facebook.com/messages/t/"], a[href*="facebook.com/messages/e2ee/t/"]';
  const COMPOSER = '[role="textbox"][contenteditable="true"]';

  const pickMain = () => {
    const mains = [...document.querySelectorAll('[role="main"]')].filter((m) => m.isConnected);
    return mains.find((m) => m.querySelector(COMPOSER)) || mains.find(usable) || mains[0] || null;
  };

  const findThreadPane = () => {
    // Messenger's [role="main"] can report height 0 at phone widths before the skin CSS sizes it.
    // Accept it when it contains the composer; the thread-view CSS fixes its geometry.
    const main = pickMain();
    if (main && main.querySelector(COMPOSER)) return main;
    if (main && usable(main)) return main;
    const composer = [...document.querySelectorAll(COMPOSER)].find(usable);
    if (!composer) return null;
    let n = composer;
    while (n.parentElement && n.parentElement !== document.body && n.parentElement !== root) {
      const p = n.parentElement;
      if (p.querySelectorAll(THREAD_LINKS).length >= 3) break;
      n = p;
    }
    return n;
  };

  const lca = (a, b) => {
    const seen = new Set();
    for (let n = a; n; n = n.parentElement) seen.add(n);
    for (let n = b; n; n = n.parentElement) if (seen.has(n)) return n;
    return null;
  };

  const findInboxList = () => {
    // Messenger labels the chat list "Thread list"; the rail with the chat icon is "Inbox switcher".
    // Do not require it to be visible: on a thread the skin has already hidden it, and the in-place
    // "Chats" toggle needs to find it before marks are cleared.
    const nav = [...document.querySelectorAll('[role="navigation"]')].find((n) =>
      n.isConnected &&
      !/inbox switcher/i.test(n.getAttribute("aria-label") || "") &&
      (n.getAttribute("aria-label") || "").trim().length > 0 &&
      !!n.querySelector(THREAD_LINKS)
    );
    if (nav) return nav;

    const links = [...document.querySelectorAll(THREAD_LINKS)].filter(hasBox);
    if (!links.length) return null;
    let col = links.length === 1 ? (links[0].parentElement || links[0]) : lca(links[0], links[links.length - 1]);
    if (!col) return null;
    const main = pickMain();
    while (col.parentElement && col.parentElement !== document.body && col.parentElement !== root) {
      const p = col.parentElement;
      // Stop before entering the app main pane; handles list inside OR beside [role=main].
      if (main && (p === main || p.contains(main))) break;
      if (!main && p.childElementCount > 1) break;
      col = p;
    }
    return col;
  };

  // --- fail-open mobile skin ---
  const SKIP =
    "script,style,link,meta,template,noscript,head,svg,[data-mf-ui]," +
    "[role='dialog'],[role='alertdialog'],[role='alert'],[role='menu'],[role='listbox'],[role='tooltip']," +
    "[role='status'],[role='log'],[aria-modal='true'],[aria-live]";

  const isOverlayish = (el) => {
    if (el.matches(SKIP)) return true;
    try {
      return !!el.querySelector(
        '[role="dialog"],[role="alertdialog"],[role="alert"],[role="menu"],[role="listbox"],[role="tooltip"],[aria-modal="true"]'
      );
    } catch (_) { return false; }
  };

  const isolate = (el) => {
    for (let n = el; n && n !== root; n = n.parentElement) {
      n.setAttribute("data-mf-keep", "");
      const parent = n.parentElement;
      if (!parent) continue;
      for (const s of parent.children) {
        if (s === n || isOverlayish(s)) continue;
        s.setAttribute("data-mf-hide", "");
      }
    }
  };

  const clearMarks = () => {
    for (const e of document.querySelectorAll("[data-mf-hide],[data-mf-keep]")) {
      e.removeAttribute("data-mf-hide");
      e.removeAttribute("data-mf-keep");
    }
  };

  let active = false;
  let lastTarget = null;
  let lastView = null;

  const describeTarget = (el) => {
    const r = el.getBoundingClientRect();
    const role = el.getAttribute("role");
    return `target: ${el.tagName.toLowerCase()}${role ? "[" + role + "]" : ""} ${Math.round(r.width)}x${Math.round(r.height)}`;
  };

  const setDebug = (state, extra = []) => {
    const path = location.pathname.replace(/[?#].*$/, "").replace(/\/t\/[^/]+/g, "/t/:id").slice(0, 50);
    NS.setDebugSection?.("skin", ["skin: " + state, `site: ${location.hostname}${path}`, ...extra]);
  };

  const disableSkin = (reason) => {
    if (active || lastTarget || root.hasAttribute("data-mf-skin")) {
      clearMarks();
      root.removeAttribute("data-mf-skin");
      root.removeAttribute("data-mf-view");
      if (bar) { bar.remove(); bar = null; }
      active = false;
      lastTarget = null;
      lastView = null;
    }
    setDebug("off (" + reason + ")");
  };

  const skinEnabled = () => {
    if (skinQuery === "0") return false;
    if (skinQuery === "1") return true;
    return storedEnabled;
  };

  const resolveTarget = () => {
    const route = currentView();
    if (forceInbox) {
      const list = findInboxList();
      if (list) return { view: "inbox", target: list, route: "manual-chats" };
    }
    if (!route) return null;
    if (route === "thread") {
      const thread = findThreadPane();
      if (thread) return { view: "thread", target: thread, route };
      // On narrow screens Messenger can keep the chat list visible on a /t/... URL.
      const list = findInboxList();
      if (list) return { view: "inbox", target: list, route };
      return null;
    }
    const list = findInboxList();
    if (list) return { view: "inbox", target: list, route };
    const thread = findThreadPane();
    if (thread) return { view: "thread", target: thread, route };
    return null;
  };

  const targetValid = (v, target) => {
    if (!(target instanceof Element) || !target.isConnected) return false;
    if (v === "thread" && target.matches('[role="main"]') && target.querySelector(COMPOSER)) return true;
    if (v === "inbox" && target.matches('[role="navigation"]') && target.querySelector(THREAD_LINKS)) return true;
    return usable(target);
  };

  const apply = () => {
    if (skinQuery === null && !prefLoaded) { setDebug("off (loading)"); return; }
    if (!skinEnabled()) { disableSkin("disabled"); return; }
    const resolved = resolveTarget();
    if (!resolved) {
      disableSkin(currentView() ? "no target" : "route");
      return;
    }
    const { view: v, target, route } = resolved;
    if (!targetValid(v, target)) {
      disableSkin(v + " target not ready");
      return;
    }
    ensureViewport();
    if (target !== lastTarget || v !== lastView) {
      clearMarks();
      lastTarget = target;
      lastView = v;
    }
    // Mark first, then switch the skin attribute on: the page is never hidden before a target exists.
    isolate(target);
    if (v === "thread") ensureBar();
    root.setAttribute("data-mf-view", v);
    root.setAttribute("data-mf-skin", "1");
    active = true;
    setDebug("on (" + v + ")", [
      describeTarget(target),
      `route: ${route}${route !== v ? " -> " + v : ""}`,
      `marks: ${document.querySelectorAll("[data-mf-hide]").length} hidden / ${document.querySelectorAll("[data-mf-keep]").length} kept`,
    ]);
  };

  let timer = null;
  const schedule = () => {
    clearTimeout(timer);
    timer = setTimeout(apply, 120);
  };

  // Clicking a thread inside the in-place chat list returns to conversation view.
  document.addEventListener("click", (e) => {
    if (!forceInbox || !(e.target instanceof Element)) return;
    const a = e.target.closest("a[href]");
    if (!a || !a.matches(THREAD_LINKS)) return;
    if (a.closest('[role="navigation"][aria-label="Inbox switcher"]')) return;
    forceInbox = false;
    forcedHref = null;
    schedule();
  }, true);

  const attach = () => {
    new MutationObserver((muts) => {
      // Ignore our own debug panel text updates; otherwise debug mode would loop forever.
      const relevant = muts.some((m) => !(m.target instanceof Element) || !m.target.closest("#mf-debug"));
      if (relevant) schedule();
    }).observe(root, { childList: true, subtree: true });

    let href = location.href;
    const resetForced = () => {
      if (forceInbox && location.href !== forcedHref) { forceInbox = false; forcedHref = null; }
    };
    setInterval(() => { if (location.href !== href) { href = location.href; resetForced(); schedule(); } }, 300);
    window.addEventListener("popstate", () => { resetForced(); schedule(); });
    schedule();
  };

  browser.storage.local.get({ skinEnabled: true }).then((v) => {
    storedEnabled = v.skinEnabled !== false;
    prefLoaded = true;
    schedule();
  });
  browser.storage.onChanged.addListener((c) => {
    if (c.skinEnabled) {
      storedEnabled = c.skinEnabled.newValue !== false;
      prefLoaded = true;
      schedule();
    }
  });

  if (document.body) attach();
  else document.addEventListener("DOMContentLoaded", attach, { once: true });
})();
