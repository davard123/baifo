// 家族祠堂接口的同域入口：/api/family/* → fopusha-api 这个 Worker 的 /family/*。
// 走同域是因为 workers.dev 在国内常常打不开，家里人在国内也要能进来；
// 页面因此也不用连任何别的域名。只转需要的请求头（不转 Cookie）。
const FORWARD = ['content-type', 'content-length', 'origin', 'x-family-token', 'x-family-admin-token']

const error = (status, detail) => new Response(JSON.stringify({ status: 'error', code: 'off', detail }), {
  status,
  headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
})

export async function onRequest({ request, env, params }) {
  if (request.method !== 'POST') return error(405, '不支持')
  if (!env.FAMILY_API) return error(503, '家族祠堂暂时没有开放')
  const headers = new Headers()
  for (const name of FORWARD) {
    const value = request.headers.get(name)
    if (value) headers.set(name, value)
  }
  // 限频用；Worker 只在这个内部主机名下才认它，外网请求冒充不了
  headers.set('x-family-ip', request.headers.get('cf-connecting-ip') ?? '')
  const path = [params.path ?? []].flat().map(encodeURIComponent).join('/')
  return env.FAMILY_API.fetch(`https://family.internal/family/${path}`, {
    method: 'POST',
    headers,
    body: await request.arrayBuffer(),
  })
}
