import { useState } from 'react';
import { Download } from 'lucide-react';
import {
  ARENA_CIVIL_SPECS,
  CONSTELLATION_FLEETS,
  ENGINEERING_ARTIFACTS,
  IRIDE_SPECS,
  MASTER_BOM_ROWS,
  MULTI_AI_WORKFLOW,
  V2_SPRINT_PLAN,
  VERIFICATION_ROWS,
  type ConstellationFleet,
  type VerificationItem,
} from '../data/irideData';

type DispenserStep = 1 | 2 | 3;

const STEP_META: Record<
  DispenserStep,
  { label: string; title: string; detail: string }
> = {
  1: {
    label: 'Step 1 · Exploded Parts',
    title: 'Dual-Dispenser Sub-Assemblies',
    detail:
      'Separated view of the AVUM+ upper-stage adapter, lower Vespa+R compartment housing SAT-6, SSMS modular deck, radial SAT-2 through SAT-5 mounts, and top SAT-1 payload.',
  },
  2: {
    label: 'Step 2 · Assembly Sequence',
    title: 'Two-Tier Stacking Integration',
    detail:
      'SAT-6 integrates beneath the Vespa+R protective shell first. The SSMS deck mates atop the fairing interface, followed by the four radial satellites and upper cap payload.',
  },
  3: {
    label: 'Step 3 · Flight Stack',
    title: 'Launch-Ready VV31 Configuration',
    detail:
      'Compact launch configuration flown on Vega-C flight VV31 (2026-12-28). Conceptual layout only — verify exact mechanical tolerances against official Avio/ESA manuals.',
  },
};

function verificationTextClass(status: VerificationItem['status']) {
  if (status === 'Verified') return 'text-emerald-400';
  if (status === 'Press Report') return 'text-cyan-400';
  return 'text-amber-400';
}

function fleetStatusClass(status: ConstellationFleet['status']) {
  if (status === 'Operational') return 'text-emerald-400';
  if (status === 'In Deployment') return 'text-cyan-400';
  return 'text-slate-400';
}

function DispenserSchematic({ step }: { step: DispenserStep }) {
  // Offsets shift smoothly by assembly step (conceptual SVG coordinates)
  const sat1Y = step === 1 ? 18 : step === 2 ? 38 : 54;
  const radialSpread = step === 1 ? 36 : step === 2 ? 16 : 0;
  const radialY = step === 1 ? 74 : step === 2 ? 84 : 92;
  const ssmsY = step === 1 ? 148 : step === 2 ? 146 : 144;
  const vespaY = step === 1 ? 196 : step === 2 ? 184 : 172;
  const sat6Y = step === 1 ? 216 : step === 2 ? 198 : 184;
  const avumY = step === 1 ? 270 : step === 2 ? 256 : 244;

  return (
    <svg
      viewBox="0 0 680 330"
      className="h-auto w-full border border-slate-800 bg-[#070B12]"
      role="img"
      aria-label="Conceptual Vega-C VV31 dual-dispenser schematic"
    >
      {/* Subtle blueprint grid */}
      <defs>
        <pattern id="bp-grid" width="24" height="24" patternUnits="userSpaceOnUse">
          <path
            d="M 24 0 L 0 0 0 24"
            fill="none"
            stroke="#1E293B"
            strokeWidth="0.6"
          />
        </pattern>
      </defs>
      <rect width="680" height="330" fill="url(#bp-grid)" />

      {/* Center vertical reference axis */}
      <line
        x1="340"
        y1="14"
        x2="340"
        y2="318"
        stroke="#334155"
        strokeWidth="1"
        strokeDasharray="4 4"
      />

      {/* Assembly direction arrows for Step 2 */}
      {step === 2 && (
        <g stroke="#22D3EE" strokeWidth="1.2" fill="none" opacity="0.8">
          <line x1="210" y1="54" x2="210" y2="112" />
          <polyline points="205,105 210,113 215,105" />
          <line x1="470" y1="168" x2="470" y2="232" />
          <polyline points="465,225 470,233 475,225" />
        </g>
      )}

      {/* SAT-1 Top Payload */}
      <g
        transform={`translate(340, ${sat1Y})`}
        className="transition-transform duration-500 ease-out"
      >
        <rect
          x="-28"
          y="0"
          width="56"
          height="32"
          fill="#1E293B"
          stroke="#F59E0B"
          strokeWidth="1.6"
        />
        <rect x="-18" y="8" width="36" height="16" fill="#0F172A" stroke="#FBBF24" strokeWidth="0.8" />
        <text x="0" y="20" textAnchor="middle" fill="#FDE68A" fontSize="9" fontFamily="JetBrains Mono, monospace">
          SAT-1
        </text>
        <line x1="28" y1="16" x2="118" y2="16" stroke="#475569" strokeWidth="1" />
        <text x="124" y="19" fill="#CBD5E1" fontSize="10" fontFamily="JetBrains Mono, monospace">
          Upper Nimbus SAR (SAT-1)
        </text>
      </g>

      {/* Radial SAT-2..5 */}
      <g
        transform={`translate(340, ${radialY})`}
        className="transition-transform duration-500 ease-out"
      >
        {/* Left pair */}
        <g transform={`translate(${-74 - radialSpread}, 0)`}>
          <rect x="-24" y="0" width="48" height="40" fill="#1E293B" stroke="#F59E0B" strokeWidth="1.4" />
          <text x="0" y="23" textAnchor="middle" fill="#FDE68A" fontSize="9" fontFamily="JetBrains Mono, monospace">
            SAT-2/4
          </text>
        </g>
        {/* Right pair */}
        <g transform={`translate(${74 + radialSpread}, 0)`}>
          <rect x="-24" y="0" width="48" height="40" fill="#1E293B" stroke="#F59E0B" strokeWidth="1.4" />
          <text x="0" y="23" textAnchor="middle" fill="#FDE68A" fontSize="9" fontFamily="JetBrains Mono, monospace">
            SAT-3/5
          </text>
        </g>
        {/* Center mounting post outline */}
        <rect x="-22" y="2" width="44" height="36" fill="none" stroke="#38BDF8" strokeWidth="1" strokeDasharray="3 3" />
        <line x1={-98 - radialSpread} y1="20" x2="-190" y2="20" stroke="#475569" strokeWidth="1" />
        <text x="-196" y="23" textAnchor="end" fill="#CBD5E1" fontSize="10" fontFamily="JetBrains Mono, monospace">
          Radial Batch (SAT-2..5)
        </text>
      </g>

      {/* SSMS Dispenser Deck */}
      <g
        transform={`translate(340, ${ssmsY})`}
        className="transition-transform duration-500 ease-out"
      >
        <rect
          x="-110"
          y="0"
          width="220"
          height="20"
          fill="#0F172A"
          stroke="#06B6D4"
          strokeWidth="1.8"
        />
        <line x1="-102" y1="10" x2="102" y2="10" stroke="#0891B2" strokeWidth="1" strokeDasharray="8 4" />
        <text x="0" y="13" textAnchor="middle" fill="#67E8F9" fontSize="9" fontFamily="JetBrains Mono, monospace">
          SSMS DECK (5 × NIMBUS)
        </text>
        <line x1="110" y1="10" x2="148" y2="10" stroke="#475569" strokeWidth="1" />
        <text x="154" y="13" fill="#67E8F9" fontSize="10" fontFamily="JetBrains Mono, monospace">
          SSMS Upper Dispenser
        </text>
      </g>

      {/* Vespa+R Protective Fairing Shell */}
      <g
        transform={`translate(340, ${vespaY})`}
        className="transition-transform duration-500 ease-out"
      >
        <path
          d="M -92 0 L 92 0 L 106 62 L -106 62 Z"
          fill="#0F172A"
          fillOpacity="0.6"
          stroke="#34D399"
          strokeWidth="1.6"
          strokeDasharray={step === 3 ? '0' : '5 3'}
        />
        <line x1="-106" y1="36" x2="-182" y2="36" stroke="#475569" strokeWidth="1" />
        <text x="-188" y="39" textAnchor="end" fill="#6EE7B7" fontSize="10" fontFamily="JetBrains Mono, monospace">
          Vespa+R Fairing Shell
        </text>
      </g>

      {/* SAT-6 inside Vespa+R */}
      <g
        transform={`translate(340, ${sat6Y})`}
        className="transition-transform duration-500 ease-out"
      >
        <rect
          x="-40"
          y="0"
          width="80"
          height="36"
          fill="#1E293B"
          stroke="#FBBF24"
          strokeWidth="1.6"
        />
        <text x="0" y="21" textAnchor="middle" fill="#FEF3C7" fontSize="9.5" fontFamily="JetBrains Mono, monospace">
          SAT-6 (Vespa+R)
        </text>
        <line x1="40" y1="18" x2="148" y2="18" stroke="#475569" strokeWidth="1" />
        <text x="154" y="21" fill="#FDE68A" fontSize="10" fontFamily="JetBrains Mono, monospace">
          6th Nimbus SAR Payload
        </text>
      </g>

      {/* AVUM+ Upper Stage Interface */}
      <g
        transform={`translate(340, ${avumY})`}
        className="transition-transform duration-500 ease-out"
      >
        <path
          d="M -112 0 L 112 0 L 122 46 L -122 46 Z"
          fill="#1E293B"
          stroke="#64748B"
          strokeWidth="1.8"
        />
        <text x="0" y="27" textAnchor="middle" fill="#E2E8F0" fontSize="10.5" fontFamily="JetBrains Mono, monospace">
          AVUM+ UPPER STAGE
        </text>
        <line x1="-118" y1="24" x2="-182" y2="24" stroke="#475569" strokeWidth="1" />
        <text x="-188" y="27" textAnchor="end" fill="#94A3B8" fontSize="10" fontFamily="JetBrains Mono, monospace">
          Vega-C Propulsion Bus
        </text>
      </g>

      {/* Bottom Conceptual Disclaimer */}
      <text x="16" y="316" fill="#64748B" fontSize="9.5" fontFamily="JetBrains Mono, monospace">
        CONCEPTUAL SCHEMATIC — NOT TO FLIGHT SCALE · VERIFY AGAINST OFFICIAL AVIO/ESA INTERFACE MANUALS
      </text>
    </svg>
  );
}

export function SpecsMatrixView() {
  const [step, setStep] = useState<DispenserStep>(3);

  const totalInOrbit = CONSTELLATION_FLEETS.reduce((acc, f) => acc + f.inOrbit, 0);
  const totalPlanned = CONSTELLATION_FLEETS.reduce((acc, f) => acc + f.plannedTotal, 0);

  const handleDownloadBom = () => {
    const csv = [
      'Item_ID,Category,Component_Name,Technical_Specification,Qty,Sourcing_Method,QC_Acceptance_Criteria',
      ...MASTER_BOM_ROWS.map(
        (r) =>
          `${r.id},"${r.category}","${r.name}","${r.spec}","${r.qty}","${r.sourcing}","${r.qc}"`
      ),
    ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'master_bom_qc.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleDownloadPoster = () => {
    const poster = ENGINEERING_ARTIFACTS.find((a) => a.id === 'poster_html');
    if (!poster) return;
    const blob = new Blob([poster.code], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = poster.filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const totalSprintHours = V2_SPRINT_PLAN.reduce((acc, s) => acc + s.hours, 0);

  return (
    <div className="lab-scroll h-full w-full overflow-y-auto bg-[#070B12] px-4 py-6 sm:px-6 lg:px-8">
      <div className="mx-auto flex max-w-6xl flex-col gap-8">
        {/* Header & Launch Record Summary Strip */}
        <section className="space-y-4">
          <div className="flex flex-col gap-1">
            <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-100">
              IRIDE Specs & Constellation Matrix
            </h1>
            <p className="text-sm text-slate-400">
              Mission baseline separating confirmed Vega-C VV31 launch records, press-reported fleet counts, and parameters pending official verification.
            </p>
          </div>

          <dl className="grid grid-cols-2 border border-slate-800 bg-[#0F172A] sm:grid-cols-3 lg:grid-cols-6">
            {[
              { label: 'Launch Vehicle', value: `${IRIDE_SPECS.launch.vehicle} · ${IRIDE_SPECS.launch.flight}` },
              { label: 'Launch Date', value: IRIDE_SPECS.launch.date },
              { label: 'Liftoff Time', value: `${IRIDE_SPECS.launch.time_utc} / ${IRIDE_SPECS.launch.time_local_italy}` },
              { label: 'Batch Deployed', value: `${IRIDE_SPECS.launch.satellites_deployed} × Nimbus SAR` },
              { label: 'Fleet Total*', value: `${IRIDE_SPECS.iride_total_satellites.in_orbit} / ${IRIDE_SPECS.iride_total_satellites.planned_total}` },
              { label: 'Budget', value: `€${IRIDE_SPECS.iride_total_satellites.programme_budget_eur_b}B` },
            ].map((item, idx) => (
              <div
                key={item.label}
                className={`border-slate-800 px-4 py-3 ${idx > 0 ? 'border-t sm:border-t-0 sm:border-l' : ''}`}
              >
                <dt className="text-[11px] font-medium text-slate-500">{item.label}</dt>
                <dd className="mt-1 font-mono-tabular text-xs font-semibold text-slate-100">
                  {item.value}
                </dd>
              </div>
            ))}
          </dl>
          <p className="font-mono-tabular text-[11px] text-slate-500">
            * Site: {IRIDE_SPECS.launch.site} · Operator: {IRIDE_SPECS.launch.operator} · Total in-orbit count ({IRIDE_SPECS.iride_total_satellites.in_orbit}/{IRIDE_SPECS.iride_total_satellites.planned_total}) reflects press reporting.
          </p>
        </section>

        {/* Interactive 3-Step Dual-Dispenser Schematic */}
        <section className="space-y-3 border-t border-slate-800 pt-6">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
            <div>
              <h2 className="font-display text-lg font-semibold text-slate-100">
                Vega-C Dual-Dispenser Stack (SSMS + Vespa+R)
              </h2>
              <p className="mt-1 text-xs text-slate-400">
                {STEP_META[step].title} — {STEP_META[step].detail}
              </p>
            </div>
            <div className="flex shrink-0 border border-slate-700 bg-[#0F172A] p-0.5">
              {([1, 2, 3] as DispenserStep[]).map((s) => (
                <button
                  key={s}
                  onClick={() => setStep(s)}
                  className={`px-3 py-1.5 font-mono-tabular text-[11px] transition-colors whitespace-nowrap ${
                    step === s
                      ? 'bg-cyan-500 font-semibold text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {STEP_META[s].label}
                </button>
              ))}
            </div>
          </div>

          <DispenserSchematic step={step} />
        </section>

        {/* 68-Satellite Constellation Matrix */}
        <section className="space-y-3 border-t border-slate-800 pt-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-display text-lg font-semibold text-slate-100">
              IRIDE Sub-Constellation Matrix
            </h2>
            <span className="font-mono-tabular text-xs text-slate-400">
              Combined: {totalInOrbit} in orbit / {totalPlanned} planned
            </span>
          </div>

          <div className="overflow-x-auto border border-slate-800 bg-[#0F172A]">
            <table className="w-full min-w-[680px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 bg-[#0B1220] text-[11px] font-medium text-slate-400">
                  <th className="px-4 py-2.5">Fleet</th>
                  <th className="px-4 py-2.5">Prime Builder</th>
                  <th className="px-4 py-2.5">Sensor Type</th>
                  <th className="px-4 py-2.5">Orbit / Planned</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5">Primary Role</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {CONSTELLATION_FLEETS.map((fleet) => {
                  const pct = Math.round((fleet.inOrbit / fleet.plannedTotal) * 100);
                  return (
                    <tr key={fleet.name} className="hover:bg-[#162033]/60">
                      <td className="px-4 py-3 font-medium text-slate-100">{fleet.name}</td>
                      <td className="px-4 py-3 text-slate-300">{fleet.builder}</td>
                      <td className="px-4 py-3 text-slate-300">{fleet.sensorType}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2 font-mono-tabular text-slate-200">
                          <span className="w-12">{fleet.inOrbit} / {fleet.plannedTotal}</span>
                          <div className="h-1.5 w-16 bg-slate-800">
                            <div
                              className="h-full bg-cyan-500"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      </td>
                      <td className={`px-4 py-3 font-mono-tabular text-[11px] font-medium ${fleetStatusClass(fleet.status)}`}>
                        {fleet.status}
                      </td>
                      <td className="px-4 py-3 text-slate-400">{fleet.orbitRole}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {/* Data Verification Table */}
        <section className="space-y-3 border-t border-slate-800 pt-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-display text-lg font-semibold text-slate-100">
              Data Verification Status
            </h2>
            <span className="font-mono-tabular text-[11px] text-slate-500">
              Baseline reviewed {IRIDE_SPECS._meta.verified_on}
            </span>
          </div>

          <div className="overflow-x-auto border border-slate-800 bg-[#0F172A]">
            <table className="w-full min-w-[640px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 bg-[#0B1220] text-[11px] font-medium text-slate-400">
                  <th className="px-4 py-2.5">Parameter</th>
                  <th className="px-4 py-2.5">Value</th>
                  <th className="px-4 py-2.5">Confidence</th>
                  <th className="px-4 py-2.5">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {VERIFICATION_ROWS.map((row) => (
                  <tr key={row.parameter} className="hover:bg-[#162033]/60">
                    <td className="px-4 py-2.5 font-medium text-slate-100">{row.parameter}</td>
                    <td className="px-4 py-2.5 font-mono-tabular text-slate-200">{row.value}</td>
                    <td className={`px-4 py-2.5 font-mono-tabular text-[11px] font-medium whitespace-nowrap ${verificationTextClass(row.status)}`}>
                      {row.status}
                    </td>
                    <td className="px-4 py-2.5 text-slate-400">{row.notes}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="border border-amber-500/30 bg-amber-500/5 px-4 py-3 text-xs text-amber-200">
            <div className="font-medium text-amber-300">Open Verification Items</div>
            <ul className="mt-1.5 list-disc space-y-1 pl-5 text-slate-300">
              {IRIDE_SPECS.todo_verify.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        </section>

        {/* Ground Arena Civil Specs & Multi-AI Workflow */}
        <section className="grid grid-cols-1 gap-6 border-t border-slate-800 pt-6 pb-4 lg:grid-cols-2">
          <div className="space-y-3">
            <h2 className="font-display text-lg font-semibold text-slate-100">
              Ground Arena Civil & Mechanical Specs
            </h2>
            <dl className="divide-y divide-slate-800 border border-slate-800 bg-[#0F172A]">
              {ARENA_CIVIL_SPECS.map((spec) => (
                <div key={spec.label} className="flex flex-col justify-between gap-1 px-4 py-3 sm:flex-row sm:items-center">
                  <div>
                    <dt className="text-xs font-medium text-slate-200">{spec.label}</dt>
                    <dd className="text-[11px] text-slate-500">{spec.detail}</dd>
                  </div>
                  <dd className="font-mono-tabular text-xs font-semibold text-cyan-400 whitespace-nowrap">
                    {spec.value}
                  </dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="space-y-3">
            <h2 className="font-display text-lg font-semibold text-slate-100">
              Engineering Workflow Matrix
            </h2>
            <div className="divide-y divide-slate-800 border border-slate-800 bg-[#0F172A]">
              {MULTI_AI_WORKFLOW.map((entry) => (
                <div key={entry.role} className="px-4 py-3">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="font-mono-tabular text-xs font-semibold text-slate-100">
                      {entry.role}
                    </span>
                    <span className="text-[11px] text-amber-400">{entry.scope}</span>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-400">{entry.deliverable}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Master Bill of Materials & QC Checklist */}
        <section className="space-y-3 border-t border-slate-800 pt-6 pb-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-semibold text-slate-100">
                Master Bill of Materials & QC Checklist
              </h2>
              <p className="text-xs text-slate-400">
                Civil, structural, Madhuchhishta Vidhana lost-wax foundry, mechanical, 3D-print, and electronics verification targets.
              </p>
            </div>
            <button
              onClick={handleDownloadBom}
              className="flex items-center gap-1.5 border border-slate-700 bg-[#162033] px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:border-cyan-400 hover:text-white whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5 text-cyan-400" />
              Export CSV
            </button>
          </div>
          <div className="overflow-x-auto border border-slate-800 bg-[#0F172A]">
            <table className="w-full min-w-[780px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 bg-[#0B1220] text-[11px] font-medium text-slate-400">
                  <th className="px-3 py-2.5">ID</th>
                  <th className="px-3 py-2.5">Category</th>
                  <th className="px-3 py-2.5">Component</th>
                  <th className="px-3 py-2.5">Specification</th>
                  <th className="px-3 py-2.5">Qty</th>
                  <th className="px-3 py-2.5">QC Acceptance Criteria</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {MASTER_BOM_ROWS.map((row) => (
                  <tr key={row.id} className="hover:bg-[#162033]/60">
                    <td className="px-3 py-2.5 font-mono-tabular text-[11px] font-semibold text-cyan-400 whitespace-nowrap">
                      {row.id}
                    </td>
                    <td className="px-3 py-2.5 text-slate-400 whitespace-nowrap">{row.category}</td>
                    <td className="px-3 py-2.5 font-medium text-slate-100">{row.name}</td>
                    <td className="px-3 py-2.5 text-slate-300">{row.spec}</td>
                    <td className="px-3 py-2.5 font-mono-tabular text-slate-200 whitespace-nowrap">{row.qty}</td>
                    <td className="px-3 py-2.5 text-slate-400">{row.qc}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* V2.0 Development Roadmap & Printable Poster */}
        <section className="space-y-3 border-t border-slate-800 pt-6 pb-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-semibold text-slate-100">
                V2.0 Development Roadmap & Critical Path
              </h2>
              <p className="text-xs text-slate-400">
                Six-sprint software-first schedule ({totalSprintHours} h total) separating validated simulation milestones from future physical ESP32 hardware tests.
              </p>
            </div>
            <button
              onClick={handleDownloadPoster}
              className="flex items-center gap-1.5 border border-cyan-500/60 bg-cyan-500/10 px-3 py-1.5 text-xs font-medium text-cyan-200 transition-colors hover:bg-cyan-500/20 whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5 text-cyan-400" />
              Download Poster (A3 HTML)
            </button>
          </div>

          <div className="overflow-x-auto border border-slate-800 bg-[#0F172A]">
            <table className="w-full min-w-[680px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 bg-[#0B1220] text-[11px] font-medium text-slate-400">
                  <th className="px-4 py-2.5">Sprint</th>
                  <th className="px-4 py-2.5">Focus</th>
                  <th className="px-4 py-2.5">Task IDs</th>
                  <th className="px-4 py-2.5">Effort</th>
                  <th className="px-4 py-2.5">Exit Gate</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {V2_SPRINT_PLAN.map((item) => (
                  <tr key={item.sprint} className="hover:bg-[#162033]/60">
                    <td className="px-4 py-2.5 font-mono-tabular text-[11px] font-semibold text-cyan-400 whitespace-nowrap">
                      {item.sprint}
                    </td>
                    <td className="px-4 py-2.5 font-medium text-slate-100">{item.focus}</td>
                    <td className="px-4 py-2.5 font-mono-tabular text-[11px] text-slate-300 whitespace-nowrap">
                      {item.tasks}
                    </td>
                    <td className="px-4 py-2.5 font-mono-tabular text-slate-200 whitespace-nowrap">
                      {item.hours} h
                    </td>
                    <td className="px-4 py-2.5 text-slate-400">{item.gate}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex flex-col gap-1.5 border border-slate-800 bg-[#0B1220] px-4 py-3 text-xs text-slate-300 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <span className="font-mono-tabular font-semibold text-cyan-400">Critical Path (19 h sequential):</span>{' '}
              <span className="font-mono-tabular text-slate-200">IRIDE-001 → IRIDE-003 → IRIDE-006 → IRIDE-007</span>
            </div>
            <span className="font-mono-tabular text-[11px] text-amber-400 whitespace-nowrap">
              Software-Only Gate · Hardware telemetry not yet measured
            </span>
          </div>
        </section>
      </div>
    </div>
  );
}
