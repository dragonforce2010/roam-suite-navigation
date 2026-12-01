import type { PluginContext } from '../../core/src/index.ts';
import type { NavigationSettings } from './model.ts';
import { visibleAncestorRows } from './dom.ts';

interface Point { x: number; y: number }

/** Each edge follows the ancestor's indent, then turns toward the child's bullet. */
export function threadPath(points: ReadonlyArray<Point>): string {
  return points.slice(1).map((child, index) => {
    const parent = points[index];
    const radius = Math.min(5, Math.abs(child.x - parent.x), Math.abs(child.y - parent.y) / 2);
    const direction = child.x >= parent.x ? 1 : -1;
    return `M ${parent.x} ${parent.y} V ${child.y - radius} Q ${parent.x} ${child.y} ${parent.x + direction * radius} ${child.y} H ${child.x}`;
  }).join(' ');
}

export function createThreading(ctx: PluginContext): { update: (settings: NavigationSettings) => void } {
  let settings: NavigationSettings;
  let enabled = false;
  let frame = 0;
  let selectedRow: Element | null = null;
  let marked: Element[] = [];
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.classList.add('rr-threading'); svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path'); svg.append(path);
  const clear = () => {
    for (const row of marked) { row.removeAttribute('data-rr-thread-active'); row.removeAttribute('data-rr-thread-ancestor'); }
    marked = []; path.removeAttribute('d');
  };
  const findRow = () => {
    const focused = document.activeElement?.closest('.rm-block-main');
    if (focused) return focused;
    const anchor = document.getSelection()?.anchorNode;
    const parent = anchor instanceof Element ? anchor : anchor?.parentElement;
    return parent?.closest('.rm-block-main') ?? (selectedRow?.isConnected ? selectedRow : null);
  };
  const draw = () => {
    frame = 0; clear();
    if (!enabled) return;
    const row = findRow();
    if (!row || row.closest('.rr-suite-panel')) return;
    const { rows: ancestors, viewport: root } = visibleAncestorRows(row);
    const points: Point[] = [];
    for (const ancestor of ancestors) {
      const candidates = [...ancestor.querySelectorAll('.rm-bullet__inner, .rm-bullet, .controls, .rm-block__controls')].filter(node => node.closest('.rm-block-main') === ancestor);
      const bullet = candidates.find(node => node.matches('.rm-bullet__inner')) ?? candidates.find(node => node.matches('.rm-bullet')) ?? candidates[0];
      const rect = bullet?.getBoundingClientRect();
      if (!rect || !rect.width || !rect.height) continue;
      points.push({ x: Math.round((rect.left + rect.width / 2) * 10) / 10, y: Math.round((rect.top + rect.height / 2) * 10) / 10 });
      ancestor.setAttribute(ancestor === row ? 'data-rr-thread-active' : 'data-rr-thread-ancestor', 'true');
      marked.push(ancestor);
    }
    // Mask to the panel's visible rectangle so a scrolled path cannot paint over toolbars.
    const view = root?.getBoundingClientRect();
    svg.style.clipPath = view ? `inset(${Math.max(0, view.top)}px ${Math.max(0, window.innerWidth - view.right)}px ${Math.max(0, window.innerHeight - view.bottom)}px ${Math.max(0, view.left)}px)` : '';
    path.setAttribute('d', threadPath(points));
    svg.style.setProperty('--rr-thread-width', String(settings.threadWidth));
    svg.style.setProperty('--rr-thread-color', settings.threadColor || 'var(--rr-theme-accent, #4778b5)');
  };
  const schedule = () => { if (enabled && !frame) frame = requestAnimationFrame(draw); };
  const observer = new MutationObserver(schedule);
  ctx.listen(document, 'focusin', schedule);
  ctx.listen(document, 'focusout', schedule);
  ctx.listen(document, 'selectionchange', schedule);
  ctx.listen(document, 'input', schedule);
  ctx.listen(document, 'keydown', schedule);
  ctx.listen(window, 'resize', schedule);
  ctx.listen(document, 'scroll', schedule, { capture: true, passive: true });
  ctx.listen(document, 'pointerdown', event => {
    const target = event.target instanceof Element ? event.target : null;
    selectedRow = target?.closest('.rm-block-main') ?? null; schedule();
  });
  ctx.cleanup(() => { observer.disconnect(); cancelAnimationFrame(frame); clear(); svg.remove(); });
  return {
    update(next) {
      settings = next;
      if (enabled !== next.threading) {
        enabled = next.threading;
        if (enabled) {
          document.body.append(svg);
          observer.observe(document.querySelector('.roam-app') ?? document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
        } else {
          observer.disconnect(); cancelAnimationFrame(frame); frame = 0; clear(); svg.remove();
        }
      }
      schedule();
    },
  };
}
