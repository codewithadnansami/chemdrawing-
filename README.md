# ChemStudio

ChemStudio is a lightweight desktop-style chemistry workspace built with React, TypeScript, Vite, Electron, and a real RDKit-backed chemistry service. It provides a professional chemical drawing interface, a chemistry analysis panel, a template library, and local molecular calculations for example structures.

## Features

- Scientific desktop UI with top menu, toolbar, canvas, side panels, and status bar
- Local chemistry analysis for formulas and molecular weights
- Structure validation for reasonable valence checks
- Template library with aromatic, alcohol, and ketone examples
- Real RDKit validation via a FastAPI chemistry service
- Electron desktop app with branded Windows and macOS icons
- Packaged desktop builds start and stop their bundled RDKit service automatically

## Run locally

```bash
npm install
npm run dev
```

To build the production bundle:

```bash
npm run build
```

To run the Electron desktop shell:

```bash
npm run electron
```

To run the backend chemistry service:

```bash
python3 -m pip install -r chemistry_service/requirements.txt
npm run dev:backend
```

The frontend calls the local RDKit service at http://127.0.0.1:8000 when the backend is running.

## Build a macOS installer

On a Mac with Python and Node.js installed, run:

```bash
npm install
python3 -m pip install -r chemistry_service/requirements.txt
npm run build:mac
```

The DMG is written to `dist/ChemStudio-0.1.0-arm64.dmg` on Apple Silicon. The app bundles the RDKit service and does not require Python at runtime. This build is unsigned; when opening the copied app for the first time, Control-click it in Applications and choose **Open**. Public distribution without that prompt requires an Apple Developer ID certificate and notarization.

## Build a Windows installer

Create the Windows x64 installer on a Windows x64 machine. The backend contains native RDKit binaries, so it must be packaged on Windows too. Install Node.js and Python, then run:

```powershell
npm install
py -3 -m pip install -r chemistry_service/requirements.txt
npm run build:win
```

The installer is written to `dist/ChemStudio-0.1.0-Setup.exe`. The installed app bundles the chemistry service; it does not require Python to be installed at runtime. To build for another platform, install the same Python requirements on that platform, run `npm run build:backend`, then `npm run build` and `npx electron-builder`.
