# code-music-mv — 纯代码手绘音乐 MV & 抖音配套封面 Agent Skill

一套可直接交给 **任何 AI 编程助手**（Antigravity、Claude Code、Cursor、Codex CLI、Windsurf 等）调用与学习的标准化 **Agent Skill**。

核心思路受 [Win-Hao/music-mv](https://github.com/Win-Hao/music-mv) 启发，并在完整实战中沉淀了一套**零依赖（无需 npm / pip / 视频大模型）**的生产级流水线：
- **纯 HTML5 Canvas 2D 逐帧绘制**（支持纸艺拼贴手账风、320×180 真像素 16-bit RPG 风、孔版印刷风等）
- **6 秒切片音频精校协议**（彻底消灭长音频听测 2–5 秒漂移，卡点精度 ±0.1 秒）
- **角色完整四肢 + 24 帧 Contact Sheet 强制目视质检**（杜绝缺胳膊缺腿、跨脸连线、`undefined` 穿帮）
- **同画笔配套抖音双规格封面**（同时生成 `16:9` 横版与 `3:4` 主页防裁竖版高清 PNG）

---

## 目录结构

```text
code-music-mv-skill/
├── SKILL.md                         # 核心 Skill 指令手册（符合标准 YAML frontmatter）
├── README.md                        # 安装与调用指南（本文档）
├── references/
│   ├── audio-sync-protocol.md       # 6 秒音频切片 + BPM/相位精确测算协议
│   └── canvas-pitfalls.md           # Canvas 2D 四肢完整度、常见坑位与像素/封面构图规范
└── scripts/
    ├── analyze_audio.py             # 零依赖 Python 脚本：测 BPM/相位 + 自动切 6 秒 WAV
    ├── render.mjs                   # 零依赖 Node 22+ 脚本：抽 24 帧质检图 & 导出 H.264/AAC MP4
    └── render_covers.mjs            # 零依赖 Node 22+ 脚本：批量导出 16:9 + 3:4 抖音封面 PNG
```

---

## 如何让另一个 AI 调用和学习这个 Skill？

### 方式 1：直接把仓库地址发给任意 AI（最简单！）

把本仓库 URL 直接发给另一个 AI，并附上下面这段提示词即可：

```text
请先完整阅读这个 GitHub Skill 仓库里的 SKILL.md、references/ 和 scripts/：
https://github.com/sunh40637-png/code-music-mv-skill

接下来请严格按照这份 Skill 的 6 步工作流，帮我为下面这首歌制作纯代码手绘 MV：
1. 先用同一组 3 个核心分镜给我做画风动态对比让我挑选；
2. 音频必须按 6 秒切片精校歌词和卡点；
3. 画面纯净不要出现多余解释文案，角色四肢必须完整，渲染整片前先抽 24 帧质检图自查；
4. 成片确认后再用同一套画笔帮我出 4 款配套抖音封面（16:9 + 3:4）。
```

---

### 方式 2：安装为本地 Skill（自动按需触发）

把本仓库克隆到你所用 AI 工具对应的技能目录即可：

- **Antigravity（全局生效）**：
  ```bash
  git clone https://github.com/sunh40637-png/code-music-mv-skill.git ~/.gemini/config/skills/code-music-mv
  ```
- **Claude Code（全局生效）**：
  ```bash
  git clone https://github.com/sunh40637-png/code-music-mv-skill.git ~/.claude/skills/code-music-mv
  ```
- **Cursor / Codex / 项目级共享（放入任意项目根目录）**：
  ```bash
  git clone https://github.com/sunh40637-png/code-music-mv-skill.git .agents/skills/code-music-mv
  ```

安装完成后，以后在新对话里只需说「帮我给这首歌做个代码手绘 MV」或「帮我配几个抖音封面」，AI 就会自动加载 `SKILL.md` 执行全套规范。

---

## 配套脚本快速用法（零外部依赖）

环境要求：**Node.js 22+**、**FFmpeg**、**Python 3**、**Google Chrome**。

### 1. 测算精准 BPM/相位 + 自动切出 6 秒测拍 WAV
```bash
python3 scripts/analyze_audio.py --input assets/song.m4a --duration 120 --out assets/timing
```

### 2. 抽帧质检 & 导出完整高清 MP4
```bash
# 抽取 24 个关键分镜帧（用于渲染前目视质检）
node scripts/render.mjs --contact --dir=mv --duration=118.2

# 逐帧渲染 1280×720 24fps 并无损封装合入原声 MP4
node scripts/render.mjs --mp4 --dir=mv --audio=assets/song_cut.m4a --duration=118.2 --out=out/mv_full.mp4
```

### 3. 批量导出 4 款配套抖音封面（16:9 + 3:4 共 8 张 PNG）
```bash
node scripts/render_covers.mjs --dir=mv --html=covers.html --count=4 --out=out/covers
```

---

## 核心设计原则一览

1. **画风眼见为实**：先同分镜代码试妆对比，绝不靠纯文字空谈画风。
2. **纯净画面铁律**：视频与封面只保留歌名、自然故事道具与歌词，不塞入 `MV`、`REC`、年代标签或人物设定说明等画外文字。
3. **±0.1s 音频强对齐**：绝不靠 30 秒长音频凭感觉估时间，统一走 6 秒短切片 + BPM 节拍脉冲。
4. **先质检、再出片**：强制在整片编码前跑 Contact Sheet 视觉验收，逐项排除缺肢、错位、文字遮挡与 `undefined`。
5. **封面视频同源**：复用 MV 同一套角色与笔刷代码出图，保证抖音封面与正片画风 100% 统一。
