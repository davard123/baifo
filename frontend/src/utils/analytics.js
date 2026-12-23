// Google Analytics 4（GA4）统计。
//
// 把 GA4 的衡量 ID（G- 开头）填到下面的 GA_ID 里就会开始统计；留空则完全不加载、不发任何数据。
// 只在正式域名 fopusha.com 上统计，预览站（*.pages.dev）和本机开发不统计，避免测试数据混进报表。
//
// 隐私：事件里只放财神、场景、职业这类选项编号，绝不放用户填的名字、心愿、照片。
// 页面浏览由 GA4 自带的“增强型衡量”自动记录（包括站内切换页面），这里不重复发送。

// 家族祠堂（/jia/）的网址里带着钥匙，那一页完全不加载 GA：外部脚本能读到整个网址，只改上报的地址不够。
// 那一页的次数由自己的接口记，只有数字（worker/src/family.ts）。进出那一页都是整页刷新（router/index.js）。

const GA_ID = 'G-ZT3FJG2W4D'

let ready = false

export function initAnalytics() {
  if (ready || !GA_ID || typeof window === 'undefined') return
  if (!/(^|\.)fopusha\.com$/.test(window.location.hostname)) return
  if (/^(\/zh-hant)?\/jia(\/|$)/i.test(window.location.pathname)) return
  ready = true

  window.dataLayer = window.dataLayer || []
  window.gtag = function gtag() {
    window.dataLayer.push(arguments)
  }
  window.gtag('js', new Date())
  window.gtag('config', GA_ID)

  const loadScript = () => {
    const script = document.createElement('script')
    script.async = true
    script.src = `https://www.googletagmanager.com/gtag/js?id=${GA_ID}`
    document.head.appendChild(script)
  }
  const scheduleScriptLoad = () => {
    if (typeof window.requestIdleCallback === 'function') {
      window.requestIdleCallback(loadScript, { timeout: 2000 })
    } else {
      window.setTimeout(loadScript, 0)
    }
  }
  if (document.readyState === 'complete') scheduleScriptLoad()
  else window.addEventListener('load', scheduleScriptLoad, { once: true })
}

export function track(name, params = {}) {
  if (!ready || typeof window.gtag !== 'function') return
  try {
    window.gtag('event', name, params)
  } catch {
    // 统计失败不影响页面功能
  }
}
