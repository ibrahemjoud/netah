(() => {
  // messenger.com closed for messaging on 2026-04-16 and redirects to facebook.com/messages,
  // so the bridge now lives there.
  const ROOT = "https://www.facebook.com/messages/";
  const MESSENGER_HOST = /(^|\.)messenger\.com$/i;
  const FACEBOOK_HOST = /(^|\.)facebook\.com$/i;
  const threadUrl = (id, e2ee) => ROOT + (e2ee ? "e2ee/" : "") + "t/" + id + "/";

  // Map Facebook/Messenger thread-ish URLs to facebook.com/messages/t/<id>/; fall back to the inbox.
  function toBridgeUrl(href) {
    if (!href) return ROOT;
    const raw = String(href).trim();

    // fb-messenger://thread/123, fb-messenger://user-thread/123, fb://messaging/123, fb://messenger/...
    let m = raw.match(/^fb(?:-messenger)?:\/\/(?:user|user-thread|thread|t|messaging|messenger)\/([\w.-]+)/i);
    if (m) return threadUrl(m[1]);

    let u;
    try { u = new URL(raw, "https://m.facebook.com/"); } catch (_) { return ROOT; }

    // Old messenger.com links: /t/<id> or /e2ee/t/<id>
    if (MESSENGER_HOST.test(u.hostname)) {
      m = u.pathname.match(/^\/(e2ee\/)?t\/([\w.-]+)/i);
      return m ? threadUrl(m[2], !!m[1]) : ROOT;
    }
    if (!FACEBOOK_HOST.test(u.hostname)) return ROOT;

    // /messages/t/<id>, /messages/thread/<id>, /messages/e2ee/t/<id>, /e2ee/messages/t/<id>
    m = u.pathname.match(/^\/(?:messages|e2ee\/messages)\/(e2ee\/)?(?:t|thread)\/([\w.-]+)/i);
    if (m) return threadUrl(m[2], !!m[1]);
    const tid = u.searchParams.get("tid");
    if (tid && /^\d+$/.test(tid)) return threadUrl(tid);
    const ids = u.searchParams.get("ids");
    if (ids && /^\d+$/.test(ids)) return threadUrl(ids);
    return ROOT;
  }

  // --- Reddit bridge -------------------------------------------------------
  // App-walled Reddit pages are opened on old.reddit.com, which serves the
  // desktop layout directly and has no mobile app-install wall.
  const REDDIT_ROOT = "https://old.reddit.com/";
  const REDDIT_HOST = /(^|\.)reddit\.com$/i;
  const REDDIT_DROP_PARAMS = new Set(["solution", "js_challenge", "jsc_token", "jsc_orig_r"]);

  function toOldRedditUrl(href) {
    if (!href) return REDDIT_ROOT;
    let u;
    try { u = new URL(String(href).trim(), "https://www.reddit.com/"); } catch (_) { return REDDIT_ROOT; }
    if (!REDDIT_HOST.test(u.hostname)) return REDDIT_ROOT;
    const params = new URLSearchParams();
    for (const [k, v] of u.searchParams) if (!REDDIT_DROP_PARAMS.has(k)) params.append(k, v);
    const qs = params.toString();
    const path = u.pathname && u.pathname.startsWith("/") ? u.pathname : "/";
    return REDDIT_ROOT.slice(0, -1) + path + (qs ? "?" + qs : "") + (u.hash || "");
  }

  const api = { ROOT, toBridgeUrl, REDDIT_ROOT, toOldRedditUrl };
  globalThis.MF_URLS = api;
  if (typeof module !== "undefined") module.exports = api;
})();
