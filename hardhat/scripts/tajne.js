import { network } from 'hardhat'

const { ethers } = await network.connect()
const token = await ethers.deployContract('ProofNewsToken')
await token.waitForDeployment()
const adresa = await token.getAddress()

// Čitamo sirovu pohranu ugovora, slot po slot.
for (let slot = 0; slot < 6; slot++) {
  const vrijednost = await ethers.provider.getStorage(adresa, slot)
  console.log(`slot ${slot}: ${vrijednost}`)
}

console.log(`Vlasnik iz owner(): ${await token.owner()}`)
