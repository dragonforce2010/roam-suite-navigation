# Roam Suite: Navigation

**为 [Roam Research](https://roamresearch.com) 带来日记日历、常驻页面标签页、块路径连线和布局开关，移植自四个受欢迎的 Logseq 插件。**

![Navigation：标签页、路径连线与日记日历](docs/media/hero.webp)

**▶ 在 YouTube 观看 2 分 40 秒演示视频**（本扩展从 0:07 开始）：[https://youtu.be/ux15_PK0hUc?t=7](https://youtu.be/ux15_PK0hUc?t=7)

[![Roam Suite 演示视频](docs/media/video-thumbnail.webp)](https://youtu.be/ux15_PK0hUc?t=7)

[English](README.md)

## 亮点

- **日记日历。** 按月/年跳转，有日记页的日期带圆点和块数，支持键盘导航。浏览不会创建页面；创建需要单独点“创建并打开日记”。
- **常驻标签页。** 打开的每个页面都成为标签。常用的可以固定，拖动排序，Shift+点击在侧边栏打开。标签、固定、顺序和滚动位置在刷新后保留。
- **块路径连线。** 从正在编辑的块到页面标题画出一条线，深层大纲里不迷路。
- **布局开关。** 紧凑块间距、易读内容宽度、更宽的搜索框、紧凑侧边栏、吸顶工具栏，各自独立开关。
- **中英文界面**，跟随浏览器语言（可在 *Settings → Roam Suite: Navigation* 修改）。
- **干净。** 停用时移除全部样式、监听和元素。只有“创建并打开日记”会写入图谱。

## 安装

1. 在 Roam 左侧栏打开 **Roam Depot**。
2. 搜索 **Roam Suite: Navigation**，点击 **Install**。
3. 按 `Cmd/Ctrl + P`，输入 **Roam Suite** 查看命令。

## 使用

### 日记日历

![日记日历](docs/media/calendar.gif)

1. 在命令面板运行 **[Roam Suite] Journal calendar**（中文界面为“日记日历”）。
2. 用 **上一月 / 下一月** 切换，或输入年份、选择月份；**跳转日期** 可以直达任意一天。
3. 日期下的圆点表示已有日记页，数字是块数。
4. 点击日期打开（Shift+点击：侧边栏）。页面不存在时显示 **创建并打开日记**，不会静默创建。

**[Roam Suite] Open today's journal**（打开今天的日记）：今天的日记存在就打开，否则打开日历。

### 标签页

![常驻标签页](docs/media/tabs.gif)

- 打开页面会在正文上方新增标签；点击标签切换。
- **双击** 标签（或点 ◇）固定；固定的标签显示 ◆，取消固定后才能关闭。
- **↗** 或 **Shift+点击** 在右侧边栏打开。
- 拖动标签排序，或在标签上按 `Alt + ←/→`；方向键在标签间移动。
- **[Roam Suite] Manage tabs**（管理标签页）可搜索页面、恢复上次活动标签、查看已保存标签。**[Roam Suite] Pin focused block to tabs** 把正在编辑的块固定为标签。

标签页按图谱保存在扩展自己的设置里，不写入你的页面。

### 块路径连线

![块路径连线](docs/media/threading.gif)

点进任意块，就会有一条线从它的圆点经过所有祖先块。折叠、缩进、滚动都会跟随，侧边栏也适用，颜色跟随主题（或你设置的颜色）。

### 布局设置

![布局设置](docs/media/layout.gif)

运行 **[Roam Suite] Navigation and layout settings**（导航与布局设置），开关以下各项：

| 设置 | 作用 |
| --- | --- |
| 常驻标签页 | 上面介绍的标签栏 |
| 当前块与祖先连线 | 路径连线 |
| 紧凑块间距 | 长大纲的行距更紧凑 |
| 易读内容宽度 | 限制正文宽度，行长更舒适 |
| 紧凑侧边栏 | 左侧栏条目更小 |
| 更宽的搜索框 | 加宽 *Find or Create Page* |
| 吸顶工具栏 | 滚动时保持顶栏可见 |
| 日历保持打开 / 显示块数 / 每周起始日 | 日历行为 |
| 连线宽度 / 颜色 | 连线外观（颜色留空则跟随主题） |

**恢复默认** 一键重置。

## 写入了什么

只有 **创建并打开日记** 会创建页面。标签和设置保存在扩展自己的设置里（按图谱）。卸载后图谱保持原样。

## 致谢

代码为原创，行为参考以下 Logseq 插件：

- [Journals Calendar](https://github.com/xyhp915/logseq-journals-calendar)，作者 Charlie
- [Bullet Threading](https://github.com/pengx17/logseq-plugin-bullet-threading) 与 [Tabs](https://github.com/pengx17/logseq-plugin-tabs)，作者 Peng Xiao
- [Awesome UI](https://github.com/yoyurec/logseq-awesome-ui)，作者 Yuriy Piskun

**Roam Suite** 系列：[Navigation](https://github.com/dragonforce2010/roam-suite-navigation) · [Knowledge](https://github.com/dragonforce2010/roam-suite-knowledge) · [Tasks](https://github.com/dragonforce2010/roam-suite-tasks) · [Metrics](https://github.com/dragonforce2010/roam-suite-metrics) · [Graph Health](https://github.com/dragonforce2010/roam-suite-graph-health) · [Audio](https://github.com/dragonforce2010/roam-suite-audio)

## 从源码构建

Roam Depot 会运行仓库根目录的 `build.sh`，从 `source/` 构建 `extension.js`（未压缩）。本地复现：

```bash
./build.sh
shasum -a 256 extension.js   # 与 build.json 中的 sha256 一致
```
