import { useMemo, useState } from 'react';
import { Activity, ClipboardCheck, Download, ShieldAlert, Workflow } from 'lucide-react';
import type { TelemetryEntry } from '../data/irideData';

interface MissionValidationViewProps {
  logs: TelemetryEntry[];
  estop: boolean;
}

type GateStatus = 'Software model' | 'Hardware pending' | 'Evidence required';

const VALIDATION_GATES: Array<{ id: string; area: string; criterion: string; status: GateStatus; evidence: string }> = [
  { id: 'SIM-01', area: 'Navigation', criterion: 'Ground and marine agents remain in their assigned traversable regions.', status: 'Software model', evidence: 'Exercise A* routes across land/water boundaries; capture route and obstacle snapshots.' },
  { id: 'SIM-02', area: 'Fault handling', criterion: 'Storm obstacles trigger a route re-plan and mission state remains observable.', status: 'Software model', evidence: 'Record pre/post storm paths, reroute counter and state transitions.' },
  { id: 'SIM-03', area: 'Mission handoff', criterion: 'Acknowledgement gates the WAIT_ACK → TRANSFER transition.', status: 'Software model', evidence: 'Capture the acknowledgement event and the ordered mission-state log.' },
  { id: 'SAFE-01', area: 'Emergency stop', criterion: 'E-stop latches and motion is inhibited until an explicit clear action.', status: 'Evidence required', evidence: 'Run repeated E-stop/clear cycles; verify every actuator output with an independent measurement.' },
  { id: 'LINK-01', area: 'ESP-NOW link', criterion: 'CRC, sequence and watchdog behaviour reject invalid or stale commands.', status: 'Hardware pending', evidence: 'Bench-test packet corruption, replay, link loss and watchdog timeout with motors disconnected.' },
  { id: 'HW-01', area: 'Actuation', criterion: 'Motor driver, power path and thermal limits remain within component ratings.', status: 'Hardware pending', evidence: 'Measure current, voltage, driver temperature and stop distance under controlled loads.' },
  { id: 'VISION-01', area: 'Vision tracking', criterion: 'Camera detections are calibrated against a known ground-truth target grid.', status: 'Hardware pending', evidence: 'Report calibration error, missed detections, frame rate and lighting conditions.' },
  { id: 'SAR-01', area: 'Sensor realism', criterion: 'Illustrative SAR overlay is not represented as calibrated radar data.', status: 'Evidence required', evidence: 'Keep the simulation label visible; use calibrated sensor products only after independent validation.' },
];

function downloadJson(filename: string, value: unknown) {
  const blob = new Blob([JSON.stringify(value, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

export function MissionValidationView({ logs, estop }: MissionValidationViewProps) {
  const [showAllEvents, setShowAllEvents] = useState(false);
  const summary = useMemo(() => {
    const counts = logs.reduce<Record<string, number>>((acc, event) => {
      acc[event.type] = (acc[event.type] ?? 0) + 1;
      return acc;
    }, {});
    const latest = logs[0];
    const timestampsValid = logs.every((event) => Number.isFinite(Date.parse(event.ts)));
    const malformed = logs.filter((event) => !event.ts || !event.schema || !event.type || !event.message).length;
    return { counts, latest, timestampsValid, malformed, total: logs.length };
  }, [logs]);

  const report = {
    report: 'IRIDE Mission Validation Snapshot',
    generated_at: new Date().toISOString(),
    classification: 'Software simulation evidence only; not flight, orbital, RF or hardware certification.',
    system_state: estop ? 'ESTOP_LATCHED' : 'NOT_LATCHED',
    telemetry_summary: {
      total_events: summary.total,
      counts_by_type: summary.counts,
      timestamps_valid: summary.timestampsValid,
      malformed_events: summary.malformed,
      latest_event: summary.latest ?? null,
    },
    validation_gates: VALIDATION_GATES,
    telemetry_events: logs,
  };

  const visibleLogs = showAllEvents ? logs : logs.slice(0, 12);

  return (
    <div className="lab-scroll h-full overflow-y-auto bg-[#070B12] p-4 text-slate-100 sm:p-6">
      <div className="mx-auto max-w-7xl space-y-5">
        <section className="flex flex-col gap-4 border border-slate-800 bg-[#0B1220] p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-cyan-300">
              <ClipboardCheck className="h-4 w-4" /> Engineering assurance
            </div>
            <h1 className="font-display text-2xl font-semibold">Mission Validation Workspace</h1>
            <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-400">
              Evidence-led review of simulation behaviour, telemetry quality and outstanding physical test gates.
              A software pass is not a hardware or aerospace qualification.
            </p>
          </div>
          <button
            onClick={() => downloadJson('iride-validation-snapshot.json', report)}
            className="inline-flex shrink-0 items-center justify-center gap-2 border border-cyan-500/50 bg-cyan-950/50 px-4 py-2.5 text-sm font-semibold text-cyan-100 transition hover:bg-cyan-900/60"
          >
            <Download className="h-4 w-4" /> Export audit JSON
          </button>
        </section>

        <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Metric label="Telemetry events" value={String(summary.total)} detail="Current in-memory session" icon={<Activity className="h-4 w-4" />} />
          <Metric label="Timestamp check" value={summary.timestampsValid ? 'PASS' : 'REVIEW'} detail="Parseable ISO timestamps" />
          <Metric label="Malformed events" value={String(summary.malformed)} detail="Required fields missing" />
          <Metric label="Safety latch" value={estop ? 'ENGAGED' : 'CLEAR'} detail="Current UI / simulation state" icon={<ShieldAlert className="h-4 w-4" />} />
        </section>

        <section className="grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
          <div className="border border-slate-800 bg-[#0B1220]">
            <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
              <div className="flex items-center gap-2 text-sm font-semibold"><Workflow className="h-4 w-4 text-cyan-300" /> Verification gates</div>
              <span className="text-[11px] text-slate-500">{VALIDATION_GATES.length} review items</span>
            </div>
            <div className="divide-y divide-slate-800">
              {VALIDATION_GATES.map((gate) => (
                <div key={gate.id} className="grid gap-2 px-4 py-3 sm:grid-cols-[76px_1fr_auto] sm:items-start">
                  <span className="font-mono text-xs text-cyan-300">{gate.id}</span>
                  <div>
                    <div className="text-sm font-medium text-slate-200">{gate.area} — {gate.criterion}</div>
                    <p className="mt-1 text-xs leading-5 text-slate-500">Evidence: {gate.evidence}</p>
                  </div>
                  <GateBadge status={gate.status} />
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-4">
            <div className="border border-amber-500/30 bg-amber-950/20 p-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-amber-200"><ShieldAlert className="h-4 w-4" /> Safety boundary</div>
              <p className="mt-2 text-xs leading-5 text-amber-100/75">
                The browser E-stop is a simulation/UI control. It is not a certified safety circuit and cannot replace a physical, fail-safe power isolation path.
              </p>
            </div>
            <div className="border border-slate-800 bg-[#0B1220] p-4">
              <h2 className="text-sm font-semibold">Telemetry distribution</h2>
              <div className="mt-3 space-y-2">
                {(['state', 'pose', 'link', 'estop', 'sensor'] as const).map((type) => (
                  <div key={type} className="flex items-center justify-between text-xs">
                    <span className="uppercase tracking-wider text-slate-400">{type}</span>
                    <span className="font-mono text-slate-200">{summary.counts[type] ?? 0}</span>
                  </div>
                ))}
              </div>
              <p className="mt-3 border-t border-slate-800 pt-3 text-[11px] leading-5 text-slate-500">
                Counts describe this browser session only. They are not packet captures or measured radio-link statistics.
              </p>
            </div>
          </div>
        </section>

        <section className="border border-slate-800 bg-[#0B1220]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 px-4 py-3">
            <div>
              <h2 className="text-sm font-semibold">Live event evidence</h2>
              <p className="mt-1 text-xs text-slate-500">Newest events first · {summary.total} retained</p>
            </div>
            <button onClick={() => setShowAllEvents((value) => !value)} className="border border-slate-700 px-3 py-1.5 text-xs text-slate-300 hover:border-cyan-500">
              {showAllEvents ? 'Show latest 12' : 'Show all events'}
            </button>
          </div>
          {visibleLogs.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-slate-500">No telemetry events recorded in this session yet. Start a mission in the 3D Lab to populate this view.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] text-left text-xs">
                <thead className="bg-slate-900/70 text-[10px] uppercase tracking-wider text-slate-500">
                  <tr><th className="px-4 py-2">Timestamp</th><th className="px-4 py-2">Source</th><th className="px-4 py-2">Type</th><th className="px-4 py-2">Event</th></tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {visibleLogs.map((event, index) => (
                    <tr key={event.ts + event.type + index} className="align-top">
                      <td className="whitespace-nowrap px-4 py-2 font-mono text-slate-500">{event.ts}</td>
                      <td className="px-4 py-2 text-slate-400">{event.src}</td>
                      <td className="px-4 py-2 text-cyan-300">{event.type}</td>
                      <td className="px-4 py-2 text-slate-300">{event.message}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

function Metric({ label, value, detail, icon }: { label: string; value: string; detail: string; icon?: React.ReactNode }) {
  return (
    <div className="border border-slate-800 bg-[#0B1220] p-4">
      <div className="flex items-center justify-between text-xs text-slate-500"><span>{label}</span>{icon}</div>
      <div className="mt-2 font-mono text-2xl font-semibold text-slate-100">{value}</div>
      <div className="mt-1 text-[11px] text-slate-500">{detail}</div>
    </div>
  );
}

function GateBadge({ status }: { status: GateStatus }) {
  const styles: Record<GateStatus, string> = {
    'Software model': 'border-cyan-500/30 bg-cyan-950/40 text-cyan-300',
    'Hardware pending': 'border-amber-500/30 bg-amber-950/40 text-amber-300',
    'Evidence required': 'border-rose-500/30 bg-rose-950/40 text-rose-300',
  };
  return <span className={`inline-flex whitespace-nowrap border px-2 py-1 text-[10px] font-semibold ${styles[status]}`}>{status}</span>;
}
