export type VehicleKind = 'car' | 'ship';

export interface VehicleDynamicsState {
  kind: VehicleKind;
  x: number;
  z: number;
  heading: number;
  speed: number;
  energyUsedWh: number;
}

export interface VehicleDynamicsConfig {
  massKg: number;
  maxSpeedMps: number;
  maxAccelerationMps2: number;
  maxBrakingMps2: number;
  maxYawRateRadS: number;
  yawGain: number;
  dragCoefficient: number;
  idlePowerW: number;
  propulsionEfficiency: number;
}

export const VEHICLE_CONFIG: Record<VehicleKind, VehicleDynamicsConfig> = {
  car: {
    massKg: 2.2,
    maxSpeedMps: 3.1,
    maxAccelerationMps2: 1.8,
    maxBrakingMps2: 2.4,
    maxYawRateRadS: 1.9,
    yawGain: 3.2,
    dragCoefficient: 0.22,
    idlePowerW: 2.5,
    propulsionEfficiency: 0.68,
  },
  ship: {
    massKg: 3.4,
    maxSpeedMps: 2.6,
    maxAccelerationMps2: 0.75,
    maxBrakingMps2: 0.9,
    maxYawRateRadS: 0.72,
    yawGain: 1.4,
    dragCoefficient: 0.48,
    idlePowerW: 4.0,
    propulsionEfficiency: 0.42,
  },
};

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

function wrapAngle(angle: number): number {
  let wrapped = angle;
  while (wrapped > Math.PI) wrapped -= Math.PI * 2;
  while (wrapped < -Math.PI) wrapped += Math.PI * 2;
  return wrapped;
}

/**
 * Educational planar vehicle model: bounded longitudinal acceleration,
 * yaw-rate-limited heading response, cubic speed drag and energy integration.
 * Parameters are illustrative and must be identified from bench measurements.
 */
export function stepVehicleDynamics(
  state: VehicleDynamicsState,
  targetHeading: number,
  targetSpeedMps: number,
  dtSeconds: number,
): VehicleDynamicsState {
  if (![state.x, state.z, state.heading, state.speed, state.energyUsedWh, targetHeading, targetSpeedMps, dtSeconds].every(Number.isFinite)) {
    throw new Error('Vehicle dynamics inputs must be finite numbers.');
  }
  if (dtSeconds < 0 || dtSeconds > 0.25) {
    throw new RangeError('dtSeconds must be between 0 and 0.25 seconds.');
  }
  if (dtSeconds === 0) return { ...state };

  const config = VEHICLE_CONFIG[state.kind];
  const targetSpeed = clamp(targetSpeedMps, 0, config.maxSpeedMps);
  const speedError = targetSpeed - Math.max(0, state.speed);
  const accelLimit = speedError >= 0 ? config.maxAccelerationMps2 : config.maxBrakingMps2;
  const acceleration = clamp(speedError / dtSeconds, -config.maxBrakingMps2, config.maxAccelerationMps2);
  const nextSpeed = clamp(state.speed + clamp(acceleration, -accelLimit, accelLimit) * dtSeconds, 0, config.maxSpeedMps);
  const meanSpeed = (Math.max(0, state.speed) + nextSpeed) / 2;

  const headingError = wrapAngle(targetHeading - state.heading);
  const yawRate = clamp(headingError * config.yawGain, -config.maxYawRateRadS, config.maxYawRateRadS);
  const nextHeading = wrapAngle(state.heading + yawRate * dtSeconds);
  const distance = meanSpeed * dtSeconds;
  const nextX = state.x + Math.cos(nextHeading) * distance;
  const nextZ = state.z + Math.sin(nextHeading) * distance;

  const dragPowerW = config.dragCoefficient * meanSpeed ** 3;
  const accelerationPowerW = Math.max(0, acceleration) * config.massKg * meanSpeed / config.propulsionEfficiency;
  const powerW = config.idlePowerW + dragPowerW + accelerationPowerW;
  const energyUsedWh = state.energyUsedWh + (powerW * dtSeconds) / 3600;

  return { ...state, x: nextX, z: nextZ, heading: nextHeading, speed: nextSpeed, energyUsedWh };
}

export function estimateStoppingDistance(speedMps: number, brakingMps2: number): number {
  if (!Number.isFinite(speedMps) || !Number.isFinite(brakingMps2) || speedMps < 0 || brakingMps2 <= 0) {
    throw new RangeError('Speed must be non-negative and braking acceleration must be positive.');
  }
  return (speedMps * speedMps) / (2 * brakingMps2);
}
