// Runs in the PAGE context: stops window.open() from launching app schemes / store links.
(() => {
  const APP = /^(fb|fb-messenger|fb-messenger-share|instagram|intent|market|itms-apps|itms-appss):|^https?:\/\/(play\.google\.com\/store|apps\.apple\.com|itunes\.apple\.com|app\.adjust\.com|[a-z0-9-]+\.onelink\.me)\b/i;
  const realOpen = window.open;
  window.open = function (url, ...rest) {
    if (typeof url === "string" && APP.test(url.trim())) return null;
    return realOpen.call(this, url, ...rest);
  };
})();
