// Web Worker for generating, filtering and sorting 1M synthetic customers
// Keeps heavy work off the main thread

const PAGE_SIZE_DEFAULT = 30
const TOTAL = 1_000_000

function random(seed) {
  let s = seed >>> 0
  return () => (s = (1664525 * s + 1013904223) >>> 0) / 2 ** 32
}

function makeCustomerFactory() {
  const first = ['Alex','Chris','Jordan','Taylor','Sam','Jamie','Robin','Avery','Casey','Drew','Kris','Lee','Morgan','Riley','Shawn']
  const last = ['Patel','Singh','Khan','Sharma','Mehta','Roy','Das','Nair','Kapoor','Bose','Iyer','Gupta','Jain','Rao','Kulkarni']
  const domains = ['gmail.com','yahoo.com','outlook.com','example.com']
  return (i) => {
    const rnd = random(i + 1)
    const f = first[Math.floor(rnd() * first.length)]
    const l = last[Math.floor(rnd() * last.length)]
    const name = `${f} ${l}`
    const phone = `+91${String(6000000000 + Math.floor(rnd() * 3999999999)).padStart(10,'0')}`
    const email = `${f.toLowerCase()}.${l.toLowerCase()}${i % 100}@${domains[Math.floor(rnd() * domains.length)]}`
    const score = Math.floor(rnd() * 100)
    const lastMessageAt = Date.now() - Math.floor(rnd() * 365 * 24 * 60 * 60 * 1000)
    const addedBy = ['Kartikey Mishra','Anita Rao','Sanjay Kapoor','Neha Singh'][Math.floor(rnd() * 4)]
    const avatar = `https://api.dicebear.com/9.x/thumbs/svg?seed=${encodeURIComponent(f+l+(i%97))}`
    const search = (name + ' ' + email + ' ' + phone).toLowerCase()
    return { id: i + 1, name, phone, email, score, lastMessageAt, addedBy, avatar, search }
  }
}

const factory = makeCustomerFactory()
const allIndex = Array.from({ length: TOTAL }, (_, i) => i)

let cachedQuery = ''
let cachedSort = { key: 'name', dir: 'asc' }
let cachedIndex = allIndex // filtered+sorted index for last query/sort

function buildComparator(sort) {
  const dir = sort.dir === 'asc' ? 1 : -1
  const key = sort.key
  const isNumeric = key === 'lastMessageAt' || key === 'score' || key === 'id'
  // Precompute comparison keys for stability and to avoid repeated object creation
  const cache = new Map()
  const getVal = (idx) => {
    if (cache.has(idx)) return cache.get(idx)
    const rec = factory(idx)
    const v = isNumeric ? rec[key] : String(rec[key]).toLowerCase()
    cache.set(idx, v)
    return v
  }
  return (a, b) => {
    const va = getVal(a)
    const vb = getVal(b)
    if (isNumeric) return (va - vb) * dir
    const cmp = va.localeCompare(vb, undefined, { sensitivity: 'base' })
    return cmp * dir
  }
}

function ensureIndex(query, sort) {
  const needRecompute = query !== cachedQuery || sort.key !== cachedSort.key || sort.dir !== cachedSort.dir
  if (!needRecompute) return
  cachedQuery = query
  cachedSort = sort
  const cmp = buildComparator(sort)
  if (!query) {
    cachedIndex = allIndex.slice()
  } else {
    const q = query.toLowerCase()
    const arr = []
    for (let i = 0; i < allIndex.length; i++) {
      const rec = factory(allIndex[i])
      if (rec.search.includes(q)) arr.push(allIndex[i])
    }
    cachedIndex = arr
  }
  // Sort using stable key comparison
  cachedIndex.sort(cmp)
}

function getPage(page, pageSize = PAGE_SIZE_DEFAULT) {
  const start = page * pageSize
  const end = Math.min(start + pageSize, cachedIndex.length)
  const rows = []
  for (let i = start; i < end; i++) rows.push(factory(cachedIndex[i]))
  return rows
}

self.onmessage = (ev) => {
  const { type, payload } = ev.data || {}
  if (type === 'compute') {
    const { query, sort, page, pageSize } = payload
    ensureIndex(query || '', sort || cachedSort)
    const rows = getPage(page || 0, pageSize || PAGE_SIZE_DEFAULT)
    self.postMessage({ type: 'result', payload: { total: cachedIndex.length, page, rows } })
  }
}


