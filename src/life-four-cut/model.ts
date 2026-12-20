/**
 * Coordinates in this file are in the design space of one 4 × 6 inch photo
 * paper at 300 DPI: 1200 × 1800 px. Keeping every measurement in this space
 * makes the on-screen preview and the print export use the exact same layout.
 */
export const PAGE = {
  width: 1200,
  height: 1800,
  dpi: 300,
  background: '#050505',
  safeInset: 36,
} as const

export const STRIPS = [
  { x: 48, y: 48, width: 526, height: 1406 },
  { x: 626, y: 48, width: 526, height: 1406 },
] as const

export interface Rect {
  x: number
  y: number
  width: number
  height: number
}

export interface SlotRect extends Rect {
  index: number
  stripIndex: number
  rowIndex: number
}

const SLOT_LEFT_PADDING = 32
const SLOT_TOP_PADDING = 24
const SLOT_GAP = 14
const SLOT_WIDTH = 462
const SLOT_HEIGHT = 308

/** Top-to-bottom in the left strip, then top-to-bottom in the right strip. */
export const SLOT_RECTS: SlotRect[] = STRIPS.flatMap((strip, stripIndex) =>
  Array.from({ length: 4 }, (_, rowIndex) => ({
    index: stripIndex * 4 + rowIndex,
    stripIndex,
    rowIndex,
    x: strip.x + SLOT_LEFT_PADDING,
    y: strip.y + SLOT_TOP_PADDING + rowIndex * (SLOT_HEIGHT + SLOT_GAP),
    width: SLOT_WIDTH,
    height: SLOT_HEIGHT,
  })),
)

export const SLOT_COUNT = SLOT_RECTS.length

export type PresetId = 'original' | 'warm-film' | 'cool-film' | 'faded' | 'vivid' | 'mono'

export interface Adjustments {
  brightness: number
  contrast: number
  saturation: number
  temperature: number
  fade: number
  grain: number
}

export interface Crop {
  zoom: number
  offsetX: number
  offsetY: number
}

export interface AdjustmentPreset {
  id: PresetId
  label: string
  note: string
  values: Adjustments
}

export const DEFAULT_ADJUSTMENTS: Adjustments = {
  brightness: 0,
  contrast: 0,
  saturation: 0,
  temperature: 0,
  fade: 0,
  grain: 0,
}

export const DEFAULT_CROP: Crop = {
  zoom: 1,
  offsetX: 0,
  offsetY: 0,
}

export const FILM_PRESETS: AdjustmentPreset[] = [
  {
    id: 'original',
    label: '原图',
    note: '不额外调色',
    values: { ...DEFAULT_ADJUSTMENTS },
  },
  {
    id: 'warm-film',
    label: '暖胶片',
    note: '偏暖、轻微褪色',
    values: { brightness: 4, contrast: 6, saturation: -8, temperature: 35, fade: 10, grain: 18 },
  },
  {
    id: 'cool-film',
    label: '冷胶片',
    note: '偏冷、低饱和',
    values: { brightness: 2, contrast: 5, saturation: -6, temperature: -30, fade: 8, grain: 16 },
  },
  {
    id: 'faded',
    label: '褪色',
    note: '柔和、旧照片感',
    values: { brightness: 4, contrast: -12, saturation: -18, temperature: 8, fade: 32, grain: 14 },
  },
  {
    id: 'vivid',
    label: '浓郁',
    note: '稍高对比和饱和',
    values: { brightness: 0, contrast: 10, saturation: 14, temperature: 0, fade: 0, grain: 8 },
  },
  {
    id: 'mono',
    label: '黑白',
    note: '单色、轻微颗粒',
    values: { brightness: 2, contrast: 12, saturation: -100, temperature: 0, fade: 8, grain: 24 },
  },
]

export const ADJUSTMENT_CONTROLS = [
  { key: 'brightness', label: '明暗', min: -35, max: 35, unit: '' },
  { key: 'contrast', label: '对比', min: -35, max: 35, unit: '' },
  { key: 'saturation', label: '饱和', min: -100, max: 35, unit: '' },
  { key: 'temperature', label: '色温', min: -50, max: 50, unit: '' },
  { key: 'fade', label: '褪色', min: 0, max: 60, unit: '' },
  { key: 'grain', label: '颗粒', min: 0, max: 60, unit: '' },
] as const satisfies ReadonlyArray<{
  key: keyof Adjustments
  label: string
  min: number
  max: number
  unit: string
}>

export interface ExportSettings {
  caption: string
  dateText: string
  /** White cut guides are printed like the ones used by the SELPHY bookmark layout. */
  cutGuides: boolean
  /** Preview-only safe-area and center guides. Never exported. */
  previewGuides: boolean
}

export const DEFAULT_EXPORT_SETTINGS: ExportSettings = {
  caption: '',
  dateText: '',
  cutGuides: true,
  previewGuides: true,
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

export function slotAtPoint(x: number, y: number): number | null {
  const slot = SLOT_RECTS.find(
    (rect) => x >= rect.x && x <= rect.x + rect.width && y >= rect.y && y <= rect.y + rect.height,
  )
  return slot ? slot.index : null
}

/**
 * Cover-fit a photo into a slot (never stretch), then apply zoom and pan.
 * The pan is clamped so no empty edge can appear inside the printed frame.
 */
export function getCoverDrawRect(
  photoWidth: number,
  photoHeight: number,
  slot: Rect,
  crop: Crop,
): Rect {
  if (photoWidth <= 0 || photoHeight <= 0) {
    return { x: slot.x, y: slot.y, width: slot.width, height: slot.height }
  }

  const zoom = clamp(crop.zoom, 1, 3)
  const scale = Math.max(slot.width / photoWidth, slot.height / photoHeight) * zoom
  const width = photoWidth * scale
  const height = photoHeight * scale
  const maxOffsetX = Math.max(0, (width - slot.width) / 2)
  const maxOffsetY = Math.max(0, (height - slot.height) / 2)

  return {
    x: slot.x + (slot.width - width) / 2 + clamp(crop.offsetX, -maxOffsetX, maxOffsetX),
    y: slot.y + (slot.height - height) / 2 + clamp(crop.offsetY, -maxOffsetY, maxOffsetY),
    width,
    height,
  }
}

/** Return the pan values after a zoom change, keeping the image covering the slot. */
export function clampCrop(
  photoWidth: number,
  photoHeight: number,
  slot: Rect,
  crop: Crop,
): Crop {
  const draw = getCoverDrawRect(photoWidth, photoHeight, slot, crop)
  return {
    zoom: clamp(crop.zoom, 1, 3),
    offsetX: draw.x - (slot.x + (slot.width - draw.width) / 2),
    offsetY: draw.y - (slot.y + (slot.height - draw.height) / 2),
  }
}

export function isSameAdjustments(a: Adjustments, b: Adjustments): boolean {
  return (Object.keys(DEFAULT_ADJUSTMENTS) as (keyof Adjustments)[]).every(
    (key) => a[key] === b[key],
  )
}

export function formatExportName(format: 'jpg' | 'png', calibration = false): string {
  const now = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  const stamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}_${pad(now.getHours())}${pad(now.getMinutes())}`
  return calibration
    ? `人生四格_校准页_${stamp}.${format === 'jpg' ? 'jpg' : 'png'}`
    : `人生四格_6寸双联_${stamp}.${format}`
}
