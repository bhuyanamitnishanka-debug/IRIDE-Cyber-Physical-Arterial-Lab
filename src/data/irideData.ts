export interface VerificationItem {
  parameter: string;
  value: string;
  status: 'Verified' | 'Press Report' | 'Needs Verification';
  notes: string;
}

export interface ConstellationFleet {
  name: string;
  builder: string;
  sensorType: string;
  inOrbit: number;
  plannedTotal: number;
  orbitRole: string;
  status: 'Operational' | 'In Deployment' | 'Planned';
}

export interface EngineeringArtifact {
  id: string;
  filename: string;
  title: string;
  category: 'CAD' | 'Firmware' | 'Vision' | 'BOM' | 'CI/CD' | 'Poster' | 'Schema' | 'Specs';
  language: string;
  maturity: 'Implemented' | 'Experimental' | 'Reference';
  summary: string;
  code: string;
}

export interface BomItem {
  id: string;
  category: string;
  name: string;
  spec: string;
  qty: string;
  sourcing: string;
  qc: string;
}

export interface SprintItem {
  sprint: string;
  focus: string;
  tasks: string;
  hours: number;
  gate: string;
}

export const V2_SPRINT_PLAN: SprintItem[] = [
  { sprint: 'Sprint 1', focus: 'Architecture & Telemetry', tasks: 'IRIDE-001..008', hours: 38, gate: 'Working 3D foundation + validated schemas' },
  { sprint: 'Sprint 2', focus: 'Industrial 3D Laboratory', tasks: 'IRIDE-009..016', hours: 40, gate: 'Selectable 6 satellites, gantry & basin' },
  { sprint: 'Sprint 3', focus: 'Multi-Agent Simulation', tasks: 'IRIDE-017..025', hours: 38, gate: 'A* navigation, storm reroute & handoff FSM' },
  { sprint: 'Sprint 4', focus: 'Mission Control & UI', tasks: 'IRIDE-026..033', hours: 38, gate: 'Controls, inspector, CSV export & responsive' },
  { sprint: 'Sprint 5', focus: 'Telemetry Interface & QA', tasks: 'IRIDE-034..038', hours: 36, gate: 'Unit tests, determinism & frame-rate checks' },
  { sprint: 'Sprint 6', focus: 'Validation & Release', tasks: 'IRIDE-039..041', hours: 30, gate: 'GitHub Pages deploy + documented limitations' },
];

export interface TelemetryEntry {
  ts: string;
  schema: '1.0';
  src: 'sim' | 'orbital' | 'system';
  type: 'pose' | 'state' | 'link' | 'estop' | 'sensor';
  message: string;
  payload?: Record<string, string | number | boolean>;
}

export const IRIDE_SPECS = {
  _meta: {
    project: 'IRIDE 3D Cyber-Physical Arterial Lab',
    version: '1.0',
    status: 'Educational digital twin and engineering testbed (not official telemetry)',
    verified_on: '2026-12-30',
  },
  launch: {
    vehicle: 'Vega-C',
    flight: 'VV31',
    operator: 'Avio',
    date: '2026-12-28',
    time_local_italy: '10:44 CET',
    time_utc: '09:44 UTC',
    site: "Europe's Spaceport, Kourou, French Guiana",
    satellites_deployed: 6,
    constellation: 'Nimbus SAR',
    dispenser: 'Dual-dispenser stack (SSMS upper deck for 5 satellites + Vespa+R fairing for 6th)',
    manufacturer: 'Thales Alenia Space Italy',
    owner: 'Italian Space Agency (ASI)',
    coordinator: 'European Space Agency (ESA)',
  },
  iride_total_satellites: {
    in_orbit: 45,
    planned_total: 68,
    source_type: 'press report',
    programme_budget_eur_b: 1.1,
  },
  esp_now: {
    max_packet_v1_bytes: 250,
    max_packet_v2_bytes: 1470,
    lab_packet_bytes: 10,
    heartbeat_ms: 50,
    watchdog_timeout_ms: 500,
  },
  sim_labels: {
    sar_view: 'Illustrative SAR Visualization (not real SAR)',
  },
  todo_verify: [
    'Exact orbital altitude and inclination (preliminary ~550 km referenced in press coverage)',
    'Operational X-band center frequency, swath width, and calibrated 0.5 m resolution mode specs',
    'Official Vega-C VV31 mechanical CAD envelope tolerances for SSMS and Vespa+R adapters',
  ],
};

export const VERIFICATION_ROWS: VerificationItem[] = [
  {
    parameter: 'Launch Vehicle & Flight',
    value: 'Vega-C · Flight VV31',
    status: 'Verified',
    notes: 'Operated by Avio from Kourou, French Guiana.',
  },
  {
    parameter: 'Launch Date & Time',
    value: '2026-12-28 · 09:44 UTC (10:44 CET)',
    status: 'Verified',
    notes: 'Confirmed across Thales Alenia Space, Avio, and ESA reporting.',
  },
  {
    parameter: 'Payload Batch',
    value: '6 × Nimbus SAR',
    status: 'Verified',
    notes: 'Built by Thales Alenia Space Italy; owned by ASI.',
  },
  {
    parameter: 'Dispenser Architecture',
    value: 'SSMS (5 sats) + Vespa+R (1 sat)',
    status: 'Verified',
    notes: 'First Vega-C flight deploying a stacked dual-dispenser constellation batch.',
  },
  {
    parameter: 'IRIDE Total In Orbit',
    value: '45 of 68 satellites',
    status: 'Press Report',
    notes: 'Combined count across Nimbus SAR, Eaglet-II, and HEO.',
  },
  {
    parameter: 'ESP-NOW Packet Bounds',
    value: 'v1.0: 250 B · v2.0: 1470 B',
    status: 'Verified',
    notes: 'Lab control frame is 10 bytes (fits both protocol versions).',
  },
  {
    parameter: 'Orbit Altitude / Inclination',
    value: '~550 km (pending official ephemeris)',
    status: 'Needs Verification',
    notes: 'Check official TLE / ASI catalog before claiming operational ground tracks.',
  },
  {
    parameter: 'SAR Band & Resolution',
    value: 'X-band (up to ~0.5 m reported)',
    status: 'Needs Verification',
    notes: 'Sim renders illustrative speckle visualization, not calibrated SAR imagery.',
  },
  {
    parameter: 'Vega-C Adapter CAD Dimensions',
    value: 'Conceptual envelope only',
    status: 'Needs Verification',
    notes: 'Verify against official Vega-C User Manual before CNC or flight-scale modeling.',
  },
];

export const CONSTELLATION_FLEETS: ConstellationFleet[] = [
  {
    name: 'Nimbus SAR',
    builder: 'Thales Alenia Space',
    sensorType: 'X-band Radar (SAR)',
    inOrbit: 6,
    plannedTotal: 12,
    orbitRole: 'All-weather, day/night surface imaging & ground motion monitoring',
    status: 'In Deployment',
  },
  {
    name: 'Eaglet-II',
    builder: 'OHB Italia',
    sensorType: 'Multispectral + AIS',
    inOrbit: 24,
    plannedTotal: 24,
    orbitRole: 'Maritime ship tracking and coastal infrastructure surveillance',
    status: 'Operational',
  },
  {
    name: 'Hawk for Earth Observation (HEO)',
    builder: 'Argotec',
    sensorType: '8-band Multispectral',
    inOrbit: 15,
    plannedTotal: 15,
    orbitRole: 'Land use, water resources, and environmental emergency mapping',
    status: 'Operational',
  },
  {
    name: 'NOX SAR',
    builder: 'D-Orbit',
    sensorType: 'X-band High-Res SAR',
    inOrbit: 0,
    plannedTotal: 15,
    orbitRole: 'Sun-synchronous high-accuracy radar interferometry (remaining fleet share)',
    status: 'Planned',
  },
  {
    name: 'Nimbus VHR',
    builder: 'Thales Alenia Space',
    sensorType: 'Very High-Res Optical',
    inOrbit: 0,
    plannedTotal: 1,
    orbitRole: 'Single NIMBUS-bus optical spacecraft for sub-meter visual imagery',
    status: 'Planned',
  },
  {
    name: 'PLATiNO-Hyperspectral',
    builder: 'SITAEL (Leonardo sensor)',
    sensorType: 'Hyperspectral (>200 bands)',
    inOrbit: 0,
    plannedTotal: 1,
    orbitRole: 'Soil, crop health, water quality, and pollution spectral analysis',
    status: 'Planned',
  },
];

export const MULTI_AI_WORKFLOW = [
  {
    role: 'Arjuna · Gemini',
    scope: '3D Hangar Digital Twin & Rendering',
    deliverable: 'Industrial hangar PBR scene, gantry rails, water basin, speckle shader & nadir PiP',
  },
  {
    role: 'Karna · GitHub Copilot',
    scope: 'ESP32-NOW Firmware & Safety',
    deliverable: '10-byte CRC16 packet, 500 ms watchdog timeout, hardware E-stop TX/RX sketches',
  },
  {
    role: 'Bhima · Claude Code',
    scope: 'Swarm AI & Pathfinding',
    deliverable: '32×20 A* grid planner, storm obstacle rerouting & ack-based handoff state machine',
  },
  {
    role: 'Yudhishthira · ChatGPT',
    scope: 'Architecture & Technical Docs',
    deliverable: 'Civil/mechanical floor specs, BOM trade-offs & portfolio review criteria',
  },
  {
    role: 'Nakula-Sahadeva · Perplexity',
    scope: 'Fact Verification & Telemetry Specs',
    deliverable: 'Vega-C VV31 date/time verification, SAR vs optical notes & ESP-NOW byte limits',
  },
];

export const ARENA_CIVIL_SPECS = [
  { label: 'Arena Footprint', value: '8,000 × 6,000 mm', detail: 'Reinforced industrial concrete slab' },
  { label: 'Sunken Sea Basin', value: '8,000 × 2,800 × 200 mm', detail: '150 mm operating water depth, 1.5% drain slope' },
  { label: 'Gantry Columns', value: '4 × ISMB 250 (4,500 mm)', detail: '16 × M20 Gr 8.8 chemical anchor bolts' },
  { label: 'Overhead Cables', value: '3 × 4 mm SS316 (7×19)', detail: '1.8 kN turnbuckle tension, <4 mm mid-span sag' },
];

export const MASTER_BOM_ROWS: BomItem[] = [
  {
    id: 'CIV-01',
    category: 'Civil & Arena',
    name: 'Sunken Sea Basin & Roman Terrain Deck',
    spec: '8000×6000 mm arena; -200 mm basin (150 mm water), 1.5% slope, 50 mm brass drain',
    qty: '1 Set',
    sourcing: 'RCC/Epoxy screed + 3-coat marine PU',
    qc: 'Zero seepage over 24-hr hydro-test; ±2 mm deck flatness',
  },
  {
    id: 'CIV-02',
    category: 'Structural',
    name: 'Overhead Steel Gantry & Anchor Pads',
    spec: '4× ISMB 250 columns (4500 mm), 500×500×20 mm plates, 16× M20 Gr 8.8 anchors',
    qty: '1 Set',
    sourcing: 'Structural steel fabrication',
    qc: 'Pull-out ≥15 kN per pad; plumb ±1.5 mm',
  },
  {
    id: 'FND-01',
    category: 'Foundry',
    name: 'Corner Radar Towers & Parabolic Dishes',
    spec: 'CuSn8 Silicon/Tin Bronze, 350 mm base, 180 mm dish (+2.2% shrinkage scale)',
    qty: '4 Sets',
    sourcing: 'Lost-Wax Casting (Madhuchhishta Vidhana)',
    qc: 'Zero porosity on dish face; servo pocket ±0.2 mm',
  },
  {
    id: 'FND-02',
    category: 'Foundry',
    name: 'Overhead Cable Sheave Pulleys',
    spec: 'C360 Yellow Brass, 60 mm OD, V-groove for 4 mm cable (+2.0% shrinkage scale)',
    qty: '6 Pcs',
    sourcing: 'Lost-Wax Casting + Lathe bore (12.00 mm H7)',
    qc: 'Radial runout <0.08 mm; press-fit 6001-2RS bearing',
  },
  {
    id: 'MEC-01',
    category: 'Mechanical',
    name: 'Gantry Cable Rig & Tensioners',
    spec: '4 mm 7×19 SS316 braided wire rope (30 m), 6× M10 SS turnbuckles',
    qty: '1 Set',
    sourcing: 'Marine rigging hardware',
    qc: 'Pre-tensioned to 1.8 kN; mid-span sag <4 mm',
  },
  {
    id: 'MEC-02',
    category: '3D-Print',
    name: 'Waterproof Ship Hulls & Car Chassis',
    spec: '110 mm PETG boat hull (epoxy-sealed) + 65 mm ABS car chassis',
    qty: '4 Each',
    sourcing: 'FDM 3D Print (0.2 mm layer, 100% hull infill)',
    qc: '2-hr submersion buoyancy test with 150 g ballast',
  },
  {
    id: 'ELC-01',
    category: 'Electronics',
    name: 'Overhead Satellite Vision & Master Pods',
    spec: 'ESP32-CAM (OV2640 wide-angle) + ESP32-S3 Master Coordinator',
    qty: '6 Pods',
    sourcing: 'PCB assembly + ABS satellite shell',
    qc: 'Steady 30 FPS stream; <2 ms ESP-NOW latency',
  },
  {
    id: 'ELC-02',
    category: 'Electronics',
    name: 'Vehicle MCUs & Motor Drivers',
    spec: 'ESP32-C3 SuperMini + DRV8833 Dual H-Bridge (1.5A cont.)',
    qty: '8 Sets',
    sourcing: 'Custom carrier PCB',
    qc: 'Reverse-polarity verified; linear PWM 0–255',
  },
  {
    id: 'ELC-03',
    category: 'Electronics',
    name: 'Actuators & LiPo Power Packs',
    spec: 'N20 gear motors, waterproof thrusters, 3.7V 450mAh LiPo + TP4056 + MT3608 5V',
    qty: '8 Sets',
    sourcing: 'Modular JST-PH 2.0 harness',
    qc: 'Cutoff at 3.3V; thermal rise <12°C at stall load',
  },
];

export const ENGINEERING_ARTIFACTS: EngineeringArtifact[] = [
  {
    id: 'esp32_rx',
    filename: 'esp32_swarm_rx.ino',
    title: 'ESP32-NOW Receiver (Safety Hardened)',
    category: 'Firmware',
    language: 'cpp',
    maturity: 'Experimental',
    summary: 'Arduino-ESP32 core 3.x slave node with 10-byte CRC16 validation, replay sequence guard, 500 ms watchdog timeout, and active-LOW physical E-stop on GPIO27.',
    code: `// IRIDE Cyber-Physical Arterial Lab — ESP32-NOW Receiver (TX->RX safety hardened)
// Target: ESP32 / ESP32-C3 (Arduino-ESP32 Core 3.x)
// Packet: 10 bytes [magic, ver, cmd, seq, left(i16), right(i16), crc16(u16)]

#include <esp_now.h>
#include <WiFi.h>

#define MAGIC_BYTE      0xA5
#define PROTO_VERSION   0x01
#define CMD_DRIVE       0x01
#define CMD_ESTOP       0x02
#define CMD_CLEAR       0x03

#define ESTOP_PIN       27      // Active-LOW physical E-stop button to GND
#define WATCHDOG_MS     500     // Stop motors if no valid packet arrives within 500 ms

// Adjust pins for DRV8833 / MX1508 driver
#define M_LEFT_FWD      4
#define M_LEFT_REV      5
#define M_RIGHT_FWD     6
#define M_RIGHT_REV     7

typedef struct __attribute__((packed)) {
  uint8_t  magic;
  uint8_t  version;
  uint8_t  cmd;
  uint8_t  seq;
  int16_t  left;
  int16_t  right;
  uint16_t crc;
} SwarmPacket;

volatile uint32_t lastRxMs = 0;
volatile uint8_t  lastSeq  = 255;
volatile bool     swEstop  = true; // Boot safe in ESTOP

uint16_t crc16(const uint8_t *data, size_t len) {
  uint16_t crc = 0xFFFF;
  for (size_t i = 0; i < len; i++) {
    crc ^= (uint16_t)data[i] << 8;
    for (int b = 0; b < 8; b++) {
      crc = (crc & 0x8000) ? (crc << 1) ^ 0x1021 : (crc << 1);
    }
  }
  return crc;
}

void writeMotor(int fwd, int rev, int speed) {
  int clamped = constrain(speed, -255, 255);
  if (clamped > 0) {
    analogWrite(fwd, clamped);
    analogWrite(rev, 0);
  } else if (clamped < 0) {
    analogWrite(fwd, 0);
    analogWrite(rev, -clamped);
  } else {
    analogWrite(fwd, 0);
    analogWrite(rev, 0);
  }
}

void stopAll() {
  writeMotor(M_LEFT_FWD, M_LEFT_REV, 0);
  writeMotor(M_RIGHT_FWD, M_RIGHT_REV, 0);
}

void onDataRecv(const esp_now_recv_info_t *info, const uint8_t *data, int len) {
  if (len != sizeof(SwarmPacket)) return; // Fits ESP-NOW v1 (250 B) & v2 (1470 B)

  SwarmPacket pkt;
  memcpy(&pkt, data, sizeof(pkt));

  if (pkt.magic != MAGIC_BYTE || pkt.version != PROTO_VERSION) return;
  if (crc16((const uint8_t*)&pkt, sizeof(pkt) - 2) != pkt.crc) return;
  if (pkt.seq == lastSeq) return; // Replay guard
  lastSeq = pkt.seq;
  lastRxMs = millis();

  bool hwEstopActive = (digitalRead(ESTOP_PIN) == LOW);

  if (pkt.cmd == CMD_ESTOP) {
    swEstop = true;
    stopAll();
    return;
  }
  if (pkt.cmd == CMD_CLEAR) {
    if (!hwEstopActive) swEstop = false; // Physical E-stop overrides CLEAR
    return;
  }
  if (pkt.cmd == CMD_DRIVE && !swEstop && !hwEstopActive) {
    writeMotor(M_LEFT_FWD, M_LEFT_REV, pkt.left);
    writeMotor(M_RIGHT_FWD, M_RIGHT_REV, pkt.right);
  } else {
    stopAll();
  }
}

void setup() {
  Serial.begin(115200);
  pinMode(ESTOP_PIN, INPUT_PULLUP);
  pinMode(M_LEFT_FWD, OUTPUT);  pinMode(M_LEFT_REV, OUTPUT);
  pinMode(M_RIGHT_FWD, OUTPUT); pinMode(M_RIGHT_REV, OUTPUT);
  stopAll();

  WiFi.mode(WIFI_STA);
  if (esp_now_init() == ESP_OK) {
    esp_now_register_recv_cb(onDataRecv);
    Serial.println("{\\"src\\":\\"esp32\\",\\"type\\":\\"state\\",\\"state\\":\\"ESTOP_BOOT\\"}");
  }
}

void loop() {
  // Always test first with wheels/propellers lifted off the ground!
  if (digitalRead(ESTOP_PIN) == LOW || swEstop || (millis() - lastRxMs > WATCHDOG_MS)) {
    stopAll();
  }
  delay(5);
}
`,
  },
  {
    id: 'esp32_tx',
    filename: 'esp32_swarm_tx.ino',
    title: 'ESP32-NOW Coordinator TX (Heartbeat)',
    category: 'Firmware',
    language: 'cpp',
    maturity: 'Experimental',
    summary: 'Bridge coordinator that parses USB serial commands (D,left,right / S / C) and transmits a 10-byte CRC16 heartbeat frame every 50 ms.',
    code: `// IRIDE Cyber-Physical Arterial Lab — ESP32-NOW Coordinator TX
// Reads USB Serial commands: "D,<left>,<right>" | "S" (E-stop) | "C" (Clear)
// Emits 10-byte CRC16 heartbeat every 50 ms to satisfy RX 500 ms watchdog.

#include <esp_now.h>
#include <WiFi.h>

#define MAGIC_BYTE      0xA5
#define PROTO_VERSION   0x01
#define CMD_DRIVE       0x01
#define CMD_ESTOP       0x02
#define CMD_CLEAR       0x03
#define HEARTBEAT_MS    50

// Replace broadcast placeholder with actual receiver MAC address
uint8_t RX_MAC[6] = {0xFF, 0xFF, 0xFF, 0xFF, 0xFF, 0xFF};

typedef struct __attribute__((packed)) {
  uint8_t  magic;
  uint8_t  version;
  uint8_t  cmd;
  uint8_t  seq;
  int16_t  left;
  int16_t  right;
  uint16_t crc;
} SwarmPacket;

uint8_t  seqCounter = 0;
uint8_t  activeCmd  = CMD_ESTOP; // Boot safe in ESTOP
int16_t  cmdLeft    = 0;
int16_t  cmdRight   = 0;
uint32_t lastTxMs   = 0;

uint16_t crc16(const uint8_t *data, size_t len) {
  uint16_t crc = 0xFFFF;
  for (size_t i = 0; i < len; i++) {
    crc ^= (uint16_t)data[i] << 8;
    for (int b = 0; b < 8; b++) {
      crc = (crc & 0x8000) ? (crc << 1) ^ 0x1021 : (crc << 1);
    }
  }
  return crc;
}

void onDataSent(const wifi_tx_info_t *tx_info, esp_now_send_status_t status) {
  if (status != ESP_NOW_SEND_SUCCESS) {
    Serial.println("{\\"src\\":\\"esp32\\",\\"type\\":\\"link\\",\\"tx_fail\\":true}");
  }
}

void sendFrame(uint8_t cmd, int16_t l, int16_t r) {
  SwarmPacket pkt;
  pkt.magic   = MAGIC_BYTE;
  pkt.version = PROTO_VERSION;
  pkt.cmd     = cmd;
  pkt.seq     = ++seqCounter;
  pkt.left    = l;
  pkt.right   = r;
  pkt.crc     = crc16((const uint8_t*)&pkt, sizeof(pkt) - 2);
  esp_now_send(RX_MAC, (uint8_t*)&pkt, sizeof(pkt));
}

void setup() {
  Serial.begin(115200);
  WiFi.mode(WIFI_STA);
  if (esp_now_init() != ESP_OK) {
    Serial.println("{\\"src\\":\\"esp32\\",\\"type\\":\\"state\\",\\"error\\":\\"init_failed\\"}");
    return;
  }
  esp_now_register_send_cb(onDataSent);

  esp_now_peer_info_t peer = {};
  memcpy(peer.peer_addr, RX_MAC, 6);
  peer.channel = 0;
  peer.encrypt = false;
  esp_now_add_peer(&peer);
}

void loop() {
  if (Serial.available()) {
    String line = Serial.readStringUntil('\\n');
    line.trim();
    if (line == "S") {
      activeCmd = CMD_ESTOP;
      cmdLeft = cmdRight = 0;
      sendFrame(CMD_ESTOP, 0, 0);
    } else if (line == "C") {
      activeCmd = CMD_CLEAR;
      sendFrame(CMD_CLEAR, 0, 0);
    } else if (line.startsWith("D,")) {
      int c1 = line.indexOf(',', 2);
      if (c1 > 0) {
        cmdLeft  = constrain(line.substring(2, c1).toInt(), -255, 255);
        cmdRight = constrain(line.substring(c1 + 1).toInt(), -255, 255);
        activeCmd = CMD_DRIVE;
      }
    }
  }

  if (millis() - lastTxMs >= HEARTBEAT_MS) {
    lastTxMs = millis();
    sendFrame(activeCmd, cmdLeft, cmdRight);
  }
}
`,
  },
  {
    id: 'ground_cad',
    filename: 'generate_ground_lab_cad.py',
    title: 'Ground Arena 3D CAD (DXF Generator)',
    category: 'CAD',
    language: 'python',
    maturity: 'Reference',
    summary: 'Generates the 8m × 6m ground hangar CAD model (IRIDE_Ground_Lab_3D.dxf) for AutoCAD, SolidWorks, or CATIA with separated structural layers.',
    code: `# IRIDE Ground-Level Cyber-Physical Arterial Lab — 3D DXF Generator
# Install: pip install ezdxf
# Layers match 8000 x 6000 mm arena blueprint (conceptual dimensions).

import ezdxf

doc = ezdxf.new("R2010")
msp = doc.modelspace()

layers = {
    "CIVIL_SEA_BASIN": 5,
    "ROMAN_TERRAIN": 42,
    "GANTRY_STEEL": 8,
    "SS316_CABLES": 7,
    "BRONZE_RADARS": 32,
    "NIMBUS_SATELLITES": 2,
    "SWARM_VEHICLES": 1,
}
for name, color in layers.items():
    doc.layers.add(name, color=color)

def add_3d_box(cx, cy, cz, dx, dy, dz, layer):
    hx, hy = dx / 2.0, dy / 2.0
    p = [
        (cx - hx, cy - hy, cz), (cx + hx, cy - hy, cz),
        (cx + hx, cy + hy, cz), (cx - hx, cy + hy, cz),
        (cx - hx, cy - hy, cz + dz), (cx + hx, cy - hy, cz + dz),
        (cx + hx, cy + hy, cz + dz), (cx - hx, cy + hy, cz + dz),
    ]
    faces = [
        [p[0], p[1], p[2], p[3]], [p[4], p[5], p[6], p[7]],
        [p[0], p[1], p[5], p[4]], [p[1], p[2], p[6], p[5]],
        [p[2], p[3], p[7], p[6]], [p[3], p[0], p[4], p[7]],
    ]
    for f in faces:
        msp.add_3dface(f, dxfattribs={"layer": layer})

# 1. Raised Roman Terrain Deck (8000 x 3200 x 220 mm)
add_3d_box(0, 1400, 0, 8000, 3200, 220, "ROMAN_TERRAIN")

# 2. Sunken Artificial Sea Basin (8000 x 2800 x 200 mm)
add_3d_box(0, -1600, 0, 8000, 2800, 60, "CIVIL_SEA_BASIN")
add_3d_box(0, -2950, 0, 8000, 150, 220, "CIVIL_SEA_BASIN")

# 3. 4x ISMB 250 Steel Gantry Columns (4500 mm tall)
for gx in [-4500, 4500]:
    for gy in [-3300, 3300]:
        add_3d_box(gx, gy, 0, 250, 250, 4500, "GANTRY_STEEL")
add_3d_box(-4500, 0, 4300, 250, 6850, 250, "GANTRY_STEEL")
add_3d_box(4500, 0, 4300, 250, 6850, 250, "GANTRY_STEEL")

# 4. 3x Tensioned SS316 Cables & 6x Nimbus SAR Satellites
cable_y = [-1600, 200, 1800]
for cy in cable_y:
    msp.add_line((-4500, cy, 4200), (4500, cy, 4200), dxfattribs={"layer": "SS316_CABLES"})

for i in range(6):
    sx = -3000 + i * 1200
    sy = cable_y[i % 3]
    add_3d_box(sx, sy, 3950, 320, 320, 250, "NIMBUS_SATELLITES")

# 5. 4x Corner Bronze Radar Towers
for rx in [-3850, 3850]:
    for ry in [-2850, 2850]:
        add_3d_box(rx, ry, 0, 350, 350, 1100, "BRONZE_RADARS")

# 6. Conceptual Swarm Vehicles
add_3d_box(-1800, 1200, 220, 260, 140, 110, "SWARM_VEHICLES")
add_3d_box(1200, -1400, 120, 420, 160, 130, "SWARM_VEHICLES")

doc.saveas("IRIDE_Ground_Lab_3D.dxf")
print("Saved IRIDE_Ground_Lab_3D.dxf")
`,
  },
  {
    id: 'vegac_cad',
    filename: 'vega_c_dispenser_cad.py',
    title: 'Vega-C Dual-Dispenser CAD (Conceptual)',
    category: 'CAD',
    language: 'python',
    maturity: 'Reference',
    summary: 'Conceptual SSMS + Vespa+R dual-dispenser geometry script for educational assembly visualization. Verify dimensions against official Avio/ESA manuals.',
    code: `# Conceptual Vega-C VV31 Dual-Dispenser CAD Generator (Educational Envelope Only)
# Verify dimensions against official Vega-C User Manual before manufacturing.

import math
import ezdxf

doc = ezdxf.new("R2010")
msp = doc.modelspace()

doc.layers.add("AVUM_STAGE", color=8)
doc.layers.add("VESPA_FAIRING", color=3)
doc.layers.add("SSMS_DECK", color=4)
doc.layers.add("NIMBUS_SATS", color=2)

def add_cylinder(center, radius, height, layer, segments=32):
    cx, cy, cz = center
    bottom_pts, top_pts = [], []
    for i in range(segments):
        angle = 2 * math.pi * i / segments
        x = cx + radius * math.cos(angle)
        y = cy + radius * math.sin(angle)
        bottom_pts.append((x, y, cz))
        top_pts.append((x, y, cz + height))
    for i in range(segments):
        nxt = (i + 1) % segments
        msp.add_3dface([bottom_pts[i], bottom_pts[nxt], top_pts[nxt], top_pts[i]],
                       dxfattribs={"layer": layer})

def add_box(center, dx, dy, dz, layer):
    cx, cy, cz = center
    hx, hy = dx / 2.0, dy / 2.0
    p = [
        (cx - hx, cy - hy, cz), (cx + hx, cy - hy, cz),
        (cx + hx, cy + hy, cz), (cx - hx, cy + hy, cz),
        (cx - hx, cy - hy, cz + dz), (cx + hx, cy - hy, cz + dz),
        (cx + hx, cy + hy, cz + dz), (cx - hx, cy + hy, cz + dz),
    ]
    faces = [
        [p[0], p[1], p[2], p[3]], [p[4], p[5], p[6], p[7]],
        [p[0], p[1], p[5], p[4]], [p[1], p[2], p[6], p[5]],
        [p[2], p[3], p[7], p[6]], [p[3], p[0], p[4], p[7]],
    ]
    for f in faces:
        msp.add_3dface(f, dxfattribs={"layer": layer})

# 1. AVUM+ Upper Stage adapter (conceptual)
add_cylinder((0, 0, 0), radius=950, height=800, layer="AVUM_STAGE")
# 2. SAT-6 housed inside Vespa+R lower compartment
add_box((0, 0, 820), dx=750, dy=750, dz=900, layer="NIMBUS_SATS")
# 3. Vespa+R protective fairing shell
add_cylinder((0, 0, 800), radius=920, height=1100, layer="VESPA_FAIRING")
# 4. SSMS modular dispenser deck
add_cylinder((0, 0, 1900), radius=980, height=350, layer="SSMS_DECK")
# 5. SAT-2..5 mounted radially around SSMS
for idx in range(4):
    theta = idx * (math.pi / 2.0)
    add_box((620 * math.cos(theta), 620 * math.sin(theta), 2260),
            dx=520, dy=520, dz=850, layer="NIMBUS_SATS")
# 6. SAT-1 top payload
add_box((0, 0, 3150), dx=600, dy=600, dz=850, layer="NIMBUS_SATS")

doc.saveas("VegaC_IRIDE_Dispenser.dxf")
print("Saved VegaC_IRIDE_Dispenser.dxf")
`,
  },
  {
    id: 'iride_specs',
    filename: 'iride_specs.json',
    title: 'Verified Mission Specs Schema',
    category: 'Specs',
    language: 'json',
    maturity: 'Implemented',
    summary: 'Shared truth contract separating verified Vega-C VV31 launch data, press-reported fleet counts, and unverified orbital/CAD items.',
    code: JSON.stringify(IRIDE_SPECS, null, 2),
  },
  {
    id: 'telemetry_schema',
    filename: 'telemetry_schema.json',
    title: 'Unified Swarm Telemetry Schema',
    category: 'Schema',
    language: 'json',
    maturity: 'Implemented',
    summary: 'Common JSON envelope shared across the 3D simulator, Web Serial ESP32 bridge, and automated CI validation tests.',
    code: JSON.stringify(
      {
        $schema: 'https://json-schema.org/draft/2020-12/schema',
        title: 'IRIDE Swarm Telemetry Event',
        type: 'object',
        required: ['ts', 'schema', 'src', 'type'],
        properties: {
          ts: { type: 'string', format: 'date-time' },
          schema: { const: '1.0' },
          src: { enum: ['sim', 'esp32', 'orbital', 'system'] },
          type: { enum: ['pose', 'state', 'link', 'estop', 'sensor'] },
          agent: { type: 'string' },
          message: { type: 'string' },
          payload: {
            type: 'object',
            properties: {
              x: { type: 'number' },
              z: { type: 'number' },
              headingDeg: { type: 'number' },
              distance: { type: 'number' },
              state: { type: 'string' },
              ack: { type: 'boolean' },
              tx_fail: { type: 'boolean' },
              latencyMs: { type: 'number' },
            },
          },
        },
      },
      null,
      2
    ),
  },
  {
    id: 'lost_wax_cad',
    filename: 'lost_wax_radar_pulley_cad.py',
    title: 'Lost-Wax Foundry CAD (Bronze & Brass)',
    category: 'CAD',
    language: 'python',
    maturity: 'Reference',
    summary: 'Generates LostWax_Radar_and_Pulleys.dxf with +2.2% bronze and +2.0% brass linear shrinkage compensation, parabolic dish tilt, and sprue/riser gating channels.',
    code: `# IRIDE Ground Lab — Lost-Wax Casting 3D CAD DXF Generator
# Install: pip install ezdxf
# Produces LostWax_Radar_and_Pulleys.dxf with +2.2% Bronze / +2.0% Brass shrinkage.

import math
import ezdxf

doc = ezdxf.new("R2010")
msp = doc.modelspace()

doc.layers.add("BRONZE_RADAR_PATTERN", color=32)
doc.layers.add("BRASS_PULLEY_PATTERN", color=2)
doc.layers.add("WAX_SPRUE_GATING", color=1)
doc.layers.add("MACHINING_ALLOWANCE", color=4)

SHRINK_BRONZE = 1.022  # +2.2% Silicon/Tin Bronze
SHRINK_BRASS = 1.020   # +2.0% C360 Yellow Brass

def add_revolved_profile(center, profile_rz, scale, layer, segments=48, tilt_x=0.0):
    cx, cy, cz = center
    rings = []
    for r, z in profile_rz:
        rs, zs = r * scale, z * scale
        ring = []
        for i in range(segments):
            theta = 2 * math.pi * i / segments
            px, py, pz = rs * math.cos(theta), rs * math.sin(theta), zs
            if tilt_x != 0.0:
                py_t = py * math.cos(tilt_x) - pz * math.sin(tilt_x)
                pz_t = py * math.sin(tilt_x) + pz * math.cos(tilt_x)
                py, pz = py_t, pz_t
            ring.append((cx + px, cy + py, cz + pz))
        rings.append(ring)
    for j in range(len(rings) - 1):
        for i in range(segments):
            nxt = (i + 1) % segments
            msp.add_3dface(
                [rings[j][i], rings[j][nxt], rings[j + 1][nxt], rings[j + 1][i]],
                dxfattribs={"layer": layer},
            )

# PART 1: Bronze Corner Radar Pedestal + Parabolic Dish (180 mm, 35 deg tilt)
radar_pedestal = [
    (0.0, 0.0), (175.0, 0.0), (175.0, 22.0), (120.0, 35.0),
    (85.0, 180.0), (68.0, 320.0), (75.0, 335.0), (0.0, 335.0),
]
add_revolved_profile((0, 0, 0), radar_pedestal, SHRINK_BRONZE, "BRONZE_RADAR_PATTERN")

dish_r, focal, steps = 90.0, 55.0, 12
dish_profile = [(dish_r * s / steps, (dish_r * s / steps) ** 2 / (4.0 * focal)) for s in range(steps + 1)]
dish_profile += [(dish_r * s / steps, (dish_r * s / steps) ** 2 / (4.0 * focal) + 4.5) for s in range(steps, -1, -1)]
add_revolved_profile((0, 0, 385), dish_profile, SHRINK_BRONZE, "BRONZE_RADAR_PATTERN", tilt_x=math.radians(35))

# Sprue & Pouring Basin + Runner Gate
sprue = [(0.0, 0.0), (12.0, 0.0), (14.0, 180.0), (32.0, 210.0), (26.0, 210.0), (0.0, 185.0)]
add_revolved_profile((210, 0, 0), sprue, 1.0, "WAX_SPRUE_GATING", segments=24)
msp.add_line((175, 0, 12), (210, 0, 12), dxfattribs={"layer": "WAX_SPRUE_GATING"})

# PART 2: 2x Brass Overhead Cable Sheave Pulleys (60 mm OD, V-groove, 12 mm bore)
pulley = [
    (6.0, 0.0), (22.0, 0.0), (22.0, 3.0), (30.0, 3.0), (30.0, 6.0), (25.5, 10.0),
    (30.0, 14.0), (30.0, 17.0), (22.0, 17.0), (22.0, 20.0), (6.0, 20.0), (6.0, 0.0),
]
for idx in range(2):
    py = idx * 110.0
    add_revolved_profile((550, py, 0), pulley, SHRINK_BRASS, "BRASS_PULLEY_PATTERN")
    riser = [(0.0, 0.0), (8.0, 0.0), (10.0, 35.0), (0.0, 35.0)]
    add_revolved_profile((576, py, 17), riser, 1.0, "WAX_SPRUE_GATING", segments=18)

doc.saveas("LostWax_Radar_and_Pulleys.dxf")
print("Saved LostWax_Radar_and_Pulleys.dxf")
`,
  },
  {
    id: 'opencv_tracker',
    filename: 'overhead_opencv_swarm_tracker.py',
    title: 'Overhead OpenCV Swarm Vision Tracker',
    category: 'Vision',
    language: 'python',
    maturity: 'Experimental',
    summary: 'Gantry webcam tracker detecting red car and white ship via HSV segmentation, routing around storm zones, and streaming serial drive commands to ESP32.',
    code: `# IRIDE Ground Lab — Overhead OpenCV Webcam Swarm Tracker
# Install: pip install opencv-python numpy pyserial
# Keys: 'S' toggles storm cell | 'R' resets mission | 'Q' quits

import math
import time
import cv2
import numpy as np
import serial

SERIAL_PORT = "COM3"  # Linux/RPi: "/dev/ttyUSB0"
BAUD_RATE = 115200
CAMERA_INDEX = 0

PORTUS_OSTIA_PIER = (400, 275)
EASTERN_SEA_PORT = (720, 440)
STORM_ZONE_CENTER = (540, 380)
STORM_RADIUS = 75

esp_serial = None
try:
    esp_serial = serial.Serial(SERIAL_PORT, BAUD_RATE, timeout=0.05)
    time.sleep(2)
except Exception as e:
    print(f"[DRY-RUN] ESP32 unavailable ({e})")

def send_swarm_packet(target_id, left_speed, right_speed, cable_dir):
    if esp_serial and esp_serial.is_open:
        esp_serial.write(f"{target_id},{int(left_speed)},{int(right_speed)},{int(cable_dir)}\\n".encode("utf-8"))

def detect_agent(hsv_frame, lower_hsv, upper_hsv, min_area=250):
    mask = cv2.inRange(hsv_frame, lower_hsv, upper_hsv)
    mask = cv2.erode(mask, None, iterations=2)
    mask = cv2.dilate(mask, None, iterations=2)
    contours, _ = cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    if not contours:
        return None
    largest = max(contours, key=cv2.contourArea)
    if cv2.contourArea(largest) < min_area:
        return None
    x, y, w, h = cv2.boundingRect(largest)
    return (x + w // 2, y + h // 2, x, y, w, h)

def compute_diff_drive(curr, target, base_speed=170):
    dx, dy = target[0] - curr[0], target[1] - curr[1]
    if math.hypot(dx, dy) < 25:
        return 0, 0, True
    steer = max(-80, min(80, dy * 1.2))
    return max(-255, min(255, base_speed + steer)), max(-255, min(255, base_speed - steer)), False

cap = cv2.VideoCapture(CAMERA_INDEX)
mission_stage = "CAR_TO_PIER"
storm_active = False

while True:
    ret, frame = cap.read()
    if not ret:
        frame = np.zeros((600, 800, 3), dtype=np.uint8)
        frame[:300, :] = (130, 175, 210)
        frame[300:, :] = (160, 90, 20)
        cv2.putText(frame, "NO WEBCAM - SYNTHETIC FEED", (230, 40), cv2.FONT_HERSHEY_SIMPLEX, 0.65, (255, 255, 255), 2)

    frame = cv2.resize(frame, (800, 600))
    hsv = cv2.cvtColor(frame, cv2.COLOR_BGR2HSV)
    car = detect_agent(hsv, np.array([0, 130, 90]), np.array([10, 255, 255]))
    ship = detect_agent(hsv, np.array([0, 0, 200]), np.array([180, 45, 255]))

    if storm_active:
        cv2.circle(frame, STORM_ZONE_CENTER, STORM_RADIUS, (0, 0, 255), 2)

    if car and mission_stage == "CAR_TO_PIER":
        cx, cy, x, y, w, h = car
        cv2.rectangle(frame, (x, y), (x + w, y + h), (0, 0, 255), 2)
        l_spd, r_spd, arrived = compute_diff_drive((cx, cy), PORTUS_OSTIA_PIER, 175)
        send_swarm_packet(1, l_spd, r_spd, 1 if cx > 400 else -1)
        if arrived:
            mission_stage = "SHIP_TO_SEA"
            send_swarm_packet(1, 0, 0, 0)

    if ship and mission_stage == "SHIP_TO_SEA":
        sx, sy, x, y, w, h = ship
        cv2.rectangle(frame, (x, y), (x + w, y + h), (255, 255, 0), 2)
        wp = (540, 510) if (storm_active and sx < 580) else EASTERN_SEA_PORT
        l_spd, r_spd, arrived = compute_diff_drive((sx, sy), wp, 185)
        send_swarm_packet(2, l_spd, r_spd, 1)
        if arrived and wp == EASTERN_SEA_PORT:
            send_swarm_packet(2, 0, 0, 0)
            mission_stage = "COMPLETE"

    cv2.imshow("IRIDE Overhead Vision Tracker", frame)
    key = cv2.waitKey(30) & 0xFF
    if key == ord("q"):
        break
    elif key == ord("s"):
        storm_active = not storm_active
    elif key == ord("r"):
        mission_stage = "CAR_TO_PIER"

cap.release()
cv2.destroyAllWindows()
if esp_serial:
    esp_serial.close()
`,
  },
  {
    id: 'master_bom_csv',
    filename: 'master_bom_qc.csv',
    title: 'Master Bill of Materials & QC CSV',
    category: 'BOM',
    language: 'csv',
    maturity: 'Reference',
    summary: 'Complete civil, structural, lost-wax foundry, mechanical, 3D-print, and electronics BOM with acceptance testing criteria.',
    code: [
      'Item_ID,Category,Component_Name,Technical_Specification,Qty,Sourcing_Method,QC_Acceptance_Criteria',
      ...MASTER_BOM_ROWS.map(
        (r) =>
          `${r.id},"${r.category}","${r.name}","${r.spec}","${r.qty}","${r.sourcing}","${r.qc}"`
      ),
    ].join('\n'),
  },
  {
    id: 'esp32_cam_streamer',
    filename: 'ESP32_CAM_Nadir_Streamer.ino',
    title: 'Wireless ESP32-CAM MJPEG Video Streamer',
    category: 'Firmware',
    language: 'cpp',
    maturity: 'Experimental',
    summary: 'AI-Thinker ESP32-CAM Wi-Fi MJPEG streamer (port 81 /stream) for cable-suspended satellite pods at VGA 640×480, JPEG Q12, Wi-Fi sleep disabled.',
    code: `// IRIDE Ground Lab — Wireless Overhead Satellite MJPEG Streamer
// Target: AI-Thinker ESP32-CAM (OV2640)
// Stream URL: http://<ESP32_IP>:81/stream (paste into OpenCV CAMERA_INDEX)

#include "esp_camera.h"
#include <WiFi.h>
#include "esp_http_server.h"

const char* ssid     = "YOUR_WIFI_SSID";
const char* password = "YOUR_WIFI_PASSWORD";

#define PWDN_GPIO_NUM     32
#define RESET_GPIO_NUM    -1
#define XCLK_GPIO_NUM      0
#define SIOD_GPIO_NUM     26
#define SIOC_GPIO_NUM     27
#define Y9_GPIO_NUM       35
#define Y8_GPIO_NUM       34
#define Y7_GPIO_NUM       39
#define Y6_GPIO_NUM       36
#define Y5_GPIO_NUM       21
#define Y4_GPIO_NUM       19
#define Y3_GPIO_NUM       18
#define Y2_GPIO_NUM        5
#define VSYNC_GPIO_NUM    25
#define HREF_GPIO_NUM     23
#define PCLK_GPIO_NUM     22

#define PART_BOUNDARY "123456789000000000000987654321"
static const char* _STREAM_CONTENT_TYPE = "multipart/x-mixed-replace;boundary=" PART_BOUNDARY;
static const char* _STREAM_BOUNDARY     = "\\r\\n--" PART_BOUNDARY "\\r\\n";
static const char* _STREAM_PART         = "Content-Type: image/jpeg\\r\\nContent-Length: %u\\r\\n\\r\\n";

httpd_handle_t stream_httpd = NULL;

static esp_err_t stream_handler(httpd_req_t *req) {
  camera_fb_t * fb = NULL;
  esp_err_t res = ESP_OK;
  char part_buf[64];

  res = httpd_resp_set_type(req, _STREAM_CONTENT_TYPE);
  if (res != ESP_OK) return res;

  while (true) {
    fb = esp_camera_fb_get();
    if (!fb) {
      res = ESP_FAIL;
    } else {
      size_t hlen = snprintf(part_buf, 64, _STREAM_PART, fb->len);
      res = httpd_resp_send_chunk(req, _STREAM_BOUNDARY, strlen(_STREAM_BOUNDARY));
      if (res == ESP_OK) res = httpd_resp_send_chunk(req, part_buf, hlen);
      if (res == ESP_OK) res = httpd_resp_send_chunk(req, (const char *)fb->buf, fb->len);
      esp_camera_fb_return(fb);
      fb = NULL;
    }
    if (res != ESP_OK) break;
  }
  return res;
}

void startCameraServer() {
  httpd_config_t config = HTTPD_DEFAULT_CONFIG();
  config.server_port = 81;
  httpd_uri_t stream_uri = { .uri = "/stream", .method = HTTP_GET, .handler = stream_handler, .user_ctx = NULL };
  if (httpd_start(&stream_httpd, &config) == ESP_OK) {
    httpd_register_uri_handler(stream_httpd, &stream_uri);
  }
}

void setup() {
  Serial.begin(115200);
  camera_config_t config;
  config.ledc_channel = LEDC_CHANNEL_0;
  config.ledc_timer   = LEDC_TIMER_0;
  config.pin_d0       = Y2_GPIO_NUM;
  config.pin_d1       = Y3_GPIO_NUM;
  config.pin_d2       = Y4_GPIO_NUM;
  config.pin_d3       = Y5_GPIO_NUM;
  config.pin_d4       = Y6_GPIO_NUM;
  config.pin_d5       = Y7_GPIO_NUM;
  config.pin_d6       = Y8_GPIO_NUM;
  config.pin_d7       = Y9_GPIO_NUM;
  config.pin_xclk     = XCLK_GPIO_NUM;
  config.pin_pclk     = PCLK_GPIO_NUM;
  config.pin_vsync    = VSYNC_GPIO_NUM;
  config.pin_href     = HREF_GPIO_NUM;
  config.pin_sccb_sda = SIOD_GPIO_NUM;
  config.pin_sccb_scl = SIOC_GPIO_NUM;
  config.pin_pwdn     = PWDN_GPIO_NUM;
  config.pin_reset    = RESET_GPIO_NUM;
  config.xclk_freq_hz = 20000000;
  config.pixel_format = PIXFORMAT_JPEG;
  config.frame_size   = FRAMESIZE_VGA;
  config.jpeg_quality = 12;
  config.fb_count     = 2;

  if (esp_camera_init(&config) != ESP_OK) {
    Serial.println("Camera Init Failed!");
    return;
  }

  WiFi.begin(ssid, password);
  WiFi.setSleep(false);
  while (WiFi.status() != WL_CONNECTED) {
    delay(400);
    Serial.print(".");
  }

  startCameraServer();
  Serial.print("\\n[SAT-1 NADIR STREAM LIVE] http://");
  Serial.print(WiFi.localIP());
  Serial.println(":81/stream");
}

void loop() {
  delay(10000);
}
`,
  },
  {
    id: 'telemetry_v2_types',
    filename: 'telemetry_v2_types.ts',
    title: 'Telemetry V2.0 Discriminated Contracts',
    category: 'Schema',
    language: 'ts',
    maturity: 'Reference',
    summary: 'Proposed V2.0 TypeScript discriminated union contracts separating AssetTelemetry (current state) from LabEvent (transition history) with right-handed Y-up units.',
    code: `// IRIDE V2.0 Telemetry & Event Contracts (meters, m/s, degrees, ms)
export type TelemetrySource = "simulation" | "hardware" | "replay";
export type AssetType = "satellite" | "car" | "ship" | "radar" | "gantry";
export type AssetStatus = "idle" | "moving" | "docked" | "scanning" | "stopped" | "fault" | "disconnected";

export interface Vector3D { x: number; y: number; z: number; }

export interface AssetTelemetry {
  schemaVersion: "2.0";
  assetId: string;
  assetType: AssetType;
  source: TelemetrySource;
  status: AssetStatus;
  timestampMs: number;
  sequence: number;
  position: Vector3D;
  velocity: Vector3D;
  headingDeg: number; // 0 = +X, 90 = +Z, 180 = -X, 270 = -Z
  speedMps: number;
  missionId: string | null;
  health: {
    batteryPercent: number | null;
    signalStrengthDbm: number | null;
    temperatureC: number | null;
  };
  quality: {
    valid: boolean;
    stale: boolean;
    confidence: number | null;
  };
}

export interface SatelliteTelemetry extends AssetTelemetry {
  assetType: "satellite";
  satellite: {
    gantryLane: number;
    railPositionM: number;
    sensorMode: "optical" | "sar_concept";
    scanEnabled: boolean;
    footprintRadiusM: number;
  };
}

export interface CarTelemetry extends AssetTelemetry {
  assetType: "car";
  car: {
    routeId: string | null;
    waypointIndex: number;
    steeringDeg: number;
    dockingState: "none" | "approaching" | "aligned" | "docked";
  };
}

export interface ShipTelemetry extends AssetTelemetry {
  assetType: "ship";
  ship: {
    routeId: string | null;
    waypointIndex: number;
    cargoState: "empty" | "ready" | "loaded" | "delivered";
    navigationMode: "normal" | "storm_reroute" | "stopped";
  };
}

export type EventSeverity = "debug" | "info" | "warning" | "critical";
export type EventCategory = "system" | "mission" | "navigation" | "sensor" | "communication" | "safety";

export interface LabEvent<T = unknown> {
  schemaVersion: "2.0";
  eventId: string;
  eventType: string;
  timestampMs: number;
  simulationTimeMs: number;
  source: TelemetrySource;
  assetId: string | null;
  missionId: string | null;
  category: EventCategory;
  severity: EventSeverity;
  correlationId: string | null;
  payload: T;
}
`,
  },
  {
    id: 'github_pages_ci',
    filename: 'vite-pages.yml',
    title: 'GitHub Actions CI/CD & Pages Deploy',
    category: 'CI/CD',
    language: 'yaml',
    maturity: 'Reference',
    summary: 'Validates Pull Requests (npm ci, typecheck, test, build) and deploys dist/ to GitHub Pages strictly from the main branch.',
    code: `# File location: .github/workflows/vite-pages.yml
name: IRIDE V2 - Validate and Deploy Vite

on:
  pull_request:
    branches: [main]
  push:
    branches: [main]
  workflow_dispatch:

permissions:
  contents: read

concurrency:
    group: iride-pages-\${{ github.ref }}
    cancel-in-progress: true

jobs:
  validate:
    name: Typecheck, test, build
    runs-on: ubuntu-latest
    steps:
      - name: Checkout
        uses: actions/checkout@v4
      - name: Node 22 with npm cache
        uses: actions/setup-node@v4
        with:
          node-version: '22'
          cache: npm
      - name: Install locked dependencies
        run: npm ci
      - name: Typecheck
        run: npm run typecheck
      - name: Unit tests
        run: npm test
      - name: Production build
        run: npm run build
      - name: Verify build output
        run: test -f dist/index.html
      - name: Upload build for Pages
        if: github.event_name != 'pull_request'
        uses: actions/upload-pages-artifact@v3
        with:
          path: dist

  deploy:
    name: Deploy to GitHub Pages
    if: github.event_name != 'pull_request' && github.ref == 'refs/heads/main'
    needs: validate
    runs-on: ubuntu-latest
    permissions:
      pages: write
      id-token: write
    environment:
      name: github-pages
      url: \${{ steps.deployment.outputs.page_url }}
    steps:
      - name: Deploy Pages artifact
        id: deployment
        uses: actions/deploy-pages@v4
`,
  },
  {
    id: 'poster_html',
    filename: 'IRIDE_Lab_Poster.html',
    title: '1-Page Printable A3 Engineering Poster',
    category: 'Poster',
    language: 'html',
    maturity: 'Reference',
    summary: 'Self-contained A3 landscape presentation poster summarizing ground architecture, closed-loop swarm signal flow, Multi-AI workflow, and repository artifacts. Open and press Ctrl+P.',
    code: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>IRIDE Cyber-Physical Arterial Lab — 1-Page Engineering Poster</title>
  <style>
    @page { size: A3 landscape; margin: 10mm; }
    * { box-sizing: border-box; margin: 0; padding: 0; font-family: 'Segoe UI', system-ui, sans-serif; }
    body { background: #060a13; color: #f1f5f9; padding: 18px; display: flex; flex-direction: column; gap: 14px; min-height: 100vh; }
    header { background: linear-gradient(90deg, #0f172a, #1e3a8a, #0f172a); border: 1px solid #38bdf8; border-radius: 8px; padding: 14px 22px; display: flex; justify-content: space-between; align-items: center; }
    header h1 { font-size: 1.5rem; color: #38bdf8; }
    header p { font-size: 0.85rem; color: #cbd5e1; margin-top: 3px; }
    .meta { text-align: right; font-family: monospace; font-size: 0.78rem; color: #4ade80; line-height: 1.5; }
    .grid { display: grid; grid-template-columns: 1.15fr 1.35fr 1fr; gap: 14px; flex: 1; }
    .card { background: #0f172a; border: 1px solid #1e293b; border-radius: 8px; padding: 14px; }
    .card h2 { font-size: 0.9rem; color: #facc15; text-transform: uppercase; border-bottom: 1px solid #1e293b; padding-bottom: 6px; margin-bottom: 10px; }
    ul { padding-left: 16px; font-size: 0.8rem; color: #cbd5e1; line-height: 1.5; }
    li { margin-bottom: 6px; }
    strong { color: #38bdf8; }
    table { width: 100%; border-collapse: collapse; font-size: 0.75rem; margin-top: 10px; }
    th, td { border: 1px solid #1e293b; padding: 6px 8px; text-align: left; }
    th { background: #1e293b; color: #38bdf8; }
    footer { background: #0f172a; border: 1px solid #1e293b; border-radius: 8px; padding: 10px 18px; display: flex; justify-content: space-between; font-size: 0.78rem; color: #94a3b8; }
  </style>
</head>
<body>
  <header>
    <div>
      <h1>IRIDE CYBER-PHYSICAL ARTERIAL LAB (GROUND-SCALE TESTBED)</h1>
      <p>Educational X-Band SAR Concept + Autonomous Land-Sea Swarm Robotics Digital Twin</p>
    </div>
    <div class="meta">ARENA: 8,000 × 6,000 mm<br>SENSOR: ILLUSTRATIVE SAR + OPENCV<br>COMMS: ESP32-NOW + MJPEG WI-FI</div>
  </header>
  <div class="grid">
    <div class="card">
      <h2>1. Ground-Level Civil &amp; Gantry Architecture</h2>
      <ul>
        <li><strong>Sunken Sea Basin:</strong> Waterproof RCC/Epoxy channel (150 mm water depth, 1.5% slope to 50 mm drain).</li>
        <li><strong>Gantry &amp; Cables:</strong> 4× ISMB 250 steel columns anchored with 16× M20 bolts; 4 mm SS316 cables.</li>
        <li><strong>Foundry Parts:</strong> Bronze radar dishes (+2.2% scale) &amp; brass pulleys (+2.0% scale) via Lost-Wax Casting.</li>
      </ul>
    </div>
    <div class="card">
      <h2>2. Closed-Loop Swarm &amp; Avionics Signal Flow</h2>
      <table>
        <tr><th>Subsystem</th><th>Core Hardware &amp; Protocol</th><th>Operational Role</th></tr>
        <tr><td><strong>Illustrative SAR</strong></td><td>GLSL Speckle Shader (Not Real SAR)</td><td>Visualizes cloud-penetrating imaging concept</td></tr>
        <tr><td><strong>Vega-C Payload</strong></td><td>SSMS (5 Sats) + Vespa+R (1 Sat)</td><td>Conceptual dual-dispenser model</td></tr>
        <tr><td><strong>Portus Handoff</strong></td><td>OpenCV + ESP-NOW (10B CRC16)</td><td>Ack-based Car-to-Ship cargo transfer</td></tr>
        <tr><td><strong>Storm Reroute</strong></td><td>Dynamic A* Avoidance</td><td>Guides ships around sea storm cells</td></tr>
      </table>
    </div>
    <div class="card">
      <h2>3. Multi-AI Workflow &amp; Artifacts</h2>
      <ul>
        <li><strong>Arjuna (Gemini):</strong> 3D Three.js PBR Scene &amp; Nadir PiP.</li>
        <li><strong>Karna (Copilot):</strong> ESP32-NOW TX/RX &amp; MJPEG Streamer.</li>
        <li><strong>Bhima (Claude Code):</strong> A* Storm Reroute &amp; FSM.</li>
        <li><strong>Yudhishthira (ChatGPT):</strong> Civil BOM &amp; Architecture.</li>
        <li><strong>Nakula-Sahadeva (Perplexity):</strong> Launch Spec Verification.</li>
      </ul>
    </div>
  </div>
  <footer>
    <span>Author: Amit Nishanka Bhuyan | Vasuki-Indicus AI &amp; AxiomCAD Lab</span>
    <span>Educational digital twin — hardware validation pending</span>
  </footer>
</body>
</html>
`,
  },
];
