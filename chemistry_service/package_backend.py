from __future__ import annotations

import shutil
import subprocess
import sys
from pathlib import Path


ROOT = Path(__file__).resolve().parent.parent
RELEASE_DIR = ROOT / 'release'
BUILD_DIR = RELEASE_DIR / 'build'
BACKEND_DIR = RELEASE_DIR / 'chemistry-service'


def main() -> int:
    try:
        import PyInstaller  # noqa: F401
    except ImportError:
        print(
            'PyInstaller is missing. Install the backend requirements with '
            f'"{sys.executable} -m pip install -r chemistry_service/requirements.txt".',
            file=sys.stderr,
        )
        return 1

    shutil.rmtree(BACKEND_DIR, ignore_errors=True)
    shutil.rmtree(BUILD_DIR, ignore_errors=True)
    command = [
        sys.executable,
        '-m',
        'PyInstaller',
        '--clean',
        '--noconfirm',
        '--onedir',
        '--name',
        'chemistry-service',
        '--distpath',
        str(RELEASE_DIR),
        '--workpath',
        str(BUILD_DIR),
        '--specpath',
        str(BUILD_DIR),
        '--collect-all',
        'rdkit',
        '--collect-all',
        'numpy',
        '--collect-all',
        'fastapi',
        '--collect-all',
        'pydantic',
        '--collect-all',
        'starlette',
        '--collect-all',
        'uvicorn',
        str(ROOT / 'chemistry_service' / 'launcher.py'),
    ]
    result = subprocess.run(command, cwd=ROOT, check=False)
    if result.returncode:
        return result.returncode

    executable = BACKEND_DIR / ('chemistry-service.exe' if sys.platform == 'win32' else 'chemistry-service')
    if not executable.is_file():
        print(f'PyInstaller completed without producing {executable}.', file=sys.stderr)
        return 1

    print(f'Bundled chemistry service: {executable}')
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
