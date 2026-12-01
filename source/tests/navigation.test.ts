import test from 'node:test';
import assert from 'node:assert/strict';
import {
  civilDate, cleanTabTitle, closeTab, dateKey, DEFAULT_NAVIGATION, emptyTabs,
  journalIndex, monthGrid, moveTab, normalizeNavigation, normalizeTabs, openTab,
  parseDateKey, parseRoute, shiftDate, shiftMonth, togglePin, uidFromElementId, validUid,
} from '../packages/navigation/src/model.ts';
import { threadPath } from '../packages/navigation/src/threading.ts';

test('settings reject CSS injection and bound geometry without mutating defaults', () => {
  const settings = normalizeNavigation({ tabs: false, compact: 'yes', threadColor: 'red;display:none', threadWidth: 999, weekStartsOn: 0 });
  assert.equal(settings.tabs, false);
  assert.equal(settings.compact, false);
  assert.equal(settings.threadColor, '');
  assert.equal(settings.threadWidth, 5);
  assert.equal(settings.weekStartsOn, 0);
  assert.equal(DEFAULT_NAVIGATION.threadWidth, 2);
  assert.equal(normalizeNavigation({ threadWidth: NaN }).threadWidth, 2);
});

test('calendar grids have continuous unique dates, leap days and cross-year spillover', () => {
  const january = monthGrid(2026, 0, 1);
  assert.equal(january.length, 42);
  assert.equal(january[0].key, '2025-12-29');
  assert.equal(january[3].key, '2026-01-01');
  assert.equal(january[3].inMonth, true);
  assert.equal(january[0].inMonth, false);
  const leap = monthGrid(2024, 1, 0);
  assert.equal(leap.filter(cell => cell.inMonth).length, 29);
  assert.equal(leap.filter(cell => cell.key === '2024-02-29').length, 1);
  for (let month = 0; month < 12; month++) {
    const cells = monthGrid(2026, month, 0);
    assert.equal(new Set(cells.map(cell => cell.key)).size, 42);
    for (let i = 1; i < cells.length; i++) assert.equal(dateKey(shiftDate(cells[i - 1].date, 1)), cells[i].key);
  }
});

test('month navigation clamps month ends and handles leap and year boundaries', () => {
  assert.equal(dateKey(shiftMonth(civilDate(2026, 0, 31), 1)), '2026-02-28');
  assert.equal(dateKey(shiftMonth(civilDate(2024, 0, 31), 1)), '2024-02-29');
  assert.equal(dateKey(shiftMonth(civilDate(2026, 0, 1), -1)), '2025-12-01');
  assert.equal(dateKey(shiftMonth(civilDate(2025, 11, 31), 1)), '2026-01-31');
});

test('date keys preserve civil days across DST and half-hour timezones', () => {
  const previous = process.env.TZ;
  try {
    for (const zone of ['America/New_York', 'Europe/Berlin', 'Asia/Kolkata', 'Pacific/Auckland']) {
      process.env.TZ = zone;
      for (const key of ['2026-03-08', '2026-11-01', '2026-03-29', '2026-10-25']) {
        const date = parseDateKey(key)!;
        assert.equal(dateKey(date), key, zone);
        assert.equal(date.getHours(), 12, zone);
        assert.equal(dateKey(shiftDate(shiftDate(date, 1), -1)), key, zone);
      }
    }
  } finally { if (previous === undefined) delete process.env.TZ; else process.env.TZ = previous; }
  assert.equal(parseDateKey('2026-02-29'), undefined);
  assert.equal(parseDateKey('2024-13-01'), undefined);
  assert.equal(parseDateKey('2024-2-01'), undefined);
});

test('journal records distinguish empty pages and count unique blocks only', () => {
  const index = journalIndex([{ uid: 'page00001', title: 'Day 1' }, { uid: 'page00002', title: 'Day 2' }],
    [{ uid: 'block0001', pageUid: 'page00001' }, { uid: 'block0001', pageUid: 'page00001' }, { uid: 'block0002', pageUid: 'page00001' }, { uid: 'orphan001' }]);
  assert.deepEqual(index.get('Day 1'), { uid: 'page00001', blocks: 2 });
  assert.deepEqual(index.get('Day 2'), { uid: 'page00002', blocks: 0 });
  assert.equal(index.has('Day 3'), false);
});

test('tab routes preserve graph isolation and Roam daily-note UIDs', () => {
  assert.deepEqual(parseRoute('#/app/my%20graph/page/aB123_456?x=1'), { graph: 'my graph', uid: 'aB123_456' });
  assert.deepEqual(parseRoute('#/app/graph/page/12-01-2026'), { graph: 'graph', uid: '12-01-2026' });
  assert.deepEqual(parseRoute('#/app/graph'), { graph: 'graph', uid: undefined });
  assert.equal(parseRoute('#/app/%E0%A4%A/page/123456789'), undefined);
  assert.equal(parseRoute('#/settings'), undefined);
  assert.equal(validUid('123456789'), true);
  assert.equal(validUid('javascript:alert(1)'), false);
  assert.equal(uidFromElementId('block-input-view-123-aB123_456'), 'aB123_456');
});

test('tab state restores valid entries, removes duplicates and sanitizes scroll values', () => {
  const state = normalizeTabs({ version: 1, tabs: [
    { uid: 'page00001', title: 'One', pinned: true, scrollTop: 62 },
    { uid: 'page00001', title: 'Duplicate' }, { uid: 'bad', title: 'Invalid' },
    { uid: 'page00002', title: 'Two', scrollTop: -900 },
  ], activeUid: 'page00001' });
  assert.equal(state.tabs.length, 2); assert.equal(state.tabs[0].scrollTop, 62);
  assert.equal(state.tabs[1].scrollTop, 0); assert.equal(state.lastActiveUid, 'page00001');
  assert.deepEqual(normalizeTabs({ version: 900, tabs: state.tabs }), emptyTabs());
});

test('opening a tab updates its title without duplicating or discarding pin/scroll', () => {
  let state = openTab(emptyTabs(), 'page00001', 'One');
  state = togglePin(state, 'page00001'); state.tabs[0].scrollTop = 250;
  const reopened = openTab(state, 'page00001', 'Renamed');
  assert.equal(reopened.tabs.length, 1); assert.equal(reopened.tabs[0].pinned, true);
  assert.equal(reopened.tabs[0].scrollTop, 250); assert.equal(reopened.tabs[0].title, 'Renamed');
  assert.equal(reopened.lastActiveUid, 'page00001');
});

test('closing respects pins and chooses the adjacent surviving tab', () => {
  let state = openTab(openTab(openTab(emptyTabs(), 'page00001', 'One'), 'page00002', 'Two'), 'page00003', 'Three');
  state = togglePin(state, 'page00003');
  assert.equal(closeTab(state, 'page00003'), state);
  state = togglePin(state, 'page00003'); state = closeTab(state, 'page00003');
  assert.equal(state.activeUid, 'page00002'); assert.equal(state.lastActiveUid, 'page00002');
  state = closeTab(state, 'page00001');
  assert.equal(state.activeUid, 'page00002');
  state = closeTab(state, 'page00002');
  assert.deepEqual(state, emptyTabs());
});

test('tab reorder moves in both directions and preserves all state', () => {
  const state = openTab(openTab(openTab(emptyTabs(), 'page00001', 'One'), 'page00002', 'Two'), 'page00003', 'Three');
  const right = moveTab(state, 'page00001', 'page00003');
  assert.deepEqual(right.tabs.map(tab => tab.uid), ['page00002', 'page00003', 'page00001']);
  const left = moveTab(right, 'page00001', 'page00002');
  assert.deepEqual(left.tabs.map(tab => tab.uid), state.tabs.map(tab => tab.uid));
  assert.equal(left.activeUid, state.activeUid);
  assert.equal(moveTab(state, 'missing00', 'page00001'), state);
});

test('tab labels flatten references but remain plain text for safe DOM rendering', () => {
  assert.equal(cleanTabTitle('{{[[TODO]]}} Review [[Paper]]\n[website](https://example.com)'), 'Review Paper website');
  assert.equal(cleanTabTitle('<img src=x onerror=alert(1)>'), '<img src=x onerror=alert(1)>');
  assert.equal(cleanTabTitle('a'.repeat(300)).length, 100);
});

test('thread geometry connects nested ancestor bullets and handles no selection', () => {
  assert.equal(threadPath([]), ''); assert.equal(threadPath([{ x: 10, y: 10 }]), '');
  assert.equal(threadPath([{ x: 10, y: 10 }, { x: 30, y: 45 }, { x: 50, y: 90 }]),
    'M 10 10 V 40 Q 10 45 15 45 H 30 M 30 45 V 85 Q 30 90 35 90 H 50');
  assert.equal(threadPath([{ x: 30, y: 10 }, { x: 10, y: 30 }]), 'M 30 10 V 25 Q 30 30 25 30 H 10');
});
