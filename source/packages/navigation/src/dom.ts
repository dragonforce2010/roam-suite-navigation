import type { PluginContext } from '../../core/src/index.ts';
import { uidFromElementId, validUid } from './model.ts';

export function element<K extends keyof HTMLElementTagNameMap>(tag: K, text?: string, className?: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

export function button(ctx: PluginContext, zh: string, en: string, click: (event: MouseEvent) => void | Promise<void>): HTMLButtonElement {
  const node = element('button', ctx.t(zh, en));
  node.type = 'button';
  node.onclick = event => {
    const fail = () => ctx.notice('操作失败，请重试。', 'The action failed. Please retry.', true);
    try { Promise.resolve(click(event)).catch(fail); } catch { fail(); }
  };
  return node;
}

export function focusedUid(): string | undefined {
  const selection = document.getSelection()?.anchorNode;
  const root = document.activeElement?.closest('.rm-block-main')
    ?? (selection instanceof Element ? selection : selection?.parentElement)?.closest('.rm-block-main');
  if (!root) return;
  const ownUid = (root as HTMLElement).dataset.uid;
  if (ownUid && validUid(ownUid)) return ownUid;
  // A row can contain an embedded copy of a different block. Only inspect its own editors.
  for (const node of [root, ...root.querySelectorAll('[id]')].filter(node => node.closest('.rm-block-main') === root)) {
    const candidate = uidFromElementId(node.id);
    if (candidate) return candidate;
  }
  const container = root.closest<HTMLElement>('.roam-block-container');
  if (container && ownBlockRow(container) === root && container.dataset.uid && validUid(container.dataset.uid)) return container.dataset.uid;
}

/** Resolve structural ownership, never the first descendant inside an embedded block. */
export function ownBlockRow(container: Element): Element | undefined {
  return [...container.children].find(child => child.matches('.rm-block-main, .rm-block__self'))
    ?? [...container.querySelectorAll('.rm-block-main, .rm-block__self')].find(row => row.closest('.roam-block-container') === container);
}

export function visibleAncestorRows(row: Element): { rows: Element[]; viewport: Element | null } {
  const viewport = row.closest('.rm-embed-container, .rm-sidebar-window, .roam-article, .roam-sidebar-container, #right-sidebar');
  const rows: Element[] = [];
  let wrapper = row.closest('.roam-block-container');
  while (wrapper && (!viewport || viewport.contains(wrapper))) {
    const owned = ownBlockRow(wrapper);
    if (owned && !rows.includes(owned)) rows.unshift(owned);
    wrapper = wrapper.parentElement?.closest('.roam-block-container') ?? null;
  }
  return { rows, viewport };
}
