import { network } from 'hardhat'
import { expect } from 'chai'
import { describe, it, beforeEach } from 'mocha'

const { ethers } = await network.connect()

describe('Sigurnost', function () {
  let token, registry, owner, user, other

  beforeEach(async function () {
    [owner, user, other] = await ethers.getSigners()
    token = await ethers.deployContract('ProofNewsToken')
    await token.waitForDeployment()
    registry = await ethers.deployContract('RegistryMock', [await token.getAddress()])
    await registry.waitForDeployment()
  })

  it('S1: bivsi vlasnik ne moze povezati registar ni vratiti vlasnistvo', async function () {
    await (await token.connect(owner).transferOwnership(user.address)).wait()

    await expect(token.connect(owner).setRegistry(await registry.getAddress()))
      .to.be.revertedWith('Nisi vlasnik')
    await expect(token.connect(owner).transferOwnership(owner.address))
      .to.be.revertedWith('Nisi vlasnik')

    expect(await token.registry()).to.equal(ethers.ZeroAddress)
    expect(await token.owner()).to.equal(user.address)
  })

  it('S2: izdani PNP ne moze se prenijeti funkcijama transfer ni transferFrom', async function () {
    await (await token.setRegistry(await registry.getAddress())).wait()
    await (await registry.mintProof(user.address)).wait()

    await expect(token.connect(user).transfer(other.address, 1n))
      .to.be.revertedWith('Prijenos tokena nije dopusten')
    await expect(token.connect(other).transferFrom(user.address, other.address, 1n))
      .to.be.revertedWith('Prijenos tokena nije dopusten')

    expect(await token.balanceOf(user.address)).to.equal(1n)
    expect(await token.balanceOf(other.address)).to.equal(0n)
    expect(await token.totalSupply()).to.equal(1n)
  })
})
