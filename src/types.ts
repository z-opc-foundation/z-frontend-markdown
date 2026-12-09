import type {CSSProperties} from 'react'
import type {MarkdownTheme} from './theme'

/** 编辑器模式：live = vditor 即时渲染，source = 纯文本 + 工具栏。 */
export type MarkdownLiveEditorMode = 'live' | 'source'

/** 兼容别名（z-team 历史上用的是 LiveEditorMode）。 */
export type LiveEditorMode = MarkdownLiveEditorMode

/** 兼容别名（z-cognition 历史上用的是 MarkdownEditorMode）。 */
export type MarkdownEditorMode = MarkdownLiveEditorMode

/** 源码模式工具栏可用项。 */
export type MarkdownSourceTool =
    | 'h1'
    | 'h2'
    | 'h3'
    | 'bold'
    | 'italic'
    | 'strike'
    | 'quote'
    | 'ul'
    | 'ol'
    | 'task'
    | 'code'
    | 'inlineCode'
    | 'link'
    | 'image'
    | 'table'
    | 'hr'
    | 'mermaid'
    | 'sequence'

export interface MarkdownLiveEditorProps {
    /** 编辑模式 */
    mode: MarkdownLiveEditorMode
    /** 当前值；受控用法下由宿主维护 */
    value?: string
    /** 内容变化回调 */
    onChange?: (value: string) => void
    /** 只读态：渲染 Markdown 预览而非编辑器 */
    readOnly?: boolean
    /** 图片上传：返回图片 URL，编辑器自动插入 markdown */
    onUploadImage?: (file: File) => Promise<string>
    /** 占位文案 */
    placeholder?: string
    /** Ctrl/⌘+S 回调 */
    onSave?: () => void
    /**
     * vditor 工具栏项（live 模式）。
     *
     * 不传则用包内默认项；宿主可删掉自己不支持的能力（如未接上传时的 `upload`）。
     */
    toolbar?: string[]
    /**
     * 源码模式工具栏项。
     *
     * 不传则用包内默认项；宿主按自己支持的能力取子集。
     */
    sourceToolbar?: MarkdownSourceTool[]
    /**
     * vditor 运行时静态资源基址（lute / i18n / 主题 / mermaid）。
     *
     * 默认 `/vditor`；站点若挂在子路径下（如 `/${VERSION}/`），
     * 宿主需传入带前缀的完整基址，否则 vditor 资源 404。
     */
    vditorCdn?: string
    /**
     * 外部 value 变化时是否回灌编辑器。
     *
     * 默认 false —— 编辑器内容由用户输入驱动；宿主异步加载正文后再 setValue 时才需要开启。
     */
    syncExternalValue?: boolean
    /** 视觉令牌：覆盖包内内置配色 / 尺寸 */
    theme?: MarkdownTheme
    /** 宿主附加类名（挂在外层容器上） */
    className?: string
    /** 宿主附加行内样式 */
    style?: CSSProperties
}

/** 编辑器实例暴露的方法。 */
export interface MarkdownLiveEditorHandle {
    /** source 模式的 textarea 节点 */
    getTextarea: () => HTMLTextAreaElement | null
    /** live 模式的 vditor 挂载容器 */
    getLiveRoot: () => HTMLDivElement | null
}
