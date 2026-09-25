import { describe, it, expect, beforeEach } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { useTemplateStore } from './template'
import { defaultTemplate } from '@/assets/templates/presets'

describe('useTemplateStore', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('availableImageCounts 为升序的 2-9', () => {
    const store = useTemplateStore()
    expect(store.availableImageCounts).toEqual([2, 3, 4, 5, 6, 7, 8, 9])
  })

  it('不包含 1 张图片选项', () => {
    const store = useTemplateStore()
    expect(store.availableImageCounts).not.toContain(1)
  })

  it('初始化时自动选中默认模板', () => {
    const store = useTemplateStore()
    expect(store.currentTemplateId).toBe(defaultTemplate.id)
    expect(store.currentTemplate?.id).toBe(defaultTemplate.id)
  })

  it('setTemplate 使用有效 id 更新当前模板', () => {
    const store = useTemplateStore()
    const someTemplate = store.templates[3].templates[0]
    store.setTemplate(someTemplate.id)
    expect(store.currentTemplateId).toBe(someTemplate.id)
    expect(store.currentTemplate?.imageCount).toBe(3)
  })

  it('setTemplate 使用无效 id 不改变当前模板', () => {
    const store = useTemplateStore()
    const before = store.currentTemplateId
    store.setTemplate('不存在的模板id')
    expect(store.currentTemplateId).toBe(before)
  })
})
