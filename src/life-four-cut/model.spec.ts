import { describe, expect, it } from 'vitest'
import {
  DEFAULT_ADJUSTMENTS,
  DEFAULT_CROP,
  FILM_PRESETS,
  PAGE,
  SLOT_COUNT,
  SLOT_RECTS,
  STRIPS,
  clampCrop,
  getCoverDrawRect,
  isSameAdjustments,
  slotAtPoint,
} from './model'

describe('人生四格·双联书签版式', () => {
  it('固定为一个 6 寸 300 DPI 的 2:3 竖版画布', () => {
    expect(PAGE).toMatchObject({ width: 1200, height: 1800, dpi: 300 })
    expect(PAGE.width / PAGE.height).toBe(2 / 3)
  })

  it('两条书签各有四个槽位，先左列后右列', () => {
    expect(SLOT_COUNT).toBe(8)
    expect(SLOT_RECTS).toHaveLength(8)
    expect(SLOT_RECTS.slice(0, 4).every((slot) => slot.stripIndex === 0)).toBe(true)
    expect(SLOT_RECTS.slice(4).every((slot) => slot.stripIndex === 1)).toBe(true)
    expect(SLOT_RECTS.slice(0, 4).map((slot) => slot.rowIndex)).toEqual([0, 1, 2, 3])
    expect(SLOT_RECTS.slice(4).map((slot) => slot.rowIndex)).toEqual([0, 1, 2, 3])
  })

  it('每个槽位都在对应书签内部，且未超出安全边界', () => {
    SLOT_RECTS.forEach((slot) => {
      const strip = STRIPS[slot.stripIndex]!
      expect(slot.x).toBeGreaterThanOrEqual(strip.x)
      expect(slot.y).toBeGreaterThanOrEqual(strip.y)
      expect(slot.x + slot.width).toBeLessThanOrEqual(strip.x + strip.width)
      expect(slot.y + slot.height).toBeLessThanOrEqual(strip.y + strip.height)
      expect(slot.x).toBeGreaterThanOrEqual(PAGE.safeInset)
      expect(slot.y).toBeGreaterThanOrEqual(PAGE.safeInset)
      expect(slot.x + slot.width).toBeLessThanOrEqual(PAGE.width - PAGE.safeInset)
      expect(slot.y + slot.height).toBeLessThanOrEqual(PAGE.height - PAGE.safeInset)
    })
  })

  it('八个槽位互不重叠，左右书签之间留出裁切线通道', () => {
    for (let a = 0; a < SLOT_RECTS.length; a += 1) {
      for (let b = a + 1; b < SLOT_RECTS.length; b += 1) {
        const first = SLOT_RECTS[a]!
        const second = SLOT_RECTS[b]!
        const overlaps =
          first.x < second.x + second.width &&
          first.x + first.width > second.x &&
          first.y < second.y + second.height &&
          first.y + first.height > second.y
        expect(overlaps).toBe(false)
      }
    }
    expect(STRIPS[0].x + STRIPS[0].width).toBeLessThan(STRIPS[1].x)
    expect(STRIPS[0].x + STRIPS[0].width).toBeLessThan(PAGE.width / 2)
    expect(STRIPS[1].x).toBeGreaterThan(PAGE.width / 2)
  })

  it('能把预览中的点映射到正确的照片槽位', () => {
    SLOT_RECTS.forEach((slot) => {
      expect(slotAtPoint(slot.x + slot.width / 2, slot.y + slot.height / 2)).toBe(slot.index)
    })
    expect(slotAtPoint(0, 0)).toBeNull()
    expect(slotAtPoint(PAGE.width / 2, PAGE.height / 2)).toBeNull()
  })
})

describe('等比填充裁切', () => {
  it('横图不会拉伸，并完整覆盖横向槽位', () => {
    const slot = SLOT_RECTS[0]!
    const draw = getCoverDrawRect(3000, 1000, slot, DEFAULT_CROP)
    expect(draw.width / draw.height).toBeCloseTo(3, 5)
    expect(draw.height).toBeCloseTo(slot.height, 5)
    expect(draw.width).toBeGreaterThan(slot.width)
    expect(draw.x).toBeLessThanOrEqual(slot.x)
    expect(draw.x + draw.width).toBeGreaterThanOrEqual(slot.x + slot.width)
  })

  it('竖图等比填充，不留下空白边缘', () => {
    const slot = SLOT_RECTS[3]!
    const draw = getCoverDrawRect(1000, 3000, slot, { zoom: 1, offsetX: 0, offsetY: 0 })
    expect(draw.width / draw.height).toBeCloseTo(1 / 3, 5)
    expect(draw.width).toBeCloseTo(slot.width, 5)
    expect(draw.height).toBeGreaterThan(slot.height)

    const zoomed = getCoverDrawRect(1000, 3000, slot, { zoom: 1.6, offsetX: 0, offsetY: 0 })
    expect(zoomed.width).toBeCloseTo(slot.width * 1.6, 5)
    expect(zoomed.height).toBeCloseTo(draw.height * 1.6, 5)
  })

  it('平移超出边界时会被夹住，不会露出空边', () => {
    const slot = SLOT_RECTS[0]!
    const clamped = clampCrop(3000, 1000, slot, { zoom: 1, offsetX: 99999, offsetY: -99999 })
    const draw = getCoverDrawRect(3000, 1000, slot, clamped)
    expect(draw.x).toBeLessThanOrEqual(slot.x)
    expect(draw.x + draw.width).toBeGreaterThanOrEqual(slot.x + slot.width)
    expect(draw.y).toBeLessThanOrEqual(slot.y)
    expect(draw.y + draw.height).toBeGreaterThanOrEqual(slot.y + slot.height)
  })

  it('缩放范围被限制在 100%–300%', () => {
    const slot = SLOT_RECTS[0]!
    const low = getCoverDrawRect(3000, 1000, slot, { zoom: 0.2, offsetX: 0, offsetY: 0 })
    const one = getCoverDrawRect(3000, 1000, slot, DEFAULT_CROP)
    expect(low).toEqual(one)
    const high = clampCrop(3000, 1000, slot, { zoom: 8, offsetX: 0, offsetY: 0 })
    expect(high.zoom).toBe(3)
  })
})

describe('调色预设', () => {
  it('原图预设不改变任何参数', () => {
    expect(isSameAdjustments(FILM_PRESETS[0]!.values, DEFAULT_ADJUSTMENTS)).toBe(true)
  })

  it('所有预设的数值都在滑块允许范围内', () => {
    const ranges: Record<keyof typeof DEFAULT_ADJUSTMENTS, [number, number]> = {
      brightness: [-35, 35],
      contrast: [-35, 35],
      saturation: [-100, 35],
      temperature: [-50, 50],
      fade: [0, 60],
      grain: [0, 60],
    }
    for (const preset of FILM_PRESETS) {
      for (const [key, [min, max]] of Object.entries(ranges)) {
        const value = preset.values[key as keyof typeof DEFAULT_ADJUSTMENTS]
        expect(value, `${preset.id}.${key}`).toBeGreaterThanOrEqual(min)
        expect(value, `${preset.id}.${key}`).toBeLessThanOrEqual(max)
      }
    }
  })
})
