import { artifacts, network } from 'hardhat'
import { expect } from 'chai'
import { beforeEach, describe, it } from 'mocha'
import { readFile } from 'node:fs/promises'

const { ethers } = await network.create()
const types = {
  Registration: [
    { name: 'generationId', type: 'bytes32' },
    { name: 'contentHash', type: 'bytes32' },
    { name: 'creator', type: 'address' },
    { name: 'signerVersion', type: 'uint256' },
  ],
}

async function writeTestStorage(contractName, address, variable, value) {
  const buildId = await artifacts.getBuildInfoId(contractName)
  const path = await artifacts.getBuildInfoOutputPath(buildId)
  const { output } = JSON.parse(await readFile(path, 'utf8'))
  const contracts = Object.values(output.contracts)
  const layout = contracts.find((source) => source[contractName])[contractName].storageLayout
  const entry = layout.storage.find(({ label }) => label === variable)
  expect(entry, `Nedostaje slot za ${variable}`).to.exist
  await ethers.provider.send('hardhat_setStorageAt', [
    address, ethers.toQuantity(BigInt(entry.slot)), ethers.toBeHex(value, 32),
  ])
}

describe('ProofNewsRegistry', function () {
  let owner, server, creator, other, token, registry, domain, proof

  beforeEach(async function () {
    [owner, server, creator, other] = await ethers.getSigners()
    token = await ethers.deployContract('ProofNewsToken')
    registry = await ethers.deployContract('ProofNewsRegistry', [await token.getAddress(), server.address])
    domain = {
      name: 'ProofNewsRegistry',
      version: '1',
      chainId: (await ethers.provider.getNetwork()).chainId,
      verifyingContract: await registry.getAddress(),
    }
    proof = {
      generationId: ethers.id('generacija'),
      contentHash: ethers.id('sadrzaj'),
      creator: creator.address,
      signerVersion: 1n,
    }
  })

  function register(signature, data = proof, sender = creator) {
    return registry.connect(sender).registerProof(
      data.generationId, data.contentHash, data.creator, data.signerVersion, signature,
    )
  }

  async function linkRegistry() {
    await (await token.setRegistry(await registry.getAddress())).wait()
  }

  it('K31/K59: objava postavlja token, vlasnika, potpisnika i EIP-712 domenu', async function () {
    const reader = registry.connect(other)
    expect(await reader.token()).to.equal(await token.getAddress())
    expect(await reader.owner()).to.equal(owner.address)
    expect(await reader.serverSigner()).to.equal(server.address)
    expect(await reader.signerVersion()).to.equal(1n)
    expect(await reader.eip712Domain()).to.deep.equal([
      '0x0f', domain.name, domain.version, domain.chainId, domain.verifyingContract, ethers.ZeroHash, [],
    ])
  })

  it('K32: konstruktor odbija nulti token, adresu bez koda i nultog potpisnika', async function () {
    for (const address of [ethers.ZeroAddress, other.address]) {
      await expect(ethers.deployContract('ProofNewsRegistry', [address, server.address]))
        .to.be.revertedWith('Neispravan token')
    }
    await expect(ethers.deployContract('ProofNewsRegistry', [await token.getAddress(), ethers.ZeroAddress]))
      .to.be.revertedWith('Neispravan potpisnik')
  })

  it('K33/K47-K50: registracija upisuje dokaz i izdaje jedan PNP uz oba dogadjaja', async function () {
    await linkRegistry()
    const signature = await server.signTypedData(domain, types, proof)
    const transaction = await register(signature)
    const receipt = await transaction.wait()
    const timestamp = BigInt((await ethers.provider.getBlock(receipt.blockNumber)).timestamp)

    await expect(transaction).to.emit(registry, 'ProofRegistered')
      .withArgs(proof.generationId, proof.contentHash, creator.address, timestamp, server.address, 1n)
    await expect(transaction).to.emit(token, 'Transfer').withArgs(ethers.ZeroAddress, creator.address, 1n)
    expect(await token.balanceOf(creator.address)).to.equal(1n)
    expect(await token.totalSupply()).to.equal(1n)
    expect(await token.balanceOf(owner.address)).to.equal(0n)

    const reader = registry.connect(other)
    expect(await reader.getProof(proof.generationId)).to.deep.equal([
      proof.contentHash, creator.address, timestamp, server.address, 1n,
    ])
    expect(await reader.verifyProof(proof.generationId, proof.contentHash)).to.deep.equal([true, true])
    expect(await reader.verifyProof(proof.generationId, ethers.ZeroHash)).to.deep.equal([true, false])
    for (const generationId of [ethers.ZeroHash, ethers.id('nepoznat ID')]) {
      expect(await reader.getProof(generationId)).to.deep.equal([
        ethers.ZeroHash, ethers.ZeroAddress, 0n, ethers.ZeroAddress, 0n,
      ])
      expect(await reader.verifyProof(generationId, ethers.ZeroHash)).to.deep.equal([false, false])
    }
  })

  it('K34/K35: registar odbija nulte ulaze i potpis za drugi novcanik', async function () {
    await linkRegistry()
    const signature = await server.signTypedData(domain, types, proof)
    await expect(register(signature, { ...proof, generationId: ethers.ZeroHash }))
      .to.be.revertedWith('Neispravan ID generacije')
    await expect(register(signature, { ...proof, contentHash: ethers.ZeroHash }))
      .to.be.revertedWith('Neispravan hash')
    await expect(register(signature, { ...proof, creator: ethers.ZeroAddress }))
      .to.be.revertedWith('Neispravan registrator')
    await expect(register(signature, proof, other)).to.be.revertedWith('Potvrda ne pripada ovom novcaniku')
    expect(await registry.verifyProof(proof.generationId, proof.contentHash)).to.deep.equal([false, false])
    expect(await token.totalSupply()).to.equal(0n)
  })

  it('K36: isti ID moze se zapisati samo jednom, cak i s potvrdom za drugog korisnika', async function () {
    await linkRegistry()
    const signature = await server.signTypedData(domain, types, proof)
    await (await register(signature)).wait()
    await expect(register(signature)).to.be.revertedWith('Generacija je vec registrirana')
    const secondProof = { ...proof, creator: other.address }
    await expect(register(await server.signTypedData(domain, types, secondProof), secondProof, other))
      .to.be.revertedWith('Generacija je vec registrirana')
    expect(await token.totalSupply()).to.equal(1n)
    expect(await token.balanceOf(other.address)).to.equal(0n)
  })

  it('K37: potvrda ne vrijedi prije povezivanja s tocno tim registrom', async function () {
    const signature = await server.signTypedData(domain, types, proof)
    await expect(register(signature)).to.be.revertedWith('Token nije povezan s registrom')
    const otherRegistry = await ethers.deployContract('ProofNewsRegistry', [await token.getAddress(), server.address])
    await (await token.setRegistry(await otherRegistry.getAddress())).wait()
    await expect(register(signature)).to.be.revertedWith('Token nije povezan s registrom')
    expect(await token.totalSupply()).to.equal(0n)
  })

  it('K38/K39: mijenjanje potpisa, podataka ili EIP-712 domene blokira mint', async function () {
    await linkRegistry()
    const signature = await server.signTypedData(domain, types, proof)
    const parsed = ethers.Signature.from(signature)
    const curveOrder = 0xfffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141n
    const highS = ethers.concat([parsed.r, ethers.toBeHex(curveOrder - BigInt(parsed.s), 32), parsed.v === 27 ? '0x1c' : '0x1b'])
    for (const invalid of [
      '0x', ethers.dataSlice(signature, 0, 64), highS, `${signature.slice(0, -2)}01`,
      await other.signTypedData(domain, types, proof),
      await server.signTypedData({ ...domain, chainId: domain.chainId + 1n }, types, proof),
      await server.signTypedData({ ...domain, verifyingContract: other.address }, types, proof),
    ]) {
      await expect(register(invalid)).to.be.revertedWith('Nevaljana potvrda ProofNewsa')
    }
    await expect(register(signature, { ...proof, contentHash: ethers.id('drugi hash') }))
      .to.be.revertedWith('Nevaljana potvrda ProofNewsa')
    await expect(register(signature, { ...proof, creator: other.address }, other))
      .to.be.revertedWith('Nevaljana potvrda ProofNewsa')
    expect(await registry.verifyProof(proof.generationId, proof.contentHash)).to.deep.equal([false, false])
    expect(await token.totalSupply()).to.equal(0n)
  })

  it('K40/K45: rotacija ponistava stare potvrde i cuva vec upisane dokaze', async function () {
    await linkRegistry()
    await (await register(await server.signTypedData(domain, types, proof))).wait()
    const firstProof = await registry.getProof(proof.generationId)
    const nextProof = { ...proof, generationId: ethers.id('nova generacija') }
    const oldSignature = await server.signTypedData(domain, types, nextProof)
    const unusedProof = { ...proof, generationId: ethers.id('neiskoristena generacija') }
    const unusedSignature = await server.signTypedData(domain, types, unusedProof)
    await expect(registry.setServerSigner(other.address)).to.emit(registry, 'ServerSignerUpdated')
      .withArgs(server.address, other.address, 2n)
    await expect(register(oldSignature, nextProof)).to.be.revertedWith('Potvrda vise ne vrijedi')
    const updatedProof = { ...nextProof, signerVersion: 2n }
    await (await register(await other.signTypedData(domain, types, updatedProof), updatedProof)).wait()
    expect(await token.balanceOf(creator.address)).to.equal(2n)
    await (await registry.setServerSigner(server.address)).wait()
    await expect(register(unusedSignature, unusedProof)).to.be.revertedWith('Potvrda vise ne vrijedi')
    await (await registry.transferOwnership(other.address)).wait()
    expect(await registry.signerVersion()).to.equal(3n)
    expect(await registry.getProof(proof.generationId)).to.deep.equal(firstProof)
  })

  it('K41/K42: samo vlasnik moze rotirati valjanog potpisnika, bez overflowa', async function () {
    await expect(registry.connect(other).setServerSigner(other.address)).to.be.revertedWith('Nisi vlasnik')
    await expect(registry.setServerSigner(ethers.ZeroAddress)).to.be.revertedWith('Neispravan potpisnik')
    await expect(registry.setServerSigner(server.address)).to.be.revertedWith('Potpisnik je vec postavljen')
    expect(await registry.signerVersion()).to.equal(1n)
    await writeTestStorage('ProofNewsRegistry', await registry.getAddress(), 'currentSignerVersion', ethers.MaxUint256)
    await expect(registry.setServerSigner(other.address)).to.be.revertedWith('Dosegnuta maksimalna verzija')
    expect(await registry.serverSigner()).to.equal(server.address)
    expect(await registry.signerVersion()).to.equal(ethers.MaxUint256)
  })

  it('K44: pogreska minta ponistava upis i dopusta kasniji pokusaj', async function () {
    await linkRegistry()
    const address = await token.getAddress()
    const signature = await server.signTypedData(domain, types, proof)
    await writeTestStorage('ProofNewsToken', address, '_totalSupply', ethers.MaxUint256)
    await expect(register(signature)).to.be.revertedWith('Dosegnuta maksimalna kolicina')
    expect(await registry.verifyProof(proof.generationId, proof.contentHash)).to.deep.equal([false, false])
    expect(await registry.queryFilter(registry.filters.ProofRegistered())).to.have.length(0)
    expect(await token.balanceOf(creator.address)).to.equal(0n)
    expect(await token.totalSupply()).to.equal(ethers.MaxUint256)
    await writeTestStorage('ProofNewsToken', address, '_totalSupply', 0n)
    await (await register(signature)).wait()
    expect(await token.balanceOf(creator.address)).to.equal(1n)
  })

  it('K13-K16/K61: vlasnistvo registra je neovisno, prenosivo i bez odricanja', async function () {
    await expect(registry.connect(other).transferOwnership(other.address)).to.be.revertedWith('Nisi vlasnik')
    await expect(registry.transferOwnership(ethers.ZeroAddress)).to.be.revertedWith('Neispravan vlasnik')
    await expect(registry.transferOwnership(owner.address)).to.emit(registry, 'OwnershipTransferred')
      .withArgs(owner.address, owner.address)
    await expect(registry.transferOwnership(other.address)).to.emit(registry, 'OwnershipTransferred')
      .withArgs(owner.address, other.address)
    expect(await token.owner()).to.equal(owner.address)
    await expect(registry.setServerSigner(owner.address)).to.be.revertedWith('Nisi vlasnik')
    await expect(registry.connect(other).setServerSigner(owner.address)).to.emit(registry, 'ServerSignerUpdated')
      .withArgs(server.address, owner.address, 2n)
    for (const caller of [owner, other]) {
      await expect(registry.connect(caller).renounceOwnership()).to.be.revertedWith('Odricanje vlasnistva nije dopusteno')
    }
    expect(await registry.owner()).to.equal(other.address)
  })

  it('K72: novi potpisnik odbija staru potvrdu i kad reset ponovi adresu registra', async function () {
    const snapshot = await ethers.provider.send('evm_snapshot', [])
    const tokenAddress = await token.getAddress()
    const first = await ethers.deployContract('ProofNewsRegistry', [tokenAddress, server.address])
    const firstAddress = await first.getAddress()
    const reusedDomain = { ...domain, verifyingContract: firstAddress }
    const oldSignature = await server.signTypedData(reusedDomain, types, proof)
    expect(await ethers.provider.send('evm_revert', [snapshot])).to.equal(true)

    registry = await ethers.deployContract('ProofNewsRegistry', [tokenAddress, other.address])
    expect(await registry.getAddress()).to.equal(firstAddress)
    await linkRegistry()
    await expect(register(oldSignature)).to.be.revertedWith('Nevaljana potvrda ProofNewsa')
    expect(await token.totalSupply()).to.equal(0n)
    await (await register(await other.signTypedData(reusedDomain, types, proof))).wait()
    expect(await token.balanceOf(creator.address)).to.equal(1n)
  })
})
