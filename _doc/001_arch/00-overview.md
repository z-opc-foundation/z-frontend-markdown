# 00 · 总体设计

> 口径截至 2026-12-24 `main`。README 的「导出 / 用法 / Props / 依赖 / Mermaid 从哪来」是逐条细节的权威位置，本文只讲**为何独立成包与导出面**。

## 1. 这仓解决什么问题

`@yuku123/z-frontend-markdown` —— 全仓 Markdown 渲染 / 编辑的**单一真源**。2026-11-02 待办能力从 z-team 迁到 z-task 时，`MarkdownLiveEditor` 的消费者已跨到 z-task；若复制一份会立刻产生两份实现漂移，因此独立成 npm 包由各消费方按包引用。

## 2. 导出面

| 导出 | 说明 |
|---|---|
| `MarkdownLiveEditor` | 双模编辑器：`live`（vditor 即时预览）/ `source`（纯文本 + 工具栏） |
| `NoteMarkdown` | 只读渲染器：GFM + 代码高亮 + Mermaid |
| `MermaidBlock` | Mermaid 代码块渲染器 |
| `MERMAID_FLOW_TEMPLATE` / `MERMAID_SEQUENCE_TEMPLATE` 等 | Mermaid 模板片段与围栏工具、运行时（`ensureMermaidReady` / `renderMermaidSvg` / `renderVditorMermaidPanel`） |

## 3. 工程形态

- npm 子包（`@yuku123/z-frontend-markdown`），TypeScript + Vite 库模式构建（`src/` 为源码、`dist/` 为产物）。
- 消费方：z-team、z-task 等（Markdown 编辑器 / 只读渲染的单一来源）。
- 依赖与 Mermaid 运行时来源见 README「依赖」「Mermaid 从哪来」两节。
