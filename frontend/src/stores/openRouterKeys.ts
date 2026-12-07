import { defineStore } from 'pinia'
import { computed, onScopeDispose, ref } from 'vue'

const storageKey = 'proofnews-openrouter-keys'
const encoder = new TextEncoder()

interface Entry {
  name: string
  value: string
}

interface Session {
  key: CryptoKey
  salt: Uint8Array<ArrayBuffer>
  entries: Entry[]
}

function encode(bytes: Uint8Array) {
  return btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join(''))
}

function decode(value: string) {
  return Uint8Array.from(atob(value), (char) => char.charCodeAt(0))
}

async function deriveKey(password: string, salt: Uint8Array<ArrayBuffer>) {
  const material = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveKey'])
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 600_000 },
    material, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'],
  )
}

async function newSession(password: string, entries: Entry[] = []): Promise<Session> {
  if (password.length < 12) throw new Error('Lozinka mora imati najmanje 12 znakova.')
  const salt = crypto.getRandomValues(new Uint8Array(16))
  return { key: await deriveKey(password, salt), salt, entries }
}

async function decodeVault(raw: string, password: string): Promise<Session | null> {
  const { version, salt: saltText, iv, ciphertext } = JSON.parse(raw)
  if (version !== 1) return null
  const salt = decode(saltText)
  const key = await deriveKey(password, salt)
  const decrypted = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: decode(iv) }, key, decode(ciphertext))
  const entries: Entry[] = JSON.parse(new TextDecoder().decode(decrypted))
  if (!Array.isArray(entries) || entries.some((entry) => typeof entry?.name !== 'string' || typeof entry.value !== 'string')) return null
  return { key, salt, entries }
}

async function decryptVault(raw: string, password: string): Promise<Session> {
  const session = await decodeVault(raw, password).catch(() => null)
  if (!session) throw new Error('Lozinka je pogrešna ili je lokalna pohrana oštećena.')
  return session
}

export const useOpenRouterKeys = defineStore('openRouterKeys', () => {
  const names = ref<string[]>([])
  const unlocked = ref(false)
  const storageAvailable = ref(!!globalThis.crypto?.subtle)
  const stored = ref<string | null>(null)
  const hasVault = computed(() => stored.value !== null)
  let session: Session | null = null

  function lock() {
    session = null
    unlocked.value = false
    names.value = []
  }

  function setSession(next: Session) {
    session = next
    unlocked.value = true
    names.value = next.entries.map(({ name }) => name)
  }

  function readStorage() {
    const current = localStorage.getItem(storageKey)
    if (current !== stored.value) {
      lock()
      stored.value = current
    }
    return current
  }

  function refreshStorage() {
    try { readStorage() } catch {
      lock()
      storageAvailable.value = false
    }
  }

  function onStorage(event: StorageEvent) {
    if (event.key === storageKey || event.key === null) refreshStorage()
  }

  refreshStorage()
  window.addEventListener('storage', onStorage)
  onScopeDispose(() => window.removeEventListener('storage', onStorage))

  async function writeVault(next: Session, expected: string | null) {
    const iv = crypto.getRandomValues(new Uint8Array(12))
    const encrypted = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, next.key, encoder.encode(JSON.stringify(next.entries)))
    const value = JSON.stringify({ version: 1, salt: encode(next.salt), iv: encode(iv), ciphertext: encode(new Uint8Array(encrypted)) })

    function commit() {
      if (readStorage() !== expected) throw new Error('Pohrana je promijenjena. Otključaj je ponovno.')
      try { localStorage.setItem(storageKey, value) } catch {
        throw new Error('Preglednik nije mogao spremiti šifrirane ključeve.')
      }
      stored.value = value
      setSession(next)
    }

    if (navigator.locks) await navigator.locks.request(storageKey, async () => commit())
    else commit()
  }

  async function createVault(password: string) {
    if (readStorage() !== null) throw new Error('Pohrana već postoji. Otključaj je.')
    await writeVault(await newSession(password), null)
  }

  async function unlock(password: string) {
    const raw = readStorage()
    if (raw === null) throw new Error('Nema spremljene pohrane.')
    const next = await decryptVault(raw, password)
    if (readStorage() !== raw) throw new Error('Pohrana je promijenjena. Otključaj je ponovno.')
    setSession(next)
  }

  async function changePassword(currentPassword: string, password: string) {
    const raw = readStorage()
    if (raw === null) throw new Error('Nema spremljene pohrane.')
    const { entries } = await decryptVault(raw, currentPassword)
    await writeVault(await newSession(password, entries), raw)
  }

  async function resetVault(password: string) {
    const raw = readStorage()
    if (raw === null) throw new Error('Nema spremljene pohrane.')
    await writeVault(await newSession(password), raw)
  }

  async function save(name: string, value: string) {
    const expected = readStorage()
    if (!session) throw new Error('Najprije otključaj pohranu.')
    name = name.trim()
    value = value.trim()
    if (!name || name.length > 60) throw new Error('Unesi naziv ključa do 60 znakova.')
    if (!/^sk-or-[a-zA-Z0-9_-]{8,180}$/.test(value)) throw new Error('Unesi valjan OpenRouter API ključ.')
    if (session.entries.some((entry) => entry.name === name)) throw new Error('Taj je naziv već zauzet.')
    await writeVault({ ...session, entries: [...session.entries, { name, value }] }, expected)
  }

  async function remove(name: string) {
    const expected = readStorage()
    if (!session) throw new Error('Najprije otključaj pohranu.')
    await writeVault({ ...session, entries: session.entries.filter((entry) => entry.name !== name) }, expected)
  }

  function getKey(name: string) {
    readStorage()
    return session?.entries.find((entry) => entry.name === name)?.value
  }

  return { names, hasVault, unlocked, storageAvailable, createVault, unlock, lock, changePassword, resetVault, save, remove, getKey }
})
