# @yuku123/z-frontend-markdown

全仓 Markdown 渲染 / 编辑的**单一真源**。

## 为什么有这个包

2026-11-02 待办（todo）能力从 z-team 迁到 z-task，随之发现 Markdown 编辑器
（`MarkdownLiveEditor`）的消费者已经跨到 z-task —— 待办详情里的「补充描述」与
「关联笔记」都要用它。

此前它住在 `z-team/_frontend/z-team-component/src/zteam/pages/workspace/components/MarkdownLiveEditor/`，
若复制一份到 z-task 就会立刻产生**两份实现漂移**（z-team 自己的
`services/api.ts` 与 `services/api/todo.ts` 就是这么漂移出来的 —— 修好一份、
另一份还坏着，谁 import 到坏的那份就复现）。

⇒ 抽成独立包，**不拷贝**。z-team 与 z-task 共同依赖。

## 导出

| 导出 | 说明 |
|---|---|
| `MarkdownLiveEditor` | 双模编辑器：`live`（vditor 即时预览）/ `source`（纯文本 + 工具栏） |
| `NoteMarkdown` | 只读渲染器：GFM + 代码高亮 + Mermaid |
| `MermaidBlock` | Mermaid 代码块渲染器 |
| `MERMAID_FLOW_TEMPLATE` / `MERMAID_SEQUENCE_TEMPLATE` | Mermaid 模板片段 |
| `isMermaidCodeBlock` / `normalizeMermaidSource` / `mermaidSourceFromCode` | Mermaid 围栏工具 |
| `ensureMermaidReady` / `renderMermaidSvg` / `renderVditorMermaidPanel` | Mermaid 运行时 |

## 用法

### 编辑器

```jsx
import {MarkdownLiveEditor} from '@yuku123/z-frontend-markdown'

<MarkdownLiveEditor
    mode="live"
    value={content}
    onChange={setContent}
    onUploadImage={uploadImage}
    onSave={saveNow}
    placeholder="支持 Markdown"
/>
```

### 只读渲染

```jsx
import {NoteMarkdown} from '@yuku123/z-frontend-markdown'

<NoteMarkdown>{markdownText}</NoteMarkdown>
```

## Props

### `MarkdownLiveEditor`

| prop | 类型 | 说明 |
|---|---|---|
| `mode` | `'live' \| 'source'` | 编辑模式 |
| `value` | `string` | 当前内容 |
| `onChange` | `(v: string) => void` | 内容变更 |
| `readOnly` | `boolean` | 只读（退化为 Markdown 渲染） |
| `onUploadImage` | `(file: File) => Promise<string>` | 图片上传（返回可访问地址） |
| `placeholder` | `string` | 占位文案 |
| `onSave` | `() => void` | Ctrl/Cmd+S 回调 |
| `toolbar` | `string[]` | live 模式的 vditor 工具栏项（不传用包内默认） |
| `sourceToolbar` | `MarkdownSourceTool[]` | 源码模式工具栏项（不传用包内默认） |
| `vditorCdn` | `string` | vditor 运行时静态资源基址（默认 `/vditor`） |
| `syncExternalValue` | `boolean` | 外部 value 变化回灌编辑器（默认 false） |
| `theme` | `MarkdownTheme` | 视觉令牌（覆盖包内内置配色 / 尺寸） |
| `className` / `style` | `string` / `CSSProperties` | 宿主附加类名 / 行内样式 |

ref 暴露：`getTextarea()` / `getLiveRoot()`。

### `theme` 视觉令牌

宿主通过 `theme` 传令牌，包内转成 `--zmd-*` CSS 变量注入容器 ——
**不需要 fork 组件源码，也不需要复制它的 CSS**。

| 令牌 | 作用 |
|---|---|
| `fontFamily` / `fontSize` / `lineHeight` / `color` / `background` | 正文排版与配色 |
| `borderColor` / `borderStrongColor` / `mutedColor` | 描边与次要文字 |
| `surfaceColor` / `surfaceAltColor` / `accentColor` | 表面色与主色 |
| `monoFontFamily` | 等宽字体 |
| `contentPadding` / `toolbarPadding` / `sourceToolbarPadding` | 内边距 |
| `toolbarItemColor` / `toolbarItemHoverColor` / `toolbarItemHoverBackground` | vditor 工具栏按钮配色 |
| `codeBackground` / `codeBlockBorderColor` / `inlineCodeBackground` / `inlineCodePadding` | 代码块与行内代码 |
| `radius` / `borderRadius` / `border` / `minHeight` | 圆角、容器描边与最小高度 |
| `h1FontSize` / `h2FontSize` / `h3FontSize` | 标题字号 |

令牌值可写 `var(--宿主自己的变量)`，与宿主设计令牌保持联动。

## 依赖

peerDependencies（由宿主提供，避免双实例）：

`antd` / `@ant-design/icons` / `react` / `react-dom` / `react-markdown` /
`remark-gfm` / `rehype-highlight` / `vditor`

## Mermaid 从哪来

Mermaid **不走 npm 依赖**，而是从宿主的 `/vditor/dist/js/mermaid/mermaid.min.js` 动态加载
（与 vditor 自带的资源目录一致），避免引入一个大依赖与 unpkg 外网请求。
宿主需保证 `/vditor` 静态目录可访问。

## 文档目录

本项目文档统一收口在 `_doc/` 下（lead 002 规范八类固定编号表，桶按需存在）:

- [`_doc/001_arch/`](_doc/001_arch/) — 架构、接口、DB schema、协议、路线图
  - [`00-overview.md`](_doc/001_arch/00-overview.md) — 总体设计（架构切分、依赖方向与已知边界）
