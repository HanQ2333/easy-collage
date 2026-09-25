import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { useAppStore } from './app'

describe('useAppStore', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  describe('步骤管理', () => {
    it('初始步骤为 template', () => {
      const store = useAppStore()
      expect(store.currentStep).toBe('template')
      expect(store.stepIndex).toBe(0)
      expect(store.progress).toBe(25)
    })

    it('初始不能返回上一步', () => {
      const store = useAppStore()
      expect(store.canGoPrevious).toBe(false)
    })

    it('nextStep 依次前进', () => {
      const store = useAppStore()
      store.nextStep()
      expect(store.currentStep).toBe('upload')
      store.nextStep()
      expect(store.currentStep).toBe('edit')
      store.nextStep()
      expect(store.currentStep).toBe('export')
    })

    it('到 export 后不能再前进', () => {
      const store = useAppStore()
      store.jumpToStep('export')
      expect(store.canGoNext).toBe(false)
      store.nextStep()
      expect(store.currentStep).toBe('export')
    })

    it('previousStep 后退', () => {
      const store = useAppStore()
      store.jumpToStep('edit')
      store.previousStep()
      expect(store.currentStep).toBe('upload')
    })

    it('jumpToStep 跳转并更新索引与进度', () => {
      const store = useAppStore()
      store.jumpToStep('edit')
      expect(store.currentStep).toBe('edit')
      expect(store.stepIndex).toBe(2)
      expect(store.progress).toBe(75)
    })

    it('export 步骤进度为 100', () => {
      const store = useAppStore()
      store.jumpToStep('export')
      expect(store.progress).toBe(100)
    })
  })

  describe('加载与错误', () => {
    it('setLoading 设置加载状态', () => {
      const store = useAppStore()
      store.setLoading(true)
      expect(store.isLoading).toBe(true)
      store.setLoading(false)
      expect(store.isLoading).toBe(false)
    })

    it('setError 设置错误并停止加载', () => {
      const store = useAppStore()
      store.startLoading()
      store.setError('出错了')
      expect(store.error).toBe('出错了')
      expect(store.isLoading).toBe(false)
    })

    it('clearError 清除错误', () => {
      const store = useAppStore()
      store.setError('x')
      store.clearError()
      expect(store.error).toBeNull()
    })
  })

  describe('侧边栏与弹窗', () => {
    it('toggleSidebar 切换开合', () => {
      const store = useAppStore()
      const initial = store.sidebarOpen
      store.toggleSidebar()
      expect(store.sidebarOpen).toBe(!initial)
    })

    it('setMobile(true) 关闭侧边栏', () => {
      const store = useAppStore()
      store.setMobile(true)
      expect(store.isMobile).toBe(true)
      expect(store.sidebarOpen).toBe(false)
    })

    it('关于/帮助弹窗开关', () => {
      const store = useAppStore()
      store.openAboutModal()
      expect(store.isAboutModalOpen).toBe(true)
      store.closeAboutModal()
      expect(store.isAboutModalOpen).toBe(false)

      store.openHelpModal()
      expect(store.isHelpModalOpen).toBe(true)
      store.closeHelpModal()
      expect(store.isHelpModalOpen).toBe(false)
    })

    it('模板/参数抽屉开关', () => {
      const store = useAppStore()
      store.openTemplates()
      expect(store.isTemplatesOpen).toBe(true)
      store.closeTemplates()
      expect(store.isTemplatesOpen).toBe(false)

      store.openParameters()
      expect(store.isParametersOpen).toBe(true)
      store.closeParameters()
      expect(store.isParametersOpen).toBe(false)
    })
  })

  describe('通知', () => {
    beforeEach(() => vi.useFakeTimers())
    afterEach(() => vi.useRealTimers())

    it('showSuccess 添加成功通知', () => {
      const store = useAppStore()
      store.showSuccess('标题', '内容')
      expect(store.notifications).toHaveLength(1)
      expect(store.notifications[0].type).toBe('success')
      expect(store.notifications[0].title).toBe('标题')
      expect(store.notifications[0].message).toBe('内容')
    })

    it('showError 添加错误通知', () => {
      const store = useAppStore()
      store.showError('错', '详情')
      expect(store.notifications[0].type).toBe('error')
    })

    it('showWarning / showInfo 类型正确', () => {
      const store = useAppStore()
      store.showWarning('w')
      store.showInfo('i')
      expect(store.notifications.map(n => n.type)).toEqual(['warning', 'info'])
    })

    it('removeNotification 移除指定通知', () => {
      const store = useAppStore()
      store.showSuccess('a')
      const id = store.notifications[0].id
      store.removeNotification(id)
      expect(store.notifications).toHaveLength(0)
    })

    it('clearNotifications 清空全部', () => {
      const store = useAppStore()
      store.showSuccess('a')
      store.showInfo('b')
      store.clearNotifications()
      expect(store.notifications).toHaveLength(0)
    })

    it('通知到期后自动移除', () => {
      const store = useAppStore()
      store.showSuccess('a')
      expect(store.notifications).toHaveLength(1)
      vi.advanceTimersByTime(5000)
      expect(store.notifications).toHaveLength(0)
    })

    it('duration 为 0 时通知常驻不移除', () => {
      const store = useAppStore()
      store.addNotification({ type: 'info', title: '常驻', duration: 0 })
      vi.advanceTimersByTime(60000)
      expect(store.notifications).toHaveLength(1)
    })
  })
})
