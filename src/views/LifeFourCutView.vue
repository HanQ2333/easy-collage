<script setup lang="ts">
import {
  computed,
  markRaw,
  nextTick,
  onBeforeUnmount,
  onMounted,
  reactive,
  ref,
  watch,
} from 'vue'
import {
  ADJUSTMENT_CONTROLS,
  DEFAULT_ADJUSTMENTS,
  DEFAULT_CROP,
  DEFAULT_EXPORT_SETTINGS,
  FILM_PRESETS,
  PAGE,
  SLOT_COUNT,
  SLOT_RECTS,
  clampCrop,
  formatExportName,
  getCoverDrawRect,
  isSameAdjustments,
  slotAtPoint,
  type Adjustments,
  type Crop,
  type ExportSettings,
  type PresetId,
  type SlotRect,
} from '@/life-four-cut/model'
import {
  renderSheet,
  type RenderablePhoto,
  type RenderSlot,
} from '@/life-four-cut/render'

defineOptions({ name: 'LifeFourCutView' })

interface PhotoAsset extends RenderablePhoto {
  url: string
  name: string
}

interface SlotState {
  photo: PhotoAsset | null
  adjustments: Adjustments
  crop: Crop
  presetId: PresetId | 'custom'
}

interface Notice {
  tone: 'info' | 'success' | 'error'
  text: string
}

const PREVIEW_SCALE = 0.75
const PREVIEW_WIDTH = Math.round(PAGE.width * PREVIEW_SCALE)
const PREVIEW_HEIGHT = Math.round(PAGE.height * PREVIEW_SCALE)

function createEmptySlot(): SlotState {
  return {
    photo: null,
    adjustments: { ...DEFAULT_ADJUSTMENTS },
    crop: { ...DEFAULT_CROP },
    presetId: 'original',
  }
}

const slots = reactive<SlotState[]>(Array.from({ length: SLOT_COUNT }, createEmptySlot))
const settings = reactive<ExportSettings>({ ...DEFAULT_EXPORT_SETTINGS })
const selectedIndex = ref(0)
const fileInput = ref<HTMLInputElement | null>(null)
const importMode = ref<'bulk' | 'single'>('bulk')
const importTarget = ref<number | null>(null)
const canvasRef = ref<HTMLCanvasElement | null>(null)
const dragIndex = ref<number | null>(null)
const dragOverIndex = ref<number | null>(null)
const busy = ref(false)
const exporting = ref(false)
const notice = ref<Notice | null>(null)

let noticeTimer: ReturnType<typeof setTimeout> | null = null
let previewFrame = 0
let dragState: {
  index: number
  pointerId: number
  startX: number
  startY: number
  offsetX: number
  offsetY: number
} | null = null

const filledCount = computed(() => slots.filter((slot) => slot.photo !== null).length)
const allFilled = computed(() => filledCount.value === SLOT_COUNT)
const activeSlot = computed<SlotState>(() => slots[selectedIndex.value] ?? slots[0]!)
const activeRect = computed<SlotRect>(() => SLOT_RECTS[selectedIndex.value] ?? SLOT_RECTS[0]!)
const activePreset = computed<PresetId | 'custom'>(() => {
  const match = FILM_PRESETS.find((preset) =>
    isSameAdjustments(activeSlot.value.adjustments, preset.values),
  )
  return match?.id ?? 'custom'
})

const panLimits = computed(() => {
  const photo = activeSlot.value.photo
  if (!photo) return { x: 0, y: 0 }
  const draw = getCoverDrawRect(
    photo.naturalWidth,
    photo.naturalHeight,
    activeRect.value,
    activeSlot.value.crop,
  )
  return {
    x: Math.max(0, (draw.width - activeRect.value.width) / 2),
    y: Math.max(0, (draw.height - activeRect.value.height) / 2),
  }
})

function showNotice(text: string, tone: Notice['tone'] = 'info'): void {
  notice.value = { text, tone }
  if (noticeTimer) clearTimeout(noticeTimer)
  noticeTimer = setTimeout(() => {
    notice.value = null
  }, 4200)
}

function paintPreview(): void {
  const canvas = canvasRef.value
  if (!canvas) return
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  renderSheet(ctx, slots as RenderSlot[], settings, {
    scale: PREVIEW_SCALE,
    previewGuides: settings.previewGuides,
  })
}

function schedulePreview(): void {
  if (previewFrame) return
  previewFrame = requestAnimationFrame(() => {
    previewFrame = 0
    paintPreview()
  })
}

async function loadAsset(file: File): Promise<PhotoAsset> {
  const url = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.decoding = 'async'
    image.src = url
    await image.decode()
    if (!image.naturalWidth || !image.naturalHeight) throw new Error('empty image')
    return markRaw({
      element: markRaw(image),
      naturalWidth: image.naturalWidth,
      naturalHeight: image.naturalHeight,
      url,
      name: file.name,
    })
  } catch (error) {
    URL.revokeObjectURL(url)
    throw error
  }
}

function revokeIfUnused(url: string | null | undefined): void {
  if (!url) return
  if (slots.some((slot) => slot.photo?.url === url)) return
  URL.revokeObjectURL(url)
}

function collectPhotoUrls(): Set<string> {
  return new Set(
    slots.map((slot) => slot.photo?.url).filter((url): url is string => Boolean(url)),
  )
}

async function importFiles(
  files: File[],
  mode: 'bulk' | 'single',
  targetIndex?: number,
): Promise<void> {
  const candidates = files.filter((file) => file.type.startsWith('image/'))
  if (candidates.length === 0) {
    showNotice('请选择 JPG、PNG 或 WebP 图片。', 'error')
    return
  }

  busy.value = true
  const selected = mode === 'bulk' ? candidates.slice(0, SLOT_COUNT) : candidates.slice(0, 1)
  const loaded: PhotoAsset[] = []
  let failed = 0

  for (const file of selected) {
    try {
      loaded.push(await loadAsset(file))
    } catch {
      failed += 1
    }
  }

  if (loaded.length === 0) {
    busy.value = false
    showNotice('这些图片无法在当前浏览器里解码。请换成 JPG 或 PNG 再试。', 'error')
    return
  }

  if (mode === 'bulk') {
    const oldUrls = collectPhotoUrls()
    const next = Array.from({ length: SLOT_COUNT }, (_, index) => {
      const empty = createEmptySlot()
      return loaded[index] ? { ...empty, photo: loaded[index]! } : empty
    })
    slots.splice(0, slots.length, ...next)
    oldUrls.forEach((url) => revokeIfUnused(url))
    selectedIndex.value = 0
  } else {
    const index = targetIndex ?? selectedIndex.value
    if (index < 0 || index >= SLOT_COUNT) {
      loaded.forEach((asset) => URL.revokeObjectURL(asset.url))
      busy.value = false
      return
    }
    const oldUrl = slots[index]?.photo?.url
    const oldPhoto = slots[index]?.photo
    if (oldUrl === loaded[0]!.url) {
      URL.revokeObjectURL(loaded[0]!.url)
    } else {
      if (oldPhoto && oldUrl && !slots.some((slot, i) => i !== index && slot.photo?.url === oldUrl)) {
        URL.revokeObjectURL(oldUrl)
      }
      slots[index] = { ...createEmptySlot(), photo: loaded[0]! }
    }
    selectedIndex.value = index
  }

  busy.value = false
  if (failed > 0) {
    showNotice(`已导入 ${loaded.length} 张，另有 ${failed} 张无法读取。`, 'info')
  } else if (candidates.length > selected.length) {
    showNotice(`已导入 ${loaded.length} 张，多余的照片没有加入。`, 'info')
  } else {
    showNotice(`已导入 ${loaded.length} 张照片。点缩略图选照片，在画布上拖动可以调整构图。`, 'success')
  }
  await nextTick()
  schedulePreview()
}

function pickBulk(): void {
  importMode.value = 'bulk'
  importTarget.value = null
  fileInput.value?.click()
}

function pickForSlot(index: number): void {
  importMode.value = 'single'
  importTarget.value = index
  if (fileInput.value) {
    fileInput.value.value = ''
    fileInput.value.click()
  }
}

function pickReplacement(): void {
  pickForSlot(selectedIndex.value)
}

function onFileChange(event: Event): void {
  const input = event.target as HTMLInputElement
  const files = Array.from(input.files ?? [])
  input.value = ''
  if (files.length === 0) return
  void importFiles(files, importMode.value, importTarget.value ?? undefined)
}

function onFilesDrop(event: DragEvent): void {
  const files = Array.from(event.dataTransfer?.files ?? [])
  if (files.length > 0) void importFiles(files, 'bulk')
}

function selectSlot(index: number): void {
  selectedIndex.value = index
  if (!slots[index]?.photo) pickForSlot(index)
}

function removeActivePhoto(): void {
  const index = selectedIndex.value
  const oldUrl = slots[index]?.photo?.url
  if (!oldUrl) return
  slots[index] = createEmptySlot()
  revokeIfUnused(oldUrl)
  showNotice('已移除这张照片。', 'info')
}

function clearAll(): void {
  const urls = collectPhotoUrls()
  slots.splice(0, slots.length, ...Array.from({ length: SLOT_COUNT }, createEmptySlot))
  urls.forEach((url) => URL.revokeObjectURL(url))
  selectedIndex.value = 0
  showNotice('已清空 8 个位置。', 'info')
}

function copyLeftToRight(): void {
  if (!slots.slice(0, 4).some((slot) => slot.photo)) {
    showNotice('左列还没有照片。', 'info')
    return
  }
  const oldRightUrls = new Set(slots.slice(4).map((slot) => slot.photo?.url).filter(Boolean))
  for (let i = 0; i < 4; i += 1) {
    const source = slots[i]!
    slots[i + 4] = {
      photo: source.photo,
      adjustments: { ...source.adjustments },
      crop: { ...source.crop },
      presetId: source.presetId,
    }
  }
  oldRightUrls.forEach((url) => revokeIfUnused(url))
  showNotice('右列已复制左列，一共 8 张。', 'success')
}

function swapSlots(from: number, to: number): void {
  if (from === to) return
  const a = slots[from]!
  slots[from] = slots[to]!
  slots[to] = a
  selectedIndex.value = to
  dragIndex.value = null
  dragOverIndex.value = null
  showNotice(`已把第 ${from + 1} 张和第 ${to + 1} 张互换。`, 'info')
}

function startSlotDrag(index: number, event: DragEvent): void {
  if (!slots[index]?.photo) {
    event.preventDefault()
    return
  }
  dragIndex.value = index
  event.dataTransfer?.setData('text/plain', String(index))
  if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move'
}

function dropOnSlot(index: number): void {
  if (dragIndex.value !== null) swapSlots(dragIndex.value, index)
}

function applyPreset(presetId: PresetId): void {
  if (!activeSlot.value.photo) {
    showNotice('先放入并选中一张照片，再套用调色。', 'info')
    return
  }
  const preset = FILM_PRESETS.find((item) => item.id === presetId)
  if (!preset) return
  Object.assign(activeSlot.value.adjustments, preset.values)
  activeSlot.value.presetId = presetId
}

function onAdjustmentInput(key: keyof Adjustments, event: Event): void {
  const value = Number((event.target as HTMLInputElement).value)
  activeSlot.value.adjustments[key] = value
  activeSlot.value.presetId = 'custom'
}

function resetAdjustments(): void {
  Object.assign(activeSlot.value.adjustments, DEFAULT_ADJUSTMENTS)
  activeSlot.value.presetId = 'original'
}

function applyAdjustmentsToAll(): void {
  if (!activeSlot.value.photo) return
  slots.forEach((slot) => {
    if (slot.photo) {
      Object.assign(slot.adjustments, activeSlot.value.adjustments)
      slot.presetId = activeSlot.value.presetId
    }
  })
  showNotice('已将当前调色应用到全部照片。', 'success')
}

function resetCrop(): void {
  activeSlot.value.crop = { ...DEFAULT_CROP }
}

function onZoomInput(event: Event): void {
  const value = Number((event.target as HTMLInputElement).value)
  const photo = activeSlot.value.photo
  if (!photo) return
  activeSlot.value.crop = clampCrop(
    photo.naturalWidth,
    photo.naturalHeight,
    activeRect.value,
    { ...activeSlot.value.crop, zoom: value },
  )
}

function panPercent(axis: 'x' | 'y'): number {
  const limit = panLimits.value[axis]
  if (limit <= 0) return 0
  const value = axis === 'x' ? activeSlot.value.crop.offsetX : activeSlot.value.crop.offsetY
  return Math.round((value / limit) * 100)
}

function onPanInput(axis: 'x' | 'y', event: Event): void {
  const photo = activeSlot.value.photo
  if (!photo) return
  const percent = Number((event.target as HTMLInputElement).value) / 100
  const value = percent * panLimits.value[axis]
  activeSlot.value.crop = clampCrop(photo.naturalWidth, photo.naturalHeight, activeRect.value, {
    ...activeSlot.value.crop,
    [axis === 'x' ? 'offsetX' : 'offsetY']: value,
  })
}

function designPoint(event: PointerEvent | MouseEvent): { x: number; y: number } | null {
  const canvas = canvasRef.value
  if (!canvas) return null
  const rect = canvas.getBoundingClientRect()
  if (rect.width === 0 || rect.height === 0) return null
  return {
    x: ((event.clientX - rect.left) / rect.width) * PAGE.width,
    y: ((event.clientY - rect.top) / rect.height) * PAGE.height,
  }
}

function onCanvasClick(event: MouseEvent): void {
  const point = designPoint(event)
  if (!point) return
  const index = slotAtPoint(point.x, point.y)
  if (index === null) return
  selectedIndex.value = index
  if (!slots[index]?.photo) pickForSlot(index)
}

function onCanvasPointerDown(event: PointerEvent): void {
  if (event.button !== 0) return
  const point = designPoint(event)
  if (!point) return
  const index = slotAtPoint(point.x, point.y)
  if (index === null || !slots[index]?.photo) return
  selectedIndex.value = index
  dragState = {
    index,
    pointerId: event.pointerId,
    startX: point.x,
    startY: point.y,
    offsetX: slots[index]!.crop.offsetX,
    offsetY: slots[index]!.crop.offsetY,
  }
  ;(event.currentTarget as HTMLCanvasElement).setPointerCapture(event.pointerId)
  event.preventDefault()
}

function onCanvasPointerMove(event: PointerEvent): void {
  if (!dragState) return
  const point = designPoint(event)
  const slot = slots[dragState.index]
  if (!point || !slot?.photo) return
  const dx = ((point.x - dragState.startX) / PAGE.width) * PAGE.width
  const dy = ((point.y - dragState.startY) / PAGE.height) * PAGE.height
  slot.crop = clampCrop(slot.photo.naturalWidth, slot.photo.naturalHeight, SLOT_RECTS[dragState.index]!, {
    zoom: slot.crop.zoom,
    offsetX: dragState.offsetX + dx,
    offsetY: dragState.offsetY + dy,
  })
}

function endCanvasDrag(event: PointerEvent): void {
  if (!dragState) return
  const canvas = event.currentTarget as HTMLCanvasElement
  if (canvas.hasPointerCapture(dragState.pointerId)) canvas.releasePointerCapture(dragState.pointerId)
  dragState = null
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob)
      else reject(new Error('Canvas export failed'))
    }, type, quality)
  })
}

async function downloadExport(format: 'jpg' | 'png', calibration = false): Promise<void> {
  if (!calibration && !allFilled.value) {
    showNotice(`还需要 ${SLOT_COUNT - filledCount.value} 张照片，放满 8 张后才能导出。`, 'error')
    return
  }

  exporting.value = true
  try {
    await document.fonts?.ready
    const canvas = document.createElement('canvas')
    canvas.width = PAGE.width
    canvas.height = PAGE.height
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Canvas is unavailable')

    const renderSlots: RenderSlot[] = calibration
      ? slots.map((slot) => ({
          photo: null,
          adjustments: { ...slot.adjustments },
          crop: { ...slot.crop },
        }))
      : (slots as RenderSlot[])

    renderSheet(ctx, renderSlots, settings, {
      scale: 1,
      calibration,
      previewGuides: false,
    })

    const mime = format === 'png' ? 'image/png' : 'image/jpeg'
    const blob = await canvasToBlob(canvas, mime, 0.95)
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = formatExportName(format, calibration)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    window.setTimeout(() => URL.revokeObjectURL(url), 2000)
    showNotice(
      calibration
        ? '校准页已导出。先用米家打印这一张，检查裁线和留白。'
        : `已导出 1200×1800 的 6 寸印刷版 ${format.toUpperCase()}。`,
      'success',
    )
  } catch {
    showNotice('导出失败。请确认全部照片已载入后再试。', 'error')
  } finally {
    exporting.value = false
  }
}

watch(slots, schedulePreview, { deep: true })
watch(settings, schedulePreview, { deep: true })

onMounted(() => {
  void nextTick(() => paintPreview())
})

onBeforeUnmount(() => {
  if (previewFrame) cancelAnimationFrame(previewFrame)
  if (noticeTimer) clearTimeout(noticeTimer)
  collectPhotoUrls().forEach((url) => URL.revokeObjectURL(url))
})
</script>

<template>
  <div class="lfc">
    <header class="lfc-header">
      <a class="lfc-brand" href="#top" aria-label="回到顶部">
        <span class="lfc-brand-mark">24</span>
        <span class="lfc-brand-copy">
          <span class="lfc-brand-overline">FOUR FRAMES / PHOTO LAB</span>
          <span class="lfc-brand-name">人生四格</span>
        </span>
      </a>
      <nav class="lfc-nav" aria-label="页面导航">
        <a href="#print-guide">米家打印</a>
        <router-link to="/classic">经典拼图</router-link>
      </nav>
    </header>

    <main id="top" class="lfc-main">
      <section class="lfc-hero" aria-labelledby="lfc-title">
        <p class="lfc-eyebrow">ONE SHEET · TWO BOOKMARKS · EIGHT MOMENTS</p>
        <h1 id="lfc-title">把旅行，<em>印成电影胶片。</em></h1>
        <p class="lfc-lede">
          8 张照片，排成两条四格书签，打印在一张 6 寸相纸上。裁开，就是可以随身带着的两段故事。
        </p>
      </section>

      <div class="lfc-workspace">
        <section class="lfc-preview-column" aria-label="成品预览">
          <div class="lfc-preview-card">
            <div class="lfc-preview-head">
              <div>
                <span class="lfc-kicker">PRINT PREVIEW</span>
                <h2>6 寸双联书签</h2>
              </div>
              <span class="lfc-count" :class="{ 'is-ready': allFilled }">
                {{ filledCount }} / {{ SLOT_COUNT }} 张
              </span>
            </div>

            <div
              class="lfc-paper-wrap"
              @dragover.prevent
              @drop.prevent="onFilesDrop"
            >
              <canvas
                ref="canvasRef"
                class="lfc-paper"
                :width="PREVIEW_WIDTH"
                :height="PREVIEW_HEIGHT"
                aria-label="人生四格双联书签预览。点击照片选中，拖动可平移照片。"
                @click="onCanvasClick"
                @pointerdown="onCanvasPointerDown"
                @pointermove="onCanvasPointerMove"
                @pointerup="endCanvasDrag"
                @pointercancel="endCanvasDrag"
              />
              <div class="lfc-paper-corner lfc-paper-corner-top" aria-hidden="true"></div>
              <div class="lfc-paper-corner lfc-paper-corner-bottom" aria-hidden="true"></div>
              <div v-if="busy" class="lfc-loading">正在读取照片…</div>
            </div>

            <div class="lfc-print-meta">
              <span>6 寸相纸 · 1200 × 1800 px · 300 DPI</span>
              <span class="lfc-meta-dot">·</span>
              <span>版式参考 44.5 × 119 mm / 条</span>
            </div>
            <p class="lfc-preview-hint">
              <span class="lfc-hint-dot"></span>
              点击画布里的照片选中；按住拖动可移动构图。右侧可缩放、换图、调色。
            </p>
          </div>

          <section id="print-guide" class="lfc-guide-card" aria-labelledby="print-guide-title">
            <div class="lfc-preview-head">
              <div>
                <span class="lfc-kicker">XIAOMI MI HOME PRINTER · 1ST GEN</span>
                <h2 id="print-guide-title">米家打印四步</h2>
              </div>
              <span class="lfc-mini-badge">6 寸</span>
            </div>
            <ol class="lfc-steps">
              <li>
                <span>01</span>
                <p>导出 <strong>JPG / PNG</strong>，把整张图传到手机。</p>
              </li>
              <li>
                <span>02</span>
                <p>米家 App → 照片打印机 → <strong>打印照片</strong>，选择这张整页图。</p>
              </li>
              <li>
                <span>03</span>
                <p>打印设置选 <strong>无边框</strong>；不要再裁切，也不要叠加 App 滤镜。</p>
              </li>
              <li>
                <span>04</span>
                <p>沿中间白线裁开，得到两条四格书签。建议先打一张<strong>校准页</strong>。</p>
              </li>
            </ol>
            <p class="lfc-guide-note">
              米家一代没有 SELPHY 的「书签」模式；它的官方说明约有 1 mm 出血。这个版式已经留出 3 mm 安全区，
              但仍建议先试印校准。
            </p>
          </section>
        </section>

        <section class="lfc-controls" aria-label="照片和排版设置">
          <div v-if="notice" class="lfc-notice" :class="`is-${notice.tone}`" role="status">
            {{ notice.text }}
          </div>

          <section class="lfc-panel">
            <div class="lfc-panel-title">
              <span class="lfc-step-number">01</span>
              <h2>放入照片</h2>
              <span class="lfc-panel-caption">8 张 · 左列 01–04 / 右列 05–08</span>
            </div>

            <input
              ref="fileInput"
              class="lfc-file-input"
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              multiple
              @change="onFileChange"
            />

            <div
              class="lfc-dropzone"
              :class="{ 'is-busy': busy }"
              @dragover.prevent
              @drop.prevent="onFilesDrop"
            >
              <div class="lfc-dropzone-icon" aria-hidden="true">
                <span class="lfc-frame-icon"></span>
              </div>
              <div class="lfc-dropzone-copy">
                <strong>{{ filledCount ? '换一组照片' : '放入 8 张照片' }}</strong>
                <span>点这里选择，或把图片拖进来</span>
              </div>
              <button class="lfc-button lfc-button-accent" type="button" :disabled="busy" @click="pickBulk">
                {{ busy ? '读取中…' : filledCount ? '重新选择' : '选择照片' }}
              </button>
            </div>

            <div class="lfc-slot-board" aria-label="照片位置，拖拽可交换">
              <div class="lfc-slot-column">
                <button
                  v-for="index in [0, 1, 2, 3]"
                  :key="index"
                  class="lfc-slot"
                  :class="{
                    'is-selected': selectedIndex === index,
                    'is-empty': !slots[index]?.photo,
                    'is-drag-over': dragOverIndex === index && dragIndex !== index,
                  }"
                  type="button"
                  draggable="true"
                  :aria-label="`选择第 ${index + 1} 个位置`"
                  @click="selectSlot(index)"
                  @dragstart="startSlotDrag(index, $event)"
                  @dragover.prevent="dragOverIndex = index"
                  @dragleave="dragOverIndex = null"
                  @drop.prevent="dropOnSlot(index)"
                  @dragend="dragIndex = null; dragOverIndex = null"
                >
                  <span class="lfc-slot-index">{{ String(index + 1).padStart(2, '0') }}</span>
                  <span class="lfc-slot-thumb">
                    <img v-if="slots[index]?.photo" :src="slots[index]!.photo!.url" alt="" />
                    <span v-else class="lfc-slot-plus">＋</span>
                  </span>
                  <span class="lfc-slot-name">{{ slots[index]?.photo?.name ?? '添加照片' }}</span>
                </button>
              </div>
              <div class="lfc-slot-divider" aria-hidden="true"><span>裁切</span></div>
              <div class="lfc-slot-column">
                <button
                  v-for="index in [4, 5, 6, 7]"
                  :key="index"
                  class="lfc-slot"
                  :class="{
                    'is-selected': selectedIndex === index,
                    'is-empty': !slots[index]?.photo,
                    'is-drag-over': dragOverIndex === index && dragIndex !== index,
                  }"
                  type="button"
                  draggable="true"
                  :aria-label="`选择第 ${index + 1} 个位置`"
                  @click="selectSlot(index)"
                  @dragstart="startSlotDrag(index, $event)"
                  @dragover.prevent="dragOverIndex = index"
                  @dragleave="dragOverIndex = null"
                  @drop.prevent="dropOnSlot(index)"
                  @dragend="dragIndex = null; dragOverIndex = null"
                >
                  <span class="lfc-slot-index">{{ String(index + 1).padStart(2, '0') }}</span>
                  <span class="lfc-slot-thumb">
                    <img v-if="slots[index]?.photo" :src="slots[index]!.photo!.url" alt="" />
                    <span v-else class="lfc-slot-plus">＋</span>
                  </span>
                  <span class="lfc-slot-name">{{ slots[index]?.photo?.name ?? '添加照片' }}</span>
                </button>
              </div>
            </div>

            <div class="lfc-inline-actions">
              <button class="lfc-text-button" type="button" :disabled="filledCount === 0" @click="copyLeftToRight">
                左列复制到右列
              </button>
              <button class="lfc-text-button lfc-text-button-muted" type="button" :disabled="filledCount === 0" @click="clearAll">
                清空全部
              </button>
            </div>
            <p class="lfc-field-note">拖缩略图可交换位置。点空位可以单独添加照片。</p>
          </section>

          <section class="lfc-panel">
            <div class="lfc-panel-title">
              <span class="lfc-step-number">02</span>
              <h2>裁切与电影调色</h2>
              <span class="lfc-panel-caption">第 {{ String(selectedIndex + 1).padStart(2, '0') }} 张</span>
            </div>

            <template v-if="activeSlot.photo">
              <div class="lfc-photo-line">
                <span class="lfc-photo-line-name">{{ activeSlot.photo.name }}</span>
                <button class="lfc-text-button" type="button" @click="pickReplacement">替换照片</button>
                <button class="lfc-text-button lfc-text-button-muted" type="button" @click="removeActivePhoto">移除</button>
              </div>

              <div class="lfc-preset-label">调色预设 <span>· 不影响裁切</span></div>
              <div class="lfc-presets" role="group" aria-label="调色预设">
                <button
                  v-for="preset in FILM_PRESETS"
                  :key="preset.id"
                  class="lfc-preset"
                  :class="{ 'is-active': activePreset === preset.id }"
                  type="button"
                  :title="preset.note"
                  @click="applyPreset(preset.id)"
                >
                  {{ preset.label }}
                </button>
              </div>

              <div class="lfc-sliders">
                <label v-for="control in ADJUSTMENT_CONTROLS" :key="control.key" class="lfc-slider-row">
                  <span class="lfc-slider-name">{{ control.label }}</span>
                  <input
                    class="lfc-range"
                    type="range"
                    :min="control.min"
                    :max="control.max"
                    step="1"
                    :value="activeSlot.adjustments[control.key]"
                    @input="onAdjustmentInput(control.key, $event)"
                  />
                  <span class="lfc-slider-value">{{ activeSlot.adjustments[control.key] }}</span>
                </label>
              </div>

              <div class="lfc-crop-grid">
                <label class="lfc-slider-row">
                  <span class="lfc-slider-name">画面缩放</span>
                  <input
                    class="lfc-range"
                    type="range"
                    min="1"
                    max="3"
                    step="0.01"
                    :value="activeSlot.crop.zoom"
                    @input="onZoomInput"
                  />
                  <span class="lfc-slider-value">{{ Math.round(activeSlot.crop.zoom * 100) }}%</span>
                </label>
                <label class="lfc-slider-row">
                  <span class="lfc-slider-name">横向构图</span>
                  <input
                    class="lfc-range"
                    type="range"
                    min="-100"
                    max="100"
                    step="1"
                    :value="panPercent('x')"
                    @input="onPanInput('x', $event)"
                  />
                  <span class="lfc-slider-value">{{ panPercent('x') }}</span>
                </label>
                <label class="lfc-slider-row">
                  <span class="lfc-slider-name">纵向构图</span>
                  <input
                    class="lfc-range"
                    type="range"
                    min="-100"
                    max="100"
                    step="1"
                    :value="panPercent('y')"
                    @input="onPanInput('y', $event)"
                  />
                  <span class="lfc-slider-value">{{ panPercent('y') }}</span>
                </label>
              </div>

              <div class="lfc-inline-actions lfc-inline-actions-spread">
                <button class="lfc-text-button" type="button" @click="applyAdjustmentsToAll">调色应用到全部</button>
                <button class="lfc-text-button lfc-text-button-muted" type="button" @click="resetAdjustments">重置调色</button>
                <button class="lfc-text-button lfc-text-button-muted" type="button" @click="resetCrop">画面居中</button>
              </div>
            </template>
            <div v-else class="lfc-empty-editor">
              <span class="lfc-empty-mark">＋</span>
              <p>选中一个空位置开始。放好照片后，这里会出现调色、缩放和构图控制。</p>
              <button class="lfc-button lfc-button-ghost" type="button" @click="pickReplacement">为第 {{ selectedIndex + 1 }} 位添加照片</button>
            </div>
          </section>

          <section class="lfc-panel">
            <div class="lfc-panel-title">
              <span class="lfc-step-number">03</span>
              <h2>黑边、文字与裁切线</h2>
            </div>

            <div class="lfc-form-grid">
              <label class="lfc-field">
                <span>书签小字 <small>可选</small></span>
                <input v-model="settings.caption" type="text" maxlength="28" placeholder="例如：2026 · 旅行复盘" />
              </label>
              <label class="lfc-field">
                <span>日期 <small>可选</small></span>
                <input v-model="settings.dateText" type="text" maxlength="18" placeholder="例如：2026.12" />
              </label>
            </div>
            <p class="lfc-field-note">文字会印在两条书签底部的黑色留白里，不会出现在照片上。</p>

            <label class="lfc-check-row">
              <input v-model="settings.cutGuides" type="checkbox" />
              <span class="lfc-checkmark" aria-hidden="true"></span>
              <span>
                <strong>打印裁切线</strong>
                <small>白色细线会印出来，沿它裁开；建议保留。</small>
              </span>
            </label>
            <label class="lfc-check-row">
              <input v-model="settings.previewGuides" type="checkbox" />
              <span class="lfc-checkmark" aria-hidden="true"></span>
              <span>
                <strong>显示安全区参考线</strong>
                <small>仅在屏幕预览显示，不会进入导出图。</small>
              </span>
            </label>
          </section>

          <section class="lfc-panel lfc-export-panel">
            <div class="lfc-panel-title">
              <span class="lfc-step-number">04</span>
              <h2>导出印刷图</h2>
              <span class="lfc-panel-caption">固定 1200 × 1800 px</span>
            </div>
            <div class="lfc-export-spec">
              <div><span>画幅</span><strong>2:3 竖版 · 6 寸</strong></div>
              <div><span>分辨率</span><strong>300 DPI</strong></div>
              <div><span>内容</span><strong>{{ settings.cutGuides ? '带裁切线' : '仅照片与文字' }}</strong></div>
            </div>
            <button
              class="lfc-button lfc-button-accent lfc-button-wide"
              type="button"
              :disabled="!allFilled || exporting"
              @click="downloadExport('jpg')"
            >
              {{ exporting ? '正在生成…' : allFilled ? '下载 6 寸印刷版 JPG' : `还差 ${SLOT_COUNT - filledCount} 张照片` }}
            </button>
            <div class="lfc-export-actions">
              <button class="lfc-button lfc-button-ghost" type="button" :disabled="!allFilled || exporting" @click="downloadExport('png')">
                PNG（无损）
              </button>
              <button class="lfc-button lfc-button-ghost" type="button" :disabled="exporting" @click="downloadExport('png', true)">
                导出校准页
              </button>
            </div>
            <p class="lfc-field-note">
              校准页不会包含你的照片，只带占位框、刻度与裁切线。第一次打印建议先打它，确认米家没有裁掉两侧和中间留白。
            </p>
          </section>
        </section>
      </div>
    </main>

    <footer class="lfc-footer">
      <p>所有照片只在你的浏览器里处理，不会上传到服务器。</p>
      <p>
        基于
        <a href="https://github.com/goku-open/easy-collage" target="_blank" rel="noopener noreferrer">goku-open/easy-collage</a>
        改造 · Apache-2.0 · Made for the moments worth keeping.
      </p>
    </footer>
  </div>
</template>

<style scoped>
.lfc {
  --lfc-bg: #0b0a09;
  --lfc-panel: #151311;
  --lfc-panel-soft: #1c1916;
  --lfc-ink: #f3eee5;
  --lfc-muted: #958c7f;
  --lfc-faint: #6f675d;
  --lfc-line: rgba(243, 238, 229, 0.12);
  --lfc-accent: #e0b36a;
  --lfc-accent-bright: #f1c97f;
  --lfc-mint: #8edec7;
  --lfc-danger: #e99083;
  position: relative;
  min-height: 100vh;
  overflow: hidden;
  color: var(--lfc-ink);
  background:
    radial-gradient(circle at 12% -8%, rgba(203, 147, 80, 0.12), transparent 34rem),
    radial-gradient(circle at 96% 22%, rgba(92, 128, 123, 0.09), transparent 28rem),
    var(--lfc-bg);
  font-family: 'Helvetica Neue', 'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', sans-serif;
  font-size: 15px;
  line-height: 1.65;
  -webkit-font-smoothing: antialiased;
}

.lfc::before {
  position: absolute;
  inset: 0;
  z-index: 0;
  pointer-events: none;
  opacity: 0.16;
  background-image: url("data:image/svg+xml,%3Csvg viewBox='0 0 180 180' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='.22'/%3E%3C/svg%3E");
  content: '';
  mix-blend-mode: soft-light;
}

.lfc-header,
.lfc-main,
.lfc-footer {
  position: relative;
  z-index: 1;
  width: min(1240px, calc(100% - 48px));
  margin: 0 auto;
}

.lfc-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 86px;
  border-bottom: 1px solid var(--lfc-line);
}

.lfc-brand {
  display: inline-flex;
  align-items: center;
  gap: 12px;
  color: var(--lfc-ink);
  text-decoration: none;
}

.lfc-brand-mark {
  display: grid;
  width: 42px;
  height: 42px;
  place-items: center;
  border: 1px solid var(--lfc-accent);
  border-radius: 50%;
  color: var(--lfc-accent-bright);
  font-family: Georgia, 'Times New Roman', serif;
  font-size: 17px;
  letter-spacing: -1px;
}

.lfc-brand-copy {
  display: flex;
  flex-direction: column;
  gap: 3px;
  line-height: 1.1;
}

.lfc-brand-overline,
.lfc-kicker,
.lfc-eyebrow {
  color: var(--lfc-muted);
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.2em;
  text-transform: uppercase;
}

.lfc-brand-name {
  font-family: 'Songti SC', 'STSong', 'Noto Serif CJK SC', Georgia, serif;
  font-size: 21px;
  letter-spacing: 0.08em;
}

.lfc-nav {
  display: flex;
  align-items: center;
  gap: 24px;
  font-size: 13px;
}

.lfc-nav a {
  color: var(--lfc-muted);
  text-decoration: none;
  transition: color 0.2s ease;
}

.lfc-nav a:hover {
  color: var(--lfc-accent-bright);
}

.lfc-main {
  padding: 54px 0 64px;
}

.lfc-hero {
  max-width: 760px;
  margin-bottom: 46px;
}

.lfc-hero h1 {
  margin: 12px 0 16px;
  font-family: 'Songti SC', 'STSong', 'Noto Serif CJK SC', Georgia, serif;
  font-size: clamp(38px, 5.5vw, 72px);
  font-weight: 500;
  letter-spacing: -0.05em;
  line-height: 1.12;
}

.lfc-hero h1 em {
  color: var(--lfc-accent-bright);
  font-style: normal;
}

.lfc-lede {
  max-width: 560px;
  margin: 0;
  color: var(--lfc-muted);
  font-size: 16px;
  line-height: 1.9;
}

.lfc-workspace {
  display: grid;
  grid-template-columns: minmax(340px, 440px) minmax(0, 1fr);
  gap: 28px;
  align-items: start;
}

.lfc-preview-column {
  position: sticky;
  top: 20px;
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.lfc-preview-card,
.lfc-guide-card,
.lfc-panel {
  border: 1px solid var(--lfc-line);
  border-radius: 4px;
  background: rgba(21, 19, 17, 0.88);
  box-shadow: 0 26px 70px rgba(0, 0, 0, 0.24);
}

.lfc-preview-card {
  padding: 22px;
}

.lfc-preview-head,
.lfc-panel-title,
.lfc-photo-line {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
}

.lfc-preview-head h2,
.lfc-panel-title h2 {
  margin: 4px 0 0;
  font-family: 'Songti SC', 'STSong', 'Noto Serif CJK SC', Georgia, serif;
  font-size: 21px;
  font-weight: 500;
  letter-spacing: 0.01em;
}

.lfc-count {
  padding: 4px 10px;
  border: 1px solid var(--lfc-line);
  border-radius: 999px;
  color: var(--lfc-muted);
  font-family: Georgia, 'Times New Roman', serif;
  font-size: 13px;
}

.lfc-count.is-ready {
  border-color: rgba(142, 222, 199, 0.45);
  color: var(--lfc-mint);
}

.lfc-paper-wrap {
  position: relative;
  margin: 22px auto 16px;
  padding: 7px;
  width: min(100%, 380px);
  background: #22201d;
  box-shadow: 0 18px 42px rgba(0, 0, 0, 0.48);
}

.lfc-paper-wrap::before {
  position: absolute;
  inset: 0;
  border: 1px solid rgba(255, 255, 255, 0.11);
  content: '';
  pointer-events: none;
}

.lfc-paper {
  display: block;
  width: 100%;
  height: auto;
  aspect-ratio: 2 / 3;
  cursor: grab;
  touch-action: none;
  user-select: none;
}

.lfc-paper:active {
  cursor: grabbing;
}

.lfc-paper-corner {
  position: absolute;
  width: 14px;
  height: 14px;
  border-color: var(--lfc-accent);
  opacity: 0.8;
  pointer-events: none;
}

.lfc-paper-corner-top {
  top: 0;
  left: 0;
  border-top: 1px solid;
  border-left: 1px solid;
}

.lfc-paper-corner-bottom {
  right: 0;
  bottom: 0;
  border-right: 1px solid;
  border-bottom: 1px solid;
}

.lfc-loading {
  position: absolute;
  inset: 7px;
  display: grid;
  place-items: center;
  color: var(--lfc-ink);
  background: rgba(5, 5, 5, 0.68);
  font-size: 13px;
  letter-spacing: 0.12em;
}

.lfc-print-meta {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 5px 8px;
  color: var(--lfc-muted);
  font-family: Georgia, 'Times New Roman', serif;
  font-size: 11px;
  letter-spacing: 0.03em;
}

.lfc-meta-dot {
  color: var(--lfc-faint);
}

.lfc-preview-hint {
  display: flex;
  gap: 8px;
  align-items: flex-start;
  margin: 15px 0 0;
  padding-top: 14px;
  border-top: 1px solid var(--lfc-line);
  color: var(--lfc-muted);
  font-size: 12px;
  line-height: 1.75;
}

.lfc-hint-dot {
  flex: 0 0 auto;
  width: 5px;
  height: 5px;
  margin-top: 7px;
  border-radius: 50%;
  background: var(--lfc-accent);
}

.lfc-guide-card {
  padding: 22px;
}

.lfc-mini-badge {
  padding: 3px 9px;
  border: 1px solid var(--lfc-line);
  color: var(--lfc-muted);
  font-family: Georgia, 'Times New Roman', serif;
  font-size: 11px;
}

.lfc-steps {
  display: grid;
  gap: 11px;
  margin: 20px 0 16px;
  padding: 0;
  list-style: none;
}

.lfc-steps li {
  display: grid;
  grid-template-columns: 26px 1fr;
  gap: 10px;
  align-items: start;
}

.lfc-steps li > span {
  padding-top: 2px;
  color: var(--lfc-accent);
  font-family: Georgia, 'Times New Roman', serif;
  font-size: 12px;
}

.lfc-steps p {
  margin: 0;
  color: #b8b0a4;
  font-size: 13px;
  line-height: 1.7;
}

.lfc-steps strong {
  color: var(--lfc-ink);
  font-weight: 500;
}

.lfc-guide-note {
  margin: 0;
  padding-top: 14px;
  border-top: 1px solid var(--lfc-line);
  color: var(--lfc-faint);
  font-size: 11px;
  line-height: 1.75;
}

.lfc-controls {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}

.lfc-panel {
  padding: 22px 24px 24px;
}

.lfc-panel-title {
  align-items: baseline;
  justify-content: flex-start;
  flex-wrap: wrap;
  margin-bottom: 20px;
}

.lfc-step-number {
  margin-right: 2px;
  color: var(--lfc-accent);
  font-family: Georgia, 'Times New Roman', serif;
  font-size: 13px;
  letter-spacing: 0.08em;
}

.lfc-panel-title h2 {
  margin-right: auto;
  font-size: 19px;
}

.lfc-panel-caption {
  color: var(--lfc-faint);
  font-size: 11px;
  letter-spacing: 0.04em;
}

.lfc-file-input {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
}

.lfc-dropzone {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 15px;
  border: 1px dashed rgba(224, 179, 106, 0.42);
  background: rgba(224, 179, 106, 0.045);
  transition: border-color 0.2s ease, background 0.2s ease;
}

.lfc-dropzone:hover {
  border-color: rgba(224, 179, 106, 0.8);
  background: rgba(224, 179, 106, 0.08);
}

.lfc-dropzone.is-busy {
  opacity: 0.6;
}

.lfc-dropzone-icon {
  display: grid;
  flex: 0 0 auto;
  width: 36px;
  height: 36px;
  place-items: center;
  border: 1px solid rgba(224, 179, 106, 0.35);
  border-radius: 50%;
}

.lfc-frame-icon {
  position: relative;
  display: block;
  width: 15px;
  height: 17px;
  border: 1px solid var(--lfc-accent);
}

.lfc-frame-icon::after {
  position: absolute;
  top: 4px;
  left: 4px;
  width: 7px;
  height: 7px;
  border-top: 1px solid var(--lfc-accent);
  border-left: 1px solid var(--lfc-accent);
  content: '';
}

.lfc-dropzone-copy {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
}

.lfc-dropzone-copy strong {
  font-size: 14px;
  font-weight: 500;
}

.lfc-dropzone-copy span {
  overflow: hidden;
  color: var(--lfc-muted);
  font-size: 11px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.lfc-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 36px;
  padding: 7px 14px;
  border: 1px solid transparent;
  border-radius: 2px;
  color: var(--lfc-ink);
  font: inherit;
  font-size: 12px;
  line-height: 1.25;
  cursor: pointer;
  transition: border-color 0.2s ease, background 0.2s ease, color 0.2s ease, transform 0.2s ease;
}

.lfc-button:hover:not(:disabled) {
  transform: translateY(-1px);
}

.lfc-button:disabled {
  cursor: not-allowed;
  opacity: 0.42;
}

.lfc-button-accent {
  color: #20170c;
  background: var(--lfc-accent);
  font-weight: 600;
}

.lfc-button-accent:hover:not(:disabled) {
  background: var(--lfc-accent-bright);
}

.lfc-button-ghost {
  border-color: var(--lfc-line);
  background: transparent;
}

.lfc-button-ghost:hover:not(:disabled) {
  border-color: rgba(224, 179, 106, 0.55);
  color: var(--lfc-accent-bright);
}

.lfc-button-wide {
  width: 100%;
  min-height: 46px;
  font-size: 13px;
}

.lfc-slot-board {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 24px minmax(0, 1fr);
  gap: 7px;
  align-items: stretch;
  margin-top: 18px;
}

.lfc-slot-column {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.lfc-slot-divider {
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--lfc-faint);
  font-size: 10px;
  writing-mode: vertical-rl;
  letter-spacing: 0.16em;
}

.lfc-slot-divider::before,
.lfc-slot-divider::after {
  flex: 1;
  width: 1px;
  background: var(--lfc-line);
  content: '';
}

.lfc-slot-divider span {
  padding: 8px 0;
}

.lfc-slot {
  display: grid;
  grid-template-columns: 22px 58px minmax(0, 1fr);
  gap: 8px;
  align-items: center;
  min-width: 0;
  padding: 5px 7px;
  border: 1px solid transparent;
  border-radius: 2px;
  color: var(--lfc-ink);
  background: transparent;
  font: inherit;
  text-align: left;
  cursor: pointer;
  transition: border-color 0.15s ease, background 0.15s ease;
}

.lfc-slot:hover {
  border-color: var(--lfc-line);
  background: rgba(255, 255, 255, 0.035);
}

.lfc-slot.is-selected {
  border-color: rgba(224, 179, 106, 0.68);
  background: rgba(224, 179, 106, 0.075);
}

.lfc-slot.is-drag-over {
  border-color: var(--lfc-mint);
  background: rgba(142, 222, 199, 0.08);
}

.lfc-slot-index {
  align-self: start;
  padding-top: 2px;
  color: var(--lfc-accent);
  font-family: Georgia, 'Times New Roman', serif;
  font-size: 11px;
}

.lfc-slot-thumb {
  display: grid;
  width: 58px;
  height: 40px;
  place-items: center;
  overflow: hidden;
  background: #0c0c0c;
}

.lfc-slot-thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.lfc-slot-plus {
  color: var(--lfc-faint);
  font-size: 18px;
  font-weight: 300;
}

.lfc-slot-name {
  overflow: hidden;
  color: var(--lfc-muted);
  font-size: 11px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.lfc-slot.is-empty .lfc-slot-name {
  color: var(--lfc-faint);
}

.lfc-inline-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 14px;
  margin-top: 17px;
}

.lfc-inline-actions-spread {
  justify-content: space-between;
  gap: 7px 12px;
}

.lfc-text-button {
  padding: 0;
  border: 0;
  border-bottom: 1px solid rgba(224, 179, 106, 0.42);
  color: var(--lfc-accent-bright);
  background: transparent;
  font: inherit;
  font-size: 12px;
  line-height: 1.5;
  cursor: pointer;
}

.lfc-text-button:hover:not(:disabled) {
  border-bottom-color: var(--lfc-accent-bright);
}

.lfc-text-button-muted {
  border-bottom-color: var(--lfc-line);
  color: var(--lfc-muted);
}

.lfc-text-button:disabled {
  cursor: not-allowed;
  opacity: 0.35;
}

.lfc-field-note {
  margin: 12px 0 0;
  color: var(--lfc-faint);
  font-size: 11px;
  line-height: 1.7;
}

.lfc-notice {
  position: sticky;
  top: 10px;
  z-index: 5;
  padding: 11px 14px;
  border: 1px solid rgba(142, 222, 199, 0.38);
  background: #18201d;
  color: var(--lfc-mint);
  font-size: 12px;
  line-height: 1.6;
  box-shadow: 0 12px 28px rgba(0, 0, 0, 0.24);
}

.lfc-notice.is-error {
  border-color: rgba(233, 144, 131, 0.45);
  background: #211715;
  color: var(--lfc-danger);
}

.lfc-notice.is-info {
  border-color: var(--lfc-line);
  background: #1b1916;
  color: #c5bcb0;
}

.lfc-empty-editor {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 12px;
  padding: 13px 0 0;
  color: var(--lfc-muted);
}

.lfc-empty-mark {
  display: grid;
  width: 34px;
  height: 34px;
  place-items: center;
  border: 1px dashed var(--lfc-faint);
  border-radius: 50%;
  color: var(--lfc-faint);
  font-size: 19px;
  font-weight: 300;
}

.lfc-empty-editor p {
  max-width: 400px;
  margin: 0;
  font-size: 13px;
}

.lfc-photo-line {
  align-items: center;
  justify-content: flex-start;
  margin-bottom: 16px;
}

.lfc-photo-line-name {
  flex: 1 1 auto;
  overflow: hidden;
  min-width: 0;
  font-size: 13px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.lfc-preset-label {
  margin-bottom: 8px;
  color: var(--lfc-muted);
  font-size: 12px;
}

.lfc-preset-label span {
  color: var(--lfc-faint);
  font-size: 11px;
}

.lfc-presets {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 17px;
}

.lfc-preset {
  padding: 6px 12px;
  border: 1px solid var(--lfc-line);
  border-radius: 999px;
  color: var(--lfc-muted);
  background: transparent;
  font: inherit;
  font-size: 12px;
  cursor: pointer;
  transition: border-color 0.15s ease, color 0.15s ease, background 0.15s ease;
}

.lfc-preset:hover {
  border-color: rgba(224, 179, 106, 0.48);
  color: var(--lfc-ink);
}

.lfc-preset.is-active {
  border-color: var(--lfc-accent);
  color: #21180c;
  background: var(--lfc-accent);
}

.lfc-sliders,
.lfc-crop-grid {
  display: grid;
  gap: 3px;
}

.lfc-crop-grid {
  margin-top: 11px;
  padding-top: 9px;
  border-top: 1px solid var(--lfc-line);
}

.lfc-slider-row {
  display: grid;
  grid-template-columns: 62px minmax(0, 1fr) 34px;
  gap: 10px;
  align-items: center;
  min-height: 27px;
  color: var(--lfc-muted);
  font-size: 12px;
}

.lfc-slider-name {
  white-space: nowrap;
}

.lfc-slider-value {
  color: var(--lfc-faint);
  font-family: Georgia, 'Times New Roman', serif;
  font-size: 11px;
  text-align: right;
}

.lfc-range {
  width: 100%;
  height: 14px;
  margin: 0;
  accent-color: var(--lfc-accent);
  cursor: pointer;
}

.lfc-form-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}

.lfc-field {
  display: flex;
  flex-direction: column;
  gap: 5px;
  color: var(--lfc-muted);
  font-size: 12px;
}

.lfc-field small {
  margin-left: 4px;
  color: var(--lfc-faint);
  font-size: 10px;
}

.lfc-field input {
  width: 100%;
  padding: 8px 10px;
  border: 1px solid var(--lfc-line);
  border-radius: 2px;
  outline: none;
  color: var(--lfc-ink);
  background: rgba(255, 255, 255, 0.025);
  font: inherit;
  font-size: 13px;
  transition: border-color 0.2s ease;
}

.lfc-field input::placeholder {
  color: var(--lfc-faint);
}

.lfc-field input:focus {
  border-color: rgba(224, 179, 106, 0.7);
}

.lfc-check-row {
  display: grid;
  grid-template-columns: 16px 1fr;
  gap: 9px;
  align-items: start;
  margin-top: 14px;
  cursor: pointer;
}

.lfc-check-row input {
  position: absolute;
  opacity: 0;
}

.lfc-checkmark {
  position: relative;
  display: block;
  width: 14px;
  height: 14px;
  margin-top: 4px;
  border: 1px solid var(--lfc-faint);
  border-radius: 2px;
}

.lfc-check-row input:checked + .lfc-checkmark {
  border-color: var(--lfc-accent);
  background: var(--lfc-accent);
}

.lfc-check-row input:checked + .lfc-checkmark::after {
  position: absolute;
  top: 1px;
  left: 4px;
  width: 4px;
  height: 8px;
  border-right: 1px solid #21180c;
  border-bottom: 1px solid #21180c;
  content: '';
  transform: rotate(42deg);
}

.lfc-check-row strong,
.lfc-check-row small {
  display: block;
}

.lfc-check-row strong {
  color: #c5bcb0;
  font-size: 12px;
  font-weight: 500;
}

.lfc-check-row small {
  margin-top: 1px;
  color: var(--lfc-faint);
  font-size: 11px;
  line-height: 1.6;
}

.lfc-export-panel {
  border-color: rgba(224, 179, 106, 0.28);
  background: linear-gradient(140deg, rgba(224, 179, 106, 0.06), rgba(21, 19, 17, 0.92) 46%);
}

.lfc-export-spec {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
  margin-bottom: 17px;
  padding: 11px 0;
  border-top: 1px solid var(--lfc-line);
  border-bottom: 1px solid var(--lfc-line);
}

.lfc-export-spec div {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.lfc-export-spec span {
  color: var(--lfc-faint);
  font-size: 10px;
  letter-spacing: 0.08em;
}

.lfc-export-spec strong {
  overflow: hidden;
  color: #cbbc9f;
  font-size: 11px;
  font-weight: 500;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.lfc-export-actions {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
  margin-top: 8px;
}

.lfc-footer {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 8px 24px;
  padding: 22px 0 42px;
  border-top: 1px solid var(--lfc-line);
  color: var(--lfc-faint);
  font-size: 11px;
}

.lfc-footer p {
  margin: 0;
}

.lfc-footer a {
  color: var(--lfc-muted);
  text-underline-offset: 3px;
}

@media (max-width: 1040px) {
  .lfc-workspace {
    grid-template-columns: minmax(280px, 360px) minmax(0, 1fr);
    gap: 20px;
  }

  .lfc-panel {
    padding: 20px;
  }

  .lfc-slot {
    grid-template-columns: 18px 46px minmax(0, 1fr);
    gap: 6px;
  }

  .lfc-slot-thumb {
    width: 46px;
    height: 32px;
  }
}

@media (max-width: 800px) {
  .lfc-header,
  .lfc-main,
  .lfc-footer {
    width: min(100% - 28px, 620px);
  }

  .lfc-header {
    min-height: 72px;
  }

  .lfc-brand-overline {
    font-size: 8px;
  }

  .lfc-nav {
    gap: 12px;
    font-size: 12px;
  }

  .lfc-main {
    padding: 34px 0 46px;
  }

  .lfc-hero {
    margin-bottom: 30px;
  }

  .lfc-lede {
    font-size: 14px;
  }

  .lfc-workspace {
    grid-template-columns: 1fr;
  }

  .lfc-preview-column {
    position: static;
  }

  .lfc-preview-card {
    padding: 16px;
  }

  .lfc-paper-wrap {
    width: min(100%, 380px);
  }

  .lfc-guide-card {
    order: 3;
  }

  .lfc-controls {
    order: 2;
  }
}

@media (max-width: 430px) {
  .lfc-brand-mark {
    width: 34px;
    height: 34px;
    font-size: 14px;
  }

  .lfc-brand-name {
    font-size: 17px;
  }

  .lfc-brand-overline {
    display: none;
  }

  .lfc-nav a[href='#print-guide'] {
    display: none;
  }

  .lfc-panel {
    padding: 17px 15px 19px;
  }

  .lfc-dropzone {
    flex-wrap: wrap;
  }

  .lfc-dropzone-copy {
    flex-basis: calc(100% - 54px);
  }

  .lfc-dropzone .lfc-button {
    width: 100%;
  }

  .lfc-slot-board {
    gap: 3px;
  }

  .lfc-slot {
    grid-template-columns: 16px minmax(0, 1fr);
    padding: 4px;
  }

  .lfc-slot-thumb {
    width: 100%;
    height: auto;
    aspect-ratio: 3 / 2;
  }

  .lfc-slot-name {
    display: none;
  }

  .lfc-slot-divider {
    font-size: 9px;
  }

  .lfc-form-grid,
  .lfc-export-actions {
    grid-template-columns: 1fr;
  }

  .lfc-export-spec {
    grid-template-columns: 1fr 1fr;
  }

  .lfc-slider-row {
    grid-template-columns: 56px minmax(0, 1fr) 30px;
    gap: 7px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .lfc *,
  .lfc *::before,
  .lfc *::after {
    scroll-behavior: auto !important;
    transition-duration: 0.01ms !important;
    animation-duration: 0.01ms !important;
  }
}
</style>
