(() => {
  const NS = globalThis.__metaFix;
  // Note: login walls ("Log in to continue") are intentionally left alone.
  NS.start({
    appLinkSelector:
      'a[href*="play.google.com/store"], a[href*="apps.apple.com"], a[href^="market:"], a[href^="intent:"], a[href^="instagram:"], a[href*="ig.me/"], a[href*="app.adjust.com"], a[href*="onelink.me"]',
    textPatterns: [
      /\b(open|use|get|install|download|continue in)\b.{0,20}\b(instagram)?\s*app\b/,
      /\bopen instagram\b/,
      /\bopen in (the )?instagram ?app\b/,
      /\bget the (best|full) (instagram )?experience\b/,
    ],
    maxTextLength: 400,
    maxBannerTextLength: 260,
  });
})();
