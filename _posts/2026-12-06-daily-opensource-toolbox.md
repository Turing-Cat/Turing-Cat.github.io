---
title: 个人开发工具栈
date: 2026-12-06 18:00:00 +0800
categories: [工具]
tags: [开源, 工具, 终端, agent, 开发环境]
---

选开发工具时，很容易只看功能列表，结果机器里装满常驻后台的 Electron 和 JVM 应用，或者在远程跑长任务时因为一次断网丢掉全部进度。真正顺手的工具栈，不在于工具数量多，而在于**每一层只保留职责清晰、开销可控的工具，并清楚各自的边界与代价**。

这篇文章从我电脑上安装的软件里选了 18 款，按用途分成六类，重点回答三个问题：

1. 每个工作环节分别用什么工具，解决什么具体问题？
2. 同一类工具同时保留多个时，如何分工、各自有什么代价？
3. 这套工具栈里哪些真正开源、哪些闭源，边界在哪里？

{% assign toolbox_alt = 'AI 与编程有 OpenCode、Codex CLI 和 ChatGPT Desktop，代码开发与终端有 Ghostty、Rex 和 Rebased，远程运维与数据有 Motty、Netcatty 和 dbx，文件与 PDF 有 Skwir、Darkline 和 PdfCraft，阅读与创作有 Readest、Obsidian 和 Excalidraw，音乐与视频有 MyGo Music、Aeri 和 mpv。' %}
<div class="d-none d-md-block" markdown="1">
![{{ toolbox_alt }}](/assets/img/posts/daily-opensource-toolbox/overview.webp){: width="2208" height="1500" }
</div>

<div class="d-md-none" markdown="1">
![{{ toolbox_alt }}](/assets/img/posts/daily-opensource-toolbox/overview-mobile.webp){: width="2000" height="2420" }
</div>

## 选型原则

整套工具栈围绕四个原则搭建：

1. **常驻工具优先原生实现。** 终端、SSH、数据库客户端、播放器几乎全天开着，优先选 Zig、Rust、Go 等原生渲染方案，减少 Electron 和 JVM 的常驻开销。
2. **长任务与本地连接解耦。** 跑 AI 编码任务或远程运维时，会话生命周期应当托管在服务端，不因合盖或断网中断。
3. **同类工具并存必须有明确分工。** 比如看一眼 PDF 的内容用文件管理器就够了，拆页、合并文档时再打开 PDF 编辑器。
4. **分清开源边界。** 开源与否不是一票否决项，但它决定了踩到边角问题时是能直接读源码定位，还是只能查文档和实测。

---

## 一、AI 与编程

这三个工具的分工取决于任务从哪里开始。要在同一个项目里比较不同模型的方案，可以用 OpenCode。已经在仓库目录里，想改代码、跑测试，可以直接启动 Codex CLI。手头只有一张报错截图或一份需求文档时，先在 ChatGPT Desktop 里讨论更方便。

| 工具 | 定位 | 实现与分发 | 开源范围 | 优势 | 代价 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **OpenCode** | 开源多模型编码 Agent | CLI（`@opencode/cli`）+ Rust 原生桌面端 | MIT，客户端开源 | Rust 原生桌面端流畅低内存，不绑定单一供应商 | 依赖外部模型或网关接入，需自行选型 |
| **Codex CLI** | 轻量原生 CLI | Rust 核心 + npm 分发壳 | Apache-2.0（仅 CLI 与 TS SDK） | 启动快、长任务内存稳 | 模型权重与推理服务闭源 |
| **ChatGPT Desktop** | 桌面对话助手 | Linux 桌面应用 | 客户端闭源 | 可以结合截图和文档讨论问题 | 需要单独打开桌面应用 |

### OpenCode

[anomalyco/opencode](https://github.com/anomalyco/opencode)

开源、不绑定单一供应商的编码 Agent，提供终端 CLI 和 Rust 原生 GPU 渲染的桌面端 **OpenCode Desktop**（没有 Electron 那层常驻开销，交互流畅且内存占用低很多）。内置多模式与子 agent，同时支持 MCP、技能（skills）和插件扩展，配合本地网关可以统一接入多家云模型、订阅和本地模型。

**适合：** 希望常驻一个流畅低内存的桌面端、按任务随时切换不同模型供应商的日常开发场景。

**代价：** 本身不绑定特定旗舰模型，实际体验很大程度上取决于背后接入的模型质量与网关配置。

### Codex CLI

[openai/codex](https://github.com/openai/codex)

仓库采用分层设计：`codex-rs/` 是真正的 Rust workspace 和核心 crate，`codex-cli/` 仅作为 npm 包装层，按平台分发对应的原生二进制文件。

**适合：** 偏好轻量原生 CLI、需要稳定长任务内存表现的编码场景。

**边界：** Apache-2.0 覆盖的是客户端和 TypeScript SDK，不包含背后的模型权重和推理服务。

### ChatGPT Desktop

[ChatGPT Desktop](https://chatgpt.com/download)

比如排查一个只在窄屏出现的布局问题，可以把桌面和手机两张截图放在同一段对话里，标出哪些元素错位、希望它们怎么排列。等复现条件和预期效果都清楚了，再回到仓库改样式、跑测试。

**边界：** 这台机器安装的 `chatgpt-desktop` 是闭源桌面客户端，不在 Codex CLI 的开源许可范围内。

---

## 二、代码开发与终端：原生渲染、会话持久与 Git 体验

本地开发层的三个核心诉求分别是：低延迟且字形正确的终端、不断线的会话托管，以及处理复杂合并冲突时足够清晰的 Git 界面。

终端方面同时使用 **Ghostty** 和 **Rex**。两者共享同一套底层渲染库 `libghostty`，但定位完全不同：

| 工具 | 架构模式 | 协议 | 核心场景 | 边界 |
| :--- | :--- | :--- | :--- | :--- |
| **Ghostty** | 本地原生终端 | MIT 开源 | 日常本地开发、快速启动 | 不负责跨断线会话托管 |
| **Rex** | 服务端托管 + 客户端附着 | 闭源（免费、可自建服务端） | 长耗时 AI 编码任务、跨设备续接 | 基于 MIT 的 `libghostty`，但产品本身闭源 |

### Ghostty

[ghostty-org/ghostty](https://github.com/ghostty-org/ghostty)

Zig 编写的跨平台原生终端，GPU 直接渲染。它的核心终端能力被抽成了可独立复用的 `libghostty` 库，这也是 Rex 能直接站在它之上的原因。

本地配置约 50 行，核心是解决 Nerd 图标、状态符号与中文字体的混排问题。Ghostty 中多行 `font-family` 按顺序构成回退链（追加而非覆盖），第一行承接图标和状态符号（`◐`、`✓`、`×`），第二行承接 CJK 字符：

```ini
font-family = "OpenMono Nerd"
font-family = "Noto Sans Mono CJK SC"
font-style = Regular
font-size = 13

window-padding-x = 14
window-padding-y = 14
confirm-close-surface = false
resize-overlay = never
```

### Rex

[superlogical.com](https://superlogical.com)

Superlogical（Ghostty 作者 Mitchell Hashimoto 参与创立的公司）出品，将终端与多路复用器合并为一个应用。

与普通本地终端不同，Rex 由常驻服务端持有会话，客户端连上去只是附着（attach）。笔记本合盖、断网或换机器重连，会话都在原地继续运行。对于跑着 Codex 等长任务的场景，这避免了普通 SSH 断线直接杀死任务的问题。

### Rebased

GPL-2.0 · [DetachHead/rebased](https://github.com/DetachHead/rebased)

JetBrains 曾推出独立 Git 客户端但很快停止维护，Rebased 是社区的开源重制版——把 JetBrains IDE 的其他内置插件全部摘掉，只保留 Git 集成并微调 UI。

**适合：** 习惯 IntelliJ 平台 diff 视图、交互式 rebase 和三路合并的开发者。面对大范围合并冲突时，它能清楚标示每个 hunk 的来源，减少误操作风险。

---

## 三、远程运维与数据：性能与 AI 辅助的取舍

远程连接与数据库客户端常年挂在后台，最容易被 Electron 和 JVM 拖高内存占用。这一层的做法是：用原生工具承担日常常驻连接，仅在需要 AI 辅助分析时打开功能密集型客户端。

两个 SSH 客户端 **Motty** 与 **Netcatty** 功能重叠，但技术路线完全相反：

| 工具 | 技术栈 | 协议 | 核心强项 | 代价 | 使用分工 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Motty** | Go + 自研原生框架 Viva | 开源 | 原生 GPU 渲染、空闲零绘制、协议与安全完备 | 无内置 AI 交互 | 批量运维、跳板链路、长时间挂会话 |
| **Netcatty** | Electron + React + xterm.js | GPL-3.0 | 内置 AI Agent、插件生态、SFTP 工作流 | 启动延迟与空闲内存较高 | 需要 AI 辅助看日志、排障时临时打开 |

### Motty

[motty.page](https://motty.page)

作者 t8y2 为避开 Electron 的启动慢和空闲渲染开销，先用 Go 写了原生桌面框架 Viva，直接调用 Metal / Direct3D / Vulkan，再在其上构建 Motty（无 Electron、无内嵌浏览器）。核心能力收拢在一个窗口内：

- **会话与文件传输：** 真 PTY、真彩色、5000 行回滚、内联图片、分屏；SFTP 支持可续传队列、原子替换和内置编辑器，并提供 SCP 兜底及 ZMODEM / XMODEM / YMODEM。
- **转发与远程桌面：** 本地 / 远程 / SOCKS5 / HTTP CONNECT 四种端口转发统一管理；支持经 SSH 隧道中转的 VNC / RDP（服务端仅监听回环地址也能连）。
- **Agent 与安全：** 支持通过 MCP 向外部 agent 暴露能力；发送凭据前先用本地 `known_hosts` 校验主机密钥，凭据库以 AES-256-GCM 加密，主密钥存放在系统密钥环。

### Netcatty

[binaricat/Netcatty](https://github.com/binaricat/Netcatty)

基于 Electron + React + xterm.js，把内置 AI agent、插件系统、分屏终端和 SFTP 整合在一起。功能密度高，适合需要结合 AI 快速排查远程日志的场景；日常常驻则交给 Motty。

### dbx

Apache-2.0 · [t8y2/dbx](https://github.com/t8y2/dbx)

与 Motty 同作者（t8y2）开发的轻量级多数据库客户端，一个窗口同时支持 **MySQL、PostgreSQL、SQLite、Redis、MongoDB、DuckDB、ClickHouse 和 SQL Server**。

**适合：** 多项目、多数据库并行的日常开发，避免在多个客户端间来回切换，也避开了 DBeaver 附带整套 JVM 的重量级开销。

---

## 四、文件与 PDF

### Skwir

Apache-2.0 · [skwir.org](https://skwir.org)

Rust 编写的文件管理器，定位为 *an augmented file manager, for humans and agents*。

- **面向人：** 内置文档（如 PDF）、图片、视频、音频和压缩包预览，选中即确认内容，不必为了核对文件频繁启动外部应用。
- **面向 Agent：** 编码助手翻目录时通常只能看到路径和文件大小，Skwir 的预览与索引结构对机器同样可读。

### Darkline

MIT 或 Apache-2.0 · [anomalyco/darkline](https://github.com/anomalyco/darkline)

从下载目录里找一篇论文，用 Skwir 预览一下首页就能确认。真正坐下来读时，我更喜欢用 Darkline。它是用 Rust 写的原生 PDF 阅读器，单独开个窗口放在编辑器旁边，方便一边看论文里的图表，一边对照代码。

### PdfCraft

MIT 或 Apache-2.0 · [storytold/pdfcraft](https://github.com/storytold/pdfcraft)

这台电脑默认用 PdfCraft 打开 PDF。比如一份报告有几十页，只需要把正文中的两页和附录中的一页发给同事，就可以选中这三页，按需要调整顺序，再导出成一份新的 PDF。

---

## 五、阅读与创作

### Readest

AGPL-3.0-or-later · [readest/readest](https://github.com/readest/readest)

技术书往往要分好几天读完。Readest 可以把 EPUB、MOBI 和 PDF 收进同一个书库，保留阅读进度和批注。

### Obsidian

[obsidian.md](https://obsidian.md/)

读书时的批注留在原文旁边，动手验证过的结论则值得单独记下来。比如比较 zram 和 zswap，可以把内核版本、测试配置和每次采样的结果放进同一篇笔记。写博客时，顺着笔记里的链接就能找到当时的参考资料。

Obsidian 的客户端闭源，笔记是本地的 Markdown 文件，用其他编辑器也能打开。

### Excalidraw

MIT · [mistweaverco/excalidraw-desktop](https://github.com/mistweaverco/excalidraw-desktop)

拿 zram 和 zswap 的对比来说，可以在 Excalidraw 里并排画出两条路径。一条停在 zram，另一条从 zswap 继续指向磁盘。在通往磁盘的箭头旁写上「缓存满时可写回旧页面」，就能看出内存吃紧时，旧页面还有没有地方可去。

这台电脑装的是第三方桌面版 Excalidraw Desktop，离线也能画图。

---

## 六、音乐与视频

### MyGo Music

AGPL-3.0 · [egoist/mygo-music](https://github.com/egoist/mygo-music)

Go 编写的原生音乐播放器，运行在作者自研的 MyGo 框架上，不使用 WebView。

- **本地播放开箱即用：** 支持 MP3、FLAC、Ogg Vorbis、WAV，以及 `.m4a` / `.aac` 中的 ALAC 和 AAC，完整支持标签、封面、`.lrc` 歌词、歌单、收藏、搜索、专辑与艺人视图。
- **在线音源靠插件解耦：** 网易云音乐、Spotify、B 站、播客、Apple Music 等均由 JS/TS 插件提供（应用内市场安装，社区已有 40+ 插件仓库），插件不强绑定 MyGo 框架。

### Aeri

GPL-3.0 · [grapedjuice/aeri](https://github.com/grapedjuice/aeri)

本地专辑用 MyGo Music，听 YouTube Music 上收藏的歌单用 Aeri。它是用 Rust 写的第三方桌面客户端，可以直接搜索歌曲、浏览个人曲库、查看同步歌词，听歌时不用一直开着浏览器标签页。

### mpv

[mpv.io](https://mpv.io/)

这台电脑默认用 mpv 打开 MP4。检查一段操作录屏时，先拖到问题出现的位置，暂停后逐帧查看，就能分清是点击之前界面已经错位，还是点击之后才发生了变化。

---

## 速查清单与开源边界

按客户端本身统计，18 款工具中有 **15 款开源、3 款闭源**。闭源的是 ChatGPT Desktop、Rex 和 Obsidian。Codex CLI 计入开源客户端，背后的模型服务另算。

| 类别 | 工具 | 开源状态 | 地址 |
| :--- | :--- | :--- | :--- |
| AI 与编程 | OpenCode | MIT 开源 | [anomalyco/opencode](https://github.com/anomalyco/opencode) |
| AI 与编程 | Codex CLI | Apache-2.0（CLI / SDK 开源，模型闭源） | [openai/codex](https://github.com/openai/codex) |
| AI 与编程 | ChatGPT Desktop | 闭源 | [ChatGPT Desktop](https://chatgpt.com/download) |
| 代码开发与终端 | Ghostty | MIT 开源 | [ghostty-org/ghostty](https://github.com/ghostty-org/ghostty) |
| 代码开发与终端 | Rex | 闭源（免费、可自建服务端） | [superlogical.com](https://superlogical.com) |
| 代码开发与终端 | Rebased | GPL-2.0 开源 | [DetachHead/rebased](https://github.com/DetachHead/rebased) |
| 远程运维与数据 | Motty | 开源 | [motty.page](https://motty.page) |
| 远程运维与数据 | Netcatty | GPL-3.0 开源 | [binaricat/Netcatty](https://github.com/binaricat/Netcatty) |
| 远程运维与数据 | dbx | Apache-2.0 开源 | [t8y2/dbx](https://github.com/t8y2/dbx) |
| 文件与 PDF | Skwir | Apache-2.0 开源 | [skwir.org](https://skwir.org) |
| 文件与 PDF | Darkline | MIT 或 Apache-2.0 开源 | [anomalyco/darkline](https://github.com/anomalyco/darkline) |
| 文件与 PDF | PdfCraft | MIT 或 Apache-2.0 开源 | [storytold/pdfcraft](https://github.com/storytold/pdfcraft) |
| 阅读与创作 | Readest | AGPL-3.0-or-later 开源 | [readest/readest](https://github.com/readest/readest) |
| 阅读与创作 | Obsidian | 闭源 | [obsidian.md](https://obsidian.md/) |
| 阅读与创作 | Excalidraw | MIT 开源（第三方桌面版） | [mistweaverco/excalidraw-desktop](https://github.com/mistweaverco/excalidraw-desktop) |
| 音乐与视频 | MyGo Music | AGPL-3.0 开源 | [egoist/mygo-music](https://github.com/egoist/mygo-music) |
| 音乐与视频 | Aeri | GPL-3.0 开源 | [grapedjuice/aeri](https://github.com/grapedjuice/aeri) |
| 音乐与视频 | mpv | GPL / LGPL 开源 | [mpv.io](https://mpv.io/) |

回头看这套配置，选型上真正起作用的不是“全部开源”或“功能最全”，而是**把常驻开销压低、把长任务会话托管稳、让同类工具各司其职**。明确哪些组件是开源可查源码的、哪些是闭源黑盒，出问题时能更快判断该查源码、查文档还是换工具。
