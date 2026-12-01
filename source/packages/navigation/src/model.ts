export interface NavigationSettings {
  threading: boolean;
  tabs: boolean;
  compact: boolean;
  readable: boolean;
  denseSidebar: boolean;
  wideSearch: boolean;
  stickyToolbar: boolean;
  weekStartsOn: 0 | 1;
  calendarKeepOpen: boolean;
  showCounts: boolean;
  threadWidth: number;
  threadColor: string;
}

export const DEFAULT_NAVIGATION: Readonly<NavigationSettings> = Object.freeze({
  threading: true, tabs: true, compact: false, readable: false,
  denseSidebar: false, wideSearch: false, stickyToolbar: false,
  weekStartsOn: 1, calendarKeepOpen: false, showCounts: true,
  threadWidth: 2, threadColor: '',
});

export function normalizeNavigation(value: unknown): NavigationSettings {
  const raw = value && typeof value === 'object' ? value as Record<string, unknown> : {};
  const result = { ...DEFAULT_NAVIGATION };
  for (const key of ['threading', 'tabs', 'compact', 'readable', 'denseSidebar', 'wideSearch', 'stickyToolbar', 'calendarKeepOpen', 'showCounts'] as const) {
    if (typeof raw[key] === 'boolean') result[key] = raw[key];
  }
  result.weekStartsOn = raw.weekStartsOn === 0 ? 0 : 1;
  result.threadWidth = typeof raw.threadWidth === 'number' && Number.isFinite(raw.threadWidth)
    ? Math.min(5, Math.max(1, raw.threadWidth)) : 2;
  result.threadColor = typeof raw.threadColor === 'string' && /^#[\da-f]{6}$/i.test(raw.threadColor) ? raw.threadColor : '';
  return result;
}

/** Civil dates use local noon, so DST cannot turn a calendar day into its neighbour. */
export function civilDate(year: number, month: number, day: number): Date {
  const date = new Date(2000, 0, 1, 12);
  date.setFullYear(year, month, day);
  return date;
}

export function dateKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function parseDateKey(key: string): Date | undefined {
  const parts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key);
  if (!parts) return;
  const result = civilDate(Number(parts[1]), Number(parts[2]) - 1, Number(parts[3]));
  return dateKey(result) === key ? result : undefined;
}

export function shiftDate(date: Date, days: number): Date {
  return civilDate(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

/** Month arithmetic deliberately clamps 31st → last day instead of skipping months. */
export function shiftMonth(date: Date, delta: number): Date {
  const target = civilDate(date.getFullYear(), date.getMonth() + delta, 1);
  const last = civilDate(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  return civilDate(target.getFullYear(), target.getMonth(), Math.min(date.getDate(), last));
}

export interface CalendarCell { date: Date; key: string; inMonth: boolean }
export function monthGrid(year: number, month: number, firstDay: 0 | 1): CalendarCell[] {
  const first = civilDate(year, month, 1);
  const offset = (first.getDay() - firstDay + 7) % 7;
  return Array.from({ length: 42 }, (_, index) => {
    const date = shiftDate(first, index - offset);
    return { date, key: dateKey(date), inMonth: date.getMonth() === first.getMonth() };
  });
}

export interface JournalPage { uid: string; title: string }
export interface JournalBlock { uid: string; pageUid?: string }
export function journalIndex(pages: JournalPage[], blocks: JournalBlock[]): Map<string, { uid: string; blocks: number }> {
  const counts = new Map<string, number>();
  const seen = new Set<string>();
  for (const block of blocks) {
    if (!block.pageUid || seen.has(block.uid)) continue;
    seen.add(block.uid);
    counts.set(block.pageUid, (counts.get(block.pageUid) ?? 0) + 1);
  }
  return new Map(pages.map(page => [page.title, { uid: page.uid, blocks: counts.get(page.uid) ?? 0 }]));
}

export interface Tab { uid: string; title: string; pinned: boolean; scrollTop: number }
export interface TabState { version: 1; tabs: Tab[]; activeUid: string; lastActiveUid: string }
export const emptyTabs = (): TabState => ({ version: 1, tabs: [], activeUid: '', lastActiveUid: '' });

export function normalizeTabs(value: unknown): TabState {
  if (!value || typeof value !== 'object') return emptyTabs();
  const raw = value as Record<string, unknown>;
  if (raw.version !== 1 || !Array.isArray(raw.tabs)) return emptyTabs();
  const seen = new Set<string>();
  const tabs: Tab[] = [];
  for (const item of raw.tabs) {
    if (!item || typeof item !== 'object') continue;
    const tab = item as Record<string, unknown>;
    if (typeof tab.uid !== 'string' || !validUid(tab.uid) || seen.has(tab.uid)) continue;
    seen.add(tab.uid);
    tabs.push({ uid: tab.uid, title: typeof tab.title === 'string' ? tab.title : tab.uid,
      pinned: tab.pinned === true, scrollTop: typeof tab.scrollTop === 'number' && Number.isFinite(tab.scrollTop) ? Math.max(0, tab.scrollTop) : 0 });
  }
  const activeUid = typeof raw.activeUid === 'string' && seen.has(raw.activeUid) ? raw.activeUid : '';
  const lastActiveUid = typeof raw.lastActiveUid === 'string' && seen.has(raw.lastActiveUid) ? raw.lastActiveUid : activeUid || tabs[0]?.uid || '';
  return { version: 1, tabs, activeUid, lastActiveUid };
}

export function validUid(uid: string): boolean { return /^(?:[\w-]{9}|\d{2}-\d{2}-\d{4})$/.test(uid); }

export function openTab(state: TabState, uid: string, title: string): TabState {
  if (!validUid(uid)) return state;
  const existing = state.tabs.find(tab => tab.uid === uid);
  const tabs = existing
    ? state.tabs.map(tab => tab.uid === uid ? { ...tab, title: title || tab.title } : tab)
    : [...state.tabs, { uid, title: title || uid, pinned: false, scrollTop: 0 }];
  return { version: 1, tabs, activeUid: uid, lastActiveUid: uid };
}

export function closeTab(state: TabState, uid: string): TabState {
  const index = state.tabs.findIndex(tab => tab.uid === uid);
  if (index < 0 || state.tabs[index].pinned) return state;
  const tabs = state.tabs.filter(tab => tab.uid !== uid);
  const activeUid = state.activeUid === uid ? tabs[Math.min(index, tabs.length - 1)]?.uid ?? '' : state.activeUid;
  return { version: 1, tabs, activeUid, lastActiveUid: state.lastActiveUid === uid ? activeUid || tabs[0]?.uid || '' : state.lastActiveUid };
}

export function moveTab(state: TabState, uid: string, targetUid: string): TabState {
  if (uid === targetUid) return state;
  const from = state.tabs.findIndex(tab => tab.uid === uid);
  const to = state.tabs.findIndex(tab => tab.uid === targetUid);
  if (from < 0 || to < 0) return state;
  const tabs = [...state.tabs];
  const [tab] = tabs.splice(from, 1);
  tabs.splice(to, 0, tab);
  return { ...state, tabs };
}

export function togglePin(state: TabState, uid: string): TabState {
  return { ...state, tabs: state.tabs.map(tab => tab.uid === uid ? { ...tab, pinned: !tab.pinned } : tab) };
}

export function parseRoute(hash: string): { graph: string; uid?: string } | undefined {
  const match = /^#\/?app\/([^/?#]+)(?:\/page\/([^/?#]+))?/.exec(hash);
  if (!match) return;
  try {
    const graph = decodeURIComponent(match[1]);
    const uid = match[2] ? decodeURIComponent(match[2]) : undefined;
    return { graph, uid: uid && validUid(uid) ? uid : undefined };
  } catch { return; }
}

export function cleanTabTitle(text: string): string {
  return text.replace(/\{\{\[\[(?:TODO|DONE)\]\]\}\}/g, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/\[\[([^\]]+)\]\]/g, '$1')
    .replace(/\s+/g, ' ').trim().slice(0, 100);
}

/** Roam prefixes editor IDs with a view ID; the final nine characters are the UID. */
export function uidFromElementId(id: string): string | undefined {
  const match = /(?:block-input-|block-)(?:.*-)?([\w-]{9})$/.exec(id);
  return match?.[1];
}
