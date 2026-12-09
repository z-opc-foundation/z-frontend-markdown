import type {CSSProperties} from 'react'

/**
 * Markdown 编辑器视觉令牌。
 *
 * 每个令牌对应包内一条 `--zmd-*` CSS 变量，宿主通过 `theme` prop 注入即可
 * 覆盖包内所有内置配色 / 尺寸 —— 不必 fork 组件，也不必改包内源码。
 */
export interface MarkdownTheme {
    /** 正文与工具栏字体 */
    fontFamily?: string
    /** 正文字号 */
    fontSize?: string
    /** 正文行高 */
    lineHeight?: string
    /** 正文颜色 */
    color?: string
    /** 容器背景 */
    background?: string
    /** 常规描边色（分隔线 / 边框） */
    borderColor?: string
    /** 强调描边色（展开态代码块） */
    borderStrongColor?: string
    /** 次要文字色（工具栏图标等） */
    mutedColor?: string
    /** 一级表面色（代码块预览底色） */
    surfaceColor?: string
    /** 二级表面色（hover 底色） */
    surfaceAltColor?: string
    /** 主色（链接 / 强调 / hover 描边） */
    accentColor?: string
    /** 等宽字体 */
    monoFontFamily?: string
    /** 正文区内边距 */
    contentPadding?: string
    /** 工具栏内边距（live 模式的 vditor 工具栏） */
    toolbarPadding?: string
    /** 源码模式工具栏内边距 */
    sourceToolbarPadding?: string
    /** vditor 工具栏按钮前景色 */
    toolbarItemColor?: string
    /** vditor 工具栏按钮 hover 前景色 */
    toolbarItemHoverColor?: string
    /** vditor 工具栏按钮 hover 背景色 */
    toolbarItemHoverBackground?: string
    /** 代码块底色 */
    codeBackground?: string
    /** 代码块描边色 */
    codeBlockBorderColor?: string
    /** 行内代码底色 */
    inlineCodeBackground?: string
    /** 行内代码内边距 */
    inlineCodePadding?: string
    /** 内部圆角（代码块 / 按钮 / 行内代码） */
    radius?: string
    /** 外层容器圆角 */
    borderRadius?: string
    /** 外层容器描边（如 `1px solid var(--line)`） */
    border?: string
    /** 外层容器最小高度 */
    minHeight?: string
    /** 一级标题字号 */
    h1FontSize?: string
    /** 二级标题字号 */
    h2FontSize?: string
    /** 三级标题字号 */
    h3FontSize?: string
}

/** 令牌 → CSS 变量名映射。 */
export const MARKDOWN_THEME_VARS: Record<keyof MarkdownTheme, string> = {
    fontFamily: '--zmd-font-family',
    fontSize: '--zmd-font-size',
    lineHeight: '--zmd-line-height',
    color: '--zmd-color',
    background: '--zmd-background',
    borderColor: '--zmd-border-color',
    borderStrongColor: '--zmd-border-strong-color',
    mutedColor: '--zmd-muted-color',
    surfaceColor: '--zmd-surface-color',
    surfaceAltColor: '--zmd-surface-alt-color',
    accentColor: '--zmd-accent-color',
    monoFontFamily: '--zmd-mono-font-family',
    contentPadding: '--zmd-content-padding',
    toolbarPadding: '--zmd-toolbar-padding',
    sourceToolbarPadding: '--zmd-source-toolbar-padding',
    toolbarItemColor: '--zmd-toolbar-item-color',
    toolbarItemHoverColor: '--zmd-toolbar-item-hover-color',
    toolbarItemHoverBackground: '--zmd-toolbar-item-hover-background',
    codeBackground: '--zmd-code-background',
    codeBlockBorderColor: '--zmd-code-block-border-color',
    inlineCodeBackground: '--zmd-inline-code-background',
    inlineCodePadding: '--zmd-inline-code-padding',
    radius: '--zmd-radius',
    borderRadius: '--zmd-border-radius',
    border: '--zmd-border',
    minHeight: '--zmd-min-height',
    h1FontSize: '--zmd-h1-font-size',
    h2FontSize: '--zmd-h2-font-size',
    h3FontSize: '--zmd-h3-font-size',
}

/**
 * 把 theme 令牌转成可直接挂到容器的 CSS 变量表。
 *
 * 未传入的令牌不出现在结果里 —— 包内 CSS 变量自带默认值，宿主只覆盖关心的部分。
 */
export function themeToCssVars(theme?: MarkdownTheme): CSSProperties | undefined {
    if (!theme) return undefined
    const vars: Record<string, string> = {}
    for (const key of Object.keys(MARKDOWN_THEME_VARS) as Array<keyof MarkdownTheme>) {
        const value = theme[key]
        if (value !== undefined && value !== null && value !== '') {
            vars[MARKDOWN_THEME_VARS[key]] = value
        }
    }
    return Object.keys(vars).length ? (vars as CSSProperties) : undefined
}
