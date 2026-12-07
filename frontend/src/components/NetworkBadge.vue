<script setup lang="ts">
import { computed } from 'vue'
import { useWalletStore } from '@/stores/wallet'
const wallet = useWalletStore()
const name = computed(() => wallet.connected ? wallet.actualNetworkName : wallet.network.name)
</script>

<template>
  <span class="max-w-24 truncate font-mono text-[10px] sm:max-w-none sm:border-s sm:border-base-300 sm:ps-2 sm:text-[11px]" :title="`Mreža: ${name}`">
    {{ name }}
  </span>
</template>
