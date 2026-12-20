import { createRouter, createWebHistory } from 'vue-router'
import PuzzleEditor from '../views/PuzzleEditor.vue'
import LifeFourCutView from '../views/LifeFourCutView.vue'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/',
      name: 'life-four-cut',
      component: LifeFourCutView,
      meta: {
        title: '人生四格 · 6 寸双联书签',
      },
    },
    {
      path: '/classic',
      name: 'puzzle-editor',
      component: PuzzleEditor,
      meta: {
        title: '经典拼图',
      },
    }
  ],
})

// 路由守卫：设置页面标题
router.beforeEach((to) => {
  document.title = (to.meta?.title as string) || '人生四格'
})

export default router
