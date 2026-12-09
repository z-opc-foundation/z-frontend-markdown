import {
    BoldOutlined,
    CheckSquareOutlined,
    CodeOutlined,
    ConsoleSqlOutlined,
    ItalicOutlined,
    LinkOutlined,
    OrderedListOutlined,
    PictureOutlined,
    StrikethroughOutlined,
    TableOutlined,
    UnorderedListOutlined,
} from '@ant-design/icons'
import {Button, Empty, message, Tooltip} from 'antd'
import {forwardRef, Fragment, useCallback, useEffect, useImperativeHandle, useRef} from 'react'
import Vditor from 'vditor'
import 'vditor/dist/index.css'
import styles from './index.module.css'
import {renderVditorMermaidPanel} from './mermaidRuntime'
import {MERMAID_FLOW_TEMPLATE, MERMAID_SEQUENCE_TEMPLATE} from './mermaidUtils'
import {NoteMarkdown} from './NoteMarkdown'
import {themeToCssVars} from '../theme'
import type {MarkdownLiveEditorHandle, MarkdownLiveEditorProps, MarkdownSourceTool} from '../types'

/** 编辑器模式：live = vditor 即时渲染，source = 纯文本 + 工具栏。 */
export const LIVE_EDITOR_MODES = ['live', 'source'] as const

const LIVE_TOOLBAR = [
    'headings',
    'bold',
    'italic',
    'strike',
    '|',
    'quote',
    'list',
    'ordered-list',
    'check',
    '|',
    'code',
    'inline-code',
    'link',
    'upload',
    'table',
    'line',
    '|',
    'undo',
    'redo',
]

const MERMAID_TEMPLATE = MERMAID_FLOW_TEMPLATE

/** 源码模式工具栏默认项（宿主可传 sourceToolbar 取子集）。 */
const DEFAULT_SOURCE_TOOLBAR: MarkdownSourceTool[] = [
    'h1',
    'h2',
    'h3',
    'bold',
    'italic',
    'strike',
    'quote',
    'ul',
    'ol',
    'task',
    'code',
    'inlineCode',
    'link',
    'image',
    'table',
    'hr',
    'mermaid',
    'sequence',
]

/** 源码模式工具栏分组，组间插入分隔线。 */
const SOURCE_TOOL_GROUPS: MarkdownSourceTool[][] = [
    ['h1', 'h2', 'h3'],
    ['bold', 'italic', 'strike'],
    ['quote', 'ul', 'ol', 'task'],
    ['code', 'inlineCode', 'link', 'image'],
    ['table', 'hr', 'mermaid', 'sequence'],
]

/**
 * vditor 静态资源基址兜底。
 *
 * publicPath 是 umi 注入的全局；本项目已迁 vite，全仓无任何赋值点，
 * 运行时恒为 undefined ⇒ 实际就是 "/vditor"。宿主可显式传 `vditorCdn` 覆盖。
 */
function defaultVditorCdn(): string {
    const p = (typeof window !== 'undefined' && window.publicPath) || '/'
    return `${String(p).replace(/\/$/, '')}/vditor`
}

interface EditResult {
    content: string
    selectFrom: number
    selectTo: number
}

function wrapSelection(value: string, start: number, end: number, before: string, after: string, placeholder: string): EditResult {
    const selected = value.slice(start, end) || placeholder
    const inserted = before + selected + after
    return {
        content: value.slice(0, start) + inserted + value.slice(end),
        selectFrom: start + before.length,
        selectTo: start + before.length + selected.length,
    }
}

function prefixLines(value: string, start: number, end: number, prefix: string): EditResult {
    const before = value.slice(0, start)
    const lineStart = before.lastIndexOf('\n') + 1
    const segment = value.slice(lineStart, end)
    const replaced = segment
        .split('\n')
        .map((l) => (l.startsWith(prefix) ? l.slice(prefix.length) : prefix + l))
        .join('\n')
    return {
        content: value.slice(0, lineStart) + replaced + value.slice(end),
        selectFrom: lineStart,
        selectTo: lineStart + replaced.length,
    }
}

function insertText(value: string, start: number, end: number, text: string): EditResult {
    return {
        content: value.slice(0, start) + text + value.slice(end),
        selectFrom: start,
        selectTo: start + text.length,
    }
}

function isImageUrl(text: string): boolean {
    return /^https?:\/\/.+\.(png|jpg|jpeg|gif|webp|svg|bmp|ico)(\?.*)?$/i.test(text)
}

/**
 * 卸载期销毁 vditor **必须吞异常**。
 *
 * 背景（2026-10-21 个人模式全量交互测试实测）：vditor 实例没建完时
 * （CDN 的 i18n 脚本 404、初始化被 Tab 切换打断等），
 * `vditor.destroy()` 会抛
 * `TypeError: Cannot read properties of undefined (reading 'element')`。
 * 这是**卸载期**抛的 ⇒ React 会把整棵树替换成错误页 ⇒
 * 「个人笔记 → 工作待办」一切换，整个个人工作台直接崩。
 *
 * 卸载清理期的异常没有补救价值（组件本来就要消失），只能吞掉。
 */
function safeDestroyVditor(box: {current: Vditor | null} | null | undefined): void {
    if (!box?.current) return
    try {
        box.current.destroy()
    } catch {
        /* 实例没建完，编辑器随 DOM 一起消失即可 */
    }
}

/**
 * Markdown 双模编辑器（vditor 即时预览 + 源码模式）。
 *
 * 全仓 Markdown 编辑的**单一真源**（@yuku123/z-frontend-markdown）。
 */
export const MarkdownLiveEditor = forwardRef<MarkdownLiveEditorHandle, MarkdownLiveEditorProps>(
    function MarkdownLiveEditor(
        {
            mode,
            value,
            onChange,
            readOnly = false,
            onUploadImage,
            placeholder = '在此输入 Markdown，支持工具栏 / 快捷键 / 粘贴或拖拽图片…',
            onSave,
            toolbar,
            sourceToolbar,
            vditorCdn,
            syncExternalValue = false,
            theme,
            className,
            style,
        },
        ref,
    ) {
        const wrapRef = useRef<HTMLDivElement>(null)
        const liveHostRef = useRef<HTMLDivElement>(null)
        const textareaRef = useRef<HTMLTextAreaElement>(null)
        const fileInputRef = useRef<HTMLInputElement>(null)
        const vditorRef = useRef<Vditor | null>(null)
        const readyRef = useRef(false)
        const onChangeRef = useRef(onChange)
        const onSaveRef = useRef(onSave)
        const onUploadImageRef = useRef(onUploadImage)
        const valueRef = useRef(value)

        useEffect(() => {
            onChangeRef.current = onChange
        }, [onChange])
        useEffect(() => {
            onSaveRef.current = onSave
        }, [onSave])
        useEffect(() => {
            onUploadImageRef.current = onUploadImage
        }, [onUploadImage])
        useEffect(() => {
            valueRef.current = value
        }, [value])

        useImperativeHandle(ref, () => ({
            getTextarea: () => textareaRef.current,
            getLiveRoot: () => liveHostRef.current,
        }))

        const emitChange = useCallback((next: string) => {
            valueRef.current = next
            onChangeRef.current?.(next)
        }, [])

        const cdn = vditorCdn || defaultVditorCdn()

        useEffect(() => {
            if (readOnly || mode !== 'live') return
            const host = liveHostRef.current
            if (!host) return

            let destroyed = false
            const box = {current: null as Vditor | null}

            /**
             * ⚠ **每次挂载都用一个专属子容器**，不要让 vditor 直接挂到 `host` 上。
             *
             * 原因（2026-11-02 实测：整块编辑器空白、且控制台一条错都没有）：
             * vditor 的初始化是**异步**的（要先把 lute 解析器 fetch 回来才建 DOM），
             * 而 React `StrictMode`（开发模式 + 主壳生产入口都开了）会把 effect
             * 跑成 **挂载 → 清理 → 再挂载**：
             *   ① 第一次挂载：`new Vditor(host)` 开始异步 init（还没建 DOM）；
             *   ② 立刻清理：`destroy()` 排队；
             *   ③ 第二次挂载：`new Vditor(host)` 又挂到**同一个 host**；
             *   ④ ① 的 destroy 此时才真正执行 —— 把 host 里**第二次挂载刚建好的 DOM
             *      一起清空** ⇒ 编辑器永远空白。
             * 因为不抛异常，只有"空白 + 无报错"，极难定位。
             *
             * 专属子容器把这个竞态关进笼子：destroy 只可能清掉**自己那个** div，
             * 新的挂载永远是全新节点，互不干扰。
             */
            const mountEl = document.createElement('div')
            mountEl.style.height = '100%'
            mountEl.className = 'zmd-editor-mount'
            host.appendChild(mountEl)

            const insertImageMd = (url: string) => {
                const md = `\n![](${url})\n`
                box.current?.insertValue(md)
            }

            const uploadFiles = async (files: File[]) => {
                const upload = onUploadImageRef.current
                if (!upload) return '未配置图片上传'
                const images = files.filter((f) => f.type.startsWith('image/'))
                if (images.length === 0) return '仅支持上传图片'
                const hide = message.loading('上传图片中...', 0)
                try {
                    for (const file of images) {
                        const url = await upload(file)
                        if (url) insertImageMd(url)
                    }
                    return null
                } catch {
                    return '图片上传失败'
                } finally {
                    hide()
                }
            }

            box.current = new Vditor(mountEl, {
                cdn,
                mode: 'ir',
                value: valueRef.current ?? '',
                height: '100%',
                lang: 'zh_CN',
                icon: 'ant',
                placeholder,
                cache: {enable: false},
                toolbar: toolbar ?? LIVE_TOOLBAR,
                toolbarConfig: {pin: true},
                hint: {emoji: {}},
                // maxWidth 默认 800 会居中留白；设大后左右只剩最小 padding，铺满可用宽度
                preview: {
                    maxWidth: 9999,
                    hljs: {enable: true, lineNumber: false, style: 'github'},
                    math: {engine: 'KaTeX', inlineDigit: false},
                    // 代码块默认渲染高亮预览；点进块内才编辑源码（配合 CSS 互斥显示）
                    //
                    // ⚠ vditor 4 运行时读的是 options.preview.markdown.codeBlockPreview
                    // （见 vditor/src/index.ts:561 与 previewRender.ts:66），
                    // 顶层 `markdown: {...}` 那份从未生效 —— 别挪回顶层。
                    markdown: {
                        codeBlockPreview: true,
                        mathBlockPreview: true,
                    },
                },
                customRenders: [
                    {
                        language: 'sequenceDiagram',
                        render: (el) => {
                            void renderVditorMermaidPanel(el, 'sequenceDiagram', cdn)
                        },
                    },
                    {
                        language: 'sequence',
                        render: (el) => {
                            void renderVditorMermaidPanel(el, 'sequence', cdn)
                        },
                    },
                ],
                after: () => {
                    if (destroyed) {
                        safeDestroyVditor(box)
                        return
                    }
                    readyRef.current = true
                    // vditor 初始化是异步的：外部正文可能晚于实例就绪才到达，
                    // 此时上面的 value 同步 effect 已经错过 ⇒ 补一次。
                    if (syncExternalValue && valueRef.current !== undefined) {
                        const current = box.current?.getValue()
                        if (typeof current === 'string' && current !== valueRef.current) {
                            box.current?.setValue(valueRef.current)
                        }
                    }
                },
                input: (val) => {
                    if (!readyRef.current) return
                    emitChange(val)
                },
                keydown: (event) => {
                    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
                        event.preventDefault()
                        void onSaveRef.current?.()
                    }
                },
                upload: {
                    accept: 'image/*',
                    multiple: true,
                    filename: (name) => name,
                    // vditor 的声明写成 `Promise<string> | Promise<null>`（而非 `Promise<string|null>`），
                    // 运行时只判断 resolve 出来的值是不是 string，是则当错误提示弹出。
                    handler: (files) => uploadFiles(files) as Promise<string> | Promise<null>,
                },
            })
            vditorRef.current = box.current

            const onKeyDown = (e: KeyboardEvent) => {
                if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
                    e.preventDefault()
                    void onSaveRef.current?.()
                }
            }
            host.addEventListener('keydown', onKeyDown)

            return () => {
                destroyed = true
                readyRef.current = false
                host.removeEventListener('keydown', onKeyDown)
                safeDestroyVditor(box)
                // 只拆自己那份容器：即便 destroy 迟到，也污染不到下一次挂载的新节点
                mountEl.remove()
                vditorRef.current = null
            }
        }, [mode, readOnly, placeholder, emitChange, cdn, syncExternalValue])

        /**
         * 外部 value 回灌。
         *
         * 宿主异步加载正文后再 setValue 时，vditor 内部仍是旧内容 —— 这里对齐。
         * 默认关闭：受控场景（宿主每次 onChange 都回写 value）不需要它，
         * 开启反而可能在 vditor 与宿主之间来回抖动。
         */
        useEffect(() => {
            if (!syncExternalValue) return
            const vd = vditorRef.current
            if (!vd || !readyRef.current || value === undefined) return
            const current = vd.getValue()
            if (typeof current === 'string' && current !== value) {
                vd.setValue(value)
            }
        }, [value, syncExternalValue])

        const applyEdit = useCallback(
            (result: EditResult) => {
                emitChange(result.content)
                const ta = textareaRef.current
                if (ta) {
                    requestAnimationFrame(() => {
                        ta.focus()
                        ta.setSelectionRange(result.selectFrom, result.selectTo)
                    })
                }
            },
            [emitChange],
        )

        const runWrap = useCallback(
            (before: string, after: string, placeholderText: string) => {
                const ta = textareaRef.current
                if (!ta) return
                applyEdit(wrapSelection(ta.value, ta.selectionStart, ta.selectionEnd, before, after, placeholderText))
            },
            [applyEdit],
        )

        const runPrefix = useCallback(
            (prefix: string) => {
                const ta = textareaRef.current
                if (!ta) return
                applyEdit(prefixLines(ta.value, ta.selectionStart, ta.selectionEnd, prefix))
            },
            [applyEdit],
        )

        const runInsert = useCallback(
            (text: string) => {
                const ta = textareaRef.current
                if (!ta) return
                applyEdit(insertText(ta.value, ta.selectionStart, ta.selectionEnd, text))
            },
            [applyEdit],
        )

        const handleImageFile = useCallback(
            async (file: File) => {
                const upload = onUploadImageRef.current
                if (!upload) return
                const ta = textareaRef.current
                const start = ta?.selectionStart ?? valueRef.current?.length ?? 0
                const end = ta?.selectionEnd ?? valueRef.current?.length ?? 0
                const hide = message.loading('上传图片中...', 0)
                try {
                    const url = await upload(file)
                    const md = `\n![](${url})\n`
                    const current = valueRef.current ?? ''
                    const next = current.slice(0, start) + md + current.slice(end)
                    emitChange(next)
                    requestAnimationFrame(() => {
                        if (ta) {
                            const pos = start + md.length
                            ta.focus()
                            ta.setSelectionRange(pos, pos)
                        }
                    })
                } catch {
                    message.error('图片上传失败')
                } finally {
                    hide()
                }
            },
            [emitChange],
        )

        const handlePaste = useCallback(
            async (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
                const items = e.clipboardData?.items
                if (!items) return
                const imageFiles: File[] = []
                for (let i = 0; i < items.length; i++) {
                    const it = items[i]
                    if (it.kind === 'file' && it.type.startsWith('image/')) {
                        const f = it.getAsFile()
                        if (f) imageFiles.push(f)
                    }
                }
                if (imageFiles.length > 0) {
                    e.preventDefault()
                    for (const f of imageFiles) {
                        await handleImageFile(f)
                    }
                    return
                }
                const text = e.clipboardData.getData('text/plain')?.trim()
                if (text && isImageUrl(text)) {
                    e.preventDefault()
                    const ta = e.currentTarget
                    const start = ta.selectionStart
                    const end = ta.selectionEnd
                    const md = `\n![](${text})\n`
                    const current = valueRef.current ?? ''
                    const next = current.slice(0, start) + md + current.slice(end)
                    emitChange(next)
                    requestAnimationFrame(() => {
                        const pos = start + md.length
                        ta.focus()
                        ta.setSelectionRange(pos, pos)
                    })
                }
            },
            [emitChange, handleImageFile],
        )

        const handleTextareaDrop = useCallback(
            (e: React.DragEvent<HTMLTextAreaElement>) => {
                const files = e.dataTransfer?.files
                if (!files || files.length === 0) return
                const images = Array.from(files).filter((f) => f.type.startsWith('image/'))
                if (images.length === 0) return
                e.preventDefault()
                for (const f of images) {
                    void handleImageFile(f)
                }
            },
            [handleImageFile],
        )

        const handleKeyDown = useCallback(
            (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
                const ta = e.currentTarget
                const mod = e.ctrlKey || e.metaKey
                if (e.key === 'Tab') {
                    e.preventDefault()
                    const s = ta.selectionStart
                    const en = ta.selectionEnd
                    if (e.shiftKey) {
                        const before = ta.value.slice(0, s)
                        const lineStart = before.lastIndexOf('\n') + 1
                        const seg = ta.value.slice(lineStart, en)
                        const replaced = seg
                            .split('\n')
                            .map((l) => (l.startsWith('  ') ? l.slice(2) : l.replace(/^ /, '')))
                            .join('\n')
                        applyEdit({
                            content: ta.value.slice(0, lineStart) + replaced + ta.value.slice(en),
                            selectFrom: lineStart,
                            selectTo: lineStart + replaced.length,
                        })
                    } else {
                        applyEdit(insertText(ta.value, s, en, '  '))
                    }
                    return
                }
                if (mod && !e.shiftKey && e.key.toLowerCase() === 'b') {
                    e.preventDefault()
                    runWrap('**', '**', '加粗')
                } else if (mod && !e.shiftKey && e.key.toLowerCase() === 'i') {
                    e.preventDefault()
                    runWrap('*', '*', '斜体')
                } else if (mod && !e.shiftKey && e.key.toLowerCase() === 'k') {
                    e.preventDefault()
                    runWrap('[', '](url)', '链接文本')
                } else if (mod && e.key.toLowerCase() === 's') {
                    e.preventDefault()
                    void onSaveRef.current?.()
                }
            },
            [applyEdit, runWrap],
        )

        /** 工具栏按钮：纯图标走 icon 槽，纯文本走 children（混用会触发 antd 告警）。 */
        const toolbarBtn = (
            key: string,
            title: string,
            onClick: () => void,
            content: React.ReactNode,
            isIcon = false,
        ) => (
            <Tooltip key={key} title={title}>
                <Button
                    size="small"
                    type="text"
                    className={styles.mdBtn}
                    icon={isIcon ? content : undefined}
                    onClick={onClick}
                >
                    {isIcon ? null : content}
                </Button>
            </Tooltip>
        )

        /** 源码模式工具栏项定义；宿主用 sourceToolbar 决定启用哪些。 */
        const sourceTools: Record<MarkdownSourceTool, () => React.ReactNode> = {
            h1: () => toolbarBtn('h1', '一级标题', () => runPrefix('# '), 'H1'),
            h2: () => toolbarBtn('h2', '二级标题', () => runPrefix('## '), 'H2'),
            h3: () => toolbarBtn('h3', '三级标题', () => runPrefix('### '), 'H3'),
            bold: () => toolbarBtn('bold', '加粗 Ctrl+B', () => runWrap('**', '**', '加粗'), <BoldOutlined/>, true),
            italic: () => toolbarBtn('italic', '斜体 Ctrl+I', () => runWrap('*', '*', '斜体'), <ItalicOutlined/>, true),
            strike: () => toolbarBtn('strike', '删除线', () => runWrap('~~', '~~', '删除线'), <StrikethroughOutlined/>, true),
            quote: () => toolbarBtn('quote', '引用', () => runPrefix('> '), '❝'),
            ul: () => toolbarBtn('ul', '无序列表', () => runPrefix('- '), <UnorderedListOutlined/>, true),
            ol: () => toolbarBtn('ol', '有序列表', () => runPrefix('1. '), <OrderedListOutlined/>, true),
            task: () => toolbarBtn('task', '任务列表', () => runPrefix('- [ ] '), <CheckSquareOutlined/>, true),
            code: () => toolbarBtn('code', '代码块', () => runWrap('```ts\n', '\n```', 'code'), <CodeOutlined/>, true),
            inlineCode: () =>
                toolbarBtn('inlineCode', '行内代码', () => runWrap('`', '`', 'code'), <ConsoleSqlOutlined/>, true),
            link: () => toolbarBtn('link', '链接 Ctrl+K', () => runWrap('[', '](url)', '链接文本'), <LinkOutlined/>, true),
            image: () =>
                toolbarBtn('image', '图片（可粘贴/拖拽）', () => fileInputRef.current?.click(), <PictureOutlined/>, true),
            table: () =>
                toolbarBtn('table', '表格', () => runInsert('\n| 列1 | 列2 | 列3 |\n| --- | --- | --- |\n| | | |\n'), <TableOutlined/>, true),
            hr: () => toolbarBtn('hr', '分割线', () => runInsert('\n---\n'), '—'),
            mermaid: () => toolbarBtn('mermaid', 'Mermaid 流程图', () => runInsert(MERMAID_TEMPLATE), 'M'),
            sequence: () => toolbarBtn('sequence', 'Mermaid 时序图', () => runInsert(MERMAID_SEQUENCE_TEMPLATE), 'Seq'),
        }
        const enabledSourceTools = sourceToolbar ?? DEFAULT_SOURCE_TOOLBAR

        const themeVars = themeToCssVars(theme)
        const rootStyle = themeVars ? {...themeVars, ...style} : style

        if (readOnly) {
            return (
                <div ref={wrapRef} className={[styles.wrap, className].filter(Boolean).join(' ')} style={rootStyle}>
                    <div ref={liveHostRef} className={styles.preview}>
                        {value ? (
                            <NoteMarkdown>{value}</NoteMarkdown>
                        ) : (
                            <Empty description="暂无内容" image={Empty.PRESENTED_IMAGE_SIMPLE}/>
                        )}
                    </div>
                </div>
            )
        }

        return (
            <div ref={wrapRef} className={[styles.wrap, className].filter(Boolean).join(' ')} style={rootStyle}>
                {mode === 'live' ? (
                    <div ref={liveHostRef} className={styles.live}/>
                ) : (
                    <>
                        <div className={styles.mdToolbar}>
                            {SOURCE_TOOL_GROUPS.map((group) => group.filter((key) => enabledSourceTools.includes(key)))
                                .filter((items) => items.length)
                                .map((items, gi) => (
                                    <Fragment key={items.join('-')}>
                                        {gi > 0 && <span className={styles.mdSep}/>}
                                        {items.map((key) => (
                                            <span key={key}>{sourceTools[key]()}</span>
                                        ))}
                                    </Fragment>
                                ))}
                        </div>
                        <textarea
                            ref={textareaRef}
                            className={styles.textarea}
                            value={value ?? ''}
                            onChange={(e) => emitChange(e.target.value)}
                            onKeyDown={handleKeyDown}
                            onPaste={handlePaste}
                            onDrop={handleTextareaDrop}
                            onDragOver={(e) => e.preventDefault()}
                            placeholder={placeholder}
                            spellCheck={false}
                        />
                        <input
                            ref={fileInputRef}
                            type="file"
                            accept="image/*"
                            style={{display: 'none'}}
                            onChange={(e) => {
                                const f = e.target.files?.[0]
                                if (f) void handleImageFile(f)
                                e.target.value = ''
                            }}
                        />
                    </>
                )}
            </div>
        )
    },
)

export default MarkdownLiveEditor
