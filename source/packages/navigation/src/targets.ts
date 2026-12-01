import type { RoamClient } from '../../core/src/types.ts';
import { cleanTabTitle } from './model.ts';

/** Validate the target using live data and discard results from an abandoned graph. */
export async function resolveTabTitle(
  uid: string,
  titles: ReadonlyMap<string, string>,
  roam: Pick<RoamClient, 'getPage' | 'allPages' | 'getBlock'>,
  stillCurrent: () => boolean,
  refreshed: (pages: Awaited<ReturnType<RoamClient['allPages']>>) => void = () => {},
): Promise<string | undefined> {
  if (!stillCurrent()) return;
  const title = titles.get(uid);
  if (title) {
    const page = await roam.getPage(title); if (!stillCurrent()) return;
    if (page?.uid === uid) return page.title;
    const pages = await roam.allPages(); if (!stillCurrent()) return;
    refreshed(pages);
    const renamed = pages.find(page => page.uid === uid); if (renamed) return renamed.title;
  } else {
    // A page created after the title cache was built (e.g. a new journal day) must not fall back to its UID.
    const pages = await roam.allPages(); if (!stillCurrent()) return;
    const created = pages.find(page => page.uid === uid);
    if (created) { refreshed(pages); return created.title; }
  }
  const block = await roam.getBlock(uid); if (!stillCurrent()) return;
  return block ? cleanTabTitle(block.text) || block.pageTitle || uid : undefined;
}
