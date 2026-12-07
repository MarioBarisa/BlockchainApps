import { mkdir, writeFile } from 'node:fs/promises'
import { artifacts, globalOptions, network } from 'hardhat'

const naziv = 'ProofNewsToken'
const adresaObjave = process.env.TOKEN_ADDRESS ?? '0x10767F8B24f37B13a3e75fbEA7d7472c3e3Aa792'
const hashObjave = '0x1355af4cab8791118467e252b85c12aed0c8a4315543fb7283fdda55e4644893'

const connection = await network.create(globalOptions.network === 'sepolia' ? { override: { accounts: [] } } : undefined)
try {
  const { ethers, networkName } = connection
  const { chainId } = await ethers.provider.getNetwork()
  const adresa = ethers.getAddress(adresaObjave.toLowerCase())
  if (await ethers.provider.getCode(adresa) === '0x') {
    throw new Error(`Ugovor ${naziv} ne postoji na adresi ${adresa} na mreži ${networkName} (chainId ${chainId}).`)
  }
  if (chainId !== 11155111n) throw new Error(`Izvoz postojeće objave zahtijeva Sepoliju (chainId 11155111).`)

  const receipt = await ethers.provider.getTransactionReceipt(hashObjave)
  if (receipt?.status !== 1 || receipt.contractAddress !== adresa) {
    throw new Error('Potvrda transakcije objave ne odgovara adresi ugovora.')
  }

  const { abi } = await artifacts.readArtifact(naziv)
  const directory = new URL('../../frontend/src/ugovori/', import.meta.url)
  const output = new URL(`${naziv}.json`, directory)
  const blokObjave = receipt.blockNumber
  await mkdir(directory, { recursive: true })
  await writeFile(output, JSON.stringify({ adresa, chainId: Number(chainId), blokObjave, abi }, null, 2) + '\n')
  console.log(`Zapisano frontend/src/ugovori/${naziv}.json | ${adresa} | chainId ${chainId} | blok objave ${blokObjave}`)
} finally {
  await connection.close()
}
