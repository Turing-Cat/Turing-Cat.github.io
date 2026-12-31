---
title: 个人开发工具栈
date: 2026-12-06 18:00:00 +0800
categories: [工具]
tags: [开源, 工具, 终端, agent, 开发环境]
mermaid: true
---

选开发工具时，很容易只看功能列表，结果机器里装满常驻后台的 Electron 和 JVM 应用，或者在远程跑长任务时因为一次断网丢掉全部进度。真正顺手的工具栈，不在于工具数量多，而在于**每一层只保留职责清晰、开销可控的工具，并清楚各自的边界与代价**。

这篇文章整理我目前每天高频使用的 11 款工具，按工作流拆成四个层次，重点回答三个问题：

1. 每个工作环节分别用什么工具，解决什么具体问题？
2. 同一类工具同时保留多个时，如何分工、各自有什么代价？
3. 这套工具栈里哪些真正开源、哪些闭源，边界在哪里？

## 选型原则

整套工具栈围绕四个原则搭建：

1. **常驻工具优先原生实现。** 终端、SSH、数据库客户端、播放器几乎全天开着，优先选 Zig、Rust、Go 等原生渲染方案，减少 Electron 和 JVM 的常驻开销。
2. **长任务与本地连接解耦。** 跑 AI 编码任务或远程运维时，会话生命周期应当托管在服务端，不因合盖或断网中断。
3. **同类工具并存必须有明确分工。** “多模型开源客户端”与“厂商官方主力”、“极致轻量”与“内置 AI”各有适用场景，不强求一个工具覆盖全部需求。
4. **分清开源边界。** 开源与否不是一票否决项，但它决定了踩到边角问题时是能直接读源码定位，还是只能查文档和实测。

四个层次的整体结构如下：

```mermaid
flowchart LR
    A[AI Agent<br/>OpenCode / Codex CLI / Claude Code] --> B[代码开发与终端<br/>Ghostty / Rex / Rebased]
    B --> C[远程运维与数据<br/>Motty / Netcatty / dbx]
    C --> D[日常桌面工具<br/>Skwir / MyGo Music]

    style A fill:#f2f8ed,stroke:#a9ce8b,stroke-width:1.5px
    style B fill:#fff7f3,stroke:#f0aa92,stroke-width:1.5px
    style C fill:#f0f6ff,stroke:#8fb5e8,stroke-width:1.5px
    style D fill:#faf9ff,stroke:#aaa4dc,stroke-width:1.5px
```

---

## 一、AI Agent：开源多模型与官方主力的分工

编码 Agent 领域目前没有单一最优解。我同时保留三个工具，核心区别在于**多模型支持、运行形态和开源范围**，遇到复杂问题时也会横向对比它们的方案。

| 工具 | 定位 | 实现与分发 | 开源范围 | 优势 | 代价 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **OpenCode** | 开源多模型编码 Agent | CLI（`@opencode/cli`）+ Rust 原生桌面端 | MIT，客户端开源 | Rust 原生桌面端流畅低内存，不绑定单一供应商 | 依赖外部模型或网关接入，需自行选型 |
| **Codex CLI** | 轻量原生 CLI | Rust 核心 + npm 分发壳 | Apache-2.0（仅 CLI 与 TS SDK） | 启动快、长任务内存稳 | 模型权重与推理服务闭源 |
| **Claude Code** | 开箱即用主力 Agent | npm `@anthropic-ai/claude-code` | 闭源 | 跨文件读写与测试稳定性高 | 客户端与模型均闭源 |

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

### Claude Code

npm `@anthropic-ai/claude-code`

Anthropic 官方编码 Agent，在理解大型代码库、跨文件修改和执行测试验证上的综合可靠性很高。

**边界：** 客户端源码不公开，GitHub 仓库仅作为 issue 和文档入口，模型与推理服务同样闭源。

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

## 四、日常桌面工具：减少切换与浏览器内核

### Skwir

Apache-2.0 · [skwir.org](https://skwir.org)

Rust 编写的文件管理器，定位为 *an augmented file manager, for humans and agents*。

- **面向人：** 内置文档（如 PDF）、图片、视频、音频和压缩包预览，选中即确认内容，不必为了核对文件频繁启动外部应用。
- **面向 Agent：** 编码助手翻目录时通常只能看到路径和文件大小，Skwir 的预览与索引结构对机器同样可读。

### MyGo Music

AGPL-3.0 · [egoist/mygo-music](https://github.com/egoist/mygo-music)

Go 编写的原生音乐播放器，运行在作者自研的 MyGo 框架上，不使用 WebView。

- **本地播放开箱即用：** 支持 MP3、FLAC、Ogg Vorbis、WAV，以及 `.m4a` / `.aac` 中的 ALAC 和 AAC，完整支持标签、封面、`.lrc` 歌词、歌单、收藏、搜索、专辑与艺人视图。
- **在线音源靠插件解耦：** 网易云音乐、Spotify、B 站、播客、Apple Music 等均由 JS/TS 插件提供（应用内市场安装，社区已有 40+ 插件仓库），插件不强绑定 MyGo 框架。

---

## 速查清单与开源边界

11 款工具中，**9 款开源、2 款闭源**（其中 Codex CLI 属于客户端开源、模型服务闭源；Rex 属于基于开源库 `libghostty` 构建的闭源产品）：

| 层次 | 工具 | 开源状态 | 地址 |
| :--- | :--- | :--- | :--- |
| AI Agent | OpenCode | MIT 开源 | [anomalyco/opencode](https://github.com/anomalyco/opencode) |
| AI Agent | Codex CLI | Apache-2.0（CLI / SDK 开源，模型闭源） | [openai/codex](https://github.com/openai/codex) |
| AI Agent | Claude Code | 闭源 | npm `@anthropic-ai/claude-code` |
| 代码开发与终端 | Ghostty | MIT 开源 | [ghostty-org/ghostty](https://github.com/ghostty-org/ghostty) |
| 代码开发与终端 | Rex | 闭源（免费、可自建服务端） | [superlogical.com](https://superlogical.com) |
| 代码开发与终端 | Rebased | GPL-2.0 开源 | [DetachHead/rebased](https://github.com/DetachHead/rebased) |
| 远程运维与数据 | Motty | 开源 | [motty.page](https://motty.page) |
| 远程运维与数据 | Netcatty | GPL-3.0 开源 | [binaricat/Netcatty](https://github.com/binaricat/Netcatty) |
| 远程运维与数据 | dbx | Apache-2.0 开源 | [t8y2/dbx](https://github.com/t8y2/dbx) |
| 日常桌面工具 | Skwir | Apache-2.0 开源 | [skwir.org](https://skwir.org) |
| 日常桌面工具 | MyGo Music | AGPL-3.0 开源 | [egoist/mygo-music](https://github.com/egoist/mygo-music) |

回头看这套配置，选型上真正起作用的不是“全部开源”或“功能最全”，而是**把常驻开销压低、把长任务会话托管稳、让同类工具各司其职**。明确哪些组件是开源可查源码的、哪些是闭源黑盒，出问题时能更快判断该查源码、查文档还是换工具。
