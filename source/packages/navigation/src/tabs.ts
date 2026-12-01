import type { GraphPage, PluginContext } from '../../core/src/index.ts';
import { button, element, focusedUid } from './dom.ts';
import { closeTab, emptyTabs, moveTab, normalizeTabs, openTab, parseRoute, togglePin, validUid } from './model.ts';
import type { Tab, TabState } from './model.ts';
import { resolveTabTitle } from './targets.ts';

export interface TabsController { enable(value: boolean): void; manage(): void; pinFocused(): Promise<void> }

export function createTabs(ctx: PluginContext): TabsController {
  let enabled = false;
  let alive = true;
  let graph = '';
  let state: TabState = emptyTabs();
  let pages: GraphPage[] = [];
  let pageLookup = new Map<string, string>();
  let bar: HTMLElement | undefined;
  let graphGeneration = 0;
  let routeGeneration = 0;
  let dragging = '';
  let scrollTimer: number | undefined;
  let renderFrame = 0;
  let pendingRestoreUid = '';
  let restoreTimer: number | undefined;
  let persistence: Promise<void> = Promise.resolve();
  const missing = new Set<string>();
  const storageKey = () => `tabs:${encodeURIComponent(graph)}`;
  const inGraph = (expected: string, generation = graphGeneration) => alive && enabled && graph === expected && graphGeneration === generation && parseRoute(location.hash)?.graph === expected;
  const scrollElement = () => {
    let element = document.querySelector<HTMLElement>('.roam-body-main .roam-article') ?? document.querySelector<HTMLElement>('.roam-article');
    while (element) {
      if (/(auto|scroll)/.test(getComputedStyle(element).overflowY) && element.scrollHeight > element.clientHeight + 1) return element;
      element = element.parentElement;
    }
    return document.querySelector<HTMLElement>('.roam-body-main') ?? document.scrollingElement;
  };
  const persist = async (key: string, snapshot: TabState) => {
    persistence = persistence.catch(() => {}).then(() => ctx.storage.set(key, snapshot));
    try { await persistence; }
    catch { ctx.notice('标签页设置未能保存，请重试。', 'Tabs could not be saved. Please retry.', true); }
  };
  const save = () => graph ? persist(storageKey(), state) : Promise.resolve();
  const recordScroll = () => {
    const scrollTop = scrollElement()?.scrollTop ?? 0;
    state = { ...state, tabs: state.tabs.map(tab => tab.uid === state.activeUid ? { ...tab, scrollTop } : tab) };
  };
  const titleFor = async (uid: string) => {
    const expected = graph, generation = graphGeneration;
    return resolveTabTitle(uid, pageLookup, ctx.roam, () => inGraph(expected, generation), fresh => { pages = fresh; pageLookup = new Map(fresh.map(item => [item.uid, item.title])); });
  };
  const restoreScroll = (uid: string) => {
    const expected = graph, generation = graphGeneration;
    const saved = state.tabs.find(tab => tab.uid === uid)?.scrollTop ?? 0;
    if (restoreTimer) clearTimeout(restoreTimer);
    // Roam finishes rendering after the hash changes. One delayed read is scoped to this route.
    restoreTimer = window.setTimeout(() => {
      if (inGraph(expected, generation) && parseRoute(location.hash)?.uid === uid) {
        const scroller = scrollElement(); if (scroller) scroller.scrollTop = saved;
      }
    }, 180);
  };
  const navigate = async (tab: Tab, sidebar = false, recordCurrent = true) => {
    const expected = graph, generation = graphGeneration;
    if (!inGraph(expected, generation)) return;
    const title = await titleFor(tab.uid);
    if (!inGraph(expected, generation)) return;
    if (title === undefined) { missing.add(tab.uid); render(); ctx.notice('此标签页的来源已不存在或不可访问。', 'This tab target no longer exists or is inaccessible.', true); return; }
    missing.delete(tab.uid);
    if (sidebar) { await ctx.roam.open(tab.uid, true); return; }
    if (recordCurrent) recordScroll(); await save(); if (!inGraph(expected, generation)) return; pendingRestoreUid = tab.uid;
    try { await ctx.roam.open(tab.uid); } catch (error) { pendingRestoreUid = ''; throw error; }
    if (parseRoute(location.hash)?.uid === tab.uid) { await trackRoute(); restoreScroll(tab.uid); }
  };
  const close = async (uid: string) => {
    const expected = graph, generation = graphGeneration;
    const before = state;
    state = closeTab(state, uid);
    if (state === before) return;
    render(); await save();
    if (!inGraph(expected, generation)) return;
    if (before.activeUid === uid && state.activeUid) {
      const next = state.tabs.find(tab => tab.uid === state.activeUid);
      if (next) await navigate(next, false, false);
    }
  };
  const pin = async (uid: string) => { state = togglePin(state, uid); render(); await save(); };
  const reorder = async (uid: string, targetUid: string) => { state = moveTab(state, uid, targetUid); render(); await save(); };
  const mount = () => {
    if (!enabled) return;
    if (bar?.isConnected) return;
    const article = document.querySelector('.roam-article');
    const target = article ?? document.querySelector('.roam-body-main');
    if (!target) return;
    if (!bar) { bar = element('nav', undefined, 'rr-tabs'); bar.dataset.rrTabs = 'true'; bar.setAttribute('aria-label', ctx.t('页面和块标签页', 'Page and block tabs')); }
    target.insertBefore(bar, target.firstChild);
    render();
  };
  function render() {
    if (!bar || !enabled) return;
    bar.replaceChildren();
    const list = element('div', undefined, 'rr-tabs-list'); list.setAttribute('role', 'tablist');
    for (const tab of state.tabs) {
      const item = element('div', undefined, 'rr-tab-item'); item.draggable = true;
      item.dataset.uid = tab.uid; item.dataset.pinned = String(tab.pinned);
      const main = button(ctx, `${tab.pinned ? '● ' : ''}${tab.title}`, `${tab.pinned ? '● ' : ''}${tab.title}`, event => navigate(tab, event.shiftKey));
      main.className = 'rr-tab-main'; main.setAttribute('role', 'tab');
      main.setAttribute('aria-selected', String(tab.uid === state.activeUid));
      main.tabIndex = tab.uid === (state.activeUid || state.tabs[0]?.uid) ? 0 : -1;
      if (missing.has(tab.uid)) main.setAttribute('aria-invalid', 'true');
      if (missing.has(tab.uid)) main.setAttribute('aria-label', ctx.t(`${tab.title}：来源不可用`, `${tab.title}: target unavailable`));
      main.title = `${tab.title}\n${ctx.t('Shift＋点击：侧栏；双击：固定；Alt＋左右键：排序', 'Shift-click: sidebar; double-click: pin; Alt+arrow keys: reorder')}`;
      main.ondblclick = event => { event.preventDefault(); void pin(tab.uid); };
      main.onkeydown = event => {
        const index = state.tabs.findIndex(value => value.uid === tab.uid);
        const nextIndex = event.key === 'Home' ? 0 : event.key === 'End' ? state.tabs.length - 1 : event.key === 'ArrowLeft' ? index - 1 : event.key === 'ArrowRight' ? index + 1 : index;
        if (nextIndex === index || nextIndex < 0 || nextIndex >= state.tabs.length) return;
        event.preventDefault();
        if (event.altKey) {
          void reorder(tab.uid, state.tabs[nextIndex].uid).then(() => bar?.querySelector<HTMLButtonElement>(`[data-uid="${tab.uid}"] .rr-tab-main`)?.focus());
        } else { const target = state.tabs[nextIndex]; void navigate(target).then(() => bar?.querySelector<HTMLButtonElement>(`[data-uid="${target.uid}"] .rr-tab-main`)?.focus()); }
      };
      const side = button(ctx, '↗', '↗', () => navigate(tab, true)); side.className = 'rr-tab-tool';
      side.title = side.ariaLabel = ctx.t(`在侧栏打开 ${tab.title}`, `Open ${tab.title} in sidebar`);
      const pinButton = button(ctx, tab.pinned ? '◆' : '◇', tab.pinned ? '◆' : '◇', () => pin(tab.uid)); pinButton.className = 'rr-tab-tool';
      pinButton.title = pinButton.ariaLabel = tab.pinned ? ctx.t('取消固定', 'Unpin tab') : ctx.t('固定标签页', 'Pin tab');
      const remove = button(ctx, '×', '×', () => close(tab.uid)); remove.className = 'rr-tab-tool';
      remove.disabled = tab.pinned; remove.title = remove.ariaLabel = tab.pinned ? ctx.t('先取消固定再关闭', 'Unpin before closing') : ctx.t(`关闭 ${tab.title}`, `Close ${tab.title}`);
      item.append(main, side, pinButton, remove);
      item.ondragstart = event => { dragging = tab.uid; if (event.dataTransfer) { event.dataTransfer.effectAllowed = 'move'; event.dataTransfer.setData('text/plain', tab.uid); } };
      item.ondragover = event => { if (dragging && dragging !== tab.uid) { event.preventDefault(); if (event.dataTransfer) event.dataTransfer.dropEffect = 'move'; } };
      item.ondrop = event => { event.preventDefault(); if (dragging) { const source = dragging; dragging = ''; void reorder(source, tab.uid); } };
      item.ondragend = () => { dragging = ''; };
      list.append(item);
    }
    const manageButton = button(ctx, '＋', '+', () => manage()); manageButton.className = 'rr-tab-add';
    manageButton.title = manageButton.ariaLabel = ctx.t('管理标签页', 'Manage tabs');
    bar.append(list, manageButton);
  }
  async function trackRoute() {
    if (!enabled || !alive) return;
    const route = parseRoute(location.hash);
    if (!route) return;
    const generation = ++routeGeneration;
    if (route.graph !== graph) {
      graph = route.graph; graphGeneration++;
      pendingRestoreUid = ''; missing.clear(); dragging = ''; if (restoreTimer) clearTimeout(restoreTimer);
      state = normalizeTabs(ctx.storage.get(storageKey(), emptyTabs()));
      pages = []; pageLookup.clear(); render();
      const requestedGraph = graph;
      const requestedGeneration = graphGeneration;
      try {
        const result = await ctx.roam.allPages();
        if (!inGraph(requestedGraph, requestedGeneration)) return;
        pages = result; pageLookup = new Map(result.map(page => [page.uid, page.title]));
        state = { ...state, tabs: state.tabs.map(tab => ({ ...tab, title: pageLookup.get(tab.uid) ?? tab.title })) };
        render();
      } catch { /* Tab titles still resolve from blocks. Search retries explicitly. */ }
    }
    if (!inGraph(route.graph) || generation !== routeGeneration) return;
    if (route.uid) {
      let title: string | undefined;
      try { title = await titleFor(route.uid); } catch { title = state.tabs.find(tab => tab.uid === route.uid)?.title ?? route.uid; }
      if (!alive || !enabled || generation !== routeGeneration || route.graph !== graph) return;
      if (title === undefined) { missing.add(route.uid); state = { ...state, activeUid: '' }; }
      else { missing.delete(route.uid); state = openTab(state, route.uid, title); }
      if (pendingRestoreUid === route.uid) { pendingRestoreUid = ''; restoreScroll(route.uid); }
    } else {
      // Daily-notes root is not an individual page and must not select an unrelated saved tab.
      state = { ...state, activeUid: '' };
    }
    mount(); render(); await save();
  }
  function manage() {
    if (!enabled) { ctx.notice('请先在导航设置中启用标签页。', 'Enable tabs in navigation settings first.'); return; }
    ctx.openPanel('标签页管理', 'Manage tabs', (body, closePanel) => {
      let disposed = false;
      const generation = graphGeneration;
      const expected = graph;
      const usable = () => !disposed && inGraph(expected, generation);
      const routeChanged = () => { if (!usable()) closePanel(); };
      window.addEventListener('hashchange', routeChanged);
      const note = element('p', ctx.t('输入页面名称或块 UID；Shift＋点击可在侧栏打开。已固定的标签须先取消固定才可关闭。',
        'Enter a page title or block UID. Shift-click opens in the sidebar. Unpin a tab before closing it.'));
      const input = element('input'); input.type = 'search'; input.placeholder = ctx.t('搜索页面或输入块 UID', 'Search pages or enter a block UID'); input.ariaLabel = input.placeholder;
      const results = element('div');
      const saved = element('div');
      const addUid = button(ctx, '打开 UID', 'Open UID', async event => {
        const uid = input.value.trim(); if (!validUid(uid)) { ctx.notice('请输入有效的页面或块 UID。', 'Enter a valid page or block UID.', true); return; }
        const title = await titleFor(uid); if (!usable()) return;
        if (!title) { ctx.notice('未找到页面或块。', 'Page or block not found.', true); return; }
        await ctx.roam.open(uid, event.shiftKey); if (!event.shiftKey) closePanel();
      });
      const renderResults = () => {
        if (disposed || generation !== graphGeneration) return;
        results.replaceChildren();
        const query = input.value.toLocaleLowerCase().trim();
        const matches = pages.filter(page => page.title.toLocaleLowerCase().includes(query)).slice(0, 35);
        for (const page of matches) results.append(button(ctx, page.title, page.title, async event => { if (!usable()) return; await navigate({ uid: page.uid, title: page.title, pinned: false, scrollTop: 0 }, event.shiftKey); if (!event.shiftKey) closePanel(); }));
        if (!matches.length) results.append(element('p', ctx.t('没有匹配的页面。', 'No matching pages.')));
      };
      const renderSaved = () => {
        saved.replaceChildren(element('h3', ctx.t('已保存标签页', 'Saved tabs')));
        for (const tab of state.tabs) {
          const row = element('div', undefined, 'row');
          row.append(button(ctx, tab.title, tab.title, event => navigate(tab, event.shiftKey)),
            button(ctx, tab.pinned ? '取消固定' : '固定', tab.pinned ? 'Unpin' : 'Pin', async () => { await pin(tab.uid); renderSaved(); }),
            button(ctx, '关闭', 'Close', async () => { await close(tab.uid); renderSaved(); }));
          (row.lastChild as HTMLButtonElement).disabled = tab.pinned;
          saved.append(row);
        }
        const active = state.tabs.find(tab => tab.uid === state.activeUid);
        const last = state.tabs.find(tab => tab.uid === state.lastActiveUid) ?? state.tabs[0];
        if (!active && last) saved.append(button(ctx, '恢复上次活动标签页', 'Restore last active tab', () => navigate(last)));
      };
      input.oninput = renderResults;
      body.append(note, input, addUid, results, saved); renderResults(); renderSaved();
      if (!pages.length) void ctx.roam.allPages().then(result => {
        if (disposed || generation !== graphGeneration) return;
        pages = result; pageLookup = new Map(result.map(page => [page.uid, page.title])); renderResults();
      }).catch(() => { if (!disposed) results.textContent = ctx.t('页面读取失败，请重新打开后重试。', 'Pages could not be read. Reopen to retry.'); });
      return () => { disposed = true; window.removeEventListener('hashchange', routeChanged); };
    });
  }
  const observer = new MutationObserver(() => {
    if (!enabled || renderFrame) return;
    renderFrame = requestAnimationFrame(() => { renderFrame = 0; mount(); });
  });
  observer.observe(document.body, { childList: true, subtree: true });
  ctx.listen(window, 'hashchange', () => { void trackRoute(); });
  ctx.listen(document, 'scroll', event => {
    if (!enabled || !state.activeUid || pendingRestoreUid) return;
    const target = event.target;
    const scroller = scrollElement();
    if (target !== scroller && target !== document) return;
    recordScroll(); if (scrollTimer) clearTimeout(scrollTimer);
    const key = storageKey(), snapshot = state;
    scrollTimer = window.setTimeout(() => { void persist(key, snapshot); }, 350);
  }, { capture: true, passive: true });
  ctx.cleanup(() => {
    if (enabled && parseRoute(location.hash)?.graph === graph) { recordScroll(); void save(); }
    alive = false; routeGeneration++; observer.disconnect(); cancelAnimationFrame(renderFrame);
    if (scrollTimer) clearTimeout(scrollTimer); if (restoreTimer) clearTimeout(restoreTimer);
    bar?.remove();
  });
  return {
    enable(value) {
      if (enabled === value) return;
      enabled = value;
      if (value) { mount(); void trackRoute(); }
      else { if (graph) void save(); routeGeneration++; pendingRestoreUid = ''; dragging = ''; bar?.remove(); if (restoreTimer) clearTimeout(restoreTimer); if (scrollTimer) clearTimeout(scrollTimer); }
    },
    manage,
    async pinFocused() {
      if (!enabled) { ctx.notice('请先在导航设置中启用标签页。', 'Enable tabs in navigation settings first.'); return; }
      const expected = graph, generation = graphGeneration;
      const uid = focusedUid();
      if (!uid) { ctx.notice('先选中一个块。', 'Select a block first.', true); return; }
      const title = await titleFor(uid);
      if (!inGraph(expected, generation)) return;
      if (title === undefined) { ctx.notice('选中块已不存在或不可访问。', 'The focused block no longer exists or is inaccessible.', true); return; }
      const previousActive = state.activeUid, previousLast = state.lastActiveUid;
      state = openTab(state, uid, title);
      state = { ...state, tabs: state.tabs.map(tab => tab.uid === uid ? { ...tab, pinned: true } : tab) };
      state = { ...state, activeUid: previousActive, lastActiveUid: previousLast };
      render(); await save();
    },
  };
}
