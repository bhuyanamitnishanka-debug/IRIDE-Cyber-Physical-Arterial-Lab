import { useCallback, useEffect, useRef, useState } from 'react';
import { OctagonX, RotateCcw, X } from 'lucide-react';
import { HangarLabView } from './components/HangarLabView';
import { OrbitalMapView } from './components/OrbitalMapView';
import { SpecsMatrixView } from './components/SpecsMatrixView';
import { CadFirmwareView } from './components/CadFirmwareView';
import { MissionValidationView } from './components/MissionValidationView';
import { HardwareValidationView } from './components/HardwareValidationView';
import type { HangarLabEngine } from './sim/hangarScene';
import type { TelemetryEntry } from './data/irideData';

type TabId = 'lab' | 'map' | 'specs' | 'cad' | 'validation' | 'hardware';

const NAV_TABS: Array<{ id: TabId; label: string }> = [
  { id: 'lab', label: '3D Lab' },
  { id: 'map', label: 'Orbital Map' },
  { id: 'specs', label: 'Specs' },
  { id: 'cad', label: 'CAD & Code' },
  { id: 'validation', label: 'Validation' },
  { id: 'hardware', label: 'V2.3 HIL' },
];

const QUOTA_HELP_URL =
  'https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors';

export default function App() {
  const [activeTab, setActiveTab] = useState<TabId>('lab');
  const [estop, setEstop] = useState(false);
  const [logs, setLogs] = useState<TelemetryEntry[]>([]);
  const [quotaBanner, setQuotaBanner] = useState(false);

  const engineRef = useRef<HangarLabEngine | null>(null);

  const handleLog = useCallback((entry: TelemetryEntry) => {
    setLogs((prev) => [entry, ...prev].slice(0, 120));
  }, []);

  const triggerEstop = useCallback(() => {
    setEstop(true);
    engineRef.current?.mission.triggerEstop();
    handleLog({
      ts: new Date().toISOString(),
      schema: '1.0',
      src: 'system',
      type: 'estop',
      message: 'Emergency stop engaged — all swarm vehicles and passes halted.',
      payload: { state: 'ESTOP' },
    });
  }, [handleLog]);

  const clearEstop = useCallback(() => {
    setEstop(false);
    engineRef.current?.mission.clearEstop();
    handleLog({
      ts: new Date().toISOString(),
      schema: '1.0',
      src: 'system',
      type: 'estop',
      message: 'Emergency stop cleared — system returned to ready state.',
      payload: { state: 'CLEAR' },
    });
  }, [handleLog]);

  // Listen for Case A Google Maps demo-key quota exceeded signal
  useEffect(() => {
    const onQuotaExceeded = () => setQuotaBanner(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

  // Global keyboard shortcuts: E = E-Stop, C = Clear Stop
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const key = e.key.toLowerCase();
      if (key === 'e') {
        triggerEstop();
      } else if (key === 'c') {
        clearEstop();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [triggerEstop, clearEstop]);

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-[#070B12] text-slate-100">
      {/* Compact sticky top amber banner shown only on GMP quota exceeded */}
      {quotaBanner && (
        <div
          role="alert"
          className="sticky top-0 z-50 flex shrink-0 items-center justify-between gap-3 border-b border-amber-500/40 bg-amber-950/95 px-4 py-2 text-xs text-amber-100"
        >
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href={QUOTA_HELP_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold underline decoration-amber-400 underline-offset-2 hover:text-white"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
          <button
            onClick={() => setQuotaBanner(false)}
            className="shrink-0 p-1 text-amber-300 hover:text-white"
            aria-label="Dismiss quota notice"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* 3-Zone Single-Row Top Bar */}
      <header className="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-slate-800 bg-[#070B12] px-4 sm:px-6">
        {/* Zone 1: Brand Wordmark */}
        <div className="font-display text-base font-semibold tracking-wide text-slate-100 whitespace-nowrap shrink-0">
          IRIDE Lab
        </div>

        {/* Zone 2: Concise Navigation Links */}
        <nav className="flex h-full items-center gap-4 overflow-x-auto sm:gap-6" aria-label="Primary views">
          {NAV_TABS.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`relative flex h-full items-center border-b-2 px-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 sm:text-[13px] ${
                  active
                    ? 'border-cyan-400 text-white'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single Primary Safety Action */}
        <div className="flex shrink-0 items-center">
          {estop ? (
            <button
              onClick={clearEstop}
              className="flex items-center gap-1.5 border border-emerald-400/70 bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-500 whitespace-nowrap shrink-0"
              title="Shortcut: C"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Clear Stop
            </button>
          ) : (
            <button
              onClick={triggerEstop}
              className="flex items-center gap-1.5 border border-red-400/70 bg-red-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-red-500 whitespace-nowrap shrink-0"
              title="Shortcut: E"
            >
              <OctagonX className="h-3.5 w-3.5" />
              E-Stop
            </button>
          )}
        </div>
      </header>

      {/* Main Viewport */}
      <main className="min-h-0 flex-1 overflow-hidden">
        {activeTab === 'lab' && (
          <HangarLabView
            estop={estop}
            onSyncEstop={setEstop}
            onLog={handleLog}
            logs={logs}
            engineRef={engineRef}
          />
        )}
        {activeTab === 'map' && <OrbitalMapView estop={estop} onLog={handleLog} />}
        {activeTab === 'specs' && <SpecsMatrixView />}
        {activeTab === 'cad' && <CadFirmwareView />}
        {activeTab === 'validation' && <MissionValidationView logs={logs} estop={estop} />}
        {activeTab === 'hardware' && <HardwareValidationView />}
      </main>
    </div>
  );
}
