import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildArenaGrid,
  findPathAStar,
  cellToWorld,
  worldToCell,
  SwarmMissionController,
  type GridPoint,
} from '../src/sim/swarmAi';

function isAdjacent(a: GridPoint, b: GridPoint): boolean {
  const dx = Math.abs(a.col - b.col);
  const dy = Math.abs(a.row - b.row);
  return Math.max(dx, dy) === 1 && (dx !== 0 || dy !== 0);
}

test('grid/world conversion round-trips cell centres', () => {
  for (const point of [{ col: 0, row: 0 }, { col: 15, row: 9 }, { col: 31, row: 19 }]) {
    const world = cellToWorld(point.col, point.row);
    assert.deepEqual(worldToCell(world.x, world.z), point);
  }
});

test('car route stays on land/road/pier and is continuous', () => {
  const grid = buildArenaGrid();
  const path = findPathAStar(grid, { col: 2, row: 4 }, { col: 15, row: 9 }, 'car');
  assert.ok(path.length > 1, 'expected a route to the pier');
  for (let i = 0; i < path.length; i++) {
    const { col, row } = path[i];
    assert.ok(row < 10 || (row === 10 && (col === 15 || col === 16)));
    if (i > 0) assert.ok(isAdjacent(path[i - 1], path[i]), 'path contains a non-adjacent jump');
  }
});

test('ship route stays in water and avoids blocked storm cells', () => {
  const grid = buildArenaGrid();
  const blocked = new Set(['21,13', '22,13', '21,14', '22,14']);
  const path = findPathAStar(grid, { col: 15, row: 12 }, { col: 29, row: 13 }, 'ship', blocked);
  assert.ok(path.length > 1, 'expected a safe maritime route');
  for (const point of path) {
    assert.ok(point.row >= 12, 'ship entered land or pier cells');
    assert.ok(!blocked.has(`${point.col},${point.row}`), 'ship entered a blocked cell');
  }
});

test('A* rejects invalid, blocked and cross-medium endpoints', () => {
  const grid = buildArenaGrid();
  assert.deepEqual(findPathAStar(grid, { col: -1, row: 4 }, { col: 15, row: 9 }, 'car'), []);
  assert.deepEqual(findPathAStar(grid, { col: 2, row: 4 }, { col: 29, row: 13 }, 'car'), []);
  assert.deepEqual(findPathAStar(grid, { col: 15, row: 12 }, { col: 2, row: 4 }, 'ship'), []);
  assert.deepEqual(findPathAStar(grid, { col: 15, row: 12 }, { col: 29, row: 13 }, 'ship', new Set(['29,13'])), []);
});

test('A* returns the single cell when start equals a valid goal', () => {
  const point = { col: 5, row: 4 };
  assert.deepEqual(findPathAStar(buildArenaGrid(), point, point, 'car'), [point]);
});

test('mission controller latches E-stop and blocks mission start until cleared', () => {
  const events: string[] = [];
  const controller = new SwarmMissionController((event) => events.push(event.type));
  controller.startMission();
  assert.equal(controller.snapshot.state, 'GO_TO_PIER');
  controller.triggerEstop();
  assert.equal(controller.snapshot.estop, true);
  assert.equal(controller.snapshot.state, 'ESTOP');
  controller.startMission();
  assert.equal(controller.snapshot.state, 'ESTOP');
  controller.clearEstop();
  assert.equal(controller.snapshot.estop, false);
  assert.equal(controller.snapshot.state, 'GO_TO_PIER');
  assert.ok(events.includes('estop'));
});
