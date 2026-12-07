<script setup lang="ts">
import { ZeroAddress } from 'ethers'
import { useWalletStore } from '@/stores/wallet'
import CopyAddress from '@/components/CopyAddress.vue'

const wallet = useWalletStore()
</script>

<template>
  <section v-if="wallet.networkKey === 'hardhat'" class="app-panel mt-4" :aria-busy="wallet.refreshing" aria-labelledby="pnp-title">
    <div class="panel-heading">
      <h2 id="pnp-title" class="font-semibold">ProofNews Proof · PNP</h2>
      <button type="button" class="btn btn-ghost btn-sm" :disabled="!wallet.connected || !wallet.isCorrectNetwork || wallet.refreshing" @click="wallet.refresh()">Osvježi token</button>
    </div>
    <div class="panel-body">
      <p v-if="!wallet.connected || !wallet.isCorrectNetwork" class="text-sm text-base-content/70">Poveži wallet na Hardhat mreži za prikaz tokena.</p>
      <p v-else-if="wallet.tokenError" role="alert" class="text-sm text-warning">{{ wallet.tokenError }}</p>
      <div v-else-if="wallet.token">
        <div class="grid gap-3 sm:grid-cols-2" role="status">
          <div class="rounded-md border border-base-300 bg-base-200/50 p-4">
            <p class="text-xs text-base-content/70">Tvoj PNP saldo</p>
            <p class="mt-1 break-all font-mono text-2xl font-semibold">{{ wallet.token.balance }} PNP</p>
          </div>
          <div class="rounded-md border border-base-300 bg-base-200/50 p-4">
            <p class="text-xs text-base-content/70">Ukupna ponuda</p>
            <p class="mt-1 break-all font-mono text-2xl font-semibold">{{ wallet.token.totalSupply }} PNP</p>
          </div>
        </div>
        <dl class="mt-4 space-y-3 text-xs">
          <div><dt class="text-base-content/70">Adresa tokena</dt><dd class="mt-1 break-all font-mono">{{ wallet.token.address }}</dd></div>
          <div><dt class="text-base-content/70">Vlasnik ugovora</dt><dd class="mt-1 break-all font-mono">{{ wallet.token.owner }}</dd></div>
          <div><dt class="text-base-content/70">Registar</dt><dd class="mt-1 break-all font-mono">{{ wallet.token.registry === ZeroAddress ? 'Još nije povezan' : wallet.token.registry }}</dd></div>
        </dl>
        <p class="mt-4 text-xs text-base-content/70">PNP nije prenosiv. Nakon same objave saldo i ukupna ponuda su 0. ETH se koristi za mrežne naknade.</p>
      </div>
      <p v-else role="status" class="text-sm text-base-content/70">{{ wallet.refreshing ? 'Učitavam podatke tokena…' : 'Osvježi podatke tokena.' }}</p>
    </div>
  </section>
  <section v-else class="app-panel mt-4" :aria-busy="wallet.sepoliaLoading" aria-labelledby="sepolia-pnp-title">
    <div class="panel-heading">
      <h2 id="sepolia-pnp-title" class="font-semibold">ProofNews · Sepolia</h2>
      <button type="button" class="btn btn-ghost btn-sm" :disabled="!wallet.connected || !wallet.isSepolia || wallet.sepoliaLoading" @click="wallet.refreshSepolia()">Osvježi PNP</button>
    </div>
    <div class="panel-body space-y-4">
      <p v-if="!wallet.connected || !wallet.isSepolia">Poveži wallet na Sepoliji za prikaz tokena.</p>
      <template v-else>
        <p v-if="wallet.sepoliaTokenError" role="alert" class="text-warning">{{ wallet.sepoliaTokenError }}</p>
        <div v-else-if="wallet.sepoliaToken" role="status">
          <dl class="flex flex-wrap gap-6">
            <div>
              <dt class="text-xs text-base-content/70">Tvoj PNP saldo</dt>
              <dd class="mt-1 font-mono text-lg font-semibold">{{ wallet.sepoliaToken.balance }} PNP</dd>
            </div>
            <div>
              <dt class="text-xs text-base-content/70">Uloga</dt>
              <dd class="mt-1 text-lg font-semibold">{{ wallet.sepoliaToken.isAdmin ? 'Administrator' : 'Član' }}</dd>
            </div>
          </dl>
        </div>
        <p v-else role="status">Učitavam PNP saldo i ulogu…</p>

        <div class="space-y-2">
          <h3 id="sepolia-awards-title" class="font-semibold">Dodjele PNP-a <span v-if="wallet.sepoliaAwards" class="badge badge-ghost badge-sm">{{ wallet.sepoliaAwards.items.length }}</span></h3>
          <p v-if="wallet.sepoliaAwardsError" role="alert" class="text-warning">{{ wallet.sepoliaAwardsError }}</p>
          <div v-if="wallet.sepoliaAwards?.items.length" class="overflow-x-auto" tabindex="0" role="region" aria-labelledby="sepolia-awards-title">
            <table class="table table-sm">
              <thead>
                <tr>
                  <th scope="col">Član</th>
                  <th scope="col">Iznos</th>
                  <th scope="col">Razlog</th>
                  <th scope="col">Blok</th>
                  <th scope="col">Transakcija</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="award in wallet.sepoliaAwards.items" :key="award.hash + ':' + award.index">
                  <td><CopyAddress :address="award.recipient" label="člana" /></td>
                  <td class="font-mono">{{ award.amount }} PNP</td>
                  <td>Registracija dokaza</td>
                  <td>{{ award.block }}</td>
                  <td>
                    <a :href="wallet.network.explorerUrl + '/tx/' + award.hash" :title="award.hash" class="link font-mono" target="_blank" rel="noopener noreferrer">
                      {{ award.hash.slice(0, 10) }}…
                    </a>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <p v-else-if="!wallet.sepoliaAwardsError" role="status" class="text-sm text-base-content/70">{{ wallet.sepoliaAwards ? 'Još nema dodjela.' : 'Učitavam dodjele s lanca…' }}</p>
        </div>
      </template>
    </div>
  </section>
</template>
