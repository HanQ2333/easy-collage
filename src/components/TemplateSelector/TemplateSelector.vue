<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import type { ComponentPublicInstance } from 'vue'
import { useTemplateStore } from '@/stores/template'
import { useAppStore } from '@/stores/app'
import TemplateItem from './TemplateItem.vue'

import { ChevronDownIcon } from '@heroicons/vue/24/outline'

const templateStore = useTemplateStore()
const appStore = useAppStore()

const activeImageCount = ref<number>(templateStore.availableImageCounts[0] || 2)
const scrollContainerRef = ref<HTMLElement | null>(null)
const groupRefs = ref<Map<number, HTMLElement>>(new Map())
let observer: IntersectionObserver | null = null

// 固定显示的前4个数量 tab
const fixedCounts = [2, 3, 4, 5]
// 超出前4个的数量（6/7/8/9），用于"更多"下拉
const extraCounts = computed(() =>
  templateStore.availableImageCounts.filter((c: number) => c > 5)
)
// 下拉展开状态
const dropdownOpen = ref(false)
// 第5个 tab 的文字：滚在2-5时显示"更多"，滚到6+显示对应数字
const dynamicTabLabel = computed(() =>
  activeImageCount.value <= 5 ? '更多' : String(activeImageCount.value)
)

function toggleDropdown() {
  dropdownOpen.value = !dropdownOpen.value
}

function closeDropdown() {
  dropdownOpen.value = false
}

function selectCount(count: number) {
  closeDropdown()
  scrollToGroup(count)
}

function onDocClick() {
  closeDropdown()
}

const setGroupRef = (el: Element | ComponentPublicInstance | null, count: number) => {
  if (el instanceof HTMLElement) {
    groupRefs.value.set(count, el)
  }
}

function selectTemplate(id: string) {
  templateStore.setTemplate(id)
  appStore.showSuccess('模板已应用', '新的布局已在画布上更新。')
  // 移动端：选择模板后自动关闭抽屉
  if (window.innerWidth < 1024) {
    appStore.closeTemplates()
  }
}

function scrollToGroup(count: number) {
  const element = groupRefs.value.get(count)
  if (element) {
    element.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
}

onMounted(() => {
  const options = {
    root: scrollContainerRef.value,
    rootMargin: '0px',
    threshold: 0.5 // 当元素50%可见时触发
  }

  observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        const count = Number(entry.target.getAttribute('data-count'))
        if (count) {
          activeImageCount.value = count
        }
      }
    })
  }, options)

  groupRefs.value.forEach(el => {
    observer?.observe(el)
  })

  document.addEventListener('click', onDocClick)
})

onBeforeUnmount(() => {
  if (observer) {
    observer.disconnect()
  }
  document.removeEventListener('click', onDocClick)
})
</script>

<template>
  <div class="flex flex-col h-full">
    <!-- 顶部导航 -->
    <div class="px-4 pt-0 pb-2">
      <div class="relative">
        <div class="grid grid-cols-5 gap-1">
          <button
            v-for="count in fixedCounts"
            :key="`btn-${count}`"
            @click="scrollToGroup(count)"
            :class="[
              'px-0 py-2 text-sm font-semibold rounded-[9px] transition-all duration-200 whitespace-nowrap',
              activeImageCount === count
                ? 'bg-primary-500 text-gray-900 font-bold shadow'
                : 'bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-300 dark:hover:bg-gray-600'
            ]"
          >
            {{ count }}
          </button>

          <!-- 第5个：动态下拉（更多 / 6/7/8/9） -->
          <div class="relative">
            <button
              @click.stop="toggleDropdown()"
              :class="[
                'w-full px-0 py-2 text-sm font-semibold rounded-[9px] transition-all duration-200 whitespace-nowrap inline-flex items-center justify-center gap-1',
                activeImageCount > 5
                  ? 'bg-primary-500 text-gray-900 font-bold shadow'
                  : 'bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-300 dark:hover:bg-gray-600'
              ]"
            >
              {{ dynamicTabLabel }}
              <ChevronDownIcon class="w-3.5 h-3.5" />
            </button>
            <!-- 下拉列表：6/7/8/9 -->
            <div
              v-if="dropdownOpen"
              class="absolute top-full left-0 mt-1 w-full z-30 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg shadow-lg overflow-hidden"
            >
              <button
                v-for="c in extraCounts"
                :key="`extra-${c}`"
                @click="selectCount(c)"
                :class="[
                  'block w-full text-left px-3 py-2 text-sm transition-colors',
                  activeImageCount === c
                    ? 'bg-primary-500/10 text-primary-600 dark:text-primary-300 font-bold'
                    : 'text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700'
                ]"
              >
                {{ c }}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- 模板列表 -->
    <div ref="scrollContainerRef" class="flex-1 min-h-0 overflow-y-auto px-4 space-y-6">
      <div 
        v-for="count in templateStore.availableImageCounts"
        :key="`group-${count}`"
        :ref="(el) => setGroupRef(el, count)"
        :data-count="count"
        class="pt-2"
      >
        <div class="relative py-2">
          <hr class="absolute top-1/2 -translate-y-1/2 w-full border-t border-gray-200 dark:border-gray-700" />
          <h4 class="relative text-center bg-gray-100 dark:bg-gray-800 px-2 w-fit mx-auto">
            <span class="text-xl font-bold text-gray-800 dark:text-gray-200">{{ count }}</span>
            <span class="text-sm text-gray-500 dark:text-gray-400 ml-1">张</span>
          </h4>
        </div>

        <div class="grid grid-cols-2 gap-2.5 mt-2">
          <TemplateItem
            v-for="template in templateStore.templates[count]?.templates"
            :key="template.id"
            :template="template"
            :is-selected="templateStore.currentTemplateId === template.id"
            @select="selectTemplate(template.id)"
          />
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.scrollbar-thin {
  scrollbar-width: thin;
  scrollbar-color: #a0aec0 #edf2f7;
}
.dark .scrollbar-thin {
  scrollbar-color: #4a5568 #2d3748;
}
.scrollbar-thin::-webkit-scrollbar {
  height: 6px;
}
.scrollbar-thin::-webkit-scrollbar-track {
  background: transparent;
}
.scrollbar-thin::-webkit-scrollbar-thumb {
  background-color: #d1d5db;
  border-radius: 20px;
}
.dark .scrollbar-thin::-webkit-scrollbar-thumb {
  background-color: #4b5563;
}

/* 确保 sticky-header 背景与容器背景一致 */
.sticky {
  /* backdrop-filter: blur(5px); */ /* 可选：添加模糊效果 */
}
</style>
