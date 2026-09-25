import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import {
  formatFileSize,
  generateId,
  calculateAspectRatio,
  hexToRgb,
  rgbToHex,
  getContrastColor,
  handleError,
  isMobile,
  createCanvas,
  storage,
  debounce,
  throttle
} from './index'

describe('formatFileSize', () => {
  it('0 字节返回 0 B', () => {
    expect(formatFileSize(0)).toBe('0 B')
  })

  it('1024 字节返回 1 KB', () => {
    expect(formatFileSize(1024)).toBe('1 KB')
  })

  it('1536 字节返回 1.5 KB', () => {
    expect(formatFileSize(1536)).toBe('1.5 KB')
  })

  it('1048576 字节返回 1 MB', () => {
    expect(formatFileSize(1048576)).toBe('1 MB')
  })

  it('1073741824 字节返回 1 GB', () => {
    expect(formatFileSize(1073741824)).toBe('1 GB')
  })
})

describe('generateId', () => {
  it('默认前缀为 id', () => {
    expect(generateId()).toMatch(/^id_/)
  })

  it('使用自定义前缀', () => {
    expect(generateId('image')).toMatch(/^image_/)
  })

  it('两次生成不重复', () => {
    expect(generateId()).not.toBe(generateId())
  })
})

describe('calculateAspectRatio', () => {
  it('1920x1080 返回 16:9', () => {
    expect(calculateAspectRatio(1920, 1080)).toBe('16:9')
  })

  it('800x600 返回 4:3', () => {
    expect(calculateAspectRatio(800, 600)).toBe('4:3')
  })

  it('正方形返回 1:1', () => {
    expect(calculateAspectRatio(100, 100)).toBe('1:1')
  })
})

describe('hexToRgb', () => {
  it('带 # 的红色正确解析', () => {
    expect(hexToRgb('#ff0000')).toEqual({ r: 255, g: 0, b: 0 })
  })

  it('不带 # 也能解析', () => {
    expect(hexToRgb('00ff00')).toEqual({ r: 0, g: 255, b: 0 })
  })

  it('非法输入返回 null', () => {
    expect(hexToRgb('not-a-color')).toBeNull()
    expect(hexToRgb('#fff')).toBeNull()
  })
})

describe('rgbToHex', () => {
  it('红色转 #ff0000', () => {
    expect(rgbToHex(255, 0, 0)).toBe('#ff0000')
  })

  it('白色转 #ffffff', () => {
    expect(rgbToHex(255, 255, 255)).toBe('#ffffff')
  })

  it('与 hexToRgb 往返一致', () => {
    const hex = '#33c276'
    const rgb = hexToRgb(hex)!
    expect(rgbToHex(rgb.r, rgb.g, rgb.b)).toBe(hex)
  })
})

describe('getContrastColor', () => {
  it('浅色背景返回黑色文字', () => {
    expect(getContrastColor('#ffffff')).toBe('#000000')
  })

  it('深色背景返回白色文字', () => {
    expect(getContrastColor('#000000')).toBe('#ffffff')
  })

  it('非法颜色返回黑色', () => {
    expect(getContrastColor('bad')).toBe('#000000')
  })
})

describe('handleError', () => {
  it('Error 实例返回 message', () => {
    expect(handleError(new Error('boom'))).toBe('boom')
  })

  it('字符串原样返回', () => {
    expect(handleError('oops')).toBe('oops')
  })

  it('数字转为字符串', () => {
    expect(handleError(404)).toBe('404')
  })
})

describe('isMobile', () => {
  const originalWidth = window.innerWidth

  afterEach(() => {
    window.innerWidth = originalWidth
  })

  it('宽度小于 768 返回 true', () => {
    window.innerWidth = 500
    expect(isMobile()).toBe(true)
  })

  it('宽度大于等于 768 返回 false', () => {
    window.innerWidth = 1024
    expect(isMobile()).toBe(false)
  })
})

describe('createCanvas', () => {
  it('创建指定尺寸的 canvas 元素', () => {
    const canvas = createCanvas(320, 240)
    expect(canvas).toBeInstanceOf(HTMLCanvasElement)
    expect(canvas.width).toBe(320)
    expect(canvas.height).toBe(240)
  })
})

describe('storage', () => {
  beforeEach(() => localStorage.clear())

  it('set/get 往返保持数据', () => {
    storage.set('settings', { theme: 'dark', size: 2 })
    expect(storage.get('settings', null)).toEqual({ theme: 'dark', size: 2 })
  })

  it('读取不存在的键返回默认值', () => {
    expect(storage.get('missing', 'fallback')).toBe('fallback')
  })

  it('remove 删除指定键', () => {
    storage.set('key', 123)
    storage.remove('key')
    expect(storage.get('key', null)).toBeNull()
  })

  it('clear 清空全部', () => {
    storage.set('a', 1)
    storage.set('b', 2)
    storage.clear()
    expect(localStorage.length).toBe(0)
  })
})

describe('debounce', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('在停止调用 wait 毫秒后只执行一次', () => {
    const fn = vi.fn()
    const debounced = debounce(fn, 100)

    debounced()
    debounced()
    debounced()
    expect(fn).not.toHaveBeenCalled()

    vi.advanceTimersByTime(100)
    expect(fn).toHaveBeenCalledTimes(1)
  })

  it('透传最新一次调用的参数', () => {
    const fn = vi.fn()
    const debounced = debounce(fn, 100)

    debounced('first')
    debounced('last')
    vi.advanceTimersByTime(100)

    expect(fn).toHaveBeenCalledWith('last')
  })
})

describe('throttle', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('limit 时间内最多执行一次', () => {
    const fn = vi.fn()
    const throttled = throttle(fn, 100)

    throttled()
    throttled()
    throttled()
    expect(fn).toHaveBeenCalledTimes(1)
  })

  it('超过 limit 后可再次执行', () => {
    const fn = vi.fn()
    const throttled = throttle(fn, 100)

    throttled()
    vi.advanceTimersByTime(100)
    throttled()
    expect(fn).toHaveBeenCalledTimes(2)
  })
})
