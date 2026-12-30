# IRIDE Cyber-Physical Arterial Lab

An interactive web-based aerospace digital twin and engineering reference for Italy's **IRIDE Nimbus SAR** Earth observation constellation. It unites a real-time 3D industrial hangar simulation, an interactive Google Maps coastal tracker over Rome / Fiumicino / Ostia, mission specifications and a V2.0 roadmap, and a downloadable vault of CAD scripts, ESP32 firmware, vision tracking code, and printable documentation.

> **Simulation & Verification Notice**
> - Sensor overlays labeled **Illustrative SAR Visualization** are simulated GLSL/canvas speckle models, **not** real synthetic aperture radar imagery or calibrated backscatter telemetry.
> - Telemetry link metrics inside the web app are **Simulated** software events; physical ESP32 hardware measurements have not yet been recorded.
> - Firmware sketches are **Experimental** — always bench-test with wheels or propellers lifted off the ground and replace placeholder MAC addresses before unicast operation.
> - Unverified orbital, X-band RF, and mechanical CAD tolerances are explicitly flagged **Needs Verification** inside the Specs & Matrix tab.

## Live Demo & GitHub Pages

This repository deploys both the **Interactive 3D Lab** and a standalone **Documentation & Overview Page** to GitHub Pages through a single workflow at [`.github/workflows/static.yml`](.github/workflows/static.yml).

| Page | Published Path | Source |
| --- | --- | --- |
| **Interactive 3D Lab** | [`https://bhuyanamitnishanka-debug.github.io/IRIDE-Cyber-Physical-Arterial-Lab/`](https://bhuyanamitnishanka-debug.github.io/IRIDE-Cyber-Physical-Arterial-Lab/) | `dist/index.html` (Vite build) |
| **Project Overview Page** | [`https://bhuyanamitnishanka-debug.github.io/IRIDE-Cyber-Physical-Arterial-Lab/overview.html`](https://bhuyanamitnishanka-debug.github.io/IRIDE-Cyber-Physical-Arterial-Lab/overview.html) | [`public/overview.html`](public/overview.html) |

### Deploy Steps
1. **Enable GitHub Pages from Actions**:
   - Open your repository **Settings → Pages**.
   - Under **Build and deployment → Source**, select **GitHub Actions**.
2. **Use the unified workflow** — [`.github/workflows/static.yml`](.github/workflows/static.yml) installs dependencies (`--legacy-peer-deps` for the `vite@8` / `esbuild` optional peer constraint), runs `npm run lint`, builds Vite (`npm run build`) with `VITE_BASE_PATH=/IRIDE-Cyber-Physical-Arterial-Lab/`, and deploys `dist/` to GitHub Pages on every push to `main`.
3. *(Optional)* **Google Maps Orbital Tab**:
   - Add `VITE_GOOGLE_MAPS_API_KEY` under **Settings → Secrets and variables → Actions** to enable the live Rome / Fiumicino / Ostia coast map in the deployed Pages build.
4. **Push to `main`** (or trigger manually via **Actions → Deploy static content to Pages → Run workflow**).

---

## Features

### 1. 3D Industrial Hangar Lab (`HangarLabView`)
- **Three.js Arena**: Industrial hangar floor with a 6-satellite overhead gantry (selectable Nimbus SAR buses), Roman Empire relief deck texture (with custom image upload support and procedural fallback), sunken animated water basin, yellow Portus Ostia pier, four bronze corner radar dishes, and land/marine agents.
- **Multi-Agent A\* Navigation**: 32×20 grid (`0.5` world units/cell) with 8-direction corner-safe routing. Ground vehicles stay on land cells; marine vessels stay on water cells.
- **Mission & Fault States**: Acknowledgement-based handoff FSM (`IDLE → GO_TO_PIER → WAIT_ACK → TRANSFER → DELIVER → DONE`) plus dynamic **Sea Storm** obstacle injection and automatic rerouting.
- **Optical vs. Illustrative SAR Mode**: Toggle cloud occlusion (0–100%) in Optical mode or multiplicative multi-look speckle shader (`L = 1..8` looks) in Illustrative SAR mode.
- **Live Satellite Nadir PiP**: Real-time top-down picture-in-picture canvas tracking A\* paths, storm cells, V2V handoff arcs, active satellite crosshair, and speckle/cloud overlays.
- **Animation, Quality & Recording**:
  - Render quality presets: **Std** (`1× DPR · 30 FPS`), **High** (`up to 1.5× DPR · 60 FPS`), **Ultra** (`up to 2.5× DPR · 60 FPS`).
  - Playback controls: **Pause / Resume** and **0.5× / 1× / 2×** speed.
  - **Cinematic Tour** automated camera director and **Record WebM** live canvas capture.
  - **Ref Video** in-app player modal for the reference showcase clip (`/assets/aistudio/gemini_generated_video_8874c7fe_a60f2895.mp4`).
- **Telemetry & Path Analytics Drawer**: Live distance readouts, event filtering (**All / State / Link / E-Stop / Sensor**), and filtered CSV export.

### 2. Orbital Map (`OrbitalMapView`)
- Interactive Google Maps view (`@vis.gl/react-google-maps`) centered on the **Rome / Fiumicino / Ostia Coast** (`41.8025° N, 12.2510° E`) with a live satellite overlay layer.

### 3. Specs & Constellation Matrix (`SpecsMatrixView`)
- **Vega-C VV31 Summary Strip**: Launch date (`2026-12-28`), time (`09:44 UTC / 10:44 CET`), vehicle, deployed Nimbus SAR batch, press-reported fleet totals (`45 / 68`), and programme budget.
- **Interactive Dual-Dispenser Schematic**: 3-step conceptual SVG explorer for the **SSMS + Vespa+R** fairing stack (Exploded Parts → Assembly Sequence → Flight Stack).
- **Sub-Constellation & Verification Tables**: 68-satellite fleet breakdown, parameter confidence flags (`Verified`, `Press Report`, `Needs Verification`), open verification checklist, civil/mechanical arena specs, and engineering workflow matrix.
- **Master BOM & QC Checklist**: Full civil, structural, lost-wax foundry, mechanical, 3D-print, and electronics table with **Export CSV**.
- **V2.0 Development Roadmap & Printable Poster**: Six-sprint software-first plan (**220 h total**, critical path `IRIDE-001 → IRIDE-003 → IRIDE-006 → IRIDE-007` = `19 h` sequential), software-only release gate note, and one-click **Download Poster (A3 HTML)**.

### 6. V2.3 Vehicle Dynamics & Hardware Validation Workspace (experimental)
- **Planar vehicle dynamics:** bounded acceleration/braking, yaw-rate-limited heading response, vehicle-specific car/ship parameter sets, cubic speed drag, and an illustrative energy-consumption estimate.
- **Mission integration:** A* waypoint following now advances through the dynamics model instead of teleport-like constant-speed kinematics.
- **ESP-NOW frame codec:** 10-byte V1 frame encoder/decoder, signed PWM decoding, CRC-16/CCITT-FALSE validation, and modulo-256 sequence replay/stale-frame guard.
- **Link monitor:** safe-boot E-stop latch, valid-frame receive age, and 500 ms stale-link indication.
- **ESP32 telemetry firmware:** `firmware/esp32_hil_telemetry.ino` is a diagnostics-only ESP32-NOW receiver that emits newline-delimited JSON with device ID, firmware version, RSSI (when available), receive age, CRC/malformed/replay counters, physical/software E-stop and link state. It deliberately does not drive motors.
- **HIL evidence boundary:** packet inspection and a diagnostics firmware reference are provided, but the browser does not transmit ESP-NOW or connect to a physical device. A trusted serial/radio gateway, device identity, measured timestamps/RSSI, and bench evidence are required for real HIL.
- **Regression coverage:** car/ship acceleration and yaw bounds, energy integration, stopping-distance calculation, packet CRC, sequence wrap/replay, safe boot, and watchdog timeout.

Run:
```bash
npm test
npm run lint
npm run build
```

The vehicle parameters are illustrative and must be identified from measured mass, thrust/motor curves, braking tests, drag, battery and steering response. This software is not a certified safety system; use an independent hardwired E-stop and keep actuators disconnected during initial protocol tests.

### 5. Mission Validation Workspace (`MissionValidationView`)
- Session-level telemetry audit with event counts, timestamp/required-field checks, current E-stop latch state, and a recent-event evidence table.
- Eight explicit validation gates covering A* navigation, storm rerouting, acknowledgement handoff, E-stop, ESP-NOW watchdog/CRC, actuation, vision calibration, and SAR-label integrity.
- Exportable JSON audit snapshot containing the session events and validation-gate evidence requirements.
- Clear separation between software-model checks and hardware/evidence gates; browser E-stop is not a certified physical safety circuit.

### 4. CAD & Code Vault (`CadFirmwareView`)
Browse, filter, copy, and download engineering artifacts directly from the app, alongside the **10-byte ESP-NOW control frame layout** (`magic`, `ver`, `cmd`, `seq`, `left`, `right`, `crc16`, V2.0 6-byte ACK RTT note, `rx_boot` MAC discovery) and the **3-step vehicle avionics wiring schematic** (`3.7V LiPo → TP4056 → MT3608 5V Boost → ESP32-C3 → DRV8833 → Motors`).

| File | Category | Description |
| --- | --- | --- |
| `esp32_swarm_rx.ino` | Firmware | Safety-hardened ESP32-NOW receiver (watchdog, GPIO27 E-stop, `ESTOP_BOOT`) |
| `esp32_swarm_tx.ino` | Firmware | ESP32-NOW sender with 50 ms heartbeat and CRC-16 frame packing |
| `ESP32_CAM_Nadir_Streamer.ino` | Firmware | AI-Thinker ESP32-CAM wireless MJPEG streamer (`:81/stream`, VGA, Q12) |
| `generate_ground_lab_cad.py` | CAD | Conceptual DXF generator for the hangar arena layout |
| `vega_c_dispenser_cad.py` | CAD | Conceptual DXF generator for the VV31 SSMS + Vespa+R stack |
| `lost_wax_radar_pulley_cad.py` | CAD | Conceptual CAD script for cast-bronze radar pulley mounts |
| `overhead_opencv_swarm_tracker.py` | Vision | Overhead Python OpenCV tracker compatible with the ESP32-CAM stream |
| `master_bom_qc.csv` | BOM | Master Bill of Materials and QC acceptance criteria |
| `iride_specs.json` | Specs | Structured IRIDE launch, constellation, and ESP-NOW specification baseline |
| `telemetry_schema.json` | Schema | V1.0 JSON telemetry event schema |
| `telemetry_v2_types.ts` | Schema | V2.0 discriminated-union TypeScript telemetry and event contracts |
| `vite-pages.yml` | CI/CD | GitHub Actions workflow for building and deploying to GitHub Pages |
| `IRIDE_Lab_Poster.html` | Poster | Self-contained 1-page printable A3 landscape engineering poster |

---

## Keyboard Shortcuts

| Key | Action |
| --- | --- |
| `M` | Start A\* handoff mission |
| `E` | Trigger global Emergency Stop (E-Stop) |
| `C` | Clear latched Emergency Stop |
| `H` | Collapse or expand the 3D Lab bottom control dock |

---

## Project Structure

```text
├── .github/workflows/
│   └── static.yml              # GitHub Actions typecheck, Vite build & Pages deploy
├── public/
│   ├── .nojekyll               # Disables Jekyll processing on GitHub Pages
│   ├── overview.html           # Standalone GitHub Pages documentation/overview page
│   └── assets/aistudio/        # Terrain relief map & reference animation clip
├── firmware/
│   └── esp32_hil_telemetry.ino   # Diagnostics-only ESP32 HIL telemetry node
├── src/
│   ├── hardware/
│   │   └── espNowTelemetry.ts  # ESP-NOW frame codec, CRC and link watchdog
│   ├── components/
│   │   ├── HangarLabView.tsx   # 3D lab HUD, Nadir PiP, telemetry drawer, controls
│   │   ├── OrbitalMapView.tsx  # Google Maps Rome / Ostia coast tracker
│   │   ├── SpecsMatrixView.tsx # VV31 specs, SVG stack, BOM, V2.0 roadmap, poster
│   │   └── CadFirmwareView.tsx # Packet diagram, wiring schematic, artifact vault
│   ├── data/
│   │   └── irideData.ts        # Mission data, BOM, sprint plan, code artifacts
│   ├── sim/
│   │   ├── hangarScene.ts      # Three.js engine, lighting, tour, WebM recorder
│   │   ├── speckleShader.ts    # Illustrative multiplicative SAR speckle helpers
│   │   ├── swarmAi.ts          # 32×20 A* pathfinder and mission state machine
│   │   └── vehicleDynamics.ts  # Bounded car/ship dynamics and energy model
│   ├── App.tsx                 # Top navigation, tab routing, global E-stop & logs
│   ├── index.css               # Tailwind CSS v4 entry and custom lab styling
│   └── main.tsx                # React root mount
├── .env.example                # Environment variable template
├── index.html                  # Document metadata and fonts
├── metadata.json               # App name and description
├── package.json                # Dependencies and scripts
├── tsconfig.json               # TypeScript configuration
└── vite.config.ts              # Vite build configuration
```

---

## Getting Started

### Prerequisites
- Node.js 20+ and npm

### Local Development
```bash
npm install
npm run dev
```
The dev server starts on port `3000` (`http://localhost:3000`).

### Environment Variables
Copy `.env.example` to `.env` if running outside a managed environment and provide:
- `VITE_GOOGLE_MAPS_API_KEY` — Google Maps JavaScript API key for the **Orbital Map** tab.
- `GEMINI_API_KEY` — optional server-side key placeholder from `.env.example`.

Do **not** commit real API keys or `.env` files to source control.

### Type Check & Production Build
```bash
npm run lint    # tsc --noEmit
npm run build   # Outputs static bundle to dist/
npm run preview # Serves dist/ locally
```

---

## Tech Stack
- **Frontend**: React 19, TypeScript, Vite 8, Tailwind CSS v4, Lucide Icons
- **3D Rendering**: Three.js (WebGL, procedural textures, custom GLSL/canvas speckle)
- **Mapping**: `@vis.gl/react-google-maps`
- **Hardware Reference**: ESP32 / ESP32-C3 / AI-Thinker ESP32-CAM, ESP-NOW, DRV8833, OpenCV
- **CI/CD & Hosting**: GitHub Actions + GitHub Pages (`.github/workflows/static.yml`, `public/overview.html`)

---

## Maintainer
- **Amit Nishanka Bhuyan** ([@bhuyanamitnishanka-debug](https://github.com/bhuyanamitnishanka-debug)) — Lead AI System Architect

### Navigation verification (V2.2)

The A* pathfinder uses an admissible Euclidean heuristic scaled by the minimum terrain cost (0.72), matching the discounted road/pier edge costs. Invalid, blocked, and cross-medium start/goal cells are rejected before search. A focused Node test suite covers coordinate conversion, car/ship terrain isolation, blocked maritime cells, endpoint validation, same-cell routes, and the mission E-stop latch.

Run locally with:

```bash
npm install
npm test
npm run lint
npm run build
```

These are software-level regression checks; they do not validate physical vehicle dynamics, radio performance, actuator safety, or aerospace qualification.
