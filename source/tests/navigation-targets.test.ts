import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveTabTitle } from '../packages/navigation/src/targets.ts';

test('a renamed page resolves by stable UID and refreshes the stale title cache', async () => {
  let cached = '';
  const title = await resolveTabTitle('page00001', new Map([['page00001', 'Old title']]), {
    async getPage() { return undefined; },
    async allPages() { return [{ uid: 'page00001', title: 'Renamed page' }]; },
    async getBlock() { throw new Error('Should not need block fallback'); },
  }, () => true, pages => { cached = pages[0].title; });
  assert.equal(title, 'Renamed page'); assert.equal(cached, 'Renamed page');
});

test('deleted page and block targets are unavailable, not a fabricated UID title', async () => {
  const source = { async getPage() { return undefined; }, async allPages() { return []; }, async getBlock() { return undefined; } };
  assert.equal(await resolveTabTitle('page00001', new Map([['page00001', 'Deleted']]), source, () => true), undefined);
  assert.equal(await resolveTabTitle('block0001', new Map(), source, () => true), undefined);
});

test('a graph switch during a lookup discards its result and prevents subsequent API reads', async () => {
  let current = true, followup = 0, refreshed = false;
  const title = await resolveTabTitle('page00001', new Map([['page00001', 'Page']]), {
    async getPage() { current = false; return undefined; },
    async allPages() { followup++; return []; },
    async getBlock() { followup++; return undefined; },
  }, () => current, () => { refreshed = true; });
  assert.equal(title, undefined); assert.equal(followup, 0); assert.equal(refreshed, false);
});

test('block targets use the live block text, including an intentional empty block', async () => {
  assert.equal(await resolveTabTitle('block0001', new Map(), {
    async getPage() { return undefined; }, async allPages() { return []; },
    async getBlock() { return { uid: 'block0001', text: '{{[[TODO]]}} [[Live title]]' }; },
  }, () => true), 'Live title');
  assert.equal(await resolveTabTitle('block0001', new Map(), {
    async getPage() { return undefined; }, async allPages() { return []; },
    async getBlock() { return { uid: 'block0001', text: '', pageTitle: 'Parent page' }; },
  }, () => true), 'Parent page');
});

// Regression: a journal page created after the title cache was built showed its UID ("02-29-2028") as the tab label.
test('a page missing from the cached titles resolves to its live title, not its UID', async () => {
  let refreshed = false;
  assert.equal(await resolveTabTitle('02-29-2028', new Map(), {
    async getPage() { return undefined; },
    async allPages() { return [{ uid: '02-29-2028', title: 'February 29th, 2028' }]; },
    async getBlock() { return { uid: '02-29-2028', text: '' }; },
  } as never, () => true, () => { refreshed = true; }), 'February 29th, 2028');
  assert.equal(refreshed, true);
});
