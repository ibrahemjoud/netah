const { ROOT, toBridgeUrl, toOldRedditUrl } = globalThis.MF_URLS;
const MESSENGER_TAB_URL = /^https:\/\/www\.facebook\.com\/messages(?:[\/?#]|$)/i;
const STORY_URL = "https://www.facebook.com/stories/create";
const STORY_TAB_URL = /^https:\/\/www\.facebook\.com\/stories\//i;
const REDDIT_TAB_URL = /^https:\/\/old\.reddit\.com(?:\/|$)/i;

// Desktop User-Agent headers are applied declaratively in rules/desktop-ua.json
// (www.facebook.com/messages* and www.facebook.com/stories/* only).

browser.runtime.onInstalled.addListener(async () => {
  const cur = await browser.storage.local.get({
    debug: false,
    alwaysShowFab: false,
    skinEnabled: true,
    customSelectors: [],
    bridgeTabId: null,
    storyTabId: null,
    redditTabId: null,
  });
  // Tab IDs are not durable across extension updates/restarts.
  cur.bridgeTabId = null;
  cur.storyTabId = null;
  cur.redditTabId = null;
  await browser.storage.local.set(cur);
});

const isMessengerTab = (tab) =>
  !!tab && typeof tab.id === "number" && typeof tab.url === "string" && MESSENGER_TAB_URL.test(tab.url);
const isStoryTab = (tab) =>
  !!tab && typeof tab.id === "number" && typeof tab.url === "string" && STORY_TAB_URL.test(tab.url);
const isRedditTab = (tab) =>
  !!tab && typeof tab.id === "number" && typeof tab.url === "string" && REDDIT_TAB_URL.test(tab.url);

async function findTabByIdOrUrl(storageKey, predicate, query) {
  const stored = await browser.storage.local.get({ [storageKey]: null });
  const tabId = stored[storageKey];
  if (tabId != null) {
    try {
      const tab = await browser.tabs.get(tabId);
      if (predicate(tab)) return tab;
    } catch (_) { /* tab no longer exists */ }
    await browser.storage.local.set({ [storageKey]: null });
  }
  const tabs = await browser.tabs.query(query);
  return tabs.find(predicate) || null;
}

async function openOrFocusBridge(rawUrl) {
  const url = toBridgeUrl(rawUrl);
  const tab = await findTabByIdOrUrl("bridgeTabId", isMessengerTab, { url: "*://www.facebook.com/messages*" });
  if (tab) {
    const sameInbox = url === ROOT;
    // Plain "open Messenger" focuses the existing tab; a specific thread navigates.
    await browser.tabs.update(tab.id, sameInbox ? { active: true } : { active: true, url });
    await browser.storage.local.set({ bridgeTabId: tab.id });
    return;
  }
  const created = await browser.tabs.create({ url, active: true });
  await browser.storage.local.set({ bridgeTabId: created.id });
}

async function openOrFocusStoryBridge() {
  const tab = await findTabByIdOrUrl("storyTabId", isStoryTab, { url: "*://www.facebook.com/stories/*" });
  if (tab) {
    await browser.tabs.update(tab.id, { active: true });
    await browser.storage.local.set({ storyTabId: tab.id });
    return;
  }
  const created = await browser.tabs.create({ url: STORY_URL, active: true });
  await browser.storage.local.set({ storyTabId: created.id });
}

async function openOrFocusRedditBridge(rawUrl) {
  const url = toOldRedditUrl(rawUrl);
  const tab = await findTabByIdOrUrl("redditTabId", isRedditTab, { url: "*://old.reddit.com/*" });
  if (tab) {
    const samePage = tab.url === url;
    await browser.tabs.update(tab.id, samePage ? { active: true } : { active: true, url });
    await browser.storage.local.set({ redditTabId: tab.id });
    return;
  }
  const created = await browser.tabs.create({ url, active: true });
  await browser.storage.local.set({ redditTabId: created.id });
}

browser.tabs.onRemoved.addListener(async (id) => {
  const { bridgeTabId, storyTabId, redditTabId } = await browser.storage.local.get({
    bridgeTabId: null,
    storyTabId: null,
    redditTabId: null,
  });
  const updates = {};
  if (bridgeTabId === id) updates.bridgeTabId = null;
  if (storyTabId === id) updates.storyTabId = null;
  if (redditTabId === id) updates.redditTabId = null;
  if (Object.keys(updates).length) await browser.storage.local.set(updates);
});

browser.runtime.onMessage.addListener((msg, sender) => {
  if (msg?.type === "open-messenger-bridge" && sender?.tab) return openOrFocusBridge(msg.url);
  if (msg?.type === "open-story-bridge" && sender?.tab) return openOrFocusStoryBridge();
  if (msg?.type === "open-reddit-bridge" && sender?.tab) return openOrFocusRedditBridge(msg.url);
});
