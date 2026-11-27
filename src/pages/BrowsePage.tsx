import {
  ChevronLeft,
  ChevronRight,
  Clock,
  Columns2,
  LayoutGrid,
  Map as MapIcon,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { BrowseMap } from '../components/BrowseMap';
import { PropertyCard } from '../components/PropertyCard';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../lib/api';
import { formatPHP, PH_BUDGET_OPTIONS } from '../lib/format';
import type { Amenity, Property } from '../types';

interface BrowsePageProps {
  initialSearchString: string;
  onSelectProperty: (id: number) => void;
  onNavigate: (path: string) => void;
}

interface SearchHistoryEntry {
  id: string;
  label: string;
  q: string;
  maxPrice: string;
  capacity: string;
  gender: string;
  propertyType: string;
}

const HISTORY_STORAGE_KEY = 'campusstay_browse_search_history';

export function BrowsePage({
  initialSearchString,
  onSelectProperty,
  onNavigate,
}: BrowsePageProps) {
  const { user } = useAuth();
  const initialParams = new URLSearchParams(initialSearchString);

  const [q, setQ] = useState(initialParams.get('q') || '');
  const [maxPrice, setMaxPrice] = useState(initialParams.get('maxPrice') || '');
  const [capacity, setCapacity] = useState(initialParams.get('capacity') || '');
  const [gender, setGender] = useState(initialParams.get('gender') || '');
  const [propertyType, setPropertyType] = useState(initialParams.get('type') || '');
  const [selectedAmenities, setSelectedAmenities] = useState<number[]>([]);
  const [sort, setSort] = useState(initialParams.get('sort') || 'newest');
  const [page, setPage] = useState(1);

  const [viewMode, setViewMode] = useState<'grid' | 'map'>('grid');
  const [highlightedId, setHighlightedId] = useState<number | null>(null);

  const [searchHistory, setSearchHistory] = useState<SearchHistoryEntry[]>(() => {
    try {
      const saved = localStorage.getItem(HISTORY_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return [];
  });

  const [compareList, setCompareList] = useState<Property[]>([]);
  const [showCompareModal, setShowCompareModal] = useState(false);

  const [allAmenities, setAllAmenities] = useState<Amenity[]>([]);
  const [properties, setProperties] = useState<Property[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [showFiltersMobile, setShowFiltersMobile] = useState(false);

  useEffect(() => {
    apiRequest<{ amenities: Amenity[] }>('/api/properties/amenities')
      .then((res) => setAllAmenities(res.amenities))
      .catch(() => {});
  }, []);

  const persistHistory = (next: SearchHistoryEntry[]) => {
    setSearchHistory(next);
    try {
      localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const recordSearchHistory = useCallback(
    (entryParams: {
      q: string;
      maxPrice: string;
      capacity: string;
      gender: string;
      propertyType: string;
    }) => {
      const trimmedQ = entryParams.q.trim();
      const parts: string[] = [];
      if (trimmedQ) parts.push(trimmedQ);
      if (entryParams.propertyType) parts.push(entryParams.propertyType);
      if (entryParams.maxPrice) parts.push(`≤ ${formatPHP(Number(entryParams.maxPrice))}`);
      if (entryParams.gender) parts.push(entryParams.gender);
      if (entryParams.capacity) parts.push(`${entryParams.capacity}+ cap`);

      if (parts.length === 0) return;

      const label = parts.join(' · ');
      const newEntry: SearchHistoryEntry = {
        id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        label,
        q: trimmedQ,
        maxPrice: entryParams.maxPrice,
        capacity: entryParams.capacity,
        gender: entryParams.gender,
        propertyType: entryParams.propertyType,
      };

      setSearchHistory((prev) => {
        const filtered = prev.filter((item) => item.label.toLowerCase() !== label.toLowerCase());
        const next = [newEntry, ...filtered].slice(0, 6);
        try {
          localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
    },
    []
  );

  // Record initial search from homepage query params if non-empty
  useEffect(() => {
    if (
      initialParams.get('q') ||
      initialParams.get('type') ||
      initialParams.get('maxPrice') ||
      initialParams.get('gender')
    ) {
      recordSearchHistory({
        q: initialParams.get('q') || '',
        maxPrice: initialParams.get('maxPrice') || '',
        capacity: initialParams.get('capacity') || '',
        gender: initialParams.get('gender') || '',
        propertyType: initialParams.get('type') || '',
      });
    }
    // run once for initial query string
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fetchProperties = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set('q', q.trim());
      if (maxPrice) params.set('maxPrice', maxPrice);
      if (capacity) params.set('capacity', capacity);
      if (gender) params.set('gender', gender);
      if (propertyType) params.set('type', propertyType);
      if (selectedAmenities.length > 0) params.set('amenities', selectedAmenities.join(','));
      params.set('sort', sort);
      params.set('page', String(page));
      params.set('limit', viewMode === 'map' ? '18' : '6');

      const res = await apiRequest<{
        properties: Property[];
        pagination: { page: number; total: number; totalPages: number };
      }>(`/api/properties?${params.toString()}`);

      setProperties(res.properties);
      setTotal(res.pagination.total);
      setTotalPages(res.pagination.totalPages);
    } catch {
      setProperties([]);
    } finally {
      setLoading(false);
    }
  }, [q, maxPrice, capacity, gender, propertyType, selectedAmenities, sort, page, viewMode]);

  useEffect(() => {
    fetchProperties();
  }, [fetchProperties]);

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    setPage(1);
    recordSearchHistory({ q, maxPrice, capacity, gender, propertyType });
    fetchProperties();
  };

  const applyHistoryItem = (entry: SearchHistoryEntry) => {
    setQ(entry.q);
    setMaxPrice(entry.maxPrice);
    setCapacity(entry.capacity);
    setGender(entry.gender);
    setPropertyType(entry.propertyType);
    setPage(1);
  };

  const removeHistoryItem = (id: string) => {
    persistHistory(searchHistory.filter((item) => item.id !== id));
  };

  const clearHistory = () => {
    persistHistory([]);
  };

  const resetFilters = () => {
    setQ('');
    setMaxPrice('');
    setCapacity('');
    setGender('');
    setPropertyType('');
    setSelectedAmenities([]);
    setSort('newest');
    setPage(1);
  };

  const toggleAmenity = (id: number) => {
    setPage(1);
    setSelectedAmenities((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleToggleSave = async (propertyId: number, currentSaved: boolean) => {
    if (!user || user.role !== 'student') {
      onNavigate('/auth');
      return;
    }
    try {
      await apiRequest(`/api/student/saved/${propertyId}`, {
        method: currentSaved ? 'DELETE' : 'POST',
      });
      setProperties((prev) =>
        prev.map((p) => (p.id === propertyId ? { ...p, is_saved: !currentSaved } : p))
      );
    } catch {
      // ignore
    }
  };

  const handleToggleCompare = (prop: Property) => {
    setCompareList((prev) => {
      const exists = prev.some((p) => p.id === prop.id);
      if (exists) return prev.filter((p) => p.id !== prop.id);
      if (prev.length >= 3) return [...prev.slice(1), prop];
      return [...prev, prop];
    });
  };

  return (
    <div className="bg-slate-50 min-h-screen pb-16">
      <div className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <h1 className="font-display text-3xl font-bold text-[#0F294A]">
                Browse BatSU Alangilan Accommodations
              </h1>
              <p className="mt-1 text-sm text-slate-600">
                Showing administrator-verified boarding houses, dormitories, bedspaces, and student
                pads near Batangas State University – Alangilan.
              </p>
            </div>

            {/* Grid vs Split Map View Toggle */}
            <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
              <button
                type="button"
                onClick={() => {
                  setViewMode('grid');
                  setPage(1);
                }}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                  viewMode === 'grid'
                    ? 'bg-white text-[#0F294A] shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>Grid View</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setViewMode('map');
                  setPage(1);
                }}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                  viewMode === 'map'
                    ? 'bg-white text-[#0F294A] shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <MapIcon className="w-3.5 h-3.5" />
                <span>Split Map View</span>
              </button>
            </div>
          </div>

          <form onSubmit={handleSearchSubmit} className="mt-5 flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  setPage(1);
                }}
                placeholder="Search by residence name, barangay, Golden Country Homes, Balagtas..."
                className="w-full pl-10 pr-4 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-sky-100"
              />
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowFiltersMobile((v) => !v)}
                className="lg:hidden px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg inline-flex items-center gap-2"
              >
                <SlidersHorizontal className="w-4 h-4" />
                <span>Filters</span>
              </button>
              <button
                type="submit"
                className="px-5 py-2.5 text-sm font-semibold text-white bg-[#0F294A] hover:bg-[#163A66] rounded-lg transition-colors whitespace-nowrap"
              >
                Search
              </button>
            </div>
          </form>

          {/* Recent Search History Bar */}
          {searchHistory.length > 0 && (
            <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-slate-500 inline-flex items-center gap-1.5 mr-1">
                <Clock className="w-3.5 h-3.5 text-slate-400" />
                <span>Recent searches:</span>
              </span>
              {searchHistory.map((item) => (
                <div
                  key={item.id}
                  className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 hover:border-sky-300 transition-colors overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => applyHistoryItem(item)}
                    className="px-2.5 py-1 text-xs font-medium text-[#0F294A] hover:bg-sky-50 transition-colors whitespace-nowrap"
                  >
                    {item.label}
                  </button>
                  <button
                    type="button"
                    onClick={() => removeHistoryItem(item.id)}
                    aria-label={`Remove recent search ${item.label}`}
                    className="px-1.5 py-1 text-slate-400 hover:text-rose-700 border-l border-slate-200"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={clearHistory}
                className="ml-auto text-xs font-medium text-slate-500 hover:text-[#0F294A]"
              >
                Clear history
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Sidebar Filters */}
          <aside
            className={`lg:col-span-3 bg-white border border-slate-200 rounded-xl p-5 space-y-5 ${
              showFiltersMobile ? 'block' : 'hidden lg:block'
            }`}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h2 className="font-display text-base font-bold text-[#0F294A]">Filter Results</h2>
              <button
                type="button"
                onClick={resetFilters}
                className="text-xs font-medium text-[#0284C7] hover:text-[#0F294A] inline-flex items-center gap-1"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Property Type
              </label>
              <select
                value={propertyType}
                onChange={(e) => {
                  setPropertyType(e.target.value);
                  setPage(1);
                }}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="">All Types</option>
                <option value="Boarding House">Boarding House</option>
                <option value="Dormitory">Dormitory</option>
                <option value="Apartment">Apartment</option>
                <option value="Bedspace">Bedspace</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Max Monthly Budget
              </label>
              <select
                value={maxPrice}
                onChange={(e) => {
                  setMaxPrice(e.target.value);
                  setPage(1);
                }}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="">No Limit</option>
                {PH_BUDGET_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Minimum Room Capacity
              </label>
              <select
                value={capacity}
                onChange={(e) => {
                  setCapacity(e.target.value);
                  setPage(1);
                }}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="">Any Capacity</option>
                <option value="1">1+ Student</option>
                <option value="2">2+ Students</option>
                <option value="4">4+ Students</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Gender Preference
              </label>
              <select
                value={gender}
                onChange={(e) => {
                  setGender(e.target.value);
                  setPage(1);
                }}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="">Any</option>
                <option value="Female Only">Female Only</option>
                <option value="Male Only">Male Only</option>
              </select>
            </div>

            <div className="pt-2 border-t border-slate-100">
              <p className="text-xs font-semibold text-slate-700 mb-2.5">Amenities</p>
              <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                {allAmenities.map((amenity) => (
                  <label
                    key={amenity.id}
                    className="flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={selectedAmenities.includes(amenity.id)}
                      onChange={() => toggleAmenity(amenity.id)}
                      className="rounded border-slate-300 text-[#0284C7] focus:ring-sky-500"
                    />
                    <span>{amenity.name}</span>
                  </label>
                ))}
              </div>
            </div>
          </aside>

          {/* Main Results */}
          <div className="lg:col-span-9">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
              <p className="text-sm text-slate-600 tabular-nums">
                <span className="font-semibold text-[#0F294A]">{total}</span>{' '}
                {total === 1 ? 'verified property' : 'verified properties'} found
              </p>

              <div className="flex items-center gap-2">
                <label htmlFor="browse-sort" className="text-xs font-medium text-slate-600">
                  Sort by:
                </label>
                <select
                  id="browse-sort"
                  value={sort}
                  onChange={(e) => {
                    setSort(e.target.value);
                    setPage(1);
                  }}
                  className="px-3 py-1.5 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  <option value="newest">Featured &amp; Newest</option>
                  <option value="price_asc">Price: Low to High</option>
                  <option value="price_desc">Price: High to Low</option>
                  <option value="distance">Closest to Campus</option>
                  <option value="rating">Highest Rated</option>
                </select>
              </div>
            </div>

            {loading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                {[1, 2, 3, 4, 5, 6].map((idx) => (
                  <div
                    key={idx}
                    className="h-88 rounded-xl border border-slate-200 bg-white animate-pulse"
                  />
                ))}
              </div>
            ) : properties.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
                <h3 className="font-display text-lg font-bold text-[#0F294A]">
                  No accommodations match your filters
                </h3>
                <p className="mt-1.5 text-sm text-slate-600 max-w-md mx-auto">
                  Try widening your monthly budget, clearing amenity filters, or searching another
                  campus district.
                </p>
                <button
                  type="button"
                  onClick={resetFilters}
                  className="mt-5 px-4 py-2 text-sm font-semibold text-white bg-[#0F294A] rounded-lg hover:bg-[#163A66]"
                >
                  Reset All Filters
                </button>
              </div>
            ) : viewMode === 'map' ? (
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
                <div className="xl:col-span-6 space-y-4">
                  {properties.map((prop) => (
                    <PropertyCard
                      key={prop.id}
                      property={prop}
                      onSelect={onSelectProperty}
                      onToggleSave={handleToggleSave}
                      showSave={user?.role === 'student'}
                      isCompared={compareList.some((c) => c.id === prop.id)}
                      onToggleCompare={handleToggleCompare}
                      onHover={setHighlightedId}
                    />
                  ))}
                </div>
                <div className="xl:col-span-6 xl:sticky xl:top-20">
                  <BrowseMap
                    properties={properties}
                    highlightedId={highlightedId}
                    onSelectProperty={onSelectProperty}
                    heightClass="h-[540px]"
                  />
                </div>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                  {properties.map((prop) => (
                    <PropertyCard
                      key={prop.id}
                      property={prop}
                      onSelect={onSelectProperty}
                      onToggleSave={handleToggleSave}
                      showSave={user?.role === 'student'}
                      isCompared={compareList.some((c) => c.id === prop.id)}
                      onToggleCompare={handleToggleCompare}
                    />
                  ))}
                </div>

                {/* Pagination */}
                {totalPages > 1 && (
                  <div className="mt-8 flex items-center justify-between border-t border-slate-200 pt-5">
                    <p className="text-sm text-slate-600 tabular-nums">
                      Page {page} of {totalPages}
                    </p>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={page <= 1}
                        onClick={() => setPage((p) => Math.max(1, p - 1))}
                        className="px-3 py-1.5 text-sm font-medium border border-slate-300 rounded-lg bg-white text-slate-700 disabled:opacity-40 inline-flex items-center gap-1"
                      >
                        <ChevronLeft className="w-4 h-4" />
                        <span>Previous</span>
                      </button>
                      <button
                        type="button"
                        disabled={page >= totalPages}
                        onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                        className="px-3 py-1.5 text-sm font-medium border border-slate-300 rounded-lg bg-white text-slate-700 disabled:opacity-40 inline-flex items-center gap-1"
                      >
                        <span>Next</span>
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      {/* Floating Side-by-Side Comparison Dock */}
      {compareList.length > 0 && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-30 bg-[#0F294A] text-white rounded-xl px-5 py-3 shadow-xl border border-slate-700 flex flex-wrap items-center gap-4 max-w-[95vw]">
          <div className="flex items-center gap-2 text-sm">
            <Columns2 className="w-4 h-4 text-sky-400 shrink-0" />
            <span className="font-semibold tabular-nums">
              {compareList.length} of 3 selected for comparison
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={compareList.length < 2}
              onClick={() => setShowCompareModal(true)}
              className="px-3.5 py-1.5 text-xs font-semibold bg-[#0284C7] hover:bg-sky-500 text-white rounded-lg disabled:opacity-40 whitespace-nowrap"
            >
              Compare Side by Side
            </button>
            <button
              type="button"
              onClick={() => setCompareList([])}
              className="px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:text-white"
            >
              Clear
            </button>
          </div>
        </div>
      )}

      {/* Side-by-Side Comparison Modal */}
      {showCompareModal && compareList.length >= 2 && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 max-w-5xl w-full max-h-[90vh] overflow-y-auto p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-4 border-b border-slate-200">
              <div>
                <h2 className="font-display text-xl font-bold text-[#0F294A]">
                  Side-by-Side Property Comparison
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Comparing monthly costs, campus distance, room capacity, and amenities.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCompareModal(false)}
                className="p-1.5 text-slate-500 hover:text-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-5 overflow-x-auto">
              <table className="w-full text-left text-sm border-collapse">
                <thead>
                  <tr className="border-b border-slate-200">
                    <th className="py-3 pr-4 text-xs font-semibold text-slate-500 w-40">Feature</th>
                    {compareList.map((prop) => (
                      <th key={prop.id} className="py-3 px-4 align-top min-w-[210px]">
                        {prop.primary_image && (
                          <img
                            src={prop.primary_image}
                            alt={prop.title}
                            referrerPolicy="no-referrer"
                            className="w-full aspect-[4/3] object-cover rounded-lg mb-2.5 border border-slate-200"
                          />
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setShowCompareModal(false);
                            onSelectProperty(prop.id);
                          }}
                          className="font-display font-bold text-[#0F294A] hover:text-[#0284C7] text-left"
                        >
                          {prop.title}
                        </button>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  <tr>
                    <td className="py-3 pr-4 font-semibold text-slate-600">Monthly Rent</td>
                    {compareList.map((prop) => (
                      <td key={prop.id} className="py-3 px-4 font-mono font-bold text-[#0F294A] tabular-nums">
                        {formatPHP(prop.monthly_price)} / mo
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-semibold text-slate-600">Security Deposit</td>
                    {compareList.map((prop) => (
                      <td key={prop.id} className="py-3 px-4 font-mono tabular-nums text-slate-700">
                        {formatPHP(prop.security_deposit)}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-semibold text-slate-600">Lease Terms</td>
                    {compareList.map((prop) => (
                      <td key={prop.id} className="py-3 px-4 text-xs text-slate-700">
                        {prop.lease_terms || '1 month advance, 1 month deposit'}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-semibold text-slate-600">Type</td>
                    {compareList.map((prop) => (
                      <td key={prop.id} className="py-3 px-4 text-slate-700">
                        {prop.property_type}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-semibold text-slate-600">Distance to Campus</td>
                    {compareList.map((prop) => (
                      <td key={prop.id} className="py-3 px-4 font-mono tabular-nums text-slate-700">
                        {prop.distance_meters}m
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-semibold text-slate-600">Available Rooms</td>
                    {compareList.map((prop) => (
                      <td key={prop.id} className="py-3 px-4 font-mono tabular-nums text-slate-700">
                        {prop.available_rooms} of {prop.total_rooms} open
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-semibold text-slate-600">Room Capacity</td>
                    {compareList.map((prop) => (
                      <td key={prop.id} className="py-3 px-4 tabular-nums text-slate-700">
                        {prop.room_capacity} student(s)
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-semibold text-slate-600">Gender Policy</td>
                    {compareList.map((prop) => (
                      <td key={prop.id} className="py-3 px-4 text-slate-700">
                        {prop.gender_preference}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-semibold text-slate-600">Curfew</td>
                    {compareList.map((prop) => (
                      <td key={prop.id} className="py-3 px-4 text-slate-700">
                        {prop.curfew_policy}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-semibold text-slate-600">Student Rating</td>
                    {compareList.map((prop) => (
                      <td key={prop.id} className="py-3 px-4 font-mono tabular-nums text-slate-700">
                        {prop.review_count > 0
                          ? `${prop.avg_rating.toFixed(1)} / 5 (${prop.review_count})`
                          : 'No reviews yet'}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-semibold text-slate-600 align-top">Amenities</td>
                    {compareList.map((prop) => (
                      <td key={prop.id} className="py-3 px-4 text-xs text-slate-600 align-top">
                        {prop.amenities.map((a) => a.name).join(' · ') || '—'}
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
