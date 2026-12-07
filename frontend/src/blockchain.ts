import { BrowserProvider, Contract, EventLog, ZeroAddress, type Eip1193Provider } from 'ethers'
import deployment from '@/ugovori/ProofNewsToken.json' with { type: 'json' }

export interface SepoliaToken {
  balance: string
  isAdmin: boolean
}

interface Award {
  recipient: string
  amount: string
  block: number
  hash: string
  index: number
}

export interface AwardSnapshot {
  lastBlock: number
  items: Award[]
}

let injected: Eip1193Provider | undefined
let browser: BrowserProvider | undefined

export function forgetReadProvider() {
  browser?.destroy()
  browser = undefined
  injected = undefined
}

async function getReadContract(source: Eip1193Provider) {
  if (!browser || injected !== source) {
    forgetReadProvider()
    injected = source
    browser = new BrowserProvider(source)
  }
  const provider = browser
  if ((await provider.getNetwork()).chainId !== BigInt(deployment.chainId)) {
    throw new Error(`Očekivana mreža: Sepolia (chainId ${deployment.chainId}).`)
  }
  return { provider, token: new Contract(deployment.adresa, deployment.abi, provider) }
}

export async function readSepoliaToken(source: Eip1193Provider, account: string): Promise<SepoliaToken> {
  const { token } = await getReadContract(source)
  const [balance, owner] = await Promise.all([token.balanceOf(account), token.owner()])
  return { balance: balance.toString(), isAdmin: owner.toLowerCase() === account.toLowerCase() }
}

export async function readSepoliaAwards(source: Eip1193Provider, previous: AwardSnapshot | null, signal: AbortSignal): Promise<AwardSnapshot> {
  const { provider, token } = await getReadContract(source)
  const lastBlock = await provider.getBlockNumber()
  // Ponovno pročitaj zadnjih 12 blokova zbog mogućih reorganizacija.
  const from = Math.max(deployment.blokObjave, Math.min(lastBlock, previous?.lastBlock ?? deployment.blokObjave) - 11)
  const items = previous?.items.filter((item) => item.block < from) ?? []
  const mint = token.filters.Transfer(ZeroAddress)
  if (from > lastBlock) return { lastBlock, items: [] }

  const blocksPerQuery = 5000
  signal.throwIfAborted()
  let logs
  try {
    logs = await token.queryFilter(mint, from, 'latest')
  } catch (cause) {
    if (lastBlock - from < blocksPerQuery) throw cause
    // RPC koji ograničava raspon može pročitati manje skupine blokova.
    logs = []
    for (let start = from; start <= lastBlock; start += blocksPerQuery) {
      signal.throwIfAborted()
      logs.push(...await token.queryFilter(mint, start, Math.min(start + blocksPerQuery - 1, lastBlock)))
    }
  }
  for (const log of logs) {
    if (!(log instanceof EventLog) || log.removed || log.blockNumber > lastBlock) continue
    items.push({ recipient: log.args.to, amount: log.args.value.toString(), block: log.blockNumber, hash: log.transactionHash, index: log.index })
  }
  items.sort((a, b) => b.block - a.block || b.index - a.index)
  return { lastBlock, items }
}
