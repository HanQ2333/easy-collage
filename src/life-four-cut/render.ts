import {
  PAGE,
  SLOT_RECTS,
  STRIPS,
  type Adjustments,
  type Crop,
  type ExportSettings,
  getCoverDrawRect,
  type Rect,
} from './model'

export interface RenderablePhoto {
  element: HTMLImageElement
  naturalWidth: number
  naturalHeight: number
}

export interface RenderSlot {
  photo: RenderablePhoto | null
  adjustments: Adjustments
  crop: Crop
}

export interface RenderOptions {
  /** Scale applied to the 1200 × 1800 design space. */
  scale?: number
  /** Adds measurement ticks and short instructions to the exported sheet. */
  calibration?: boolean
  /** Safe-area / centre / trim guides that must never be part of the normal export. */
  previewGuides?: boolean
}

interface NoiseTile {
  canvas: HTMLCanvasElement
}

let noiseTile: NoiseTile | null = null

function seededRandom(seed: number): () => number {
  let value = seed >>> 0
  return () => {
    value = (Math.imul(value, 1664525) + 1013904223) >>> 0
    return value / 0xffffffff
  }
}

function getNoiseTile(): HTMLCanvasElement {
  if (noiseTile) return noiseTile.canvas

  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 128
  const ctx = canvas.getContext('2d')
  if (ctx) {
    const image = ctx.createImageData(canvas.width, canvas.height)
    const random = seededRandom(20261221)
    for (let i = 0; i < image.data.length; i += 4) {
      const value = Math.round(128 + (random() - 0.5) * 180)
      image.data[i] = value
      image.data[i + 1] = value
      image.data[i + 2] = value
      image.data[i + 3] = 255
    }
    ctx.putImageData(image, 0, 0)
  }
  noiseTile = { canvas }
  return canvas
}

function filterFor(adjustments: Adjustments): string {
  const filters: string[] = []
  if (adjustments.brightness !== 0) {
    filters.push(`brightness(${Math.max(0, 1 + adjustments.brightness / 100)})`)
  }
  if (adjustments.contrast !== 0) {
    filters.push(`contrast(${Math.max(0, 1 + adjustments.contrast / 100)})`)
  }
  if (adjustments.saturation !== 0) {
    filters.push(`saturate(${Math.max(0, 1 + adjustments.saturation / 100)})`)
  }
  return filters.length > 0 ? filters.join(' ') : 'none'
}

function clipRect(ctx: CanvasRenderingContext2D, rect: Rect): void {
  ctx.beginPath()
  ctx.rect(rect.x, rect.y, rect.width, rect.height)
  ctx.clip()
}

function drawPhoto(
  ctx: CanvasRenderingContext2D,
  slot: RenderSlot,
  rect: Rect,
  placeholderIndex: number,
): void {
  const { photo, adjustments, crop } = slot

  ctx.save()
  clipRect(ctx, rect)

  if (!photo) {
    ctx.fillStyle = '#101010'
    ctx.fillRect(rect.x, rect.y, rect.width, rect.height)
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)'
    ctx.lineWidth = 2
    ctx.setLineDash([12, 10])
    ctx.strokeRect(rect.x + 10, rect.y + 10, rect.width - 20, rect.height - 20)
    ctx.setLineDash([])
    ctx.fillStyle = 'rgba(255, 255, 255, 0.36)'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.font = '500 42px Georgia, "Times New Roman", serif'
    ctx.fillText(String(placeholderIndex + 1).padStart(2, '0'), rect.x + rect.width / 2, rect.y + rect.height / 2)
    ctx.restore()
    return
  }

  const drawRect = getCoverDrawRect(photo.naturalWidth, photo.naturalHeight, rect, crop)

  ctx.filter = filterFor(adjustments)
  ctx.drawImage(
    photo.element,
    drawRect.x,
    drawRect.y,
    drawRect.width,
    drawRect.height,
  )
  ctx.filter = 'none'

  if (adjustments.temperature !== 0) {
    ctx.globalCompositeOperation = 'soft-light'
    ctx.globalAlpha = (Math.abs(adjustments.temperature) / 50) * 0.4
    ctx.fillStyle = adjustments.temperature > 0 ? '#ffb15c' : '#6da9ff'
    ctx.fillRect(rect.x, rect.y, rect.width, rect.height)
  }

  if (adjustments.fade > 0) {
    ctx.globalCompositeOperation = 'screen'
    ctx.globalAlpha = (adjustments.fade / 60) * 0.6
    ctx.fillStyle = '#5b5145'
    ctx.fillRect(rect.x, rect.y, rect.width, rect.height)
  }

  if (adjustments.grain > 0) {
    const tile = getNoiseTile()
    const pattern = ctx.createPattern(tile, 'repeat')
    if (pattern) {
      ctx.globalCompositeOperation = 'overlay'
      ctx.globalAlpha = (adjustments.grain / 60) * 0.42
      ctx.fillStyle = pattern
      ctx.fillRect(rect.x, rect.y, rect.width, rect.height)
    }
  }

  ctx.restore()
}

function drawCaption(
  ctx: CanvasRenderingContext2D,
  settings: ExportSettings,
): void {
  const caption = settings.caption.trim()
  const dateText = settings.dateText.trim()
  if (!caption && !dateText) return

  for (const strip of STRIPS) {
    const left = strip.x + 32
    const right = strip.x + strip.width - 32
    const baseline = strip.y + strip.height - 54

    if (caption) {
      ctx.save()
      ctx.font = 'italic 500 22px Georgia, "Times New Roman", "Songti SC", serif'
      ctx.fillStyle = 'rgba(244, 238, 226, 0.88)'
      ctx.textAlign = 'left'
      ctx.textBaseline = 'middle'
      ctx.fillText(caption, left, baseline, dateText ? 300 : 462)
      ctx.restore()
    }

    if (dateText) {
      ctx.save()
      ctx.font = '500 16px Georgia, "Times New Roman", "Songti SC", serif'
      ctx.fillStyle = 'rgba(244, 238, 226, 0.66)'
      ctx.textAlign = 'right'
      ctx.textBaseline = 'middle'
      ctx.fillText(dateText, right, baseline + 1, 145)
      ctx.restore()
    }
  }
}

function drawCutGuides(ctx: CanvasRenderingContext2D): void {
  ctx.save()
  ctx.strokeStyle = 'rgba(250, 250, 245, 0.92)'
  ctx.lineWidth = 1.4
  for (const strip of STRIPS) {
    ctx.strokeRect(strip.x - 0.7, strip.y - 0.7, strip.width + 1.4, strip.height + 1.4)
  }
  // The two bookmarks are split on this line after printing.
  ctx.beginPath()
  ctx.setLineDash([10, 9])
  ctx.moveTo(PAGE.width / 2, STRIPS[0].y - 22)
  ctx.lineTo(PAGE.width / 2, STRIPS[0].y + STRIPS[0].height + 22)
  ctx.stroke()
  ctx.restore()
}

function drawPreviewGuides(ctx: CanvasRenderingContext2D): void {
  ctx.save()
  ctx.strokeStyle = 'rgba(134, 222, 198, 0.72)'
  ctx.lineWidth = 1.3
  ctx.setLineDash([8, 8])
  ctx.strokeRect(
    PAGE.safeInset,
    PAGE.safeInset,
    PAGE.width - PAGE.safeInset * 2,
    PAGE.height - PAGE.safeInset * 2,
  )
  ctx.setLineDash([])
  ctx.font = '500 16px Georgia, "Times New Roman", serif'
  ctx.fillStyle = 'rgba(134, 222, 198, 0.9)'
  ctx.textAlign = 'left'
  ctx.textBaseline = 'bottom'
  ctx.fillText('3 mm SAFE AREA', PAGE.safeInset + 4, PAGE.safeInset - 8)
  ctx.restore()
}

function drawCalibration(
  ctx: CanvasRenderingContext2D,
): void {
  ctx.save()
  ctx.fillStyle = 'rgba(244, 238, 226, 0.82)'
  ctx.font = '500 16px Georgia, "Times New Roman", serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'

  for (let x = 0; x <= PAGE.width; x += 50) {
    const major = x % 100 === 0
    ctx.globalAlpha = major ? 0.65 : 0.32
    ctx.fillRect(x, 8, 1, major ? 10 : 5)
    if (major && x > 0 && x < PAGE.width) {
      ctx.fillText(`${Math.round((x / PAGE.width) * 100)}`, x, 20)
    }
  }

  for (let y = 0; y <= PAGE.height; y += 50) {
    const major = y % 100 === 0
    ctx.globalAlpha = major ? 0.65 : 0.32
    ctx.fillRect(8, y, major ? 10 : 5, 1)
  }

  ctx.globalAlpha = 1
  ctx.font = '500 22px Georgia, "Times New Roman", "Songti SC", serif'
  ctx.textAlign = 'center'
  ctx.fillText('校准页 · 先打这一张，检查裁切和留白', PAGE.width / 2, 1538)
  ctx.font = '500 17px Georgia, "Times New Roman", "Songti SC", serif'
  ctx.fillStyle = 'rgba(244, 238, 226, 0.62)'
  ctx.fillText('米家 App → 无边框打印 → 沿白线裁开', PAGE.width / 2, 1572)
  ctx.fillText('设计尺寸：两条各约 44.5 × 119 mm · 6 寸相纸', PAGE.width / 2, 1602)
  ctx.restore()
}

/**
 * Draw the complete 4 × 6 inch sheet. Both the live preview and the export use
 * this function; only their scale and guide options differ.
 */
export function renderSheet(
  ctx: CanvasRenderingContext2D,
  slots: RenderSlot[],
  settings: ExportSettings,
  options: RenderOptions = {},
): void {
  const scale = options.scale ?? 1
  const calibration = options.calibration ?? false

  ctx.save()
  ctx.scale(scale, scale)
  ctx.fillStyle = PAGE.background
  ctx.fillRect(0, 0, PAGE.width, PAGE.height)

  for (let index = 0; index < SLOT_RECTS.length; index += 1) {
    drawPhoto(
      ctx,
      slots[index] ?? {
        photo: null,
        adjustments: {
          brightness: 0,
          contrast: 0,
          saturation: 0,
          temperature: 0,
          fade: 0,
          grain: 0,
        },
        crop: { zoom: 1, offsetX: 0, offsetY: 0 },
      },
      SLOT_RECTS[index]!,
      index,
    )
  }

  drawCaption(ctx, settings)

  if (settings.cutGuides || calibration) drawCutGuides(ctx)
  if (calibration) drawCalibration(ctx)
  if (options.previewGuides) drawPreviewGuides(ctx)

  ctx.restore()
}
