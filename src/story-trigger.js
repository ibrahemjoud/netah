// Mobile Facebook only: "Create story" is an app stub on the mobile site.
// Send those taps to the desktop story composer instead of the app prompt.
(() => {
  const NS = globalThis.__metaFix;
  const CREATE_STORY = /^(?:create|add)\b.{0,20}\bstory$/i;

  const findStoryControl = (target) => {
    for (let n = target; n && n !== document.body; n = n.parentElement) {
      if (!n.matches?.('a, button, [role="button"], [role="link"]')) continue;
      const aria = (n.getAttribute("aria-label") || "").trim();
      const text = (n.innerText || n.textContent || "").replace(/\s+/g, " ").trim();
      if (aria && aria.length <= 40 && CREATE_STORY.test(aria)) return n;
      if (text && text.length <= 40 && CREATE_STORY.test(text)) return n;
    }
    return null;
  };

  document.addEventListener("click", (e) => {
    if (!(e.target instanceof Element) || e.target.closest("[data-mf-ui]")) return;
    const control = findStoryControl(e.target);
    if (!control) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    NS?.log?.("Create story -> desktop story bridge", control);
    try {
      const p = browser.runtime.sendMessage({ type: "open-story-bridge" });
      if (p && typeof p.catch === "function") p.catch(() => {});
    } catch (_) {}
  }, true);
})();
