import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import {
  CELL_SIZE,
  GRID_COLS,
  GRID_ROWS,
  SwarmMissionController,
  cellToWorld,
  type MissionSnapshot,
  type SwarmEvent,
} from './swarmAi';
import { SarSpeckleShader } from './speckleShader';

export type SensorMode = 'optical' | 'sar';
export type CameraPreset = 'overview' | 'pier' | 'gantry' | 'topdown';
export type RenderQuality = 'standard' | 'high' | 'ultra';

export interface HangarCallbacks {
  onSelectSat: (satId: string) => void;
  onFrameHud: (snap: MissionSnapshot, satPositions: SatHudInfo[], fps: number) => void;
  onSwarmEvent: (ev: SwarmEvent) => void;
  onContextLost: (lost: boolean) => void;
}

export interface SatHudInfo {
  id: string;
  label: string;
  x: number;
  z: number;
  rail: number;
  selected: boolean;
}

interface SatRig {
  id: string;
  label: string;
  group: THREE.Group;
  carriage: THREE.Group;
  cone: THREE.Mesh;
  coneMat: THREE.MeshBasicMaterial;
  footprint: THREE.Mesh;
  footprintMat: THREE.MeshBasicMaterial;
  pulseRing: THREE.Mesh;
  pulseRingMat: THREE.MeshBasicMaterial;
  railIndex: number;
  x: number;
  z: number;
  dir: number;
  speed: number;
}

interface CarRig {
  group: THREE.Group;
  wheels: THREE.Mesh[];
}

interface ShipRig {
  group: THREE.Group;
  wake: THREE.Mesh;
}

const ARENA_W = GRID_COLS * CELL_SIZE; // 32
const ARENA_D = GRID_ROWS * CELL_SIZE; // 20
const DECK_Y = 0.56;
const WATER_Y = 0.34;
const GANTRY_Y = 10.6;
const RAIL_Z = [-6.2, -1.0, 4.4];

// Pre-allocated math helpers (zero GC inside animation loop)
const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();
const _pointer = new THREE.Vector2();

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function createConcreteTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#313742';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle concrete grain
  for (let i = 0; i < 4500; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const v = 42 + Math.floor(Math.random() * 26);
    ctx.fillStyle = `rgb(${v},${v + 4},${v + 10})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Expansion joint grid
  ctx.strokeStyle = 'rgba(15, 20, 28, 0.55)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 512; i += 128) {
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 512); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(512, i); ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createHazardTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#d99b0a';
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = '#14181f';
  for (let x = -64; x < 320; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 24, 0);
    ctx.lineTo(x + 56, 64);
    ctx.lineTo(x + 32, 64);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createProceduralRomanTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 384;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#d8c59e';
  ctx.fillRect(0, 0, 1024, 384);

  // Subtle parchment relief shading
  const grad = ctx.createRadialGradient(512, 160, 40, 512, 190, 560);
  grad.addColorStop(0, 'rgba(182, 152, 104, 0.35)');
  grad.addColorStop(1, 'rgba(110, 92, 62, 0.3)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 384);

  // Cartographic grid
  ctx.strokeStyle = 'rgba(72, 58, 36, 0.22)';
  ctx.lineWidth = 1;
  for (let x = 0; x < 1024; x += 64) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 384); ctx.stroke();
  }
  for (let y = 0; y < 384; y += 64) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(1024, y); ctx.stroke();
  }

  // Stylized Italian peninsula and Roman province tints
  ctx.fillStyle = 'rgba(194, 146, 98, 0.45)';
  ctx.beginPath();
  ctx.ellipse(320, 175, 190, 95, -0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(140, 162, 118, 0.35)';
  ctx.beginPath();
  ctx.ellipse(720, 160, 180, 90, 0.12, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#3b2e1d';
  ctx.font = 'bold 26px Georgia, serif';
  ctx.fillText('ITALIA  ·  VIA APPIA  ·  ROMAN ARTERIAL SECTOR', 44, 52);
  ctx.font = 'italic 18px Georgia, serif';
  ctx.fillText('PORTUS OSTIA TRANSFER CORRIDOR', 360, 344);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCloudTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 512, 512);
  const puffs = [
    [130, 150, 120, 0.72],
    [290, 130, 135, 0.65],
    [400, 260, 115, 0.74],
    [190, 340, 145, 0.68],
    [320, 370, 110, 0.6],
    [90, 290, 95, 0.62],
  ];
  puffs.forEach(([x, y, r, a]) => {
    const g = ctx.createRadialGradient(x, y, r * 0.15, x, y, r);
    g.addColorStop(0, `rgba(226, 232, 240, ${a})`);
    g.addColorStop(0.55, `rgba(203, 213, 225, ${a * 0.65})`);
    g.addColorStop(1, 'rgba(203, 213, 225, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  });
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createWhiteboardTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#dde5ee';
  ctx.fillRect(0, 0, 512, 256);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 3;
  ctx.strokeRect(24, 24, 464, 208);

  // Simple orbital & dispenser sketch lines
  ctx.strokeStyle = '#0284c7';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(150, 130, 88, 42, -0.35, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2;
  ctx.strokeRect(300, 62, 130, 44);
  ctx.strokeRect(318, 120, 94, 52);
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 16px monospace';
  ctx.fillText('IRIDE VV31', 300, 48);
  ctx.font = '13px monospace';
  ctx.fillText('SSMS (5)', 326, 90);
  ctx.fillText('VESPA+R', 332, 150);
  ctx.fillText('6x NIMBUS SAR', 74, 210);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildSatellite(id: string, isVespa: boolean): Omit<SatRig, 'railIndex' | 'x' | 'z' | 'dir' | 'speed' | 'label'> {
  const carriage = new THREE.Group();
  const group = new THREE.Group();
  group.userData.satId = id;

  // Rail carriage trolley
  const trolleyMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.85, roughness: 0.35 });
  const trolleyBody = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.32, 0.52), trolleyMat);
  carriage.add(trolleyBody);

  [-0.32, 0.32].forEach((wx) => {
    const roller = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.58, 12), new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.9, roughness: 0.2 }));
    roller.rotation.x = Math.PI / 2;
    roller.position.set(wx, 0.12, 0);
    carriage.add(roller);
  });

  // Suspension strut
  const strutLen = 1.45;
  const strut = new THREE.Mesh(
    new THREE.CylinderGeometry(0.035, 0.035, strutLen, 8),
    new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.85, roughness: 0.3 })
  );
  strut.position.y = -strutLen / 2 - 0.12;
  carriage.add(strut);

  group.position.y = -strutLen - 0.16;
  carriage.add(group);

  // Satellite bus (gold MLI thermal foil)
  const foilMat = new THREE.MeshStandardMaterial({
    color: isVespa ? 0xf59e0b : 0xd99b26,
    metalness: 0.92,
    roughness: 0.22,
  });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.75, roughness: 0.4 });
  const bus = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.92, 0.78), foilMat);
  bus.castShadow = true;
  bus.userData.satId = id;
  group.add(bus);

  // Structural collar rings
  const topCap = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.12, 0.84), trimMat);
  topCap.position.y = 0.46;
  const botCap = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.12, 0.84), trimMat);
  botCap.position.y = -0.46;
  group.add(topCap, botCap);

  // Solar wings (dual articulated dark-blue photovoltaic arrays)
  const solarMat = new THREE.MeshStandardMaterial({ color: 0x173a7a, metalness: 0.55, roughness: 0.22 });
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.8, roughness: 0.35 });
  [-1, 1].forEach((side) => {
    const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.45, 8), frameMat);
    boom.rotation.z = Math.PI / 2;
    boom.position.set(side * 0.62, 0.12, 0);
    group.add(boom);

    const wing = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.04, 0.72), solarMat);
    wing.position.set(side * 1.68, 0.12, 0);
    wing.rotation.x = 0.26;
    wing.castShadow = true;
    wing.userData.satId = id;
    group.add(wing);

    const border = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.025, 0.76), frameMat);
    border.position.copy(wing.position);
    border.rotation.x = wing.rotation.x;
    group.add(border);
  });

  // Planar X-band SAR phased-array antenna dish underneath
  const sarPlate = new THREE.Mesh(
    new THREE.BoxGeometry(1.12, 0.08, 0.62),
    new THREE.MeshStandardMaterial({ color: 0x67e8f9, metalness: 0.65, roughness: 0.28 })
  );
  sarPlate.position.set(0, -0.58, 0);
  sarPlate.rotation.x = -0.14;
  group.add(sarPlate);

  // Translucent cyan scan beam cone
  const coneH = GANTRY_Y - strutLen - 0.85;
  const coneMat = new THREE.MeshBasicMaterial({
    color: 0x06b6d4,
    transparent: true,
    opacity: 0.12,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const cone = new THREE.Mesh(new THREE.ConeGeometry(2.35, coneH, 28, 1, true), coneMat);
  cone.position.y = -coneH / 2 - 0.52;
  cone.renderOrder = 3;
  group.add(cone);

  // Ground radar footprint ring
  const footprintMat = new THREE.MeshBasicMaterial({
    color: 0x22d3ee,
    transparent: true,
    opacity: 0.28,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const footprint = new THREE.Mesh(new THREE.RingGeometry(1.9, 2.35, 32), footprintMat);
  footprint.rotation.x = -Math.PI / 2;
  footprint.position.y = -coneH - 0.12;
  footprint.renderOrder = 4;
  group.add(footprint);

  // Expanding animated scan pulse ring
  const pulseRingMat = new THREE.MeshBasicMaterial({
    color: 0x67e8f9,
    transparent: true,
    opacity: 0.45,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const pulseRing = new THREE.Mesh(new THREE.RingGeometry(0.85, 1.05, 36), pulseRingMat);
  pulseRing.rotation.x = -Math.PI / 2;
  pulseRing.position.y = -coneH - 0.08;
  pulseRing.renderOrder = 5;
  group.add(pulseRing);

  return { id, group, carriage, cone, coneMat, footprint, footprintMat, pulseRing, pulseRingMat };
}

function buildRadarTower(x: number, z: number): { base: THREE.Group; pivot: THREE.Group } {
  const base = new THREE.Group();
  base.position.set(x, 0, z);

  const bronzeMat = new THREE.MeshStandardMaterial({ color: 0x8b673c, metalness: 0.82, roughness: 0.36 });
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x2c333f, metalness: 0.78, roughness: 0.45 });
  const dishInnerMat = new THREE.MeshStandardMaterial({ color: 0xc29864, metalness: 0.84, roughness: 0.28, side: THREE.DoubleSide });

  // Heavy bolted octagon pedestal
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.32, 0.32, 8), darkMetal);
  plinth.position.y = 0.16;
  plinth.receiveShadow = true;
  plinth.castShadow = true;
  base.add(plinth);

  const column = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.92, 2.1, 8), bronzeMat);
  column.position.y = 1.35;
  column.castShadow = true;
  base.add(column);

  // Corner gusset ribs
  for (let i = 0; i < 4; i++) {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.5, 0.48), bronzeMat);
    const angle = (i * Math.PI) / 2 + Math.PI / 4;
    rib.position.set(Math.cos(angle) * 0.78, 1.0, Math.sin(angle) * 0.78);
    rib.rotation.y = -angle + Math.PI / 2;
    rib.castShadow = true;
    base.add(rib);
  }

  // Azimuth/elevation yoke + parabolic dish via LatheGeometry
  const pivot = new THREE.Group();
  pivot.position.y = 2.65;
  base.add(pivot);

  const yoke = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.55, 0.65), darkMetal);
  yoke.castShadow = true;
  pivot.add(yoke);

  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= 10; i++) {
    const r = (i / 10) * 1.48;
    const y = r * r * 0.26;
    pts.push(new THREE.Vector2(r, y));
  }
  const dishGeo = new THREE.LatheGeometry(pts, 28);
  const dish = new THREE.Mesh(dishGeo, dishInnerMat);
  dish.rotation.x = Math.PI / 3;
  dish.position.set(0, 0.52, 0.22);
  dish.castShadow = true;
  pivot.add(dish);

  // Feed horn tripod
  const horn = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, 0.26, 10), darkMetal);
  horn.position.set(0, 0.95, 1.15);
  horn.rotation.x = Math.PI / 3;
  pivot.add(horn);

  return { base, pivot };
}

function buildToyCar(bodyColor: number): CarRig {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: bodyColor, metalness: 0.45, roughness: 0.32 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.85, roughness: 0.12 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.48 });
  const lightMat = new THREE.MeshBasicMaterial({ color: 0xfef3c7 });

  // Chassis + tapered hood
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.34, 0.78), bodyMat);
  chassis.position.y = 0.28;
  chassis.castShadow = true;
  group.add(chassis);

  const cabin = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.32, 0.66), glassMat);
  cabin.position.set(-0.08, 0.58, 0);
  cabin.castShadow = true;
  group.add(cabin);

  const roof = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.06, 0.62), bodyMat);
  roof.position.set(-0.08, 0.75, 0);
  group.add(roof);

  // Roof lidar / ESP-NOW comms mast
  const sensorPod = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.14, 12), trimMat);
  sensorPod.position.set(-0.08, 0.84, 0);
  group.add(sensorPod);

  const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.35, 6), trimMat);
  antenna.position.set(-0.32, 0.92, 0.16);
  group.add(antenna);

  // Front headlights
  [-0.24, 0.24].forEach((hz) => {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.09, 0.14), lightMat);
    hl.position.set(0.69, 0.32, hz);
    group.add(hl);
  });

  // 4 rotating wheels
  const wheelGeo = new THREE.CylinderGeometry(0.17, 0.17, 0.14, 16);
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.85, metalness: 0.1 });
  const wheels: THREE.Mesh[] = [];
  [
    [0.42, 0.17, 0.4],
    [-0.42, 0.17, 0.4],
    [0.42, 0.17, -0.4],
    [-0.42, 0.17, -0.4],
  ].forEach(([wx, wy, wz]) => {
    const w = new THREE.Mesh(wheelGeo, wheelMat);
    w.rotation.x = Math.PI / 2;
    w.position.set(wx, wy, wz);
    w.castShadow = true;
    group.add(w);
    wheels.push(w);
  });

  return { group, wheels };
}

function buildToyShip(accentHex: number): ShipRig {
  const group = new THREE.Group();
  const hullMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, metalness: 0.25, roughness: 0.34 });
  const deckMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.4, roughness: 0.62 });
  const accentMat = new THREE.MeshStandardMaterial({ color: accentHex, metalness: 0.5, roughness: 0.32 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.85, roughness: 0.1 });

  // Extruded pointed hull
  const shape = new THREE.Shape();
  shape.moveTo(1.22, 0);
  shape.lineTo(0.45, 0.48);
  shape.lineTo(-1.05, 0.44);
  shape.lineTo(-1.05, -0.44);
  shape.lineTo(0.45, -0.48);
  shape.closePath();

  const hullGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.34, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 2 });
  hullGeo.rotateX(Math.PI / 2);
  const hull = new THREE.Mesh(hullGeo, hullMat);
  hull.position.y = 0.28;
  hull.castShadow = true;
  group.add(hull);

  // Colored rub rail
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.07, 0.88), accentMat);
  stripe.position.set(-0.18, 0.18, 0);
  group.add(stripe);

  // Bridge & cabin
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.42, 0.58), hullMat);
  cabin.position.set(-0.22, 0.5, 0);
  cabin.castShadow = true;
  group.add(cabin);

  const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.52), glassMat);
  windshield.position.set(0.18, 0.56, 0);
  group.add(windshield);

  // Mini solar roof panel
  const solar = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.04, 0.46), deckMat);
  solar.position.set(-0.24, 0.72, 0);
  group.add(solar);

  // Comms mast
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.55, 8), accentMat);
  mast.position.set(-0.42, 0.96, 0);
  group.add(mast);

  // Wake foam plane behind stern
  const wake = new THREE.Mesh(
    new THREE.PlaneGeometry(2.1, 0.85),
    new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.28, depthWrite: false })
  );
  wake.rotation.x = -Math.PI / 2;
  wake.position.set(-1.9, 0.03, 0);
  group.add(wake);

  return { group, wake };
}

export class HangarLabEngine {
  private container: HTMLElement;
  private callbacks: HangarCallbacks;
  public mission: SwarmMissionController;

  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private composer: EffectComposer | null = null;
  private specklePass: ShaderPass | null = null;

  private satRigs: SatRig[] = [];
  private radarPivots: THREE.Group[] = [];
  private carAlphaRig!: CarRig;
  private carBetaRig!: CarRig;
  private shipNeptuneRig!: ShipRig;
  private shipTritonRig!: ShipRig;

  private terrainMat!: THREE.MeshStandardMaterial;
  private waterGeo!: THREE.PlaneGeometry;
  private waterBaseZ: Float32Array = new Float32Array(0);
  private cloudPlane!: THREE.Mesh;
  private cloudMat!: THREE.MeshBasicMaterial;
  private stormGroup!: THREE.Group;
  private stormRing!: THREE.Mesh;
  private stormLightning!: THREE.PointLight;
  private carPathLine!: THREE.Line;
  private shipPathLine!: THREE.Line;
  private handoffArc!: THREE.Mesh;
  private handoffArcMat!: THREE.MeshBasicMaterial;

  private sensorMode: SensorMode = 'optical';
  private renderQuality: RenderQuality = 'high';
  private paused = false;
  private timeScale = 1.0;
  private cinematicTour = false;
  private tourTime = 0;
  private cloudCover = 0.65;
  private looks = 3;
  private selectedSatId = 'SAT-1';
  private cameraTargetPos: THREE.Vector3 | null = null;
  private cameraTargetLook: THREE.Vector3 | null = null;

  private clock = new THREE.Clock();
  private frameId = 0;
  private elapsed = 0;
  private hudAccum = 0;
  private fpsAccum = 0;
  private fpsFrames = 0;
  private currentFps = 60;
  private normTick = 0;
  private disposed = false;
  private raycaster = new THREE.Raycaster();
  private mediaRecorder: MediaRecorder | null = null;
  private recordedChunks: Blob[] = [];

  constructor(container: HTMLElement, callbacks: HangarCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.mission = new SwarmMissionController((ev) => this.callbacks.onSwarmEvent(ev));
    this.isSoftwareGl = detectSoftwareGl();

    // Renderer
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(container.clientWidth || 1280, container.clientHeight || 720);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    // Scene & Fog (industrial hangar cool slate atmosphere)
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x161d27);
    this.scene.fog = new THREE.FogExp2(0x161d27, 0.0115);

    // Procedural RoomEnvironment reflections for bronze, gold foil & steel
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // Camera & OrbitControls
    const aspect = (container.clientWidth || 1280) / (container.clientHeight || 720);
    this.camera = new THREE.PerspectiveCamera(aspect < 1 ? 72 : 44, aspect, 0.2, 220);
    this.camera.position.set(22, 16.5, 29.5);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(0, 1.8, 0.4);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.06;
    this.controls.minDistance = 8;
    this.controls.maxDistance = 58;
    this.controls.maxPolarAngle = Math.PI / 2.04;
    this.controls.addEventListener('start', () => {
      this.cameraTargetPos = null;
      this.cameraTargetLook = null;
      this.cinematicTour = false;
    });
    this.controls.update();

    this.buildLighting();
    this.buildHangarArchitecture();
    this.buildArenaAndTerrain();
    this.buildGantryAndSatellites();
    this.buildRadars();
    this.buildVehicles();
    this.buildStormAndClouds();
    this.buildRouteLines();
    this.buildHandoffArc();

    // Post-processing SAR Speckle Shader on GPU devices
    if (!this.isSoftwareGl) {
      this.composer = new EffectComposer(this.renderer);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.specklePass = new ShaderPass(SarSpeckleShader);
      this.composer.addPass(this.specklePass);
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.startLoop();
  }

  private buildLighting() {
    // Cool sky/concrete hemisphere fill
    const hemi = new THREE.HemisphereLight(0xcbe0f5, 0x3a3228, 0.78);
    this.scene.add(hemi);

    // Warm industrial key light (clerestory daylight angle)
    const key = new THREE.DirectionalLight(0xfff1dc, 1.35);
    key.position.set(18, 28, 16);
    key.castShadow = !this.isSoftwareGl;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.camera.left = -26;
    key.shadow.camera.right = 26;
    key.shadow.camera.top = 24;
    key.shadow.camera.bottom = -24;
    key.shadow.camera.near = 2;
    key.shadow.camera.far = 78;
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.025;
    this.scene.add(key);

    // Cool opposite rim light to separate satellites & gantry steel
    const rim = new THREE.DirectionalLight(0x9bd6f2, 0.55);
    rim.position.set(-22, 18, -20);
    this.scene.add(rim);
  }

  private buildHangarArchitecture() {
    const concreteTex = createConcreteTexture();
    concreteTex.anisotropy = this.renderer.capabilities.getMaxAnisotropy();

    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(110, 90),
      new THREE.MeshStandardMaterial({ map: concreteTex, roughness: 0.88, metalness: 0.08 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(floor);

    // Hazard stripe border around the 8m x 6m floor arena
    const hazardMat = new THREE.MeshStandardMaterial({ map: createHazardTexture(), roughness: 0.68, metalness: 0.05 });
    const hThick = 0.45;
    const hOuterW = ARENA_W + 6.4;
    const hOuterD = ARENA_D + 5.6;

    const northStripe = new THREE.Mesh(new THREE.PlaneGeometry(hOuterW, hThick), hazardMat);
    northStripe.rotation.x = -Math.PI / 2;
    northStripe.position.set(0, 0.02, -hOuterD / 2);
    const southStripe = northStripe.clone();
    southStripe.position.z = hOuterD / 2;

    const westStripe = new THREE.Mesh(new THREE.PlaneGeometry(hOuterD, hThick), hazardMat);
    westStripe.rotation.x = -Math.PI / 2;
    westStripe.rotation.z = Math.PI / 2;
    westStripe.position.set(-hOuterW / 2, 0.02, 0);
    const eastStripe = westStripe.clone();
    eastStripe.position.x = hOuterW / 2;
    this.scene.add(northStripe, southStripe, westStripe, eastStripe);

    // Hangar walls (back & sides)
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x262e3a, roughness: 0.9, metalness: 0.12 });
    const colMat = new THREE.MeshStandardMaterial({ color: 0x1d2430, metalness: 0.72, roughness: 0.45 });
    const windowMat = new THREE.MeshBasicMaterial({ color: 0xcfe4f7, transparent: true, opacity: 0.72 });

    const backWall = new THREE.Mesh(new THREE.BoxGeometry(74, 18, 0.8), wallMat);
    backWall.position.set(0, 9, -22);
    backWall.receiveShadow = true;
    this.scene.add(backWall);

    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.8, 18, 56), wallMat);
    leftWall.position.set(-37, 9, 5);
    this.scene.add(leftWall);

    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.8, 18, 56), wallMat);
    rightWall.position.set(37, 9, 5);
    this.scene.add(rightWall);

    // High clerestory daylight windows on back wall
    for (let wx = -26; wx <= 26; wx += 13) {
      const win = new THREE.Mesh(new THREE.PlaneGeometry(9.5, 3.2), windowMat);
      win.position.set(wx, 14.5, -21.52);
      this.scene.add(win);
    }

    // Steel structural wall ribs
    for (let x = -30; x <= 30; x += 12) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.65, 18, 0.95), colMat);
      rib.position.set(x, 9, -21.3);
      this.scene.add(rib);
    }

    // Corrugated roll-up hangar bay door on right-back wall
    const doorMat = new THREE.MeshStandardMaterial({ color: 0x3b4554, metalness: 0.65, roughness: 0.48 });
    const bayDoor = new THREE.Mesh(new THREE.BoxGeometry(10.5, 8.2, 0.35), doorMat);
    bayDoor.position.set(22, 4.1, -21.4);
    this.scene.add(bayDoor);

    // Lab workbenches & monitors along back wall
    const benchMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.5, roughness: 0.55 });
    [-18, -8, 4].forEach((bx) => {
      const bench = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.16, 1.5), benchMat);
      bench.position.set(bx, 1.65, -19.5);
      this.scene.add(bench);
      const legL = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.65, 1.3), colMat);
      legL.position.set(bx - 2.5, 0.825, -19.5);
      const legR = legL.clone();
      legR.position.x = bx + 2.5;
      this.scene.add(legL, legR);

      const monitor = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.85, 0.08), new THREE.MeshStandardMaterial({ color: 0x0f172a, emissive: 0x082f49, emissiveIntensity: 0.7 }));
      monitor.position.set(bx - 0.8, 2.25, -19.9);
      this.scene.add(monitor);
    });

    // Engineering whiteboard on right side wall
    const board = new THREE.Mesh(
      new THREE.PlaneGeometry(6.8, 3.4),
      new THREE.MeshStandardMaterial({ map: createWhiteboardTexture(), roughness: 0.35 })
    );
    board.position.set(36.4, 4.6, -4);
    board.rotation.y = -Math.PI / 2;
    this.scene.add(board);

    // Overhead roof rafters
    for (let rz = -18; rz <= 18; rz += 9) {
      const rafter = new THREE.Mesh(new THREE.BoxGeometry(74, 0.55, 0.45), colMat);
      rafter.position.set(0, 17.5, rz);
      this.scene.add(rafter);
    }
  }

  private buildArenaAndTerrain() {
    const curbMat = new THREE.MeshStandardMaterial({ color: 0x3b424d, roughness: 0.72, metalness: 0.15 });

    // Concrete curb enclosing entire 32 x 20 arena
    const curbH = 0.72;
    const curbT = 0.48;
    const cNorth = new THREE.Mesh(new THREE.BoxGeometry(ARENA_W + curbT * 2, curbH, curbT), curbMat);
    cNorth.position.set(0, curbH / 2, -ARENA_D / 2 - curbT / 2);
    cNorth.receiveShadow = true;
    cNorth.castShadow = true;

    const cSouth = cNorth.clone();
    cSouth.position.z = ARENA_D / 2 + curbT / 2;

    const cWest = new THREE.Mesh(new THREE.BoxGeometry(curbT, curbH, ARENA_D), curbMat);
    cWest.position.set(-ARENA_W / 2 - curbT / 2, curbH / 2, 0);
    cWest.receiveShadow = true;

    const cEast = cWest.clone();
    cEast.position.x = ARENA_W / 2 + curbT / 2;
    this.scene.add(cNorth, cSouth, cWest, cEast);

    // Raised Roman terrain deck (North half: Z from -10 to 0)
    const fallbackRoman = createProceduralRomanTexture();
    fallbackRoman.anisotropy = this.renderer.capabilities.getMaxAnisotropy();

    this.terrainMat = new THREE.MeshStandardMaterial({
      map: fallbackRoman,
      roughness: 0.82,
      metalness: 0.04,
    });

    // Attempt loading the user's attached Roman Empire reference map cleanly
    const loader = new THREE.TextureLoader();
    loader.load(
      `${import.meta.env.BASE_URL}assets/aistudio/image_51bf5dec.png`,
      (tex) => {
        if (this.disposed) return;
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
        this.terrainMat.map = tex;
        this.terrainMat.needsUpdate = true;
      },
      undefined,
      () => {
        // Keep procedural parchment fallback silently if missing
      }
    );

    const terrainDeck = new THREE.Mesh(new THREE.BoxGeometry(ARENA_W, DECK_Y, ARENA_D / 2), this.terrainMat);
    terrainDeck.position.set(0, DECK_Y / 2, -ARENA_D / 4);
    terrainDeck.receiveShadow = true;
    terrainDeck.castShadow = true;
    this.scene.add(terrainDeck);

    // Subtle relief hills along north edge (keeps road clear)
    const hillMat = new THREE.MeshStandardMaterial({ color: 0xbda77e, roughness: 0.9, metalness: 0.02 });
    [
      [-11, -8.8, 3.2, 0.72],
      [-2.5, -9.1, 2.8, 0.58],
      [7.8, -8.9, 3.6, 0.78],
      [13.4, -8.2, 2.4, 0.52],
    ].forEach(([hx, hz, r, h]) => {
      const hill = new THREE.Mesh(new THREE.ConeGeometry(r, h, 9), hillMat);
      hill.position.set(hx, DECK_Y + h / 2 - 0.08, hz);
      hill.receiveShadow = true;
      this.scene.add(hill);
    });

    // Arterial Roman road strips (Via Appia + Coastal patrol road + Pier spur)
    const roadMat = new THREE.MeshStandardMaterial({
      color: 0x7f1d1d,
      roughness: 0.85,
      metalness: 0.04,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const viaAppia = new THREE.Mesh(new THREE.BoxGeometry(30, 0.04, 1.05), roadMat);
    viaAppia.position.set(0, DECK_Y + 0.02, cellToWorld(0, 4).z);
    viaAppia.receiveShadow = true;

    const patrolRoad = new THREE.Mesh(new THREE.BoxGeometry(26, 0.04, 0.82), roadMat);
    patrolRoad.position.set(-1, DECK_Y + 0.02, cellToWorld(0, 7).z);
    patrolRoad.receiveShadow = true;

    const pierSpur = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.04, 5.4), roadMat);
    pierSpur.position.set(cellToWorld(15.5, 0).x, DECK_Y + 0.02, cellToWorld(0, 6.5).z);
    this.scene.add(viaAppia, patrolRoad, pierSpur);

    // Coastal stone quay wall separating terrain from sunken sea basin
    const quayMat = new THREE.MeshStandardMaterial({ color: 0x8b8170, roughness: 0.86, metalness: 0.05 });
    const quay = new THREE.Mesh(new THREE.BoxGeometry(ARENA_W, DECK_Y + 0.08, 0.42), quayMat);
    quay.position.set(0, (DECK_Y + 0.08) / 2, 0.0);
    quay.receiveShadow = true;
    this.scene.add(quay);

    // Arched stone coastal bridges along the waterline
    [-7.5, 8.5].forEach((bx) => {
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.24, 0.9), quayMat);
      bridge.position.set(bx, DECK_Y + 0.05, 0.1);
      bridge.castShadow = true;
      this.scene.add(bridge);
    });

    // Yellow Portus Ostia timber transfer pier jutting into the water basin
    const pierWoodMat = new THREE.MeshStandardMaterial({ color: 0xd99f18, roughness: 0.68, metalness: 0.05 });
    const pierDeck = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.16, 2.9), pierWoodMat);
    pierDeck.position.set(cellToWorld(15.5, 0).x, DECK_Y - 0.04, 1.35);
    pierDeck.castShadow = true;
    pierDeck.receiveShadow = true;
    this.scene.add(pierDeck);

    // Timber pilings
    const pileGeo = new THREE.CylinderGeometry(0.11, 0.12, 0.65, 8);
    [
      [-0.95, 0.6], [0.95, 0.6],
      [-0.95, 2.45], [0.95, 2.45],
    ].forEach(([px, pz]) => {
      const pile = new THREE.Mesh(pileGeo, new THREE.MeshStandardMaterial({ color: 0x785012, roughness: 0.85 }));
      pile.position.set(cellToWorld(15.5, 0).x + px, 0.28, pz);
      this.scene.add(pile);
    });

    // Sunken basin floor & animated water mesh
    const basinFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(ARENA_W, ARENA_D / 2),
      new THREE.MeshStandardMaterial({ color: 0x0a314a, roughness: 0.95, metalness: 0.05 })
    );
    basinFloor.rotation.x = -Math.PI / 2;
    basinFloor.position.set(0, 0.04, ARENA_D / 4);
    basinFloor.receiveShadow = true;
    this.scene.add(basinFloor);

    this.waterGeo = new THREE.PlaneGeometry(ARENA_W - 0.1, ARENA_D / 2 - 0.1, 48, 22);
    const posAttr = this.waterGeo.attributes.position as THREE.BufferAttribute;
    this.waterBaseZ = new Float32Array(posAttr.count);
    for (let i = 0; i < posAttr.count; i++) {
      this.waterBaseZ[i] = posAttr.getZ(i);
    }

    const waterMat = new THREE.MeshStandardMaterial({
      color: 0x167ca3,
      roughness: 0.16,
      metalness: 0.55,
      transparent: true,
      opacity: 0.86,
    });
    const waterMesh = new THREE.Mesh(this.waterGeo, waterMat);
    waterMesh.rotation.x = -Math.PI / 2;
    waterMesh.position.set(0, WATER_Y, ARENA_D / 4);
    waterMesh.receiveShadow = true;
    this.scene.add(waterMesh);
  }

  private buildGantryAndSatellites() {
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x3b4452, metalness: 0.82, roughness: 0.36 });
    const cableMat = new THREE.LineBasicMaterial({ color: 0x94a3b8 });

    // Four heavy gantry support columns outside the curb
    const gx = ARENA_W / 2 + 2.4;
    const gz = ARENA_D / 2 + 2.2;
    [
      [-gx, -gz],
      [gx, -gz],
      [-gx, gz],
      [gx, gz],
    ].forEach(([cx, cz]) => {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.62, GANTRY_Y + 0.8, 0.62), steelMat);
      col.position.set(cx, (GANTRY_Y + 0.8) / 2, cz);
      col.castShadow = true;
      this.scene.add(col);
    });

    // Overhead main steel truss beams (north & south)
    [-gz, gz].forEach((tz) => {
      const topChord = new THREE.Mesh(new THREE.BoxGeometry(gx * 2 + 0.8, 0.28, 0.45), steelMat);
      topChord.position.set(0, GANTRY_Y + 0.9, tz);
      const botChord = new THREE.Mesh(new THREE.BoxGeometry(gx * 2 + 0.8, 0.28, 0.45), steelMat);
      botChord.position.set(0, GANTRY_Y + 0.1, tz);
      this.scene.add(topChord, botChord);

      // Diagonal truss web members
      for (let x = -gx + 1.2; x < gx - 0.5; x += 2.4) {
        const strut = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.05, 0.11), steelMat);
        strut.position.set(x, GANTRY_Y + 0.5, tz);
        strut.rotation.z = (Math.floor(x) % 2 === 0 ? 1 : -1) * 0.52;
        this.scene.add(strut);
      }
    });

    // Side cross girders supporting rail cables
    [-gx, gx].forEach((sx) => {
      const girder = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.42, gz * 2 + 0.6), steelMat);
      girder.position.set(sx, GANTRY_Y + 0.08, 0);
      this.scene.add(girder);
    });

    // 3 tensioned SS316 braided overhead rails + beam guides
    RAIL_Z.forEach((rz) => {
      const pts = [new THREE.Vector3(-gx, GANTRY_Y - 0.05, rz), new THREE.Vector3(gx, GANTRY_Y - 0.05, rz)];
      const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), cableMat);
      this.scene.add(line);

      const railBeam = new THREE.Mesh(new THREE.BoxGeometry(gx * 2, 0.14, 0.16), steelMat);
      railBeam.position.set(0, GANTRY_Y - 0.04, rz);
      this.scene.add(railBeam);
    });

    // 6 Nimbus SAR satellites suspended on rail carriages
    const satDefs = [
      { id: 'SAT-1', label: 'NIMBUS-SAR-1', rail: 0, x: -11.5, dir: 1, speed: 1.55, isVespa: false },
      { id: 'SAT-2', label: 'NIMBUS-SAR-2', rail: 0, x: 5.5, dir: -1, speed: 1.32, isVespa: false },
      { id: 'SAT-3', label: 'NIMBUS-SAR-3', rail: 1, x: -6.0, dir: 1, speed: 1.48, isVespa: false },
      { id: 'SAT-4', label: 'NIMBUS-SAR-4', rail: 1, x: 10.5, dir: -1, speed: 1.25, isVespa: false },
      { id: 'SAT-5', label: 'NIMBUS-SAR-5', rail: 2, x: -9.0, dir: 1, speed: 1.4, isVespa: false },
      { id: 'SAT-6', label: 'NIMBUS-SAR-6 (Vespa+R)', rail: 2, x: 6.5, dir: -1, speed: 1.2, isVespa: true },
    ];

    satDefs.forEach((d) => {
      const built = buildSatellite(d.id, d.isVespa);
      const rz = RAIL_Z[d.rail];
      built.carriage.position.set(d.x, GANTRY_Y - 0.1, rz);
      this.scene.add(built.carriage);
      this.satRigs.push({
        ...built,
        label: d.label,
        railIndex: d.rail,
        x: d.x,
        z: rz,
        dir: d.dir,
        speed: d.speed,
      });
    });

    this.applySatelliteSelectionStyle();
  }

  private buildRadars() {
    const coords = [
      [-ARENA_W / 2 - 1.9, -ARENA_D / 2 - 1.4],
      [ARENA_W / 2 + 1.9, -ARENA_D / 2 - 1.4],
      [-ARENA_W / 2 - 1.9, ARENA_D / 2 + 1.4],
      [ARENA_W / 2 + 1.9, ARENA_D / 2 + 1.4],
    ];
    coords.forEach(([x, z]) => {
      const tower = buildRadarTower(x, z);
      this.scene.add(tower.base);
      this.radarPivots.push(tower.pivot);
    });
  }

  private buildVehicles() {
    this.carAlphaRig = buildToyCar(0xdc2626);
    this.carBetaRig = buildToyCar(0xeab308);
    this.scene.add(this.carAlphaRig.group, this.carBetaRig.group);

    this.shipNeptuneRig = buildToyShip(0x06b6d4);
    this.shipTritonRig = buildToyShip(0x2563eb);
    this.scene.add(this.shipNeptuneRig.group, this.shipTritonRig.group);
  }

  private buildStormAndClouds() {
    // Cloud veil hovering above the arena (opaque in Optical mode, cleared in SAR mode)
    this.cloudMat = new THREE.MeshBasicMaterial({
      map: createCloudTexture(),
      transparent: true,
      opacity: this.cloudCover * 0.85,
      depthWrite: false,
    });
    this.cloudPlane = new THREE.Mesh(new THREE.PlaneGeometry(ARENA_W + 2, ARENA_D + 2), this.cloudMat);
    this.cloudPlane.rotation.x = -Math.PI / 2;
    this.cloudPlane.position.y = 4.65;
    this.cloudPlane.renderOrder = 5;
    this.scene.add(this.cloudPlane);

    // Storm cell over central water basin
    this.stormGroup = new THREE.Group();
    const stormCenter = cellToWorld(21.5, 13);
    this.stormGroup.position.set(stormCenter.x, WATER_Y + 0.08, stormCenter.z);

    const stormDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(2.75, 2.75, 0.14, 32),
      new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.3, depthWrite: false })
    );
    const outerRing = new THREE.Mesh(
      new THREE.RingGeometry(2.65, 2.95, 36),
      new THREE.MeshBasicMaterial({ color: 0xf87171, transparent: true, opacity: 0.72, side: THREE.DoubleSide, depthWrite: false })
    );
    outerRing.rotation.x = -Math.PI / 2;
    outerRing.position.y = 0.08;

    const stormCloud = new THREE.Mesh(
      new THREE.CylinderGeometry(2.2, 2.6, 0.9, 20),
      new THREE.MeshStandardMaterial({ color: 0x334155, transparent: true, opacity: 0.78, roughness: 0.95 })
    );
    stormCloud.position.y = 3.2;

    this.stormGroup.add(stormDisc, outerRing, stormCloud);
    this.stormRing = outerRing;

    this.stormLightning = new THREE.PointLight(0x93c5fd, 0, 22, 1.5);
    this.stormLightning.position.set(0, 3.0, 0);
    this.stormGroup.add(this.stormLightning);

    this.stormGroup.visible = false;
    this.scene.add(this.stormGroup);
  }

  private buildHandoffArc() {
    const curve = new THREE.QuadraticBezierCurve3(
      cellToWorld(15, 9).x !== undefined
        ? new THREE.Vector3(cellToWorld(15, 9).x, DECK_Y + 0.55, cellToWorld(15, 9).z)
        : new THREE.Vector3(0, 1, 0),
      new THREE.Vector3(cellToWorld(15, 10.5).x, 2.85, cellToWorld(15, 10.5).z),
      new THREE.Vector3(cellToWorld(15, 12).x, WATER_Y + 0.55, cellToWorld(15, 12).z)
    );
    const geo = new THREE.TubeGeometry(curve, 32, 0.085, 10, false);
    this.handoffArcMat = new THREE.MeshBasicMaterial({
      color: 0x34d399,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.handoffArc = new THREE.Mesh(geo, this.handoffArcMat);
    this.handoffArc.visible = false;
    this.handoffArc.renderOrder = 6;
    this.scene.add(this.handoffArc);
  }

  private buildRouteLines() {
    this.carPathLine = new THREE.Line(
      new THREE.BufferGeometry(),
      new THREE.LineBasicMaterial({ color: 0xf87171, transparent: true, opacity: 0.85 })
    );
    this.shipPathLine = new THREE.Line(
      new THREE.BufferGeometry(),
      new THREE.LineBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.9 })
    );
    this.scene.add(this.carPathLine, this.shipPathLine);
  }

  private updatePathLine(line: THREE.Line, path: { col: number; row: number }[], yHeight: number) {
    if (path.length < 2) {
      line.visible = false;
      return;
    }
    const pts = path.map((p) => {
      const wp = cellToWorld(p.col, p.row);
      return new THREE.Vector3(wp.x, yHeight, wp.z);
    });
    line.geometry.dispose();
    line.geometry = new THREE.BufferGeometry().setFromPoints(pts);
    line.visible = true;
  }

  private applySatelliteSelectionStyle() {
    const sar = this.sensorMode === 'sar';
    this.satRigs.forEach((sat) => {
      const selected = sat.id === this.selectedSatId;
      sat.coneMat.opacity = selected ? (sar ? 0.34 : 0.22) : (sar ? 0.17 : 0.085);
      sat.coneMat.color.setHex(selected ? 0x67e8f9 : 0x06b6d4);
      sat.footprintMat.opacity = selected ? 0.65 : 0.2;
      sat.footprintMat.color.setHex(selected ? 0xfbbf24 : 0x22d3ee);
    });
  }

  // Public Controls
  public setSensorMode(mode: SensorMode) {
    this.sensorMode = mode;
    const isSar = mode === 'sar';
    this.cloudPlane.visible = !isSar && this.cloudCover > 0.02;
    this.applySatelliteSelectionStyle();
    if (this.specklePass) {
      this.specklePass.uniforms.uEnabled.value = isSar ? 1.0 : 0.0;
    }
    // Software GL subtle radar tint fallback
    if (this.isSoftwareGl) {
      this.terrainMat.color.setHex(isSar ? 0x8be4f5 : 0xffffff);
    }
  }

  public setCloudCover(pct: number) {
    this.cloudCover = Math.max(0, Math.min(1, pct / 100));
    this.cloudMat.opacity = this.cloudCover * 0.85;
    this.cloudPlane.visible = this.sensorMode === 'optical' && this.cloudCover > 0.02;
  }

  public setLooks(looks: number) {
    this.looks = Math.max(1, Math.min(8, looks));
    if (this.specklePass) {
      this.specklePass.uniforms.uLooks.value = this.looks;
    }
  }

  public selectSatellite(id: string) {
    this.selectedSatId = id;
    this.applySatelliteSelectionStyle();
  }

  public setCameraPreset(preset: CameraPreset) {
    switch (preset) {
      case 'overview':
        this.cameraTargetPos = new THREE.Vector3(22, 16.5, 29.5);
        this.cameraTargetLook = new THREE.Vector3(0, 1.8, 0.4);
        break;
      case 'pier':
        this.cameraTargetPos = new THREE.Vector3(9, 6.2, 11.5);
        this.cameraTargetLook = new THREE.Vector3(0, 0.5, 0.8);
        break;
      case 'gantry':
        this.cameraTargetPos = new THREE.Vector3(-18, 13.5, 19);
        this.cameraTargetLook = new THREE.Vector3(0, 8.6, -1.0);
        break;
      case 'topdown':
        this.cameraTargetPos = new THREE.Vector3(0, 38, 0.5);
        this.cameraTargetLook = new THREE.Vector3(0, 0, 0);
        break;
    }
  }

  public applyCustomMapImage(file: File) {
    const reader = new FileReader();
    reader.onload = (ev) => {
      const result = ev.target?.result;
      if (typeof result !== 'string') return;
      const img = new Image();
      img.onload = () => {
        if (this.disposed) return;
        const tex = new THREE.Texture(img);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
        tex.needsUpdate = true;
        this.terrainMat.map = tex;
        this.terrainMat.needsUpdate = true;
        this.callbacks.onSwarmEvent({
          type: 'state',
          message: `Projected custom terrain map (${img.width}×${img.height}px) onto north deck.`,
        });
      };
      img.src = result;
    };
    reader.readAsDataURL(file);
  }

  public setQualityPreset(quality: RenderQuality) {
    this.renderQuality = quality;
    if (this.isSoftwareGl) return;
    const dpr =
      quality === 'standard'
        ? 1
        : quality === 'high'
          ? Math.min(window.devicePixelRatio || 1, 1.5)
          : Math.min(window.devicePixelRatio || 1, 2.5);
    this.renderer.setPixelRatio(dpr);
    this.renderer.shadowMap.enabled = quality !== 'standard';
    this.renderer.toneMappingExposure = quality === 'ultra' ? 1.14 : 1.08;
    const w = this.container.clientWidth || 1280;
    const h = this.container.clientHeight || 720;
    this.renderer.setSize(w, h);
    if (this.composer) {
      this.composer.setPixelRatio(dpr);
      this.composer.setSize(w, h);
    }
  }

  public setPaused(paused: boolean) {
    this.paused = paused;
  }

  public setTimeScale(scale: number) {
    this.timeScale = Math.max(0.25, Math.min(3.0, scale));
  }

  public setCinematicTour(active: boolean) {
    this.cinematicTour = active;
    if (active) {
      this.cameraTargetPos = null;
      this.cameraTargetLook = null;
      this.tourTime = 0;
    }
  }

  public startRecording(fps = 60): boolean {
    if (this.mediaRecorder || typeof this.renderer.domElement.captureStream !== 'function') {
      return false;
    }
    try {
      const stream = this.renderer.domElement.captureStream(fps);
      const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
        ? 'video/webm;codecs=vp9'
        : MediaRecorder.isTypeSupported('video/webm;codecs=vp8')
          ? 'video/webm;codecs=vp8'
          : 'video/webm';
      const bitrate =
        this.renderQuality === 'ultra'
          ? 12_000_000
          : this.renderQuality === 'high'
            ? 8_000_000
            : 4_000_000;
      this.recordedChunks = [];
      const recorder = new MediaRecorder(stream, {
        mimeType: mime,
        videoBitsPerSecond: bitrate,
      });
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) this.recordedChunks.push(ev.data);
      };
      recorder.start(200);
      this.mediaRecorder = recorder;
      return true;
    } catch {
      this.mediaRecorder = null;
      return false;
    }
  }

  public stopRecording(): Promise<Blob | null> {
    return new Promise((resolve) => {
      if (!this.mediaRecorder) {
        resolve(null);
        return;
      }
      const recorder = this.mediaRecorder;
      recorder.onstop = () => {
        const blob =
          this.recordedChunks.length > 0
            ? new Blob(this.recordedChunks, { type: recorder.mimeType || 'video/webm' })
            : null;
        this.recordedChunks = [];
        this.mediaRecorder = null;
        resolve(blob);
      };
      recorder.stop();
    });
  }

  public toggleStorm(): boolean {
    const active = this.mission.toggleStorm();
    this.stormGroup.visible = active;
    return active;
  }

  public resetAll() {
    this.mission.reset();
    this.stormGroup.visible = false;
    this.cinematicTour = false;
  }

  private handleResize = () => {
    if (this.disposed) return;
    const w = this.container.clientWidth || 1280;
    const h = this.container.clientHeight || 720;
    this.camera.aspect = w / h;
    this.camera.fov = w < h ? 72 : 44;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    if (this.composer) {
      this.composer.setSize(w, h);
    }
  };

  private handlePointerDown = (ev: PointerEvent) => {
    const rect = this.renderer.domElement.getBoundingClientRect();
    _pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
    _pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(_pointer, this.camera);

    const targets: THREE.Object3D[] = [];
    this.satRigs.forEach((s) => targets.push(s.group));
    const hits = this.raycaster.intersectObjects(targets, true);
    if (hits.length > 0) {
      const satId = hits[0].object.userData?.satId as string | undefined;
      if (satId) {
        this.selectSatellite(satId);
        this.callbacks.onSelectSat(satId);
      }
    }
  };

  private handleContextLost = (e: Event) => {
    e.preventDefault();
    this.callbacks.onContextLost(true);
  };

  private handleContextRestored = () => {
    this.callbacks.onContextLost(false);
  };

  private bindEvents() {
    window.addEventListener('resize', this.handleResize);
    this.renderer.domElement.addEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.handleContextRestored);
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private startLoop() {
    const tick = () => {
      if (this.disposed) return;
      const rawDt = Math.min(this.clock.getDelta(), 0.05);
      const dt = this.paused ? 0 : rawDt * this.timeScale;
      this.elapsed += dt;

      // Smoothed FPS counter
      this.fpsAccum += rawDt;
      this.fpsFrames += 1;
      if (this.fpsAccum >= 0.45) {
        this.currentFps = Math.round(this.fpsFrames / this.fpsAccum);
        this.fpsAccum = 0;
        this.fpsFrames = 0;
      }

      // 1. Step A* swarm state machine
      if (dt > 0) this.mission.step(dt);
      const snap = this.mission.snapshot;

      // 2. Sync vehicles
      const syncCar = (rig: CarRig, a: MissionSnapshot['carAlpha']) => {
        rig.group.position.set(a.x, DECK_Y + 0.02, a.z);
        rig.group.rotation.y = -a.heading;
        if (a.speed > 0.01 && dt > 0) {
          rig.wheels.forEach((w) => {
            w.rotation.y += a.speed * dt * 2.4;
          });
        }
      };
      syncCar(this.carAlphaRig, snap.carAlpha);
      syncCar(this.carBetaRig, snap.carBeta);

      const syncShip = (rig: ShipRig, a: MissionSnapshot['shipNeptune'], phaseOffset: number) => {
        const waveBoost = snap.stormActive ? 1.8 : 1.0;
        const heave = Math.sin(this.elapsed * 2.2 + phaseOffset) * 0.028 * waveBoost;
        rig.group.position.set(a.x, WATER_Y - 0.04 + heave, a.z);
        rig.group.rotation.y = -a.heading;
        rig.group.rotation.z = Math.sin(this.elapsed * 1.8 + phaseOffset) * 0.036 * waveBoost;
        rig.group.rotation.x = Math.cos(this.elapsed * 1.4 + phaseOffset) * 0.024 * waveBoost;
        rig.wake.visible = a.speed > 0.1;
      };
      syncShip(this.shipNeptuneRig, snap.shipNeptune, 0);
      syncShip(this.shipTritonRig, snap.shipTriton, 2.1);

      // Update V2V cargo handoff arc glow during WAIT_ACK / TRANSFER
      const transferring = snap.state === 'WAIT_ACK' || snap.state === 'TRANSFER';
      this.handoffArc.visible = transferring;
      if (transferring) {
        const pulse = 0.48 + 0.42 * Math.sin(this.elapsed * 9.0);
        this.handoffArcMat.opacity = pulse;
        this.handoffArcMat.color.setHex(snap.state === 'TRANSFER' ? 0x34d399 : 0x22d3ee);
      }

      // Update A* route lines
      this.updatePathLine(this.carPathLine, snap.carAlpha.path.slice(Math.max(0, snap.carAlpha.waypointIdx - 1)), DECK_Y + 0.07);
      this.updatePathLine(this.shipPathLine, snap.shipNeptune.path.slice(Math.max(0, snap.shipNeptune.waypointIdx - 1)), WATER_Y + 0.08);

      // 3. Slide overhead cable satellites & animate expanding radar scan rings
      this.satRigs.forEach((sat, idx) => {
        if (!snap.estop && dt > 0) {
          sat.x += sat.dir * sat.speed * dt;
          if (sat.x > 13.8) sat.dir = -1;
          if (sat.x < -13.8) sat.dir = 1;
        }
        sat.carriage.position.x = sat.x;
        sat.group.rotation.z = snap.estop ? 0 : Math.sin(this.elapsed * 1.4 + sat.railIndex) * 0.028;

        const phase = (this.elapsed * 0.65 + idx * 0.22) % 1;
        const ringScale = 0.55 + phase * 2.2;
        sat.pulseRing.scale.set(ringScale, ringScale, 1);
        sat.pulseRingMat.opacity = (1 - phase) * (sat.id === this.selectedSatId ? 0.65 : 0.28);
        sat.pulseRingMat.color.setHex(this.sensorMode === 'sar' ? 0x38bdf8 : 0x67e8f9);
      });

      // 4. Corner radar dishes gently track cargo target
      this.radarPivots.forEach((pivot, i) => {
        if (snap.estop || dt === 0) return;
        const target = snap.state === 'DELIVER' ? snap.shipNeptune : snap.carAlpha;
        _vec3A.set(target.x, 0, target.z);
        pivot.getWorldPosition(_vec3B);
        const angle = Math.atan2(_vec3A.x - _vec3B.x, _vec3A.z - _vec3B.z);
        pivot.rotation.y = THREE.MathUtils.damp(pivot.rotation.y, angle + Math.sin(this.elapsed * 0.7 + i) * 0.15, 3.0, dt);
      });

      // 5. Animated water ripples + smooth vertex normals
      const posAttr = this.waterGeo.attributes.position as THREE.BufferAttribute;
      const amp = snap.stormActive ? 0.088 : 0.036;
      for (let i = 0; i < posAttr.count; i++) {
        const vx = posAttr.getX(i);
        const vy = posAttr.getY(i);
        posAttr.setZ(
          i,
          this.waterBaseZ[i] +
            Math.sin(vx * 0.78 + this.elapsed * 2.4) * amp +
            Math.cos(vy * 0.94 + this.elapsed * 1.85) * amp
        );
      }
      posAttr.needsUpdate = true;
      this.normTick = (this.normTick + 1) % 2;
      if (this.normTick === 0 && !this.isSoftwareGl) {
        this.waterGeo.computeVertexNormals();
      }

      // Storm vortex rotation & occasional lightning pulse
      if (snap.stormActive) {
        this.stormRing.rotation.z = this.elapsed * 1.25;
        const flashWindow = Math.sin(this.elapsed * 3.1) * Math.sin(this.elapsed * 11.7);
        this.stormLightning.intensity = flashWindow > 0.9 ? (flashWindow - 0.9) * 35 : 0;
      } else {
        this.stormLightning.intensity = 0;
      }

      // Subtle cloud drift
      if (this.cloudMat.map) {
        this.cloudMat.map.offset.x = (this.elapsed * 0.009) % 1;
      }

      // 6. Cinematic auto-director tour or smooth camera preset transitions
      if (this.cinematicTour) {
        this.tourTime += rawDt;
        const cycle = (this.tourTime % 28) / 28; // 28-second smooth showcase loop
        const angle = -0.35 + cycle * Math.PI * 2;
        const radius = 28 - Math.sin(cycle * Math.PI * 2) * 8;
        const camY = 11.5 + Math.sin(cycle * Math.PI * 4) * 4.5;
        const desiredPos = _vec3A.set(Math.sin(angle) * radius, camY, Math.cos(angle) * (radius * 0.92));
        const desiredLook = _vec3B.set(
          Math.sin(cycle * Math.PI * 2) * 3.5,
          snap.state === 'WAIT_ACK' || snap.state === 'TRANSFER' ? 1.2 : 2.1,
          0.5
        );
        this.camera.position.lerp(desiredPos, Math.min(1, rawDt * 1.8));
        this.controls.target.lerp(desiredLook, Math.min(1, rawDt * 2.2));
      } else if (this.cameraTargetPos && this.cameraTargetLook) {
        this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, this.cameraTargetPos.x, 4.5, rawDt);
        this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, this.cameraTargetPos.y, 4.5, rawDt);
        this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, this.cameraTargetPos.z, 4.5, rawDt);
        this.controls.target.x = THREE.MathUtils.damp(this.controls.target.x, this.cameraTargetLook.x, 4.5, rawDt);
        this.controls.target.y = THREE.MathUtils.damp(this.controls.target.y, this.cameraTargetLook.y, 4.5, rawDt);
        this.controls.target.z = THREE.MathUtils.damp(this.controls.target.z, this.cameraTargetLook.z, 4.5, rawDt);
        if (this.camera.position.distanceTo(this.cameraTargetPos) < 0.08) {
          this.cameraTargetPos = null;
          this.cameraTargetLook = null;
        }
      }

      this.controls.update();

      // 7. Update SAR speckle shader uniforms
      if (this.specklePass) {
        this.specklePass.uniforms.uTime.value = this.elapsed;
        this.specklePass.uniforms.uScanPos.value = (this.elapsed * 0.28) % 1;
      }

      // 8. Render frame
      if (this.composer && this.sensorMode === 'sar') {
        this.composer.render();
      } else {
        this.renderer.render(this.scene, this.camera);
      }

      // 9. Throttled HUD & PiP updates (~10 Hz to avoid React churn)
      this.hudAccum += rawDt;
      if (this.hudAccum >= 0.09) {
        this.hudAccum = 0;
        const sats: SatHudInfo[] = this.satRigs.map((s) => ({
          id: s.id,
          label: s.label,
          x: s.x,
          z: s.z,
          rail: s.railIndex + 1,
          selected: s.id === this.selectedSatId,
        }));
        this.callbacks.onFrameHud(snap, sats, this.currentFps);
      }

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };
    tick();
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    this.renderer.domElement.removeEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.handleContextRestored);
    this.controls.dispose();
    this.scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.geometry?.dispose();
        if (Array.isArray(mesh.material)) {
          mesh.material.forEach((m) => m.dispose());
        } else {
          mesh.material?.dispose();
        }
      }
    });
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
