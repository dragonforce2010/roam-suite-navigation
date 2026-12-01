import { definePlugin } from '../../core/src/index.ts';
import { createCalendar } from './calendar.ts';
import { button, element } from './dom.ts';
import { DEFAULT_NAVIGATION, normalizeNavigation } from './model.ts';
import type { NavigationSettings } from './model.ts';
import { navigationCss } from './styles.ts';
import { createTabs } from './tabs.ts';
import { createThreading } from './threading.ts';

export default definePlugin({
  id: 'navigation', title: ['导航与界面', 'Navigation and interface'],
  setup(ctx) {
    let settings = normalizeNavigation(ctx.storage.get('preferences', DEFAULT_NAVIGATION));
    let committed = { ...settings }, revision = 0, live = true;
    let persistence: Promise<void> = Promise.resolve();
    const style = element('style'); style.dataset.rrNavigation = 'true'; style.textContent = navigationCss; document.head.append(style);
    const threading = createThreading(ctx);
    const tabs = createTabs(ctx);
    const calendar = createCalendar(ctx, () => settings);
    const attributes = { compact: 'data-rr-nav-compact', readable: 'data-rr-nav-readable', denseSidebar: 'data-rr-nav-sidebar', wideSearch: 'data-rr-nav-search', stickyToolbar: 'data-rr-nav-toolbar' } as const;
    const originals = Object.fromEntries(Object.values(attributes).map(key => [key, document.body.getAttribute(key)]));
    const apply = () => {
      if (!live) return;
      for (const [key, attribute] of Object.entries(attributes)) document.body.setAttribute(attribute, String(settings[key as keyof typeof attributes]));
      threading.update(settings); tabs.enable(settings.tabs);
    };
    const save = async (next: NavigationSettings) => {
      const change = ++revision;
      settings = normalizeNavigation(next); apply();
      const snapshot = { ...settings };
      const write = persistence.then(() => ctx.storage.set('preferences', snapshot)).then(() => { committed = snapshot; });
      persistence = write.catch(() => {});
      try { await write; }
      catch { if (live) { if (change === revision) { settings = { ...committed }; apply(); } ctx.notice('设置未能保存，已恢复已保存值。', 'Settings could not be saved. The saved values were restored.', true); } }
    };
    apply();
    ctx.cleanup(() => {
      live = false;
      style.remove();
      for (const attribute of Object.values(attributes)) {
        const original = originals[attribute];
        if (original === null) document.body.removeAttribute(attribute); else document.body.setAttribute(attribute, original);
      }
    });
    ctx.command('日记日历', 'Journal calendar', calendar.open);
    ctx.command('打开今天的日记', 'Open today’s journal', calendar.today);
    ctx.command('管理标签页', 'Manage tabs', tabs.manage);
    ctx.command('将选中块固定到标签页', 'Pin focused block to tabs', tabs.pinFocused);
    ctx.command('导航与布局设置', 'Navigation and layout settings', () => {
      ctx.openPanel('导航与布局设置', 'Navigation and layout settings', body => {
        const choices: Array<[keyof NavigationSettings, string, string]> = [
          ['tabs', '持久标签页', 'Persistent tabs'], ['threading', '当前块与祖先路径线', 'Active block and ancestor threading'],
          ['compact', '紧凑块间距', 'Compact block spacing'], ['readable', '限制正文宽度', 'Readable content width'],
          ['denseSidebar', '紧凑侧栏', 'Compact sidebar'], ['wideSearch', '加宽搜索栏', 'Wider search field'],
          ['stickyToolbar', '固定顶部工具栏', 'Sticky top toolbar'], ['calendarKeepOpen', '跳转后保留日历', 'Keep calendar open after navigation'],
          ['showCounts', '日历显示块数量', 'Show block counts in calendar'],
        ];
        const controls: Array<() => void> = [];
        for (const [key, zh, en] of choices) {
          const label = element('label', ctx.t(zh, en), 'rr-nav-setting');
          const input = element('input'); input.type = 'checkbox'; input.checked = Boolean(settings[key]);
          input.onchange = () => { void save({ ...settings, [key]: input.checked }).then(() => input.checked = Boolean(settings[key])); };
          controls.push(() => input.checked = Boolean(settings[key])); label.append(input); body.append(label);
        }
        const weekLabel = element('label', ctx.t('每周起始日', 'Week starts on'), 'rr-nav-setting');
        const week = element('select');
        for (const [value, zh, en] of [[1, '周一', 'Monday'], [0, '周日', 'Sunday']] as const) {
          const option = element('option', ctx.t(zh, en)); option.value = String(value); week.append(option);
        }
        week.value = String(settings.weekStartsOn);
        week.onchange = () => { void save({ ...settings, weekStartsOn: Number(week.value) === 0 ? 0 : 1 }); };
        controls.push(() => week.value = String(settings.weekStartsOn)); weekLabel.append(week); body.append(weekLabel);
        const widthLabel = element('label', ctx.t('路径线宽度', 'Thread width'), 'rr-nav-setting');
        const width = element('input'); width.type = 'range'; width.min = '1'; width.max = '5'; width.step = '.5'; width.value = String(settings.threadWidth);
        width.onchange = () => { void save({ ...settings, threadWidth: Number(width.value) }); };
        controls.push(() => width.value = String(settings.threadWidth)); widthLabel.append(width); body.append(widthLabel);
        const colorLabel = element('label', ctx.t('路径线颜色（留空使用主题色）', 'Thread color (blank follows theme)'), 'rr-nav-setting');
        const color = element('input'); color.type = 'text'; color.placeholder = '#4778b5'; color.value = settings.threadColor;
        color.onchange = () => {
          if (color.value && !/^#[\da-f]{6}$/i.test(color.value)) { color.setCustomValidity(ctx.t('请输入六位十六进制颜色。', 'Enter a six-digit hex color.')); color.reportValidity(); return; }
          color.setCustomValidity(''); void save({ ...settings, threadColor: color.value });
        };
        controls.push(() => color.value = settings.threadColor); colorLabel.append(color); body.append(colorLabel);
        body.append(button(ctx, '恢复默认', 'Restore defaults', async () => { await save({ ...DEFAULT_NAVIGATION }); controls.forEach(sync => sync()); }));
      });
    });
  },
});
