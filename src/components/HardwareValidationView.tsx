import { useMemo, useRef, useState } from 'react';
import { Activity, Radio, ShieldAlert, Waves, Zap } from 'lucide-react';
import { estimateStoppingDistance, stepVehicleDynamics, type VehicleDynamicsState, type VehicleKind } from '../sim/vehicleDynamics';
import { decodeEspNowFrame, encodeEspNowFrame, EspNowLinkMonitor } from '../hardware/espNowTelemetry';

const initialVehicle = (kind: VehicleKind): VehicleDynamicsState => ({
  kind, x: 0, z: 0, heading: 0, speed: 0, energyUsedWh: 0,
});

const toHex = (bytes: Uint8Array) => Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join(' ').toUpperCase();

export function HardwareValidationView() {
  const [kind, setKind] = useState<VehicleKind>('car');
  const [vehicle, setVehicle] = useState<VehicleDynamicsState>(() => initialVehicle('car'));
  const [targetSpeed, setTargetSpeed] = useState(1.4);
  const [targetHeading, setTargetHeading] = useState(45);
  const [frameHex, setFrameHex] = useState(() => toHex(encodeEspNowFrame('DRIVE', 1, 120, 118)));
  const [decodeMessage, setDecodeMessage] = useState('No frame inspected yet.');
  const [linkStatus, setLinkStatus] = useState('ESTOP · safe boot');
  const monitor = useRef(new EspNowLinkMonitor());
  const nextSequence = useRef(2);

  const decoded = useMemo(() => decodeEspNowFrame(frameHex), [frameHex]);
  const stoppingDistance = estimateStoppingDistance(vehicle.speed, kind === 'car' ? 2.4 : 0.9);

  const selectKind = (next: VehicleKind) => {
    setKind(next);
    setVehicle(initialVehicle(next));
    setTargetSpeed(next === 'car' ? 1.4 : 1.0);
  };

  const advance = () => {
    setVehicle((current) => {
      let next = current;
      const targetRadians = (targetHeading * Math.PI) / 180;
      for (let i = 0; i < 20; i++) {
        next = stepVehicleDynamics(next, targetRadians, targetSpeed, 0.05);
      }
      return next;
    });
  };

  const inspectFrame = () => {
    const result = monitor.current.ingest(frameHex, Date.now());
    if (!result.ok) {
      setDecodeMessage(`Rejected frame: ${result.reason}`);
    } else {
      setDecodeMessage(`${result.frame.command} · seq ${result.frame.sequence} · L ${result.frame.leftPwm} · R ${result.frame.rightPwm}`);
    }
    setLinkStatus(monitor.current.status(Date.now()).state);
  };

  const emergencyStopModel = () => {
    setTargetSpeed(0);
    setVehicle((current) => {
      let next = current;
      for (let i = 0; i < 20; i++) next = stepVehicleDynamics(next, next.heading, 0, 0.05);
      return next;
    });
  };

  return (
    <div className="lab-scroll h-full overflow-y-auto bg-[#070B12] p-4 text-slate-100 sm:p-6">
      <div className="mx-auto max-w-7xl space-y-5">
        <section className="border border-slate-800 bg-[#0B1220] p-5">
          <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-cyan-300">
            <Activity className="h-4 w-4" /> V2.3 · Physical AI bench
          </div>
          <h1 className="font-display text-2xl font-semibold">Vehicle Dynamics & Hardware-in-the-Loop</h1>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-400">
            A deterministic planar dynamics bench and an ESP-NOW packet inspection boundary. The browser does not connect to radio hardware;
            a serial/radio gateway and measured device telemetry are required for a real HIL session.
          </p>
        </section>

        <section className="grid gap-4 xl:grid-cols-[1.1fr_0.9fr]">
          <div className="border border-slate-800 bg-[#0B1220] p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-sm font-semibold"><Waves className="h-4 w-4 text-cyan-300" /> Planar vehicle model</div>
              <div className="flex gap-2">
                {(['car', 'ship'] as const).map((item) => (
                  <button key={item} onClick={() => selectKind(item)} className={`border px-3 py-1.5 text-xs uppercase ${kind === item ? 'border-cyan-400 bg-cyan-950 text-cyan-100' : 'border-slate-700 text-slate-400'}`}>{item}</button>
                ))}
              </div>
            </div>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <label className="text-xs text-slate-400">Target speed · {targetSpeed.toFixed(1)} m/s
                <input aria-label="Target speed" className="mt-2 w-full accent-cyan-400" type="range" min="0" max={kind === 'car' ? 3.1 : 2.6} step="0.1" value={targetSpeed} onChange={(event) => setTargetSpeed(Number(event.target.value))} />
              </label>
              <label className="text-xs text-slate-400">Target heading · {targetHeading}°
                <input aria-label="Target heading" className="mt-2 w-full accent-cyan-400" type="range" min="-180" max="180" step="5" value={targetHeading} onChange={(event) => setTargetHeading(Number(event.target.value))} />
              </label>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
              <Metric label="Speed" value={`${vehicle.speed.toFixed(2)} m/s`} />
              <Metric label="Heading" value={`${(vehicle.heading * 180 / Math.PI).toFixed(1)}°`} />
              <Metric label="Distance" value={`${Math.hypot(vehicle.x, vehicle.z).toFixed(2)} m`} />
              <Metric label="Energy" value={`${vehicle.energyUsedWh.toFixed(4)} Wh`} />
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <button onClick={advance} className="border border-cyan-500/60 bg-cyan-950/60 px-4 py-2 text-xs font-semibold text-cyan-100 hover:bg-cyan-900">Advance 1 second</button>
              <button onClick={emergencyStopModel} className="border border-rose-500/50 bg-rose-950/40 px-4 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-900"><ShieldAlert className="mr-1 inline h-3.5 w-3.5" /> Simulated brake</button>
              <button onClick={() => setVehicle(initialVehicle(kind))} className="border border-slate-700 px-4 py-2 text-xs text-slate-300 hover:border-slate-500">Reset model</button>
            </div>
            <p className="mt-3 text-[11px] leading-5 text-slate-500">
              Estimated stopping distance at current speed: {stoppingDistance.toFixed(3)} m. Model uses bounded acceleration, yaw rate, cubic drag and an illustrative energy estimate.
            </p>
          </div>

          <div className="border border-slate-800 bg-[#0B1220] p-4">
            <div className="flex items-center gap-2 text-sm font-semibold"><Radio className="h-4 w-4 text-cyan-300" /> ESP-NOW frame inspector</div>
            <p className="mt-2 text-xs leading-5 text-slate-500">10-byte V1 frame: magic, version, command, sequence, left/right signed PWM, CRC-16/CCITT-FALSE.</p>
            <label className="mt-4 block text-xs text-slate-400">Frame bytes (hex)
              <textarea value={frameHex} onChange={(event) => setFrameHex(event.target.value)} rows={3} spellCheck={false} className="mt-2 w-full resize-y border border-slate-700 bg-[#070B12] p-3 font-mono text-xs text-cyan-100 outline-none focus:border-cyan-500" />
            </label>
            <div className="mt-3 flex flex-wrap gap-2">
              <button onClick={inspectFrame} className="border border-cyan-500/60 bg-cyan-950/60 px-4 py-2 text-xs font-semibold text-cyan-100 hover:bg-cyan-900">Validate frame</button>
              <button onClick={() => setFrameHex(toHex(encodeEspNowFrame('ESTOP', nextSequence.current++ & 0xff, 0, 0)))} className="border border-rose-500/50 px-3 py-2 text-xs text-rose-200">Load E-stop example</button>
              <button onClick={() => setFrameHex(toHex(encodeEspNowFrame('CLEAR', nextSequence.current++ & 0xff, 0, 0)))} className="border border-slate-700 px-3 py-2 text-xs text-slate-300">Load clear example</button>
            </div>
            <div className="mt-4 border border-slate-800 bg-[#070B12] p-3">
              <div className="text-[10px] uppercase tracking-wider text-slate-500">Decoder result</div>
              <div className={`mt-1 font-mono text-sm ${decoded.ok ? 'text-emerald-300' : 'text-rose-300'}`}>{decoded.ok ? `${decoded.frame.command} · sequence ${decoded.frame.sequence} · CRC 0x${decoded.frame.crc.toString(16).padStart(4, '0')}` : `INVALID · ${decoded.reason}`}</div>
              <div className="mt-2 text-xs text-slate-400">Last ingest: {decodeMessage}</div>
              <div className="mt-1 text-xs text-slate-400">Link monitor: <span className="font-mono text-cyan-200">{linkStatus}</span></div>
            </div>
            <p className="mt-3 text-[11px] leading-5 text-amber-200/70">Monitor starts E-stop latched. This inspector validates bytes only; it does not transmit packets or prove a physical stop.</p>
          </div>
        </section>

        <section className="grid gap-4 lg:grid-cols-2">
          <div className="border border-slate-800 bg-[#0B1220] p-4">
            <div className="flex items-center gap-2 text-sm font-semibold"><Zap className="h-4 w-4 text-cyan-300" /> HIL integration contract</div>
            <ol className="mt-3 space-y-2 text-xs leading-5 text-slate-400">
              <li><b className="text-slate-200">1 · Device identity:</b> provision a unique node ID and expected MAC address per vehicle.</li>
              <li><b className="text-slate-200">2 · Gateway:</b> bridge ESP-NOW receiver diagnostics to a trusted USB serial or network gateway.</li>
              <li><b className="text-slate-200">3 · Evidence:</b> record raw frame, CRC result, sequence, receive timestamp, RSSI (if exposed), watchdog state and firmware version.</li>
              <li><b className="text-slate-200">4 · Isolation:</b> begin with motors disconnected; validate watchdog and E-stop electrically before controlled actuation.</li>
            </ol>
          </div>
          <div className="border border-amber-500/30 bg-amber-950/15 p-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-amber-200"><ShieldAlert className="h-4 w-4" /> Physical safety boundary</div>
            <p className="mt-2 text-xs leading-5 text-amber-100/75">
              Browser controls, CRC checks and software watchdogs are not safety-rated. Use a hardwired, normally-closed emergency-stop circuit that independently disables the motor-driver enable/power path.
              Bench-test with wheels and propellers removed or lifted, current-limited supplies, and an independent observer.
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return <div className="border border-slate-800 bg-[#070B12] p-3"><div className="text-[10px] uppercase tracking-wider text-slate-500">{label}</div><div className="mt-1 font-mono text-sm font-semibold text-slate-100">{value}</div></div>;
}
