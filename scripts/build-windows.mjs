import { spawnSync } from 'node:child_process'
import os from 'node:os'

if (os.platform() !== 'win32') {
  console.error('Windows releases must be built on Windows so the bundled RDKit service is a Windows executable.')
  process.exit(1)
}

for (const [command, args] of [
  ['npm', ['run', 'build:backend']],
  ['npm', ['run', 'build']],
  ['npx', ['electron-builder', '--win', 'nsis', '--x64', '--publish', 'never']],
]) {
  const result = spawnSync(command, args, { stdio: 'inherit', shell: os.platform() === 'win32' })
  if (result.error) {
    console.error(`Unable to run ${command}: ${result.error.message}`)
    process.exit(1)
  }
  if (result.status !== 0) process.exit(result.status ?? 1)
}
