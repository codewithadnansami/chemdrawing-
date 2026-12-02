import { spawnSync } from 'node:child_process'
import os from 'node:os'

const isWindows = os.platform() === 'win32'
const python = process.env.PYTHON || (isWindows ? 'py' : 'python3')
const pythonArgs = isWindows ? ['-3'] : []
const result = spawnSync(
  python,
  [...pythonArgs, 'chemistry_service/package_backend.py'],
  { stdio: 'inherit' },
)

if (result.error) {
  console.error(`Unable to start Python (${python}): ${result.error.message}`)
  process.exit(1)
}

process.exit(result.status ?? 1)
