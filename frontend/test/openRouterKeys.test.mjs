import assert from 'node:assert/strict'
import { afterEach, beforeEach, test } from 'node:test'
import { createPinia, setActivePinia } from 'pinia'
import { moduleUrl } from './moduleUrl.mjs'

const { useOpenRouterKeys } = await import(moduleUrl('../src/stores/openRouterKeys.ts'))
const password = 'probna lozinka sefa'
const devKey = 'sk-or-probni-kljuc-za-razvoj'
const personalKey = 'sk-or-probni-osobni-kljuc'
const storageName = 'proofnews-openrouter-keys'
const globals = ['window', 'localStorage'].map((name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)])
let storage, store

beforeEach(() => {
  storage = new Map()
  Object.defineProperties(globalThis, {
    window: { configurable: true, value: new EventTarget() },
    localStorage: { configurable: true, value: {
      getItem: (name) => storage.get(name) ?? null,
      setItem: (name, value) => storage.set(name, value),
    } },
  })
  setActivePinia(createPinia())
  store = useOpenRouterKeys()
})

afterEach(() => {
  store.$dispose()
  for (const [name, descriptor] of globals) {
    if (descriptor) Object.defineProperty(globalThis, name, descriptor)
    else delete globalThis[name]
  }
})

test('sprema samo šifriranu zbirku i traži lozinku nakon novog učitavanja', async () => {
  await store.createVault(password)
  const firstIv = JSON.parse(storage.get(storageName)).iv
  await store.save('Dev key', devKey)
  await store.save('Personal key', personalKey)
  const saved = storage.get(storageName)
  const { iv, ciphertext } = JSON.parse(saved)
  assert.notEqual(iv, firstIv)
  for (const value of [password, devKey, personalKey, 'Dev key', 'Personal key']) {
    assert.ok(!saved.includes(value) && !atob(ciphertext).includes(value))
  }

  store.$dispose()
  setActivePinia(createPinia())
  store = useOpenRouterKeys()
  assert.equal(store.hasVault, true)
  assert.deepEqual(store.names, [])
  assert.equal(store.getKey('Dev key'), undefined)
  await assert.rejects(store.unlock('pogrešna lozinka'), /Lozinka je pogrešna/)
  assert.equal(storage.get(storageName), saved)
  await store.unlock(password)
  assert.deepEqual(store.names, ['Dev key', 'Personal key'])
  assert.equal(store.getKey('Dev key'), devKey)
  assert.equal(store.getKey('Personal key'), personalKey)

  await store.remove('Dev key')
  store.lock()
  await store.unlock(password)
  assert.deepEqual(store.names, ['Personal key'])
  assert.equal(store.getKey('Dev key'), undefined)
})

test('izmijenjen šifrirani sadržaj ne može se otključati', async () => {
  await store.createVault(password)
  await store.save('Dev key', devKey)
  const envelope = JSON.parse(storage.get(storageName))
  const first = envelope.ciphertext.startsWith('A') ? 'B' : 'A'
  envelope.ciphertext = first + envelope.ciphertext.slice(1)
  storage.set(storageName, JSON.stringify(envelope))
  await assert.rejects(store.unlock(password), /pohrana oštećena/)
  assert.equal(store.unlocked, false)
  assert.equal(store.getKey('Dev key'), undefined)
})

test('promjena lozinke provjerava trenutnu lozinku i čuva ključeve', async () => {
  const next = 'nova probna lozinka'
  await store.createVault(password)
  await store.save('Dev key', devKey)
  const original = storage.get(storageName)
  store.lock()

  await assert.rejects(store.changePassword('pogrešna lozinka', next), /Lozinka je pogrešna/)
  assert.equal(storage.get(storageName), original)
  await store.changePassword(password, next)
  assert.notEqual(JSON.parse(storage.get(storageName)).salt, JSON.parse(original).salt)
  store.lock()
  await assert.rejects(store.unlock(password), /Lozinka je pogrešna/)
  await store.unlock(next)
  assert.equal(store.getKey('Dev key'), devKey)
})

test('reset zamjenjuje pohranu praznom zbirkom tek nakon uspješnog spremanja', async () => {
  const next = 'nova lozinka za reset'
  await store.createVault(password)
  await store.save('Dev key', devKey)
  const original = storage.get(storageName)
  store.lock()

  const write = localStorage.setItem
  localStorage.setItem = () => { throw new Error('Pohrana blokirana') }
  await assert.rejects(store.resetVault(next), /Preglednik nije mogao spremiti/)
  assert.equal(storage.get(storageName), original)
  localStorage.setItem = write

  await store.resetVault(next)
  store.lock()
  await assert.rejects(store.unlock(password), /Lozinka je pogrešna/)
  await store.unlock(next)
  assert.deepEqual(store.names, [])
  assert.equal(store.getKey('Dev key'), undefined)
  await store.save('Personal key', personalKey)
  assert.equal(store.getKey('Personal key'), personalKey)
})
