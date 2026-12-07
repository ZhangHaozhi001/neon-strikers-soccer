# RECHECK — Neon Strikers (best-soccer-game-20261207-1600)

## 第 1 轮（建造者自查，2026-12-08 04:20–04:45 CST）

### 查了什么
- RULES.txt / competition.yaml 关键段（Deliverables、Requirements、gate 五项、Transcript gate、Before you submit、Enter）通读；确认开赛时间已过（会话开始 2026-12-08 04:17 CST > opensAt 2026-12-08 00:00 CST）。
- vendor/makefun-game.ts 仅读导出签名（buildDossier(dir, caps)）；starter/LICENSE 与 vendor 文件原样复制，sha256 逐字节核对一致。
- 游戏零 JS 报错：headless Chrome `--dump-dom` 读 `#errlog` 为空；CDP 实机试玩全流程。
- CDP 实机试玩：menu → Enter 开球 → WASD 移动 → X 传球 → Space 蓄力射门 → 摆球破门（phase=goal，比分 1-0）→ 庆祝后自动开球 → 时钟置 0 进 fulltime → Enter 重开新局 → P 暂停/恢复；全程 `__gameErrors` 为空。
- 截图四张逐张目视检查；dossier 两次构建 sha256 相同（56025e97…）；grep 全仓无 http(s) 外链、无 eval / new Function / 动态 import；game/ 52 KB、10 文件、无软链；截图均为 1280×800、<256 KiB。
- 仓库 2026-12-07T20:36:23Z 新建（开赛后），公开，owner ZhangHaozhi001。

### 发现了什么（4 项，全部已修）
1. 记分牌时钟行与比分重叠（两行同写 y=50）——render.js 重排：比分 30px 置 y=40，时钟/难度/剩余时间 14px 置 y=66。
2. 观众圆点排成竖条——drawCrowd 的 `(i*37.7)%1` 只有约 10 个不同取值；改种子 hash 散布。
3. 开球时主队 MF 与 FW 取球手重叠在中圈——FORMATION MF 由 (0.48, 0.5) 改 (0.40, 0.62)。
4. 全场结束界面被 GOAL 横幅透出来——drawBanner 在 fulltime/menu 阶段直接返回。
5. 另修一处手感：鼠标未移动过时射门默认朝 (0,0) 左上角；input.js 加 `mouse.moved`，未移动时按进攻方向瞄准；复测射门球由 x=525 飞向 x=1038（对方球门方向）。

### 查库查重结论
- 自己：本 slug 从未交过——隔离目录 `~/workspace/makefun-isolated/soccer-1208/` 下无旧 soccer 作品；`makefun status` 待父会话在提交前再核（本会话只负责建造）。
- 平台：本作代码全部由本会话从零写出（未读 starter/game、未读任何旧 RESULT、未从网上抄代码、未 git clone / curl 拉代码、未装游戏库）；游戏名 Neon Strikers、队名 Neon Strikers / Solar Rovers 均为原创，未用商业游戏名/角色/美术；四张截图均为自家代码在 headless Chrome 中的新渲染，未复用 starter 截图；dossier 由本仓库文件生成，不与任一 house game 相同。

## 第 2 轮（独立复核子代理，2026-12-08 04:45–04:52 CST；子代理 ed2367d1-65a2-4fe0-ab0b-5ef1732606ad）

### 查了什么（换角度：实机 + 画面层）
- 2 场完整 CDP 比赛（每场 120 秒）+ 暂停/终场专项 + 2 次越横梁探针；四场景现拍像素差分（均值 ≤0.002）；三枚徽章 HTTP 200 实测；LICENSE / vendor sha256 逐字节核对。
- 结论：不通过——发现 2 个真实问题；其余逐项全部通过（可玩、截图一致、gate 上限、README/owner/LICENSE、查重、评委视角）。

### 发现了什么（2 项，全部已修）
1. 进球庆祝时球沉到球场下方并越缩越小（world.js L241–245：`b.z <= 0` 钳制写在 `if (b.z > 0)` 内层，是死代码；实测庆祝阶段 ball.z 由 -8 跌至 -435）。修：钳制移出外层，落地即 `z=0, vz=0`。复测：CDP 探针摆球破门后庆祝 2.4 秒全程 z=0，复位开球正常；另测高吊球（z=120）全程 z≥0。
2. 进球截图观众席全空（scenes.js L68：`crowdJump = 999`，弹跳幅度 ±4995px 把 260 个观众点甩出画布）。修：改为与实战一致的 1.6，重截 3-goal.png，目视确认观众环可见且在跳动。
3. 附带修化妆品级问题：终场统计行压在中圈 #5 球员圆标上——drawFulltime 给统计行加深色圆角底衬，重截 4-fulltime.png 目视确认可读。
4. 非缺陷观察（未改）：自动 bot 两场主队 6 射 0 中、客队共进 4 球；主队进球机制已在探针中证实可用（摆球破门 1-0），难度平衡留待父会话人工试玩判断。

### 查库查重结论（第二轮复核）
- 自己：本 slug 从未交过（隔离目录仅 kit/repo/tmp，无旧 soccer 作品；仓库单提交后又一修补提交）。
- 平台：9 个手写 JS 模块约 52KB，队名原创；kit starter 是另一类型游戏（躲避收集），复核员未读其源码、未读任何旧 RESULT-*.md；四张截图为自家代码新渲染，与现拍像素差分 <0.01% 超差像素；dossier 由本仓库文件生成，不与任一 house game 相同。

### 第二轮后复核
- 修复后 dossier 两次构建 sha256 相同（137e7954…）；截图四张 1280×800、均 <256KiB；git 状态干净后重新提交推送，见下。
