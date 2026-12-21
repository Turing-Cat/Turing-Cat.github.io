# Apple Editorial：从「换一套 token」到编辑式版面

第一轮改造把颜色、字体、圆角、毛玻璃、按压反馈换成了 Apple 平台语言，但首页仍然是
Chirpy 的等权卡片流：左栏、右栏、顶栏同时在场，十篇文章一样重要，也没有任何一篇文章
拥有自己的视觉。这一轮参考 apple.com 的**版面策略**（不是 Apple 的 logo、产品图或文案），
把首页、文章页、搜索与内页重新组织成一套个人出版物。

参考值来自 2026-12 对 apple.com / apple.com.cn 的实测：全局导航高 44px；首页主标题
`56px / 600`、副标题 `28px / 400`、CTA 为 `17px` 字号的 44px 胶囊按钮；首页由
全幅的 hero 与 promo 色块交替构成。我们没有产品摄影可放，于是把「产品图」换成
**自动生成的排版封面（key art）**：期号、分类点、标题、低透明度大号期号与分类色晕。

## 1. 诊断（reframe）

「博客缺少高级质感」可以先分清是哪一个问题：

| 可能是 | 名称 | 分辨信号 |
|---|---|---|
| 画面没有主角，所有内容一样重 | **Visual hierarchy**（视觉层级） | 眯眼看首页，找不到唯一焦点；标题、卡片、元信息字号接近 |
| 换了 Apple 配色与圆角，仍像通用主题 | **Art direction**（艺术指导） | 去掉 logo 后看不出是谁的站点；文章没有自己的 key art |
| 导航和侧栏争夺注意力 | **Chrome**（界面外壳） | 左栏 + 右栏 + 顶栏占据首屏；内容可用宽度被压缩 |

这一轮主要处理 **visual hierarchy** 与 **art direction**，并用 **chrome-light** 导航
把外壳收掉。Apple.com 的高级感来自这三件事的组合，不是单靠 `#F5F5F7`、20px 圆角和
`backdrop-filter`。

## 2. 术语对照

| 词 | 含义 | 本次落点 |
|---|---|---|
| [Visual hierarchy](https://www.nngroup.com/articles/visual-hierarchy-ux-definition/) | 通过大小、对比、留白与分组规定眼睛的阅读顺序 | hero → 5 张 bento → river → publisher 四级阅读动线 |
| [Art direction](https://www.smashingmagazine.com/2019/11/smashing-podcast-episode-1/) | 对字体、色彩、图像、版式做的整套取舍 | 系统字体、单一蓝强调色、分类只做小圆点和低透明度色晕 |
| [Chrome](https://www.nngroup.com/articles/browser-and-gui-chrome/) | 围绕内容、用来操作内容的界面外壳 | 桌面撤掉侧栏和右栏；48px 顶栏 + 移动抽屉 + 文章页本地导航条 |
| [Key art](https://en.wikipedia.org/wiki/Key_art) | 一眼识别一个故事的主视觉 | 每篇文章自动获得「期号 + 分类点 + 标题」的排版封面 |
| [Hero](https://www.nngroup.com/articles/designing-effective-carousels/) | 首屏占据主导位置的主推内容 | 第一页首屏只推最新/置顶文章；第二页起不再重复 hero |
| [Full-bleed](https://design-system.nice.org.uk/components/full-bleed/) | 内容突破容器、延伸到视口边缘 | hero、bento、publisher、footer 都是全幅色块 |
| [Bento grid](https://blog-en.tilda.cc/tpost/1f528zgcg1-bento-grid-style-in-web-design) | 单元格大小不等的非对称模块网格，用面积表达重要度 | 7×2 主格 + 2 个 5 列侧格 + 2 个 6 列底格 |
| [Type scale](https://design-system.service.gov.uk/styles/type-scale/) | 一套固定的字号/字重/行高阶梯 | 72 / 44 / 48–24 / 17 / 13px 的字号层级 |
| [Whitespace](https://www.nngroup.com/videos/whitespace/) | 用有意的空白分组、断开和放慢节奏 | section 间距 72–128px，卡片内边距 22–36px，river 行高 1.5 倍 |
| [Scrollytelling](https://github.com/russellgoldenberg/scrollama) | 让滚动位置驱动揭示、进度或叙事 | 卡片/文章的滚动揭示、hero 大号期号的轻微视差 |
| [Liquid Glass](https://www.apple.com/newsroom/2025/06/apple-introduces-a-delightful-and-elegant-new-software-design/) | Apple 2025 年的半透明、折射材质体系；只用于功能层 | 顶栏、TOC 本地导航、移动抽屉、返回顶部与 toast |
| [Optical sizing](https://developer.mozilla.org/en-US/docs/Web/CSS/font-optical-sizing) | 字体随字号改变字形与字距，通过 `font-optical-sizing: auto` 暴露 | 标题启用光学尺寸；hero 字号随视口在两行内收放 |

## 3. 版面结构

### 3.1 外壳：低 chrome

- **一个全局导航**（`_includes/topbar.html`）：品牌、5 个页面链接、搜索、主题切换；高度 48px。
  悬浮在深色首屏上时切成纯黑底白字（`.is-ink`），滚过首屏后自动回到亮/暗材质。
- **桌面侧栏撤掉**；`#sidebar` 只在 `<992px` 作为浮层抽屉出现。抽屉新增关闭按钮、焦点陷阱，
  保留 1:1 拖拽关闭与橡皮筋回弹。主题切换从抽屉移到顶栏，避免重复的 `#mode-toggle`。
- **右侧面板撤掉**；更新列表与热门标签不再与文章抢宽度。隐藏的 `#toc` 仍保留给主题的
  tocbot 使用。
- **页脚**（`_includes/footer.html`）改成品牌声明 + 浏览/联系两列 + 法务行。

### 3.2 首页

`_layouts/home.html` 在保持原有 pinned/normal 排序与分页逻辑的前提下重排内容：

1. **Hero（仅第 1 页）**：黑色全幅，`data-aa-tone` 决定分类色晕；大标题 72px（桌面）
   / 34px（手机），摘要停住于第一个代码块/表格之前，两个胶囊按钮「阅读文章」「浏览全部文章」。
   右下角的大号期号是背景图形，随滚动做 10% 的缓慢视差。
2. **Bento（第 2–6 篇）**：5 张卡片，按 7/5/6 网格组织。3 种表面：
   `paper`（白/深灰）、`ink`（黑）、`tint`（分类色淡染）；每张带期号水印与分类色点。
3. **River（第 7–10 篇）**：日期、分类、标题、摘要与圆形箭头组成的编辑式列表，细线分隔。
4. **Publisher**：用 `tagline` 与 `description` 做全幅收尾，再进入页脚。

第 2 页起没有 hero/bento，使用同一个 river 组件承接 10 篇文章，并把 `全部文章` 作为
页面的唯一 `<h1>`。

### 3.3 封面系统（key art）

不新增图片资源，避免摄影版权与体积问题：

- **期号**：`_includes/aa-issue.html` 按 `site.posts` 的时间顺序自动推得（最新一篇 = 最大号），
  不写进 front matter；新文章不需要手动编号。
- **分类色**：`_includes/aa-tone.html` 将分类映射到 Apple 系统色相（agent/AI 蓝、认知琥珀、
  工具绿、网络青、人生/生活/随笔 玫红、技术/踩坑 紫）。色相只用于 6px 圆点和低透明度色晕，
  正文、链接、按钮仍只用一套蓝。
- **三种表面**：`paper`、`ink`、`tint`，亮/暗各一套变量；大号期号水印使用 5–12% 透明度。
- **摘要**：`_includes/aa-summary.html` 在第一个 `<pre>`、代码块容器或表格前截断，并优先使用
  front matter 的 `description`，避免列表里出现源码。

### 3.4 文章页

- **Story header**：全幅黑底，期号水印 + 分类色晕；分类与第一个不同的标签组成眉题；
  标题最大 72px；下方是作者、日期、更新时间（如有）、阅读时长、浏览量（如启用）。
- **正文列**：46rem 宽、17–18px 字号、1.82 行高；代码块、表格、提示框、图片保持第一轮
  Apple Style 的样式。
- **TOC**：`#toc-solo-trigger` 在正文前显示为「文章目录」胶囊；滚过它后，`#toc-bar`
  以固定本地导航条的形式滑到顶栏下方。点击任一触发按钮会打开居中目录对话框。
  因为 Chirpy 只在 `<1200px` 绑定弹层 TOC，`apple-ui.js` 在全部宽度接管了 TOC 触发、
  弹层开关、滚动锁定与焦点返回；桌面端从主题生成的隐藏 `#toc` 克隆内容。
- **相关阅读 / 上一篇下一篇**：使用 `--aa-subtle-surface`（亮 #F5F5F7 / 暗 #1C1C1E）与发丝线，
  不再使用浮在白色正文上的白卡片。

### 3.5 搜索

- `_includes/search-results.html` 与 `_includes/search-loader.html` 改为编辑式结果行：
  分类/标签元信息 + 标题 + 两行摘要，细线分隔；空查询时显示热门标签。
- 新增 `assets/js/data/search.json` 覆盖主题的同名文件，摘要改由 `aa-summary.html` 生成，
  搜索片段不再包含整段源码。
- 搜索框从顶栏图标展开，`Escape` 与「取消」都关闭搜索，恢复导航与页面行。

### 3.6 内页

- `_layouts/page.html` 为分类、标签、归档、关于提供「小 brand 眉题 + 大标题 + 一句说明」的页头。
- 归档：年份提升到 52px，行距与日期列保持对齐。
- 分类/标签详情：去掉旧文件夹/标签图标，改为蓝色圆点；大标题 + 数量。
- 分页：沿用圆形页码，居中放在 river 之下。
- 404 / 归档 / 分类卡仍由主题内容生成，CSS 统一到同一套表面与发丝线。

## 4. 颜色与对比度

亮/暗 token 与第一轮一致，新增的语义变量只表达表面用途：

| 用途 | 亮色 | 暗色 |
|---|---|---|
| 页面画布 | `#F5F5F7` | `#000000` |
| 阅读页 / river 表面 | `#FFFFFF` | `#08080A` |
| 细分隔面（相关阅读、上一篇） | `#F5F5F7` | `#1C1C1E` |
| 强调填充（按钮、分页当前页） | `#0071E3` | `#0A72DE` |
| 强调填充 hover | `#006AD6` | `#0A6AD2` |
| 链接文字 | `#0066CC` | `#2997FF` |
| 次要文字 | `#6E6E73` | `#A1A1A6` |

实测对比度（sRGB）：

| 组合 | 对比度 |
|---|---|
| 亮 正文 / 画布 | 15.46 |
| 亮 次要文字 / 画布 | 4.66 |
| 亮 链接 / 画布 | 5.11 |
| 亮 按钮白字 / 填充 | 4.70（hover 5.21） |
| 暗 正文 / 黑 | 19.29 |
| 暗 次要文字 / 黑 | 8.16 |
| 暗 链接 / 黑 | 6.96 |
| 暗 按钮白字 / 填充 | 4.69（hover 5.24） |
| 亮/暗 标签文字 / 半透明填充 | 约 5.2 / 6.6 |

暗色模式下的按钮填充刻意从 `#0A84FF` 调到 `#0A72DE`，因为白字在 `#0A84FF` 上只有
3.65:1；链接文字仍保留 Apple 暗色系统蓝 `#2997FF`。`#0A84FF` 的橙色、绿色等分类色
只作为装饰色点，不承载正文。

## 5. 动效与材质

- 首屏标题 / 摘要 / CTA 的进入动画 0.95s，阶梯 0.08–0.36s；不阻塞输入。
- 卡片与 river 行用 `IntersectionObserver` 揭示：`opacity 0→1`、`translateY(22px)→0`，
  `--aa-delay` 为 60–80ms 的阶梯。`aa-js` 在 `<head>` 里提前打上，`apple-ui.js` 未启动时
  2.5 秒后自动撤掉，内容不会永久隐藏。
- 大号期号随滚动做 10% 的装饰性视差；`prefers-reduced-motion: reduce` 下关闭。
- TOC 本地导航条用 `top` 过渡滑入；弹层沿用 materialize 动画。
- 顶栏、抽屉、返回顶部、TOC 导航条继续使用 `backdrop-filter: saturate(180%) blur(20–24px)`；
  `prefers-reduced-transparency: reduce` 时改为不透明实色。Liquid Glass 只放在这些功能层，
  内容表面保持不透明。

## 6. 无障碍

- 单一 `<h1>`：首页只有 hero（或第 2 页的「全部文章」）；文章、内页各自只有一个标题。
- 到主内容的跳转链接；顶栏图标按钮、抽屉关闭按钮均有 `aria-label`。
- 搜索按钮与 TOC 触发通过 `<dialog>` 提供模态语义；TOC 关闭后焦点回到触发按钮。
- 移动抽屉关闭时 `inert`，打开时把焦点移到关闭按钮、限制 Tab 在抽屉内，`Escape` 关闭后把焦点还给菜单按钮。
- 键盘焦点环统一为 2px 强调色外环；卡片链接使用内缩焦点环。
- 触控目标：顶栏图标、抽屉按钮、分页、导航项在移动端 ≥44px。
- 暗色按钮填充对比度已按 AA 调整；减弱动态、减弱透明度、高对比度与打印样式均有覆盖。

## 7. 验证

- `PATH=... bash tools/test.sh`：
  - Jekyll production build 成功；
  - `HTML-Proofer finished successfully`，检查 233 个内部链接、62 个文件。
- Playwright（Chromium）93 项断言全部通过：
  - 桌面 1440×1000、移动 390×844，亮/暗/跟随系统；
  - 首页 hero、bento、river、publisher；文章页 header、正文、TOC、相关阅读、Mermaid；
  - 搜索：打开/输入/结果/空态/取消/Escape；搜索 JSON 摘要不含源码；
  - 移动抽屉：打开、关闭、Escape、拖拽关闭、焦点陷阱、`inert`；
  - 320 / 360 / 430 / 768 / 834 / 1024 / 1280 / 1440 宽度均无横向溢出；
  - `prefers-reduced-motion` 下 hero 动画关闭，揭示元素立即可见；
  - 全站未请求 Google Fonts，computed font 不含 Lato/Poppins/Lora/Oswald/Source Sans；
  - 对首页、文章页、暗色首页/文章页运行了基于真实计算样式的对比度扫描，均无正文失败项。
- 主题的 `#toc-popup` 在桌面宽度原本不绑定触发事件，已由 `apple-ui.js` 统一接管，桌面与移动都验证通过。

## 8. 复制/覆盖的文件

以下文件基于 gem `jekyll-theme-chirpy 7.4.1` 复制或覆盖，升级主题时需对比上游：

| 文件 | 改动 |
|---|---|
| `_layouts/default.html` | body 增加 layout class；撤掉桌面侧栏与 panel；加隐藏 TOC 源；footer 挂载点 |
| `_layouts/home.html` | hero → bento → river → publisher；保留 pinned/normal 排序与分页 |
| `_layouts/post.html` | 黑色 story header、编辑式正文列、TOC 本地导航、主题尾部组件 |
| `_layouts/page.html` | 内页大标题 + lede + 内容容器 |
| `_includes/topbar.html` | 全局导航、搜索模式、深浅色切换、`is-ink` 初始状态 |
| `_includes/sidebar.html` | 移除重复的 `#mode-toggle`；加入关闭按钮；过滤占位 Twitter 链接 |
| `_includes/footer.html` | 品牌声明 + 页面/联系两列 + 法务行 |
| `_includes/search-results.html` / `_includes/search-loader.html` | 编辑式搜索结果模板 |
| `assets/js/data/search.json` | 覆盖主题搜索索引，摘要复用 `aa-summary` |

本地新增、主题没有对应文件的组件：

| 文件 | 用途 |
|---|---|
| `_includes/apple-hero.html` / `apple-tile.html` / `apple-river-item.html` | 首页 hero、bento tile、river row |
| `_includes/aa-issue.html` / `aa-tone.html` / `aa-summary.html` | 期号、分类色、无代码摘要 |

不复制 gem 的其余文件。`assets/css/jekyll-theme-chirpy.scss` 是主题变量的值覆盖 + 追加
override 层；`assets/js/apple-ui.js`、`assets/js/apple-mermaid.js` 是本地脚本。

## 9. 截图

首页（亮色，1440×1000）：

![Apple Editorial 首页](ui-apple-editorial-home.png)

Bento 网格（亮色，1440×1345）：

![Apple Editorial Bento](ui-apple-editorial-bento.png)

文章页（亮色，1440×1000）：

![Apple Editorial 文章页](ui-apple-editorial-post.png)

文章阅读态（含 TOC 本地导航条）：

![Apple Editorial 文章阅读](ui-apple-editorial-post-reading.png)

暗色首页：

![Apple Editorial 暗色首页](ui-apple-editorial-dark.png)

移动端：

![Apple Editorial 移动端](ui-apple-editorial-mobile.png)
