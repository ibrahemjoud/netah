// Desktop story composer helpers for Facebook /stories/create on a phone.
(() => {
  // Firefox's "Push notifications request" alertdialog ships with a full-screen
  // dim backdrop that makes the composer unusable. Dismiss that notice only.
  const clicked = new WeakSet();
  let scheduled = false;

  const checkNotice = () => {
    scheduled = false;
    const dialog = document.querySelector('[role="alertdialog"][aria-label="Push notifications request"]');
    if (!dialog) return;
    const btn = dialog.querySelector("button");
    if (!btn || clicked.has(btn)) return;
    clicked.add(btn);
    try { btn.click(); } catch (_) {}
  };

  const schedule = () => {
    if (scheduled) return;
    scheduled = true;
    setTimeout(checkNotice, 150);
  };

  const attach = () => {
    new MutationObserver(schedule).observe(document.documentElement, { childList: true, subtree: true });
    schedule();
  };
  if (document.documentElement) attach();
  else document.addEventListener("DOMContentLoaded", attach, { once: true });
})();
