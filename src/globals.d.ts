/**
 * 运行时全局声明。
 *
 * - `publicPath`：umi 时代注入的全局资源基址；本项目已迁 vite，全仓无赋值点，
 *   保留声明是为了将来真有注入点时不用改类型。
 * - `mermaid`：vditor 自带的 Mermaid 运行时，按需从 CDN 脚本注入。
 */
interface MermaidApi {
    initialize: (config: Record<string, unknown>) => void
    render: (id: string, source: string) => Promise<{svg: string}>
}

declare global {
    interface Window {
        publicPath?: string
        mermaid?: MermaidApi
    }
}

export {}
