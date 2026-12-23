import { createRouter, createWebHistory } from 'vue-router'
import { warmApi } from '../api.js'
import { routeRecovery } from '../recovery/index.js'
import { recoverableLoader, observeHistory, installRecovery } from '../recovery/route-recovery.mjs'
import { isFamilyPath } from '../utils/familyPath.js'
import { HANT_PREFIX, isHantPath, stripHant, toHant } from '../i18n/hant.js'

const Home = () => import('../pages/Home.vue')
const BuddhaPage = () => import('../pages/BuddhaPage.vue')
const AncestorPage = () => import('../pages/AncestorPage.vue')
const AncestorsPage = () => import('../pages/AncestorsPage.vue')
const GuidePage = () => import('../pages/GuidePage.vue')
const TopicPage = () => import('../pages/TopicPage.vue')
const NianfoPage = recoverableLoader(() => import('../pages/NianfoPage.vue'))
const SutraPage = () => import('../pages/SutraPage.vue')
const NianjingPage = () => import('../pages/NianjingPage.vue')
const LifoPage = () => import('../pages/LifoPage.vue')
const QifuPage = () => import('../pages/QifuPage.vue')
const QiucaiPage = () => import('../pages/QiucaiPage.vue')
const FangweiPage = () => import('../pages/FangweiPage.vue')
const RuzhaiPage = () => import('../pages/RuzhaiPage.vue')
const FamilyShrinePage = () => import('../pages/FamilyShrinePage.vue')
const AboutPage = () => import('../pages/AboutPage.vue')
const NotFoundPage = () => import('../pages/NotFoundPage.vue')

function withTrailingSlashTarget(target) {
  if (typeof target === 'string') {
    if (!target || target === '/' || target.startsWith('http')) return target
    const match = target.match(/^([^?#]+)(.*)$/)
    if (!match) return target
    const [, path, suffix] = match
    if (path === '/' || path.endsWith('/')) return target
    return `${path}/${suffix}`
  }

  if (target && typeof target === 'object' && 'path' in target && typeof target.path === 'string') {
    if (!target.path || target.path === '/' || target.path.endsWith('/')) return target
    return { ...target, path: `${target.path}/` }
  }

  return target
}

const PAGE_ROUTES = [
    { path: '/', component: Home },
    { path: '/guide/:slug', component: GuidePage },
    { path: '/topic/:slug', component: TopicPage },
    { path: '/rituals/:slug', component: TopicPage },
    { path: '/prayers/:slug', component: TopicPage },
    { path: '/texts/:slug', component: TopicPage },
    { path: '/buddha/:slug', component: BuddhaPage },
    { path: '/ancestor/:slug', component: AncestorPage },
    { path: '/ancestors', component: AncestorsPage },
    { path: '/nianfo', component: NianfoPage },
    { path: '/jing', component: SutraPage },
    { path: '/jing/:slug', component: SutraPage },
    { path: '/lifo', component: LifoPage },
    { path: '/qifu', component: QifuPage },
    { path: '/nianjing', component: NianjingPage },
    { path: '/nianjing/:slug', component: NianjingPage },
    { path: '/qiucai', component: QiucaiPage },
    { path: '/qiucai/:slug', component: QiucaiPage },
    { path: '/jia', component: FamilyShrinePage },
    { path: '/about', component: AboutPage },
    { path: '/caishen-fangwei', component: FangweiPage },
    { path: '/caishen-fangwei/:date', component: FangweiPage },
    { path: '/ruzhai-jiri', component: RuzhaiPage },
    { path: '/ruzhai-jiri/:month', component: RuzhaiPage },
]

// 繁体版：每个页面在 /zh-hant 下各有一份，组件相同，文字在显示时转换
const HANT_ROUTES = PAGE_ROUTES.map((route) => ({
  ...route,
  path: route.path === '/' ? `${HANT_PREFIX}/` : `${HANT_PREFIX}${route.path}`,
}))

const router = createRouter({
  history: observeHistory(createWebHistory(), routeRecovery),
  routes: [
    ...PAGE_ROUTES,
    ...HANT_ROUTES,
    { path: '/:pathMatch(.*)*', component: NotFoundPage },
  ],
  scrollBehavior(to) {
    // 祠堂网址 # 后面是钥匙，不是页面里的位置
    if (isFamilyPath(to.path)) return { top: 0 }
    if (to.hash) {
      return {
        el: to.hash,
        behavior: 'smooth',
        top: 24,
      }
    }

    return { top: 0 }
  },
})

// Register before URL wrappers, other guards and app.use() starts navigation.
const disposeRecovery = installRecovery(router, routeRecovery)
const disposeDiagnostic = router.onError(() => {
  console.error('[route-navigation] Navigation failed.')
})
export function disposeRouterRecovery() {
  disposeRecovery()
  disposeDiagnostic()
}

const originalResolve = router.resolve.bind(router)
router.resolve = ((to, currentLocation) =>
  originalResolve(withTrailingSlashTarget(to), currentLocation))

const originalPush = router.push.bind(router)
router.push = ((to) => originalPush(withTrailingSlashTarget(to)))

const originalReplace = router.replace.bind(router)
router.replace = ((to) => originalReplace(withTrailingSlashTarget(to)))

const WARMUP_ROUTES = ['/buddha/', '/ancestor/', '/ancestors/']
router.beforeEach((to, from) => {
  // 在繁体页面里点站内链接，留在繁体版
  if (isHantPath(from.path) && !isHantPath(to.path)) {
    return toHant(to.fullPath)
  }
  // 进出家族祠堂一律整页刷新：那一页不能有外部脚本，别的页面已经加载过的也不能带进去
  if (from.matched.length && isFamilyPath(from.path) !== isFamilyPath(to.path)) {
    window.location.assign(to.fullPath)
    return false
  }
  if (WARMUP_ROUTES.some((p) => stripHant(to.path).startsWith(p))) {
    warmApi()
  }
})

export default router
