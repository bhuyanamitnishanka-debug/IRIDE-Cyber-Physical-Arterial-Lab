import test from 'node:test';
import assert from 'node:assert/strict';
import { estimateStoppingDistance, stepVehicleDynamics } from '../src/sim/vehicleDynamics';
import { crc16CcittFalse, decodeEspNowFrame, encodeEspNowFrame, EspNowLinkMonitor, isForwardSequence } from '../src/hardware/espNowTelemetry';

test('car acceleration is bounded by the configured physical model', () => {
  const next = stepVehicleDynamics({ kind: 'car', x: 0, z: 0, heading: 0, speed: 0, energyUsedWh: 0 }, 0, 3.1, 0.05);
  assert.ok(next.speed > 0);
  assert.ok(next.speed <= 1.8 * 0.05 + 1e-9);
  assert.ok(next.x > 0);
});

test('ship yaw response is slower and yaw-rate limited', () => {
  const next = stepVehicleDynamics({ kind: 'ship', x: 0, z: 0, heading: 0, speed: 1, energyUsedWh: 0 }, Math.PI / 2, 1, 0.05);
  assert.ok(next.heading > 0);
  assert.ok(next.heading <= 0.72 * 0.05 + 1e-9);
  assert.ok(next.z > 0);
});

test('energy estimate accumulates and zero-time step is unchanged', () => {
  const initial = { kind: 'car' as const, x: 0, z: 0, heading: 0, speed: 1, energyUsedWh: 0.1 };
  const unchanged = stepVehicleDynamics(initial, 0, 1, 0);
  assert.deepEqual(unchanged, initial);
  const next = stepVehicleDynamics(initial, 0, 1, 0.1);
  assert.ok(next.energyUsedWh > initial.energyUsedWh);
});

test('dynamics rejects invalid integration intervals', () => {
  const initial = { kind: 'car' as const, x: 0, z: 0, heading: 0, speed: 0, energyUsedWh: 0 };
  assert.throws(() => stepVehicleDynamics(initial, 0, 1, 0.3), RangeError);
  assert.throws(() => stepVehicleDynamics(initial, 0, 1, -0.01), RangeError);
});

test('stopping distance follows v squared over twice braking acceleration', () => {
  assert.equal(estimateStoppingDistance(2, 2), 1);
  assert.throws(() => estimateStoppingDistance(1, 0), RangeError);
});

test('CRC-16/CCITT-FALSE matches the standard check vector', () => {
  assert.equal(crc16CcittFalse(new TextEncoder().encode('123456789')), 0x29b1);
});

test('ESP-NOW 10-byte frame encodes and decodes signed PWM with CRC16', () => {
  const bytes = encodeEspNowFrame('DRIVE', 42, -120, 200);
  assert.equal(bytes.length, 10);
  const decoded = decodeEspNowFrame(bytes);
  assert.equal(decoded.ok, true);
  if (decoded.ok) {
    assert.equal(decoded.frame.command, 'DRIVE');
    assert.equal(decoded.frame.sequence, 42);
    assert.equal(decoded.frame.leftPwm, -120);
    assert.equal(decoded.frame.rightPwm, 200);
  }
});

test('ESP-NOW decoder rejects corrupted CRC and malformed hex', () => {
  const bytes = encodeEspNowFrame('DRIVE', 1, 10, 10);
  bytes[4] ^= 0x01;
  const corrupt = decodeEspNowFrame(bytes);
  assert.equal(corrupt.ok, false);
  if (!corrupt.ok) assert.equal(corrupt.reason, 'CRC');
  const malformed = decodeEspNowFrame('A5 01 XZ');
  assert.equal(malformed.ok, false);
});

test('sequence guard handles wrap and rejects duplicates/stale frames', () => {
  assert.equal(isForwardSequence(null, 255), true);
  assert.equal(isForwardSequence(255, 0), true);
  assert.equal(isForwardSequence(10, 10), false);
  assert.equal(isForwardSequence(10, 9), false);
});

test('link monitor boots safe, accepts clear, then times out to STALE', () => {
  const monitor = new EspNowLinkMonitor();
  assert.equal(monitor.status(0).state, 'ESTOP');
  assert.equal(monitor.ingest(encodeEspNowFrame('CLEAR', 1), 100).ok, true);
  assert.equal(monitor.status(200).state, 'HEALTHY');
  assert.equal(monitor.status(601).state, 'STALE');
});

test('link monitor latches E-stop and rejects replayed sequences', () => {
  const monitor = new EspNowLinkMonitor();
  assert.equal(monitor.ingest(encodeEspNowFrame('CLEAR', 1), 100).ok, true);
  assert.equal(monitor.ingest(encodeEspNowFrame('ESTOP', 2), 120).ok, true);
  assert.equal(monitor.status(121).state, 'ESTOP');
  const replay = monitor.ingest(encodeEspNowFrame('DRIVE', 2, 100, 100), 130);
  assert.equal(replay.ok, false);
});
