import { BedDouble, Bookmark, Building2, CheckSquare, MapPin, Square, Star, Users } from 'lucide-react';
import { useState } from 'react';
import { formatPHP } from '../lib/format';
import type { Property } from '../types';

interface PropertyCardProps {
  property: Property;
  onSelect: (id: number) => void;
  onToggleSave?: (propertyId: number, currentSaved: boolean) => void;
  showSave?: boolean;
  isCompared?: boolean;
  onToggleCompare?: (property: Property) => void;
  onHover?: (propertyId: number | null) => void;
}

export function PropertyCard({
  property,
  onSelect,
  onToggleSave,
  showSave = false,
  isCompared = false,
  onToggleCompare,
  onHover,
}: PropertyCardProps) {
  const [imgError, setImgError] = useState(false);
  const photoCount = property.images?.length || (property.primary_image ? 1 : 0);

  return (
    <article
      onMouseEnter={() => onHover?.(property.id)}
      onMouseLeave={() => onHover?.(null)}
      className={`group bg-white border rounded-xl overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md flex flex-col ${
        isCompared ? 'border-[#0284C7] ring-2 ring-sky-100' : 'border-slate-200 hover:border-sky-300'
      }`}
    >
      <div className="relative aspect-[4/3] bg-slate-100 overflow-hidden">
        <button
          type="button"
          onClick={() => onSelect(property.id)}
          className="block w-full h-full text-left focus-visible:outline-none"
        >
          {property.primary_image && !imgError ? (
            <img
              src={property.primary_image}
              alt={property.title}
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-slate-100 to-sky-50 text-slate-500 p-4 text-center">
              <Building2 className="w-8 h-8 mb-2 text-[#0F294A]" />
              <span className="text-xs font-medium text-slate-600">{property.title}</span>
            </div>
          )}
        </button>

        {photoCount > 1 && (
          <div className="pointer-events-none absolute bottom-2.5 left-3 px-2 py-0.5 rounded bg-[#091930]/75 text-white text-[11px] font-mono tabular-nums">
            {photoCount} photos
          </div>
        )}

        <div className="absolute top-3 right-3 flex items-center gap-1.5">
          {onToggleCompare && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleCompare(property);
              }}
              aria-label={isCompared ? 'Remove from comparison' : 'Compare property'}
              className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
                isCompared
                  ? 'bg-[#0284C7] text-white border-[#0284C7]'
                  : 'bg-white/95 text-slate-700 border-slate-200 hover:text-[#0F294A]'
              }`}
            >
              {isCompared ? <CheckSquare className="w-3.5 h-3.5" /> : <Square className="w-3.5 h-3.5" />}
              <span>Compare</span>
            </button>
          )}

          {showSave && onToggleSave && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleSave(property.id, Boolean(property.is_saved));
              }}
              aria-label={property.is_saved ? 'Remove from saved properties' : 'Save property'}
              className={`p-2 rounded-lg border transition-colors ${
                property.is_saved
                  ? 'bg-[#0F294A] text-white border-[#0F294A]'
                  : 'bg-white/95 text-slate-700 border-slate-200 hover:text-[#0F294A]'
              }`}
            >
              <Bookmark className="w-4 h-4" fill={property.is_saved ? 'currentColor' : 'none'} />
            </button>
          )}
        </div>
      </div>

      <div className="p-5 flex-1 flex flex-col">
        <div className="flex items-center gap-2 text-xs text-slate-500 mb-1.5">
          <span className="font-semibold text-[#0284C7]">{property.property_type}</span>
          <span aria-hidden="true">·</span>
          <span>{property.gender_preference}</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{property.distance_meters}m to campus</span>
        </div>

        <h3 className="font-display text-lg font-bold text-[#0F294A] leading-snug line-clamp-1">
          <button
            type="button"
            onClick={() => onSelect(property.id)}
            className="text-left hover:text-[#0284C7] transition-colors"
          >
            {property.title}
          </button>
        </h3>

        <p className="mt-1.5 text-sm text-slate-600 flex items-center gap-1.5 line-clamp-1">
          <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <span className="truncate">
            {property.address}, {property.district}
          </span>
        </p>

        <div className="mt-3 flex items-center gap-4 text-xs text-slate-600 tabular-nums">
          <span className="inline-flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5 text-slate-400" />
            <span>Cap. {property.room_capacity}</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <BedDouble className="w-3.5 h-3.5 text-slate-400" />
            <span>
              {property.available_rooms} / {property.total_rooms} open
            </span>
          </span>
        </div>

        <div className="mt-auto pt-4 mt-4 border-t border-slate-100 flex items-end justify-between gap-3">
          <div>
            <p className="font-mono text-xl font-bold text-[#0F294A] tabular-nums">
              {formatPHP(property.monthly_price)}
              <span className="text-xs font-sans font-normal text-slate-500"> / mo</span>
            </p>
          </div>

          <div className="text-right shrink-0 flex items-center gap-1.5">
            <Star className="w-4 h-4 text-amber-500" fill="currentColor" />
            <span className="text-sm font-semibold text-slate-800 tabular-nums">
              {property.review_count > 0 ? property.avg_rating.toFixed(1) : 'New'}
            </span>
            <span className="text-xs text-slate-500 tabular-nums">({property.review_count})</span>
          </div>
        </div>
      </div>
    </article>
  );
}
