import { createRouter, createWebHistory } from 'vue-router'
import HomeView from '@/views/HomeView.vue'
import { appConfig } from '@/config/app'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    { path: '/', name: 'home', component: HomeView, meta: { title: 'Početna' } },
    {
      path: '/explore',
      name: 'explore',
      component: () => import('@/views/ExploreView.vue'),
      meta: { title: 'Provjeri zapis' },
    },
    {
      path: '/novi', name: 'new-record', component: () => import('@/views/NewRecordView.vue'),
      meta: { title: 'Novi zapis' },
    },
    {
      path: '/zapisi', name: 'records', component: () => import('@/views/RecordsView.vue'),
      meta: { title: 'Svi zapisi' },
    },
    {
      path: '/dokaz/:id', name: 'proof', component: () => import('@/views/ProofView.vue'),
      meta: { title: 'ProofNews dokaz' },
    },
    {
      path: '/profile',
      name: 'profile',
      component: () => import('@/views/ProfileView.vue'),
      meta: { title: 'Profil' },
    },
    {
      path: '/postavke',
      name: 'settings',
      component: () => import('@/views/SettingsView.vue'),
      meta: { title: 'Postavke' },
    },
    {
      path: '/:pathMatch(.*)*',
      name: 'not-found',
      component: () => import('@/views/NotFoundView.vue'),
      meta: { title: 'Stranica nije pronađena' },
    },
  ],
  scrollBehavior() {
    return { top: 0 }
  },
})

router.afterEach((to) => {
  const title = to.meta.title as string | undefined
  document.title = title ? `${title} · ${appConfig.name}` : appConfig.name
})

export default router
