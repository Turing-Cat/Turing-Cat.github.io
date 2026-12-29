---
title: 为什么我在 Linux 上从 zram 换到了 zswap？
date: 2026-12-29 12:30:00 +0800
categories: [技术, Linux]
tags: [Linux, 内存管理, zswap, zram, Omarchy]
description: 先用大白话讲清 zram 和 zswap 的区别：为什么几小时没看的文档还占着内存，刚切走的标签页却要从 SSD 读回来？再结合三次实测和配置记录这次切换。
mermaid: true
---

内存快满时，Linux 会把暂时不用的数据腾出去。传统的去处是硬盘上的 Swap，但硬盘比内存慢得多。于是大家想了个折中办法：**先别急着写硬盘，把数据压小，继续留在内存里**（比如 3 GiB 压成 1 GiB，等于多腾出 2 GiB）。

zram 和 zswap 干的都是这件事。它们最核心的区别，其实就一句话：

- **zram 把内存假装成一块硬盘（终点站）**：数据压进去就待在里面，不会自动搬去真硬盘。就算你再挂一块硬盘 Swap，两者也是各管各的——**zram 满了，新来的数据直接去硬盘，zram 里早就没用的老数据纹丝不动。**
- **zswap 是真硬盘前面的一层内存缓冲（中转站）**：数据本来就是要写去硬盘的，zswap 在半路截住，先压小暂存在内存里。**一旦缓冲满了，zswap 会把最久没用过的老数据写回硬盘，把内存位置腾给刚换出来的新数据。**

![只用 zram 时，换出的页面压缩后保留在内存设备中。zswap 缓存换出的页面，需要腾出空间时可将它们写回磁盘。](/assets/img/posts/linux-zswap/swap-paths.svg)
_图 1　同样是压缩一页数据：zram 自己就是终点，zswap 则是硬盘前面的一层中转缓存。_

## 一、先说清楚：Swap、zram、zswap 各自做什么？

上午的会议记录还开在浏览器里。下午我开始编译项目，系统得给编译器腾出内存。

如果是刚读过的源码文件，它们本身就存在硬盘上，系统直接把缓存丢掉就行，下次再读。但浏览器里打开的网页数据不一样，它只在内存里生成，硬盘上没有现成副本（内核里叫匿名页）。想腾出这块内存，系统得先给它找个地方暂存。

这个暂存空间就是 Swap（交换空间）。不同方案的区别如下：

| 方案 | 暂时不用的数据去哪儿 | 一句话特点 |
| --- | --- | --- |
| 不配 Swap | 只能继续占着内存，等应用自己释放 | 内存吃紧时，系统腾空间的选择更少 |
| 纯硬盘 Swap | 直接写进硬盘的交换分区或交换文件 | 容量大，但再读回来可能要等硬盘 |
| zram 作 Swap | 压小后放进内存里虚拟出的 Swap 设备 | 读写快，但默认不写回硬盘，满员后不会挪走老数据 |
| zswap + 硬盘 Swap | 先压小暂存在内存缓冲，满了再把老数据写去硬盘 | 兼顾速度和容量，尽量把刚用过的数据留在内存 |

[Fedora 的默认安装方案](https://fedoraproject.org/wiki/Changes/SwapOnZRAM)选择了 zram。我的 Omarchy 电脑原来也只用 zram 做日常交换。

## 二、zram 已经省了 9 GiB，为什么还要换？

有一次，系统只剩 564 MiB 可用内存，13.32 GiB 逻辑容量的 zram 也几乎塞满了。它到底占了多少物理内存？用 `zramctl` 看，`DATA` 是压缩前的数据量，`TOTAL` 才是实际占用的物理内存（包含分配开销）。

![12.93 GiB 的原始数据经 zram 压缩后占用 3.71 GiB 物理内存，节省约 9.2 GiB。](/assets/img/posts/linux-zswap/zram-size.svg)
_图 2　按[内核的 zram 统计接口](https://docs.kernel.org/admin-guide/blockdev/zram.html)折算，实际占用约为压缩前的 29%，省下了约 9.2 GiB 内存。_

压缩效果确实不错，问题出在**满了之后怎么办**。当时我的 zram 没配写回设备，硬盘 Swap 也没开。逻辑容量一见底，哪怕下一页能压得很小，内核也很难再塞进去了。

遇到这种情况，通常会冒出两个很自然的想法：

- **把 zram 的容量调大不就行了？** 调大逻辑上限只是把撞墙的时间往后推。只要没有硬盘兜底，所有数据还是挤在物理内存里，既不能把几个小时没碰过的冷数据请出去，也没法处理压不动的数据。
- **保留 zram，再加一个低优先级的硬盘 Swap 呢？** 听起来很顺理成章：平时先用 zram，满了再溢出到 SSD。可真这么配，会撞上一个反直觉的问题——**LRU 反转**。

## 三、核心问题：为什么「zram + 硬盘」会把冷热数据放反？

Chris Down 在 2026 年 3 月 24 日的 [《Debunking zswap and zram myths》](https://chrisdown.name/2026/03/24/zswap-vs-zram-when-to-use-what.html) 里专门剖析了 **LRU inversion（LRU 反转）**，并在开头给了一句很直接的建议：

> If in doubt, prefer to use zswap.

为什么拿不准时优先选 zswap？把内核做的两个决定分开看，一下子就明白了：

- **先换出谁？** 尽量挑最久没用过的（LRU，最近最少使用；Linux 实际策略更复杂，但直觉如此）。
- **换出来放哪儿？** 如果有多个 Swap 设备，内核优先往优先级高、还有空位的设备里放。

### 只看两页数据，一眼看懂

假设 zram 的优先级是 100，SSD 交换文件的优先级是 0。只盯两页数据：蓝色的 **A** 是上午的会议记录，橙色的 **B** 是下午刚查完的 API 文档。

上午 10:00，A 很久没看了，被换出，刚好占了 zram 的**最后一个空位**。下午 14:00，我看完 API 文档，切回编辑器编译；14:05，内存又紧了，内核准备把 B 也换出去。这时 zram 还是满的，会发生什么？

![10:00，A 占据 zram 最后一个槽位。14:05，B 被换到 SSD。14:06，再次访问 B 可能要从 SSD 读回。](/assets/img/posts/linux-zswap/lru-timeline.svg)
_图 3　高优先级的 zram 先被填满。顺着时间线看，A 占了坑之后就一直没动过。_

10:00 把 A 换出去很合理。问题出在 14:05：**优先级只决定新来的 B 往哪放，不会让内核把老的 A 从 zram 挪去 SSD 腾位置。**

结果就是：几个小时没碰过的 A 霸着更快的压缩内存，一分钟后你就要再查的 B 却去了 SSD。冷数据在快的地方，热数据在慢的地方，位置完全颠倒了——这就是「LRU 反转」。把 zram 的优先级从 100 改成 200 也没用，它本来就已经排在第一。

图 3 演示的是「zram + 硬盘 Swap」同时启用后可能出现的情况。前面图 2 那次实测只开了 zram，没有第二个交换设备，自然不会发生跨设备反转。

### 换成 zswap，同样的两页会怎样？

换成 zswap 后，内存压缩区不再是独立终点，而是 SSD 前面的缓存。14:05 缓冲需要腾出空间时，zswap 可以把一上午没动过的 A 写回 SSD，把腾出来的内存位置留给刚换出的 B。到了 14:06，两种方案的差距一目了然：

![zram 优先时，A 留在内存，读取 B 可能需要访问 SSD。若 zswap 淘汰 A 并缓存 B，读取 B 时可以直接在内存中解压。](/assets/img/posts/linux-zswap/lru-revisit.svg)
_图 4　盯住橙色的 B：左边可能要从 SSD 读回，右边直接在内存里解压就行。_

两种方案都要写一次 SSD，**差别在于写出去的是谁，以及一分钟后要不要再把它读回来**。用一句话总结它们的逻辑差异：

> **zram 是「谁先来谁占坑，满员后新来的去硬盘」；zswap 是「把最老的请去硬盘，把刚用过的留在内存」。**

## 四、zswap 实际怎么运作？什么情况反而该留 zram？

在我的配置里，一页数据从内存换出时，大致走下面这条路径：

```mermaid
flowchart TD
    A["内核为页面分配磁盘 Swap 槽位"] --> B{"zswap 能否缓存这一页？"}
    B -->|能| C["压缩后暂存在内存"]
    B -->|不能| D["写入磁盘 Swap"]
    C -->|再次访问| E["从内存解压，交还给程序"]
    C -->|缓存淘汰，解压后写回| D
    D -->|再次访问| F["从磁盘读回"]
```

除了「缓冲满时把老数据挪去硬盘」，zswap 还有三个很实用的行为（以及一个常见误解）：

**不用等缓冲彻底满，内存紧时就能提前收缩。** 我这台电脑开启了 [zswap 的回收机制（shrinker）](https://docs.kernel.org/admin-guide/mm/zswap.html)。哪怕压缩缓冲还没碰到上限，只要整体内存吃紧，内核就能主动把冷页写回硬盘，把物理内存腾给编译器，或者留给文件缓存（Page Cache）——否则刚读过的头文件缓存被挤掉，下次编译还得重新读盘。

**压不动的数据，直接去硬盘。** 有些数据本身已经压过（比如图片、视频帧或加密数据），原本 4 KiB，压完还是接近 4 KiB，留在内存缓冲里纯属占地方。zswap 可以拒绝缓存这类页面，让它们直接写进硬盘 Swap；普通 zram 还是会用近一整页物理内存存着它们。

**别被 `free` 显示的已用 Swap 吓到。** 只要一页数据占了硬盘上的交换槽位，哪怕内容其实还留在 zswap 的内存缓冲里，也会计入已用 Swap。所以看到 `free` 显示用了 15 GiB Swap，不能说明 SSD 真写了 15 GiB，更不能把 zswap 里的压缩页和 `free` 显示的已用 Swap 重复相加。

### 哪些场景我会继续用 zram？

如果机器没有合适的硬盘交换空间，或者干脆希望换出的数据只留在内存、不写磁盘，我会选 zram。即便有 SSD，如果你的日常负载很少把 zram 塞满，前面说的反转也未必会发生。

需要补充的是，zram 本身也支持[手动配置写回后端设备](https://docs.kernel.org/admin-guide/blockdev/zram.html)，用来把空闲页或难压缩页写到磁盘。但这需要额外配置后端设备和写回策略，单加一个低优先级的交换文件不会自动打开它。

我的电脑有 NVMe SSD，日常负载又确实填满过 zram，所以我切到了 **zswap + 硬盘 Swap**。同时我也关掉了用作交换设备的 zram，避免 zswap 淘汰页面时「先解压，再交给 zram 压一遍」白折腾一圈。

## 五、这台电脑现在相当于多大内存？

先限定一下这个问题。假设这批数据都按原始大小存放，想把它们留在内存里，需要多大容量？

切换后，我在三个时间点读取了 `/proc/meminfo`。第一份记录里有三个关键字段。

```text
MemTotal:       13966692 kB
Zswap:           2308028 kB
Zswapped:        7822504 kB
```

按[内核对这些字段的定义](https://docs.kernel.org/filesystems/proc.html)，`MemTotal` 是系统可用的物理内存总量，`Zswap` 是压缩池实际占用的内存，`Zswapped` 是池中数据压缩前的大小。这里的 kB 按 1024 字节换算。

先从物理内存里扣掉压缩池占用的空间，再把池中的数据按原始大小放回来。

```text
压缩净节省 ≈ Zswapped − Zswap
           ≈ 7.46 − 2.20 = 5.26 GiB

折算容量   ≈ MemTotal + 压缩净节省
           ≈ 13.32 + 5.26 = 18.58 GiB
```

把同样的算法用在三次采样上，就能看到每次压缩多容纳了多少数据。

![以 13.32 GiB 物理内存为基准，三次采样净节省 5.26、5.80、4.86 GiB，折算容量分别为 18.58、19.12、18.18 GiB。](/assets/img/posts/linux-zswap/memory-equivalent.svg)
_图 5　蓝色部分是物理内存，绿色部分是压缩节省的空间，右侧数字是两者之和。_

下表保留了各次读数。净节省和折算容量都先用原始读数计算，再四舍五入到两位小数。

| 采样 | 压缩前 | 压缩池占用 | 净节省 | 折算容量 |
| --- | ---: | ---: | ---: | ---: |
| 第一次 | 7.46 GiB | 2.20 GiB | 5.26 GiB | 18.58 GiB |
| 第二次 | 8.41 GiB | 2.61 GiB | 5.80 GiB | 19.12 GiB |
| 第三次 | 6.67 GiB | 1.82 GiB | 4.86 GiB | 18.18 GiB |

我的电脑上，Linux 能识别到 **13.32 GiB** 物理内存。按这三次采样的数据构成，折算后大约能容纳 **18～19 GiB** 的未压缩数据。

这个估算忽略了部分元数据开销，也没有把已经换到磁盘的页面算进去。它描述的是容量，无法推算内存带宽、访问延迟或编译速度。三次采样和前面 zram 满载时的工作负载也不相同，不能拿两组数字给压缩性能排个名次。

想在自己的电脑上算一次，可以直接运行下面的命令。

```bash
awk '
  /^MemTotal:/ { total = $2 }
  /^Zswap:/    { pool = $2 }
  /^Zswapped:/ { raw = $2 }
  END {
    if (pool == "" || raw == "") {
      print "当前内核没有提供 zswap 统计字段"
      exit 1
    }
    saved = (raw - pool) / 1048576
    printf "净节省约 %.2f GiB，折算容量约 %.2f GiB\n", saved, total / 1048576 + saved
  }
' /proc/meminfo
```

刚开机时，压缩池可能是空的。等日常工作跑起来再看，结果更有参考价值。

## 六、我的配置方案

我的环境是 Omarchy 4.6.3、systemd、Btrfs 和一块 NVMe SSD。磁盘上已经有一个能用于休眠的 32 GiB 交换文件。**32 GiB 是我沿用的文件大小，和 zswap 没有固定的比例关系。**

### 1. 先确定系统现在用的是什么

```bash
swapon --show
zramctl
cat /sys/module/zswap/parameters/enabled
grep -E '^[^#].*[[:space:]]swap[[:space:]]' /etc/fstab
```

先用 `swapon --show` 确认哪些交换设备正在工作，再对照 `/etc/fstab` 看下次开机会启用哪些设备。zswap 是缓存，不会单独出现在交换设备列表里。它的开关值为 `Y` 时表示已启用。

### 2. 先让磁盘 Swap 可用

如果 `swapon --show` 已经列出正常工作的磁盘交换分区或文件，可以沿用它。我的交换文件已初始化，只需要启用。

```bash
sudo swapon -p 0 /swap/swapfile
swapon --show
```

> 如果原来的 zram 已经用满，直接执行 `swapoff` 可能让大量页面同时回到内存，导致卡顿甚至内存耗尽。先确认磁盘 Swap 已生效，再配置下次启动时停用 zram。保存工作后正常重启，就不用在高负载下强行迁移。
{: .prompt-warning }

一般情况下，在 `/etc/fstab` 里保留一条自动启用的记录就够了。已有记录时修改原行，避免重复添加。

```text
/swap/swapfile none swap pri=0 0 0
```

我的电脑用独立的 [systemd 交换单元](https://man7.org/linux/man-pages/man5/systemd.swap.5.html)管理这个文件。同一个文件同时出现在两处时，原生单元优先。文件名由路径决定，下面这个名字只对应 `/swap/swapfile`。

```ini
# /etc/systemd/system/swap-swapfile.swap
[Unit]
Description=Local 32 GiB swap and hibernation file
ConditionFileNotEmpty=/swap/swapfile

[Swap]
What=/swap/swapfile
Priority=0

[Install]
WantedBy=swap.target
```

### 3. 停用 zram，设置 zswap

这台机器使用 `zram-generator`。我保留了发行版提供的 `95-omarchy-low-memory.conf`，另外写了一份排序靠后的本地配置。

```ini
# /etc/systemd/zram-generator.conf.d/99-local-disable-zram.conf
[zram0]
zram-size = 0
```

在没有额外启动规则干预的系统上，可以把下面三个参数加入现有的内核启动参数，按引导器的要求更新启动配置。

```text
zswap.enabled=1 zswap.compressor=zstd zswap.max_pool_percent=25
```

这里假设内核支持 zswap 和 zstd。`25` 表示压缩池最多使用物理内存的 25%，在我这里约为 3.33 GiB。内核按需分配，开机时不用先划走这么多内存。

### 4. 在 Omarchy 上，等默认规则执行完再自检

在这台电脑上，Omarchy 的 `/etc/tmpfiles.d/omarchy-zswap.conf` 会在开机时关闭 zswap。为此，我把自检放在 `systemd-tmpfiles-setup.service` 和 `swap.target` 之后（如果系统升级或手动运行 `systemd-tmpfiles --create` 再次触发它，记得用下一节的命令复查一下开关状态）。

下面是便于复用的精简版，适用于前面这个交换文件路径。它会先确认磁盘 Swap 已启用、zram 没有参与交换，再设置三个参数。

```ini
# /etc/systemd/system/local-zswap.service
[Unit]
Description=Enable zswap after distribution boot settings
Wants=swap-swapfile.swap
After=systemd-tmpfiles-setup.service swap.target swap-swapfile.swap

[Service]
Type=oneshot
ExecStart=/usr/bin/grep -q "^/swap/swapfile[[:space:]]" /proc/swaps
ExecStart=/usr/bin/sh -ec '! grep -q "^/dev/zram" /proc/swaps'
WorkingDirectory=/sys/module/zswap/parameters
ExecStart=/usr/bin/sh -ec 'echo zstd > compressor'
ExecStart=/usr/bin/sh -ec 'echo 25 > max_pool_percent'
ExecStart=/usr/bin/sh -ec 'echo Y > enabled'
RemainAfterExit=yes

[Install]
WantedBy=multi-user.target
```

写好这两个本地单元后，执行下面的命令。前面虽然已经把 `zram-size` 设为 0，这里顺手 `mask` 掉 `dev-zram0.swap` 做一层双保险，防止后续配置变动重新拉起它；另外没有加 `--now`，目的是让新的组合在下次正常启动时生效。

```bash
sudo systemctl mask dev-zram0.swap
sudo systemctl daemon-reload
sudo systemctl enable swap-swapfile.swap local-zswap.service
```

我自己的完整自检还会核对交换文件的大小、权限和休眠恢复位置。对于 Btrfs，可以用下面两条命令比较文件的实际偏移量和当前内核记录的偏移量。

```bash
sudo btrfs inspect-internal map-swapfile -r /swap/swapfile
cat /sys/power/resume_offset
```

休眠还需要正确的恢复设备和足够的剩余交换空间。我的做法是复用原文件，保留已有的 `resume` 和 `resume_offset`。如果需要新建或移动交换文件，请按 [Btrfs 交换文件文档](https://btrfs.readthedocs.io/en/latest/Swapfile.html)重新核对这两项，尤其不要照抄别人的偏移量。

### 5. 怎么判断这次调整有没有用？

我先手动跑了一次自检。重启后也可以用同一组命令复查。

```bash
swapon --show
cat /sys/module/zswap/parameters/{enabled,compressor,max_pool_percent,shrinker_enabled}
journalctl -b -u local-zswap.service --no-pager
grep -E '^(MemTotal|Zswap|Zswapped):' /proc/meminfo
```

我的结果只有一个 32 GiB 的磁盘交换文件，四项读数依次是 `Y`、`zstd`、`25`、`Y`。最后一项表示这台机器已开启 shrinker，前面的自检服务没有改动它。恢复设备和偏移量检查通过，系统也报告支持休眠。这次没有实际执行休眠再唤醒的测试。

至于桌面有没有变流畅，我会在开着同一批应用、编译同一个项目时，再看两个指标。

```bash
cat /proc/pressure/memory
vmstat 1
```

[内存压力统计 PSI](https://docs.kernel.org/accounting/psi.html) 里的 `full avg10` 反映最近 10 秒所有非空闲任务同时因内存压力停顿的时间占比。`vmstat` 从第二行采样开始，可以观察每秒换入和换出的量，也就是 `si` 和 `so`。如果切回浏览器时频繁停顿，内存压力和换页量又持续偏高，就值得继续查哪些应用在争用内存。单看 Swap 用了多少，很难下结论。

三次采样里，zswap 平均为我省下了约 5 GiB 内存。这个数字回答了「能多装多少」，却回答不了「切回 API 文档时要等多久」。

我选择 zswap，最看重的是内核有机会重新做一次选择。上午把会议记录压进内存很合理。到了下午，如果我还在反复查 API 文档，那块内存就更值得留给它。
