(() => {
  const NS = globalThis.__metaFix;
  NS.start({
    appLinkSelector:
      'a[href*="play.google.com/store"], a[href^="market:"], a[href^="intent:"], a[href^="fb:"], a[href^="fb-messenger:"], a[href*="/mobile/download"], a[href*="app.adjust.com"], a[href*="onelink.me"]',
    textPatterns: [
      /\b(open|use|get|install|download|continue in)\b.{0,20}\b(facebook|messenger)?\s*app\b/,
      /\bopen in (the )?(facebook|messenger)? ?app\b/,
      /\bfor a better experience.{0,40}\bapp\b/,
      /\bfacebook lite\b.{0,40}\b(install|get|download)\b/,
      /\b(install|get|download)\b.{0,30}\bfacebook lite\b/,
    ],
    maxTextLength: 400,
    maxBannerTextLength: 260,
  });
})();
