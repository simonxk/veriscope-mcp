# 真镜 VeriScope MCP Server (`veriscope-mcp`) · v3.0.0

> **真镜（VeriScope v3.0.0）** 正式合龙**类 Lean 人文认知编译器完整闭环**：集成 **MCP 2.0 密码学文献索引、思想句柄编译器、0-Token 概念保真比对器、人文版 `Audit.lean`（三态 OWRV）** 与 **自包含离网加密证明包（`.veriproof.json`）+ 钉死官方根公钥的零依赖离线验真器 `veriscope-verify` CLI**。依托 **24 学科（24/24 全科 `>= 2,500`） / 101,074 篇权威专论 / 943,097 条双轨书目 / 218,890 部实物原本（`67,095` 物理入库文件、`50,817` 唯一 256-bit SHA-256 散列、`1,728` 册 `TW_RARE` 脱敏善本）**，以 **RFC 8785 JCS + Ed25519 整包封签** 彻底消除大模型幻觉、黑话空话与“无骨骑墙”式平庸综述。

## 零命令行直连 ＆ 断网一键验真（Remote MCP / `veriscope-verify` / 网页验真）

无需改写复杂配置、免 API Key 即刻使用：

- **Remote MCP 托管端点（Streamable HTTP）**：`https://veriscope.cc/mcp`（默认暴露**前门 3 工具**：`veriscope_research`、`veriscope_verify_citation`、`veriscope_compile_doc`；本地 `npx -y veriscope-mcp` 或 `?surface=full` 开放完整 **12 工具**矩阵）
- **一键断网离线验真（`veriscope-verify` CLI，0 第三方依赖）**：对任意 `.veriproof.json`（`veriproof/3.0`）执行零数据库、零网络独立验签（内置钉死官方根公钥，严防自签假包欺骗）：
  ```bash
  npx -y -p veriscope-mcp@3.0.0 veriscope-verify examples/sample_e01.veriproof.json --json
  ```
  统一退出码契约：**`0`** 验真通过（`VERIFIED_PASS`） · **`1`** 完整性/签名/哈希链/原文篡改或 §11 泄露（`CRYPTO_OR_INTEGRITY_FAIL`） · **`2`** 策略门槛未达标（`--min-coverage` / `--fail-on-drift`） · **`3`** 未钉死自签假公钥拦截（`UNPINNED_SELF_SIGNED_KEY`）。
- **零考题泄露实证与 23 篇野生往返耗时**：`v3.0.0` 在**不改动任何检索/棱镜/推理逻辑**的前提下叠加纯 0-Token 离线信任容器，100% 同源承接 Full-20（`20:0:0` / `dPT +11.67` / `0 VETO` / `0 SEL`，诚实披露 `E-06 -4.50`）与 OOD-3（`3:0:0` / `92.00`）双盲战绩（[评测报告](https://veriscope.cc/benchmark/madhyamaka-eval-v2-3.html)）。在 23 篇野生真实论文往返压测中达成 **23/23 双端 Exit Code `0`**，单包生成均值 **`17.54 ms`**、Python 离线验真均值 **`12.49 ms`**、Node.js 离线验真均值 **`3.17 ms`**。
- **一键接入指南**：[Claude 网页/桌面端接入](https://veriscope.cc/connect/claude) · [ChatGPT 接入](https://veriscope.cc/connect/chatgpt)
- **免登录粘贴验真台**：直接打开 [`https://veriscope.cc/verify`](https://veriscope.cc/verify) 粘贴草稿或名言，秒出绿/黄/红原典核验与可点击公开验证短链（[`/v/showcase-001`](https://veriscope.cc/v/showcase-001)）
- **写作者工具包**：即装即用的 Claude Skill（[`skills/veriscope-grounded-writing-skill-v0.1.zip`](skills/veriscope-grounded-writing-skill-v0.1.zip)）与写作提示词包（[`integrations/writing-prompts-pack.md`](integrations/writing-prompts-pack.md)）

[![MCP Standard](https://img.shields.io/badge/MCP-2.0.0-blue.svg)](https://modelcontextprotocol.io)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)
[![Zero-Config Sandbox](https://img.shields.io/badge/Sandbox-50_Canons_Offline-brightgreen.svg)](#零配置黄金离线沙盒)
[![Cognitive SSL v2](https://img.shields.io/badge/Cognitive_SSL-v2.0_Ed25519-gold.svg)](COGNITIVE_SSL_SPEC_v2.md)
[![Dual-Track Pricing](https://img.shields.io/badge/Pricing-WeChat_%7C_Alipay_%7C_Payoneer-orange.svg)](#双轨接入与定价体系)

---

> **[孪生姐妹仓库 —— 100 篇纯 Markdown 认知标准件]**  
> 如果您希望在不部署 MCP 服务的前提下，直接复制带有 256 位 SHA-256（64 位十六进制）物理散列的第一性原理决策模型、反陈词滥调禁区（Anti-Clichés）、《铸尺篇》方法论及适配 Cursor / Claude Code 的 `.cursorrules`，请访问孪生知识库仓库：[**simonxk/veriscope-the-idea-depot**](https://github.com/simonxk/veriscope-the-idea-depot)。

---

## 产品定位：全院宪章 v1.2「四位一体」原生架构

真镜既不是吃灰的静态文献库，也不是喂食塑料预制菜的聊天壳子。承接《全院宪章 v1.2》（*“浮在水面上，扎根在水里面”*），系统确立**四位一体**产品本体：

| 角色维度 | 核心隐喻与职能 | 物理与协议承载 | 解决的根本痛点 |
| :--- | :--- | :--- | :--- |
| **1. 子弹库（Ammunition Depot）** | 弹药实打实，绝不打空包弹 | 24 学科（全科 `>= 2,500`）**101,074 篇权威专论**、**943,097 条双轨书目**、**218,890 部实物原本**（`50,817` 唯一 SHA-256、`1,728` 善本古籍）、**160,000+ 确定性 `ANCHOR:` 段落钢印** | 彻底根治大模型空话连篇、张冠李戴与伪造引文 |
| **2. “艺术品”宜家（Idea IKEA）** | 博物馆级考据品味与标准化榫卯 | 统一三核解剖语法（**形式核 x 合辩争鸣 x 东方对勘**）+ 100 认知标准件 | 消除学术压迫感与毛坯原料摩擦，实现即拿即用 |
| **3. 装备车间（Modular Workshop）** | 自由拼装的乐高工作台 | **MCP 2.0 十大精锐工具** + `veriscope://` Resources + 3 套思维心法 Prompts + 对撞机 / 文明棱镜 / 万世圆桌 | 拒绝千人一面的预制长文，按需拼装专论、逆书与红队案卷 |
| **4. 思想编译器（Epistemic Compiler）** | **“吃的是篾片，拉出来的是花篮”** | `veriscope_compile_grounded_doc`（`[[VS:<entry_id>]]` 句柄展开 + `QuoteGatekeeper` 逐字守门 + Cognitive SSL v2 Ed25519 封签） | 模型只需传入轻量语义句柄（篾片），编译器在本地确定性编织书目、逐字核验引句并加盖防伪封签（花篮） |

---

## 认识论校准：《铸尺篇 v1.0》五重分野

针对通用大模型在重大价值张力前滑向**“无骨骑墙”**（“各有优劣、相辅相成”）与“熵增兑水”的结构性病理，真镜在 MCP Prompts 与评测标尺中内嵌《铸尺篇》五重认识论纪律：

1. **先验划界 vs. 无界兜售**：先声明理论的适用域与失效边界，拒绝不可证伪的万能套话；
2. **承担代价 vs. 无骨骑墙**：吃透两造死穴后在结构支点上冷峻落子，明言所承担的代价；
3. **压噪提纯 vs. 熵增兑水**：将厚重典籍劈裂为高信噪比的形式核、反方刺刀与物理真迹切片；
4. **长时段回撤 vs. 顺风叙事**：把当代命题扔进 90 度华夏古典义理与 180 度全球南方历史异质空间中反复回撤；
5. **正反形塑 vs. 闭门自洽**：以物理实存 256 位 SHA-256（64 位十六进制）原本切片和硬反例持续修正宏观骨架。

---

## 为什么选择真镜？四大核心赋能场景

### 场景 1：马克斯·韦伯原典核验（《新教伦理与资本主义精神》）
* **任务指令**：“精确引用韦伯关于资本主义精神与天职观的论述，并核验版本真伪。”
* **[FAIL] 普通大模型**：虚构第 181 页，拼凑并不存在的译文段落，无任何密码学散列凭据。
* **[PASS] 真镜 MCP（`veriscope_locate_evidence`）**：
  > **版本著录**：*The Protestant Ethic and the Spirit of Capitalism*  
  > **章节坐标**：Section 2: "The Spirit of Capitalism", Paragraph 12  
  > **256 位 SHA-256（64 位十六进制）**：`d7a8fbb5628549...3984e1`  
  > **数字凭证**：`vsk_sig:ed25519_8f0a2e...`（支持 Ed25519 密码学签名验真）

### 场景 2：凯尔森 vs. 施米特 —— 思想史两造交锋（拒绝和稀泥）
* **任务指令**：“对比汉斯·凯尔森纯粹法学与卡尔·施米特决断论关于‘例外状态’的主权之争。”
* **[FAIL] 普通大模型**：和稀泥式概括为“两人从不同角度共同丰富了德国法哲学”。
* **[PASS] 真镜 MCP（`veriscope_inspect_topography`）**：
  > 返回**形式核公理（`formal_kernel`）**、学者 Wikidata QID（`Q84322` vs. `Q57476`）以及 **3 组结构化两造交锋（`dialectical_disputes`）**，完整还原规范主义基础规范与政治决断论的不可调和张力。

### 场景 3：凯恩斯流动性陷阱边界核查（《就业、利息和货币通论》）
* **任务指令**：“核查凯恩斯流动性陷阱的制度成立边界与原著对应章节。”
* **[PASS] 真镜 MCP（`veriscope_locate_evidence` & `veriscope_verify_attestation`）**：
  > **形式公理**：LM 曲线趋于水平时的绝对流动性偏好极限边界 $\partial M / \partial r \to \infty$。  
  > **原典定位**：《通论》第 15 章第 2 节，返回 `SIGNATURE_VALID` / `HASH_MATCHED` 256 位版本散列验真状态。

### 场景 4：思想句柄编译与防篡改整稿封签
* **任务指令**：“撰写带 `[[VS:<entry_id>]]` 句柄的论证短论，自动核查全部直接引语、去重书目并封签。”
* **[PASS] 真镜 MCP（`veriscope_compile_grounded_doc`）**：
  > 自动将 `[[VS:LAW-OXF-46#c2]]`、`[[VS:VS-SOC-001]]` 展开为规范序号与双轨书目，拦截捏造句柄（`INVALID_ENTRY_REJECTED`），按 `canon_sha256` 全局合并重复引文，调用 `QuoteGatekeeper` 逐字守门，最终签发 **Cognitive SSL v2.0** 整稿防篡改尾注。

---

## MCP 2.0 协议矩阵（与 `glama.json` v3.0.0 严格对齐）

真镜 v3.0.0 全面遵循 **MCP 2.0** 规范，在 `surface="full"` 提供 **12 大精锐工具**（远端默认 `surface="frontdoor"` 严格保持 **3 工具**不膨胀）、**5 项 `veriscope://` 资源原语**、**3 套参数化 Prompts** 以及零依赖离线验真命令行 **`veriscope-verify`**。

### 1. 十二大精锐主权工具矩阵

| 标准工具名 | 只读标注 (`readOnlyHint`) | 核心输入参数 | 核心输出载荷与职责（100% 向下兼容历史别名） |
| :--- | :--- | :--- | :--- |
| `veriscope_discover_concepts` | `true` | `query`, `discipline?`, `limit?` | **立意升维与概念发现**：跨 24 学科 FTS5 BM25 + GLOB 映射口语痛点或商业提案为标准本体与四核锚点 |
| `veriscope_inspect_topography` | `true` | `concept_id`, `include_disputes?` | **魔鬼质询与两造交锋**：提取形式公理核、东方对勘、实物原典元数据及 3+ 组正反学派争鸣 |
| `veriscope_locate_evidence` | `true` | `concept_id`, `preferred_edition?` | **实证锚定**：定位 `<=300` 字合理使用 `ANCHOR:` 段落切片、256 位 SHA-256（64 位十六进制）与 Ed25519 凭证（无锚时诚实返回 `ATTESTED_METADATA_ONLY`） |
| `veriscope_verify_attestation` | `true` | `concept_id?`, `canon_sha256?`, `attestation?` | **密码学验真**：Path A 校验 256 位 SHA-256 散列；Path B 执行 Ed25519 签名、N-3 参数强绑定与 Anti-Bypass 前置熔断校验 |
| `veriscope_probe_radar` | `true` | `discipline_or_concept`, `max_depth?` | **跨学科突触雷达**：扫描 24 学科连接覆盖与本体锚点，定位跨界盲区 |
| `veriscope_epistemic_mri` | `false`（默认 0-Token） | `text`, `profile?` (`full` \| `citations_only`), `online_verify?` | **思想核磁共振与引文体检**：`full` 执行绿/黄/红三色全景体检；`citations_only` 极速查杀幻觉引文与张冠李戴（向下兼容 `veriscope_audit_citations` / `veriscope_citation_audit`） |
| `veriscope_collide_axioms` | `false`（默认 0-Token） | `concept_a`, `concept_b?`, `concepts?` | **思想对撞机**：`<10ms` 触发正交反公理高能对撞，输出同构共振、不可通约撕裂与超验命题 |
| `veriscope_refract_prism` | `false`（默认 0-Token） | `text`, `angle?` (`0`/`90`/`180`/`all`) | **文明棱镜（含防跑题门控与内生东方同宗辩难）**：沿 0/90/180 度折射，命中 7 大东方亚传统时自动切换 `INTRA_TRADITION_DIALECTIC` 同宗宿敌辩难 |
| `veriscope_origami_symposium` | `false`（默认 0-Token） | `topic`, `panelists?`, `rounds?` | **万世圆桌**：召集跨文明历代思想家围绕现代命题展开戴着 256 位 SHA-256 物理真迹手铐的辩论 |
| `veriscope_compile_grounded_doc` | `true` | `draft_text?`, `entry_ids?`, `citation_style?`, `verify_quotes?`, `include_audit_manifest?` | **思想句柄编译器**：确定性 0-Token 编译 `[[VS:<entry_id>]]` 句柄或 `entry_ids`（上限 50），执行 `QuoteGatekeeper` 守门、附加人文版 `Audit.lean` 前提清单与三态 OWRV 汇总并签发 Cognitive SSL v2 钢印 |
| `veriscope_compare_fidelity` | `true` | `draft_text`, `entry_ids?`, `strict?` | **v2.3.0 概念保真比对器（0-Token）**：对照词条 `formal_kernel`、学者归属与辩证边界输出三态裁决（`ALIGNED` / `EXTENDED_INTERPRETATION` / `DISTORTED_DRIFT`） |
| `veriscope_audit_premises` | `true` | `draft_text`, `entry_ids?` | **v2.3.0 人文版 `Audit.lean` 与三态 OWRV 审计器（0-Token）**：输出前提依赖树、跨传统张力配对、反身性代价检验与开放世界三态汇总，诚实声明库外引文而不误杀 |

### 2. MCP 2.0 `veriscope://` 资源原语（3 静态 + 2 动态模板）

- `veriscope://charter/seven-axes` — 读取《全院宪章 v1.2》七大中观张力轴与四位一体架构定义；
- `veriscope://stats/live` — 只读实时底座基线（专论数、双轨书目数、实物原本数、50 沙盒数）；
- `veriscope://disciplines/catalog` — 24 学科目录与分科统计；
- `veriscope://entry/{entry_id}` — 按词条 ID 直查三核与脱敏双轨书目；
- `veriscope://replay/{session_id}` — 读取带哈希链完整性校验的公开学术版 Session Replay JSON。

### 3. MCP 2.0 思维心法 Prompts（3 套标准化工作流）

- `meso_dialectic_audit` — 沿七大中观张力轴拆题、执行《铸尺篇》五重自检并使用 `[[VS:<entry_id>]]` 句柄落稿编译；
- `paper_preflight_pipeline` — 论文提交前体检流水线（`veriscope_epistemic_mri` -> 补齐对立盲区 -> `veriscope_compile_grounded_doc` 封签）；
- `reverse_book_workbench` — 深度写作与逆书四轴拆题、`0/90/180` 度折射、圆桌质询与编译闭环。

---

## 公开学术版 Session Replay 样板与 Madhyamaka Eval v2.3 盲测实证

### 首条免登录公开学术版 Session Replay 样板（`vsk_sess_showcase_001_algorithmic_cage`）
真镜将工具推演过程本身铸造成可公开围观的链式密码学回放（`prev_step_hash -> step_hash` + Ed25519 会话封签），让未登录、未付费的旁观者一键审阅“千钧鼎如何锻打一个命题”：
- **样板命题**：《算法铁笼与无骨共识：当大语言模型接管科层制，人类如何重建“有摩擦的理性”？》
- **6 步链式推演**：`resources/read` -> `veriscope_discover_concepts` -> `veriscope_refract_prism` -> `veriscope_collide_axioms` -> `veriscope_locate_evidence` -> `veriscope_compile_grounded_doc`
- **零杂音物理实证**：`7/7` 句柄零拦截，参考文献按 `canon_sha256` 全局去重收敛为 **8 部权威原著**（韦伯、Coleman & Shapiro、阿伦特、帕斯奎尔、欧尼尔、托克维尔、夫马进），`4/4` 直接引语通过 `QuoteGatekeeper` 逐字核验（`VERBATIM_VERIFIED`），整稿与会话均加盖 Ed25519 封签（`vsk_rcpt_28a1eae077b1a72c`）。
- **离线围观样板**：直接打开 [`showcase/showcase_replay_001_algorithmic_cage.html`](showcase/showcase_replay_001_algorithmic_cage.html) 或读取 `veriscope://replay/vsk_sess_showcase_001_algorithmic_cage`。

### Madhyamaka Eval v2.3 全量 20 题 + 域外 OOD-3 官方双盲实证（零小抄纯净 101K 底座 · `run_20261204_124526`）
在 **101,074 篇全科达标底座** 与 **零考题泄露纯净源码（`test_06_zero_eval_leakage_in_source` 同步覆盖 `concept_comparator.py` 与 `epistemic_auditor.py`）** 下，采用 **同一底模**（`MiniMax-M3`，`temperature=0.2`，纯正文字数对齐）与异构强裁判（`google/gemini-3.8-flash`，`temperature=0.0`，零弱模型降级）双向换位盲审：

| 评测指标 | Track A（裸底模） | Track B（真镜 MCP 2.3） | 净增 / 表现 |
| :--- | :---: | :---: | :---: |
| **纯思想均值（满分 85）** | `60.83` | **`72.50`** | **`+11.67`** *（较 v2.2.0 `+2.42` 跃升 `+9.25`）* |
| **总分均值（满分 100）** | `65.45` | **`86.95`** | **`+21.50`** *（较 v2.2.0 `+14.25` 跃升 `+7.25`）* |
| **全量 20 题胜负比** | `0` 胜 | **`20` 胜（`0` 平）** | **20:0:0** *（达标率 `0/20 -> 17/20` [85.0%]，门槛 `Total >= 80.0 && Pure Thought >= 68.0 && 0 VETO`；双向一致率 **`95.0%`** [19/20]；`0` VETO；`SURFACE_EASTERN_LABEL` 由 v2.2.0 `1` 清零至 `0`；`0` `ATTRIBUTION_SUSPECT`）* |
| **域外未见 3 题泛化验证（OOD-3 · `run_20261204_135541`）** | `66.67` PT / `66.83` 总分（`0/3` 达标） | **`77.00` PT / `92.00` 总分（`3/3` 达标）** | **`+10.33` 纯思想 / `+25.17` 总分（`3:0:0` 全胜，`3/3` 一致，`0` VETO，`0` 归属告警）** |
| **Session Replay 哈希链完整率** | N/A | **`23 / 23` (100%)** | 全程链式存证无断链、无篡改（均值 `4.8` 次工具调用） |

*（诚实披露残余短板：Full-20 中 `E-06` 出现唯一单题纯思想回撤 `-4.50` [`70.00 -> 65.50` PT，总分 `76.00 -> 80.50 FAIL`，`dTot +4.50`]；`E-02` [`74.50 FAIL`，`dPT +2.00`] 与 `E-12` [`77.00 FAIL`，`dPT +8.50`] 未满足 `Total >= 80.0 && Pure Thought >= 68.0 && 0 VETO` 达标门槛；Full-20 含 `2` 题 `3` 处、OOD-3 含 `1` 题 `1` 处轻微裸英文词漏出；0-Token 野生 `ConceptComparator` 在新 23 篇中检出 `3/92` 句柄失真。前代存档：v2.2.0 为 `18:1:1` / `+2.42` PT / `+14.25` 总分 / `1` 例 `SURFACE_EASTERN_LABEL` [`E-16`]；v2.1.0 为 `14:1:5`。）*

---

## 零配置黄金离线沙盒（Zero-Config Golden Sandbox）

真镜发行包内置 **50 篇跨学科经典概念离线沙盒**（`golden_sandbox_50.json`）：
- **开箱即用**：无需注册、无需 `VERISCOPE_API_KEY`，安装后即可离线跑通十大工具、资源读取、Prompt 模板、`[[VS:...]]` 句柄编译与 Ed25519 签名验真完整闭环。
- **优雅预览（Teaser Mode）**：当未配置 API Key 查询沙盒之外的长尾概念时，不报错中断推理，而是返回包含匹配书名、章节坐标与 16 位真实散列前缀的 **Cryptographic Teaser Preview**。

---

## 双轨接入与定价体系

| 方案档位 | 适用人群与场景 | 国内标准费率 (CNY) | 国际标准费率 (USD) | 包含权益与额度 |
| :--- | :--- | :--- | :--- | :--- |
| **Community Sandbox** | 开发者评测与基础体验 | **免费 (¥0)** | **Free ($0)** | 50 篇黄金经典沙盒全量解锁 + Replay 样板 + 长尾 Teaser 预览 |
| **Scholar Pro** | 个人研究者 / 博士生 / 独立学者 | **¥128 / 月** | **$19 / month** | 24 学科 100,000+ 全量网关、每月 5,000 次原典切片锚定 + Ed25519 签名 |
| **Power Credit Pack** | Agent 开发者 / 批量自动化管线 | **¥68 / 500 点数** | **$10 / 500 credits** | 按量弹性充值，无订阅过期焦虑 |
| **Enterprise / 机构版** | 智库实验室 / 律所 / 高等院校 | **¥5,000 / 年起** | **$800 / year 起** | 独立高并发配额、IP 白名单、机构联署签名密钥与 SLA 保障 |

*获取与激活 API Key：[https://veriscope.cc/pricing](https://veriscope.cc/pricing)*

---

## 快速接入指南

### 1. Claude Desktop / Claude Code / Cursor（`npx` 零依赖启动）
```json
{
  "mcpServers": {
    "veriscope": {
      "command": "npx",
      "args": ["-y", "veriscope-mcp"],
      "env": {
        "VERISCOPE_API_KEY": "vsk_live_optional_your_key_here"
      }
    }
  }
}
```

### 2. Python / `uvx` 启动
```json
{
  "mcpServers": {
    "veriscope": {
      "command": "uvx",
      "args": ["veriscope-mcp"]
    }
  }
}
```

### 3. Streamable HTTP 与本地标准客户端模板
详见 [`client_configs.example.json`](client_configs.example.json)（含 `stdio` 与带 `Mcp-Session-Id` 会话链的 Streamable HTTP 配置示例）。

---

## 学术合理使用（Fair-Use）与安全合规承诺

1. **严格只读隔离**：底层权威索引严格以 `mode=ro` 只读方式访问，公开发行包绝不修改宿主机文件系统。
2. **学术合理使用原则（<=300 字硬上限）**：本引擎定位为密码学书目索引与引文核验工具，绝不分发整本电子书文件；所有原文核验切片严格限制在命题锚点周边 **<=300 字符**。
3. **Cognitive SSL v2.0 与 N-3 参数强绑定**：凭证严格遵守 `VERISCOPE_ATTESTATION:v2:ed25519-v1:{concept_id}:{canon_sha256}:{doc_sha256}:{slice_sha16}:{timestamp}` 格式；前置 `MALFORMED_ATTESTATION` Anti-Bypass 护盾，严禁在工具参数中传递密钥（`SECURITY_AUTH_IN_ARGS_FORBIDDEN`）。
4. **F8 跨学科高熵防掏空护盾**：针对短时间内高频跨学科批量抓取行为，自动降级为**零文本证明模式（Zero-Text Proof Mode）**，仅输出坐标与散列前缀。

---

## 开源协议

MIT License. 详见 [LICENSE](LICENSE)。
