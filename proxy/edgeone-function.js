/**
 * Stateless CORS proxy for MarkRead PWA -> 坚果云 (WebDAV) on Tencent EdgeOne Pages Functions.
 * Place this file at `functions/api/webdav.js` in your EdgeOne Pages project, then use
 * `https://<your-domain>/api/webdav` as the 跨域代理地址 in MarkRead PWA.
 *
 * Optional environment variables:
 *   ALLOWED_HOSTS  Comma-separated WebDAV hosts (default: "dav.jianguoyun.com")
 *   ALLOWED_ORIGIN Allowed browser origin (default: "*")
 */
const DEFAULT_HOSTS = ['dav.jianguoyun.com']
const ALLOW_METHODS = 'GET, HEAD, POST, PUT, PATCH, DELETE, MKCOL, PROPFIND, OPTIONS'
const ALLOW_HEADERS = 'Authorization, Content-Type, Depth, X-WebDAV-Target, If-None-Match'
const EXPOSE_HEADERS = 'ETag, Last-Modified, Content-Type, Content-Length'

function corsHeaders(env) {
  return {
    'Access-Control-Allow-Origin': env?.ALLOWED_ORIGIN || '*',
    'Access-Control-Allow-Methods': ALLOW_METHODS,
    'Access-Control-Allow-Headers': ALLOW_HEADERS,
    'Access-Control-Expose-Headers': EXPOSE_HEADERS,
    'Access-Control-Max-Age': '86400',
  }
}

export async function onRequest(context) {
  const { request, env } = context
  const cors = corsHeaders(env)
  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: cors })
  }

  const targetRaw = request.headers.get('X-WebDAV-Target')
  if (!targetRaw) {
    return new Response('Missing X-WebDAV-Target header', { status: 400, headers: cors })
  }

  let target
  try {
    target = new URL(targetRaw)
  } catch {
    return new Response('Invalid X-WebDAV-Target URL', { status: 400, headers: cors })
  }

  const allowed = (env?.ALLOWED_HOSTS || DEFAULT_HOSTS.join(','))
    .split(',').map((s) => s.trim().toLowerCase()).filter(Boolean)
  if (target.protocol !== 'https:' || (!allowed.includes('*') && !allowed.includes(target.hostname.toLowerCase()))) {
    return new Response('Target host not allowed', { status: 403, headers: cors })
  }

  const fwdHeaders = new Headers()
  for (const h of ['Authorization', 'Content-Type', 'Depth', 'If-None-Match']) {
    const v = request.headers.get(h)
    if (v) fwdHeaders.set(h, v)
  }

  const hasBody = request.method !== 'GET' && request.method !== 'HEAD'
  const upstream = await fetch(target.toString(), {
    method: request.method,
    headers: fwdHeaders,
    body: hasBody ? request.body : undefined,
    redirect: 'follow',
  })

  const resHeaders = new Headers(cors)
  for (const h of ['Content-Type', 'ETag', 'Last-Modified', 'Content-Length']) {
    const v = upstream.headers.get(h)
    if (v) resHeaders.set(h, v)
  }
  return new Response(upstream.body, { status: upstream.status, headers: resHeaders })
}
