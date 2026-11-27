/**
 * 玲珑美化 · Host 半边。
 *
 * 这个插件本身没有 Host 能力，Host 这边只做一件事：把「配色 / 装饰」偏好
 * 存到本机，并给设置页一个读写口。
 *
 * 文件：$DSH_HOME/linglong-beautify.json（默认 ~/.dsh/linglong-beautify.json）
 * 接口：GET /linglong-beautify  → { path, settings }
 *       POST /linglong-beautify ← 整份 settings，返回保存后的 settings
 *
 * 保存的内容只有一份白名单里的字段，非法值一律回落到默认值；写接口只收同源、
 * application/json 的请求，正文上限 16 KiB。
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'

/** Where the durable preferences live. */
const SETTINGS_PATH = join(process.env.DSH_HOME || join(homedir(), '.dsh'), 'linglong-beautify.json')
/** The route the settings page reads and writes through. */
const ROUTE = '/linglong-beautify'
/** A preference document is a handful of keys, not a corpus. */
const MAX_BYTES = 16 * 1024

const PALETTES = ['chenying', 'yuebai', 'qingci']
const SPEEDS = ['slow', 'normal', 'fast']
const COUNTS = [4, 6, 10]

/** Written when a field is missing or invalid. */
const DEFAULTS = Object.freeze({
  palette: 'chenying',
  bloom: true,
  grain: true,
  petals: true,
  petalCount: 6,
  petalSpeed: 'normal',
  brandMark: true,
})

/** Coerce an arbitrary document to a complete, valid settings object. */
function normalize(raw) {
  const input = raw !== null && typeof raw === 'object' ? raw : {}
  const pick = (value, allowed, fallback) => (allowed.includes(value) ? value : fallback)
  const bool = (value, fallback) => (typeof value === 'boolean' ? value : fallback)
  return {
    palette: pick(input.palette, PALETTES, DEFAULTS.palette),
    bloom: bool(input.bloom, DEFAULTS.bloom),
    grain: bool(input.grain, DEFAULTS.grain),
    petals: bool(input.petals, DEFAULTS.petals),
    petalCount: pick(input.petalCount, COUNTS, DEFAULTS.petalCount),
    petalSpeed: pick(input.petalSpeed, SPEEDS, DEFAULTS.petalSpeed),
    brandMark: bool(input.brandMark, DEFAULTS.brandMark),
  }
}

/** Read the durable document; an unreadable or corrupt file falls back to defaults. */
function readSettings() {
  try {
    return normalize(JSON.parse(readFileSync(SETTINGS_PATH, 'utf8')))
  } catch (error) {
    return { ...DEFAULTS }
  }
}

/** Persist one normalized document. */
function writeSettings(settings) {
  mkdirSync(dirname(SETTINGS_PATH), { recursive: true })
  writeFileSync(SETTINGS_PATH, `${JSON.stringify(settings, null, 2)}\n`, 'utf8')
}

/** Read request bodies and answer JSON. */
function json(res, status, payload) {
  const body = JSON.stringify(payload)
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'content-length': Buffer.byteLength(body),
  })
  res.end(body)
}

/**
 * `/linglong-beautify`: GET returns the settings and file path, POST replaces them.
 * @param req - incoming request.
 * @param res - response to write.
 */
async function handler(req, res) {
  if (req.method === 'GET') {
    json(res, 200, { path: SETTINGS_PATH, settings: readSettings() })
    return
  }
  if (req.method !== 'POST') {
    res.writeHead(405, { allow: 'GET, POST' })
    res.end()
    return
  }
  // The route answers on loopback; only this application's own origin may write.
  const origin = req.headers.origin
  if (typeof origin === 'string' && origin !== '') {
    let originHost
    try {
      originHost = new URL(origin).host
    } catch (error) {
      originHost = undefined
    }
    if (originHost !== req.headers.host) {
      json(res, 403, { error: 'cross-origin write rejected' })
      return
    }
  }
  // A JSON content type forces a CORS preflight for foreign pages; text/plain does not.
  const contentType = req.headers['content-type'] || ''
  if (!contentType.toLowerCase().startsWith('application/json')) {
    json(res, 415, { error: 'content-type must be application/json' })
    return
  }
  const chunks = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > MAX_BYTES) {
      json(res, 413, { error: `body exceeds ${MAX_BYTES} bytes` })
      return
    }
    chunks.push(chunk)
  }
  let payload
  try {
    payload = JSON.parse(Buffer.concat(chunks).toString('utf8'))
  } catch (error) {
    json(res, 400, { error: 'invalid json' })
    return
  }
  const settings = normalize(payload)
  try {
    writeSettings(settings)
    json(res, 200, { ok: true, path: SETTINGS_PATH, settings })
  } catch (error) {
    json(res, 500, { error: String((error && error.message) || error) })
  }
}

export function apply(ctx) {
  // The Web carrier owns the HTTP server; a TUI profile simply has no route.
  ctx.inject(['webServer'], (scope) => {
    scope.effect(
      () => scope.webServer.register({ kind: 'exact', path: ROUTE, handler }),
      'linglong.beautify.route()',
    )
  })
}
