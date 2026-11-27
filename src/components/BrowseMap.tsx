import L from 'leaflet';
import { useEffect, useRef } from 'react';
import type { Property } from '../types';

interface BrowseMapProps {
  properties: Property[];
  highlightedId?: number | null;
  onSelectProperty: (id: number) => void;
  heightClass?: string;
}

export function BrowseMap({
  properties,
  highlightedId = null,
  onSelectProperty,
  heightClass = 'h-[580px]',
}: BrowseMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    const map = L.map(containerRef.current, {
      center: [14.6525, 121.0685],
      zoom: 15,
      scrollWheelZoom: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();
    if (properties.length === 0) return;

    const bounds: L.LatLngExpression[] = [];

    properties.forEach((prop) => {
      const isHighlighted = highlightedId === prop.id;
      const priceIcon = L.divIcon({
        className: 'campusstay-price-pin',
        html: `<div style="padding:4px 9px;border-radius:8px;background:${
          isHighlighted ? '#0284C7' : '#0F294A'
        };color:#ffffff;font-family:'JetBrains Mono',monospace;font-size:12px;font-weight:600;border:2px solid #ffffff;box-shadow:0 4px 12px rgba(15,41,74,0.35);white-space:nowrap;transform:${
          isHighlighted ? 'scale(1.08)' : 'scale(1)'
        };transition:transform 150ms ease;">$${prop.monthly_price.toLocaleString()}</div>`,
        iconSize: [64, 28],
        iconAnchor: [32, 14],
      });

      const marker = L.marker([prop.latitude, prop.longitude], {
        icon: priceIcon,
        zIndexOffset: isHighlighted ? 1000 : 0,
      });

      const popupEl = document.createElement('div');
      popupEl.style.width = '220px';
      popupEl.style.fontFamily = 'DM Sans, sans-serif';
      popupEl.innerHTML = `
        ${
          prop.primary_image
            ? `<img src="${prop.primary_image}" alt="${prop.title}" style="width:100%;height:110px;object-fit:cover;border-radius:6px;margin-bottom:8px;" />`
            : ''
        }
        <div style="font-size:11px;color:#0284C7;font-weight:600;">${prop.property_type} · ${prop.distance_meters}m</div>
        <div style="font-weight:700;font-size:14px;color:#0F294A;margin:2px 0 4px;line-height:1.25;">${prop.title}</div>
        <div style="font-size:12px;color:#475569;margin-bottom:8px;">$${prop.monthly_price.toLocaleString()}/mo · ${prop.available_rooms} open</div>
        <button type="button" data-view-prop="${prop.id}" style="width:100%;padding:6px 10px;background:#0F294A;color:#fff;border:none;border-radius:6px;font-size:12px;font-weight:600;cursor:pointer;">View Details</button>
      `;

      const btn = popupEl.querySelector('[data-view-prop]');
      if (btn) {
        btn.addEventListener('click', () => onSelectProperty(prop.id));
      }

      marker.bindPopup(popupEl);
      marker.addTo(group);
      bounds.push([prop.latitude, prop.longitude]);
    });

    if (bounds.length === 1) {
      map.setView(bounds[0], 16);
    } else if (bounds.length > 1) {
      map.fitBounds(bounds as L.LatLngBoundsExpression, { padding: [40, 40], maxZoom: 16 });
    }
  }, [properties, highlightedId, onSelectProperty]);

  return (
    <div className="rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
      <div ref={containerRef} className={`w-full ${heightClass}`} />
    </div>
  );
}
