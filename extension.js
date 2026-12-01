// Roam Plugin Suite 0.1.0 | navigation | ca4cf7d8870a91d786026c009efaa778cc8586d3

// packages/core/src/roam.ts
var value = (x, name) => x[name] ?? x[`:${name}`] ?? x[name.split("/").at(-1)];
function normalizeBlock(raw) {
  const page = value(raw, "block/page");
  const parents = value(raw, "block/parents");
  const directParents = value(raw, "block/_children");
  return {
    uid: String(value(raw, "block/uid") ?? ""),
    text: String(value(raw, "block/string") ?? ""),
    pageUid: page ? value(page, "block/uid") : void 0,
    pageTitle: page ? value(page, "node/title") : void 0,
    created: value(raw, "create/time"),
    edited: value(raw, "edit/time"),
    order: value(raw, "block/order"),
    parents: Array.isArray(parents) ? parents.map((p) => value(p, "block/uid")) : [],
    parentUid: Array.isArray(directParents) && directParents[0] ? value(directParents[0], "block/uid") : void 0,
    children: Array.isArray(value(raw, "block/children")) ? value(raw, "block/children").map(normalizeBlock).sort((a, b) => (a.order ?? 0) - (b.order ?? 0)) : void 0
  };
}
function normalizePage(raw) {
  return {
    uid: value(raw, "block/uid"),
    title: value(raw, "node/title"),
    created: value(raw, "create/time"),
    edited: value(raw, "edit/time")
  };
}
var blockPattern = "[:block/uid :block/string :block/order :create/time :edit/time {:block/page [:block/uid :node/title]} {:block/parents [:block/uid]} {:block/_children [:block/uid]} {:block/children ...}]";
var flatPattern = "[:block/uid :block/string :block/order :create/time :edit/time {:block/page [:block/uid :node/title]} {:block/parents [:block/uid]} {:block/_children [:block/uid]} {:block/children [:block/uid :block/string :block/order]}]";
var pagePattern = "[:block/uid :node/title :create/time :edit/time]";
function currentGraph() {
  const match = globalThis.location?.hash.match(/^#\/(app|offline)\/([^/?#]+)/);
  if (!match) return void 0;
  try {
    return `${match[1]}:${decodeURIComponent(match[2])}`;
  } catch {
    return `${match[1]}:${match[2]}`;
  }
}
function makeRoamClient(api, isActive = () => true) {
  if (!api?.q || !api?.pull) throw new Error("Roam API is unavailable");
  let graph = currentGraph();
  const checkGraph = () => {
    if (!isActive()) throw new Error("Roam extension is no longer active");
    const current = currentGraph();
    if (typeof window !== "undefined" && !current) throw new Error("Roam graph is not ready");
    if (graph === void 0) graph = current;
    else if (current !== graph) throw new Error("Roam graph changed; reopen the extension before continuing");
  };
  const client = {
    async allPages() {
      checkGraph();
      const rows = await api.q(`[:find (pull ?p ${pagePattern}) :where [?p :node/title]]`);
      checkGraph();
      return rows.map(([p]) => normalizePage(p));
    },
    async allBlocks() {
      checkGraph();
      const rows = await api.q(`[:find (pull ?b ${flatPattern}) :where [?b :block/string]]`);
      checkGraph();
      return rows.map(([b]) => normalizeBlock(b));
    },
    async getBlock(uid) {
      checkGraph();
      const b = await api.pull(blockPattern, [":block/uid", uid]);
      checkGraph();
      return b ? normalizeBlock(b) : void 0;
    },
    async getPage(title) {
      checkGraph();
      const p = await api.pull(pagePattern, [":node/title", title]);
      checkGraph();
      return p ? normalizePage(p) : void 0;
    },
    async ensurePage(title) {
      const existing = await client.getPage(title);
      if (existing) return existing;
      const uid = client.uid();
      checkGraph();
      await api.createPage({ page: { title, uid } });
      const actual = await client.getPage(title);
      if (!actual) throw new Error("Page creation was not confirmed");
      return actual;
    },
    async createBlock(parentUid, text, order = "last") {
      checkGraph();
      const uid = client.uid();
      await api.createBlock({ location: { "parent-uid": parentUid, order }, block: { uid, string: text } });
      const actual = await client.getBlock(uid);
      if (!actual || actual.text !== text) throw new Error("Block creation was not confirmed");
      return uid;
    },
    async updateBlock(uid, text) {
      checkGraph();
      await api.updateBlock({ block: { uid, string: text } });
      const actual = await client.getBlock(uid);
      if (!actual || actual.text !== text) throw new Error("Block update was not confirmed");
    },
    async deleteBlock(uid) {
      checkGraph();
      await api.deleteBlock({ block: { uid } });
      if (await client.getBlock(uid)) throw new Error("Block deletion was not confirmed");
    },
    async moveBlock(uid, parentUid, order = "last") {
      checkGraph();
      await api.moveBlock({ location: { "parent-uid": parentUid, order }, block: { uid } });
      const actual = await client.getBlock(uid);
      if (!actual || actual.parentUid !== parentUid || typeof order === "number" && actual.order !== order) throw new Error("Block move was not confirmed");
    },
    async open(uid, sidebar = false) {
      checkGraph();
      if (sidebar) await api.ui.rightSidebar.addWindow({ window: { type: "block", "block-uid": uid } });
      else {
        const page = await api.pull("[:node/title]", [":block/uid", uid]);
        checkGraph();
        if (page && value(page, "node/title")) await api.ui.mainWindow.openPage({ page: { uid } });
        else await api.ui.mainWindow.openBlock({ block: { uid } });
      }
    },
    todayTitle(date = /* @__PURE__ */ new Date()) {
      if (api.util?.dateToPageTitle) return api.util.dateToPageTitle(date);
      const d = date.getDate();
      const suffix = d % 100 >= 11 && d % 100 <= 13 ? "th" : { 1: "st", 2: "nd", 3: "rd" }[d % 10] ?? "th";
      return `${date.toLocaleString("en-US", { month: "long" })} ${d}${suffix}, ${date.getFullYear()}`;
    },
    uid() {
      return api.util?.generateUID?.() ?? crypto.randomUUID().replaceAll("-", "").slice(0, 9);
    }
  };
  return client;
}

// packages/core/src/index.ts
var baseCss = `
.rr-suite-backdrop{position:fixed;inset:0;background:#0005;z-index:10000;display:grid;place-items:center;padding:24px}
.rr-suite-panel{color:var(--rr-suite-fg,#243333);background:var(--rr-suite-bg,#fff);width:min(1080px,96vw);max-height:90vh;border-radius:12px;box-shadow:0 20px 80px #0004;display:flex;flex-direction:column;border:1px solid #8a9b9b55;font:14px/1.6 system-ui,sans-serif}
.rr-suite-panel header{display:flex;align-items:center;justify-content:space-between;padding:15px 22px;border-bottom:1px solid #8a9b9b55}
.rr-suite-panel h2{font-size:20px;margin:0}.rr-suite-panel h3{font-size:16px;margin:12px 0}
.rr-suite-body{overflow:auto;padding:20px;min-height:100px}.rr-suite-body input,.rr-suite-body textarea,.rr-suite-body select{font:inherit;border:1px solid #8a9b9b99;border-radius:6px;padding:7px 9px;background:inherit;color:inherit;max-width:100%}
.rr-suite-body textarea{width:100%;min-height:100px}.rr-suite-panel button{font:inherit;padding:6px 12px;border:1px solid #8a9b9b88;border-radius:6px;background:transparent;color:inherit;cursor:pointer;margin:3px}.rr-suite-panel button:disabled{opacity:.45;cursor:default}
.rr-suite-panel button:hover{background:#8a9b9b22}.rr-suite-panel :focus-visible{outline:2px solid #3a9779;outline-offset:2px}
.rr-suite-panel table{width:100%;border-collapse:collapse}.rr-suite-panel th,.rr-suite-panel td{text-align:left;border-bottom:1px solid #8a9b9b55;padding:8px;vertical-align:top}
.rr-suite-panel label{display:inline-flex;align-items:center;gap:8px;margin:7px}.rr-suite-panel .error{color:#bd3131}.rr-suite-panel .muted{opacity:.72}.rr-suite-panel .row{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:10px 0}
.rr-suite-notice{position:fixed;bottom:25px;right:25px;max-width:450px;z-index:10010;background:#203c32;color:#fff;padding:12px 18px;border-radius:8px}
@media(prefers-color-scheme:dark){.rr-suite-panel{--rr-suite-bg:#202a2a;--rr-suite-fg:#e5eeee}}`;
function definePlugin(definition) {
  let disposers = /* @__PURE__ */ new Set();
  let alive = false;
  let generation = 0;
  const unload = () => {
    generation++;
    alive = false;
    const previous = disposers;
    disposers = /* @__PURE__ */ new Set();
    for (const fn of [...previous].reverse()) {
      try {
        fn();
      } catch {
      }
    }
    previous.clear();
  };
  return {
    async onload({ extensionAPI }) {
      unload();
      alive = true;
      const loadGeneration = generation, localDisposers = disposers;
      const isActive = () => alive && generation === loadGeneration;
      let currentPanel;
      const api = globalThis.roamAlphaAPI;
      const cleanup = (fn) => {
        if (isActive()) localDisposers.add(fn);
        else {
          try {
            fn();
          } catch {
          }
        }
        return () => {
          localDisposers.delete(fn);
        };
      };
      const storage = {
        get(key, fallback) {
          const v = extensionAPI.settings.get(key);
          return v == null ? fallback : v;
        },
        async set(key, value2) {
          if (!isActive()) throw new Error("Roam extension is no longer active");
          await extensionAPI.settings.set(key, value2);
          if (!isActive()) throw new Error("Roam extension is no longer active");
          if (JSON.stringify(extensionAPI.settings.get(key)) !== JSON.stringify(value2)) throw new Error("Roam settings save was not confirmed");
        }
      };
      const t = (zh, en) => storage.get("language", navigator.language.startsWith("zh") ? "zh" : "en") === "zh" ? zh : en;
      const otherPanel = (event) => {
        if (event.detail !== definition.id) currentPanel?.();
      };
      document.addEventListener("roam-suite:open-panel", otherPanel);
      cleanup(() => document.removeEventListener("roam-suite:open-panel", otherPanel));
      extensionAPI.settings.panel?.create({ tabTitle: definition.title[1], settings: [{ id: "language", name: "\u8BED\u8A00 / Language", action: { type: "select", items: ["zh", "en"], onChange: (value2) => storage.set("language", value2) } }] });
      const style = document.createElement("style");
      style.dataset.roamSuite = definition.id;
      style.textContent = baseCss;
      document.head.append(style);
      cleanup(() => style.remove());
      const ctx = {
        id: definition.id,
        t,
        storage,
        roam: makeRoamClient(api, isActive),
        cleanup,
        command(zh, en, callback) {
          if (!isActive()) return;
          const label = `[Roam Suite] ${t(zh, en)}`;
          const wrapped = async () => {
            if (!isActive()) return;
            try {
              await callback();
            } catch (e) {
              ctx.notice("\u64CD\u4F5C\u5931\u8D25\uFF0C\u8BF7\u68C0\u67E5\u8F93\u5165\u6216\u8FDE\u63A5\u3002", `Operation failed: ${e instanceof Error ? e.message : "unknown error"}`, true);
            }
          };
          api.ui.commandPalette.addCommand({ label, callback: wrapped });
          cleanup(() => api.ui.commandPalette.removeCommand({ label }));
        },
        openPanel(zh, en, render) {
          if (!isActive()) return () => {
          };
          document.dispatchEvent(new CustomEvent("roam-suite:open-panel", { detail: definition.id }));
          currentPanel?.();
          const overlay = document.createElement("div");
          overlay.className = "rr-suite-backdrop";
          overlay.dataset.rrSuitePanel = definition.id;
          const dialog = document.createElement("section");
          dialog.className = "rr-suite-panel";
          dialog.setAttribute("role", "dialog");
          dialog.setAttribute("aria-modal", "true");
          const headingId = `rr-suite-${definition.id}-heading`;
          dialog.setAttribute("aria-labelledby", headingId);
          const header = document.createElement("header");
          const heading = document.createElement("h2");
          heading.id = headingId;
          heading.textContent = t(zh, en);
          const button2 = document.createElement("button");
          button2.textContent = t("\u5173\u95ED", "Close");
          button2.setAttribute("aria-label", t("\u5173\u95ED\u5BF9\u8BDD\u6846", "Close dialog"));
          const body = document.createElement("div");
          body.className = "rr-suite-body";
          header.append(heading, button2);
          dialog.append(header, body);
          overlay.append(dialog);
          const prior = document.activeElement;
          let renderCleanup;
          let closed = false;
          let unregisterClose = () => {
          };
          const close = () => {
            if (closed) return;
            closed = true;
            try {
              renderCleanup?.();
            } finally {
              renderCleanup = void 0;
              unregisterClose();
              overlay.remove();
              if (prior?.isConnected) prior.focus();
              if (currentPanel === close) currentPanel = void 0;
            }
          };
          currentPanel = close;
          button2.onclick = close;
          overlay.addEventListener("mousedown", (e) => {
            if (e.target === overlay) close();
          });
          overlay.addEventListener("keydown", (e) => {
            if (e.key === "Escape") close();
            if (e.key === "Tab") {
              const nodes = [...dialog.querySelectorAll('button:not(:disabled),input,select,textarea,a[href],[tabindex="0"]')].filter((x) => !x.hidden);
              if (!nodes.length) return;
              const first = nodes[0], last = nodes[nodes.length - 1];
              if (e.shiftKey && document.activeElement === first) {
                e.preventDefault();
                last.focus();
              } else if (!e.shiftKey && document.activeElement === last) {
                e.preventDefault();
                first.focus();
              }
            }
          });
          document.body.append(overlay);
          unregisterClose = cleanup(close);
          renderCleanup = render(body, close);
          if (closed) {
            renderCleanup?.();
            renderCleanup = void 0;
          } else button2.focus();
          return close;
        },
        listen(target, event, handler, options) {
          if (!isActive()) return;
          target.addEventListener(event, handler, options);
          cleanup(() => target.removeEventListener(event, handler, options));
        },
        interval(fn, ms) {
          if (!isActive()) return 0;
          const timer = window.setInterval(() => {
            if (isActive()) fn();
          }, ms);
          cleanup(() => clearInterval(timer));
          return timer;
        },
        notice(zh, en, isError = false) {
          if (!isActive()) return;
          const el = document.createElement("div");
          el.className = "rr-suite-notice";
          el.role = isError ? "alert" : "status";
          el.textContent = t(zh, en);
          document.body.append(el);
          let unregister = () => {
          };
          const timer = window.setTimeout(() => {
            el.remove();
            unregister();
          }, 6500);
          unregister = cleanup(() => {
            clearTimeout(timer);
            el.remove();
          });
        }
      };
      try {
        await definition.setup(ctx);
      } catch (error) {
        if (isActive()) unload();
        throw error;
      }
    },
    onunload: unload
  };
}

// packages/navigation/src/model.ts
var DEFAULT_NAVIGATION = Object.freeze({
  threading: true,
  tabs: true,
  compact: false,
  readable: false,
  denseSidebar: false,
  wideSearch: false,
  stickyToolbar: false,
  weekStartsOn: 1,
  calendarKeepOpen: false,
  showCounts: true,
  threadWidth: 2,
  threadColor: ""
});
function normalizeNavigation(value2) {
  const raw = value2 && typeof value2 === "object" ? value2 : {};
  const result = { ...DEFAULT_NAVIGATION };
  for (const key of ["threading", "tabs", "compact", "readable", "denseSidebar", "wideSearch", "stickyToolbar", "calendarKeepOpen", "showCounts"]) {
    if (typeof raw[key] === "boolean") result[key] = raw[key];
  }
  result.weekStartsOn = raw.weekStartsOn === 0 ? 0 : 1;
  result.threadWidth = typeof raw.threadWidth === "number" && Number.isFinite(raw.threadWidth) ? Math.min(5, Math.max(1, raw.threadWidth)) : 2;
  result.threadColor = typeof raw.threadColor === "string" && /^#[\da-f]{6}$/i.test(raw.threadColor) ? raw.threadColor : "";
  return result;
}
function civilDate(year, month, day) {
  const date = new Date(2e3, 0, 1, 12);
  date.setFullYear(year, month, day);
  return date;
}
function dateKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
function parseDateKey(key) {
  const parts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key);
  if (!parts) return;
  const result = civilDate(Number(parts[1]), Number(parts[2]) - 1, Number(parts[3]));
  return dateKey(result) === key ? result : void 0;
}
function shiftDate(date, days) {
  return civilDate(date.getFullYear(), date.getMonth(), date.getDate() + days);
}
function shiftMonth(date, delta) {
  const target = civilDate(date.getFullYear(), date.getMonth() + delta, 1);
  const last = civilDate(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  return civilDate(target.getFullYear(), target.getMonth(), Math.min(date.getDate(), last));
}
function monthGrid(year, month, firstDay) {
  const first = civilDate(year, month, 1);
  const offset = (first.getDay() - firstDay + 7) % 7;
  return Array.from({ length: 42 }, (_, index) => {
    const date = shiftDate(first, index - offset);
    return { date, key: dateKey(date), inMonth: date.getMonth() === first.getMonth() };
  });
}
function journalIndex(pages, blocks) {
  const counts = /* @__PURE__ */ new Map();
  const seen = /* @__PURE__ */ new Set();
  for (const block of blocks) {
    if (!block.pageUid || seen.has(block.uid)) continue;
    seen.add(block.uid);
    counts.set(block.pageUid, (counts.get(block.pageUid) ?? 0) + 1);
  }
  return new Map(pages.map((page) => [page.title, { uid: page.uid, blocks: counts.get(page.uid) ?? 0 }]));
}
var emptyTabs = () => ({ version: 1, tabs: [], activeUid: "", lastActiveUid: "" });
function normalizeTabs(value2) {
  if (!value2 || typeof value2 !== "object") return emptyTabs();
  const raw = value2;
  if (raw.version !== 1 || !Array.isArray(raw.tabs)) return emptyTabs();
  const seen = /* @__PURE__ */ new Set();
  const tabs = [];
  for (const item of raw.tabs) {
    if (!item || typeof item !== "object") continue;
    const tab = item;
    if (typeof tab.uid !== "string" || !validUid(tab.uid) || seen.has(tab.uid)) continue;
    seen.add(tab.uid);
    tabs.push({
      uid: tab.uid,
      title: typeof tab.title === "string" ? tab.title : tab.uid,
      pinned: tab.pinned === true,
      scrollTop: typeof tab.scrollTop === "number" && Number.isFinite(tab.scrollTop) ? Math.max(0, tab.scrollTop) : 0
    });
  }
  const activeUid = typeof raw.activeUid === "string" && seen.has(raw.activeUid) ? raw.activeUid : "";
  const lastActiveUid = typeof raw.lastActiveUid === "string" && seen.has(raw.lastActiveUid) ? raw.lastActiveUid : activeUid || tabs[0]?.uid || "";
  return { version: 1, tabs, activeUid, lastActiveUid };
}
function validUid(uid) {
  return /^(?:[\w-]{9}|\d{2}-\d{2}-\d{4})$/.test(uid);
}
function openTab(state, uid, title) {
  if (!validUid(uid)) return state;
  const existing = state.tabs.find((tab) => tab.uid === uid);
  const tabs = existing ? state.tabs.map((tab) => tab.uid === uid ? { ...tab, title: title || tab.title } : tab) : [...state.tabs, { uid, title: title || uid, pinned: false, scrollTop: 0 }];
  return { version: 1, tabs, activeUid: uid, lastActiveUid: uid };
}
function closeTab(state, uid) {
  const index = state.tabs.findIndex((tab) => tab.uid === uid);
  if (index < 0 || state.tabs[index].pinned) return state;
  const tabs = state.tabs.filter((tab) => tab.uid !== uid);
  const activeUid = state.activeUid === uid ? tabs[Math.min(index, tabs.length - 1)]?.uid ?? "" : state.activeUid;
  return { version: 1, tabs, activeUid, lastActiveUid: state.lastActiveUid === uid ? activeUid || tabs[0]?.uid || "" : state.lastActiveUid };
}
function moveTab(state, uid, targetUid) {
  if (uid === targetUid) return state;
  const from = state.tabs.findIndex((tab2) => tab2.uid === uid);
  const to = state.tabs.findIndex((tab2) => tab2.uid === targetUid);
  if (from < 0 || to < 0) return state;
  const tabs = [...state.tabs];
  const [tab] = tabs.splice(from, 1);
  tabs.splice(to, 0, tab);
  return { ...state, tabs };
}
function togglePin(state, uid) {
  return { ...state, tabs: state.tabs.map((tab) => tab.uid === uid ? { ...tab, pinned: !tab.pinned } : tab) };
}
function parseRoute(hash) {
  const match = /^#\/?app\/([^/?#]+)(?:\/page\/([^/?#]+))?/.exec(hash);
  if (!match) return;
  try {
    const graph = decodeURIComponent(match[1]);
    const uid = match[2] ? decodeURIComponent(match[2]) : void 0;
    return { graph, uid: uid && validUid(uid) ? uid : void 0 };
  } catch {
    return;
  }
}
function cleanTabTitle(text) {
  return text.replace(/\{\{\[\[(?:TODO|DONE)\]\]\}\}/g, "").replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").replace(/\[\[([^\]]+)\]\]/g, "$1").replace(/\s+/g, " ").trim().slice(0, 100);
}
function uidFromElementId(id) {
  const match = /(?:block-input-|block-)(?:.*-)?([\w-]{9})$/.exec(id);
  return match?.[1];
}

// packages/navigation/src/dom.ts
function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== void 0) node.textContent = text;
  if (className) node.className = className;
  return node;
}
function button(ctx, zh, en, click) {
  const node = element("button", ctx.t(zh, en));
  node.type = "button";
  node.onclick = (event) => {
    const fail = () => ctx.notice("\u64CD\u4F5C\u5931\u8D25\uFF0C\u8BF7\u91CD\u8BD5\u3002", "The action failed. Please retry.", true);
    try {
      Promise.resolve(click(event)).catch(fail);
    } catch {
      fail();
    }
  };
  return node;
}
function focusedUid() {
  const selection = document.getSelection()?.anchorNode;
  const root = document.activeElement?.closest(".rm-block-main") ?? (selection instanceof Element ? selection : selection?.parentElement)?.closest(".rm-block-main");
  if (!root) return;
  const ownUid = root.dataset.uid;
  if (ownUid && validUid(ownUid)) return ownUid;
  for (const node of [root, ...root.querySelectorAll("[id]")].filter((node2) => node2.closest(".rm-block-main") === root)) {
    const candidate = uidFromElementId(node.id);
    if (candidate) return candidate;
  }
  const container = root.closest(".roam-block-container");
  if (container && ownBlockRow(container) === root && container.dataset.uid && validUid(container.dataset.uid)) return container.dataset.uid;
}
function ownBlockRow(container) {
  return [...container.children].find((child) => child.matches(".rm-block-main, .rm-block__self")) ?? [...container.querySelectorAll(".rm-block-main, .rm-block__self")].find((row) => row.closest(".roam-block-container") === container);
}
function visibleAncestorRows(row) {
  const viewport = row.closest(".rm-embed-container, .rm-sidebar-window, .roam-article, .roam-sidebar-container, #right-sidebar");
  const rows = [];
  let wrapper = row.closest(".roam-block-container");
  while (wrapper && (!viewport || viewport.contains(wrapper))) {
    const owned = ownBlockRow(wrapper);
    if (owned && !rows.includes(owned)) rows.unshift(owned);
    wrapper = wrapper.parentElement?.closest(".roam-block-container") ?? null;
  }
  return { rows, viewport };
}

// packages/navigation/src/calendar.ts
function createCalendar(ctx, settings) {
  let closePanel;
  const open = () => {
    closePanel?.();
    closePanel = ctx.openPanel("\u65E5\u8BB0\u65E5\u5386", "Journal calendar", (body, close) => {
      let disposed = false;
      let today = /* @__PURE__ */ new Date();
      let selected = civilDate(today.getFullYear(), today.getMonth(), today.getDate());
      let visibleMonth = civilDate(selected.getFullYear(), selected.getMonth(), 1);
      let index = /* @__PURE__ */ new Map();
      let ready = false;
      let loading = false;
      let generation = 0;
      const graph = parseRoute(location.hash)?.graph;
      const activeGraph = () => !disposed && parseRoute(location.hash)?.graph === graph;
      const routeChanged = () => {
        if (parseRoute(location.hash)?.graph !== graph) close();
      };
      window.addEventListener("hashchange", routeChanged);
      body.classList.add("rr-calendar");
      const toolbar = element("div", void 0, "rr-calendar-toolbar");
      const grid = element("div", void 0, "rr-calendar-grid");
      grid.setAttribute("role", "grid");
      grid.setAttribute("aria-label", ctx.t("\u65E5\u8BB0\u65E5\u5386", "Journal calendar"));
      const status = element("p", ctx.t("\u6B63\u5728\u8BFB\u53D6\u65E5\u8BB0\u2026", "Loading journals\u2026"), "rr-calendar-status");
      status.setAttribute("role", "status");
      const details = element("div", void 0, "rr-calendar-details");
      const year = element("input");
      year.type = "number";
      year.min = "1000";
      year.max = "9999";
      year.setAttribute("aria-label", ctx.t("\u5E74\u4EFD", "Year"));
      const month = element("select");
      month.setAttribute("aria-label", ctx.t("\u6708\u4EFD", "Month"));
      for (let i = 0; i < 12; i++) {
        const option = element("option", new Intl.DateTimeFormat(ctx.t("zh-CN", "en"), { month: "long" }).format(civilDate(2e3, i, 1)));
        option.value = String(i);
        month.append(option);
      }
      const updateMonth = () => {
        const y = Number(year.value), m = Number(month.value);
        if (!Number.isInteger(y) || y < 1e3 || y > 9999) {
          year.value = String(visibleMonth.getFullYear());
          return;
        }
        visibleMonth = civilDate(y, m, 1);
        selected = civilDate(y, m, Math.min(selected.getDate(), civilDate(y, m + 1, 0).getDate()));
        render();
      };
      year.onchange = updateMonth;
      month.onchange = updateMonth;
      const changeMonth = (delta) => {
        const next = shiftMonth(visibleMonth, delta);
        if (next.getFullYear() < 1e3 || next.getFullYear() > 9999) return;
        visibleMonth = next;
        selected = shiftMonth(selected, delta);
        render();
      };
      toolbar.append(
        button(ctx, "\u4E0A\u4E2A\u6708", "Previous month", () => changeMonth(-1)),
        year,
        month,
        button(ctx, "\u4E0B\u4E2A\u6708", "Next month", () => changeMonth(1)),
        button(ctx, "\u4ECA\u5929", "Today", () => {
          today = /* @__PURE__ */ new Date();
          selected = civilDate(today.getFullYear(), today.getMonth(), today.getDate());
          visibleMonth = civilDate(selected.getFullYear(), selected.getMonth(), 1);
          render(true);
        }),
        button(ctx, "\u5237\u65B0\u8BB0\u5F55", "Refresh records", () => refresh())
      );
      body.append(toolbar, grid, details, status);
      const openDate = async (date, sidebar) => {
        if (!activeGraph()) return;
        const title = ctx.roam.todayTitle(date);
        const existing = await ctx.roam.getPage(title);
        if (!activeGraph()) return;
        if (!existing) {
          selected = date;
          visibleMonth = civilDate(date.getFullYear(), date.getMonth(), 1);
          render(true);
          return;
        }
        await ctx.roam.open(existing.uid, sidebar);
        if (!settings().calendarKeepOpen && !sidebar) close();
      };
      const renderDetails = () => {
        details.replaceChildren();
        const title = ctx.roam.todayTitle(selected);
        const record = index.get(title);
        const heading = element("strong", title);
        details.append(heading);
        if (!ready) return;
        const count = record ? ctx.t(`${record.blocks} \u4E2A\u5757`, `${record.blocks} blocks`) : ctx.t("\u5C1A\u65E0\u65E5\u8BB0\u9875", "No journal page yet");
        details.append(element("span", count, "rr-calendar-record"));
        if (record) {
          details.append(
            button(ctx, "\u6253\u5F00\u65E5\u8BB0", "Open journal", () => openDate(selected, false)),
            button(ctx, "\u5728\u4FA7\u680F\u6253\u5F00", "Open in sidebar", () => openDate(selected, true))
          );
        } else {
          const create = button(ctx, "\u521B\u5EFA\u5E76\u6253\u5F00\u65E5\u8BB0", "Create and open journal", async () => {
            if (!activeGraph()) return;
            create.disabled = true;
            try {
              const page = await ctx.roam.ensurePage(title);
              if (!activeGraph()) return;
              index.set(title, { uid: page.uid, blocks: 0 });
              await ctx.roam.open(page.uid);
              if (!settings().calendarKeepOpen) close();
              else render();
            } finally {
              create.disabled = false;
            }
          });
          details.append(create);
        }
      };
      const render = (focus = false) => {
        if (disposed) return;
        year.value = String(visibleMonth.getFullYear());
        month.value = String(visibleMonth.getMonth());
        jump.value = dateKey(selected);
        grid.replaceChildren();
        const headingRow = element("div", void 0, "rr-calendar-week");
        headingRow.setAttribute("role", "row");
        for (let i = 0; i < 7; i++) {
          const day = element("div", new Intl.DateTimeFormat(ctx.t("zh-CN", "en"), { weekday: "short" }).format(civilDate(2023, 0, 1 + (i + settings().weekStartsOn) % 7)));
          day.setAttribute("role", "columnheader");
          headingRow.append(day);
        }
        grid.append(headingRow);
        const cells = monthGrid(visibleMonth.getFullYear(), visibleMonth.getMonth(), settings().weekStartsOn);
        for (let week = 0; week < 6; week++) {
          const row = element("div", void 0, "rr-calendar-week");
          row.setAttribute("role", "row");
          for (const cell of cells.slice(week * 7, week * 7 + 7)) {
            const title = ctx.roam.todayTitle(cell.date);
            const record = index.get(title);
            const node = button(ctx, String(cell.date.getDate()), String(cell.date.getDate()), async (event) => {
              selected = cell.date;
              if (!cell.inMonth) visibleMonth = civilDate(selected.getFullYear(), selected.getMonth(), 1);
              render(true);
              if (record) await openDate(cell.date, event.shiftKey);
            });
            node.className = "rr-calendar-day";
            node.dataset.date = cell.key;
            node.dataset.outside = String(!cell.inMonth);
            node.dataset.today = String(cell.key === dateKey(today));
            node.dataset.selected = String(cell.key === dateKey(selected));
            node.setAttribute("role", "gridcell");
            node.setAttribute("aria-selected", String(cell.key === dateKey(selected)));
            if (cell.key === dateKey(today)) node.setAttribute("aria-current", "date");
            node.tabIndex = cell.key === dateKey(selected) ? 0 : -1;
            node.setAttribute("aria-label", `${title} \u2014 ${record ? ctx.t(`${record.blocks} \u4E2A\u5757`, `${record.blocks} blocks`) : ctx.t("\u5C1A\u65E0\u65E5\u8BB0\u9875", "No journal page yet")}`);
            if (record) {
              const marker = element("span", settings().showCounts ? String(record.blocks) : "\u2022", "rr-calendar-marker");
              marker.setAttribute("aria-hidden", "true");
              node.append(marker);
            }
            node.onkeydown = (event) => {
              let next;
              if (event.key === "ArrowRight") next = shiftDate(cell.date, 1);
              if (event.key === "ArrowLeft") next = shiftDate(cell.date, -1);
              if (event.key === "ArrowDown") next = shiftDate(cell.date, 7);
              if (event.key === "ArrowUp") next = shiftDate(cell.date, -7);
              if (event.key === "PageDown") next = shiftMonth(cell.date, event.shiftKey ? 12 : 1);
              if (event.key === "PageUp") next = shiftMonth(cell.date, event.shiftKey ? -12 : -1);
              if (event.key === "Home") next = shiftDate(cell.date, -((cell.date.getDay() - settings().weekStartsOn + 7) % 7));
              if (event.key === "End") next = shiftDate(cell.date, 6 - (cell.date.getDay() - settings().weekStartsOn + 7) % 7);
              if (next) {
                event.preventDefault();
                if (next.getFullYear() < 1e3 || next.getFullYear() > 9999) return;
                selected = next;
                visibleMonth = civilDate(next.getFullYear(), next.getMonth(), 1);
                render(true);
              }
            };
            row.append(node);
          }
          grid.append(row);
        }
        renderDetails();
        if (focus) grid.querySelector('[aria-selected="true"]')?.focus();
      };
      async function refresh() {
        if (loading) return;
        loading = true;
        const run = ++generation;
        status.textContent = ctx.t("\u6B63\u5728\u8BFB\u53D6\u65E5\u8BB0\u2026", "Loading journals\u2026");
        try {
          const [pages, blocks] = await Promise.all([ctx.roam.allPages(), ctx.roam.allBlocks()]);
          if (disposed || run !== generation) return;
          index = journalIndex(pages, blocks);
          ready = true;
          status.textContent = ctx.t(
            "\u65E5\u671F\u6309\u672C\u673A\u65F6\u533A\u663E\u793A\uFF0C\u6807\u9898\u4F7F\u7528 Roam \u65E5\u671F\u683C\u5F0F\u3002Shift\uFF0B\u70B9\u51FB\u5728\u4FA7\u680F\u6253\u5F00\u3002",
            "Dates use your local timezone and Roam\u2019s date format. Shift-click opens in the sidebar."
          );
          render();
        } catch {
          if (!disposed) status.textContent = ctx.t("\u8BFB\u53D6\u5931\u8D25\uFF0C\u8BF7\u70B9\u51FB\u5237\u65B0\u8BB0\u5F55\u91CD\u8BD5\u3002", "Loading failed. Use Refresh records to retry.");
        } finally {
          loading = false;
        }
      }
      const jumpLabel = element("label", ctx.t("\u8DF3\u8F6C\u65E5\u671F", "Go to date"));
      const jump = element("input");
      jump.type = "date";
      jump.min = "1000-01-01";
      jump.max = "9999-12-31";
      jump.value = dateKey(selected);
      jump.onchange = () => {
        const date = parseDateKey(jump.value);
        if (!date || date.getFullYear() < 1e3 || date.getFullYear() > 9999) return;
        selected = date;
        visibleMonth = civilDate(date.getFullYear(), date.getMonth(), 1);
        render(true);
      };
      jumpLabel.append(jump);
      toolbar.append(jumpLabel);
      render();
      void refresh();
      return () => {
        disposed = true;
        generation++;
        window.removeEventListener("hashchange", routeChanged);
      };
    });
  };
  ctx.cleanup(() => closePanel?.());
  return { open, today: async () => {
    const page = await ctx.roam.getPage(ctx.roam.todayTitle());
    if (page) await ctx.roam.open(page.uid);
    else open();
  } };
}

// packages/navigation/src/styles.ts
var navigationCss = `
.rr-calendar-toolbar{display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin-bottom:12px}
.rr-calendar-toolbar input[type=number]{width:88px}.rr-calendar-toolbar label{margin:0}
.rr-calendar-grid{display:grid;gap:3px;max-width:650px;margin-inline:auto}
.rr-calendar-week{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:3px}
.rr-calendar-week [role=columnheader]{text-align:center;font-weight:600;padding:6px}
.rr-calendar .rr-calendar-day{margin:0;min-height:58px;padding:6px;display:flex;flex-direction:column;align-items:center;gap:2px;border-color:transparent;position:relative}
.rr-calendar-day[data-outside=true]{opacity:.44}.rr-calendar-day[data-today=true]{font-weight:750;text-decoration:underline;text-underline-offset:5px}
.rr-calendar .rr-calendar-day[data-selected=true]{border:2px solid var(--rr-theme-accent,#3978b3);padding:5px;background:color-mix(in srgb,var(--rr-theme-accent,#3978b3) 12%,transparent)}
.rr-calendar-marker{font-size:10px;border-radius:20px;min-width:16px;background:var(--rr-theme-accent,#3978b3);color:#fff;padding:0 4px;line-height:17px}
.rr-calendar-details{display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-top:14px}.rr-calendar-record{opacity:.7}.rr-calendar-status{font-size:12px;opacity:.8}
.rr-threading{position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:30;overflow:hidden}
.rr-threading path{fill:none;stroke:var(--rr-thread-color,#4778b5);stroke-width:var(--rr-thread-width,2);stroke-linecap:round;stroke-linejoin:round;opacity:.8}
.roam-app [data-rr-thread-active=true]>.controls .rm-bullet{outline:2px solid var(--rr-theme-accent,#4778b5);outline-offset:2px;border-radius:50%}
.rr-tabs{display:flex;align-items:stretch;max-width:100%;flex-shrink:0;background:var(--rr-theme-bg,var(--primary-background-color,#fff));border-bottom:1px solid #8a9b9b50;position:sticky;top:0;z-index:25;font:12px/1.4 system-ui,sans-serif;color:var(--rr-theme-fg,inherit)}
.rr-tabs-list{display:flex;overflow-x:auto;min-width:0;max-width:100%;scrollbar-width:thin}.rr-tab-item{display:flex;flex-shrink:0;align-items:center;border-right:1px solid #8a9b9b44;max-width:330px;min-width:130px}
.rr-tabs button{background:none;color:inherit;border:0;padding:7px 5px;cursor:pointer;line-height:20px;border-radius:0}
.rr-tab-main{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:60px;text-align:left;flex:1}.rr-tab-main[aria-selected=true]{font-weight:700;box-shadow:inset 0 -3px var(--rr-theme-accent,#3978b3)}
.rr-tab-main[aria-invalid=true]{text-decoration:line-through;opacity:.65}
.rr-tab-item[data-pinned=true] .rr-tab-main{font-style:italic}.rr-tabs button:hover{background:#8a9b9b20}.rr-tabs button:focus-visible{outline:2px solid var(--rr-theme-accent,#3978b3);outline-offset:-2px}.rr-tabs button:disabled{opacity:.3;cursor:default}
.rr-tab-tool{font-size:14px;flex-shrink:0}.rr-tab-add{min-width:34px;font-size:20px!important}
body[data-rr-nav-compact=true] .roam-app .rm-block-text,body[data-rr-nav-compact=true] .roam-app .rm-block-input{line-height:1.35}
body[data-rr-nav-compact=true] .roam-app .roam-block-container{margin-top:0;margin-bottom:0}
body[data-rr-nav-compact=true] .roam-app .rm-block-main{min-height:0;padding-top:1px;padding-bottom:1px}
body[data-rr-nav-readable=true] .roam-app .roam-article{max-width:var(--rr-theme-width,900px);margin-inline:auto;width:100%;box-sizing:border-box}
body[data-rr-nav-sidebar=true] .roam-app .roam-sidebar-content .log-button,body[data-rr-nav-sidebar=true] .roam-app .starred-pages .page{padding-top:4px;padding-bottom:4px}
body[data-rr-nav-search=true] .roam-app .rm-find-or-create-wrapper{flex:1 1 650px!important;max-width:650px;min-width:180px}
body[data-rr-nav-toolbar=true] .roam-app :is(.roam-topbar,.rm-topbar){position:sticky;top:0;z-index:40;background:var(--rr-theme-bg,var(--primary-background-color,#fff))}
.rr-nav-setting{display:flex!important;justify-content:space-between;max-width:640px;gap:18px;padding:5px 0}.rr-nav-setting input[type=checkbox]{margin-left:auto}.rr-nav-setting small{opacity:.7}
@media(max-width:700px){.rr-calendar .rr-calendar-day{min-height:47px}.rr-calendar-marker{font-size:9px}.rr-tab-item{max-width:260px}.rr-tab-tool{padding-inline:4px!important}}
@media print{.rr-tabs,.rr-threading{display:none!important}}
`;

// packages/navigation/src/targets.ts
async function resolveTabTitle(uid, titles, roam, stillCurrent, refreshed = () => {
}) {
  if (!stillCurrent()) return;
  const title = titles.get(uid);
  if (title) {
    const page = await roam.getPage(title);
    if (!stillCurrent()) return;
    if (page?.uid === uid) return page.title;
    const pages = await roam.allPages();
    if (!stillCurrent()) return;
    refreshed(pages);
    const renamed = pages.find((page2) => page2.uid === uid);
    if (renamed) return renamed.title;
  } else {
    const pages = await roam.allPages();
    if (!stillCurrent()) return;
    const created = pages.find((page) => page.uid === uid);
    if (created) {
      refreshed(pages);
      return created.title;
    }
  }
  const block = await roam.getBlock(uid);
  if (!stillCurrent()) return;
  return block ? cleanTabTitle(block.text) || block.pageTitle || uid : void 0;
}

// packages/navigation/src/tabs.ts
function createTabs(ctx) {
  let enabled = false;
  let alive = true;
  let graph = "";
  let state = emptyTabs();
  let pages = [];
  let pageLookup = /* @__PURE__ */ new Map();
  let bar;
  let graphGeneration = 0;
  let routeGeneration = 0;
  let dragging = "";
  let scrollTimer;
  let renderFrame = 0;
  let pendingRestoreUid = "";
  let restoreTimer;
  let persistence = Promise.resolve();
  const missing = /* @__PURE__ */ new Set();
  const storageKey = () => `tabs:${encodeURIComponent(graph)}`;
  const inGraph = (expected, generation = graphGeneration) => alive && enabled && graph === expected && graphGeneration === generation && parseRoute(location.hash)?.graph === expected;
  const scrollElement = () => {
    let element2 = document.querySelector(".roam-body-main .roam-article") ?? document.querySelector(".roam-article");
    while (element2) {
      if (/(auto|scroll)/.test(getComputedStyle(element2).overflowY) && element2.scrollHeight > element2.clientHeight + 1) return element2;
      element2 = element2.parentElement;
    }
    return document.querySelector(".roam-body-main") ?? document.scrollingElement;
  };
  const persist = async (key, snapshot) => {
    persistence = persistence.catch(() => {
    }).then(() => ctx.storage.set(key, snapshot));
    try {
      await persistence;
    } catch {
      ctx.notice("\u6807\u7B7E\u9875\u8BBE\u7F6E\u672A\u80FD\u4FDD\u5B58\uFF0C\u8BF7\u91CD\u8BD5\u3002", "Tabs could not be saved. Please retry.", true);
    }
  };
  const save = () => graph ? persist(storageKey(), state) : Promise.resolve();
  const recordScroll = () => {
    const scrollTop = scrollElement()?.scrollTop ?? 0;
    state = { ...state, tabs: state.tabs.map((tab) => tab.uid === state.activeUid ? { ...tab, scrollTop } : tab) };
  };
  const titleFor = async (uid) => {
    const expected = graph, generation = graphGeneration;
    return resolveTabTitle(uid, pageLookup, ctx.roam, () => inGraph(expected, generation), (fresh) => {
      pages = fresh;
      pageLookup = new Map(fresh.map((item) => [item.uid, item.title]));
    });
  };
  const restoreScroll = (uid) => {
    const expected = graph, generation = graphGeneration;
    const saved = state.tabs.find((tab) => tab.uid === uid)?.scrollTop ?? 0;
    if (restoreTimer) clearTimeout(restoreTimer);
    restoreTimer = window.setTimeout(() => {
      if (inGraph(expected, generation) && parseRoute(location.hash)?.uid === uid) {
        const scroller = scrollElement();
        if (scroller) scroller.scrollTop = saved;
      }
    }, 180);
  };
  const navigate = async (tab, sidebar = false, recordCurrent = true) => {
    const expected = graph, generation = graphGeneration;
    if (!inGraph(expected, generation)) return;
    const title = await titleFor(tab.uid);
    if (!inGraph(expected, generation)) return;
    if (title === void 0) {
      missing.add(tab.uid);
      render();
      ctx.notice("\u6B64\u6807\u7B7E\u9875\u7684\u6765\u6E90\u5DF2\u4E0D\u5B58\u5728\u6216\u4E0D\u53EF\u8BBF\u95EE\u3002", "This tab target no longer exists or is inaccessible.", true);
      return;
    }
    missing.delete(tab.uid);
    if (sidebar) {
      await ctx.roam.open(tab.uid, true);
      return;
    }
    if (recordCurrent) recordScroll();
    await save();
    if (!inGraph(expected, generation)) return;
    pendingRestoreUid = tab.uid;
    try {
      await ctx.roam.open(tab.uid);
    } catch (error) {
      pendingRestoreUid = "";
      throw error;
    }
    if (parseRoute(location.hash)?.uid === tab.uid) {
      await trackRoute();
      restoreScroll(tab.uid);
    }
  };
  const close = async (uid) => {
    const expected = graph, generation = graphGeneration;
    const before = state;
    state = closeTab(state, uid);
    if (state === before) return;
    render();
    await save();
    if (!inGraph(expected, generation)) return;
    if (before.activeUid === uid && state.activeUid) {
      const next = state.tabs.find((tab) => tab.uid === state.activeUid);
      if (next) await navigate(next, false, false);
    }
  };
  const pin = async (uid) => {
    state = togglePin(state, uid);
    render();
    await save();
  };
  const reorder = async (uid, targetUid) => {
    state = moveTab(state, uid, targetUid);
    render();
    await save();
  };
  const mount = () => {
    if (!enabled) return;
    if (bar?.isConnected) return;
    const article = document.querySelector(".roam-article");
    const target = article ?? document.querySelector(".roam-body-main");
    if (!target) return;
    if (!bar) {
      bar = element("nav", void 0, "rr-tabs");
      bar.dataset.rrTabs = "true";
      bar.setAttribute("aria-label", ctx.t("\u9875\u9762\u548C\u5757\u6807\u7B7E\u9875", "Page and block tabs"));
    }
    target.insertBefore(bar, target.firstChild);
    render();
  };
  function render() {
    if (!bar || !enabled) return;
    bar.replaceChildren();
    const list = element("div", void 0, "rr-tabs-list");
    list.setAttribute("role", "tablist");
    for (const tab of state.tabs) {
      const item = element("div", void 0, "rr-tab-item");
      item.draggable = true;
      item.dataset.uid = tab.uid;
      item.dataset.pinned = String(tab.pinned);
      const main = button(ctx, `${tab.pinned ? "\u25CF " : ""}${tab.title}`, `${tab.pinned ? "\u25CF " : ""}${tab.title}`, (event) => navigate(tab, event.shiftKey));
      main.className = "rr-tab-main";
      main.setAttribute("role", "tab");
      main.setAttribute("aria-selected", String(tab.uid === state.activeUid));
      main.tabIndex = tab.uid === (state.activeUid || state.tabs[0]?.uid) ? 0 : -1;
      if (missing.has(tab.uid)) main.setAttribute("aria-invalid", "true");
      if (missing.has(tab.uid)) main.setAttribute("aria-label", ctx.t(`${tab.title}\uFF1A\u6765\u6E90\u4E0D\u53EF\u7528`, `${tab.title}: target unavailable`));
      main.title = `${tab.title}
${ctx.t("Shift\uFF0B\u70B9\u51FB\uFF1A\u4FA7\u680F\uFF1B\u53CC\u51FB\uFF1A\u56FA\u5B9A\uFF1BAlt\uFF0B\u5DE6\u53F3\u952E\uFF1A\u6392\u5E8F", "Shift-click: sidebar; double-click: pin; Alt+arrow keys: reorder")}`;
      main.ondblclick = (event) => {
        event.preventDefault();
        void pin(tab.uid);
      };
      main.onkeydown = (event) => {
        const index = state.tabs.findIndex((value2) => value2.uid === tab.uid);
        const nextIndex = event.key === "Home" ? 0 : event.key === "End" ? state.tabs.length - 1 : event.key === "ArrowLeft" ? index - 1 : event.key === "ArrowRight" ? index + 1 : index;
        if (nextIndex === index || nextIndex < 0 || nextIndex >= state.tabs.length) return;
        event.preventDefault();
        if (event.altKey) {
          void reorder(tab.uid, state.tabs[nextIndex].uid).then(() => bar?.querySelector(`[data-uid="${tab.uid}"] .rr-tab-main`)?.focus());
        } else {
          const target = state.tabs[nextIndex];
          void navigate(target).then(() => bar?.querySelector(`[data-uid="${target.uid}"] .rr-tab-main`)?.focus());
        }
      };
      const side = button(ctx, "\u2197", "\u2197", () => navigate(tab, true));
      side.className = "rr-tab-tool";
      side.title = side.ariaLabel = ctx.t(`\u5728\u4FA7\u680F\u6253\u5F00 ${tab.title}`, `Open ${tab.title} in sidebar`);
      const pinButton = button(ctx, tab.pinned ? "\u25C6" : "\u25C7", tab.pinned ? "\u25C6" : "\u25C7", () => pin(tab.uid));
      pinButton.className = "rr-tab-tool";
      pinButton.title = pinButton.ariaLabel = tab.pinned ? ctx.t("\u53D6\u6D88\u56FA\u5B9A", "Unpin tab") : ctx.t("\u56FA\u5B9A\u6807\u7B7E\u9875", "Pin tab");
      const remove = button(ctx, "\xD7", "\xD7", () => close(tab.uid));
      remove.className = "rr-tab-tool";
      remove.disabled = tab.pinned;
      remove.title = remove.ariaLabel = tab.pinned ? ctx.t("\u5148\u53D6\u6D88\u56FA\u5B9A\u518D\u5173\u95ED", "Unpin before closing") : ctx.t(`\u5173\u95ED ${tab.title}`, `Close ${tab.title}`);
      item.append(main, side, pinButton, remove);
      item.ondragstart = (event) => {
        dragging = tab.uid;
        if (event.dataTransfer) {
          event.dataTransfer.effectAllowed = "move";
          event.dataTransfer.setData("text/plain", tab.uid);
        }
      };
      item.ondragover = (event) => {
        if (dragging && dragging !== tab.uid) {
          event.preventDefault();
          if (event.dataTransfer) event.dataTransfer.dropEffect = "move";
        }
      };
      item.ondrop = (event) => {
        event.preventDefault();
        if (dragging) {
          const source = dragging;
          dragging = "";
          void reorder(source, tab.uid);
        }
      };
      item.ondragend = () => {
        dragging = "";
      };
      list.append(item);
    }
    const manageButton = button(ctx, "\uFF0B", "+", () => manage());
    manageButton.className = "rr-tab-add";
    manageButton.title = manageButton.ariaLabel = ctx.t("\u7BA1\u7406\u6807\u7B7E\u9875", "Manage tabs");
    bar.append(list, manageButton);
  }
  async function trackRoute() {
    if (!enabled || !alive) return;
    const route = parseRoute(location.hash);
    if (!route) return;
    const generation = ++routeGeneration;
    if (route.graph !== graph) {
      graph = route.graph;
      graphGeneration++;
      pendingRestoreUid = "";
      missing.clear();
      dragging = "";
      if (restoreTimer) clearTimeout(restoreTimer);
      state = normalizeTabs(ctx.storage.get(storageKey(), emptyTabs()));
      pages = [];
      pageLookup.clear();
      render();
      const requestedGraph = graph;
      const requestedGeneration = graphGeneration;
      try {
        const result = await ctx.roam.allPages();
        if (!inGraph(requestedGraph, requestedGeneration)) return;
        pages = result;
        pageLookup = new Map(result.map((page) => [page.uid, page.title]));
        state = { ...state, tabs: state.tabs.map((tab) => ({ ...tab, title: pageLookup.get(tab.uid) ?? tab.title })) };
        render();
      } catch {
      }
    }
    if (!inGraph(route.graph) || generation !== routeGeneration) return;
    if (route.uid) {
      let title;
      try {
        title = await titleFor(route.uid);
      } catch {
        title = state.tabs.find((tab) => tab.uid === route.uid)?.title ?? route.uid;
      }
      if (!alive || !enabled || generation !== routeGeneration || route.graph !== graph) return;
      if (title === void 0) {
        missing.add(route.uid);
        state = { ...state, activeUid: "" };
      } else {
        missing.delete(route.uid);
        state = openTab(state, route.uid, title);
      }
      if (pendingRestoreUid === route.uid) {
        pendingRestoreUid = "";
        restoreScroll(route.uid);
      }
    } else {
      state = { ...state, activeUid: "" };
    }
    mount();
    render();
    await save();
  }
  function manage() {
    if (!enabled) {
      ctx.notice("\u8BF7\u5148\u5728\u5BFC\u822A\u8BBE\u7F6E\u4E2D\u542F\u7528\u6807\u7B7E\u9875\u3002", "Enable tabs in navigation settings first.");
      return;
    }
    ctx.openPanel("\u6807\u7B7E\u9875\u7BA1\u7406", "Manage tabs", (body, closePanel) => {
      let disposed = false;
      const generation = graphGeneration;
      const expected = graph;
      const usable = () => !disposed && inGraph(expected, generation);
      const routeChanged = () => {
        if (!usable()) closePanel();
      };
      window.addEventListener("hashchange", routeChanged);
      const note = element("p", ctx.t(
        "\u8F93\u5165\u9875\u9762\u540D\u79F0\u6216\u5757 UID\uFF1BShift\uFF0B\u70B9\u51FB\u53EF\u5728\u4FA7\u680F\u6253\u5F00\u3002\u5DF2\u56FA\u5B9A\u7684\u6807\u7B7E\u987B\u5148\u53D6\u6D88\u56FA\u5B9A\u624D\u53EF\u5173\u95ED\u3002",
        "Enter a page title or block UID. Shift-click opens in the sidebar. Unpin a tab before closing it."
      ));
      const input = element("input");
      input.type = "search";
      input.placeholder = ctx.t("\u641C\u7D22\u9875\u9762\u6216\u8F93\u5165\u5757 UID", "Search pages or enter a block UID");
      input.ariaLabel = input.placeholder;
      const results = element("div");
      const saved = element("div");
      const addUid = button(ctx, "\u6253\u5F00 UID", "Open UID", async (event) => {
        const uid = input.value.trim();
        if (!validUid(uid)) {
          ctx.notice("\u8BF7\u8F93\u5165\u6709\u6548\u7684\u9875\u9762\u6216\u5757 UID\u3002", "Enter a valid page or block UID.", true);
          return;
        }
        const title = await titleFor(uid);
        if (!usable()) return;
        if (!title) {
          ctx.notice("\u672A\u627E\u5230\u9875\u9762\u6216\u5757\u3002", "Page or block not found.", true);
          return;
        }
        await ctx.roam.open(uid, event.shiftKey);
        if (!event.shiftKey) closePanel();
      });
      const renderResults = () => {
        if (disposed || generation !== graphGeneration) return;
        results.replaceChildren();
        const query = input.value.toLocaleLowerCase().trim();
        const matches = pages.filter((page) => page.title.toLocaleLowerCase().includes(query)).slice(0, 35);
        for (const page of matches) results.append(button(ctx, page.title, page.title, async (event) => {
          if (!usable()) return;
          await navigate({ uid: page.uid, title: page.title, pinned: false, scrollTop: 0 }, event.shiftKey);
          if (!event.shiftKey) closePanel();
        }));
        if (!matches.length) results.append(element("p", ctx.t("\u6CA1\u6709\u5339\u914D\u7684\u9875\u9762\u3002", "No matching pages.")));
      };
      const renderSaved = () => {
        saved.replaceChildren(element("h3", ctx.t("\u5DF2\u4FDD\u5B58\u6807\u7B7E\u9875", "Saved tabs")));
        for (const tab of state.tabs) {
          const row = element("div", void 0, "row");
          row.append(
            button(ctx, tab.title, tab.title, (event) => navigate(tab, event.shiftKey)),
            button(ctx, tab.pinned ? "\u53D6\u6D88\u56FA\u5B9A" : "\u56FA\u5B9A", tab.pinned ? "Unpin" : "Pin", async () => {
              await pin(tab.uid);
              renderSaved();
            }),
            button(ctx, "\u5173\u95ED", "Close", async () => {
              await close(tab.uid);
              renderSaved();
            })
          );
          row.lastChild.disabled = tab.pinned;
          saved.append(row);
        }
        const active = state.tabs.find((tab) => tab.uid === state.activeUid);
        const last = state.tabs.find((tab) => tab.uid === state.lastActiveUid) ?? state.tabs[0];
        if (!active && last) saved.append(button(ctx, "\u6062\u590D\u4E0A\u6B21\u6D3B\u52A8\u6807\u7B7E\u9875", "Restore last active tab", () => navigate(last)));
      };
      input.oninput = renderResults;
      body.append(note, input, addUid, results, saved);
      renderResults();
      renderSaved();
      if (!pages.length) void ctx.roam.allPages().then((result) => {
        if (disposed || generation !== graphGeneration) return;
        pages = result;
        pageLookup = new Map(result.map((page) => [page.uid, page.title]));
        renderResults();
      }).catch(() => {
        if (!disposed) results.textContent = ctx.t("\u9875\u9762\u8BFB\u53D6\u5931\u8D25\uFF0C\u8BF7\u91CD\u65B0\u6253\u5F00\u540E\u91CD\u8BD5\u3002", "Pages could not be read. Reopen to retry.");
      });
      return () => {
        disposed = true;
        window.removeEventListener("hashchange", routeChanged);
      };
    });
  }
  const observer = new MutationObserver(() => {
    if (!enabled || renderFrame) return;
    renderFrame = requestAnimationFrame(() => {
      renderFrame = 0;
      mount();
    });
  });
  observer.observe(document.body, { childList: true, subtree: true });
  ctx.listen(window, "hashchange", () => {
    void trackRoute();
  });
  ctx.listen(document, "scroll", (event) => {
    if (!enabled || !state.activeUid || pendingRestoreUid) return;
    const target = event.target;
    const scroller = scrollElement();
    if (target !== scroller && target !== document) return;
    recordScroll();
    if (scrollTimer) clearTimeout(scrollTimer);
    const key = storageKey(), snapshot = state;
    scrollTimer = window.setTimeout(() => {
      void persist(key, snapshot);
    }, 350);
  }, { capture: true, passive: true });
  ctx.cleanup(() => {
    if (enabled && parseRoute(location.hash)?.graph === graph) {
      recordScroll();
      void save();
    }
    alive = false;
    routeGeneration++;
    observer.disconnect();
    cancelAnimationFrame(renderFrame);
    if (scrollTimer) clearTimeout(scrollTimer);
    if (restoreTimer) clearTimeout(restoreTimer);
    bar?.remove();
  });
  return {
    enable(value2) {
      if (enabled === value2) return;
      enabled = value2;
      if (value2) {
        mount();
        void trackRoute();
      } else {
        if (graph) void save();
        routeGeneration++;
        pendingRestoreUid = "";
        dragging = "";
        bar?.remove();
        if (restoreTimer) clearTimeout(restoreTimer);
        if (scrollTimer) clearTimeout(scrollTimer);
      }
    },
    manage,
    async pinFocused() {
      if (!enabled) {
        ctx.notice("\u8BF7\u5148\u5728\u5BFC\u822A\u8BBE\u7F6E\u4E2D\u542F\u7528\u6807\u7B7E\u9875\u3002", "Enable tabs in navigation settings first.");
        return;
      }
      const expected = graph, generation = graphGeneration;
      const uid = focusedUid();
      if (!uid) {
        ctx.notice("\u5148\u9009\u4E2D\u4E00\u4E2A\u5757\u3002", "Select a block first.", true);
        return;
      }
      const title = await titleFor(uid);
      if (!inGraph(expected, generation)) return;
      if (title === void 0) {
        ctx.notice("\u9009\u4E2D\u5757\u5DF2\u4E0D\u5B58\u5728\u6216\u4E0D\u53EF\u8BBF\u95EE\u3002", "The focused block no longer exists or is inaccessible.", true);
        return;
      }
      const previousActive = state.activeUid, previousLast = state.lastActiveUid;
      state = openTab(state, uid, title);
      state = { ...state, tabs: state.tabs.map((tab) => tab.uid === uid ? { ...tab, pinned: true } : tab) };
      state = { ...state, activeUid: previousActive, lastActiveUid: previousLast };
      render();
      await save();
    }
  };
}

// packages/navigation/src/threading.ts
function threadPath(points) {
  return points.slice(1).map((child, index) => {
    const parent = points[index];
    const radius = Math.min(5, Math.abs(child.x - parent.x), Math.abs(child.y - parent.y) / 2);
    const direction = child.x >= parent.x ? 1 : -1;
    return `M ${parent.x} ${parent.y} V ${child.y - radius} Q ${parent.x} ${child.y} ${parent.x + direction * radius} ${child.y} H ${child.x}`;
  }).join(" ");
}
function createThreading(ctx) {
  let settings;
  let enabled = false;
  let frame = 0;
  let selectedRow = null;
  let marked = [];
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.classList.add("rr-threading");
  svg.setAttribute("aria-hidden", "true");
  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  svg.append(path);
  const clear = () => {
    for (const row of marked) {
      row.removeAttribute("data-rr-thread-active");
      row.removeAttribute("data-rr-thread-ancestor");
    }
    marked = [];
    path.removeAttribute("d");
  };
  const findRow = () => {
    const focused = document.activeElement?.closest(".rm-block-main");
    if (focused) return focused;
    const anchor = document.getSelection()?.anchorNode;
    const parent = anchor instanceof Element ? anchor : anchor?.parentElement;
    return parent?.closest(".rm-block-main") ?? (selectedRow?.isConnected ? selectedRow : null);
  };
  const draw = () => {
    frame = 0;
    clear();
    if (!enabled) return;
    const row = findRow();
    if (!row || row.closest(".rr-suite-panel")) return;
    const { rows: ancestors, viewport: root } = visibleAncestorRows(row);
    const points = [];
    for (const ancestor of ancestors) {
      const candidates = [...ancestor.querySelectorAll(".rm-bullet__inner, .rm-bullet, .controls, .rm-block__controls")].filter((node) => node.closest(".rm-block-main") === ancestor);
      const bullet = candidates.find((node) => node.matches(".rm-bullet__inner")) ?? candidates.find((node) => node.matches(".rm-bullet")) ?? candidates[0];
      const rect = bullet?.getBoundingClientRect();
      if (!rect || !rect.width || !rect.height) continue;
      points.push({ x: Math.round((rect.left + rect.width / 2) * 10) / 10, y: Math.round((rect.top + rect.height / 2) * 10) / 10 });
      ancestor.setAttribute(ancestor === row ? "data-rr-thread-active" : "data-rr-thread-ancestor", "true");
      marked.push(ancestor);
    }
    const view = root?.getBoundingClientRect();
    svg.style.clipPath = view ? `inset(${Math.max(0, view.top)}px ${Math.max(0, window.innerWidth - view.right)}px ${Math.max(0, window.innerHeight - view.bottom)}px ${Math.max(0, view.left)}px)` : "";
    path.setAttribute("d", threadPath(points));
    svg.style.setProperty("--rr-thread-width", String(settings.threadWidth));
    svg.style.setProperty("--rr-thread-color", settings.threadColor || "var(--rr-theme-accent, #4778b5)");
  };
  const schedule = () => {
    if (enabled && !frame) frame = requestAnimationFrame(draw);
  };
  const observer = new MutationObserver(schedule);
  ctx.listen(document, "focusin", schedule);
  ctx.listen(document, "focusout", schedule);
  ctx.listen(document, "selectionchange", schedule);
  ctx.listen(document, "input", schedule);
  ctx.listen(document, "keydown", schedule);
  ctx.listen(window, "resize", schedule);
  ctx.listen(document, "scroll", schedule, { capture: true, passive: true });
  ctx.listen(document, "pointerdown", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    selectedRow = target?.closest(".rm-block-main") ?? null;
    schedule();
  });
  ctx.cleanup(() => {
    observer.disconnect();
    cancelAnimationFrame(frame);
    clear();
    svg.remove();
  });
  return {
    update(next) {
      settings = next;
      if (enabled !== next.threading) {
        enabled = next.threading;
        if (enabled) {
          document.body.append(svg);
          observer.observe(document.querySelector(".roam-app") ?? document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] });
        } else {
          observer.disconnect();
          cancelAnimationFrame(frame);
          frame = 0;
          clear();
          svg.remove();
        }
      }
      schedule();
    }
  };
}

// packages/navigation/src/index.ts
var index_default = definePlugin({
  id: "navigation",
  title: ["\u5BFC\u822A\u4E0E\u754C\u9762", "Navigation and interface"],
  setup(ctx) {
    let settings = normalizeNavigation(ctx.storage.get("preferences", DEFAULT_NAVIGATION));
    let committed = { ...settings }, revision = 0, live = true;
    let persistence = Promise.resolve();
    const style = element("style");
    style.dataset.rrNavigation = "true";
    style.textContent = navigationCss;
    document.head.append(style);
    const threading = createThreading(ctx);
    const tabs = createTabs(ctx);
    const calendar = createCalendar(ctx, () => settings);
    const attributes = { compact: "data-rr-nav-compact", readable: "data-rr-nav-readable", denseSidebar: "data-rr-nav-sidebar", wideSearch: "data-rr-nav-search", stickyToolbar: "data-rr-nav-toolbar" };
    const originals = Object.fromEntries(Object.values(attributes).map((key) => [key, document.body.getAttribute(key)]));
    const apply = () => {
      if (!live) return;
      for (const [key, attribute] of Object.entries(attributes)) document.body.setAttribute(attribute, String(settings[key]));
      threading.update(settings);
      tabs.enable(settings.tabs);
    };
    const save = async (next) => {
      const change = ++revision;
      settings = normalizeNavigation(next);
      apply();
      const snapshot = { ...settings };
      const write = persistence.then(() => ctx.storage.set("preferences", snapshot)).then(() => {
        committed = snapshot;
      });
      persistence = write.catch(() => {
      });
      try {
        await write;
      } catch {
        if (live) {
          if (change === revision) {
            settings = { ...committed };
            apply();
          }
          ctx.notice("\u8BBE\u7F6E\u672A\u80FD\u4FDD\u5B58\uFF0C\u5DF2\u6062\u590D\u5DF2\u4FDD\u5B58\u503C\u3002", "Settings could not be saved. The saved values were restored.", true);
        }
      }
    };
    apply();
    ctx.cleanup(() => {
      live = false;
      style.remove();
      for (const attribute of Object.values(attributes)) {
        const original = originals[attribute];
        if (original === null) document.body.removeAttribute(attribute);
        else document.body.setAttribute(attribute, original);
      }
    });
    ctx.command("\u65E5\u8BB0\u65E5\u5386", "Journal calendar", calendar.open);
    ctx.command("\u6253\u5F00\u4ECA\u5929\u7684\u65E5\u8BB0", "Open today\u2019s journal", calendar.today);
    ctx.command("\u7BA1\u7406\u6807\u7B7E\u9875", "Manage tabs", tabs.manage);
    ctx.command("\u5C06\u9009\u4E2D\u5757\u56FA\u5B9A\u5230\u6807\u7B7E\u9875", "Pin focused block to tabs", tabs.pinFocused);
    ctx.command("\u5BFC\u822A\u4E0E\u5E03\u5C40\u8BBE\u7F6E", "Navigation and layout settings", () => {
      ctx.openPanel("\u5BFC\u822A\u4E0E\u5E03\u5C40\u8BBE\u7F6E", "Navigation and layout settings", (body) => {
        const choices = [
          ["tabs", "\u6301\u4E45\u6807\u7B7E\u9875", "Persistent tabs"],
          ["threading", "\u5F53\u524D\u5757\u4E0E\u7956\u5148\u8DEF\u5F84\u7EBF", "Active block and ancestor threading"],
          ["compact", "\u7D27\u51D1\u5757\u95F4\u8DDD", "Compact block spacing"],
          ["readable", "\u9650\u5236\u6B63\u6587\u5BBD\u5EA6", "Readable content width"],
          ["denseSidebar", "\u7D27\u51D1\u4FA7\u680F", "Compact sidebar"],
          ["wideSearch", "\u52A0\u5BBD\u641C\u7D22\u680F", "Wider search field"],
          ["stickyToolbar", "\u56FA\u5B9A\u9876\u90E8\u5DE5\u5177\u680F", "Sticky top toolbar"],
          ["calendarKeepOpen", "\u8DF3\u8F6C\u540E\u4FDD\u7559\u65E5\u5386", "Keep calendar open after navigation"],
          ["showCounts", "\u65E5\u5386\u663E\u793A\u5757\u6570\u91CF", "Show block counts in calendar"]
        ];
        const controls = [];
        for (const [key, zh, en] of choices) {
          const label = element("label", ctx.t(zh, en), "rr-nav-setting");
          const input = element("input");
          input.type = "checkbox";
          input.checked = Boolean(settings[key]);
          input.onchange = () => {
            void save({ ...settings, [key]: input.checked }).then(() => input.checked = Boolean(settings[key]));
          };
          controls.push(() => input.checked = Boolean(settings[key]));
          label.append(input);
          body.append(label);
        }
        const weekLabel = element("label", ctx.t("\u6BCF\u5468\u8D77\u59CB\u65E5", "Week starts on"), "rr-nav-setting");
        const week = element("select");
        for (const [value2, zh, en] of [[1, "\u5468\u4E00", "Monday"], [0, "\u5468\u65E5", "Sunday"]]) {
          const option = element("option", ctx.t(zh, en));
          option.value = String(value2);
          week.append(option);
        }
        week.value = String(settings.weekStartsOn);
        week.onchange = () => {
          void save({ ...settings, weekStartsOn: Number(week.value) === 0 ? 0 : 1 });
        };
        controls.push(() => week.value = String(settings.weekStartsOn));
        weekLabel.append(week);
        body.append(weekLabel);
        const widthLabel = element("label", ctx.t("\u8DEF\u5F84\u7EBF\u5BBD\u5EA6", "Thread width"), "rr-nav-setting");
        const width = element("input");
        width.type = "range";
        width.min = "1";
        width.max = "5";
        width.step = ".5";
        width.value = String(settings.threadWidth);
        width.onchange = () => {
          void save({ ...settings, threadWidth: Number(width.value) });
        };
        controls.push(() => width.value = String(settings.threadWidth));
        widthLabel.append(width);
        body.append(widthLabel);
        const colorLabel = element("label", ctx.t("\u8DEF\u5F84\u7EBF\u989C\u8272\uFF08\u7559\u7A7A\u4F7F\u7528\u4E3B\u9898\u8272\uFF09", "Thread color (blank follows theme)"), "rr-nav-setting");
        const color = element("input");
        color.type = "text";
        color.placeholder = "#4778b5";
        color.value = settings.threadColor;
        color.onchange = () => {
          if (color.value && !/^#[\da-f]{6}$/i.test(color.value)) {
            color.setCustomValidity(ctx.t("\u8BF7\u8F93\u5165\u516D\u4F4D\u5341\u516D\u8FDB\u5236\u989C\u8272\u3002", "Enter a six-digit hex color."));
            color.reportValidity();
            return;
          }
          color.setCustomValidity("");
          void save({ ...settings, threadColor: color.value });
        };
        controls.push(() => color.value = settings.threadColor);
        colorLabel.append(color);
        body.append(colorLabel);
        body.append(button(ctx, "\u6062\u590D\u9ED8\u8BA4", "Restore defaults", async () => {
          await save({ ...DEFAULT_NAVIGATION });
          controls.forEach((sync) => sync());
        }));
      });
    });
  }
});
export {
  index_default as default
};
//# sourceMappingURL=extension.js.map
