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

## 第 2 轮（待补：独立复核子代理）
