import type { PluginContext } from '../../core/src/index.ts';
import { button, element } from './dom.ts';
import { civilDate, dateKey, journalIndex, monthGrid, parseDateKey, parseRoute, shiftDate, shiftMonth } from './model.ts';
import type { NavigationSettings } from './model.ts';

export function createCalendar(ctx: PluginContext, settings: () => NavigationSettings): { open: () => void; today: () => Promise<void> } {
  let closePanel: (() => void) | undefined;
  const open = () => {
    closePanel?.();
    closePanel = ctx.openPanel('日记日历', 'Journal calendar', (body, close) => {
      let disposed = false;
      let today = new Date();
      let selected = civilDate(today.getFullYear(), today.getMonth(), today.getDate());
      let visibleMonth = civilDate(selected.getFullYear(), selected.getMonth(), 1);
      let index = new Map<string, { uid: string; blocks: number }>();
      let ready = false;
      let loading = false;
      let generation = 0;
      const graph = parseRoute(location.hash)?.graph;
      const activeGraph = () => !disposed && parseRoute(location.hash)?.graph === graph;
      const routeChanged = () => { if (parseRoute(location.hash)?.graph !== graph) close(); };
      window.addEventListener('hashchange', routeChanged);
      body.classList.add('rr-calendar');
      const toolbar = element('div', undefined, 'rr-calendar-toolbar');
      const grid = element('div', undefined, 'rr-calendar-grid');
      grid.setAttribute('role', 'grid');
      grid.setAttribute('aria-label', ctx.t('日记日历', 'Journal calendar'));
      const status = element('p', ctx.t('正在读取日记…', 'Loading journals…'), 'rr-calendar-status');
      status.setAttribute('role', 'status');
      const details = element('div', undefined, 'rr-calendar-details');
      const year = element('input');
      year.type = 'number'; year.min = '1000'; year.max = '9999';
      year.setAttribute('aria-label', ctx.t('年份', 'Year'));
      const month = element('select');
      month.setAttribute('aria-label', ctx.t('月份', 'Month'));
      for (let i = 0; i < 12; i++) {
        const option = element('option', new Intl.DateTimeFormat(ctx.t('zh-CN', 'en'), { month: 'long' }).format(civilDate(2000, i, 1)));
        option.value = String(i); month.append(option);
      }
      const updateMonth = () => {
        const y = Number(year.value), m = Number(month.value);
        if (!Number.isInteger(y) || y < 1000 || y > 9999) { year.value = String(visibleMonth.getFullYear()); return; }
        visibleMonth = civilDate(y, m, 1);
        selected = civilDate(y, m, Math.min(selected.getDate(), civilDate(y, m + 1, 0).getDate()));
        render();
      };
      year.onchange = updateMonth; month.onchange = updateMonth;
      const changeMonth = (delta: number) => {
        const next = shiftMonth(visibleMonth, delta); if (next.getFullYear() < 1000 || next.getFullYear() > 9999) return;
        visibleMonth = next; selected = shiftMonth(selected, delta); render();
      };
      toolbar.append(button(ctx, '上个月', 'Previous month', () => changeMonth(-1)), year, month,
        button(ctx, '下个月', 'Next month', () => changeMonth(1)),
        button(ctx, '今天', 'Today', () => {
          today = new Date(); selected = civilDate(today.getFullYear(), today.getMonth(), today.getDate());
          visibleMonth = civilDate(selected.getFullYear(), selected.getMonth(), 1); render(true);
        }), button(ctx, '刷新记录', 'Refresh records', () => refresh()));
      body.append(toolbar, grid, details, status);
      const openDate = async (date: Date, sidebar: boolean) => {
        if (!activeGraph()) return;
        const title = ctx.roam.todayTitle(date);
        const existing = await ctx.roam.getPage(title);
        if (!activeGraph()) return;
        if (!existing) {
          selected = date; visibleMonth = civilDate(date.getFullYear(), date.getMonth(), 1);
          render(true); return;
        }
        await ctx.roam.open(existing.uid, sidebar);
        if (!settings().calendarKeepOpen && !sidebar) close();
      };
      const renderDetails = () => {
        details.replaceChildren();
        const title = ctx.roam.todayTitle(selected);
        const record = index.get(title);
        const heading = element('strong', title);
        details.append(heading);
        if (!ready) return;
        const count = record ? ctx.t(`${record.blocks} 个块`, `${record.blocks} blocks`) : ctx.t('尚无日记页', 'No journal page yet');
        details.append(element('span', count, 'rr-calendar-record'));
        if (record) {
          details.append(button(ctx, '打开日记', 'Open journal', () => openDate(selected, false)),
            button(ctx, '在侧栏打开', 'Open in sidebar', () => openDate(selected, true)));
        } else {
          const create = button(ctx, '创建并打开日记', 'Create and open journal', async () => {
            if (!activeGraph()) return;
            create.disabled = true;
            try {
              // This is the only calendar write path, attached to an explicit creation action.
              const page = await ctx.roam.ensurePage(title);
              if (!activeGraph()) return;
              index.set(title, { uid: page.uid, blocks: 0 });
              await ctx.roam.open(page.uid);
              if (!settings().calendarKeepOpen) close(); else render();
            } finally { create.disabled = false; }
          });
          details.append(create);
        }
      };
      const render = (focus = false) => {
        if (disposed) return;
        year.value = String(visibleMonth.getFullYear()); month.value = String(visibleMonth.getMonth());
        jump.value = dateKey(selected);
        grid.replaceChildren();
        const headingRow = element('div', undefined, 'rr-calendar-week');
        headingRow.setAttribute('role', 'row');
        for (let i = 0; i < 7; i++) {
          const day = element('div', new Intl.DateTimeFormat(ctx.t('zh-CN', 'en'), { weekday: 'short' })
            .format(civilDate(2023, 0, 1 + (i + settings().weekStartsOn) % 7)));
          day.setAttribute('role', 'columnheader'); headingRow.append(day);
        }
        grid.append(headingRow);
        const cells = monthGrid(visibleMonth.getFullYear(), visibleMonth.getMonth(), settings().weekStartsOn);
        for (let week = 0; week < 6; week++) {
          const row = element('div', undefined, 'rr-calendar-week'); row.setAttribute('role', 'row');
          for (const cell of cells.slice(week * 7, week * 7 + 7)) {
            const title = ctx.roam.todayTitle(cell.date);
            const record = index.get(title);
            const node = button(ctx, String(cell.date.getDate()), String(cell.date.getDate()), async event => {
              selected = cell.date;
              if (!cell.inMonth) visibleMonth = civilDate(selected.getFullYear(), selected.getMonth(), 1);
              render(true);
              if (record) await openDate(cell.date, event.shiftKey);
            });
            node.className = 'rr-calendar-day';
            node.dataset.date = cell.key;
            node.dataset.outside = String(!cell.inMonth);
            node.dataset.today = String(cell.key === dateKey(today));
            node.dataset.selected = String(cell.key === dateKey(selected));
            node.setAttribute('role', 'gridcell');
            node.setAttribute('aria-selected', String(cell.key === dateKey(selected)));
            if (cell.key === dateKey(today)) node.setAttribute('aria-current', 'date');
            node.tabIndex = cell.key === dateKey(selected) ? 0 : -1;
            node.setAttribute('aria-label', `${title} — ${record ? ctx.t(`${record.blocks} 个块`, `${record.blocks} blocks`) : ctx.t('尚无日记页', 'No journal page yet')}`);
            if (record) {
              const marker = element('span', settings().showCounts ? String(record.blocks) : '•', 'rr-calendar-marker');
              marker.setAttribute('aria-hidden', 'true'); node.append(marker);
            }
            node.onkeydown = event => {
              let next: Date | undefined;
              if (event.key === 'ArrowRight') next = shiftDate(cell.date, 1);
              if (event.key === 'ArrowLeft') next = shiftDate(cell.date, -1);
              if (event.key === 'ArrowDown') next = shiftDate(cell.date, 7);
              if (event.key === 'ArrowUp') next = shiftDate(cell.date, -7);
              if (event.key === 'PageDown') next = shiftMonth(cell.date, event.shiftKey ? 12 : 1);
              if (event.key === 'PageUp') next = shiftMonth(cell.date, event.shiftKey ? -12 : -1);
              if (event.key === 'Home') next = shiftDate(cell.date, -((cell.date.getDay() - settings().weekStartsOn + 7) % 7));
              if (event.key === 'End') next = shiftDate(cell.date, 6 - ((cell.date.getDay() - settings().weekStartsOn + 7) % 7));
              if (next) { event.preventDefault(); if (next.getFullYear() < 1000 || next.getFullYear() > 9999) return; selected = next; visibleMonth = civilDate(next.getFullYear(), next.getMonth(), 1); render(true); }
            };
            row.append(node);
          }
          grid.append(row);
        }
        renderDetails();
        if (focus) grid.querySelector<HTMLButtonElement>('[aria-selected="true"]')?.focus();
      };
      async function refresh() {
        if (loading) return;
        loading = true;
        const run = ++generation;
        status.textContent = ctx.t('正在读取日记…', 'Loading journals…');
        try {
          const [pages, blocks] = await Promise.all([ctx.roam.allPages(), ctx.roam.allBlocks()]);
          if (disposed || run !== generation) return;
          index = journalIndex(pages, blocks); ready = true;
          status.textContent = ctx.t('日期按本机时区显示，标题使用 Roam 日期格式。Shift＋点击在侧栏打开。',
            'Dates use your local timezone and Roam’s date format. Shift-click opens in the sidebar.');
          render();
        } catch {
          if (!disposed) status.textContent = ctx.t('读取失败，请点击刷新记录重试。', 'Loading failed. Use Refresh records to retry.');
        } finally { loading = false; }
      }
      // A date input also provides efficient navigation through many years.
      const jumpLabel = element('label', ctx.t('跳转日期', 'Go to date'));
      const jump = element('input'); jump.type = 'date'; jump.min = '1000-01-01'; jump.max = '9999-12-31'; jump.value = dateKey(selected);
      jump.onchange = () => {
        const date = parseDateKey(jump.value);
        if (!date || date.getFullYear() < 1000 || date.getFullYear() > 9999) return;
        selected = date; visibleMonth = civilDate(date.getFullYear(), date.getMonth(), 1); render(true);
      };
      jumpLabel.append(jump); toolbar.append(jumpLabel);
      render(); void refresh();
      return () => { disposed = true; generation++; window.removeEventListener('hashchange', routeChanged); };
    });
  };
  ctx.cleanup(() => closePanel?.());
  return { open, today: async () => {
    const page = await ctx.roam.getPage(ctx.roam.todayTitle());
    if (page) await ctx.roam.open(page.uid); else open();
  } };
}
