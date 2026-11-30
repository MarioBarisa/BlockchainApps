import { network, artifacts } from 'hardhat'
import { mkdir, writeFile } from 'node:fs/promises'

const { ethers, networkName } = await network.create()
const chain = await ethers.provider.getNetwork()
const isLocalhost = networkName === 'localhost' && chain.chainId === 31337n
const isSepolia = networkName === 'sepolia' && chain.chainId === 11155111n
if (!isLocalhost && !isSepolia) {
  throw new Error('Odaberi --network localhost (31337) ili --network sepolia (11155111)')
}

const [owner] = await ethers.getSigners()
const balance = await ethers.provider.getBalance(owner.address)
console.log('Mreza:', networkName, '| Racun:', owner.address)
console.log('Chain ID:', chain.chainId.toString())
console.log('Saldo:', ethers.formatEther(balance), 'ETH')

const token = await ethers.deployContract('ProofNewsToken')
const deployment = token.deploymentTransaction()
console.log('Transakcija objave:', deployment.hash)
const receipt = await deployment.wait()
if (receipt?.status !== 1 || !receipt.contractAddress) {
  throw new Error('Objava tokena nije uspjela')
}

const address = receipt.contractAddress
console.log('Token objavljen na adresi:', address)
console.log('Pocetni vlasnik:', receipt.from)
console.log('Blok:', receipt.blockNumber)
console.log('Hash bloka:', receipt.blockHash)
console.log('Gas utrosen:', receipt.gasUsed.toString())
console.log('Cijena gasa:', ethers.formatUnits(receipt.gasPrice, 'gwei'), 'Gwei')
console.log('Naknada:', ethers.formatEther(receipt.fee), 'ETH')
console.log('Status:', receipt.status)

if (isSepolia) {
  console.log('Etherscan:', `https://sepolia.etherscan.io/address/${address}`)
}

if (isLocalhost) {
  const artifact = await artifacts.readArtifact('ProofNewsToken')
  const deploymentDirectory = new URL('../../frontend/public/deployments/', import.meta.url)
  await mkdir(deploymentDirectory, { recursive: true })
  await writeFile(new URL('localhost.json', deploymentDirectory), JSON.stringify({
    chainId: Number(chain.chainId),
    address,
    transactionHash: receipt.hash,
    blockHash: receipt.blockHash,
    abi: artifact.abi,
    deployedBytecode: artifact.deployedBytecode,
  }, null, 2) + '\n')
  console.log('Podaci objave spremljeni za frontend.')
}
