import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { runInNewContext } from 'node:vm'

const dist = new URL('../dist/', import.meta.url)
const read = (path) => readFile(new URL(path, dist))
const base = new URL('https://example.github.io/my-bento-workbench/')

function relativeAsset(ref, location = base) {
  assert.ok(ref && !ref.startsWith('/'), `Expected a relative PWA URL, got ${ref}`)
  const url = new URL(ref, location)
  assert.ok(url.href.startsWith(base.href), `PWA URL escaped the project: ${url}`)
  return url.href.slice(base.href.length)
}

test('project-path build includes assets, standalone manifest, and iOS/Android PNG icons', async () => {
  const html = (await read('index.html')).toString()
  for (const [, source] of html.matchAll(/(?:src|href)="([^\"]+)"/g)) await read(relativeAsset(source))
  const manifestUrl = relativeAsset(html.match(/rel="manifest" href="([^\"]+)"/)?.[1])
  const manifest = JSON.parse((await read(manifestUrl)).toString())
  const location = new URL(manifestUrl, base)
  for (const field of ['id', 'start_url', 'scope']) assert.equal(new URL(manifest[field], location).href, base.href)
  assert.equal(manifest.display, 'standalone')
  const touchIcon = html.match(/rel="apple-touch-icon" href="([^\"]+)"/)?.[1]
  const icons = [...manifest.icons, { src: touchIcon, sizes: '180x180' }]
  for (const { src, sizes } of icons) {
    const png = await read(relativeAsset(src, location))
    assert.equal(png.subarray(1, 4).toString(), 'PNG')
    assert.equal(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`, sizes)
  }
  assert.deepEqual(manifest.icons.filter((icon) => icon.purpose === 'any').map((icon) => icon.sizes), ['192x192', '512x512'])
  assert.ok(manifest.icons.some((icon) => icon.purpose === 'maskable'))
})

test('worker precaches the scoped shell with compiled assets and leaves GitHub API requests alone', async () => {
  const handlers = new Map()
  const cached = new Map()
  const cache = {
    put: async (url, response) => { cached.set(String(url), response) },
    addAll: async (urls) => {
      for (const url of urls) cached.set(String(url), await fetchAsset(url))
    },
    match: async (url) => cached.get(String(url)),
  }
  const fetchAsset = async (url) => {
    assert.ok(String(url).startsWith(base.href))
    return new Response(await read(String(url).slice(base.href.length)))
  }
  const self = {
    registration: { scope: base.href },
    location: base,
    addEventListener: (name, callback) => handlers.set(name, callback),
    skipWaiting: async () => {},
  }
  runInNewContext((await read('sw.js')).toString(), { self, URL, fetch: fetchAsset, caches: { open: async () => cache } })
  let install
  handlers.get('install')({ waitUntil: (promise) => { install = promise } })
  await install
  assert.ok(cached.has(new URL('index.html', base).href))
  assert.ok([...cached.keys()].some((url) => url.startsWith(new URL('assets/', base).href) && url.endsWith('.js')))
  let intercepted = false
  handlers.get('fetch')({ request: new Request('https://api.github.com/repos/test/project/contents/data.json'), respondWith: () => { intercepted = true } })
  assert.equal(intercepted, false)
})
