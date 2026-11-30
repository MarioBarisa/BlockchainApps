import { artifacts, network } from 'hardhat'

const { ethers, networkName } = await network.create()
const { chainId } = await ethers.provider.getNetwork()
const isSepolia = networkName === 'sepolia' && chainId === 11155111n
if (!isSepolia && !(networkName === 'localhost' && chainId === 31337n)) {
  throw new Error('Odaberi --network localhost (31337) ili --network sepolia (11155111)')
}

const { TOKEN_ADDRESS, SERVER_SIGNER_ADDRESS, REGISTRY_DEPLOY_TX } = process.env
if (!ethers.isAddress(TOKEN_ADDRESS) || !ethers.isAddress(SERVER_SIGNER_ADDRESS)) {
  throw new Error('Postavi TOKEN_ADDRESS i SERVER_SIGNER_ADDRESS na javne adrese')
}
const tokenAddress = ethers.getAddress(TOKEN_ADDRESS)
const signerAddress = ethers.getAddress(SERVER_SIGNER_ADDRESS)
if (signerAddress === ethers.ZeroAddress) throw new Error('Neispravan potpisnik')

const tokenArtifact = await artifacts.readArtifact('ProofNewsToken')
const tokenCode = await ethers.provider.getCode(tokenAddress)
if (tokenCode.toLowerCase() !== tokenArtifact.deployedBytecode.toLowerCase()) {
  throw new Error('Kod tokena ne odgovara lokalnom ProofNewsTokenu')
}

const [owner] = await ethers.getSigners()
const token = await ethers.getContractAt('ProofNewsToken', tokenAddress, owner)
if (await token.owner() !== owner.address) throw new Error('Odabrani racun nije vlasnik tokena')
const linkedRegistry = await token.registry()
const factory = await ethers.getContractFactory('ProofNewsRegistry', owner)

if (!REGISTRY_DEPLOY_TX) {
  if (linkedRegistry !== ethers.ZeroAddress) throw new Error('Token vec ima povezan registar')

  const registry = await factory.deploy(tokenAddress, signerAddress)
  const transaction = registry.deploymentTransaction()
  console.log('Transakcija objave registra:', transaction.hash)
  const receipt = await transaction.wait()
  if (receipt?.status !== 1 || !receipt.contractAddress) throw new Error('Objava registra nije uspjela')

  console.log('Adresa registra:', receipt.contractAddress)
  if (isSepolia) console.log('Etherscan:', `https://sepolia.etherscan.io/tx/${receipt.hash}`)
} else {
  if (!ethers.isHexString(REGISTRY_DEPLOY_TX, 32)) throw new Error('Neispravan REGISTRY_DEPLOY_TX')

  const deployment = await ethers.provider.getTransaction(REGISTRY_DEPLOY_TX)
  const receipt = await ethers.provider.getTransactionReceipt(REGISTRY_DEPLOY_TX)
  const expectedDeployment = await factory.getDeployTransaction(tokenAddress, signerAddress)
  if (receipt?.status !== 1 || !receipt.contractAddress || !deployment || deployment.to !== null ||
      deployment.from !== owner.address || deployment.data.toLowerCase() !== expectedDeployment.data.toLowerCase()) {
    throw new Error('Objava registra ne odgovara ocekivanom kodu, vlasniku ili argumentima konstruktora')
  }

  const registryAddress = receipt.contractAddress
  if (linkedRegistry === registryAddress) {
    console.log('Token je vec povezan s registrom:', registryAddress)
  } else {
    if (linkedRegistry !== ethers.ZeroAddress) throw new Error('Token je vec povezan s drugim registrom')

    const registry = factory.attach(registryAddress)
    if (await registry.token() !== tokenAddress || await registry.owner() !== owner.address ||
        await registry.serverSigner() !== signerAddress || await registry.signerVersion() !== 1n) {
      throw new Error('Stanje registra ne odgovara pocetnoj konfiguraciji')
    }

    const transaction = await token.setRegistry(registryAddress)
    console.log('Transakcija povezivanja:', transaction.hash)
    const linkReceipt = await transaction.wait()
    if (linkReceipt?.status !== 1) throw new Error('Povezivanje registra nije uspjelo')
    console.log('Token je povezan s registrom:', registryAddress)
    if (isSepolia) console.log('Etherscan:', `https://sepolia.etherscan.io/tx/${linkReceipt.hash}`)
  }
}
