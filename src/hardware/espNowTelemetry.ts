export const ESP_NOW_FRAME_BYTES = 10;
export const ESP_NOW_MAGIC = 0xa5;
export const ESP_NOW_VERSION = 0x01;
export const ESP_NOW_WATCHDOG_MS = 500;

export type EspNowCommand = 'DRIVE' | 'ESTOP' | 'CLEAR';

export interface EspNowFrame {
  command: EspNowCommand;
  sequence: number;
  leftPwm: number;
  rightPwm: number;
  crc: number;
}

export type FrameDecodeResult =
  | { ok: true; frame: EspNowFrame }
  | { ok: false; reason: 'LENGTH' | 'MAGIC' | 'VERSION' | 'COMMAND' | 'CRC' | 'HEX' };

export function crc16CcittFalse(bytes: Uint8Array): number {
  let crc = 0xffff;
  for (const byte of bytes) {
    crc ^= byte << 8;
    for (let bit = 0; bit < 8; bit++) {
      crc = (crc & 0x8000) !== 0 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc;
}

function readI16LE(bytes: Uint8Array, offset: number): number {
  const value = bytes[offset] | (bytes[offset + 1] << 8);
  return value & 0x8000 ? value - 0x10000 : value;
}

function writeI16LE(bytes: Uint8Array, offset: number, value: number): void {
  const clamped = Math.max(-255, Math.min(255, Math.trunc(value)));
  const encoded = clamped < 0 ? clamped + 0x10000 : clamped;
  bytes[offset] = encoded & 0xff;
  bytes[offset + 1] = (encoded >> 8) & 0xff;
}

const COMMANDS: Record<number, EspNowCommand> = { 0x01: 'DRIVE', 0x02: 'ESTOP', 0x03: 'CLEAR' };
const COMMAND_CODES: Record<EspNowCommand, number> = { DRIVE: 0x01, ESTOP: 0x02, CLEAR: 0x03 };

export function encodeEspNowFrame(
  command: EspNowCommand,
  sequence: number,
  leftPwm = 0,
  rightPwm = 0,
): Uint8Array {
  if (!Number.isInteger(sequence) || sequence < 0 || sequence > 255) throw new RangeError('Sequence must be an integer from 0 to 255.');
  const bytes = new Uint8Array(ESP_NOW_FRAME_BYTES);
  bytes[0] = ESP_NOW_MAGIC;
  bytes[1] = ESP_NOW_VERSION;
  bytes[2] = COMMAND_CODES[command];
  bytes[3] = sequence;
  writeI16LE(bytes, 4, leftPwm);
  writeI16LE(bytes, 6, rightPwm);
  const crc = crc16CcittFalse(bytes.subarray(0, 8));
  bytes[8] = crc & 0xff;
  bytes[9] = (crc >> 8) & 0xff;
  return bytes;
}

export function decodeEspNowFrame(input: Uint8Array | string): FrameDecodeResult {
  let bytes: Uint8Array;
  if (typeof input === 'string') {
    const normalized = input.replace(/0x/gi, '').replace(/[\s,:-]/g, '');
    if (!/^[0-9a-f]*$/i.test(normalized) || normalized.length % 2 !== 0) return { ok: false, reason: 'HEX' };
    bytes = new Uint8Array(normalized.match(/.{2}/g)?.map((pair) => Number.parseInt(pair, 16)) ?? []);
  } else {
    bytes = input;
  }
  if (bytes.length !== ESP_NOW_FRAME_BYTES) return { ok: false, reason: 'LENGTH' };
  if (bytes[0] !== ESP_NOW_MAGIC) return { ok: false, reason: 'MAGIC' };
  if (bytes[1] !== ESP_NOW_VERSION) return { ok: false, reason: 'VERSION' };
  const command = COMMANDS[bytes[2]];
  if (!command) return { ok: false, reason: 'COMMAND' };
  const receivedCrc = bytes[8] | (bytes[9] << 8);
  if (crc16CcittFalse(bytes.subarray(0, 8)) !== receivedCrc) return { ok: false, reason: 'CRC' };
  return {
    ok: true,
    frame: { command, sequence: bytes[3], leftPwm: readI16LE(bytes, 4), rightPwm: readI16LE(bytes, 6), crc: receivedCrc },
  };
}

/** Accept forward modulo-256 sequence steps only; reject duplicate and stale frames. */
export function isForwardSequence(previous: number | null, next: number): boolean {
  if (previous === null) return true;
  const delta = (next - previous + 256) % 256;
  return delta > 0 && delta < 128;
}

export type LinkState = 'DISCONNECTED' | 'HEALTHY' | 'STALE' | 'ESTOP';

export class EspNowLinkMonitor {
  private lastValidRxMs: number | null = null;
  private lastSequence: number | null = null;
  private estopLatched = true;

  public ingest(input: Uint8Array | string, nowMs: number): FrameDecodeResult {
    const decoded = decodeEspNowFrame(input);
    if (!decoded.ok) return decoded;
    if (!Number.isFinite(nowMs) || nowMs < 0) return { ok: false, reason: 'HEX' };
    if (!isForwardSequence(this.lastSequence, decoded.frame.sequence)) return { ok: false, reason: 'COMMAND' };
    this.lastSequence = decoded.frame.sequence;
    this.lastValidRxMs = nowMs;
    if (decoded.frame.command === 'ESTOP') this.estopLatched = true;
    if (decoded.frame.command === 'CLEAR') this.estopLatched = false;
    return decoded;
  }

  public status(nowMs: number): { state: LinkState; ageMs: number | null; estopLatched: boolean } {
    const ageMs = this.lastValidRxMs === null ? null : Math.max(0, nowMs - this.lastValidRxMs);
    if (this.estopLatched) return { state: 'ESTOP', ageMs, estopLatched: true };
    if (ageMs === null) return { state: 'DISCONNECTED', ageMs, estopLatched: false };
    if (ageMs > ESP_NOW_WATCHDOG_MS) return { state: 'STALE', ageMs, estopLatched: false };
    return { state: 'HEALTHY', ageMs, estopLatched: false };
  }
}
