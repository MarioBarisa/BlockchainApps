import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { gzipSync } from 'node:zlib'
import { network } from 'hardhat'
import { it } from 'mocha'
import { createRecords } from '../api/records.js'
import { htmlText, readSource } from '../api/sources.js'

it('ProofNews API sprema zapis, potpisuje ga jednom i potvrđuje 1 PNP bez prijenosa ETH-a', async function () {
  const { ethers } = await network.create()
  const [signer, creator] = await ethers.getSigners()
  const token = await ethers.deployContract('ProofNewsToken')
  const registry = await ethers.deployContract('ProofNewsRegistry', [await token.getAddress(), signer.address])
  const deployment = { token: await token.getAddress(), registry: await registry.getAddress(), chainId: 31337 }
  await (await token.setRegistry(deployment.registry)).wait()

  const directory = await mkdtemp(join(tmpdir(), 'proofnews-api-'))
  const filename = join(directory, 'records.sqlite')
  const apiKey = 'sk-or-v1-testni-kljuc-za-provjeru-pohrane'
  const request = {
    creator: creator.address, requestId: randomUUID(), apiKey,
    sourceUrls: ['https://example.com/vijest'], prompt: 'Sažmi članak.',
  }
  let aiCalls = 0
  const records = createRecords({
    filename, registry, provider: ethers.provider, signer, deployment,
    async readArticle(url) { return { url, resolvedUrl: url, text: 'Sastanak je zakazan za petak.' } },
    async fetchAI(url, options) {
      assert.equal(url, 'https://openrouter.ai/api/v1/chat/completions')
      assert.equal(options.headers.Authorization, 'Bearer ' + apiKey)
      assert.equal(JSON.parse(options.body).model, 'openrouter/free')
      assert(!options.body.includes(apiKey))
      aiCalls++
      return new globalThis.Response(JSON.stringify({
        model: 'test/free', choices: [{ finish_reason: 'stop', message: { content: 'Sastanak će biti u petak.' } }],
      }))
    },
  })

  try {
    const generated = await records.generate(request, 'test')
    const repeated = await records.generate(request, 'test')
    assert.deepEqual(repeated, generated)
    assert.equal(aiCalls, 1)
    await assert.rejects(records.generate({ ...request, prompt: 'Drugi prompt' }, 'test'), { status: 409 })
    const { record, attestation } = generated
    assert.equal((await records.verify(record.generationId, record)).result, 'not_found')
    assert.equal((await records.prepare(record.generationId, record)).attestation.signature, attestation.signature)
    await assert.rejects(records.prepare(record.generationId, { ...record, summary: 'Drugi pregled.' }), { status: 409 })
    assert.equal((await records.verify(ethers.ZeroHash)).result, 'not_found')
    assert.equal(records.list().items[0].id, record.generationId)

    const transaction = await registry.connect(creator).registerProof(
      attestation.generationId, attestation.contentHash, attestation.creator, attestation.signerVersion, attestation.signature,
      { value: 0n },
    )
    assert.equal(transaction.value, 0n)
    await transaction.wait()
    assert.equal((await records.confirm(record.generationId, transaction.hash)).transactionHash, transaction.hash)
    assert.equal((await records.verify(record.generationId, record)).result, 'original')
    assert.equal((await records.verify(record.generationId, { ...record, summary: 'Izmjena.' })).result, 'not_original')
    assert.equal((await records.verify(record.generationId, { ...record, sources: [{ ...record.sources[0], text: 'Izmijenjen izvor.' }] })).result, 'not_original')
    assert.equal(await token.balanceOf(creator.address), 1n)
    assert(!JSON.stringify(records.get(record.generationId)).includes(apiKey))
    const writer = new DatabaseSync(filename)
    try {
      writer.prepare('UPDATE generations SET document = ? WHERE id = ?')
        .run(gzipSync(JSON.stringify({ ...record, summary: 'Izmijenjen spremljeni pregled.' })), record.generationId)
      await assert.rejects(records.prepare(record.generationId), /Spremljeni zapis je izmijenjen/)
    } finally { writer.close() }
  } finally {
    records.close()
    try { assert(!(await readFile(filename)).includes(apiKey)) } finally { await rm(directory, { recursive: true, force: true }) }
  }
})

it('ProofNews API odbija privatne izvore prije HTTPS zahtjeva', async function () {
  await assert.rejects(readSource('https://127.0.0.1/'), /Neispravna poveznica/)
  await assert.rejects(readSource('https://[::1]/'), /Neispravna poveznica/)
})

function completion(finishReason = 'stop', error) {
  return new globalThis.Response(JSON.stringify({
    error, model: 'test/free', choices: [{ finish_reason: finishReason, message: { content: 'Sastanak je sutra.' } }],
  }))
}

async function localRecords(overrides = {}) {
  const { ethers } = await network.create()
  const [owner, creator, nextSigner] = await ethers.getSigners()
  const token = await ethers.deployContract('ProofNewsToken')
  const registry = await ethers.deployContract('ProofNewsRegistry', [await token.getAddress(), owner.address])
  const deployment = { token: await token.getAddress(), registry: await registry.getAddress(), chainId: 31337 }
  await (await token.setRegistry(deployment.registry)).wait()
  let signer = owner
  const records = createRecords({
    filename: ':memory:', registry, provider: ethers.provider, deployment,
    signer: { getAddress: () => signer.getAddress(), signTypedData: (...args) => signer.signTypedData(...args) },
    readArticle: async (url) => ({ url, resolvedUrl: url, text: 'Sastanak počinje u devet.' }),
    fetchAI: async () => completion(), ...overrides,
  })
  const input = { creator: creator.address, apiKey: 'sk-or-v1-regresijski-primjer', requestId: randomUUID(),
    prompt: 'Sažmi članak.', sourceUrls: ['https://example.com/vijest'] }
  return { records, input, creator, token, registry, rotate: async () => {
    await (await registry.setServerSigner(nextSigner.address)).wait()
    signer = nextSigner
  } }
}

it('Zamjenska registracija se prepoznaje, a potrošen nonce bez dokaza dopušta ponovni pokušaj', async function () {
  const { records, input, creator, token, registry } = await localRecords()
  try {
    const { attestation: a } = await records.generate(input, 'test')
    await assert.rejects(records.confirm(a.generationId, '0x' + '3'.repeat(64)), { status: 202 })
    await assert.rejects(records.confirm(a.generationId, '0x' + '3'.repeat(64), null, true), { status: 409 })
    const cancelled = await creator.sendTransaction({ to: creator.address, value: 0n })
    await cancelled.wait()
    await assert.rejects(records.confirm(a.generationId, '0x' + '1'.repeat(64), cancelled.nonce), { status: 409 })
    const mined = await registry.connect(creator).registerProof(a.generationId, a.contentHash, a.creator, a.signerVersion, a.signature)
    await mined.wait()
    const result = await records.confirm(a.generationId, '0x' + '2'.repeat(64), mined.nonce)
    assert.equal(result.transactionHash, mined.hash)
    assert.equal(await token.balanceOf(creator.address), 1n)
  } finally { records.close() }
})

it('Redovna rotacija obnavlja valjani zapis, a opozvana izvorna verzija blokira obnovu', async function () {
  const compromisedVersions = new Set()
  let aiCalls = 0
  const { records, input, rotate } = await localRecords({ compromisedVersions, fetchAI: async () => { aiCalls++; return completion() } })
  try {
    const generated = await records.generate(input, 'test')
    const another = await records.generate({ ...input, requestId: randomUUID() }, 'test')
    await rotate()
    const preview = await records.prepare(generated.record.generationId, generated.record)
    assert.equal(preview.attestation.signerVersion, '2')
    assert.equal(preview.attestation.contentHash, generated.attestation.contentHash)
    assert.equal(preview.attestation.creator, generated.attestation.creator)
    assert.equal(preview.attestation.generationId, generated.attestation.generationId)
    compromisedVersions.add('1')
    await assert.rejects(records.prepare(another.record.generationId), /Potvrda je opozvana/)
    await assert.rejects(records.prepare(generated.record.generationId), /Potvrda je opozvana/)
    assert.equal(aiCalls, 2)
  } finally { records.close() }
})

it('Skraćeni sažetak i HTTP 200 s OpenRouter greškom ne objavljuju zapis', async function () {
  let reply = () => completion('length')
  const { records, input } = await localRecords({ fetchAI: () => reply() })
  try {
    await assert.rejects(records.generate(input, 'test'), { status: 502 })
    reply = () => completion('stop', { code: 502 })
    await assert.rejects(records.generate({ ...input, requestId: randomUUID() }, 'test'), { status: 502 })
    assert.deepEqual(records.list().items, [])
  } finally { records.close() }
})

it('Istek obrade ostaje konačan i kad OpenRouter naknadno vrati uspješan odgovor', async function () {
  let currentTime = 5000
  let release, notify
  const begun = new Promise((resolve) => { notify = resolve })
  const delayed = new Promise((resolve) => { release = resolve })
  const { records, input } = await localRecords({ now: () => currentTime, fetchAI: () => { notify(); return delayed } })
  try {
    const pending = records.generate(input, 'test')
    const finished = assert.rejects(pending, /Obrada zahtjeva je prekinuta/)
    await begun
    currentTime += 240000
    await assert.rejects(records.generate(input, 'test'), { status: 503 })
    release(completion())
    await finished
    assert.deepEqual(records.list().items, [])
    await assert.rejects(records.generate(input, 'test'), { status: 503 })
  } finally { records.close() }
})

it('Čitač HTML-a zadržava tekst članka i razdvaja odlomke', function () {
  const page = '<main>Naslov<article data-test=">"><p>Prvi &amp; drugi</p><script>if (n < 10) {}</script><p>Treći &#x1f642;</p></article></main>'
  assert.equal(htmlText(page).trim(), 'Prvi & drugi\nTreći 🙂')
})

it('Prompt prihvaća 10.000 Unicode kodnih točaka i odbija 10.001', async function () {
  const { records, input } = await localRecords()
  try {
    const prompt = '🙂'.repeat(10000)
    const result = await records.generate({ ...input, prompt }, 'test')
    assert.equal(result.record.prompt, prompt)
    await assert.rejects(records.generate({ ...input, requestId: randomUUID(), prompt: prompt + '🙂' }, 'test'), { status: 400 })
  } finally { records.close() }
})
