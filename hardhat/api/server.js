import { createServer } from 'node:http'
import { appendFile, mkdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { globalOptions, network } from 'hardhat'
import deployment from '../../frontend/src/config/proofNews.json' with { type: 'json' }
import { createRecords, RequestError } from './records.js'
import { readBounded } from './sources.js'

const startLocalNode = globalOptions.network === 'localhost' && process.env.PROOFNEWS_START_LOCAL_NODE === '1'
if (startLocalNode) {
  const node = await network.createServer('node', '127.0.0.1', 8545)
  await node.listen()
  console.log('Hardhat RPC radi na http://127.0.0.1:8545.')
}

const { ethers, networkName } = await network.create()
const { chainId } = await ethers.provider.getNetwork()
const local = networkName === 'localhost' && chainId === 31337n
if (!local && (networkName !== 'sepolia' || chainId !== BigInt(deployment.chainId))) {
  throw new Error('Pokreni mini API na mreži sepolia ili localhost.')
}
const [owner] = await ethers.getSigners()
const signer = local ? ethers.Wallet.createRandom() : owner
const addresses = local ? {
  chainId: 31337, token: process.env.TOKEN_ADDRESS, registry: process.env.REGISTRY_ADDRESS,
} : { ...deployment, startBlock: 12242570 }
if (startLocalNode) {
  const token = await ethers.deployContract('ProofNewsToken')
  await token.waitForDeployment()
  addresses.token = await token.getAddress()

  const registry = await ethers.deployContract('ProofNewsRegistry', [addresses.token, signer.address])
  await registry.waitForDeployment()
  addresses.registry = await registry.getAddress()
  await (await token.setRegistry(addresses.registry)).wait()
}
if (!ethers.isAddress(addresses.token) || !ethers.isAddress(addresses.registry)) {
  throw new Error('Za lokalno testiranje postavi TOKEN_ADDRESS i REGISTRY_ADDRESS.')
}
const registry = await ethers.getContractAt('ProofNewsRegistry', addresses.registry, owner)
const token = await ethers.getContractAt('ProofNewsToken', addresses.token)
if (await registry.token() !== ethers.getAddress(addresses.token) ||
    await token.registry() !== ethers.getAddress(addresses.registry) ||
    ((!local || startLocalNode) && await registry.serverSigner() !== signer.address)) {
  throw new Error('Provjeri povezani token, adresu registra i njegovog potpisnika.')
}
if (local && !startLocalNode && (process.env.PROOFNEWS_LOCAL_FRESH_SIGNER !== '1' || await registry.owner() !== owner.address)) {
  throw new Error('Za lokalni API postavi PROOFNEWS_LOCAL_FRESH_SIGNER=1 i pokreni ga kao vlasnik registra.')
}
const revoked = process.env.PROOFNEWS_COMPROMISED_VERSIONS?.trim()
if (revoked && !/^[1-9]\d*(,[1-9]\d*)*$/.test(revoked)) throw new Error('Neispravan popis opozvanih verzija.')
const compromisedVersions = new Set(revoked ? revoked.split(',') : [])

const directory = new URL('../data/', import.meta.url)
let records

async function body(request, maxBytes) {
  if (request.headers['content-type']?.split(';')[0] !== 'application/json') {
    throw new RequestError(415, 'Zahtjev mora biti u JSON formatu.')
  }
  if (Number(request.headers['content-length']) > maxBytes) throw new RequestError(413, 'Zahtjev je prevelik.')
  try { return JSON.parse(await readBounded(request, maxBytes)) } catch {
    throw new RequestError(400, 'Neispravan JSON zahtjev.')
  }
}

function sendError(response, status, message) {
  response.statusCode = status
  response.end(JSON.stringify({ error: message }))
}

const server = createServer(async (request, response) => {
  response.setHeader('Content-Type', 'application/json; charset=utf-8')
  response.setHeader('Cache-Control', 'no-store')
  try {
    if (!/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(request.headers.host ?? '') ||
        request.headers['sec-fetch-site'] === 'cross-site') {
      return sendError(response, 403, 'Mini API prima lokalne zahtjeve.')
    }
    if (!records) return sendError(response, 503, 'Mini API se pokreće.')
    const url = new URL(request.url, 'http://localhost')
    const entry = url.pathname.match(/^\/api\/generations\/(0x[\da-f]{64})(?:\/(registration|prepare))?$/i)
    const account = url.pathname.match(/^\/api\/balance\/(0x[\da-f]{40})$/i)
    let data
    if (request.method === 'GET' && url.pathname === '/api/deployment') {
      data = addresses
    } else if (request.method === 'POST' && url.pathname === '/api/generations') {
      data = { ...await records.generate(await body(request, 64 * 1024), request.socket.remoteAddress), deployment: addresses }
    } else if (request.method === 'GET' && url.pathname === '/api/generations') {
      const before = url.searchParams.has('before') ? Number(url.searchParams.get('before')) : undefined
      if (before !== undefined && (!Number.isSafeInteger(before) || before < 1)) return sendError(response, 400, 'Neispravna stranica zapisa.')
      data = records.list(before)
    } else if (request.method === 'GET' && entry && !entry[2]) {
      const id = entry[1].toLowerCase()
      if (url.searchParams.get('preview') === '1') data = { ...await records.prepare(id), deployment: addresses }
      else {
        const { record, transactionHash } = records.get(id)
        data = { record, transactionHash, deployment: addresses }
      }
    } else if (request.method === 'POST' && entry?.[2] === 'prepare') {
      const { record } = await body(request, 3 * 1024 * 1024) ?? {}
      if (!record) return sendError(response, 400, 'Prikazani zapis je obavezan.')
      data = { ...await records.prepare(entry[1].toLowerCase(), record), deployment: addresses }
    } else if (request.method === 'POST' && entry?.[2] === 'registration') {
      const { transactionHash, transactionNonce, stopTracking } = await body(request, 1024) ?? {}
      data = await records.confirm(entry[1].toLowerCase(), transactionHash, transactionNonce, stopTracking)
    } else if (request.method === 'POST' && url.pathname === '/api/verifications') {
      const { generationId, record } = await body(request, 3 * 1024 * 1024) ?? {}
      if (!ethers.isHexString(generationId, 32)) return sendError(response, 400, 'Neispravan ID zapisa.')
      data = { ...await records.verify(generationId.toLowerCase(), record), deployment: addresses }
    } else if (request.method === 'GET' && account) {
      data = { balance: (await token.balanceOf(ethers.getAddress(account[1]))).toString(), chainId: addresses.chainId }
    } else {
      return sendError(response, 404, 'Ruta nije pronađena.')
    }
    response.end(JSON.stringify(data))
  } catch (error) {
    if (error instanceof RequestError) return sendError(response, error.status, error.message)
    sendError(response, 503, 'ProofNews trenutačno nije dostupan.')
  }
})

await new Promise((resolve, reject) => {
  server.once('error', reject)
  server.listen(8787, '127.0.0.1', resolve)
})
try {
  await mkdir(directory, { recursive: true })
  if (local) {
    await appendFile(new URL('local-signers.jsonl', directory), JSON.stringify({ registry: addresses.registry, signer: signer.address }) + '\n')
    if (!startLocalNode) await (await registry.setServerSigner(signer.address)).wait()
  }
  records = createRecords({
    filename: startLocalNode ? ':memory:' : fileURLToPath(new URL(local ? 'localhost.sqlite' : 'proofnews.sqlite', directory)),
    registry, provider: ethers.provider, signer, deployment: addresses, compromisedVersions,
  })
} catch (error) {
  server.close()
  throw error
}
server.on('close', () => records.close())
console.log(`ProofNews API radi na http://127.0.0.1:8787 (${networkName}).`)
