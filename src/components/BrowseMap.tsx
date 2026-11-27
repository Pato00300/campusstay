import L from 'leaflet';
import { useEffect, useRef } from 'react';
import { BATSU_ALANGILAN_COORDS, formatPHP } from '../lib/format';
import type { Property } from '../types';

interface BrowseMapProps {
  properties: Property[];
  highlightedId?: number | null;
  onSelectProperty: (id: number) => void;
  heightClass?: string;
}

const campusGateIcon = L.divIcon({
  className: 'campusstay-campus-pin',
  html: `<div style="padding:4px 10px;border-radius:8px;background:#B91C1C;color:#ffffff;font-family:'Plus Jakarta Sans',sans-serif;font-size:11px;font-weight:700;border:2px solid #ffffff;box-shadow:0 4px 12px rgba(15,41,74,0.35);white-space:nowrap;">BatSU Alangilan</div>`,
  iconSize: [110, 28],
  iconAnchor: [55, 14],
});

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
      center: [BATSU_ALANGILAN_COORDS.lat, BATSU_ALANGILAN_COORDS.lng],
      zoom: 15,
      scrollWheelZoom: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    // Permanent campus reference pin for Batangas State University - Alangilan
    L.marker([BATSU_ALANGILAN_COORDS.lat, BATSU_ALANGILAN_COORDS.lng], {
      icon: campusGateIcon,
      zIndexOffset: 500,
    })
      .bindPopup(
        `<div style="font-family:DM Sans,sans-serif;padding:2px 4px;"><strong style="color:#0F294A;font-size:13px;">Batangas State University – Alangilan</strong><div style="color:#475569;font-size:12px;margin-top:2px;">Golden Country Homes, Brgy. Alangilan, Batangas City</div></div>`
      )
      .addTo(map);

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

    const bounds: L.LatLngExpression[] = [
      [BATSU_ALANGILAN_COORDS.lat, BATSU_ALANGILAN_COORDS.lng],
    ];

    properties.forEach((prop) => {
      const isHighlighted = highlightedId === prop.id;
      const formattedPrice = formatPHP(prop.monthly_price);
      const priceIcon = L.divIcon({
        className: 'campusstay-price-pin',
        html: `<div style="padding:4px 9px;border-radius:8px;background:${
          isHighlighted ? '#0284C7' : '#0F294A'
        };color:#ffffff;font-family:'JetBrains Mono',monospace;font-size:12px;font-weight:600;border:2px solid #ffffff;box-shadow:0 4px 12px rgba(15,41,74,0.35);white-space:nowrap;transform:${
          isHighlighted ? 'scale(1.08)' : 'scale(1)'
        };transition:transform 150ms ease;">${formattedPrice}</div>`,
        iconSize: [72, 28],
        iconAnchor: [36, 14],
      });

      const marker = L.marker([prop.latitude, prop.longitude], {
        icon: priceIcon,
        zIndexOffset: isHighlighted ? 1000 : 0,
      });

      const popupEl = document.createElement('div');
      popupEl.style.width = '230px';
      popupEl.style.fontFamily = 'DM Sans, sans-serif';
      popupEl.innerHTML = `
        ${
          prop.primary_image
            ? `<img src="${prop.primary_image}" alt="${prop.title}" style="width:100%;height:110px;object-fit:cover;border-radius:6px;margin-bottom:8px;" />`
            : ''
        }
        <div style="font-size:11px;color:#0284C7;font-weight:600;">${prop.property_type} · ${prop.distance_meters}m to BatSU</div>
        <div style="font-weight:700;font-size:14px;color:#0F294A;margin:2px 0 4px;line-height:1.25;">${prop.title}</div>
        <div style="font-size:12px;color:#475569;margin-bottom:8px;">${formattedPrice}/mo · ${prop.available_rooms} open</div>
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
