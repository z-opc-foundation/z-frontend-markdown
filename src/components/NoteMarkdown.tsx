import ReactMarkdown, {type Components, type Options} from 'react-markdown'
import rehypeHighlight from 'rehype-highlight'
import remarkGfm from 'remark-gfm'
import {MermaidBlock} from './MermaidBlock'
import {isMermaidCodeBlock} from './mermaidUtils'

/** 从 react-markdown 的 children 里递归抽出纯文本（代码块内容）。 */
function extractCodeText(children: unknown): string {
    if (typeof children === 'string') return children.replace(/\n$/, '')
    if (Array.isArray(children)) {
        return children.map((c) => extractCodeText(c)).join('')
    }
    if (children && typeof children === 'object' && 'props' in children) {
        const props = (children as {props?: {children?: unknown}}).props
        return extractCodeText(props?.children ?? '')
    }
    return String(children ?? '').replace(/\n$/, '')
}

export const noteMarkdownComponents: Components = {
    pre({children}) {
        return <pre>{children}</pre>
    },
    code({className, children, ...props}) {
        const text = extractCodeText(children)
        // react-markdown v9+ 移除了 code 组件的 `inline` prop，
        // 改为用 className 是否含 language-* 区分块级/行内。
        if (isMermaidCodeBlock(className)) {
            const langMatch = className?.match(/\blanguage-([\w-]+)/i)
            return <MermaidBlock code={text} lang={langMatch?.[1]}/>
        }
        return (
            <code className={className} {...props}>
                {children}
            </code>
        )
    },
}

/**
 * rehype-highlight 的白名单：`plainText` 里的语言**不做高亮**。
 *
 * mermaid 围栏必须排除 —— 高亮器会把源码拆成 token，Mermaid 解析器就认不出了。
 */
const rehypePlugins: NonNullable<Options['rehypePlugins']> = [
    [
        rehypeHighlight,
        {
            plainText: ['mermaid', 'sequenceDiagram', 'sequencediagram', 'sequence'],
        },
    ],
]

export interface NoteMarkdownProps {
    /** markdown 正文 */
    children?: string
    /** 宿主附加类名 */
    className?: string
}

/**
 * Markdown 只读渲染器：GFM + 代码高亮 + Mermaid。
 *
 * 全仓 Markdown 渲染的**单一真源**（@yuku123/z-frontend-markdown）。
 */
export function NoteMarkdown({children, className}: NoteMarkdownProps) {
    return (
        <div className={className}>
            <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={rehypePlugins} components={noteMarkdownComponents}>
                {children}
            </ReactMarkdown>
        </div>
    )
}
