import sepolia from '@/config/proofNews.json'

export interface ProofDeployment {
  chainId: number
  registry: string
  token: string
}

export function isSepoliaDeployment(deployment: ProofDeployment | null) {
  return deployment?.chainId === sepolia.chainId &&
    deployment.registry.toLowerCase() === sepolia.registry.toLowerCase() && deployment.token.toLowerCase() === sepolia.token.toLowerCase()
}

export interface SourceSnapshot {
  url: string
  resolvedUrl: string
  text: string
  textHash: string
}

export interface ProofRecord {
  schemaVersion: string
  generationId: string
  creator: string
  provider: string
  model: string
  modelReported: string
  prompt: string
  sources: SourceSnapshot[]
  summary: string
}

export interface Attestation {
  generationId: string
  contentHash: string
  creator: string
  signerVersion: string
  signature: string
}

export interface Generation {
  record: ProofRecord
  attestation: Attestation
  deployment: ProofDeployment
}

export interface Preview extends Generation {
  registered: boolean
  transactionHash: string | null
  transactionNonce?: number | null
}

export interface RecordPage {
  items: { id: string; created: number; summary: string }[]
  next: number | null
}

export interface Verification {
  result: 'original' | 'not_original' | 'not_found'
  deployment: ProofDeployment
  proof?: { contentHash: string; creator: string; attestor: string; signerVersion: string; registeredAt: number }
}

export class ProofApiError extends Error {
  constructor(readonly status: number, message: string) {
    super(message)
  }
}

export async function proofApi<T>(path: string, data?: object): Promise<T> {
  let response
  try {
    response = await fetch(`/api/${path}`, {
      cache: 'no-store',
      ...(data === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) }),
    })
  } catch {
    throw new ProofApiError(0, 'Mini API nije dostupan. Provjeri je li pokrenut.')
  }
  const result = await response.json().catch(() => null)
  if (!response.ok || response.status === 202 || !result) {
    throw new ProofApiError(result ? response.status : 0, result?.error ?? 'Mini API trenutačno nije dostupan.')
  }
  return result as T
}

