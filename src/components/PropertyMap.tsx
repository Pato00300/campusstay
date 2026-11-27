import L from 'leaflet';
import { useEffect, useRef } from 'react';
import { BATSU_ALANGILAN_COORDS } from '../lib/format';

interface PropertyMapProps {
  latitude: number;
  longitude: number;
  title?: string;
  address?: string;
  interactivePicker?: boolean;
  onChangeCoordinates?: (lat: number, lng: number) => void;
  heightClass?: string;
}

const pinIcon = L.divIcon({
  className: 'campusstay-map-pin',
  html: `<div style="width:28px;height:28px;border-radius:9999px;background:#0F294A;border:3px solid #ffffff;box-shadow:0 3px 10px rgba(15,41,74,0.4);display:flex;align-items:center;justify-content:center;"><div style="width:8px;height:8px;border-radius:9999px;background:#38BDF8;"></div></div>`,
  iconSize: [28, 28],
  iconAnchor: [14, 14],
});

const campusRefIcon = L.divIcon({
  className: 'campusstay-campus-ref',
  html: `<div style="display:inline-flex;align-items:center;gap:5px;padding:3px 8px;border-radius:9999px;background:#B91C1C;color:#ffffff;font-family:DM Sans,sans-serif;font-size:11px;font-weight:700;white-space:nowrap;border:2px solid #ffffff;box-shadow:0 2px 8px rgba(15,41,74,0.28);transform:translate(-50%,-50%);"><span style="width:6px;height:6px;border-radius:9999px;background:#FDE047;display:inline-block;"></span>BatSU Alangilan</div>`,
  iconSize: [0, 0],
  iconAnchor: [0, 0],
});

export function PropertyMap({
  latitude,
  longitude,
  title = 'Selected Location',
  address,
  interactivePicker = false,
  onChangeCoordinates,
  heightClass = 'h-72',
}: PropertyMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    const map = L.map(containerRef.current, {
      center: [latitude, longitude],
      zoom: 16,
      scrollWheelZoom: false,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    L.marker([BATSU_ALANGILAN_COORDS.lat, BATSU_ALANGILAN_COORDS.lng], {
      icon: campusRefIcon,
      interactive: false,
      zIndexOffset: -100,
    }).addTo(map);

    const marker = L.marker([latitude, longitude], {
      icon: pinIcon,
      draggable: interactivePicker,
    }).addTo(map);

    if (!interactivePicker && title) {
      marker.bindPopup(
        `<div style="font-family:DM Sans,sans-serif;padding:2px 4px;"><strong style="color:#0F294A;font-size:13px;">${title}</strong>${
          address ? `<div style="color:#475569;font-size:12px;margin-top:2px;">${address}</div>` : ''
        }</div>`
      );
    }

    if (interactivePicker && onChangeCoordinates) {
      map.on('click', (e: L.LeafletMouseEvent) => {
        marker.setLatLng(e.latlng);
        onChangeCoordinates(Number(e.latlng.lat.toFixed(6)), Number(e.latlng.lng.toFixed(6)));
      });
      marker.on('dragend', () => {
        const pos = marker.getLatLng();
        onChangeCoordinates(Number(pos.lat.toFixed(6)), Number(pos.lng.toFixed(6)));
      });
    }

    mapRef.current = map;
    markerRef.current = marker;

    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
    // Initialize once; coordinate updates handled below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [interactivePicker]);

  useEffect(() => {
    if (mapRef.current && markerRef.current) {
      markerRef.current.setLatLng([latitude, longitude]);
      mapRef.current.setView([latitude, longitude]);
    }
  }, [latitude, longitude]);

  return (
    <div className="rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
      <div ref={containerRef} className={`w-full ${heightClass}`} />
      {interactivePicker && (
        <div className="px-3 py-2 bg-slate-50 border-t border-slate-200 text-xs text-slate-600 flex items-center justify-between">
          <span>Click on the map or drag the navy pin to set exact coordinates.</span>
          <span className="font-mono tabular-nums text-[#0F294A]">
            {latitude.toFixed(5)}, {longitude.toFixed(5)}
          </span>
        </div>
      )}
    </div>
  );
}
