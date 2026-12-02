# Obsidian + Zotero + Cursor 学术写作者技能包 (Obsidian-Zotero Writer Skill)
# 版本: v2.1.0 · 适用工具: Obsidian / Zotero / Cursor / VS Code Copilot
# 目标: 将个人笔记、文献库与数字翰林院 100,152 篇学术专论、216,155 部物理存证原典无缝连接

## 一、技能定位与适用人群

本技能专为以下用户设计：
1. **Obsidian 重度用户**：拥有大量双向链接笔记，但缺乏权威学术体系对齐与跨文明张力对照；
2. **Zotero 文献管理用户**：收藏了数百篇 PDF，但在写作论文或专著时难以快速提炼核心理论内核并验真散列；
3. **Cursor / IDE 辅助写作者**：在 Markdown 环境中撰写深度长文，需要即时引用不踩雷、零幻觉的学术出厂能力。

---

## 二、Cursor / Obsidian 客户端配置 (两分钟极简接入)

### 选项 A：Remote Streamable HTTP (免安装任何 Node.js / Python 环境)
在 `.cursor/mcp.json` 或支持 Streamable HTTP 的 MCP 客户端中添加：
```json
{
  "mcpServers": {
    "veriscope-remote": {
      "url": "https://mcp.veriscope.cc/mcp",
      "headers": {
        "MCP-Protocol-Version": "2024-11-05"
      }
    }
  }
}
```

### 选项 B：Local CLI Stdio (离线与极速本地管道)
```json
{
  "mcpServers": {
    "veriscope-local": {
      "command": "npx",
      "args": ["-y", "veriscope-mcp"]
    }
  }
}
```

---

## 三、Obsidian 双链与 VeriScope 思想句柄映射规范

在撰写 Obsidian Markdown 笔记时，建议采用以下双链咬合写法：

```markdown
# 现代性与官僚铁笼的认识论张力

在探讨韦伯的科层制思想时，不仅需要考察形式合理性的法律-理性统治基础，
更需揭示其对于现代人生活世界的"意义丧失"（Loss of Meaning）困境。

- 关联条目: [[VS:VS-SOC-001]] (科层制与形式合理性)
- 对撞条目: [[VS:VS-SOC-002]] (实质理性与价值冲突)
- 权威原典: [[VS:VS-SOC-001#c1]] (Max Weber, Economy and Society, 1922)
- Zotero 引用键: @weber1978economy

> 经典论断：官僚制是人类历史上最具技术精确性、纪律性与可靠性的管理工具，
> 但它同时也是禁锢现代主体精神的硬化铁笼。
```

---

## 四、Zotero 文献考据与出厂编译工作流

1. **构思阶段 (Drafting)**：在 Obsidian 中随手写作，随时向 Agent 提问：
   - `"请使用 veriscope_discover_concepts 检索与我笔记中'形式理性'相关的权威学者与对立流派"`；
2. **对撞阶段 (Dispute Analysis)**：
   - `"调用 veriscope_collide_axioms 对撞 [[VS:VS-SOC-001]] 与 [[VS:VS-SOC-002]]，生成两派无法妥协的核心争议点"`；
3. **出厂编译 (Grounded Compilation)**：
   - 选中正文并指令：`"调用 veriscope_compile_grounded_doc 将全文所有 [[VS:...]] 句柄替换为 Chicago 脚注格式，并输出带 Cognitive SSL 256-bit SHA-256 存证的出厂文本"`；
4. **一键回放 (Session Replay Audit)**：
   - 编译完成后，复制终端或结果中的 `https://veriscope.cc/veritas/replay/<session_id>` 链接，直接粘贴在论文附录或博客文末，向导师、编辑或读者提供 100% 诚实的推导录像与原文物理散列。
