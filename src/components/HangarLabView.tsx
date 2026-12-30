import { useEffect, useRef, useState } from 'react';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  Clapperboard,
  CloudRain,
  Download,
  Eye,
  Film,
  Pause,
  Play,
  Radio,
  RotateCcw,
  ScrollText,
  Square,
  Upload,
  Video,
  X,
} from 'lucide-react';
import {
  HangarLabEngine,
  type CameraPreset,
  type RenderQuality,
  type SatHudInfo,
  type SensorMode,
} from '../sim/hangarScene';
import {
  GRID_COLS,
  GRID_ROWS,
  cellToWorld,
  getStormCells,
  type MissionSnapshot,
  type SwarmEvent,
} from '../sim/swarmAi';
import { applyCanvasSpeckle } from '../sim/speckleShader';
import type { TelemetryEntry } from '../data/irideData';
import type { LiveSimMetrics } from './MissionValidationView';

interface HangarLabViewProps {
  estop: boolean;
  onSyncEstop: (latched: boolean) => void;
  onSyncMetrics: (metrics: LiveSimMetrics) => void;
  onLog: (entry: TelemetryEntry) => void;
  logs: TelemetryEntry[];
  engineRef: React.MutableRefObject<HangarLabEngine | null>;
}

const PIP_W = 280;
const PIP_H = 175;

function worldToPip(x: number, z: number) {
  return {
    px: ((x + 16) / 32) * PIP_W,
    py: ((z + 10) / 20) * PIP_H,
  };
}

function drawNadirPip(
  canvas: HTMLCanvasElement | null,
  snap: MissionSnapshot,
  sats: SatHudInfo[],
  mode: SensorMode,
  cloudCover: number,
  looks: number
) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // 1. Base land / sea regions
  ctx.fillStyle = '#c4ae82';
  ctx.fillRect(0, 0, PIP_W, PIP_H / 2);
  ctx.fillStyle = '#0e587d';
  ctx.fillRect(0, PIP_H / 2, PIP_W, PIP_H / 2);

  // Subtle grid lines
  ctx.strokeStyle = 'rgba(15,23,42,0.16)';
  ctx.lineWidth = 1;
  for (let c = 0; c <= GRID_COLS; c += 4) {
    const gx = (c / GRID_COLS) * PIP_W;
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, PIP_H);
    ctx.stroke();
  }
  for (let r = 0; r <= GRID_ROWS; r += 4) {
    const gy = (r / GRID_ROWS) * PIP_H;
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(PIP_W, gy);
    ctx.stroke();
  }

  // Roman arterial roads
  ctx.fillStyle = '#7f1d1d';
  ctx.fillRect(8, (4 / GRID_ROWS) * PIP_H, PIP_W - 16, 6);
  ctx.fillRect(16, (7 / GRID_ROWS) * PIP_H, PIP_W - 44, 5);
  ctx.fillRect((15 / GRID_COLS) * PIP_W, (4 / GRID_ROWS) * PIP_H, 16, (6 / GRID_ROWS) * PIP_H);

  // Portus Ostia yellow pier
  ctx.fillStyle = '#facc15';
  ctx.fillRect((14.9 / GRID_COLS) * PIP_W, (9.4 / GRID_ROWS) * PIP_H, 18, 22);

  // Active A* paths
  const drawPath = (path: { col: number; row: number }[], color: string) => {
    if (path.length < 2) return;
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    path.forEach((p, idx) => {
      const wp = cellToWorld(p.col, p.row);
      const { px, py } = worldToPip(wp.x, wp.z);
      if (idx === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.stroke();
    ctx.setLineDash([]);
  };
  drawPath(snap.carAlpha.path.slice(Math.max(0, snap.carAlpha.waypointIdx - 1)), '#fca5a5');
  drawPath(snap.shipNeptune.path.slice(Math.max(0, snap.shipNeptune.waypointIdx - 1)), '#67e8f9');

  // Storm cells
  if (snap.stormActive) {
    ctx.fillStyle = 'rgba(239, 68, 68, 0.35)';
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 1.5;
    const sc = cellToWorld(21.5, 13);
    const { px, py } = worldToPip(sc.x, sc.z);
    ctx.beginPath();
    ctx.arc(px, py, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    getStormCells().forEach((c) => {
      const wp = cellToWorld(c.col, c.row);
      const pt = worldToPip(wp.x, wp.z);
      ctx.fillStyle = 'rgba(248, 113, 113, 0.45)';
      ctx.fillRect(pt.px - 2, pt.py - 2, 4, 4);
    });
  }

  // Vehicles
  const drawTarget = (id: string, x: number, z: number, color: string) => {
    const { px, py } = worldToPip(x, z);
    ctx.fillStyle = color;
    ctx.fillRect(px - 4, py - 3, 8, 6);
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.25;
    ctx.strokeRect(px - 9, py - 7, 18, 14);
    ctx.fillStyle = '#f8fafc';
    ctx.font = '600 9px monospace';
    ctx.fillText(id, Math.max(2, Math.min(PIP_W - 52, px - 18)), Math.max(10, py - 10));
  };
  drawTarget('CAR-A', snap.carAlpha.x, snap.carAlpha.z, '#ef4444');
  drawTarget('CAR-B', snap.carBeta.x, snap.carBeta.z, '#facc15');
  drawTarget('SHIP-N', snap.shipNeptune.x, snap.shipNeptune.z, '#22d3ee');
  drawTarget('SHIP-T', snap.shipTriton.x, snap.shipTriton.z, '#60a5fa');

  // Selected satellite nadir crosshair
  const selected = sats.find((s) => s.selected);
  if (selected) {
    const { px, py } = worldToPip(selected.x, selected.z);
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.85)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(px, py, 16, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(px - 22, py);
    ctx.lineTo(px + 22, py);
    ctx.moveTo(px, py - 22);
    ctx.lineTo(px, py + 22);
    ctx.stroke();
  }

  // V2V Handoff arc indicator at Portus Ostia
  if (snap.state === 'WAIT_ACK' || snap.state === 'TRANSFER') {
    const ca = worldToPip(snap.carAlpha.x, snap.carAlpha.z);
    const sn = worldToPip(snap.shipNeptune.x, snap.shipNeptune.z);
    ctx.strokeStyle = snap.state === 'TRANSFER' ? '#34d399' : '#22d3ee';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(ca.px, ca.py);
    ctx.quadraticCurveTo((ca.px + sn.px) / 2 + 10, (ca.py + sn.py) / 2 - 12, sn.px, sn.py);
    ctx.stroke();
  }

  // Cloud occlusion in optical mode
  if (mode === 'optical' && cloudCover > 0) {
    const alpha = Math.min(0.88, (cloudCover / 100) * 0.88);
    ctx.fillStyle = `rgba(226, 232, 240, ${alpha})`;
    ctx.beginPath();
    ctx.arc(95, 55, 58, 0, Math.PI * 2);
    ctx.arc(178, 92, 66, 0, Math.PI * 2);
    ctx.arc(235, 48, 48, 0, Math.PI * 2);
    ctx.fill();
  }

  // Multiplicative exponential speckle in Illustrative SAR mode
  if (mode === 'sar') {
    applyCanvasSpeckle(ctx, PIP_W, PIP_H, looks);
    // Re-draw crisp tracking overlay labels on top of SAR speckle
    ctx.strokeStyle = '#67e8f9';
    ctx.lineWidth = 1.25;
    const ca = worldToPip(snap.carAlpha.x, snap.carAlpha.z);
    ctx.strokeRect(ca.px - 9, ca.py - 7, 18, 14);
    const sn = worldToPip(snap.shipNeptune.x, snap.shipNeptune.z);
    ctx.strokeRect(sn.px - 9, sn.py - 7, 18, 14);
    if (snap.stormActive) {
      const sc = cellToWorld(21.5, 13);
      const pt = worldToPip(sc.x, sc.z);
      ctx.strokeStyle = '#f87171';
      ctx.beginPath();
      ctx.arc(pt.px, pt.py, 22, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Backscatter scale bar (illustrative)
    const grad = ctx.createLinearGradient(PIP_W - 14, 18, PIP_W - 14, PIP_H - 18);
    grad.addColorStop(0, '#ef4444');
    grad.addColorStop(0.5, '#facc15');
    grad.addColorStop(1, '#0e7490');
    ctx.fillStyle = grad;
    ctx.fillRect(PIP_W - 12, 18, 5, PIP_H - 36);
    ctx.strokeStyle = 'rgba(241,245,249,0.5)';
    ctx.lineWidth = 0.75;
    ctx.strokeRect(PIP_W - 12, 18, 5, PIP_H - 36);
  }
}

export function HangarLabView({
  estop,
  onSyncEstop,
  onSyncMetrics,
  onLog,
  logs,
  engineRef,
}: HangarLabViewProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const pipRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [sensorMode, setSensorMode] = useState<SensorMode>('optical');
  const [quality, setQuality] = useState<RenderQuality>('high');
  const [paused, setPaused] = useState(false);
  const [timeScale, setTimeScale] = useState(1);
  const [cinematicTour, setCinematicTour] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [showRefVideo, setShowRefVideo] = useState(false);
  const [refPlaybackRate, setRefPlaybackRate] = useState(1);
  const [cloudCover, setCloudCover] = useState(65);
  const [looks, setLooks] = useState(3);
  const [selectedSatId, setSelectedSatId] = useState('SAT-1');
  const [activePreset, setActivePreset] = useState<CameraPreset>('overview');
  const [dockCollapsed, setDockCollapsed] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(max-width: 639px)').matches
  );
  const [showLogs, setShowLogs] = useState(false);
  const [logFilter, setLogFilter] = useState<'all' | TelemetryEntry['type']>('all');
  const [contextLost, setContextLost] = useState(false);
  const [webglError, setWebglError] = useState<string | null>(null);
  const refVideoEl = useRef<HTMLVideoElement | null>(null);

  const [hudState, setHudState] = useState({
    missionState: 'IDLE',
    stormActive: false,
    handoffCount: 0,
    rerouteCount: 0,
    carX: -13.5,
    carZ: -5.5,
    carDist: 0,
    shipX: -0.5,
    shipZ: 2.5,
    shipDist: 0,
    fps: 60,
  });
  const [satList, setSatList] = useState<SatHudInfo[]>([]);

  const modeRef = useRef<SensorMode>('optical');
  const cloudRef = useRef(65);
  const looksRef = useRef(3);
  const onLogRef = useRef(onLog);
  const onSyncEstopRef = useRef(onSyncEstop);
  const onSyncMetricsRef = useRef(onSyncMetrics);
  const estopRef = useRef(estop);
  const selectedSatRef = useRef(selectedSatId);

  useEffect(() => {
    modeRef.current = sensorMode;
    cloudRef.current = cloudCover;
    looksRef.current = looks;
    onLogRef.current = onLog;
    onSyncEstopRef.current = onSyncEstop;
    onSyncMetricsRef.current = onSyncMetrics;
    estopRef.current = estop;
    selectedSatRef.current = selectedSatId;
  });

  useEffect(() => {
    if (!mountRef.current) return;
    let engine: HangarLabEngine | null = null;
    try {
      engine = new HangarLabEngine(mountRef.current, {
        onSelectSat: (id) => {
          setSelectedSatId(id);
          onLogRef.current({
            ts: new Date().toISOString(),
            schema: '1.0',
            src: 'sim',
            type: 'sensor',
            message: `Focused telemetry beam on ${id}.`,
            payload: { satellite: id },
          });
        },
        onFrameHud: (snap, sats, fps) => {
          setHudState({
            missionState: snap.state,
            stormActive: snap.stormActive,
            handoffCount: snap.handoffCount,
            rerouteCount: snap.rerouteCount,
            carX: snap.carAlpha.x,
            carZ: snap.carAlpha.z,
            carDist: snap.carAlpha.distanceTraveled,
            shipX: snap.shipNeptune.x,
            shipZ: snap.shipNeptune.z,
            shipDist: snap.shipNeptune.distanceTraveled,
            fps,
          });
          onSyncMetricsRef.current({
            missionState: snap.state,
            stormActive: snap.stormActive,
            handoffCount: snap.handoffCount,
            rerouteCount: snap.rerouteCount,
            carX: snap.carAlpha.x,
            carZ: snap.carAlpha.z,
            carDist: snap.carAlpha.distanceTraveled,
            shipX: snap.shipNeptune.x,
            shipZ: snap.shipNeptune.z,
            shipDist: snap.shipNeptune.distanceTraveled,
            selectedSatId: selectedSatRef.current,
            sensorMode: modeRef.current,
            cloudCover: cloudRef.current,
            looks: looksRef.current,
          });
          setSatList(sats);
          drawNadirPip(pipRef.current, snap, sats, modeRef.current, cloudRef.current, looksRef.current);
        },
        onSwarmEvent: (ev: SwarmEvent) => {
          onLogRef.current({
            ts: new Date().toISOString(),
            schema: '1.0',
            src: 'sim',
            type: ev.type,
            message: ev.message,
            payload: ev.payload,
          });
          if (ev.type === 'estop') {
            onSyncEstopRef.current(ev.payload?.state === 'ESTOP');
          }
        },
        onContextLost: (lost) => setContextLost(lost),
      });
      setWebglError(null);
      engineRef.current = engine;
      // The engine is rebuilt on every visit to this tab: re-apply a latched E-stop.
      if (estopRef.current) engine.mission.triggerEstop();
      onLogRef.current({
        ts: new Date().toISOString(),
        schema: '1.0',
        src: 'system',
        type: 'state',
        message: '3D Hangar Digital Twin initialized (32×20 A* grid, 6 Nimbus SAR satellites).',
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'WebGL initialization failed.';
      setWebglError(msg);
      onLogRef.current({
        ts: new Date().toISOString(),
        schema: '1.0',
        src: 'system',
        type: 'state',
        message: `WebGL unavailable: ${msg}`,
      });
    }

    return () => {
      engineRef.current = null;
      engine?.dispose();
    };
  }, [engineRef]);

  // Keyboard shortcuts: M = Start Handoff, H = Toggle Controls Dock
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const k = e.key.toLowerCase();
      if (k === 'm') {
        engineRef.current?.mission.startMission();
      } else if (k === 'h') {
        setDockCollapsed((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [engineRef]);

  const handleMode = (mode: SensorMode) => {
    setSensorMode(mode);
    engineRef.current?.setSensorMode(mode);
    onLog({
      ts: new Date().toISOString(),
      schema: '1.0',
      src: 'sim',
      type: 'sensor',
      message:
        mode === 'sar'
          ? 'Illustrative X-band SAR mode enabled (multiplicative speckle shader).'
          : 'Optical sensor mode enabled (cloud occlusion active).',
    });
  };

  const handleCloud = (val: number) => {
    setCloudCover(val);
    engineRef.current?.setCloudCover(val);
  };

  const handleLooks = (val: number) => {
    setLooks(val);
    engineRef.current?.setLooks(val);
  };

  const handlePreset = (preset: CameraPreset) => {
    setActivePreset(preset);
    setCinematicTour(false);
    engineRef.current?.setCinematicTour(false);
    engineRef.current?.setCameraPreset(preset);
  };

  const handleQuality = (q: RenderQuality) => {
    setQuality(q);
    engineRef.current?.setQualityPreset(q);
    onLog({
      ts: new Date().toISOString(),
      schema: '1.0',
      src: 'system',
      type: 'sensor',
      message: `Render quality set to ${q.toUpperCase()} (${q === 'ultra' ? 'up to 2.5× DPR · 12 Mbps' : q === 'high' ? 'up to 1.5× DPR · 8 Mbps' : '1× DPR · 4 Mbps'}).`,
    });
  };

  const handleTogglePause = () => {
    const next = !paused;
    setPaused(next);
    engineRef.current?.setPaused(next);
  };

  const handleTimeScale = (scale: number) => {
    setTimeScale(scale);
    engineRef.current?.setTimeScale(scale);
  };

  const handleToggleTour = () => {
    const next = !cinematicTour;
    setCinematicTour(next);
    engineRef.current?.setCinematicTour(next);
  };

  const handleToggleRecord = async () => {
    const engine = engineRef.current;
    if (!engine) return;
    if (!isRecording) {
      const targetFps = quality === 'standard' ? 30 : 60;
      const started = engine.startRecording(targetFps);
      if (started) {
        setIsRecording(true);
        onLog({
          ts: new Date().toISOString(),
          schema: '1.0',
          src: 'system',
          type: 'state',
          message: `Recording live 3D animation (${quality.toUpperCase()} · ${targetFps} FPS WebM).`,
        });
      } else {
        onLog({
          ts: new Date().toISOString(),
          schema: '1.0',
          src: 'system',
          type: 'state',
          message: 'Live canvas recording is unavailable in this browser.',
        });
      }
    } else {
      const blob = await engine.stopRecording();
      setIsRecording(false);
      if (blob) {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `iride-lab-${quality}-${Date.now()}.webm`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        onLog({
          ts: new Date().toISOString(),
          schema: '1.0',
          src: 'system',
          type: 'state',
          message: `Saved WebM animation (${(blob.size / (1024 * 1024)).toFixed(2)} MB).`,
        });
      }
    }
  };

  const filteredLogs = logFilter === 'all' ? logs : logs.filter((l) => l.type === logFilter);

  const handleExportCsv = () => {
    const header = 'timestamp,src,type,message\n';
    const rows = filteredLogs
      .map((l) => `${l.ts},${l.src},${l.type},"${l.message.replace(/"/g, '""')}"`)
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `iride-telemetry-${Date.now()}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleSelectSat = (id: string) => {
    setSelectedSatId(id);
    engineRef.current?.selectSatellite(id);
  };

  const handleUploadMap = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      engineRef.current?.applyCustomMapImage(file);
    }
    e.target.value = '';
  };

  const selectedSat = satList.find((s) => s.id === selectedSatId);

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#161d27]">
      {/* Isolated WebGL mount container */}
      <div ref={mountRef} className="h-full w-full" />

      {/* WebGL unavailable / init error fallback */}
      {webglError && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#070B12]/95 p-6">
          <div className="max-w-md border border-slate-700 bg-[#0F172A] p-5 text-center">
            <h2 className="font-display text-base font-semibold text-slate-100">
              3D WebGL View Unavailable
            </h2>
            <p className="mt-2 font-mono-tabular text-xs text-amber-300">{webglError}</p>
            <p className="mt-2 text-xs text-slate-400">
              Enable hardware acceleration in your browser or use the Orbital Map, Specs, and CAD &amp; Code tabs above.
            </p>
          </div>
        </div>
      )}

      {/* Context lost fallback */}
      {contextLost && !webglError && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#070B12]/90">
          <div className="border border-slate-700 bg-slate-900 px-6 py-4 text-sm text-slate-200">
            WebGL rendering context interrupted. Restoring laboratory scene...
          </div>
        </div>
      )}

      {/* Minimal Top-Left Scene Readout (Static Text, Zero Pills) */}
      <div className="pointer-events-none absolute top-4 left-4 z-10 flex flex-col gap-1 border border-slate-800 bg-[#070B12]/88 px-3.5 py-2.5 text-xs">
        <div className="flex items-center gap-2 font-display text-sm font-semibold text-slate-100">
          <span>{hudState.missionState === 'ESTOP' ? 'STOPPED (E-STOP)' : `Mission · ${hudState.missionState.replace(/_/g, ' ')}`}</span>
          <span className="text-slate-600" aria-hidden="true">|</span>
          <span className="font-mono-tabular text-xs font-medium text-cyan-400">
            {selectedSat ? selectedSat.label : selectedSatId}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2 font-mono-tabular text-[11px] text-slate-400">
          <span>{sensorMode === 'sar' ? 'Illustrative SAR (not real radar)' : `Optical · Cloud ${cloudCover}%`}</span>
          <span aria-hidden="true">·</span>
          <span>{quality.toUpperCase()} {hudState.fps} FPS</span>
          <span aria-hidden="true">·</span>
          <span>Handoffs {hudState.handoffCount}</span>
          <span aria-hidden="true">·</span>
          <span>Reroutes {hudState.rerouteCount}</span>
        </div>
        {estop && (
          <div className="mt-1 font-mono-tabular text-[11px] font-medium text-red-400">
            Emergency stop latched — press C or click Clear Stop to resume.
          </div>
        )}
      </div>

      {/* Live Satellite Nadir PiP (Bottom-Right) */}
      <div className="absolute right-4 bottom-4 z-10 hidden w-[282px] border border-slate-700 bg-[#070B12]/92 md:block">
        <div className="flex items-center justify-between border-b border-slate-800 px-2.5 py-1.5 font-mono-tabular text-[11px]">
          <span className="text-cyan-400">
            {selectedSatId} Nadir · {sensorMode === 'sar' ? 'SAR Sim' : 'Optical'}
          </span>
          <span className="text-slate-400">
            {hudState.carX.toFixed(1)}, {hudState.shipZ.toFixed(1)}
          </span>
        </div>
        <canvas ref={pipRef} width={PIP_W} height={PIP_H} className="block h-[175px] w-[280px]" />
        <div className="flex items-center justify-between border-t border-slate-800 px-2.5 py-1 font-mono-tabular text-[10px] text-slate-400">
          <span>{sensorMode === 'sar' ? `Multi-look L=${looks}` : 'Cloud occluded'}</span>
          <span>{hudState.stormActive ? 'Storm reroute ON' : 'Clear lane'}</span>
        </div>
      </div>

      {/* Toggleable Phase 2.5 Telemetry & Analytics Drawer */}
      {showLogs && (
        <div className="absolute top-[102px] left-4 z-20 flex max-h-[340px] w-[380px] max-w-[92vw] flex-col border border-slate-800 bg-[#070B12]/94">
          <div className="flex items-center justify-between border-b border-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200">
            <span>Telemetry & Path Analytics</span>
            <div className="flex items-center gap-2">
              <button
                onClick={handleExportCsv}
                className="flex items-center gap-1 text-[11px] text-cyan-400 hover:text-cyan-300 whitespace-nowrap"
              >
                <Download className="h-3 w-3" />
                CSV
              </button>
              <button
                onClick={() => setShowLogs(false)}
                className="text-[11px] text-slate-400 hover:text-slate-100 whitespace-nowrap"
              >
                Close
              </button>
            </div>
          </div>
          <div className="grid grid-cols-3 border-b border-slate-800 bg-[#0F172A]/80 px-3 py-2 font-mono-tabular text-[10.5px]">
            <div>
              <div className="text-slate-500">CAR-ALPHA</div>
              <div className="text-slate-100">{hudState.carDist.toFixed(1)} u</div>
            </div>
            <div>
              <div className="text-slate-500">SHIP-NEPTUNE</div>
              <div className="text-slate-100">{hudState.shipDist.toFixed(1)} u</div>
            </div>
            <div>
              <div className="text-slate-500">LINK SOURCE</div>
              <div className="text-amber-400">Simulated</div>
            </div>
          </div>
          <div className="flex items-center gap-1 border-b border-slate-800 bg-[#0B1220] px-2.5 py-1.5">
            {(['all', 'state', 'link', 'estop', 'sensor'] as Array<'all' | TelemetryEntry['type']>).map((flt) => (
              <button
                key={flt}
                onClick={() => setLogFilter(flt)}
                className={`px-2 py-0.5 font-mono-tabular text-[10px] uppercase transition-colors whitespace-nowrap shrink-0 ${
                  logFilter === flt
                    ? 'bg-cyan-500 font-semibold text-slate-950'
                    : 'text-slate-400 hover:bg-slate-800 hover:text-slate-100'
                }`}
              >
                {flt === 'estop' ? 'E-Stop' : flt}
              </button>
            ))}
            <span className="ml-auto font-mono-tabular text-[10px] text-slate-500 whitespace-nowrap">
              {filteredLogs.length}/{logs.length}
            </span>
          </div>
          <div className="lab-scroll overflow-y-auto px-3 py-2 font-mono-tabular text-[11px] leading-relaxed">
            {filteredLogs.length === 0 ? (
              <div className="text-slate-500">
                {logs.length === 0 ? 'No telemetry events yet.' : `No ${logFilter} events recorded.`}
              </div>
            ) : (
              filteredLogs.slice(0, 40).map((entry, idx) => (
                <div
                  key={`${entry.ts}-${idx}`}
                  className="border-b border-slate-800/70 py-1 last:border-b-0"
                >
                  <span className="text-slate-500">{entry.ts.slice(11, 19)}</span>{' '}
                  <span
                    className={
                      entry.type === 'estop'
                        ? 'text-red-400'
                        : entry.type === 'link'
                          ? 'text-amber-400'
                          : 'text-cyan-400'
                    }
                  >
                    {entry.type.toUpperCase()}
                  </span>{' '}
                  <span className="text-slate-200">{entry.message}</span>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Collapsible Unified Bottom Control Dock */}
      <div
        className={`absolute bottom-4 left-1/2 z-20 w-[min(780px,94vw)] -translate-x-1/2 transition-transform duration-200 ease-out md:left-[calc(50%-100px)] ${
          dockCollapsed ? 'translate-y-[calc(100%-30px)]' : 'translate-y-0'
        }`}
      >
        <div className="flex justify-center">
          <button
            onClick={() => setDockCollapsed((c) => !c)}
            className="flex items-center gap-1.5 border border-b-0 border-slate-700 bg-[#0F172A]/95 px-3 py-1 text-[11px] font-medium text-slate-300 transition-colors hover:text-white whitespace-nowrap shrink-0"
          >
            {dockCollapsed ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            <span>{dockCollapsed ? 'Show Controls (H)' : 'Hide Controls (H)'}</span>
          </button>
        </div>

        <div className="border border-slate-700 bg-[#0F172A]/95 px-3.5 py-3">
          {/* Row 1: Sensor Mode, Sliders, Mission Actions */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2.5">
            {/* Optical vs Illustrative SAR */}
            <div className="flex items-center gap-1 border border-slate-700 bg-[#070B12] p-0.5">
              <button
                onClick={() => handleMode('optical')}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  sensorMode === 'optical'
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Eye className="h-3.5 w-3.5" />
                Optical
              </button>
              <button
                onClick={() => handleMode('sar')}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  sensorMode === 'sar'
                    ? 'bg-cyan-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Radio className="h-3.5 w-3.5" />
                Illustrative SAR
              </button>
            </div>

            {/* Cloud Cover / Multi-look Slider */}
            {sensorMode === 'optical' ? (
              <div className="flex min-w-[140px] flex-1 flex-col gap-1">
                <div className="flex justify-between font-mono-tabular text-[11px] text-slate-300">
                  <span>Cloud Cover</span>
                  <span>{cloudCover}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={cloudCover}
                  onChange={(e) => handleCloud(Number(e.target.value))}
                  className="lab-slider lab-slider-amber w-full"
                />
              </div>
            ) : (
              <div className="flex min-w-[140px] flex-1 flex-col gap-1">
                <div className="flex justify-between font-mono-tabular text-[11px] text-slate-300">
                  <span>Multi-Look (Speckle)</span>
                  <span>{looks} looks</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={8}
                  step={1}
                  value={looks}
                  onChange={(e) => handleLooks(Number(e.target.value))}
                  className="lab-slider w-full"
                />
              </div>
            )}

            {/* Mission Triggers */}
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                onClick={() => engineRef.current?.mission.startMission()}
                disabled={estop}
                className="flex items-center gap-1.5 bg-cyan-500 px-3 py-1.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0"
              >
                <Play className="h-3.5 w-3.5" />
                Start Handoff
              </button>
              <button
                onClick={() => engineRef.current?.toggleStorm()}
                className={`flex items-center gap-1.5 border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  hudState.stormActive
                    ? 'border-red-500 bg-red-500/20 text-red-200'
                    : 'border-slate-700 bg-[#162033] text-slate-200 hover:border-slate-500'
                }`}
              >
                <CloudRain className="h-3.5 w-3.5" />
                {hudState.stormActive ? 'Clear Storm' : 'Sea Storm'}
              </button>
              <button
                onClick={() => engineRef.current?.resetAll()}
                className="flex items-center gap-1 border border-slate-700 bg-[#162033] px-2.5 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:border-slate-500 hover:text-white whitespace-nowrap shrink-0"
                title="Reset mission and storm"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset
              </button>
            </div>
          </div>

          {/* Row 2: Satellite selector, Camera presets, Map upload, Telemetry log */}
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-2.5">
            <div className="flex items-center gap-1">
              {['SAT-1', 'SAT-2', 'SAT-3', 'SAT-4', 'SAT-5', 'SAT-6'].map((id) => (
                <button
                  key={id}
                  onClick={() => handleSelectSat(id)}
                  className={`px-2 py-1 font-mono-tabular text-[11px] transition-colors whitespace-nowrap shrink-0 ${
                    selectedSatId === id
                      ? 'bg-slate-200 font-semibold text-slate-950'
                      : 'text-slate-400 hover:bg-slate-800 hover:text-slate-100'
                  }`}
                >
                  {id}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <div className="flex items-center gap-1 text-slate-400">
                <Camera className="h-3.5 w-3.5" />
                {(['overview', 'pier', 'gantry', 'topdown'] as CameraPreset[]).map((preset) => (
                  <button
                    key={preset}
                    onClick={() => handlePreset(preset)}
                    className={`px-2 py-1 text-[11px] capitalize transition-colors whitespace-nowrap shrink-0 ${
                      activePreset === preset
                        ? 'bg-slate-700 text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {preset === 'topdown' ? 'Top' : preset}
                  </button>
                ))}
              </div>

              <span className="text-slate-700" aria-hidden="true">|</span>

              <button
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center gap-1 px-2 py-1 text-[11px] text-slate-300 hover:bg-slate-800 hover:text-white whitespace-nowrap shrink-0"
              >
                <Upload className="h-3.5 w-3.5" />
                Map Image
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleUploadMap}
                className="hidden"
              />

              <button
                onClick={() => setShowLogs((s) => !s)}
                className={`flex items-center gap-1 px-2 py-1 text-[11px] transition-colors whitespace-nowrap shrink-0 ${
                  showLogs ? 'bg-slate-700 text-white' : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <ScrollText className="h-3.5 w-3.5" />
                Log ({logs.length})
              </button>
            </div>
          </div>

          {/* Row 3: Video Animation Quality, Playback Speed, Cinematic Tour & Recording */}
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-0.5 border border-slate-700 bg-[#070B12] p-0.5">
                {(['standard', 'high', 'ultra'] as RenderQuality[]).map((q) => (
                  <button
                    key={q}
                    onClick={() => handleQuality(q)}
                    className={`px-2 py-1 font-mono-tabular text-[10.5px] uppercase transition-colors whitespace-nowrap shrink-0 ${
                      quality === q
                        ? 'bg-cyan-500 font-semibold text-slate-950'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {q === 'standard' ? 'Std' : q}
                  </button>
                ))}
              </div>

              <button
                onClick={handleTogglePause}
                className="flex items-center gap-1 border border-slate-700 bg-[#162033] px-2 py-1 text-[11px] text-slate-200 hover:border-slate-500 whitespace-nowrap shrink-0"
              >
                {paused ? <Play className="h-3 w-3" /> : <Pause className="h-3 w-3" />}
                {paused ? 'Resume' : 'Pause'}
              </button>

              <div className="flex items-center gap-0.5 border border-slate-700 bg-[#070B12] p-0.5">
                {[0.5, 1, 2].map((spd) => (
                  <button
                    key={spd}
                    onClick={() => handleTimeScale(spd)}
                    className={`px-1.5 py-1 font-mono-tabular text-[10.5px] transition-colors whitespace-nowrap shrink-0 ${
                      timeScale === spd
                        ? 'bg-slate-200 font-semibold text-slate-950'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {spd}×
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                onClick={handleToggleTour}
                className={`flex items-center gap-1 border px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                  cinematicTour
                    ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                    : 'border-slate-700 bg-[#162033] text-slate-200 hover:border-slate-500'
                }`}
              >
                <Clapperboard className="h-3.5 w-3.5" />
                {cinematicTour ? 'Stop Tour' : 'Cinematic Tour'}
              </button>

              <button
                onClick={handleToggleRecord}
                className={`flex items-center gap-1 border px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                  isRecording
                    ? 'border-red-500 bg-red-600 text-white hover:bg-red-500'
                    : 'border-slate-700 bg-[#162033] text-slate-200 hover:border-slate-500'
                }`}
              >
                {isRecording ? <Square className="h-3 w-3" /> : <Video className="h-3.5 w-3.5" />}
                {isRecording ? 'Stop & Save' : 'Record WebM'}
              </button>

              <button
                onClick={() => setShowRefVideo(true)}
                className="flex items-center gap-1 border border-amber-500/50 bg-amber-500/10 px-2.5 py-1 text-[11px] font-medium text-amber-200 transition-colors hover:bg-amber-500/20 whitespace-nowrap shrink-0"
              >
                <Film className="h-3.5 w-3.5" />
                Ref Video
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Reference Showcase Video Player Modal */}
      {showRefVideo && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#070B12]/90 p-4">
          <div className="flex w-full max-w-4xl flex-col border border-slate-700 bg-[#0F172A]">
            <div className="flex items-center justify-between border-b border-slate-800 px-4 py-2.5">
              <div>
                <h3 className="font-display text-sm font-semibold text-slate-100">
                  Reference Animation Showcase
                </h3>
                <p className="font-mono-tabular text-[11px] text-slate-400">
                  Source clip: gemini_generated_video_8874c7fe_a60f2895.mp4 · Playback speed {refPlaybackRate}×
                </p>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={`${import.meta.env.BASE_URL}assets/aistudio/gemini_generated_video_8874c7fe_a60f2895.mp4`}
                  download="iride-reference-animation.mp4"
                  className="flex items-center gap-1 border border-slate-700 bg-[#162033] px-2.5 py-1 text-[11px] text-slate-200 hover:border-slate-500 whitespace-nowrap"
                >
                  <Download className="h-3.5 w-3.5" />
                  MP4
                </a>
                <button
                  onClick={() => setShowRefVideo(false)}
                  className="p-1 text-slate-400 hover:text-white"
                  aria-label="Close reference video"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="bg-black">
              <video
                ref={refVideoEl}
                src={`${import.meta.env.BASE_URL}assets/aistudio/gemini_generated_video_8874c7fe_a60f2895.mp4`}
                controls
                loop
                autoPlay
                playsInline
                onLoadedMetadata={(e) => {
                  e.currentTarget.playbackRate = refPlaybackRate;
                }}
                className="max-h-[65vh] w-full object-contain"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 px-4 py-2 font-mono-tabular text-[11px]">
              <span className="text-slate-400">
                Use Cinematic Tour + Record WebM in the 3D Lab to capture higher-resolution 60 FPS animations.
              </span>
              <div className="flex items-center gap-1">
                <span className="text-slate-500 mr-1">Speed:</span>
                {[0.5, 1, 1.5, 2].map((r) => (
                  <button
                    key={r}
                    onClick={() => {
                      setRefPlaybackRate(r);
                      if (refVideoEl.current) refVideoEl.current.playbackRate = r;
                    }}
                    className={`px-2 py-0.5 ${
                      refPlaybackRate === r
                        ? 'bg-cyan-500 font-semibold text-slate-950'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {r}×
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
