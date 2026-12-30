// Multi-agent A* navigation, land/water isolation, dynamic storm rerouting,
// acknowledgment-based Portus Ostia handoff, and instant E-stop failsafe.
import { stepVehicleDynamics } from './vehicleDynamics';

export const GRID_COLS = 32;
export const GRID_ROWS = 20;
export const CELL_SIZE = 1.0; // World units per grid cell -> 32 x 20 arena interior

export type CellKind = 'land' | 'road' | 'pier' | 'water' | 'blocked';
export type MissionState = 'IDLE' | 'GO_TO_PIER' | 'WAIT_ACK' | 'TRANSFER' | 'DELIVER' | 'DONE' | 'ESTOP';

export interface GridPoint {
  col: number;
  row: number;
}

export interface WorldPoint {
  x: number;
  z: number;
}

export interface AgentState {
  id: string;
  kind: 'car' | 'ship';
  x: number;
  z: number;
  heading: number; // radians, 0 = +X
  speed: number;
  baseSpeed: number;
  path: GridPoint[];
  waypointIdx: number;
  distanceTraveled: number;
  lastAck: boolean;
  /** Estimated onboard energy consumed by the software dynamics model (Wh). */
  energyUsedWh?: number;
}

export interface MissionSnapshot {
  state: MissionState;
  previousState: MissionState;
  estop: boolean;
  stormActive: boolean;
  carAlpha: AgentState;
  carBeta: AgentState;
  shipNeptune: AgentState;
  shipTriton: AgentState;
  ackTimer: number;
  transferTimer: number;
  handoffCount: number;
  rerouteCount: number;
}

export interface SwarmEvent {
  type: 'state' | 'link' | 'estop';
  message: string;
  payload?: Record<string, string | number | boolean>;
}

// Convert grid cell center to Three.js world XZ coordinates
// Arena spans X: [-16, +16], Z: [-10, +10]
// North half (rows 0..9, Z: -10..0) = raised Roman terrain
// South half (rows 10..19, Z: 0..+10) = sunken artificial sea basin
export function cellToWorld(col: number, row: number): WorldPoint {
  return {
    x: (col + 0.5) * CELL_SIZE - (GRID_COLS * CELL_SIZE) / 2,
    z: (row + 0.5) * CELL_SIZE - (GRID_ROWS * CELL_SIZE) / 2,
  };
}

export function worldToCell(x: number, z: number): GridPoint {
  const col = Math.max(0, Math.min(GRID_COLS - 1, Math.floor((x + (GRID_COLS * CELL_SIZE) / 2) / CELL_SIZE)));
  const row = Math.max(0, Math.min(GRID_ROWS - 1, Math.floor((z + (GRID_ROWS * CELL_SIZE) / 2) / CELL_SIZE)));
  return { col, row };
}

export function buildArenaGrid(): CellKind[][] {
  const grid: CellKind[][] = [];
  for (let r = 0; r < GRID_ROWS; r++) {
    const row: CellKind[] = [];
    for (let c = 0; c < GRID_COLS; c++) {
      if (r < 10) {
        row.push('land');
      } else {
        row.push('water');
      }
    }
    grid.push(row);
  }

  // Primary Roman arterial road (Via Appia) across land
  for (let c = 1; c < GRID_COLS - 1; c++) {
    grid[4][c] = 'road';
  }
  // Secondary coastal patrol road
  for (let c = 2; c < 28; c++) {
    grid[7][c] = 'road';
  }
  // Spur connecting main road down to Portus Ostia pier
  for (let r = 4; r <= 9; r++) {
    grid[r][15] = 'road';
    grid[r][16] = 'road';
  }
  // Portus Ostia transfer pier extending slightly into the water basin
  grid[9][15] = 'pier';
  grid[9][16] = 'pier';
  grid[10][15] = 'pier';
  grid[10][16] = 'pier';
  grid[11][15] = 'pier';
  grid[11][16] = 'pier';

  // Eastern & western bridge approaches
  grid[8][8] = 'road';
  grid[9][8] = 'road';
  grid[8][24] = 'road';
  grid[9][24] = 'road';

  return grid;
}

const STORM_CELLS: GridPoint[] = (() => {
  const list: GridPoint[] = [];
  for (let r = 11; r <= 15; r++) {
    for (let c = 19; c <= 24; c++) {
      const dr = r - 13;
      const dc = c - 21.5;
      if (dr * dr + dc * dc <= 7.2) {
        list.push({ col: c, row: r });
      }
    }
  }
  return list;
})();

export function getStormCells(): GridPoint[] {
  return STORM_CELLS;
}

function isWalkable(grid: CellKind[][], col: number, row: number, kind: 'car' | 'ship', blockedSet: Set<string>): boolean {
  if (col < 0 || col >= GRID_COLS || row < 0 || row >= GRID_ROWS) return false;
  if (blockedSet.has(`${col},${row}`)) return false;
  const cell = grid[row][col];
  if (kind === 'car') {
    return cell === 'land' || cell === 'road' || cell === 'pier';
  }
  return cell === 'water';
}

export function findPathAStar(
  grid: CellKind[][],
  start: GridPoint,
  goal: GridPoint,
  kind: 'car' | 'ship',
  blockedSet: Set<string> = new Set()
): GridPoint[] {
  const key = (c: number, r: number) => `${c},${r}`;
  const startK = key(start.col, start.row);
  const goalK = key(goal.col, goal.row);

  // Reject invalid or blocked endpoints before indexing the grid or entering the search.
  if (
    !isWalkable(grid, start.col, start.row, kind, blockedSet) ||
    !isWalkable(grid, goal.col, goal.row, kind, blockedSet)
  ) {
    return [];
  }

  // Road and pier discounts make the raw Euclidean heuristic too optimistic
  // in the wrong direction (it can overestimate the discounted path cost).
  // 0.72 is the minimum traversable terrain multiplier, so this scaled
  // Euclidean distance remains an admissible and consistent lower bound.
  const MIN_TERRAIN_MULTIPLIER = 0.72;
  const heuristic = (col: number, row: number) =>
    MIN_TERRAIN_MULTIPLIER * Math.hypot(goal.col - col, goal.row - row);

  const open: { col: number; row: number; f: number; g: number }[] = [
    { col: start.col, row: start.row, g: 0, f: heuristic(start.col, start.row) },
  ];
  const cameFrom: Record<string, GridPoint> = {};
  const gScore: Record<string, number> = { [startK]: 0 };
  const closed = new Set<string>();

  const dirs = [
    [1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1],
    [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2],
  ];

  while (open.length > 0) {
    let bestIdx = 0;
    for (let i = 1; i < open.length; i++) {
      if (open[i].f < open[bestIdx].f) bestIdx = i;
    }
    const curr = open.splice(bestIdx, 1)[0];
    const currK = key(curr.col, curr.row);

    if (currK === goalK) {
      const path: GridPoint[] = [];
      let p: GridPoint | undefined = { col: curr.col, row: curr.row };
      while (p) {
        path.push(p);
        p = cameFrom[key(p.col, p.row)];
      }
      return path.reverse();
    }

    closed.add(currK);

    for (const [dc, dr, stepCost] of dirs) {
      const nc = curr.col + dc;
      const nr = curr.row + dr;
      const nk = key(nc, nr);
      if (closed.has(nk)) continue;
      if (!isWalkable(grid, nc, nr, kind, blockedSet)) continue;

      // Prevent diagonal corner cutting through water/land/storm
      if (dc !== 0 && dr !== 0) {
        if (!isWalkable(grid, curr.col + dc, curr.row, kind, blockedSet)) continue;
        if (!isWalkable(grid, curr.col, curr.row + dr, kind, blockedSet)) continue;
      }

      // Mild road preference for ground vehicles
      let terrainMultiplier = 1.0;
      if (kind === 'car' && grid[nr][nc] === 'road') terrainMultiplier = 0.72;
      if (kind === 'car' && grid[nr][nc] === 'pier') terrainMultiplier = 0.85;

      const tentativeG = curr.g + stepCost * terrainMultiplier;
      if (tentativeG < (gScore[nk] ?? Infinity)) {
        cameFrom[nk] = { col: curr.col, row: curr.row };
        gScore[nk] = tentativeG;
        const h = heuristic(nc, nr);
        const existing = open.find((o) => o.col === nc && o.row === nr);
        if (existing) {
          existing.g = tentativeG;
          existing.f = tentativeG + h;
        } else {
          open.push({ col: nc, row: nr, g: tentativeG, f: tentativeG + h });
        }
      }
    }
  }

  return [];
}

// Key mission cells
const CAR_ALPHA_START: GridPoint = { col: 2, row: 4 };
const CAR_ALPHA_PIER: GridPoint = { col: 15, row: 9 };
const CAR_BETA_LOOP: GridPoint[] = [
  { col: 4, row: 7 },
  { col: 26, row: 7 },
  { col: 26, row: 4 },
  { col: 4, row: 4 },
];
const SHIP_NEPTUNE_DOCK: GridPoint = { col: 15, row: 12 };
const SHIP_EAST_PORT: GridPoint = { col: 29, row: 13 };
const SHIP_TRITON_LOOP: GridPoint[] = [
  { col: 28, row: 16 },
  { col: 4, row: 16 },
  { col: 4, row: 13 },
  { col: 12, row: 13 },
];

export class SwarmMissionController {
  public grid: CellKind[][];
  public snapshot: MissionSnapshot;
  private blockedSet = new Set<string>();
  private carBetaGoalIdx = 1;
  private shipTritonGoalIdx = 1;
  private onEvent: (ev: SwarmEvent) => void;

  constructor(onEvent: (ev: SwarmEvent) => void) {
    this.onEvent = onEvent;
    this.grid = buildArenaGrid();

    const carAStart = cellToWorld(CAR_ALPHA_START.col, CAR_ALPHA_START.row);
    const carBStart = cellToWorld(CAR_BETA_LOOP[0].col, CAR_BETA_LOOP[0].row);
    const shipNStart = cellToWorld(SHIP_NEPTUNE_DOCK.col, SHIP_NEPTUNE_DOCK.row);
    const shipTStart = cellToWorld(SHIP_TRITON_LOOP[0].col, SHIP_TRITON_LOOP[0].row);

    this.snapshot = {
      state: 'IDLE',
      previousState: 'IDLE',
      estop: false,
      stormActive: false,
      ackTimer: 0,
      transferTimer: 0,
      handoffCount: 0,
      rerouteCount: 0,
      carAlpha: {
        id: 'CAR-ALPHA',
        kind: 'car',
        x: carAStart.x,
        z: carAStart.z,
        heading: 0,
        speed: 0,
        baseSpeed: 3.1,
        path: [],
        waypointIdx: 0,
        distanceTraveled: 0,
        lastAck: false,
      },
      carBeta: {
        id: 'CAR-BETA',
        kind: 'car',
        x: carBStart.x,
        z: carBStart.z,
        heading: 0,
        speed: 0,
        baseSpeed: 2.3,
        path: findPathAStar(this.grid, CAR_BETA_LOOP[0], CAR_BETA_LOOP[1], 'car'),
        waypointIdx: 1,
        distanceTraveled: 0,
        lastAck: true,
      },
      shipNeptune: {
        id: 'SHIP-NEPTUNE',
        kind: 'ship',
        x: shipNStart.x,
        z: shipNStart.z,
        heading: 0,
        speed: 0,
        baseSpeed: 2.6,
        path: [],
        waypointIdx: 0,
        distanceTraveled: 0,
        lastAck: false,
      },
      shipTriton: {
        id: 'SHIP-TRITON',
        kind: 'ship',
        x: shipTStart.x,
        z: shipTStart.z,
        heading: Math.PI,
        speed: 0,
        baseSpeed: 1.9,
        path: findPathAStar(this.grid, SHIP_TRITON_LOOP[0], SHIP_TRITON_LOOP[1], 'ship'),
        waypointIdx: 1,
        distanceTraveled: 0,
        lastAck: true,
      },
    };
  }

  public startMission() {
    if (this.snapshot.estop) {
      this.onEvent({ type: 'estop', message: 'Cannot start mission while E-Stop is latched. Clear stop first.' });
      return;
    }
    const carAStart = cellToWorld(CAR_ALPHA_START.col, CAR_ALPHA_START.row);
    const shipNStart = cellToWorld(SHIP_NEPTUNE_DOCK.col, SHIP_NEPTUNE_DOCK.row);

    this.snapshot.carAlpha.x = carAStart.x;
    this.snapshot.carAlpha.z = carAStart.z;
    this.snapshot.carAlpha.heading = 0;
    this.snapshot.carAlpha.lastAck = false;
    this.snapshot.carAlpha.path = findPathAStar(this.grid, CAR_ALPHA_START, CAR_ALPHA_PIER, 'car');
    this.snapshot.carAlpha.waypointIdx = 1;

    this.snapshot.shipNeptune.x = shipNStart.x;
    this.snapshot.shipNeptune.z = shipNStart.z;
    this.snapshot.shipNeptune.heading = 0;
    this.snapshot.shipNeptune.lastAck = false;
    this.snapshot.shipNeptune.path = [];
    this.snapshot.shipNeptune.waypointIdx = 0;

    this.snapshot.state = 'GO_TO_PIER';
    this.snapshot.previousState = 'GO_TO_PIER';
    this.onEvent({
      type: 'state',
      message: `A* route computed (${this.snapshot.carAlpha.path.length} cells). CAR-ALPHA dispatched to Portus Ostia pier.`,
      payload: { state: 'GO_TO_PIER', waypoints: this.snapshot.carAlpha.path.length },
    });
  }

  public triggerEstop() {
    if (this.snapshot.estop) return;
    this.snapshot.previousState = this.snapshot.state;
    this.snapshot.estop = true;
    this.snapshot.state = 'ESTOP';
    this.snapshot.carAlpha.speed = 0;
    this.snapshot.carBeta.speed = 0;
    this.snapshot.shipNeptune.speed = 0;
    this.snapshot.shipTriton.speed = 0;
    this.onEvent({
      type: 'estop',
      message: 'Emergency stop latched — all ground, maritime, and gantry velocities zeroed.',
      payload: { state: 'ESTOP' },
    });
  }

  public clearEstop() {
    if (!this.snapshot.estop) return;
    this.snapshot.estop = false;
    this.snapshot.state = this.snapshot.previousState === 'ESTOP' ? 'IDLE' : this.snapshot.previousState;
    this.onEvent({
      type: 'state',
      message: `E-stop cleared — resuming state ${this.snapshot.state}.`,
      payload: { state: this.snapshot.state },
    });
  }

  public toggleStorm(): boolean {
    this.snapshot.stormActive = !this.snapshot.stormActive;
    this.blockedSet.clear();
    if (this.snapshot.stormActive) {
      STORM_CELLS.forEach((c) => this.blockedSet.add(`${c.col},${c.row}`));
      this.snapshot.rerouteCount += 1;
      this.onEvent({
        type: 'link',
        message: 'Storm cell active in central basin. Recomputing A* maritime corridors.',
        payload: { storm: true, blockedCells: STORM_CELLS.length },
      });
    } else {
      this.onEvent({
        type: 'link',
        message: 'Sea basin cleared. Nominal direct A* shipping lane restored.',
        payload: { storm: false },
      });
    }

    // Recompute active maritime routes immediately
    if (this.snapshot.state === 'DELIVER') {
      const curr = worldToCell(this.snapshot.shipNeptune.x, this.snapshot.shipNeptune.z);
      const safePath = findPathAStar(this.grid, curr, SHIP_EAST_PORT, 'ship', this.blockedSet);
      if (safePath.length > 0) {
        this.snapshot.shipNeptune.path = safePath;
        this.snapshot.shipNeptune.waypointIdx = 1;
      }
    }
    const tritonCurr = worldToCell(this.snapshot.shipTriton.x, this.snapshot.shipTriton.z);
    const tritonGoal = SHIP_TRITON_LOOP[this.shipTritonGoalIdx];
    const tPath = findPathAStar(this.grid, tritonCurr, tritonGoal, 'ship', this.blockedSet);
    if (tPath.length > 0) {
      this.snapshot.shipTriton.path = tPath;
      this.snapshot.shipTriton.waypointIdx = 1;
    }

    return this.snapshot.stormActive;
  }

  public reset() {
    this.snapshot.estop = false;
    this.snapshot.stormActive = false;
    this.blockedSet.clear();
    this.snapshot.state = 'IDLE';
    this.snapshot.previousState = 'IDLE';
    this.snapshot.ackTimer = 0;
    this.snapshot.transferTimer = 0;

    const carAStart = cellToWorld(CAR_ALPHA_START.col, CAR_ALPHA_START.row);
    const shipNStart = cellToWorld(SHIP_NEPTUNE_DOCK.col, SHIP_NEPTUNE_DOCK.row);
    this.snapshot.carAlpha.x = carAStart.x;
    this.snapshot.carAlpha.z = carAStart.z;
    this.snapshot.carAlpha.heading = 0;
    this.snapshot.carAlpha.speed = 0;
    this.snapshot.carAlpha.path = [];
    this.snapshot.carAlpha.waypointIdx = 0;

    this.snapshot.shipNeptune.x = shipNStart.x;
    this.snapshot.shipNeptune.z = shipNStart.z;
    this.snapshot.shipNeptune.heading = 0;
    this.snapshot.shipNeptune.speed = 0;
    this.snapshot.shipNeptune.path = [];
    this.snapshot.shipNeptune.waypointIdx = 0;

    this.onEvent({ type: 'state', message: 'Simulation reset to standby at Portus Ostia.', payload: { state: 'IDLE' } });
  }

  private advanceAgent(agent: AgentState, dt: number): boolean {
    if (agent.path.length === 0 || agent.waypointIdx >= agent.path.length) {
      agent.speed = 0;
      return true;
    }
    const wp = cellToWorld(agent.path[agent.waypointIdx].col, agent.path[agent.waypointIdx].row);
    const dx = wp.x - agent.x;
    const dz = wp.z - agent.z;
    const dist = Math.hypot(dx, dz);

    if (dist < 0.08) {
      agent.waypointIdx += 1;
      if (agent.waypointIdx >= agent.path.length) {
        agent.speed = 0;
        return true;
      }
      return false;
    }

    const targetHeading = Math.atan2(dz, dx);
    const previousX = agent.x;
    const previousZ = agent.z;
    const dynamics = stepVehicleDynamics({
      kind: agent.kind,
      x: agent.x,
      z: agent.z,
      heading: agent.heading,
      speed: agent.speed,
      energyUsedWh: agent.energyUsedWh ?? 0,
    }, targetHeading, agent.baseSpeed, dt);
    agent.x = dynamics.x;
    agent.z = dynamics.z;
    agent.heading = dynamics.heading;
    agent.speed = dynamics.speed;
    agent.energyUsedWh = dynamics.energyUsedWh;
    agent.distanceTraveled += Math.hypot(agent.x - previousX, agent.z - previousZ);
    return false;
  }

  public step(rawDt: number) {
    const dt = Math.min(rawDt, 0.05);
    if (this.snapshot.estop) {
      this.snapshot.carAlpha.speed = 0;
      this.snapshot.carBeta.speed = 0;
      this.snapshot.shipNeptune.speed = 0;
      this.snapshot.shipTriton.speed = 0;
      return;
    }

    // Continuous patrol rover (CAR-BETA)
    if (this.advanceAgent(this.snapshot.carBeta, dt)) {
      const from = worldToCell(this.snapshot.carBeta.x, this.snapshot.carBeta.z);
      this.carBetaGoalIdx = (this.carBetaGoalIdx + 1) % CAR_BETA_LOOP.length;
      const to = CAR_BETA_LOOP[this.carBetaGoalIdx];
      this.snapshot.carBeta.path = findPathAStar(this.grid, from, to, 'car');
      this.snapshot.carBeta.waypointIdx = 1;
    }

    // Continuous patrol vessel (SHIP-TRITON)
    if (this.advanceAgent(this.snapshot.shipTriton, dt)) {
      const from = worldToCell(this.snapshot.shipTriton.x, this.snapshot.shipTriton.z);
      this.shipTritonGoalIdx = (this.shipTritonGoalIdx + 1) % SHIP_TRITON_LOOP.length;
      const to = SHIP_TRITON_LOOP[this.shipTritonGoalIdx];
      const path = findPathAStar(this.grid, from, to, 'ship', this.blockedSet);
      if (path.length > 0) {
        this.snapshot.shipTriton.path = path;
        this.snapshot.shipTriton.waypointIdx = 1;
      }
    }

    // Mission State Machine
    switch (this.snapshot.state) {
      case 'GO_TO_PIER': {
        const arrived = this.advanceAgent(this.snapshot.carAlpha, dt);
        if (arrived) {
          this.snapshot.state = 'WAIT_ACK';
          this.snapshot.ackTimer = 0.7;
          this.snapshot.carAlpha.lastAck = false;
          this.onEvent({
            type: 'link',
            message: 'CAR-ALPHA docked at Portus Ostia. Sending CARGO_READY beacon to SHIP-NEPTUNE.',
            payload: { ack: false, state: 'WAIT_ACK' },
          });
        }
        break;
      }
      case 'WAIT_ACK': {
        this.snapshot.ackTimer -= dt;
        if (this.snapshot.ackTimer <= 0) {
          this.snapshot.carAlpha.lastAck = true;
          this.snapshot.shipNeptune.lastAck = true;
          this.snapshot.state = 'TRANSFER';
          this.snapshot.transferTimer = 1.25;
          this.onEvent({
            type: 'link',
            message: 'ACK received from SHIP-NEPTUNE. Executing pier cargo transfer.',
            payload: { ack: true, state: 'TRANSFER' },
          });
        }
        break;
      }
      case 'TRANSFER': {
        this.snapshot.transferTimer -= dt;
        if (this.snapshot.transferTimer <= 0) {
          const shipPath = findPathAStar(
            this.grid,
            SHIP_NEPTUNE_DOCK,
            SHIP_EAST_PORT,
            'ship',
            this.blockedSet
          );
          this.snapshot.shipNeptune.path = shipPath;
          this.snapshot.shipNeptune.waypointIdx = 1;
          this.snapshot.state = 'DELIVER';
          this.onEvent({
            type: 'state',
            message: `Transfer complete. SHIP-NEPTUNE undocking on A* route (${shipPath.length} cells${this.snapshot.stormActive ? ', storm avoidance active' : ''}).`,
            payload: { state: 'DELIVER', waypoints: shipPath.length, storm: this.snapshot.stormActive },
          });
        }
        break;
      }
      case 'DELIVER': {
        const delivered = this.advanceAgent(this.snapshot.shipNeptune, dt);
        if (delivered) {
          this.snapshot.state = 'DONE';
          this.snapshot.handoffCount += 1;
          this.onEvent({
            type: 'state',
            message: `Cargo delivered to Eastern Sea Port. Mission #${this.snapshot.handoffCount} complete.`,
            payload: { state: 'DONE', handoffs: this.snapshot.handoffCount },
          });
        }
        break;
      }
      default:
        break;
    }
  }
}
