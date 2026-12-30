import { useMemo, useState } from 'react';
import { AlertTriangle, Check, Copy, Download, FileCode2 } from 'lucide-react';
import {
  ENGINEERING_ARTIFACTS,
  IRIDE_SPECS,
  type EngineeringArtifact,
} from '../data/irideData';

const CATEGORIES: Array<'All' | EngineeringArtifact['category']> = [
  'All',
  'Firmware',
  'CAD',
  'Vision',
  'BOM',
  'CI/CD',
  'Poster',
  'Specs',
  'Schema',
];

const PACKET_FIELDS = [
  { name: 'magic', type: 'u8', bytes: 1, detail: '0xA5 frame sync', accent: 'border-cyan-500/70 text-cyan-300' },
  { name: 'ver', type: 'u8', bytes: 1, detail: '0x01 protocol', accent: 'border-cyan-500/70 text-cyan-300' },
  { name: 'cmd', type: 'u8', bytes: 1, detail: 'DRIVE / ESTOP / CLR', accent: 'border-amber-500/70 text-amber-300' },
  { name: 'seq', type: 'u8', bytes: 1, detail: 'Replay guard', accent: 'border-amber-500/70 text-amber-300' },
  { name: 'left', type: 'i16', bytes: 2, detail: 'Motor L (-255..255)', accent: 'border-slate-500 text-slate-200' },
  { name: 'right', type: 'i16', bytes: 2, detail: 'Motor R (-255..255)', accent: 'border-slate-500 text-slate-200' },
  { name: 'crc16', type: 'u16', bytes: 2, detail: 'CRC-16/CCITT', accent: 'border-emerald-500/70 text-emerald-300' },
];

function maturityClass(m: EngineeringArtifact['maturity']) {
  if (m === 'Implemented') return 'text-emerald-400';
  if (m === 'Experimental') return 'text-amber-400';
  return 'text-cyan-400';
}

export function CadFirmwareView() {
  const [category, setCategory] = useState<'All' | EngineeringArtifact['category']>('All');
  const [selectedId, setSelectedId] = useState<string>(ENGINEERING_ARTIFACTS[0].id);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const visibleArtifacts = useMemo(
    () =>
      category === 'All'
        ? ENGINEERING_ARTIFACTS
        : ENGINEERING_ARTIFACTS.filter((a) => a.category === category),
    [category]
  );

  const activeArtifact =
    ENGINEERING_ARTIFACTS.find((a) => a.id === selectedId) ?? visibleArtifacts[0] ?? ENGINEERING_ARTIFACTS[0];

  const lines = useMemo(() => activeArtifact.code.split('\n'), [activeArtifact.code]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeArtifact.code);
      setCopiedId(activeArtifact.id);
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === activeArtifact.id ? null : prev));
      }, 1800);
    } catch {
      // Clipboard API may be blocked in restricted frames; silently ignore
    }
  };

  const handleDownload = () => {
    const blob = new Blob([activeArtifact.code], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = activeArtifact.filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="lab-scroll h-full w-full overflow-y-auto bg-[#070B12] px-4 py-6 sm:px-6 lg:px-8">
      <div className="mx-auto flex max-w-6xl flex-col gap-6">
        {/* Heading */}
        <div className="flex flex-col gap-1">
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-100">
            CAD & Firmware Vault
          </h1>
          <p className="text-sm text-slate-400">
            Safety-hardened ESP32-NOW TX/RX sketches, conceptual Python DXF generators, and shared JSON telemetry schemas ready to inspect, copy, or download.
          </p>
        </div>

        {/* Hardware Safety Warning */}
        <div className="flex items-start gap-3 border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-xs text-amber-100">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
          <div className="leading-relaxed">
            <span className="font-semibold text-amber-300">Bench-Test Safety:</span> Always test ESP32 firmware with vehicle wheels or propellers lifted off the ground first. Replace the broadcast <code className="font-mono-tabular text-amber-200">RX_MAC</code> placeholder (<code className="font-mono-tabular text-amber-200">FF:FF:FF:FF:FF:FF</code>) with the actual receiver MAC address before multi-unit operation.
          </div>
        </div>

        {/* 10-Byte ESP-NOW Packet Layout */}
        <section className="space-y-3 border border-slate-800 bg-[#0F172A] p-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-display text-sm font-semibold text-slate-100">
              10-Byte ESP-NOW Control Frame Layout
            </h2>
            <div className="font-mono-tabular text-[11px] text-slate-400">
              Frame {IRIDE_SPECS.esp_now.lab_packet_bytes} B · v1 limit {IRIDE_SPECS.esp_now.max_packet_v1_bytes} B · v2 limit {IRIDE_SPECS.esp_now.max_packet_v2_bytes} B
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4 lg:grid-cols-7">
            {PACKET_FIELDS.map((field) => (
              <div
                key={field.name}
                className={`border bg-[#070B12] px-2.5 py-2 font-mono-tabular ${field.accent}`}
              >
                <div className="flex items-baseline justify-between gap-1 text-xs font-semibold">
                  <span>{field.name}</span>
                  <span className="text-[10px] text-slate-400">{field.bytes}B</span>
                </div>
                <div className="mt-0.5 text-[10px] text-slate-500">{field.type}</div>
                <div className="mt-1 text-[10px] text-slate-300">{field.detail}</div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono-tabular text-[11px] text-slate-400">
            <span>TX heartbeat: {IRIDE_SPECS.esp_now.heartbeat_ms} ms</span>
            <span aria-hidden="true">·</span>
            <span>RX watchdog timeout: {IRIDE_SPECS.esp_now.watchdog_timeout_ms} ms</span>
            <span aria-hidden="true">·</span>
            <span>Hardware E-Stop: GPIO27 (active-LOW to GND)</span>
            <span aria-hidden="true">·</span>
            <span>Boot state: ESTOP_BOOT</span>
          </div>
          <p className="border-t border-slate-800/80 pt-2 font-mono-tabular text-[11px] text-slate-500">
            V2.0 link probe: receiver replies with a 6-byte ACK frame for microsecond RTT measurement (simulated in web app). Read physical <code className="text-slate-300">RX_MAC</code> from the receiver <code className="text-slate-300">rx_boot</code> serial log before unicast flashing.
          </p>
        </section>

        {/* 3-Step Exploded-to-Assembled PCB & Power Wiring Schematic */}
        <section className="space-y-3 border border-slate-800 bg-[#0F172A] p-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-display text-sm font-semibold text-slate-100">
              Vehicle Avionics Wiring Schematic (3-Step Power & Motor Bus)
            </h2>
            <span className="font-mono-tabular text-[11px] text-slate-400">
              ESP32-C3 SuperMini + DRV8833 + 100 µF VM decoupler
            </span>
          </div>
          <svg
            viewBox="0 0 820 128"
            className="h-auto w-full border border-slate-800 bg-[#070B12]"
            role="img"
            aria-label="LiPo to TP4056 to MT3608 5V boost to ESP32-C3 and DRV8833 motor wiring schematic"
          >
            {[
              { x: 14, w: 108, title: '3.7V LiPo', sub: '450 mAh Pack', color: '#f59e0b' },
              { x: 148, w: 112, title: 'TP4056', sub: 'B+/B- → OUT', color: '#06b6d4' },
              { x: 286, w: 122, title: 'MT3608 Boost', sub: 'Switch → 5.0V Bus', color: '#06b6d4' },
              { x: 434, w: 132, title: 'ESP32-C3', sub: 'GPIO 4/5/6/7 PWM', color: '#34d399' },
              { x: 592, w: 118, title: 'DRV8833', sub: 'EEP→3.3V · 100µF', color: '#38bdf8' },
              { x: 734, w: 72, title: 'Motors', sub: 'L/R H-Bridge', color: '#f87171' },
            ].map((b, i) => (
              <g key={b.title}>
                <rect x={b.x} y={24} width={b.w} height={64} fill="#0F172A" stroke={b.color} strokeWidth="1.4" />
                <text x={b.x + b.w / 2} y={50} textAnchor="middle" fill="#f8fafc" fontSize="10.5" fontFamily="JetBrains Mono, monospace" fontWeight="600">
                  {b.title}
                </text>
                <text x={b.x + b.w / 2} y={68} textAnchor="middle" fill="#94a3b8" fontSize="9" fontFamily="JetBrains Mono, monospace">
                  {b.sub}
                </text>
                {i < 5 && (
                  <g stroke="#64748b" strokeWidth="1.4">
                    <line x1={b.x + b.w} y1={56} x2={b.x + b.w + 26} y2={56} />
                    <polygon points={`${b.x + b.w + 22},52 ${b.x + b.w + 28},56 ${b.x + b.w + 22},60`} fill="#64748b" />
                  </g>
                )}
              </g>
            ))}
            <text x="16" y="112" fill="#64748b" fontSize="9.5" fontFamily="JetBrains Mono, monospace">
              WATERPROOFING (SHIPS): 3 mm brass stuffing tube + marine silicone grease · conformal silicone spray on assembled PCB
            </text>
          </svg>
        </section>

        {/* Artifact Browser & Code Viewer */}
        <section className="grid grid-cols-1 gap-4 lg:grid-cols-[290px_minmax(0,1fr)]">
          {/* Left File Selector */}
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap gap-1 border border-slate-800 bg-[#0F172A] p-1">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  onClick={() => {
                    setCategory(cat);
                    const nextList =
                      cat === 'All'
                        ? ENGINEERING_ARTIFACTS
                        : ENGINEERING_ARTIFACTS.filter((a) => a.category === cat);
                    if (nextList.length > 0 && !nextList.some((a) => a.id === selectedId)) {
                      setSelectedId(nextList[0].id);
                    }
                  }}
                  className={`px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                    category === cat
                      ? 'bg-slate-200 text-slate-950'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="divide-y divide-slate-800 border border-slate-800 bg-[#0F172A]">
              {visibleArtifacts.map((art) => {
                const isActive = art.id === activeArtifact.id;
                return (
                  <button
                    key={art.id}
                    onClick={() => setSelectedId(art.id)}
                    className={`flex w-full flex-col items-start gap-1 px-3.5 py-3 text-left transition-colors ${
                      isActive ? 'bg-[#162033] border-l-2 border-l-cyan-400' : 'hover:bg-[#162033]/50'
                    }`}
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span className="truncate font-mono-tabular text-xs font-semibold text-slate-100">
                        {art.filename}
                      </span>
                      <span className={`font-mono-tabular text-[10px] shrink-0 ${maturityClass(art.maturity)}`}>
                        {art.maturity}
                      </span>
                    </div>
                    <span className="text-[11px] text-slate-400">{art.title}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Code Panel */}
          <div className="flex min-w-0 flex-col border border-slate-800 bg-[#0F172A]">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 px-4 py-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <FileCode2 className="h-4 w-4 shrink-0 text-cyan-400" />
                  <h3 className="truncate font-mono-tabular text-sm font-semibold text-slate-100">
                    {activeArtifact.filename}
                  </h3>
                </div>
                <p className="mt-1 text-xs text-slate-400">{activeArtifact.summary}</p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <button
                  onClick={handleCopy}
                  className="flex items-center gap-1.5 border border-slate-700 bg-[#162033] px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:border-slate-500 hover:text-white whitespace-nowrap"
                >
                  {copiedId === activeArtifact.id ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-400" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Copy
                    </>
                  )}
                </button>
                <button
                  onClick={handleDownload}
                  className="flex items-center gap-1.5 bg-cyan-500 px-3 py-1.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-cyan-400 whitespace-nowrap"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download
                </button>
              </div>
            </div>

            <div className="lab-scroll max-h-[540px] overflow-auto bg-[#070B12] p-3 font-mono-tabular text-[11.5px] leading-relaxed">
              <table className="w-full border-collapse">
                <tbody>
                  {lines.map((line, idx) => (
                    <tr key={idx}>
                      <td className="w-10 select-none pr-3 text-right align-top text-slate-600">
                        {idx + 1}
                      </td>
                      <td className="whitespace-pre text-slate-200">{line || ' '}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex items-center justify-between border-t border-slate-800 px-4 py-2 font-mono-tabular text-[10.5px] text-slate-500">
              <span>
                {activeArtifact.category} · {activeArtifact.language.toUpperCase()} · {lines.length} lines
              </span>
              <span className={maturityClass(activeArtifact.maturity)}>
                {activeArtifact.maturity}
              </span>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
