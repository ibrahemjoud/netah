# Netah v0.4

Netah is a Firefox for Android extension for the mobile Facebook/Instagram websites, with desktop-web bridges for Messenger and Facebook Stories.

## What it does

- **FB/IG mobile web:** removes “use the app” dialogs/banners and scroll locks; keeps app-scheme and app-store links inside Firefox; blocks non-anchor “Open in app” controls.
- **Messenger icon:** tapping the Messages/Messenger icon on Facebook (or the fallback **Messages** button) opens or focuses one `messenger.com` bridge tab. Thread links map to `/t/<id>`.
- **Messenger mobile skin:** inbox and thread single-pane layout, “‹ Chats” in-place toggle, full-height thread pane, keyboard-aware composer.
- **Facebook Story bridge:** tapping **Create story** on mobile Facebook opens (or focuses) `https://www.facebook.com/stories/create` instead of the “Download the app” prompt. Text stories and photo/video stories can be composed and shared from the phone using Facebook’s desktop story composer.

## How the desktop bridges work

- `rules/desktop-ua.json` uses `declarativeNetRequest` to set a desktop User-Agent header for:
  - `messenger.com` (bridge tabs), and
  - `www.facebook.com/stories/*` (desktop story composer only).
- `src/patch-ua.js` patches `navigator.userAgent` in the page context on those same paths.
- Normal mobile Facebook/Instagram tabs keep the mobile User-Agent.
- `src/messenger-skin.js` + `src/skin.css` adapt the Messenger desktop UI for a phone.
- `src/story-bridge.css` stacks the desktop story composer’s form and preview panes full-width, with the story choices/preview first and the form below. `src/story-bridge.js` dismisses Firefox’s “Push notifications request” notice, whose dim backdrop otherwise covers the composer.

The declarative rules replace the earlier blocking `webRequest` header override, which did not take effect on Firefox Android during device testing.

## Options

Open the extension’s settings in Firefox Nightly/Beta (Add-ons → Netah → Settings) or stable after signing.

- Use the mobile skin for the Messenger desktop bridge (on by default)
- Always show the floating “Messages” button on Facebook
- Show the on-page debug panel and console logging
- Clear learned Messenger icon selectors
- Forget the remembered Messenger tab ID

Debug helpers for development:

- Add `?mfdebug=1` to a URL to show an on-page debug panel. (On Facebook the site may strip query parameters on redirect; the Settings checkbox is more reliable there.)
- Add `?mfskin=0` to a Messenger URL to bypass the Messenger skin.
- Add `?mfskin=1` to force the Messenger skin even if it is disabled in settings. Messenger may drop the query after redirect.

## Run on Firefox Nightly (Android) over USB

    adb devices
    npx web-ext run --target=firefox-android --android-device <id> \
      --firefox-apk org.mozilla.fenix

Release builds target stable Firefox Android (minimum Firefox 142).

## If Meta changes markup

- Messenger icon not detected or wrong → long-press the blue “Messages” button and tap the real icon to save a selector.
- Popup survives → debug log prints the element; add selectors/phrases in `src/rules-*.js`.
- Messenger inbox wrong → `findInboxList()` looks for a `[role="navigation"]` with a non-“Inbox switcher” aria-label containing thread links.
- Messenger thread blank or wrong size → depends on `[role="main"]`, `[role="log"]`, the composer, and `[data-pagelet="MWInboxDetail_MessageList"]`.
- Facebook story bridge redirects to `m.facebook.com` → check that `rules/desktop-ua.json` is enabled and that the story URL still starts with `/stories/`. If Facebook changes the story route, update rule 2 and the `STORY_URL` constant in `src/background.js`.
- Story composer layout cramped or missing choices → depends on `[role="region"][aria-label="Stories creation form"]` and `[role="main"][aria-label="Stories creation preview"]`; tune `src/story-bridge.css`.

## Known limits

- **Instagram Story posting is not included.** Instagram web does not offer a comparable native story-upload flow; enabling it would need separate investigation.
- Facebook Stories use the desktop-web feature set (text, photo, video, basic editing). App-only creative tools such as music, stickers, and effects are not available.
- Messenger’s and Facebook’s desktop UIs are not officially meant for phone widths; Meta changes can require skin updates. The Messenger skin disables itself rather than hiding the page when a target can’t be found.
- The Messenger “‹ Chats” toggle does not change the URL; refreshing a thread page reloads that thread.
- Login/SSO and 2FA flows are left untouched. The extension does not read credentials.
- Story tabs stay open after posting; tapping “Create story” again focuses the existing tab. If that tab is on another URL, a fresh story tab opens.

## Disclaimer

Netah is an unofficial, independent project and is not affiliated with, endorsed by, or sponsored by Meta Platforms, Inc. Facebook, Instagram, Messenger, and Meta are trademarks of Meta Platforms, Inc. Netah only adjusts the web interface inside the browser using the user's existing logged-in website session; it does not scrape data, automate account actions, or forge native app API requests. Use it at your own discretion and in accordance with the laws and terms that apply to you.

## License

MIT License — see [LICENSE](LICENSE).

You may reuse, modify, and redistribute Netah, provided you keep the copyright and license notice (credit: **Ibrahem Joud**).

## Sign as an unlisted AMO add-on (needs your AMO API keys)

    npx web-ext lint
    npx web-ext sign --channel=unlisted --api-key=$AMO_JWT_ISSUER --api-secret=$AMO_JWT_SECRET

Install the signed `.xpi` on stable Firefox Android via an AMO unlisted link or a custom add-on collection.
