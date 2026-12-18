// Mobile layout helpers for the old.reddit.com desktop bridge.
(() => {
  const root = document.documentElement;
  if (!root) return;
  root.setAttribute("data-mf-reddit-skin", "1");

  const ensureViewport = () => {
    if (!document.head) return;
    let meta = document.querySelector('meta[name="viewport"]');
    if (!meta) {
      meta = document.createElement("meta");
      meta.id = "mf-reddit-viewport";
      meta.name = "viewport";
      document.head.appendChild(meta);
    }
    const want = "width=device-width, initial-scale=1";
    if (meta.content !== want) meta.content = want;
  };

  const pageLabel = () => {
    const p = location.pathname;
    let m = p.match(/^\/r\/([^/]+)/i);
    if (m) { try { return "r/" + decodeURIComponent(m[1]); } catch (_) { return "r/" + m[1]; } }
    m = p.match(/^\/user\/([^/]+)/i);
    if (m) { try { return "u/" + decodeURIComponent(m[1]); } catch (_) { return "u/" + m[1]; } }
    return "reddit";
  };

  const enhance = () => {
    ensureViewport();

    // Subreddit headers often hide the name with custom CSS/images; show a plain text title.
    const titleLink = document.querySelector(".pagename a");
    if (titleLink) {
      const label = pageLabel();
      if (titleLink.textContent.trim() !== label) titleLink.textContent = label;
    }

    // Move the sidebar search form into the compact header so hiding .side keeps search.
    const search = document.getElementById("search");
    const header = document.querySelector("#header-bottom-left") || document.getElementById("header");
    if (search && header && !header.contains(search)) {
      search.classList.add("mf-reddit-search");
      const submit = search.querySelector('input[type="submit"]');
      if (submit && !submit.value) submit.value = "Search";
      header.appendChild(search);
    }
  };

  let timer = null;
  const boot = () => {
    enhance();
    if (!timer) timer = setInterval(enhance, 1500);
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot, { once: true });
  else boot();
  ensureViewport();
})();
