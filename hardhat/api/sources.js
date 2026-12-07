import { lookup } from 'node:dns/promises'
import { request } from 'node:https'
import { BlockList } from 'node:net'
import { createBrotliDecompress, createGunzip, createInflate } from 'node:zlib'

const blocked = new BlockList()
for (const [address, bits] of [
  ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8],
  ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.0.2.0', 24],
  ['192.168.0.0', 16], ['198.18.0.0', 15], ['198.51.100.0', 24], ['203.0.113.0', 24],
  ['224.0.0.0', 4], ['240.0.0.0', 4],
]) blocked.addSubnet(address, bits, 'ipv4')
for (const [address, bits] of [['2001::', 32], ['2001:db8::', 32], ['2002::', 16], ['3fff::', 20]]) {
  blocked.addSubnet(address, bits, 'ipv6')
}
const globalV6 = new BlockList()
globalV6.addSubnet('2000::', 3, 'ipv6')

export function sourceUrl(value) {
  if (typeof value !== 'string' || value.length > 2048) throw new Error('Neispravna poveznica izvora')
  const url = new URL(value)
  if (url.protocol !== 'https:' || url.username || url.password) throw new Error('Neispravna poveznica izvora')
  url.hash = ''
  return url.href
}

async function openSource(url, signal) {
  const host = new URL(url).hostname.replace(/^\[|]$/g, '')
  const addresses = await lookup(host, { all: true })
  signal.throwIfAborted()
  if (!addresses.length || addresses.some(({ address, family }) => family === 4
    ? blocked.check(address, 'ipv4')
    : !globalV6.check(address, 'ipv6') || blocked.check(address, 'ipv6'))) {
    throw new Error('Neispravna poveznica izvora')
  }

  const { address, family } = addresses.find((item) => item.family === 4) ?? addresses[0]
  // TLS provjerava originalni naziv, a spajanje koristi provjerenu IP adresu.
  return new Promise((resolve, reject) => {
    request(url, {
      signal, agent: false, family,
      lookup: (_host, _options, callback) => callback(null, address, family),
      headers: { 'User-Agent': 'ProofNews/1.0', 'Accept-Encoding': 'gzip, br, deflate' },
    }, resolve).on('error', reject).end()
  })
}

export async function readBounded(stream, limit) {
  const chunks = []
  let length = 0
  for await (const chunk of stream) {
    const bytes = Buffer.from(chunk)
    length += bytes.length
    if (length > limit) throw new Error('Odgovor je prevelik')
    chunks.push(bytes)
  }
  return new globalThis.TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks))
}

export function htmlText(html) {
  const all = []
  const main = []
  const article = []
  const hidden = new Set(['script', 'style', 'head', 'nav', 'footer', 'noscript', 'svg'])
  let ignoredTag = ''
  let ignoredDepth = 0
  let inMain = false
  let inArticle = false
  let cursor = 0
  const rawClosingTags = { script: /<\/script(?=[\s>])/gi, style: /<\/style(?=[\s>])/gi }

  function append(text) {
    if (!text || ignoredTag) return
    all.push(text)
    if (inMain) main.push(text)
    if (inArticle) article.push(text)
  }

  // Svaki prolaz nastavlja od mjesta na kojem je prethodni završio.
  while (cursor < html.length) {
    const rawClosing = Object.hasOwn(rawClosingTags, ignoredTag) ? rawClosingTags[ignoredTag] : null
    if (rawClosing) {
      rawClosing.lastIndex = cursor
      const ending = rawClosing.exec(html)
      if (!ending) break
      cursor = ending.index
    }
    const start = html.indexOf('<', cursor)
    if (start === -1) {
      append(html.slice(cursor))
      break
    }
    append(html.slice(cursor, start))
    cursor = start + 1
    if (html.startsWith('<!--', start)) {
      const end = html.indexOf('-->', start + 4)
      if (end === -1) break
      cursor = end + 3
      continue
    }
    if (!/[a-z!/?]/i.test(html[cursor] ?? '')) {
      append('<')
      continue
    }
    let quote = ''
    while (cursor < html.length) {
      const char = html[cursor]
      if (quote) {
        if (char === quote) quote = ''
      } else if (char === '"' || char === "'") quote = char
      else if (char === '>' || char === '<') break
      cursor++
    }
    if (html[cursor] !== '>') continue
    cursor++
    const tag = /^<(\/?)([a-z][\w:-]*)/i.exec(html.slice(start, Math.min(cursor, start + 40)))
    if (!tag) continue
    const name = tag[2].toLowerCase()
    const closing = tag[1] === '/'
    const selfClosing = html[cursor - 2] === '/'
    if (ignoredTag) {
      if (name === ignoredTag && (closing || !selfClosing)) ignoredDepth += closing ? -1 : 1
      if (ignoredDepth === 0) ignoredTag = ''
    } else if (!closing && !selfClosing && hidden.has(name)) {
      ignoredTag = name
      ignoredDepth = 1
    } else {
      append(name === 'br' || (closing && /^(p|div|li|h[1-6])$/.test(name)) ? '\n' : ' ')
      if (name === 'article') inArticle = !closing
      if (name === 'main') inMain = !closing
    }
  }

  const entities = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', rsquo: '’', ldquo: '“', rdquo: '”' }
  return (article.length ? article : main.length ? main : all).join('')
    .replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (original, entity) => {
      if (!entity.startsWith('#')) return Object.hasOwn(entities, entity) ? entities[entity] : original
      const codePoint = Number(entity.replace(/^#x/i, '0x').replace(/^#/, ''))
      return codePoint <= 0x10ffff && !(codePoint >= 0xd800 && codePoint <= 0xdfff)
        ? String.fromCodePoint(codePoint) : original
    })
    .replace(/[^\S\n]+/g, ' ').replace(/ *\n[\s\n]*/g, '\n')
}

export async function readSource(url) {
  const signal = globalThis.AbortSignal.timeout(15000)
  let resolvedUrl = url
  for (let redirects = 0; redirects <= 5; redirects++) {
    const response = await openSource(resolvedUrl, signal)
    if ([301, 302, 303, 307, 308].includes(response.statusCode) && response.headers.location) {
      response.destroy()
      resolvedUrl = sourceUrl(new URL(response.headers.location, resolvedUrl).href)
      continue
    }
    const contentType = (response.headers['content-type'] ?? '').split(';')[0].trim().toLowerCase()
    const encoding = response.headers['content-encoding'] ?? 'identity'
    const decoders = { gzip: createGunzip, br: createBrotliDecompress, deflate: createInflate }
    const decoder = Object.hasOwn(decoders, encoding) ? decoders[encoding] : null
    if (response.statusCode !== 200 || !['text/html', 'text/plain'].includes(contentType) ||
        (encoding !== 'identity' && !decoder)) {
      response.destroy()
      throw new Error('Izvor nije dostupan ili nema podržan format')
    }
    const body = decoder ? decoder() : response
    if (decoder) response.on('error', (error) => body.destroy(error)).pipe(body)
    let raw
    try {
      raw = await readBounded(body, 5 * 1024 * 1024)
    } finally {
      response.destroy()
    }
    const text = (contentType === 'text/html' ? htmlText(raw) : raw).replace(/\r\n?/g, '\n').trim()
    if (!text || [...text].length > 100000) throw new Error('Izvor nema prihvatljivu količinu teksta')
    return { url, resolvedUrl, text }
  }
  throw new Error('Izvor ima previše preusmjeravanja')
}
