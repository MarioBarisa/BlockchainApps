import { network } from 'hardhat'
import { readFile } from 'node:fs/promises'

const { ethers, networkName } = await network.create()
const { chainId } = await ethers.provider.getNetwork()
const isSepolia = networkName === 'sepolia' && chainId === 11155111n
if (!isSepolia && !(networkName === 'localhost' && chainId === 31337n)) {
  throw new Error('Odaberi --network localhost (31337) ili --network sepolia (11155111)')
}

const { TOKEN_ADDRESS, PROOF_FILE, EXERCISE_DEMO } = process.env
const exerciseDemo = EXERCISE_DEMO === '1'
if (!ethers.isAddress(TOKEN_ADDRESS) || exerciseDemo === Boolean(PROOF_FILE)) {
  throw new Error('Postavi TOKEN_ADDRESS i odaberi PROOF_FILE ili EXERCISE_DEMO=1')
}
const tokenAddress = ethers.getAddress(TOKEN_ADDRESS)
const [member] = await ethers.getSigners()
const token = await ethers.getContractAt('ProofNewsToken', tokenAddress, member)
const registryAddress = await token.registry()
if (registryAddress === ethers.ZeroAddress) throw new Error('Token nije povezan s registrom')
const registry = await ethers.getContractAt('ProofNewsRegistry', registryAddress, member)

async function signExerciseProof() {
  if (await registry.serverSigner() !== member.address) {
    throw new Error('Za probni zapis koristi racun koji je postavljen kao potpisnik registra')
  }

  const demoText = 'ProofNews: probni zapis za Vjezbu 6'
  const { name, version, verifyingContract } = await registry.eip712Domain()
  const domain = { name, version, chainId, verifyingContract }
  const generationId = ethers.id(`${demoText}:${chainId}:${registryAddress}:${member.address}`)
  const sourceUrl = 'https://eips.ethereum.org/EIPS/eip-712'
  const sourceText = 'This is a standard for hashing and signing of typed structured data as opposed to just bytestrings.'
  // Ključevi fiksnog zapisa poredani su prema JCS-u.
  const record = {
    creator: member.address.toLowerCase(),
    generationId,
    model: 'probni-zapis',
    modelReported: '',
    prompt: demoText,
    provider: 'vjezba6',
    schemaVersion: '1',
    sources: [{ resolvedUrl: sourceUrl, textHash: ethers.id(sourceText), url: sourceUrl }],
    summary: 'EIP-712 definira kako se strukturirani podaci hashiraju i potpisuju.',
  }
  const types = {
    Registration: [
      { name: 'generationId', type: 'bytes32' },
      { name: 'contentHash', type: 'bytes32' },
      { name: 'creator', type: 'address' },
      { name: 'signerVersion', type: 'uint256' },
    ],
  }
  const proof = {
    generationId,
    contentHash: ethers.id(JSON.stringify(record)),
    creator: member.address,
    signerVersion: await registry.signerVersion(),
  }
  console.log(demoText)
  console.log('ID generacije:', proof.generationId)
  console.log('Hash zapisa:', proof.contentHash)
  return { ...proof, signature: await member.signTypedData(domain, types, proof) }
}

const proof = exerciseDemo ? await signExerciseProof() : JSON.parse(await readFile(PROOF_FILE, 'utf8'))
const { generationId, contentHash, creator, signerVersion, signature } = proof
const validVersion = typeof signerVersion === 'string'
  ? /^[1-9]\d*$/.test(signerVersion)
  : (typeof signerVersion === 'bigint' || Number.isSafeInteger(signerVersion)) && signerVersion > 0
if (!ethers.isHexString(generationId, 32) || !ethers.isHexString(contentHash, 32) ||
    !ethers.isAddress(creator) || !validVersion || BigInt(signerVersion) > ethers.MaxUint256 ||
    !ethers.isHexString(signature, 65)) {
  throw new Error('Neispravan format potvrde')
}

if (ethers.getAddress(creator) !== member.address) throw new Error('Potvrda ne pripada odabranom racunu')
const transaction = await registry.registerProof(generationId, contentHash, creator, signerVersion, signature)
console.log('Transakcija registracije:', transaction.hash)
const receipt = await transaction.wait()
if (receipt?.status !== 1) throw new Error('Registracija nije uspjela')

console.log('Potvrdena registracija u bloku:', receipt.blockNumber)
if (isSepolia) console.log('Etherscan:', `https://sepolia.etherscan.io/tx/${receipt.hash}`)

const proofTopics = registry.interface.encodeFilterTopics('ProofRegistered', [generationId, contentHash, creator])
const proofLog = receipt.logs.find((log) => log.address === registryAddress &&
  proofTopics.every((topic, i) => log.topics[i] === topic))
const mintTopics = token.interface.encodeFilterTopics('Transfer', [ethers.ZeroAddress, creator])
const mintLog = receipt.logs.find((log) => log.address === tokenAddress &&
  mintTopics.every((topic, i) => log.topics[i] === topic))
if (!proofLog || !mintLog || token.interface.parseLog(mintLog).args.value !== 1n) {
  throw new Error('Transakcija je potvrdena, ali u potvrdi nedostaje ocekivani upis ili izdavanje 1 PNP')
}

console.log('Dogadaji: ProofRegistered i Transfer (1 PNP)')
try {
  const balance = await token.balanceOf(creator, { blockTag: receipt.blockNumber })
  console.log('Saldo clana:', balance.toString(), 'PNP')
} catch {
  console.log('RPC trenutno ne vraca saldo za blok', receipt.blockNumber)
}
