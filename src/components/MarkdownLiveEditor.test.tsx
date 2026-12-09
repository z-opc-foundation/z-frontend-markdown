import {cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react'
import {afterEach, describe, expect, it, vi} from 'vitest'
import {MarkdownLiveEditor} from './MarkdownLiveEditor'

const vditorMock = vi.hoisted(() => {
    const instances: Array<{
        options: Record<string, unknown>
        value: string
        destroyed: boolean
        getValue: () => string
        setValue: (next: string) => void
        destroy: () => void
    }> = []
    return {instances}
})

vi.mock('vditor', () => {
    class MockVditor {
        options: Record<string, unknown>
        value: string
        destroyed = false

        constructor(_element: HTMLElement, options: Record<string, unknown>) {
            this.options = options
            this.value = String(options.value ?? '')
            vditorMock.instances.push(this)
            queueMicrotask(() => {
                ;(options.after as (() => void) | undefined)?.()
            })
        }

        getValue() {
            return this.value
        }

        setValue(next: string) {
            this.value = next
        }

        destroy() {
            this.destroyed = true
        }
    }
    return {default: MockVditor}
})

afterEach(() => {
    cleanup()
    vditorMock.instances.length = 0
})

describe('MarkdownLiveEditor', () => {
    it('源码模式渲染正文并回传输入', () => {
        const onChange = vi.fn()
        render(<MarkdownLiveEditor mode="source" value={'# 标题\n'} onChange={onChange}/>)

        const textarea = screen.getByRole('textbox') as HTMLTextAreaElement
        expect(textarea.value).toBe('# 标题\n')

        fireEvent.change(textarea, {target: {value: '# 新标题\n'}})
        expect(onChange).toHaveBeenCalledWith('# 新标题\n')
    })

    it('源码模式工具栏把选中文本包成加粗', () => {
        const onChange = vi.fn()
        render(<MarkdownLiveEditor mode="source" value="abcd" onChange={onChange}/>)

        const textarea = screen.getByRole('textbox') as HTMLTextAreaElement
        textarea.setSelectionRange(0, 2)
        fireEvent.click(screen.getByRole('button', {name: 'bold'}))

        expect(onChange).toHaveBeenCalledWith('**ab**cd')
    })

    it('sourceToolbar 只渲染宿主指定的工具项', () => {
        render(<MarkdownLiveEditor mode="source" value="x" sourceToolbar={['h1', 'bold']}/>)

        expect(screen.getByRole('button', {name: 'bold'})).toBeInTheDocument()
        expect(screen.queryByRole('button', {name: 'italic'})).toBeNull()
        expect(screen.queryByRole('button', {name: 'table'})).toBeNull()
    })

    it('live 模式挂载 Vditor 并把编辑器输入回传', async () => {
        const onChange = vi.fn()
        render(<MarkdownLiveEditor mode="live" value="初始正文" onChange={onChange}/>)

        await waitFor(() => expect(vditorMock.instances).toHaveLength(1))
        const instance = vditorMock.instances[0]
        expect(instance.options.value).toBe('初始正文')
        expect(instance.options.mode).toBe('ir')

        const input = instance.options.input as (next: string) => void
        await waitFor(() => expect(typeof input).toBe('function'))
        input('改后的正文')
        expect(onChange).toHaveBeenCalledWith('改后的正文')
    })

    it('theme 令牌转成 CSS 变量挂到容器上', () => {
        render(
            <MarkdownLiveEditor
                mode="source"
                value="x"
                theme={{accentColor: '#003cab', borderRadius: '8px'}}
                className="host-cls"
            />,
        )

        const wrap = document.querySelector('.host-cls') as HTMLElement
        expect(wrap.style.getPropertyValue('--zmd-accent-color')).toBe('#003cab')
        expect(wrap.style.getPropertyValue('--zmd-border-radius')).toBe('8px')
    })
})
