import {useEffect, useRef, useState} from 'react'
import styles from './index.module.css'
import {renderMermaidSvg} from './mermaidRuntime'

export interface MermaidBlockProps {
    /** mermaid 源码 */
    code?: string | null
    /** 围栏语言（mermaid / sequenceDiagram / sequence） */
    lang?: string | null
    /** mermaid 运行时静态资源基址 */
    cdn?: string
}

/**
 * Mermaid 代码块渲染器。
 *
 * 渲染失败时不吞错误 —— 显示错误面板 + 原始源码，让作者能直接看到问题。
 */
export function MermaidBlock({code, lang, cdn}: MermaidBlockProps) {
    const hostRef = useRef<HTMLDivElement>(null)
    const [error, setError] = useState<string | null>(null)

    useEffect(() => {
        let cancelled = false
        const trimmed = String(code ?? '').trim()
        if (!trimmed) {
            setError(null)
            if (hostRef.current) hostRef.current.innerHTML = ''
            return
        }
        setError(null)
        void renderMermaidSvg(code, lang, cdn)
            .then((svg) => {
                if (cancelled || !hostRef.current) return
                hostRef.current.innerHTML = svg
            })
            .catch((e) => {
                if (cancelled) return
                setError(e instanceof Error ? e.message : 'Mermaid 渲染失败')
                if (hostRef.current) hostRef.current.innerHTML = ''
            })
        return () => {
            cancelled = true
        }
    }, [code, lang, cdn])

    if (error) {
        return (
            <div className={styles.mermaidError}>
                <div className={styles.mermaidErrorTitle}>Mermaid 渲染失败</div>
                <pre className={styles.mermaidErrorMsg}>{error}</pre>
                <pre className={styles.mermaidSource}>{code}</pre>
            </div>
        )
    }

    return <div ref={hostRef} className={styles.mermaid}/>
}
