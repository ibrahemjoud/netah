# Netah v0.7

Netah is a Firefox for Android extension for the mobile Facebook, Instagram, and Reddit websites, with desktop-web bridges for Messenger, Facebook Stories, and app-walled Reddit pages (with a mobile layout for old Reddit).

## What it does

- **FB/IG mobile web:** removes “use the app” dialogs/banners and scroll locks; keeps app-scheme and app-store links inside Firefox; blocks non-anchor “Open in app” controls.
- **Messenger icon:** tapping the Messages/Messenger icon on Facebook (or the fallback **Messages** button) opens or focuses one `facebook.com/messages` bridge tab (messenger.com closed for messaging on 2026-04-16 and now redirects there). Thread links map to `/messages/t/<id>/`.
- **Messenger mobile skin:** inbox and thread single-pane layout, “‹ Chats” in-place toggle, full-height thread pane, keyboard-aware composer.
- **Facebook Story bridge:** tapping **Create story** on mobile Facebook opens (or focuses) `https://www.facebook.com/stories/create` instead of the “Download the app” prompt. Text stories and photo/video stories can be composed and shared from the phone using Facebook’s desktop story composer.
- **Reddit app wall:** mobile Reddit pages get a floating **Old Reddit** button. App CTAs such as **Open App**, **Get the app**, `reddit://` links, and app-store links are intercepted and open the same page on `old.reddit.com` in a reusable bridge tab instead of launching the app. Netah only opens Reddit’s own web pages and does not bypass Reddit login, account, or verification requirements.
- **Old Reddit mobile skin:** `old.reddit.com` bridge tabs get a responsive single-column layout: compact header with subreddit title, tab buttons, search, and readable user links; hidden sidebar; full-width wrapping posts with thumbnails and touch-friendly action links; responsive pagination, comments, and text forms. Subreddit-specific banners/custom header CSS are neutralized in favor of the uniform light layout.

## How the desktop bridges work

- `rules/desktop-ua.json` uses `declarativeNetRequest` to set a desktop User-Agent header for:
  - `www.facebook.com/messages*` (Messenger bridge tab), and
  - `www.facebook.com/stories/*` (desktop story composer only).
- `src/patch-ua.js` patches `navigator.userAgent` in the page context on those same paths. The mobile cleanup/link-guard scripts are excluded from `/messages*` and `/stories/*`.
- Normal mobile Facebook/Instagram tabs keep the mobile User-Agent.
- `src/messenger-skin.js` + `src/skin.css` adapt the Messenger desktop UI for a phone.
- `src/story-bridge.css` stacks the desktop story composer’s form and preview panes full-width, with the story choices/preview first and the form below. `src/browser-notice.js` dismisses Firefox’s “Push notifications request” notice on both the story composer and the `facebook.com/messages` bridge, whose dim backdrop otherwise covers the page.

The declarative rules replace the earlier blocking `webRequest` header override, which did not take effect on Firefox Android during device testing.

Reddit’s bridge needs no User-Agent override: `old.reddit.com` already serves its desktop site to the mobile browser and shares the existing Reddit login. `src/reddit-trigger.js` adds the **Old Reddit** button and catches app CTAs; the background maps any Reddit URL to `old.reddit.com` via `toOldRedditUrl()` (dropping Reddit’s `js_challenge`/`jsc_token` parameters) and reuses one `old.reddit.com` tab. On `old.reddit.com`, `src/reddit-skin.js` switches the viewport meta to `width=device-width`, moves the search form into the compact header, and labels the subreddit title; `src/reddit-skin.css` provides the responsive layout.

## Options

Open the extension’s settings in Firefox Nightly/Beta (Add-ons → Netah → Settings) or stable after signing.

- Use the mobile skin for the Messenger desktop bridge (on by default)
- Always show the floating “Messages” button on Facebook
- Show the on-page debug panel and console logging
- Clear learned Messenger icon selectors
- Forget the remembered Messenger tab ID

Debug helpers for development:

- Add `?mfdebug=1` to a URL to show an on-page debug panel. (On Facebook the site may strip query parameters on redirect; the Settings checkbox is more reliable there.)
- Add `?mfskin=0` to a facebook.com/messages URL to bypass the Messenger skin.
- Add `?mfskin=1` to force the Messenger skin even if it is disabled in settings. Messenger may drop the query after redirect.

## Run on Firefox Nightly (Android) over USB

    adb devices
    npx web-ext run --target=firefox-android --android-device <id> \
      --firefox-apk org.mozilla.fenix

Release builds target stable Firefox Android (minimum Firefox 142).

## If site markup changes

- Messenger icon not detected or wrong → long-press the blue “Messages” button and tap the real icon to save a selector.
- Popup survives → debug log prints the element; add selectors/phrases in `src/rules-*.js`.
- Messenger bridge not applying a desktop UA → check rule 1 in `rules/desktop-ua.json` matches the URL; note Facebook XHR/GraphQL calls go to other paths on www.facebook.com and keep the mobile UA header (the page-context `navigator.userAgent` patch still applies).
- Messenger inbox wrong → `findInboxList()` looks for a `[role="navigation"]` with a non-“Inbox switcher” aria-label containing thread links.
- Messenger thread blank or wrong size → depends on `[role="main"]`, `[role="log"]`, the composer, and the thread wrapper (`[data-pagelet="MWInboxDetail_MessageList"]` on messenger.com or `div[aria-hidden="true"]` containing `[role="log"]` on facebook.com/messages).
- Facebook story bridge redirects to `m.facebook.com` → check that `rules/desktop-ua.json` is enabled and that the story URL still starts with `/stories/`. If Facebook changes the story route, update rule 2 and the `STORY_URL` constant in `src/background.js`.
- Story composer layout cramped or missing choices → depends on `[role="region"][aria-label="Stories creation form"]` and `[role="main"][aria-label="Stories creation preview"]`; tune `src/story-bridge.css`.
- **Old Reddit** button missing on Reddit → make sure the new `*://*.reddit.com/*` host permission was granted (accept the extension update prompt), then reload the tab. It is hidden on `/login`, `/register`, `/account`, `/password`, and `/signup` paths.
- Reddit app CTA still launches the app/store → its wording does not match `APP_CTA` in `src/reddit-trigger.js`; add the label or tune the regex. The floating **Old Reddit** button remains a manual fallback.
- Reddit shows a login or verification gate on `old.reddit.com` → complete Reddit’s own requirements in the page. Netah only opens Reddit’s old desktop website and does not bypass account or verification gates.
- old Reddit skin layout wrong on a page → tune `src/reddit-skin.css`. The skin targets old Reddit’s standard `#header`, `.pagename`, `.tabmenu`, `#siteTable`, `.thing.link`, `.commentarea`, and form elements; subreddit custom CSS can add new header images/pseudo-elements that need hiding.
- Subreddit banner/logo missing on old Reddit → intentional: the compact header replaces subreddit banners/header CSS with the plain subreddit title and tabs.

## Known limits

- **Instagram Story posting is not included.** Instagram web does not offer a comparable native story-upload flow; enabling it would need separate investigation.
- Facebook Stories use the desktop-web feature set (text, photo, video, basic editing). App-only creative tools such as music, stickers, and effects are not available.
- Messenger’s and Facebook’s desktop UIs are not officially meant for phone widths; Meta changes can require skin updates. The Messenger skin disables itself rather than hiding the page when a target can’t be found.
- The Messenger “‹ Chats” toggle does not change the URL; refreshing a thread page reloads that thread.
- Login/SSO and 2FA flows are left untouched. The extension does not read credentials.
- Story tabs stay open after posting; tapping “Create story” again focuses the existing tab. If that tab is on another URL, a fresh story tab opens.
- The old Reddit skin is a uniform light layout: subreddit-specific banners, custom header themes, and some custom flair styling are intentionally flattened for readability. It targets old Reddit’s classic markup, not modern Reddit.
- Reddit login, account, and verification requirements still apply. The bridge only avoids app-only install walls by using Reddit’s own old desktop website.

## Disclaimer

Netah is an unofficial, independent project and is not affiliated with, endorsed by, or sponsored by Meta Platforms, Inc. or Reddit, Inc. Facebook, Instagram, Messenger, and Meta are trademarks of Meta Platforms, Inc. Reddit is a trademark of Reddit, Inc. Netah only adjusts the web interface inside the browser using the user's existing logged-in website session; it does not scrape data, automate account actions, bypass access controls, or forge native app API requests. Use it at your own discretion and in accordance with the laws and terms that apply to you.

## License

MIT License — see [LICENSE](LICENSE).

You may reuse, modify, and redistribute Netah, provided you keep the copyright and license notice (credit: **Ibrahem Joud**).

## Sign as an unlisted AMO add-on (needs your AMO API keys)

    npx web-ext lint
    npx web-ext sign --channel=unlisted --api-key=$AMO_JWT_ISSUER --api-secret=$AMO_JWT_SECRET

Install the signed `.xpi` on stable Firefox Android via an AMO unlisted link or a custom add-on collection.
