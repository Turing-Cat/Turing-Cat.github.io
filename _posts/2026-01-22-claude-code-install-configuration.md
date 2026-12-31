---
title: OpenCode 安装与配置指南：用 magpie 接管模型切换
date: 2026-01-22 19:50:00 +0800
categories: [技术, 教程]
tags: [opencode, magpie, claude, ai, devtools]
pin: false
math: false
mermaid: false
---
# OpenCode 安装与配置

一句话：**编码 agent 从 Claude Code 换成 OpenCode，模型切换从 CC-Switch 换成 magpie。**

> Claude Code 仍然能用，CC-Switch 也没坏。下面第 6 节保留了旧方案，
> 只是新装机器不用再走那一套。

## 为什么换

| 对比项 | Claude Code | OpenCode |
|---|---|---|
| 定位 | Anthropic 官方 agent，开箱即用 | 开源多模型编码 agent，开箱即用 |
| 扩展方式 | 内置 plan mode、sub-agent、MCP | 内置多模式与子 agent，支持 MCP、技能、插件 |
| 供应商 | 绑定 Anthropic 接口 | 原生支持多家供应商和 OpenAI 兼容接口 |
| 运行形态 | 终端 CLI（及 IDE 插件） | 终端 TUI + Rust 原生桌面端（OpenCode Desktop，无 Electron 开销） |

| 对比项 | CC-Switch | magpie |
|---|---|---|
| 形态 | Tauri 桌面应用 | 托盘 + 窗口 + TUI + 命令行 |
| 切换方式 | 改写配置里的关键字段 | agent 指向本地网关 `127.0.0.1:3425` |
| 协议 | 路由模式下转换格式 | 四种协议互转（Chat / Responses / Messages / Gemini） |
| 订阅登录 | Beta：Copilot、ChatGPT 等 | Claude、ChatGPT、Copilot、Gemini、Antigravity |
| 配额 | 每个工具一条失败转移队列 | 一个模型挂多个账号，用完自动换 |
| 支持的 agent | 12 个 | 20 多个，含 OpenCode |

两件事的实际区别：**magpie 把「用哪个模型」从每个工具各自的配置文件里抽出来，放到一个地方管**；
OpenCode 则把「agent 本身」做成开源、不绑定单一供应商的工具。再加上 OpenCode Desktop 是 Rust 原生写的，没有 Electron 那层常驻开销，交互很丝滑，内存占用也低了不少。合起来就是：换模型不用改 JSON，日常常驻也不心疼内存。

## 1. 安装 OpenCode

### 桌面端（OpenCode Desktop）

直接从 [opencode.ai/download](https://opencode.ai/download) 下载对应平台的安装包（支持 macOS、Windows、Linux），macOS 也可以用 Homebrew：

```bash
brew install --cask opencode-desktop
```

桌面端和 CLI 共用同一份 `~/.config/opencode/opencode.json`，后面接上 magpie 后两边会一起生效。

![OpenCode Desktop 主界面：左侧多会话列表、中间对话区、右侧文件与 Git 变更](/assets/img/posts/opencode/desktop-workspace.webp)
_OpenCode Desktop 主界面：多项目会话、对话区和右侧文件/Git 视图都在一个原生窗口里。_

![OpenCode Desktop 代码改动卡片与内置预览分栏](/assets/img/posts/opencode/desktop-preview.webp)
_桌面端内的代码 diff 卡片与右侧分栏预览。_

### 命令行（CLI）

Linux / macOS / WSL：

```bash
curl -fsSL https://opencode.ai/v2/install | bash
```

Windows（WinGet）：

```powershell
winget install --id Anomaly.OpenCode --exact
```

用包管理器装（npm / Homebrew）：

```bash
npm install -g @opencode/cli
# 或 macOS / Linux 用 Homebrew
brew install anomalyco/tap/opencode-v2
```

装完在项目目录里直接 `opencode`。升级用 `opencode upgrade`（或 `opencode update`）。

![OpenCode 终端 TUI 启动界面](/assets/img/posts/opencode/tui-home.webp)
_OpenCode TUI 启动界面：支持 `Shift+Tab` 切换 agent、`Ctrl+P` 打开命令面板。_

![OpenCode 终端 TUI 中的代码 diff 与命令执行权限确认](/assets/img/posts/opencode/tui-diff.webp)
_终端 TUI 里的语法高亮 diff 与命令执行权限确认。_

## 2. 安装 magpie

```bash
curl -fsSL https://usemagpie.ai/install.sh | sh
```

macOS / Windows 也可以从 [usemagpie.ai](https://usemagpie.ai) 下桌面版。几点要知道：

- Linux 上脚本装桌面版；没有图形会话的服务器会装终端版，也可以显式指定 `--tui`。
- 走代理：`curl -fsSL https://usemagpie.ai/install.sh | sh -s -- --proxy http://127.0.0.1:7890`。
- 卸载：`curl -fsSL https://usemagpie.ai/install.sh | sh -s -- --uninstall`，
  它会把各个 agent 的配置**还原成接入前的样子**，再删掉自己装的东西。

## 3. 把 OpenCode 接到 magpie

图形界面三步：

1. **Providers → Add provider**：粘 API key，或点订阅磁贴登录（Claude / ChatGPT / Copilot / Gemini）。
2. **Agents** 页找到 OpenCode 那一行，点模型，选一个 `magpie` 下的模型。
3. 重开 OpenCode（桌面端重开，或在终端执行 `opencode reload`）让新配置生效。

命令行做同样的事：

```bash
magpie provider add deepseek sk-…            # 预设供应商只要 key
magpie opencode deepseek/deepseek-v4-pro     # 指定 OpenCode 用哪个模型
magpie opencode effort high                  # 可选：设推理强度（还支持 small、protocol）
magpie opencode                              # 看 OpenCode 现在用什么
magpie opencode disconnect                   # 断开并还原到 magpie 接管之前
magpie quota                                 # 各个套餐还剩多少
magpie tui                                   # 整个 magpie，在终端里
```

### 它到底写了什么

看懂这一步，出问题就不用猜。magpie 只改 OpenCode 的用户配置文件 `~/.config/opencode/opencode.json`：

| 字段 | 变化 |
|---|---|
| `providers.magpie` | 新增 `magpie` 供应商：指向本地网关 `http://127.0.0.1:3425/v1`、写入 magpie 自己的 key 与 OpenAI 兼容适配器，以及 `reasoningEffort` 等选项 |
| `model` | 指向选中的 `magpie/<provider>/<model>`（如果设置了 `small`、`effort` 或 `protocol`，也会一并写入） |

你自己原本配在 `opencode.json` 里的其它 provider、MCP 服务和插件不会被动；想撤回时执行 `magpie opencode disconnect`（或 `magpie opencode default`）就能还原。在 OpenCode TUI 里输入 `/models`（或按 `Ctrl+X` 再按 `M`）可以随时查看和切换模型。

## 4. 第三方模型为什么不用再折腾

Claude Code 只会说 Anthropic Messages，Codex 只会说 OpenAI Responses，这是以前必须用 CC-Switch
或路由器的根本原因。magpie 在本机 `127.0.0.1:3425` 起了个网关，四种协议互相翻译（流式和
tool call 都包含），于是：

- DeepSeek、Kimi、GLM、Qwen、MiniMax、OpenRouter、Ollama、LM Studio 都能通过 magpie 统一接给 OpenCode 用；
- 你已经在付钱的 Claude Pro/Max、ChatGPT、Copilot 订阅，也能跨 agent 用；
- 同一个模型后面可以挂多个账号或额度，用完自动换，agent 看不到报错。

OpenCode 里跑的 codex 模型、claude 模型，和你直接在 Claude Code 里跑，走的是同一个网关。

## 5. 常见问题

**装完提示找不到 `opencode`**：安装脚本把二进制放进 `~/.opencode/bin` 或 `~/.local/bin` 一类目录，重开终端或把它加进 `PATH`。

**还想留着 Claude Code**：可以。magpie 走 Claude 订阅时请求仍然由本机装的 Claude Code 发出，
所以别把 Claude Code 卸了。两个工具可以同时在，各自在 magpie 里选模型。

**改了模型没生效**：执行 `opencode reload`，或直接关掉重开 `opencode`。

**防火墙 / 无 GitHub 访问**：安装脚本和 `magpie update` 都吃 `--proxy`，
`HTTPS_PROXY`、`ALL_PROXY` 也认。

## 6. 旧方案留档：Claude Code + CC-Switch

给还在用这套的机器。先把 CC-Switch 装上（[farion1231/cc-switch](https://github.com/farion1231/cc-switch)），
在界面里选供应商、填 API KEY：

![CC-Switch](https://raw.githubusercontent.com/farion1231/cc-switch/main/assets/screenshots/main-en.png)

![CC-Switch Add](https://raw.githubusercontent.com/farion1231/cc-switch/main/assets/screenshots/add-en.png)

Claude Code 本体：

```bash
curl -fsSL https://claude.ai/install.sh | bash
```

### 跳过 Claude Code 的登录

在 HOME 目录的 `.claude.json` 里加：

```json
{
  "hasCompletedOnboarding": true
}
```

### 第三方模型打不中缓存

在 `.claude` 目录的 `settings.json` 里加：

```json
{
  "env": {
    "CLAUDE_CODE_ATTRIBUTION_HEADER": "0"
  }
}
```

这两处都是 Claude Code 自己的毛病，换成 OpenCode 之后不再需要。
