# Telepathy

Telepathy is a multi-modal intent and BCI-ready human-computer interface from **Level Up World LLC**. Standard hardware cannot read thoughts. Telepathy fuses real available signals into one low-friction desktop HUD:

- Keyboard dynamics: WPM, burst/pause rhythm, chord shortcuts, typing momentum
- Fingers / hands: local webcam gesture zones plus mouse/trackpad micro-movement
- Eyes / gaze: local gaze direction, blink/dwell selection, focus stability
- Face / head: tilt, nod, turn, and engagement cues
- Voice: Web Speech API with a mic toggle and graceful fallback
- BCI / LSL: optional OpenBCI / LSL WebSocket stream

Every channel is toggleable and labeled **Live Hardware** or **Simulated**. Camera processing stays on-device: **LOCAL ONLY · ZERO CLOUD UPLOAD**.

The same UI runs as a browser preview and as a Tauri v2 desktop app for Windows 11 and macOS.

## Browser preview

```bash
npm install
npm run dev
```

Then open `http://127.0.0.1:5173`.

```bash
npm test
npm run build
npm run preview
```

The web app does not require Tauri runtime APIs. Desktop-only window and global-shortcut calls are detected and skipped in the browser.

## Desktop prerequisites

### macOS

1. Install Xcode Command Line Tools: `xcode-select --install`
2. Install Node.js 22+
3. Install Rust: `curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh`
4. For a Universal DMG, add both Apple targets:

```bash
rustup target add aarch64-apple-darwin x86_64-apple-darwin
```

### Windows 11

1. Install Node.js 22+
2. Install Rust from [https://rustup.rs](https://rustup.rs)
3. Install Microsoft Visual Studio C++ Build Tools with the Desktop development with C++ workload
4. Install the WebView2 runtime if it is not already present

## Run the desktop app

```bash
npm install
npm run tauri dev
```

`CmdOrCtrl+Shift+Space` toggles frameless always-on-top HUD mode. `Cmd/Ctrl+K` focuses the command bar.

## Build installers

### macOS Apple Silicon

```bash
npm run tauri build -- --target aarch64-apple-darwin --bundles app,dmg
```

### macOS Universal DMG

```bash
npm run tauri build -- --target universal-apple-darwin --bundles dmg
```

### Windows 11 NSIS and MSI

```bash
npm run tauri build -- --bundles nsis,msi
```

Cross-OS CI lives in `.github/workflows/desktop-release.yml` and builds on `macos-latest` and `windows-latest`.

## Investor demo

1. Click **Pitch Safe Mode** to force deterministic Simulated camera, keyboard, hands, gaze, face, voice, and BCI streams.
2. Click **Investor Pitch Mode** for the 5-step walkthrough. Use Next / Prev / Exit or the arrow keys.
3. The fail-closed policy matrix defaults Deploy, External Messaging, and Financial / Trading to Require Human Confirm. Each class can be set to Auto-Execute Above Threshold, Require Human Confirm, or Blocked.

## BCI / LSL packet schema

Default endpoint: `ws://localhost:8765`

```json
{
  "type": "eeg",
  "timestamp": 1710000000.123,
  "channels": [12.1, -4.0, 8.8, 1.2, -9.4, 3.3, 0.7, -2.2],
  "sampleRate": 250,
  "bands": { "delta": 0.18, "theta": 0.16, "alpha": 0.22, "beta": 0.31, "gamma": 0.13 },
  "focus": 0.72,
  "source": "openbci-lsl-bridge"
}
```

If the socket is unavailable, switch the BCI card back to Simulated. Focus / Relax / Trigger Spike controls remain available in Simulated mode.

## Full Control Panel

Open **Control Panel** from the top HUD bar, or from the Home Setup **Settings** and **Device Control** cards. The workspace has sidebar navigation, instant settings search, switchable profiles, and JSON Import / Export / Reset. Controls persist in `localStorage` under `telepathy.control.v1` and drive live fusion weights, cursor mapping, policy, privacy, and diagnostics.

## Quick Settings

Open **Quick Settings** from the top HUD bar, or from the Settings and Device Control panels. Movement, cursor speed, smoothing, deadzone, and Index / Middle / Ring press mappings persist in `localStorage` and drive the live cursor test pad.

## Home Setup Slider

The home view opens with a snap-scrolling setup carousel: Calibrate, Learn, Device Control, Data Collection, Charging, Update, and Settings. Use Left/Right arrows, the pill dots, click, or gaze/dwell hover. Each card opens a working panel. Session traces stay local.

## Pass 2

- **Calibration**: 30-second wizard or Demo 5s. Profile is stored in `localStorage` and adapts confidence thresholds plus debounce.
- **OS context**: Tauri command `get_os_context` reads the focused app, window title, and clipboard kind on macOS and Windows. Browser preview uses a labeled fallback and can auto-switch Engineering, Trading Desk, Writing / Docs, and Home Lab.
- **Ollama**: Local intent ranking defaults to `http://localhost:11434` and can target a Tailscale or LAN endpoint. If Ollama is offline, the deterministic fusion ranker stays in control.
- **Plugin bus**: Adapters speak `telepathy.signal.v1` for AirPods, Apple Watch, Tobii, OpenBCI/LSL, and Muse.
- **BCI onboarding**: Live non-invasive pairing plus a clearly labeled `SIMULATED CLINICAL PROFILE (DEMO ONLY)`. Telepathy does not pair with a real medical implant.
