import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  AlertTriangle,
  Clock,
  MapPin,
  Navigation,
  Plus,
  Route as RouteIcon,
  Truck as TruckIcon,
  X,
} from 'lucide-react';
import { useFleet } from '../context/FleetContext';
import type { Trip, TripStatus } from '../types/fleet';
import { formatInr } from '../utils/analytics';

const INDIAN_CITY_COORDS: Record<string, { lat: number; lng: number }> = {
  delhi: { lat: 28.6139, lng: 77.209 },
  'new delhi': { lat: 28.6139, lng: 77.209 },
  gurugram: { lat: 28.4595, lng: 77.0266 },
  jaipur: { lat: 26.9124, lng: 75.7873 },
  mumbai: { lat: 19.076, lng: 72.8777 },
  'navi mumbai': { lat: 19.033, lng: 73.0297 },
  pune: { lat: 18.5204, lng: 73.8567 },
  bengaluru: { lat: 12.9716, lng: 77.5946 },
  bangalore: { lat: 12.9716, lng: 77.5946 },
  chennai: { lat: 13.0827, lng: 80.2707 },
  ahmedabad: { lat: 23.0225, lng: 72.5714 },
  surat: { lat: 21.1702, lng: 72.8311 },
  vadodara: { lat: 22.3072, lng: 73.1812 },
  indore: { lat: 22.7196, lng: 75.8577 },
  nagpur: { lat: 21.1458, lng: 79.0882 },
  hyderabad: { lat: 17.385, lng: 78.4867 },
  kolkata: { lat: 22.5726, lng: 88.3639 },
  ludhiana: { lat: 30.901, lng: 75.8573 },
  chandigarh: { lat: 30.7333, lng: 76.7794 },
  lucknow: { lat: 26.8467, lng: 80.9462 },
  kanpur: { lat: 26.4499, lng: 80.3319 },
  patna: { lat: 25.5941, lng: 85.1376 },
  bhopal: { lat: 23.2599, lng: 77.4126 },
  kochi: { lat: 9.9312, lng: 76.2673 },
  visakhapatnam: { lat: 17.6868, lng: 83.2185 },
};

function resolveIndianCoords(city: string): { lat: number; lng: number } {
  const key = city.trim().toLowerCase();
  if (INDIAN_CITY_COORDS[key]) return INDIAN_CITY_COORDS[key];
  const matchedKey = Object.keys(INDIAN_CITY_COORDS).find((k) => key.includes(k) || k.includes(key));
  if (matchedKey) return INDIAN_CITY_COORDS[matchedKey];
  return { lat: 22.9734, lng: 78.6569 };
}

function interpolatePosition(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number },
  progress: number
): { lat: number; lng: number } {
  return {
    lat: a.lat + (b.lat - a.lat) * progress,
    lng: a.lng + (b.lng - a.lng) * progress,
  };
}

type AdvancedMarkerInstance = NonNullable<ReturnType<typeof useAdvancedMarkerRef>[1]>;
type PolylineInstance = { setMap: (m: unknown) => void };

interface MarkerWithInfoProps {
  position: { lat: number; lng: number };
  label: string;
  sublabel: string;
  pinBg: string;
  pinBorder: string;
  glyphColor: string;
  glyphText: string;
  isSelected: boolean;
  onSelect: (marker: AdvancedMarkerInstance) => void;
}

const MarkerWithRef: React.FC<MarkerWithInfoProps> = ({
  position,
  label,
  pinBg,
  pinBorder,
  glyphColor,
  glyphText,
  isSelected,
  onSelect,
}) => {
  const [markerRef, marker] = useAdvancedMarkerRef();
  return (
    <AdvancedMarker
      ref={markerRef}
      position={position}
      title={label}
      zIndex={isSelected ? 1000 : 10}
      onClick={() => {
        if (marker) onSelect(marker);
      }}
    >
      <Pin background={pinBg} borderColor={pinBorder} glyphColor={glyphColor} glyph={glyphText} />
    </AdvancedMarker>
  );
};

const RouteCorridorOverlay: React.FC<{
  origin: { lat: number; lng: number };
  destination: { lat: number; lng: number };
  deviation?: boolean;
}> = ({ origin, destination, deviation }) => {
  const map = useMap();
  const routesLib = useMapsLibrary('routes');
  const mapsLib = useMapsLibrary('maps');
  const polylineRef = useRef<PolylineInstance | null>(null);

  useEffect(() => {
    if (!map || !mapsLib) return;
    let cancelled = false;

    const clearPolyline = () => {
      if (polylineRef.current) {
        polylineRef.current.setMap(null);
        polylineRef.current = null;
      }
    };

    const drawStraightFallback = () => {
      if (cancelled) return;
      clearPolyline();
      polylineRef.current = new mapsLib.Polyline({
        path: [origin, destination],
        geodesic: true,
        strokeColor: deviation ? '#EF4444' : '#F97316',
        strokeOpacity: 0.9,
        strokeWeight: 4,
        map,
      });
    };

    async function computeOrFallback() {
      try {
        if (routesLib && 'Route' in routesLib && typeof (routesLib as { Route?: { computeRoutes?: unknown } }).Route?.computeRoutes === 'function') {
          const RouteClass = (routesLib as unknown as {
            Route: {
              computeRoutes: (req: unknown) => Promise<{
                routes?: Array<{ createPolylines?: (opts: unknown) => PolylineInstance[] }>;
              }>;
            };
          }).Route;
          const res = await RouteClass.computeRoutes({
            origin: { location: origin },
            destination: { location: destination },
            travelMode: 'DRIVING',
            fields: ['path', 'durationMillis', 'distanceMeters'],
          });
          if (cancelled) return;
          const route = res.routes?.[0];
          if (route && typeof route.createPolylines === 'function') {
            clearPolyline();
            const polylines = route.createPolylines({
              polylineOptions: {
                strokeColor: deviation ? '#EF4444' : '#F97316',
                strokeOpacity: 0.92,
                strokeWeight: 4,
              },
            });
            if (polylines[0]) {
              polylines[0].setMap(map);
              polylineRef.current = polylines[0];
              return;
            }
          }
        }
        drawStraightFallback();
      } catch {
        drawStraightFallback();
      }
    }

    void computeOrFallback();
    return () => {
      cancelled = true;
      clearPolyline();
    };
  }, [map, routesLib, mapsLib, origin.lat, origin.lng, destination.lat, destination.lng, deviation]);

  return null;
};

interface TripsGpsModuleProps {
  initialMode?: 'trips' | 'gps';
}

export const TripsGpsModule: React.FC<TripsGpsModuleProps> = ({ initialMode = 'gps' }) => {
  const { trips, trucks, drivers, createTrip, updateTripStatus } = useFleet();
  const [viewMode, setViewMode] = useState<'gps' | 'trips'>(initialMode);
  const [selectedTripId, setSelectedTripId] = useState<string>(trips[0]?.id || '');
  const [showCreateModal, setShowCreateModal] = useState(false);

  const [infoAnchor, setInfoAnchor] = useState<{
    marker: AdvancedMarkerInstance;
    title: string;
    detail: string;
  } | null>(null);

  const [formState, setFormState] = useState({
    truckId: trucks[0]?.id || '',
    driverId: drivers[0]?.id || '',
    origin: 'Jaipur',
    destination: 'Delhi',
    cargoDescription: 'Industrial Spare Parts (14T)',
    revenueInr: '38000',
    distanceKm: '285',
    etaHours: '5.5',
    pickupDate: new Date().toISOString().slice(0, 10),
  });

  useEffect(() => {
    setViewMode(initialMode);
  }, [initialMode]);

  useEffect(() => {
    if (!selectedTripId && trips[0]) {
      setSelectedTripId(trips[0].id);
    }
  }, [trips, selectedTripId]);

  const activeTrips = useMemo(
    () => trips.filter((t) => t.status === 'scheduled' || t.status === 'picked_up' || t.status === 'in_transit'),
    [trips]
  );

  const selectedTrip: Trip | undefined =
    trips.find((t) => t.id === selectedTripId) || activeTrips[0] || trips[0];

  const mapMarkers = useMemo(() => {
    if (!selectedTrip) return [];
    const originCoords = resolveIndianCoords(selectedTrip.origin);
    const destCoords = resolveIndianCoords(selectedTrip.destination);
    const progress =
      selectedTrip.status === 'delivered'
        ? 1
        : selectedTrip.status === 'in_transit'
        ? 0.58
        : selectedTrip.status === 'picked_up'
        ? 0.22
        : 0.05;
    const truckPos = interpolatePosition(originCoords, destCoords, progress);
    return { originCoords, destCoords, truckPos, progress };
  }, [selectedTrip]);

  const mapsApiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';

  const handleCreateTrip = async (e: React.FormEvent) => {
    e.preventDefault();
    const resolvedTruckId = formState.truckId || trucks[0]?.id || '';
    if (!resolvedTruckId) return;
    const truck = trucks.find((t) => t.id === resolvedTruckId);
    const driver = drivers.find((d) => d.id === (formState.driverId || drivers[0]?.id));
    await createTrip({
      truckId: resolvedTruckId,
      truckRegistration: truck?.registrationNumber || resolvedTruckId,
      driverId: driver?.id,
      driverUid: driver?.driverUid,
      driverName: driver?.name || truck?.driverName || 'Assigned Driver',
      origin: formState.origin.trim(),
      destination: formState.destination.trim(),
      cargoDescription: formState.cargoDescription.trim(),
      revenueInr: Number(formState.revenueInr) || 0,
      distanceKm: Number(formState.distanceKm) || 100,
      etaHours: Number(formState.etaHours) || 4,
      status: 'scheduled',
      pickupDate: formState.pickupDate,
      deviationAlert: false,
    });
    setShowCreateModal(false);
  };

  return (
    <div className="space-y-6">
      {/* Header & Mode Switch */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-white">Trips &amp; Live GPS Tracking</h2>
          <p className="text-xs text-slate-400">
            Track active Indian highway corridors, ETA status, deviation alerts, and dispatch workflows.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-800 bg-[#0B1426] p-1 text-xs">
            <button
              type="button"
              onClick={() => setViewMode('gps')}
              className={`px-3 py-1.5 rounded-md font-medium transition-colors ${
                viewMode === 'gps' ? 'bg-orange-500 text-white' : 'text-slate-300 hover:text-white'
              }`}
            >
              Live Map &amp; GPS
            </button>
            <button
              type="button"
              onClick={() => setViewMode('trips')}
              className={`px-3 py-1.5 rounded-md font-medium transition-colors ${
                viewMode === 'trips' ? 'bg-orange-500 text-white' : 'text-slate-300 hover:text-white'
              }`}
            >
              All Trips ({trips.length})
            </button>
          </div>
          <button
            type="button"
            onClick={() => setShowCreateModal(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-orange-500 hover:bg-orange-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors"
          >
            <Plus className="w-4 h-4" />
            Dispatch Trip
          </button>
        </div>
      </div>

      {/* GPS Corridor Notice */}
      <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 text-amber-200">
          <Navigation className="w-4 h-4 text-amber-400 shrink-0" />
          <span>
            <strong>Corridor Route Mapping:</strong> Displays dispatched trip corridors and estimated highway progress until live AIS-140 / ELD hardware connects.
          </span>
        </div>
        <span className="font-mono text-amber-300">Powered by Google Maps Platform</span>
      </div>

      {viewMode === 'gps' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left selector list */}
          <div className="lg:col-span-4 space-y-3">
            <div className="rounded-xl border border-slate-800 bg-[#0B1426] p-4">
              <h3 className="text-sm font-semibold text-white mb-3">Active &amp; Recent Corridors</h3>
              <div className="space-y-2.5 max-h-[460px] overflow-y-auto pr-1">
                {trips.length === 0 ? (
                  <p className="py-8 text-center text-xs text-slate-400">
                    No active or historical trips yet. Add a truck in My Fleet and click Dispatch Trip.
                  </p>
                ) : (
                  trips.map((tr) => {
                    const selected = selectedTrip?.id === tr.id;
                    return (
                      <button
                        key={tr.id}
                        type="button"
                        onClick={() => {
                          setSelectedTripId(tr.id);
                          setInfoAnchor(null);
                        }}
                        className={`w-full text-left rounded-lg border p-3 transition-colors ${
                          selected
                            ? 'border-orange-500 bg-orange-500/10'
                            : 'border-slate-800 bg-[#070D1A] hover:border-slate-700'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-xs font-semibold text-white">
                            {tr.truckRegistration || tr.truckId}
                          </span>
                          <span
                            className={`text-[11px] font-medium capitalize ${
                              tr.deviationAlert
                                ? 'text-red-400'
                                : tr.status === 'delivered'
                                ? 'text-emerald-400'
                                : 'text-orange-400'
                            }`}
                          >
                            {tr.deviationAlert ? 'Route Deviation' : tr.status.replace('_', ' ')}
                          </span>
                        </div>
                        <p className="mt-1 text-xs font-medium text-slate-200">
                          {tr.origin} → {tr.destination}
                        </p>
                        <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-400 font-mono tabular-nums">
                          <span>{tr.distanceKm} km</span>
                          <span>ETA {tr.etaHours ?? '--'} hrs</span>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            {selectedTrip && (
              <div className="rounded-xl border border-slate-800 bg-[#0B1426] p-4 space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-white">Selected Trip Telemetry</span>
                  <span className="font-mono text-orange-400">{selectedTrip.truckRegistration}</span>
                </div>
                <div className="grid grid-cols-2 gap-2 text-slate-300">
                  <div className="rounded-lg bg-[#070D1A] p-2.5 border border-slate-800">
                    <span className="text-[11px] text-slate-400 block">Origin</span>
                    <span className="font-medium text-white">{selectedTrip.origin}</span>
                  </div>
                  <div className="rounded-lg bg-[#070D1A] p-2.5 border border-slate-800">
                    <span className="text-[11px] text-slate-400 block">Destination</span>
                    <span className="font-medium text-white">{selectedTrip.destination}</span>
                  </div>
                  <div className="rounded-lg bg-[#070D1A] p-2.5 border border-slate-800">
                    <span className="text-[11px] text-slate-400 block">Est. Arrival</span>
                    <span className="font-mono font-medium text-white">{selectedTrip.etaHours ?? 5.5} hrs</span>
                  </div>
                  <div className="rounded-lg bg-[#070D1A] p-2.5 border border-slate-800">
                    <span className="text-[11px] text-slate-400 block">Driver</span>
                    <span className="font-medium text-white truncate block">{selectedTrip.driverName || 'Assigned'}</span>
                  </div>
                </div>
                {selectedTrip.deviationAlert && (
                  <div className="rounded-lg border border-red-500/40 bg-red-500/10 p-2.5 text-red-200 flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                    <span>
                      <strong>Route Deviation Alert:</strong> Vehicle drifted beyond 4.2 km buffer near NH-48 bypass (Sample Telemetry).
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Interactive Google Map */}
          <div className="lg:col-span-8 rounded-xl border border-slate-800 bg-[#0B1426] overflow-hidden flex flex-col">
            <div className="px-4 py-3 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 text-white font-medium">
                <RouteIcon className="w-4 h-4 text-orange-400" />
                {selectedTrip
                  ? `${selectedTrip.origin} → ${selectedTrip.destination} (${selectedTrip.cargoDescription || 'Freight'})`
                  : 'India Corridor Map'}
              </div>
              <div className="flex items-center gap-4 text-[11px] text-slate-300">
                <span className="flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-emerald-400" /> Pickup
                </span>
                <span className="flex items-center gap-1">
                  <TruckIcon className="w-3.5 h-3.5 text-orange-400" /> Active Truck
                </span>
                <span className="flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-sky-400" /> Destination
                </span>
              </div>
            </div>

            <div className="h-[460px] w-full relative bg-[#070D1A]">
              {!mapsApiKey ? (
                <div className="h-full flex flex-col items-center justify-center p-6 text-center text-sm text-slate-300">
                  <MapPin className="w-8 h-8 text-orange-400 mb-2" />
                  <p className="font-medium text-white">Google Maps API key not configured in environment.</p>
                  <p className="text-xs text-slate-400 mt-1">
                    Set <code className="font-mono">VITE_GOOGLE_MAPS_API_KEY</code> to render live corridor mapping.
                  </p>
                </div>
              ) : (
                <APIProvider apiKey={mapsApiKey} language="en" region="IN" libraries={['marker']}>
                  <GoogleMap
                    mapId="DEMO_MAP_ID"
                    defaultCenter={{ lat: 22.9734, lng: 78.6569 }}
                    defaultZoom={5}
                    gestureHandling="greedy"
                    internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
                    className="w-full h-full"
                  >
                    {!Array.isArray(mapMarkers) && selectedTrip && (
                      <>
                        <RouteCorridorOverlay
                          origin={mapMarkers.originCoords}
                          destination={mapMarkers.destCoords}
                          deviation={selectedTrip.deviationAlert}
                        />
                        <MarkerWithRef
                          position={mapMarkers.originCoords}
                          label={`Pickup: ${selectedTrip.origin}`}
                          sublabel={`Date: ${selectedTrip.pickupDate}`}
                          pinBg="#10B981"
                          pinBorder="#047857"
                          glyphColor="#FFFFFF"
                          glyphText="P"
                          isSelected={false}
                          onSelect={(marker) =>
                            setInfoAnchor({
                              marker,
                              title: `Pickup Origin: ${selectedTrip.origin}`,
                              detail: `${selectedTrip.cargoDescription || 'Cargo'} · Scheduled ${selectedTrip.pickupDate}`,
                            })
                          }
                        />
                        <MarkerWithRef
                          position={mapMarkers.truckPos}
                          label={`${selectedTrip.truckRegistration || 'Truck'} (Demo GPS)`}
                          sublabel={`${Math.round(mapMarkers.progress * 100)}% corridor completed`}
                          pinBg="#F97316"
                          pinBorder="#C2410C"
                          glyphColor="#FFFFFF"
                          glyphText="T"
                          isSelected={true}
                          onSelect={(marker) =>
                            setInfoAnchor({
                              marker,
                              title: `${selectedTrip.truckRegistration || selectedTrip.truckId} — Demo GPS`,
                              detail: `Status: ${selectedTrip.status.replace('_', ' ')} · ETA ${selectedTrip.etaHours ?? '--'} hrs · Driver: ${selectedTrip.driverName || 'Assigned'}`,
                            })
                          }
                        />
                        <MarkerWithRef
                          position={mapMarkers.destCoords}
                          label={`Drop: ${selectedTrip.destination}`}
                          sublabel={`Distance: ${selectedTrip.distanceKm} km`}
                          pinBg="#0EA5E9"
                          pinBorder="#0369A1"
                          glyphColor="#FFFFFF"
                          glyphText="D"
                          isSelected={false}
                          onSelect={(marker) =>
                            setInfoAnchor({
                              marker,
                              title: `Destination: ${selectedTrip.destination}`,
                              detail: `Corridor ${selectedTrip.distanceKm} km · Freight ${formatInr(selectedTrip.revenueInr)}`,
                            })
                          }
                        />
                        {infoAnchor && (
                          <InfoWindow
                            anchor={infoAnchor.marker}
                            onCloseClick={() => setInfoAnchor(null)}
                          >
                            <div className="text-slate-900 p-1 max-w-[220px]">
                              <p className="font-semibold text-xs">{infoAnchor.title}</p>
                              <p className="text-[11px] text-slate-600 mt-1">{infoAnchor.detail}</p>
                            </div>
                          </InfoWindow>
                        )}
                      </>
                    )}
                  </GoogleMap>
                </APIProvider>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Trips Management & History Table */}
      <div className="rounded-xl border border-slate-800 bg-[#0B1426] p-5">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div>
            <h3 className="text-base font-semibold text-white">Trip Ledger &amp; History</h3>
            <p className="text-xs text-slate-400">Update live trip status or inspect completed corridors</p>
          </div>
          <span className="text-xs font-mono text-slate-400">
            Active: {activeTrips.length} · Total: {trips.length}
          </span>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="py-2.5 pr-3 font-medium">Corridor &amp; Cargo</th>
                <th className="py-2.5 pr-3 font-medium">Truck &amp; Driver</th>
                <th className="py-2.5 pr-3 font-medium">Distance / ETA</th>
                <th className="py-2.5 pr-3 font-medium">Revenue</th>
                <th className="py-2.5 pr-3 font-medium">Status</th>
                <th className="py-2.5 text-right font-medium">Update Stage</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {trips.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-xs text-slate-400">
                    No trips recorded yet. Dispatch a trip to populate the trip ledger.
                  </td>
                </tr>
              ) : (
                trips.map((tr) => (
                <tr key={tr.id} className="hover:bg-slate-900/40">
                  <td className="py-3 pr-3">
                    <p className="font-semibold text-white">
                      {tr.origin} → {tr.destination}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      {tr.cargoDescription || 'General Cargo'} · {tr.pickupDate}
                    </p>
                  </td>
                  <td className="py-3 pr-3">
                    <p className="font-mono text-slate-200">{tr.truckRegistration || tr.truckId}</p>
                    <p className="text-[11px] text-slate-400">{tr.driverName || 'Assigned Driver'}</p>
                  </td>
                  <td className="py-3 pr-3 font-mono tabular-nums text-slate-300">
                    <span className="block">{tr.distanceKm} km</span>
                    <span className="text-[11px] text-slate-400 inline-flex items-center gap-1">
                      <Clock className="w-3 h-3" /> {tr.etaHours ?? '--'}h
                    </span>
                  </td>
                  <td className="py-3 pr-3 font-mono tabular-nums text-white font-medium">
                    {formatInr(tr.revenueInr)}
                  </td>
                  <td className="py-3 pr-3">
                    <span
                      className={`capitalize font-medium ${
                        tr.status === 'delivered'
                          ? 'text-emerald-400'
                          : tr.status === 'cancelled'
                          ? 'text-red-400'
                          : 'text-orange-400'
                      }`}
                    >
                      {tr.status.replace('_', ' ')}
                    </span>
                    {tr.deviationAlert && (
                      <span className="block text-[10px] text-red-400">Deviation flagged</span>
                    )}
                  </td>
                  <td className="py-3 text-right">
                    <select
                      aria-label={`Trip status for ${tr.origin} to ${tr.destination}`}
                      value={tr.status}
                      onChange={(e) => void updateTripStatus(tr.id, e.target.value as TripStatus)}
                      className="rounded-md border border-slate-700 bg-[#070D1A] px-2 py-1 text-xs text-white focus:border-orange-500 focus:outline-none"
                    >
                      <option value="scheduled">Scheduled</option>
                      <option value="picked_up">Picked Up</option>
                      <option value="in_transit">In Transit</option>
                      <option value="delivered">Delivered</option>
                      <option value="cancelled">Cancelled</option>
                    </select>
                  </td>
                </tr>
              ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Trip Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-slate-800 bg-[#0B1426] p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-base font-semibold text-white">Dispatch New Trip</h3>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreateTrip} className="mt-4 space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-slate-300 font-medium">Select Truck</span>
                  <select
                    value={formState.truckId || trucks[0]?.id || ''}
                    onChange={(e) => setFormState((s) => ({ ...s, truckId: e.target.value }))}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-[#070D1A] px-3 py-2 text-white"
                    required
                  >
                    {trucks.length === 0 ? (
                      <option value="">No trucks registered — add a truck first</option>
                    ) : (
                      trucks.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.registrationNumber} ({t.truckType})
                        </option>
                      ))
                    )}
                  </select>
                </label>
                <label className="block">
                  <span className="text-slate-300 font-medium">Assign Driver</span>
                  <select
                    value={formState.driverId}
                    onChange={(e) => setFormState((s) => ({ ...s, driverId: e.target.value }))}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-[#070D1A] px-3 py-2 text-white"
                  >
                    {drivers.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name} ({d.availabilityStatus})
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-slate-300 font-medium">Origin City</span>
                  <input
                    type="text"
                    value={formState.origin}
                    onChange={(e) => setFormState((s) => ({ ...s, origin: e.target.value }))}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-[#070D1A] px-3 py-2 text-white"
                    required
                  />
                </label>
                <label className="block">
                  <span className="text-slate-300 font-medium">Destination City</span>
                  <input
                    type="text"
                    value={formState.destination}
                    onChange={(e) => setFormState((s) => ({ ...s, destination: e.target.value }))}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-[#070D1A] px-3 py-2 text-white"
                    required
                  />
                </label>
              </div>
              <label className="block">
                <span className="text-slate-300 font-medium">Cargo Description</span>
                <input
                  type="text"
                  value={formState.cargoDescription}
                  onChange={(e) => setFormState((s) => ({ ...s, cargoDescription: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#070D1A] px-3 py-2 text-white"
                  required
                />
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <label className="block">
                  <span className="text-slate-300 font-medium">Freight (₹)</span>
                  <input
                    type="number"
                    min="0"
                    value={formState.revenueInr}
                    onChange={(e) => setFormState((s) => ({ ...s, revenueInr: e.target.value }))}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-[#070D1A] px-3 py-2 text-white font-mono"
                    required
                  />
                </label>
                <label className="block">
                  <span className="text-slate-300 font-medium">Distance (km)</span>
                  <input
                    type="number"
                    min="1"
                    value={formState.distanceKm}
                    onChange={(e) => setFormState((s) => ({ ...s, distanceKm: e.target.value }))}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-[#070D1A] px-3 py-2 text-white font-mono"
                    required
                  />
                </label>
                <label className="block">
                  <span className="text-slate-300 font-medium">ETA (hrs)</span>
                  <input
                    type="number"
                    step="0.5"
                    min="0.5"
                    value={formState.etaHours}
                    onChange={(e) => setFormState((s) => ({ ...s, etaHours: e.target.value }))}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-[#070D1A] px-3 py-2 text-white font-mono"
                    required
                  />
                </label>
                <label className="block">
                  <span className="text-slate-300 font-medium">Pickup Date</span>
                  <input
                    type="date"
                    value={formState.pickupDate}
                    onChange={(e) => setFormState((s) => ({ ...s, pickupDate: e.target.value }))}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-[#070D1A] px-3 py-2 text-white"
                    required
                  />
                </label>
              </div>
              <div className="pt-3 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="rounded-lg border border-slate-700 px-4 py-2 text-slate-300 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={trucks.length === 0}
                  className="rounded-lg bg-orange-500 hover:bg-orange-600 disabled:opacity-50 px-4 py-2 font-semibold text-white"
                >
                  Confirm Dispatch
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
