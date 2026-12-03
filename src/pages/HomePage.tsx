import { ArrowRight, Search, ShieldCheck } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { PropertyCard } from '../components/PropertyCard';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../lib/api';
import { PH_BUDGET_OPTIONS } from '../lib/format';
import type { Property } from '../types';

interface HomePageProps {
  onNavigate: (path: string) => void;
  onSelectProperty: (id: number) => void;
}

const PROPERTY_TYPES = [
  { label: 'All Stays', value: '' },
  { label: 'Boarding House', value: 'Boarding House' },
  { label: 'Dormitory', value: 'Dormitory' },
  { label: 'Apartment', value: 'Apartment' },
  { label: 'Bedspace', value: 'Bedspace' },
];

export function HomePage({ onNavigate, onSelectProperty }: HomePageProps) {
  const { user } = useAuth();
  const [featured, setFeatured] = useState<Property[]>([]);
  const [recent, setRecent] = useState<Property[]>([]);
  const [loading, setLoading] = useState(true);

  const [propertyType, setPropertyType] = useState('');
  const [query, setQuery] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [capacity, setCapacity] = useState('');
  const [gender, setGender] = useState('');

  useEffect(() => {
    let active = true;
    apiRequest<{ featured: Property[]; recent: Property[] }>('/api/properties/featured')
      .then((res) => {
        if (!active) return;
        setFeatured(res.featured);
        setRecent(res.recent);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user]);

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (propertyType) params.set('type', propertyType);
    if (query.trim()) params.set('q', query.trim());
    if (maxPrice) params.set('maxPrice', maxPrice);
    if (capacity) params.set('capacity', capacity);
    if (gender) params.set('gender', gender);
    const qs = params.toString();
    onNavigate(qs ? `/browse?${qs}` : '/browse');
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
      const updateList = (list: Property[]) =>
        list.map((p) => (p.id === propertyId ? { ...p, is_saved: !currentSaved } : p));
      setFeatured(updateList);
      setRecent(updateList);
    } catch {
      // ignore transient error
    }
  };

  const benefits = [
    {
      num: '01.',
      title: 'Administrator-Verified Listings',
      desc: 'Every boarding house, dormitory, and apartment remains in review until an administrator verifies photos, room capacity, and landlord identity.',
    },
    {
      num: '02.',
      title: 'Direct Campus Distance & Maps',
      desc: 'Inspect exact street locations and walking distance to university gates on an interactive OpenStreetMap view before scheduling a visit.',
    },
    {
      num: '03.',
      title: 'Structured Ocular Visit Scheduling',
      desc: 'Book in-person room inspections with date and time preferences, track landlord confirmation, and keep every inquiry in one thread.',
    },
    {
      num: '04.',
      title: 'Verified Past-Tenant Reviews',
      desc: 'Read honest feedback from students who actually completed visits or resided at the property, with moderated review standards.',
    },
  ];

  return (
    <div className="bg-white">
      {/* Spacious Architectural Hero + Floating Real-Estate Search */}
      <section className="relative pb-12 border-b border-slate-200 bg-slate-50/50">
        <div className="relative h-[460px] sm:h-[520px] w-full overflow-hidden bg-[#091930]">
          <img
            src="/src/assets/images/ph_hero_dormitory_1796325851701.jpg"
            alt="Modern Philippine student dormitory and boarding house in Batangas City"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#091930]/90 via-[#091930]/75 to-[#091930]/35" />

          <div className="absolute inset-0 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col justify-center pb-14">
            <p className="text-sm font-semibold text-sky-300 mb-3 inline-flex items-center gap-2">
              <ShieldCheck className="w-4 h-4" />
              <span>Batangas State University – Alangilan Campus Housing</span>
            </p>
            <h1 className="font-display text-3xl sm:text-5xl lg:text-[54px] font-extrabold text-white tracking-tight leading-[1.08] max-w-2xl text-balance">
              Find safe, verified student stays near BatSU Alangilan.
            </h1>
            <p className="mt-4 text-base sm:text-lg text-slate-200 leading-relaxed max-w-xl">
              Compare administrator-approved boarding houses, dormitories, bedspaces, and student
              pads in Golden Country Homes, Brgy. Alangilan, Balagtas, and Kumintang.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate('/browse')}
                className="px-5 py-2.5 text-sm font-semibold text-[#0F294A] bg-white hover:bg-sky-50 rounded-lg transition-colors inline-flex items-center gap-2 whitespace-nowrap"
              >
                <span>Explore All Listings</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate(user?.role === 'landlord' ? '/dashboard/landlord' : '/auth')}
                className="px-5 py-2.5 text-sm font-semibold text-white bg-white/10 hover:bg-white/20 border border-white/30 rounded-lg transition-colors whitespace-nowrap"
              >
                List Your Property
              </button>
            </div>
          </div>
        </div>

        {/* Floating Marketplace Search Bar */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-16 relative z-10">
          <form
            onSubmit={handleSearch}
            className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 shadow-lg"
          >
            {/* Property Type Segmented Tabs */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-3 mb-4 border-b border-slate-100">
              {PROPERTY_TYPES.map((pt) => (
                <button
                  key={pt.label}
                  type="button"
                  onClick={() => setPropertyType(pt.value)}
                  className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 transition-colors ${
                    propertyType === pt.value
                      ? 'bg-[#0F294A] text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {pt.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end">
              <div className="lg:col-span-4">
                <label htmlFor="home-search" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Residence Name, Barangay, or Subdivision
                </label>
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="home-search"
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="e.g. Golden Country, Alangilan, Balagtas, Solo"
                    className="w-full pl-9 pr-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-sky-100"
                  />
                </div>
              </div>

              <div className="lg:col-span-2">
                <label htmlFor="home-budget" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Max Monthly Budget
                </label>
                <select
                  id="home-budget"
                  value={maxPrice}
                  onChange={(e) => setMaxPrice(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-[#0284C7]"
                >
                  <option value="">Any Budget</option>
                  {PH_BUDGET_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="lg:col-span-2">
                <label htmlFor="home-capacity" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Room Capacity
                </label>
                <select
                  id="home-capacity"
                  value={capacity}
                  onChange={(e) => setCapacity(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-[#0284C7]"
                >
                  <option value="">Any Capacity</option>
                  <option value="1">1+ Student</option>
                  <option value="2">2+ Students</option>
                  <option value="4">4+ Students</option>
                </select>
              </div>

              <div className="lg:col-span-2">
                <label htmlFor="home-gender" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Gender Policy
                </label>
                <select
                  id="home-gender"
                  value={gender}
                  onChange={(e) => setGender(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-[#0284C7]"
                >
                  <option value="">Any Policy</option>
                  <option value="Female Only">Female Only</option>
                  <option value="Male Only">Male Only</option>
                </select>
              </div>

              <div className="lg:col-span-2">
                <button
                  type="submit"
                  className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#0284C7] hover:bg-[#0369A1] rounded-lg transition-colors whitespace-nowrap"
                >
                  Search Stays
                </button>
              </div>
            </div>
          </form>
        </div>
      </section>

      {/* Featured Properties */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0F294A]">
              Featured Accommodations
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Verified student residences highlighted for safety, proximity, and study facilities.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('/browse')}
            className="text-sm font-semibold text-[#0284C7] hover:text-[#0F294A] inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <span>View all listings</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[1, 2, 3].map((idx) => (
              <div key={idx} className="h-96 rounded-xl border border-slate-200 bg-slate-50 animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {featured.map((prop) => (
              <PropertyCard
                key={prop.id}
                property={prop}
                onSelect={onSelectProperty}
                onToggleSave={handleToggleSave}
                showSave={user?.role === 'student'}
              />
            ))}
          </div>
        )}
      </section>

      {/* Recently Added */}
      <section className="bg-slate-50 border-y border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0F294A]">
                Recently Added Near Campus
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Latest approved boarding houses and dormitories open for student inquiries.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('/browse?sort=newest')}
              className="text-sm font-semibold text-[#0284C7] hover:text-[#0F294A] inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <span>Browse newest</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {[1, 2, 3].map((idx) => (
                <div key={idx} className="h-96 rounded-xl border border-slate-200 bg-white animate-pulse" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {recent.map((prop) => (
                <PropertyCard
                  key={prop.id}
                  property={prop}
                  onSelect={onSelectProperty}
                  onToggleSave={handleToggleSave}
                  showSave={user?.role === 'student'}
                />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Platform Benefits */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="max-w-2xl mb-10">
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0F294A]">
            Built for transparent student housing discovery
          </h2>
          <p className="mt-2 text-slate-600">
            CampusStay replaces fragmented bulletin boards and unverified social posts with a
            structured verification and booking workflow.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-8 border-t border-slate-200 pt-8">
          {benefits.map((b) => (
            <div key={b.num} className="pb-6 border-b border-slate-100">
              <span className="font-mono text-sm font-semibold text-[#0284C7]">{b.num}</span>
              <h3 className="mt-1.5 font-display text-lg font-bold text-[#0F294A]">{b.title}</h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">{b.desc}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
