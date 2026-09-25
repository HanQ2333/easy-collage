<script setup lang="ts">
import {
  TransitionRoot,
  TransitionChild,
  Dialog,
  DialogPanel,
  DialogTitle,
} from '@headlessui/vue'
import { XMarkIcon } from '@heroicons/vue/24/outline'
import { useAppStore } from '@/stores/app'

const appStore = useAppStore()
</script>

<template>
  <TransitionRoot appear :show="appStore.isAboutModalOpen" as="template">
    <Dialog as="div" @close="appStore.closeAboutModal" class="relative z-50">
      <TransitionChild
        as="template"
        enter="duration-300 ease-out"
        enter-from="opacity-0"
        enter-to="opacity-100"
        leave="duration-200 ease-in"
        leave-from="opacity-100"
        leave-to="opacity-0"
      >
        <div class="fixed inset-0 bg-black/30 backdrop-blur-sm" />
      </TransitionChild>

      <div class="fixed inset-0 overflow-y-auto">
        <div class="flex min-h-full items-center justify-center p-4 text-center">
          <TransitionChild
            as="template"
            enter="duration-300 ease-out"
            enter-from="opacity-0 scale-95"
            enter-to="opacity-100 scale-100"
            leave="duration-200 ease-in"
            leave-from="opacity-100 scale-100"
            leave-to="opacity-0 scale-95"
          >
            <DialogPanel class="w-full max-w-md transform overflow-hidden rounded-2xl bg-white dark:bg-gray-800 p-8 text-left align-middle shadow-xl transition-all">
              <button @click="appStore.closeAboutModal" class="absolute top-4 right-4 p-2 rounded-full hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors">
                <XMarkIcon class="w-6 h-6 text-gray-500 dark:text-gray-400" />
              </button>

              <div class="flex flex-col items-center text-center">
                <img src="@/assets/app-logo.svg" alt="简单拼图" class="h-14 w-14 rounded-xl object-cover" />
                <DialogTitle as="h3" class="mt-4 text-2xl font-bold leading-6 text-gray-900 dark:text-white">
                  简单拼图
                </DialogTitle>
                <p class="mt-4 text-sm font-semibold text-gray-600 dark:text-gray-300">
                  作者：赛博探长彪哥
                </p>
                <p class="mt-2 text-sm text-gray-500 dark:text-gray-400">
                  一个简单，开源，不上传数据，纯本地处理的拼图工具
                </p>

                <div class="mt-8 w-full border-t border-gray-200 dark:border-gray-700"></div>

                <p class="mt-8 text-sm font-medium text-gray-700 dark:text-gray-300">关注作者公众号</p>
                <img src="@/assets/gzh.jpg" alt="公众号二维码" class="mt-4 h-40 w-40 rounded-lg object-cover" />
              </div>

               <div class="mt-8 text-center">
                <button
                  type="button"
                  class="inline-flex justify-center rounded-md border border-transparent bg-primary-100 dark:bg-primary-900/50 px-6 py-2 text-sm font-medium text-primary-900 dark:text-primary-200 hover:bg-primary-200 dark:hover:bg-primary-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-gray-800 transition-colors"
                  @click="appStore.closeAboutModal"
                >
                  关闭
                </button>
              </div>
            </DialogPanel>
          </TransitionChild>
        </div>
      </div>
    </Dialog>
  </TransitionRoot>
</template>
