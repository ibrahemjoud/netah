const $ = (id) => document.getElementById(id);
const DEFAULTS = {
  debug: false,
  alwaysShowFab: false,
  skinEnabled: true,
  customSelectors: [],
};

async function load() {
  const v = await browser.storage.local.get(DEFAULTS);
  $("debug").checked = !!v.debug;
  $("fab").checked = !!v.alwaysShowFab;
  $("skin").checked = v.skinEnabled !== false;
  $("n").textContent = `(${v.customSelectors.length} saved)`;
}

const flash = (text) => {
  $("status").textContent = text;
  setTimeout(() => { if ($("status").textContent === text) $("status").textContent = ""; }, 2500);
};

$("debug").onchange = (e) => browser.storage.local.set({ debug: e.target.checked });
$("fab").onchange = (e) => browser.storage.local.set({ alwaysShowFab: e.target.checked });
$("skin").onchange = (e) => browser.storage.local.set({ skinEnabled: e.target.checked });
$("clear").onclick = async () => {
  await browser.storage.local.set({ customSelectors: [] });
  await load();
  flash("Learned selectors cleared.");
};
$("reset").onclick = async () => {
  await browser.storage.local.set({ bridgeTabId: null });
  flash("Remembered Messenger tab ID cleared.");
};
load();
