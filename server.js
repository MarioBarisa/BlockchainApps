import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const args = process.argv.slice(2)
if (args.length > 1 || (args.length === 1 && args[0] !== 'dev')) {
  console.error('Upotreba: nodemon server.js [dev]')
  process.exit(1)
}

const dev = args[0] === 'dev'
const network = dev ? 'localhost' : 'sepolia'
console.log(`Pokrećem ProofNews API (${network}).`)

const hardhat = spawn(process.execPath, [
  'node_modules/hardhat/dist/src/cli.js', 'run', 'api/server.js', '--network', network,
], {
  cwd: fileURLToPath(new URL('./hardhat/', import.meta.url)),
  env: { ...process.env, PROOFNEWS_START_LOCAL_NODE: dev ? '1' : '0' },
  stdio: 'inherit',
})

for (const signal of ['SIGINT', 'SIGTERM', 'SIGUSR2']) {
  process.on(signal, () => hardhat.kill(signal))
}
hardhat.on('error', (error) => console.error(error.message))
hardhat.on('close', (code) => { process.exitCode = code ?? 1 })
