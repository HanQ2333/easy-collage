import { describe, it, expect } from 'vitest'
import {
  allTemplates,
  templatesByCount,
  defaultTemplate,
  twoImageTemplates
} from './presets'

describe('模板预设数据', () => {
  it('按数量分组的键为 2-9', () => {
    const keys = Object.keys(templatesByCount)
      .map(Number)
      .sort((a, b) => a - b)
    expect(keys).toEqual([2, 3, 4, 5, 6, 7, 8, 9])
  })

  it('没有 1 张图片的模板分组', () => {
    expect(templatesByCount[1]).toBeUndefined()
  })

  it('每个分组的 count 字段与键一致', () => {
    Object.entries(templatesByCount).forEach(([key, group]) => {
      expect(group.count).toBe(Number(key))
    })
  })

  it('每个模板的 layout 数量等于 imageCount', () => {
    allTemplates.forEach((t) => {
      expect(t.layout.length, `模板 ${t.id} 的 layout 数量应等于 imageCount`).toBe(t.imageCount)
    })
  })

  it('每个分组的模板 imageCount 与分组键一致', () => {
    Object.entries(templatesByCount).forEach(([key, group]) => {
      group.templates.forEach((t) => {
        expect(t.imageCount).toBe(Number(key))
      })
    })
  })

  it('模板 id 全局唯一', () => {
    const ids = allTemplates.map((t) => t.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('每个模板都有必需的展示字段', () => {
    allTemplates.forEach((t) => {
      expect(t.id).toBeTruthy()
      expect(t.name).toBeTruthy()
      expect(t.aspectRatio).toBeTruthy()
    })
  })

  it('layout 坐标与尺寸均为有效值', () => {
    allTemplates.forEach((t) => {
      t.layout.forEach((cell) => {
        expect(cell.x).toBeGreaterThanOrEqual(0)
        expect(cell.y).toBeGreaterThanOrEqual(0)
        expect(cell.width).toBeGreaterThan(0)
        expect(cell.height).toBeGreaterThan(0)
        // 允许浮点误差
        expect(cell.x + cell.width).toBeLessThanOrEqual(100.01)
        expect(cell.y + cell.height).toBeLessThanOrEqual(100.01)
      })
    })
  })

  it('默认模板是第一个两张图模板', () => {
    expect(defaultTemplate).toBe(twoImageTemplates[0])
    expect(defaultTemplate.imageCount).toBe(2)
  })

  it('allTemplates 与分组模板总数一致', () => {
    const grouped = Object.values(templatesByCount).flatMap((g) => g.templates)
    expect(allTemplates.length).toBe(grouped.length)
  })
})
