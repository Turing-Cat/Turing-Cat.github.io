---
title: 从一次 Python 报错看懂 Agent 训练的 10 个核心概念
date: 2026-12-17 11:15:00 +0800
categories: [agent]
tags: [agent, AI, 训练, 大模型]
mermaid: true
---

给 AI 编程助手一道小题。

> 请用 Python 写一个判断整数是否为素数的函数，运行测试，发现错误就修复。

它给出的第一版代码很短。

```python
def is_prime(n):
    for i in range(2, n):
        if n % i == 0:
            return False
    return True
```

`is_prime(7)` 返回 `True`，`is_prime(9)` 返回 `False`，都正确。再试 1，问题出现了。`range(2, 1)` 为空，循环一次也没执行，函数直接返回 `True`；可 1 并不是素数。

如果只保留最终修好的代码，我们就看不到助手是怎么发现这个问题的。它选了哪些测试？请求由谁执行？看到报错后，它做了什么？**这些环节连在一起，正是训练 Agent 时值得学习的内容。**

本文沿用 Hugging Face [《Training Agents Course》第一单元的术语定义](https://huggingface.co/learn/training-agents-course/unit1/vocabulary)，用这道小题串起三个问题。

| 问题 | 对应概念 |
| --- | --- |
| 谁在做决定，谁在执行？ | Model、Scaffolding、Harness、Environment、Agent |
| 如何描述和保存这次尝试？ | Rollout、Trajectory、Trace |
| 如何评价表现、改进模型？ | Reward、Trainer |

## 一、谁在做决定，谁在执行？

### 1. Model（模型）

大语言模型根据已有上下文生成后续内容。它可以写出函数，也可以生成一条请求，让系统调用 Python 工具。

模型写出 `print(is_prime(1))`，只能说明它生成了这行代码。想知道代码实际输出什么，还得有程序接收请求、运行代码，再把结果送回来。

### 2. Scaffolding（脚手架）

模型知道有 Python 可用，靠的是系统提示词、任务描述、工具说明和输出格式等信息。课程把这些统称为 Scaffolding，可以把它理解成一份工作手册。

例如，给助手的指引可以这样写。

```text
你是 Python 编程助手。
可以调用 run_python(code) 执行代码，同一任务内会保留变量和函数。
请测试正常输入和边界输入。测试失败时，修复代码并再次验证。
工具调用请提供工具名和参数。
```

“请测试边界输入”可能促使模型想到 1。至于测试是否真的执行，还要看后面的运行控制程序和环境如何处理请求。

### 3. Harness（运行控制程序）

Harness 负责驱动 Agent 的交互循环。它调用模型、解析工具请求、把请求交给环境，再将结果追加到对话中。它决定每轮把哪些历史消息交给模型，以及最多运行多少轮、何时停止。

下面用伪代码展示一个最多调用模型六次的循环。

```python
def solve(task, model, environment, tools):
    messages = [{"role": "user", "content": task}]
    for _ in range(6):
        reply = model.generate(messages, tools=tools)
        messages.append(reply)
        if not reply.has_tool_call():
            return reply.content, messages
        result = environment.execute(reply.tool_call)
        messages.append({"role": "tool", "content": result})
    return "达到轮次上限", messages
```

区分 Scaffolding 和 Harness，可以看改动落在哪里。把提示词里的“请测试边界输入”改成“请测试负数、0 和 1”，改的是 Scaffolding。把循环上限从六轮改成十轮，改的是 Harness。

### 4. Environment（环境）

环境负责执行操作、维护状态并返回结果，也能在运行结束时检查最终结果。在这个例子里，环境是一个能保留函数定义的 Python 会话。第一次调用定义了 `is_prime`，下一次调用可以直接测试它。

如果执行 `assert not is_prime(1)`，Python 会抛出 `AssertionError`。环境把错误信息返回给 Harness，Harness 再把它放进模型下一轮能读到的上下文。

换成网页助手，环境可能是浏览器和网页。换成游戏助手，环境就是会随动作更新的游戏世界。

### 5. Agent（智能体）

把模型和让它能够采取行动的组件组合起来，就得到 Agent。课程常用 **Agent = Model + Harness** 这个简写，其中广义的 Harness 也包含 Scaffolding。

```mermaid
flowchart TB
    U[用户任务] --> H
    subgraph A[Agent 智能体]
        S[提示词与工具说明] --> H[Harness 运行控制程序]
        H -->|提供上下文| M[Model 模型]
        M -->|工具请求或最终回答| H
    end
    H -->|转交请求| E[Environment 执行环境]
    E -->|输出或报错| H
    H -->|结束任务| F[最终答案]
```

回到开头的错误。模型在下一轮能读到报错，是因为 Harness 保留了消息。Python 还能找到之前定义的函数，是因为环境保留了会话状态。这两种“记忆”分属不同组件。

## 二、一次尝试，三种说法

### 6. Rollout（一次完整运行）

Agent 从接到题目到提交答案或触发停止条件的一次完整运行，称为 Rollout。即使中途调用了两次 Python、三次模型，也只算一次尝试。

```mermaid
sequenceDiagram
    participant U as 用户
    participant A as 编程助手
    participant E as Python 环境
    U->>A: 实现素数判断函数并测试
    A->>E: 运行第一版函数，检查 1
    E-->>A: AssertionError
    A->>E: 加入小于 2 的判断，重新测试
    E-->>A: 六个样例全部通过
    A-->>U: 提交修复后的函数
```

同一道题让助手从头独立做五遍，就有五次 Rollout。哪怕五次最终答案相同，中间走过的步骤也可能不同。

### 7. Trajectory（交互轨迹）

把一次运行中的任务、模型消息和工具结果按顺序记下来，就得到这次运行的 Trajectory。用强化学习的语言，可以把它写成交替出现的观察和动作。

| 步骤 | 类型 | 内容 |
| --- | --- | --- |
| 0 | 观察 | 收到任务和工具说明 |
| 1 | 动作 | 编写第一版函数，调用 Python 测试 1 |
| 2 | 观察 | 收到断言失败的错误信息 |
| 3 | 动作 | 加入边界判断，运行六个测试 |
| 4 | 观察 | 六个样例全部通过 |
| 5 | 动作 | 提交修复后的答案 |

这条轨迹里最有学习价值的转折在第 2 步到第 3 步：看到断言失败后，助手发现输入 1 会让 `range(2, 1)` 为空，于是补上边界判断。

### 8. Trace（保存下来的执行记录）

把轨迹写入日志或训练数据集，就得到一条 Trace。下面用简化的 JSON 展示同一次运行。为了方便阅读，省略了工具定义和调用 ID。

```json
[
  {"role": "user", "content": "实现判断整数是否为素数的函数，并运行测试。"},
  {
    "role": "assistant",
    "tool_calls": [{
      "name": "run_python",
      "arguments": {
        "code": "def is_prime(n):\n    for i in range(2, n):\n        if n % i == 0:\n            return False\n    return True\nassert not is_prime(1)"
      }
    }]
  },
  {"role": "tool", "content": "AssertionError"},
  {
    "role": "assistant",
    "tool_calls": [{
      "name": "run_python",
      "arguments": {
        "code": "def is_prime(n):\n    if n < 2:\n        return False\n    return all(n % i != 0 for i in range(2, n))\nassert [is_prime(n) for n in (-3, 0, 1, 2, 7, 9)] == [False, False, False, True, True, False]\nprint('6 passed')"
      }
    }]
  },
  {"role": "tool", "content": "6 passed"},
  {"role": "assistant", "content": "已修复小于 2 的整数被误判为素数的问题。六个样例全部通过。"}
]
```

同一条 Trace 有两种视角。程序处理的是一组带角色的消息。模型接收的是一串 Token；消息先由 Chat Template（对话模板）排成文本，再由分词器编码。具体格式可参考课程的 [Anatomy of an agent trace](https://huggingface.co/learn/training-agents-course/unit1/anatomy-of-a-trace)。

**只有 assistant 消息由模型生成。** 训练时，模型会读到工具返回的错误信息，并学习在报错后应当发出什么工具请求。错误信息本身由环境提供。

记住这三个词，可以想象自己在看一场考试。参加一次考试是 Rollout，审题、作答、检查和改错的全过程是 Trajectory，保存下来供复盘的答题记录是 Trace。其他项目可能混用这些词，阅读时要看作者的定义。

## 三、如何从一次改错中学习？

### 9. Reward（奖励）

Reward 用一个数字评价一次运行的表现。课程里的编程任务按测试通过比例计分。

**奖励 = 通过的测试数量 ÷ 测试总数**

假设评测环境准备了 10 个测试，通过 8 个就得 0.8 分。这里要区分助手自己运行的六个样例和评测环境使用的测试。样例全部通过说明修复有了初步证据，最终得分还要看评测结果。

再看中间反馈和最终奖励的区别。中途出现的 `AssertionError` 是一次观察，说明某条断言没有通过。最终得分 0.8 是奖励，衡量这次尝试完成得怎么样。助手完全可能在中途遇到错误，修复后拿到满分。

### 10. Trainer（训练器）

Trainer 是更新模型参数的程序。它读取训练样本，根据训练方法计算损失，再通过反向传播和优化器更新权重。课程使用 Hugging Face 的 TRL 框架。

不同训练方法会从同一道题中提取不同的学习信号。

| 方法 | 谁生成示例 | 模型怎样学习 |
| --- | --- | --- |
| 监督微调（SFT） | 更强的教师模型 | 模仿筛选后记录中的 assistant 消息 |
| 蒸馏 | 学生模型尝试作答 | 让每个 Token 的输出概率接近教师给出的概率 |
| 强化学习（RL） | 当前模型尝试作答 | 利用奖励调整生成行为，提高预期回报 |

在课程的监督微调示例中，测试成绩只用于筛选示范，不作为奖励传给训练器。训练时，模型根据上下文学习生成示范中的工具调用和回答，损失通常只计算在 assistant 消息上。

## 四、分清运行和训练这两个循环

```mermaid
flowchart TD
    M[当前模型] --> A[Harness 驱动一次尝试]
    A <-->|动作与观察| E[执行环境]
    A --> T[收集交互轨迹]
    T --> D[保存为 Trace]
    E --> R[评测得分]
    D --> B[Trainer 训练器]
    R -.强化学习时提供奖励.-> B
    B -->|更新权重| M
```

**运行循环**解决眼前这道题。第一版代码有错，助手读到报错，下一轮就能改对。在这个过程中，上下文变了，模型权重通常没有变化。

**训练循环**的目标是让模型以后做题表现得更好。训练器利用许多次运行积累的数据更新模型权重。要判断模型是否学会了检查边界条件，可以让它在全新的会话里做一批没见过的题。

这也解释了为什么评测时要控制变量。加一句“请检查 0 和 1”、给助手更多重试机会、换一组模型权重，都可能提高分数。想知道训练带来了多少提升，就需要固定提示词、运行规则和评测环境。

## 五、如何读懂课程里的 0.49 和 26%～35%？

在[第一单元总结](https://huggingface.co/learn/training-agents-course/unit1/conclusion)中，课程团队报告了两项结果。

| 指标 | 课程实验结果 |
| --- | --- |
| Qwen3-1.7B 在留出的 MBPP 编程题上的平均得分 | 约 0.49 |
| 在出现过工具错误的运行中，最终通过全部测试的比例 | 26%～35% |

约 0.49 是基线，测量时使用的是与 Agent 运行时相同的 Harness。每道题按测试通过比例打分，再计算平均值。因此，0.49 不能直接解读成 49% 的题目全部做对。

26%～35% 的分母是出现过工具错误的运行，不是全部运行。假设挑出 100 次这样的运行，按课程报告的比例估算，其中约有 26 到 35 次最终仍能通过所有测试。

如果一看到工具报错就把整次尝试判为失败，就会漏掉这些成功恢复的案例。对于想教会模型调试的人来说，值得回看的恰恰是报错之后的那一步。

## 六、十个术语速查

| 英文 | 中文 | 一句话记忆 |
| --- | --- | --- |
| Model | 模型 | 根据上下文生成动作或回答 |
| Scaffolding | 脚手架 | 提供任务、规则、工具说明和格式要求 |
| Harness | 运行控制程序 | 调用模型、转交请求、维护上下文并决定何时停止 |
| Environment | 环境 | 执行操作、维护状态、返回结果、检查最终结果 |
| Agent | 智能体 | 把模型和支持其行动的组件组合起来的系统 |
| Rollout | 一次运行 | 从接到任务到停止的一次尝试 |
| Trajectory | 交互轨迹 | 按顺序展开这次尝试中的观察与动作 |
| Trace | 执行记录 | 保存下来供分析或训练的轨迹 |
| Reward | 奖励 | 用数值评价一次尝试的表现 |
| Trainer | 训练器 | 利用训练数据和学习信号更新模型权重 |

回到最初那道题。只看最终代码，函数已经能正确判断 1 不是素数。再看完整轨迹，我们还能看到一种可以迁移到其他题目的做法：**挑一个能暴露问题的边界输入，运行验证，根据反馈修改，再用更多样例检查修复结果。** 这就是把交互过程纳入训练的价值。
