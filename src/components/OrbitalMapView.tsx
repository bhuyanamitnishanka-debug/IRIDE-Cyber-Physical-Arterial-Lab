import { useEffect, useRef, useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  Map as GoogleMap,
  useMap,
} from '@vis.gl/react-google-maps';
import { Eye, Pause, Play, Radio, RotateCcw, Upload } from 'lucide-react';
import type { TelemetryEntry } from '../data/irideData';

const ROME_COAST = { lat: 41.8025, lng: 12.251 };

interface OrbitalSat {
  id: string;
  label: string;
  dLat: number;
  dLng: number;
  isVespa?: boolean;
}

const INITIAL_OFFSETS: OrbitalSat[] = [
  { id: 'SAT-1', label: 'NIMBUS-SAR-1', dLat: -0.22, dLng: -0.32 },
  { id: 'SAT-2', label: 'NIMBUS-SAR-2', dLat: -0.14, dLng: -0.25 },
  { id: 'SAT-3', label: 'NIMBUS-SAR-3', dLat: -0.06, dLng: -0.18 },
  { id: 'SAT-4', label: 'NIMBUS-SAR-4', dLat: 0.02, dLng: -0.11 },
  { id: 'SAT-5', label: 'NIMBUS-SAR-5', dLat: 0.1, dLng: -0.04 },
  { id: 'SAT-6', label: 'NIMBUS-SAR-6 (Vespa+R)', dLat: 0.18, dLng: 0.03, isVespa: true },
];

interface SatOverlayLayerProps {
  positions: { id: string; lat: number; lng: number }[];
  isSar: boolean;
}

function SatOverlayLayer({ positions, isSar }: SatOverlayLayerProps) {
  const map = useMap();
  const circlesRef = useRef<Record<string, google.maps.Circle>>({});
  const trackRef = useRef<google.maps.Polyline | null>(null);

  useEffect(() => {
    if (!map) return;

    const strokeColor = isSar ? '#22d3ee' : '#f59e0b';
    const fillColor = isSar ? '#06b6d4' : '#fbbf24';

    positions.forEach((p) => {
      const existing = circlesRef.current[p.id];
      if (!existing) {
        circlesRef.current[p.id] = new google.maps.Circle({
          map,
          center: { lat: p.lat, lng: p.lng },
          radius: 4200,
          strokeColor,
          strokeOpacity: 0.85,
          strokeWeight: 1.5,
          fillColor,
          fillOpacity: isSar ? 0.2 : 0.12,
          clickable: false,
        });
      } else {
        existing.setCenter({ lat: p.lat, lng: p.lng });
        existing.setOptions({
          strokeColor,
          fillColor,
          fillOpacity: isSar ? 0.2 : 0.12,
        });
      }
    });

    const path = positions.map((p) => ({ lat: p.lat, lng: p.lng }));
    if (!trackRef.current) {
      trackRef.current = new google.maps.Polyline({
        map,
        path,
        strokeColor,
        strokeOpacity: 0.8,
        strokeWeight: 2,
      });
    } else {
      trackRef.current.setPath(path);
      trackRef.current.setOptions({ strokeColor });
    }
  }, [map, positions, isSar]);

  useEffect(() => {
    return () => {
      Object.values(circlesRef.current).forEach((c) => c.setMap(null));
      circlesRef.current = {};
      if (trackRef.current) {
        trackRef.current.setMap(null);
        trackRef.current = null;
      }
    };
  }, []);

  return null;
}

const ROMAN_EMPIRE_COORDS = [
  { lat: 55.0, lng: -3.5 },
  { lat: 51.5, lng: 5.5 },
  { lat: 47.5, lng: 16.5 },
  { lat: 45.5, lng: 28.0 },
  { lat: 41.0, lng: 39.0 },
  { lat: 33.5, lng: 36.5 },
  { lat: 30.0, lng: 31.2 },
  { lat: 32.5, lng: 13.0 },
  { lat: 35.8, lng: -5.8 },
  { lat: 43.3, lng: -8.4 },
  { lat: 48.5, lng: -4.5 },
];

const ROMAN_ARTERIAL_ROADS = [
  { lat: 51.5, lng: -0.12 },
  { lat: 48.85, lng: 2.35 },
  { lat: 45.76, lng: 4.83 },
  { lat: 41.9, lng: 12.49 },
  { lat: 40.63, lng: 17.94 },
  { lat: 41.32, lng: 19.45 },
  { lat: 40.64, lng: 22.94 },
  { lat: 41.01, lng: 28.97 },
];

const EUROPE_BOUNDS = {
  north: 57.0,
  south: 29.0,
  east: 39.5,
  west: -11.0,
};

interface RomanOverlayLayerProps {
  showRoman: boolean;
  customOverlayUrl: string | null;
  overlayOpacity: number;
}

function RomanOverlayLayer({ showRoman, customOverlayUrl, overlayOpacity }: RomanOverlayLayerProps) {
  const map = useMap();
  const polyRef = useRef<google.maps.Polygon | null>(null);
  const roadRef = useRef<google.maps.Polyline | null>(null);
  const groundRef = useRef<google.maps.GroundOverlay | null>(null);

  useEffect(() => {
    if (!map) return;
    if (showRoman) {
      if (!polyRef.current) {
        polyRef.current = new google.maps.Polygon({
          paths: ROMAN_EMPIRE_COORDS,
          strokeColor: '#dc2626',
          strokeOpacity: 0.85,
          strokeWeight: 2,
          fillColor: '#991b1b',
          fillOpacity: 0.14,
          clickable: false,
          map,
        });
      } else {
        polyRef.current.setMap(map);
      }
      if (!roadRef.current) {
        roadRef.current = new google.maps.Polyline({
          path: ROMAN_ARTERIAL_ROADS,
          geodesic: true,
          strokeColor: '#fbbf24',
          strokeOpacity: 0.88,
          strokeWeight: 2.5,
          clickable: false,
          map,
        });
      } else {
        roadRef.current.setMap(map);
      }
      map.panTo({ lat: 43.5, lng: 14.0 });
      map.setZoom(4);
    } else {
      polyRef.current?.setMap(null);
      roadRef.current?.setMap(null);
    }
  }, [map, showRoman]);

  useEffect(() => {
    if (!map) return;
    if (groundRef.current) {
      groundRef.current.setMap(null);
      groundRef.current = null;
    }
    if (customOverlayUrl) {
      groundRef.current = new google.maps.GroundOverlay(customOverlayUrl, EUROPE_BOUNDS, {
        opacity: overlayOpacity / 100,
      });
      groundRef.current.setMap(map);
      map.panTo({ lat: 43.5, lng: 14.0 });
      map.setZoom(4);
    }
  }, [map, customOverlayUrl]);

  useEffect(() => {
    groundRef.current?.setOpacity(overlayOpacity / 100);
  }, [overlayOpacity]);

  useEffect(() => {
    return () => {
      polyRef.current?.setMap(null);
      roadRef.current?.setMap(null);
      groundRef.current?.setMap(null);
    };
  }, []);

  return null;
}

interface OrbitalMapViewProps {
  estop: boolean;
  onLog: (entry: TelemetryEntry) => void;
}

export function OrbitalMapView({ estop, onLog }: OrbitalMapViewProps) {
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;
  const [sensorMode, setSensorMode] = useState<'optical' | 'sar'>('optical');
  const [cloudPct, setCloudPct] = useState(75);
  const [running, setRunning] = useState(false);
  const [shift, setShift] = useState(0);
  const [selectedSat, setSelectedSat] = useState('SAT-1');
  const [showRoman, setShowRoman] = useState(false);
  const [customOverlayUrl, setCustomOverlayUrl] = useState<string | null>(null);
  const [overlayOpacity, setOverlayOpacity] = useState(70);
  const overlayInputRef = useRef<HTMLInputElement | null>(null);

  const handleOverlayUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCustomOverlayUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  useEffect(() => {
    if (!running || estop) return;
    const id = window.setInterval(() => {
      setShift((prev) => (prev + 0.009 > 0.42 ? -0.35 : prev + 0.009));
    }, 180);
    return () => window.clearInterval(id);
  }, [running, estop]);

  const positions = INITIAL_OFFSETS.map((o) => ({
    ...o,
    lat: ROME_COAST.lat + o.dLat + shift * 0.65,
    lng: ROME_COAST.lng + o.dLng + shift * 0.88,
  }));

  const isSar = sensorMode === 'sar';
  const activeSat = positions.find((p) => p.id === selectedSat) ?? positions[0];

  const handleTogglePass = () => {
    if (estop) return;
    const next = !running;
    setRunning(next);
    onLog({
      ts: new Date().toISOString(),
      schema: '1.0',
      src: 'orbital',
      type: 'state',
      message: next
        ? 'Started 6-satellite Nimbus SAR coastal formation pass over Rome / Fiumicino.'
        : 'Paused orbital formation pass.',
    });
  };

  const handleReset = () => {
    setRunning(false);
    setShift(0);
  };

  return (
    <div className="flex h-full w-full flex-col bg-[#070B12] lg:flex-row">
      {/* Compact Left Control Column */}
      <aside className="flex w-full shrink-0 flex-col gap-5 border-b border-slate-800 bg-[#0F172A] p-5 lg:w-[320px] lg:border-r lg:border-b-0">
        <div>
          <h2 className="font-display text-lg font-semibold text-slate-100">
            Rome & Tyrrhenian Coast
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-slate-400">
            Simulated 6-satellite Nimbus SAR coastal pass over Fiumicino Airport, Tiber River mouth, and Ostia shoreline.
          </p>
        </div>

        {/* Sensor Toggle */}
        <div className="space-y-2 border-t border-slate-800 pt-4">
          <div className="text-xs font-medium text-slate-300">Sensor Visualization Mode</div>
          <div className="flex items-center gap-1 border border-slate-700 bg-[#070B12] p-0.5">
            <button
              onClick={() => setSensorMode('optical')}
              className={`flex flex-1 items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                !isSar ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              <Eye className="h-3.5 w-3.5" />
              Optical
            </button>
            <button
              onClick={() => setSensorMode('sar')}
              className={`flex flex-1 items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                isSar ? 'bg-cyan-500 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              <Radio className="h-3.5 w-3.5" />
              Illustrative SAR
            </button>
          </div>
          <p className="text-[11px] leading-relaxed text-slate-400">
            {isSar
              ? 'Illustrative SAR view: cloud veil bypassed and radar backscatter styling applied. Not calibrated satellite radar data.'
              : 'Optical sensors rely on reflected sunlight and are obstructed by dense cloud cover.'}
          </p>
        </div>

        {/* Cloud Cover Slider */}
        <div className="space-y-2 border-t border-slate-800 pt-4">
          <div className="flex justify-between font-mono-tabular text-xs text-slate-300">
            <span>Simulated Cloud Veil</span>
            <span>{cloudPct}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            value={cloudPct}
            onChange={(e) => setCloudPct(Number(e.target.value))}
            className="lab-slider lab-slider-amber w-full"
          />
        </div>

        {/* Pass Controls */}
        <div className="space-y-2 border-t border-slate-800 pt-4">
          <div className="text-xs font-medium text-slate-300">Formation Pass Controls</div>
          <div className="flex gap-2">
            <button
              onClick={handleTogglePass}
              disabled={estop}
              className="flex flex-1 items-center justify-center gap-1.5 bg-cyan-500 px-3 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap"
            >
              {running ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              {running ? 'Pause Pass' : 'Start Pass'}
            </button>
            <button
              onClick={handleReset}
              className="flex items-center justify-center gap-1 border border-slate-700 bg-[#162033] px-3 py-2 text-xs font-medium text-slate-200 hover:border-slate-500 whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </button>
          </div>
        </div>

        {/* Selected Spacecraft Readout */}
        <div className="space-y-2 border-t border-slate-800 pt-4">
          <div className="text-xs font-medium text-slate-300">Spacecraft Readout</div>
          <div className="grid grid-cols-3 gap-1">
            {positions.map((sat) => (
              <button
                key={sat.id}
                onClick={() => setSelectedSat(sat.id)}
                className={`px-2 py-1 font-mono-tabular text-[11px] transition-colors ${
                  selectedSat === sat.id
                    ? 'bg-slate-200 font-semibold text-slate-950'
                    : 'border border-slate-800 bg-[#070B12] text-slate-400 hover:text-white'
                }`}
              >
                {sat.id}
              </button>
            ))}
          </div>
          <dl className="mt-2 space-y-1.5 border border-slate-800 bg-[#070B12] p-3 font-mono-tabular text-[11px]">
            <div className="flex justify-between">
              <dt className="text-slate-500">Spacecraft</dt>
              <dd className="text-cyan-400">{activeSat.label}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">Latitude</dt>
              <dd className="text-slate-200">{activeSat.lat.toFixed(4)}° N</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">Longitude</dt>
              <dd className="text-slate-200">{activeSat.lng.toFixed(4)}° E</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">Sim Swath</dt>
              <dd className="text-slate-200">4.2 km footprint</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">Altitude</dt>
              <dd className="text-amber-400">~550 km (unverified)</dd>
            </div>
          </dl>
        </div>

        {/* Historical Roman Empire & Custom Map Overlay */}
        <div className="space-y-2 border-t border-slate-800 pt-4">
          <div className="text-xs font-medium text-slate-300">Historical Overlay</div>
          <button
            onClick={() => setShowRoman((prev) => !prev)}
            className={`w-full border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              showRoman
                ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                : 'border-slate-700 bg-[#070B12] text-slate-300 hover:border-slate-500'
            }`}
          >
            {showRoman ? 'Hide Roman Empire (117 AD)' : 'Show Roman Empire (117 AD)'}
          </button>
          <div className="flex gap-1.5">
            <button
              onClick={() => overlayInputRef.current?.click()}
              className="flex flex-1 items-center justify-center gap-1.5 border border-slate-700 bg-[#162033] px-2.5 py-1.5 text-[11px] text-slate-200 hover:border-slate-500 whitespace-nowrap"
            >
              <Upload className="h-3.5 w-3.5" />
              Upload Map Image
            </button>
            {customOverlayUrl && (
              <button
                onClick={() => setCustomOverlayUrl(null)}
                className="border border-red-500/50 bg-red-500/10 px-2.5 py-1.5 text-[11px] text-red-200 hover:bg-red-500/20 whitespace-nowrap"
              >
                Clear
              </button>
            )}
          </div>
          <input
            ref={overlayInputRef}
            type="file"
            accept="image/*"
            onChange={handleOverlayUpload}
            className="hidden"
          />
          {customOverlayUrl && (
            <div className="space-y-1">
              <div className="flex justify-between font-mono-tabular text-[10.5px] text-slate-400">
                <span>Overlay Opacity</span>
                <span>{overlayOpacity}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={overlayOpacity}
                onChange={(e) => setOverlayOpacity(Number(e.target.value))}
                className="lab-slider lab-slider-amber w-full"
              />
            </div>
          )}
        </div>
      </aside>

      {/* Main Google Maps Viewport */}
      <div className="relative min-h-[420px] flex-1 overflow-hidden">
        {!apiKey ? (
          <div className="flex h-full w-full items-center justify-center bg-[#070B12] p-6">
            <div className="max-w-md border border-slate-700 bg-[#0F172A] p-6 text-center">
              <h3 className="font-display text-base font-semibold text-slate-100">
                Google Maps API Key Not Configured
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-slate-400">
                Enable Google Maps Platform to render live satellite imagery for Rome and the Tyrrhenian Coast.
              </p>
            </div>
          </div>
        ) : (
          <div
            className="h-full w-full transition-[filter] duration-300"
            style={{
              filter: isSar ? 'grayscale(100%) contrast(155%) brightness(88%)' : 'none',
            }}
          >
            <APIProvider apiKey={apiKey} language="en" region="IT">
              <GoogleMap
                defaultCenter={ROME_COAST}
                defaultZoom={10}
                mapId="DEMO_MAP_ID"
                mapTypeId="satellite"
                gestureHandling="greedy"
                internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
                className="h-full w-full"
                style={{ width: '100%', height: '100%' }}
              >
                <SatOverlayLayer positions={positions} isSar={isSar} />
                <RomanOverlayLayer
                  showRoman={showRoman}
                  customOverlayUrl={customOverlayUrl}
                  overlayOpacity={overlayOpacity}
                />
                {positions.map((sat) => {
                  const active = sat.id === selectedSat;
                  return (
                    <AdvancedMarker
                      key={sat.id}
                      position={{ lat: sat.lat, lng: sat.lng }}
                      title={sat.label}
                      onClick={() => setSelectedSat(sat.id)}
                    >
                      <div
                        className={`flex items-center gap-1 border px-1.5 py-0.5 font-mono-tabular text-[10px] font-semibold ${
                          active
                            ? 'border-amber-300 bg-slate-950 text-amber-300'
                            : isSar
                              ? 'border-cyan-400 bg-slate-950/90 text-cyan-300'
                              : 'border-slate-300 bg-slate-950/90 text-white'
                        }`}
                      >
                        {sat.id}
                      </div>
                    </AdvancedMarker>
                  );
                })}
              </GoogleMap>
            </APIProvider>
          </div>
        )}

        {/* Simulated Cloud Veil in Optical Mode */}
        {!isSar && cloudPct > 0 && apiKey && (
          <div
            className="pointer-events-none absolute inset-0 z-10 transition-opacity duration-300"
            style={{
              opacity: cloudPct / 100,
              background:
                'radial-gradient(circle at 28% 36%, rgba(241,245,249,0.92) 8%, rgba(203,213,225,0.78) 28%, transparent 56%), radial-gradient(circle at 68% 58%, rgba(241,245,249,0.94) 10%, rgba(203,213,225,0.8) 32%, transparent 60%)',
            }}
          />
        )}

        {/* Top-Right Notice */}
        <div className="pointer-events-none absolute top-3 right-3 z-20 border border-slate-700 bg-[#070B12]/90 px-3 py-1.5 font-mono-tabular text-[11px] text-slate-200">
          {isSar ? 'Illustrative SAR Overlay · Cloud veil bypassed' : `Optical View · ${cloudPct}% cloud veil`}
        </div>
      </div>
    </div>
  );
}
