(() => {
  const ROOT = "https://www.messenger.com/";
  const MESSENGER_HOST = /(^|\.)messenger\.com$/i;
  const FACEBOOK_HOST = /(^|\.)facebook\.com$/i;

  // Map Facebook/Messenger thread-ish URLs to messenger.com/t/<id>; fall back to the inbox.
  function toBridgeUrl(href) {
    if (!href) return ROOT;
    const raw = String(href).trim();

    // fb-messenger://thread/123, fb-messenger://user-thread/123, fb://messaging/123, fb://messenger/...
    let m = raw.match(/^fb(?:-messenger)?:\/\/(?:user|user-thread|thread|t|messaging|messenger)\/([\w.-]+)/i);
    if (m) return ROOT + "t/" + m[1];

    let u;
    try { u = new URL(raw, "https://m.facebook.com/"); } catch (_) { return ROOT; }
    if (MESSENGER_HOST.test(u.hostname)) return u.href;
    if (!FACEBOOK_HOST.test(u.hostname)) return ROOT;

    m = u.pathname.match(/^\/(?:messages|e2ee\/messages)\/(?:(?:e2ee\/)?(?:t|thread)\/)([\w.-]+)/i);
    if (m) return ROOT + "t/" + m[1];
    const tid = u.searchParams.get("tid");
    if (tid && /^\d+$/.test(tid)) return ROOT + "t/" + tid;
    const ids = u.searchParams.get("ids");
    if (ids && /^\d+$/.test(ids)) return ROOT + "t/" + ids;
    return ROOT;
  }

  const api = { ROOT, toBridgeUrl };
  globalThis.MF_URLS = api;
  if (typeof module !== "undefined") module.exports = api;
})();
