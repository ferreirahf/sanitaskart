# Sanitas Kart · 2.5.0

A standalone, offline-capable 3D kart racer for iPhone and iPad by Helder Ferreira. The playable source is at the top of this folder, starting at **index.html**. There is no compilation step, framework, backend, package installation or asset download.

## Continue in Claude

Open the extracted Sanitas-Kart folder in a coding environment, or supply the archive to a session that can extract files. Start with this message.

> Read CLAUDE.md and README.md. Continue from this exact Sanitas Kart 2.5.0 source. Check the baseline with node tools/test.cjs and use node tools/serve.cjs for local preview if available. Preserve offline play, existing saves, the mobile controls and European Portuguese captions. Make only the change I request next, then report what changed, what you verified and what still needs device testing. Do not deploy or change sharing permissions unless I ask.

## Play locally

Use Node.js 24 (the version used for verification). From inside this folder run

    node tools/serve.cjs

Open http://127.0.0.1:8080/ in a WebGL-enabled browser. Stop with Ctrl+C. An optional port argument such as 8081 gives a fresh browser origin for testing. If Node is unavailable, Python 3 can serve the same directory with the following command.

    python3 -m http.server 8080 --bind 127.0.0.1 --directory .

Opening index.html as a file will not exercise the service worker. For a real iPhone or iPad, serve this folder at an HTTPS origin, for example with GitHub Pages from **main** and **/ (root)**. The local preview server listens on the development computer only.

Choose a driver, customise the kart, choose a circuit and lap count, then tap **Correr**. Drag the wheel, hold the pedal to accelerate and release to coast. The item button beside the wheel lights up when usable. Keyboard equivalents are W, Up or Space for acceleration, A/D or Left/Right for steering, H for items and Escape for pause.

## Run the checks

    node tools/test.cjs

This checks syntax and runs the suites in tests/ as separate Node processes with this folder as their working directory. To isolate one test, run a command such as **node tests/gameplay.cjs** from here. Simulations use browser and audio substitutes. See DEVICE-QA.md for the real-device checklist.

## What is included

- The top level contains the original editable scripts, HTML, styles, manifest, offline worker, five PNGs, three MP3s and six WAVs. The 3D models and animations are constructed in JavaScript.
- CLAUDE.md explains the architecture, rules and release process.
- DEVICE-QA.md covers Safari, Home Screen use and regression checks.
- tests/ and tools/ contain the test suite, test runner and local web server.
- .openai/hosting.json is the original Sites project binding. It contains a project identifier, grants no access and is unnecessary for independent hosting.
- .nojekyll tells GitHub Pages to publish the files without processing them.
- SHA256SUMS records the delivered files. From this folder, use sha256sum -c SHA256SUMS on Linux or shasum -a 256 -c SHA256SUMS on macOS.

Version 2.1.0 of the runtime matched source commit 1cda2e4bf8af51296ccfe7ce02311ad805683c77. The published address is https://sanitas-kart.lustrouspark17.chatgpt.site/ and has restricted access. This transfer contains no Git history, credentials, account invitations, device saves or private conversation logs. Sharing this archive gives the recipient a copy of the playable game. It does not update the existing installation.

## Moving saved progress

On the original installation use **Exportar dados do jogo** in settings to save sanitas-kart-dados.json. Keep it private. On the new origin use **Restaurar dados do jogo** and confirm only after backing up any progress there. The import replaces the current selections and history. Each device or isolated installation may have its own data.
