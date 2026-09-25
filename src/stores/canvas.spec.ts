import { describe, it, expect, beforeEach } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { useCanvasStore } from './canvas'
import type { ImageFile } from '@/types'

const makeImage = (id: string): ImageFile => ({
  id,
  file: new File(['x'], `${id}.png`, { type: 'image/png' }),
  url: `blob:${id}`,
  width: 100,
  height: 100,
  size: 1
})

describe('useCanvasStore', () => {
  beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
  })

  describe('插槽管理', () => {
    it('创建时按默认模板初始化插槽', () => {
      const store = useCanvasStore()
      expect(store.imageSlots.length).toBe(2)
    })

    it('initializeSlots 设置插槽数量', () => {
      const store = useCanvasStore()
      store.initializeSlots(4)
      expect(store.imageSlots.length).toBe(4)
    })

    it('initializeSlots 保留已有图片', () => {
      const store = useCanvasStore()
      store.initializeSlots(4)
      store.imageSlots[0] = makeImage('a')
      store.initializeSlots(6)
      expect(store.imageSlots.length).toBe(6)
      expect(store.imageSlots[0]?.id).toBe('a')
    })

    it('removeImage 清空指定插槽', () => {
      const store = useCanvasStore()
      store.initializeSlots(4)
      store.imageSlots[1] = makeImage('b')
      store.removeImage(1)
      expect(store.imageSlots[1]).toBeNull()
    })

    it('swapImages 交换两个插槽', () => {
      const store = useCanvasStore()
      store.initializeSlots(4)
      store.imageSlots[0] = makeImage('a')
      store.imageSlots[1] = makeImage('b')
      store.swapImages(0, 1)
      expect(store.imageSlots[0]?.id).toBe('b')
      expect(store.imageSlots[1]?.id).toBe('a')
    })

    it('swapImages 索引越界时不改变', () => {
      const store = useCanvasStore()
      store.initializeSlots(2)
      store.imageSlots[0] = makeImage('a')
      store.swapImages(0, 99)
      expect(store.imageSlots[0]?.id).toBe('a')
    })

    it('clearImages 清空所有图片但保留插槽数量', () => {
      const store = useCanvasStore()
      store.initializeSlots(3)
      store.imageSlots[0] = makeImage('a')
      store.imageSlots[2] = makeImage('c')
      store.clearImages()
      expect(store.imageSlots.length).toBe(3)
      expect(store.imageSlots.every((s) => s === null)).toBe(true)
    })
  })

  describe('hasImages', () => {
    it('无图片时为 false', () => {
      const store = useCanvasStore()
      store.initializeSlots(3)
      expect(store.hasImages).toBe(false)
    })

    it('有图片时为 true', () => {
      const store = useCanvasStore()
      store.initializeSlots(3)
      store.imageSlots[0] = makeImage('a')
      expect(store.hasImages).toBe(true)
    })
  })

  describe('参数更新', () => {
    it('updateStyleParams 合并部分参数', () => {
      const store = useCanvasStore()
      store.updateStyleParams({ spacing: 20 })
      expect(store.styleParams.spacing).toBe(20)
      expect(store.styleParams.borderRadius).toBe(0)
    })

    it('updateWatermark 合并水印参数', () => {
      const store = useCanvasStore()
      store.updateWatermark({ enabled: true, text: 'hello' })
      expect(store.watermark.enabled).toBe(true)
      expect(store.watermark.text).toBe('hello')
    })

    it('updateExportOptions 合并导出参数', () => {
      const store = useCanvasStore()
      store.updateExportOptions({ pixelRatio: 4 })
      expect(store.exportOptions.pixelRatio).toBe(4)
    })

    it('setAspectRatio 设置画布比例', () => {
      const store = useCanvasStore()
      store.setAspectRatio('16:9')
      expect(store.canvasConfig.aspectRatio).toBe('16:9')
    })
  })

  describe('图片变换', () => {
    it('updateImageTransform 限制缩放上限为 3', () => {
      const store = useCanvasStore()
      store.initializeSlots(2)
      store.imageSlots[0] = makeImage('a')
      store.updateImageTransform(0, { scale: 10 })
      expect(store.imageSlots[0]?.transform?.scale).toBe(3)
    })

    it('updateImageTransform 限制缩放下限为 0.5', () => {
      const store = useCanvasStore()
      store.initializeSlots(2)
      store.imageSlots[0] = makeImage('a')
      store.updateImageTransform(0, { scale: 0.1 })
      expect(store.imageSlots[0]?.transform?.scale).toBe(0.5)
    })

    it('toggleImageDisplayMode 在 stretch/original 间切换', () => {
      const store = useCanvasStore()
      store.initializeSlots(2)
      store.imageSlots[0] = makeImage('a')
      store.toggleImageDisplayMode(0)
      expect(store.imageSlots[0]?.transform?.displayMode).toBe('original')
      store.toggleImageDisplayMode(0)
      expect(store.imageSlots[0]?.transform?.displayMode).toBe('stretch')
    })

    it('setImageDisplayMode 设置指定模式', () => {
      const store = useCanvasStore()
      store.initializeSlots(2)
      store.imageSlots[0] = makeImage('a')
      store.setImageDisplayMode(0, 'original')
      expect(store.imageSlots[0]?.transform?.displayMode).toBe('original')
    })

    it('setDefaultDisplayMode 合法值会保存到 localStorage', () => {
      const store = useCanvasStore()
      store.setDefaultDisplayMode('original')
      expect(store.defaultDisplayMode).toBe('original')
      expect(localStorage.getItem('puzzle-tool-default-display-mode')).toBe('original')
    })

    it('setDefaultDisplayMode 非法值不改变', () => {
      const store = useCanvasStore()
      store.setDefaultDisplayMode('original')
      store.setDefaultDisplayMode('bogus' as never)
      expect(store.defaultDisplayMode).toBe('original')
    })
  })

  describe('导出', () => {
    it('无舞台实例时 exportCanvas 返回 null', () => {
      const store = useCanvasStore()
      expect(store.exportCanvas()).toBeNull()
    })
  })
})
