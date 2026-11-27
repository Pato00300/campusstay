import {
  BedDouble,
  Building2,
  Calendar,
  Check,
  Edit3,
  LayoutDashboard,
  MessageSquare,
  Minus,
  Plus,
  PlusCircle,
  Send,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { DashboardShell, type DashboardTab } from '../../components/DashboardShell';
import { PropertyMap } from '../../components/PropertyMap';
import { useAuth } from '../../context/AuthContext';
import { apiRequest } from '../../lib/api';
import { BATSU_ALANGILAN_COORDS, BATSU_CAMPUS_NAME, formatPHP } from '../../lib/format';
import type { Amenity, Appointment, Message, Property } from '../../types';

interface LandlordDashboardProps {
  onNavigate: (path: string) => void;
  onSelectProperty: (id: number) => void;
}

interface LandlordStats {
  totalListings: number;
  approvedListings: number;
  pendingListings: number;
  rejectedListings: number;
  availableRooms: number;
  pendingAppointments: number;
  unreadMessages: number;
}

export function LandlordDashboard({ onNavigate, onSelectProperty }: LandlordDashboardProps) {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState('overview');
  const [statusFilter, setStatusFilter] = useState<'all' | 'approved' | 'pending' | 'rejected'>('all');

  const [properties, setProperties] = useState<Property[]>([]);
  const [stats, setStats] = useState<LandlordStats>({
    totalListings: 0,
    approvedListings: 0,
    pendingListings: 0,
    rejectedListings: 0,
    availableRooms: 0,
    pendingAppointments: 0,
    unreadMessages: 0,
  });
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [allAmenities, setAllAmenities] = useState<Amenity[]>([]);
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Add / Edit Property Form State
  const [editingProperty, setEditingProperty] = useState<Property | null>(null);
  const [title, setTitle] = useState('');
  const [propertyType, setPropertyType] = useState<Property['property_type']>('Boarding House');
  const [description, setDescription] = useState('');
  const [address, setAddress] = useState('');
  const [district, setDistrict] = useState('');
  const [universityNearby, setUniversityNearby] = useState(BATSU_CAMPUS_NAME);
  const [distanceMeters, setDistanceMeters] = useState('300');
  const [monthlyPrice, setMonthlyPrice] = useState('3800');
  const [securityDeposit, setSecurityDeposit] = useState('3800');
  const [leaseTerms, setLeaseTerms] = useState('1 month advance, 1 month deposit');
  const [roomCapacity, setRoomCapacity] = useState('2');
  const [totalRooms, setTotalRooms] = useState('6');
  const [availableRooms, setAvailableRooms] = useState('6');
  const [genderPreference, setGenderPreference] = useState<Property['gender_preference']>('Any');
  const [curfewPolicy, setCurfewPolicy] = useState('10:00 PM gate lock');
  const [latitude, setLatitude] = useState(BATSU_ALANGILAN_COORDS.lat);
  const [longitude, setLongitude] = useState(BATSU_ALANGILAN_COORDS.lng);
  const [selectedAmenities, setSelectedAmenities] = useState<number[]>([]);
  const [newFiles, setNewFiles] = useState<File[]>([]);
  const [removedImageIds, setRemovedImageIds] = useState<number[]>([]);
  const [savingProp, setSavingProp] = useState(false);

  // Inquiries
  const [selectedThreadKey, setSelectedThreadKey] = useState('');
  const [replyText, setReplyText] = useState('');

  // Appointment response note
  const [responseNotes, setResponseNotes] = useState<Record<number, string>>({});

  const loadAll = useCallback(async () => {
    try {
      const [propRes, apptRes, msgRes, amenRes] = await Promise.all([
        apiRequest<{ properties: Property[]; stats: LandlordStats }>('/api/properties/landlord/mine'),
        apiRequest<{ appointments: Appointment[] }>('/api/appointments'),
        apiRequest<{ messages: Message[] }>('/api/messages'),
        apiRequest<{ amenities: Amenity[] }>('/api/properties/amenities'),
      ]);
      setProperties(propRes.properties);
      setStats(propRes.stats);
      setAppointments(apptRes.appointments);
      setMessages(msgRes.messages);
      setAllAmenities(amenRes.amenities);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const resetPropertyForm = () => {
    setEditingProperty(null);
    setTitle('');
    setPropertyType('Boarding House');
    setDescription('');
    setAddress('');
    setDistrict('');
    setUniversityNearby(BATSU_CAMPUS_NAME);
    setDistanceMeters('300');
    setMonthlyPrice('3800');
    setSecurityDeposit('3800');
    setLeaseTerms('1 month advance, 1 month deposit');
    setRoomCapacity('2');
    setTotalRooms('6');
    setAvailableRooms('6');
    setGenderPreference('Any');
    setCurfewPolicy('10:00 PM gate lock');
    setLatitude(BATSU_ALANGILAN_COORDS.lat);
    setLongitude(BATSU_ALANGILAN_COORDS.lng);
    setSelectedAmenities([]);
    setNewFiles([]);
    setRemovedImageIds([]);
  };

  const startEdit = (prop: Property) => {
    setEditingProperty(prop);
    setTitle(prop.title);
    setPropertyType(prop.property_type);
    setDescription(prop.description);
    setAddress(prop.address);
    setDistrict(prop.district);
    setUniversityNearby(prop.university_nearby);
    setDistanceMeters(String(prop.distance_meters));
    setMonthlyPrice(String(prop.monthly_price));
    setSecurityDeposit(String(prop.security_deposit));
    setLeaseTerms(prop.lease_terms || '1 month advance, 1 month deposit');
    setRoomCapacity(String(prop.room_capacity));
    setTotalRooms(String(prop.total_rooms));
    setAvailableRooms(String(prop.available_rooms));
    setGenderPreference(prop.gender_preference);
    setCurfewPolicy(prop.curfew_policy);
    setLatitude(prop.latitude);
    setLongitude(prop.longitude);
    setSelectedAmenities(prop.amenities.map((a) => a.id));
    setNewFiles([]);
    setRemovedImageIds([]);
    setBanner(null);
    setActiveTab('form');
  };

  const handlePropertySubmit = async (e: FormEvent) => {
    e.preventDefault();
    setBanner(null);

    if (!editingProperty && newFiles.length === 0) {
      setBanner({ type: 'error', text: 'Please select at least one property photo to upload.' });
      return;
    }

    setSavingProp(true);
    try {
      const formData = new FormData();
      formData.append('title', title);
      formData.append('property_type', propertyType);
      formData.append('description', description);
      formData.append('address', address);
      formData.append('district', district);
      formData.append('university_nearby', universityNearby);
      formData.append('distance_meters', distanceMeters);
      formData.append('monthly_price', monthlyPrice);
      formData.append('security_deposit', securityDeposit);
      formData.append('lease_terms', leaseTerms);
      formData.append('room_capacity', roomCapacity);
      formData.append('total_rooms', totalRooms);
      formData.append('available_rooms', availableRooms);
      formData.append('gender_preference', genderPreference);
      formData.append('curfew_policy', curfewPolicy);
      formData.append('latitude', String(latitude));
      formData.append('longitude', String(longitude));
      formData.append('amenity_ids', JSON.stringify(selectedAmenities));
      if (editingProperty && removedImageIds.length > 0) {
        formData.append('remove_image_ids', JSON.stringify(removedImageIds));
      }
      newFiles.forEach((file) => formData.append('images', file));

      if (editingProperty) {
        await apiRequest(`/api/properties/${editingProperty.id}`, {
          method: 'PUT',
          body: formData,
        });
        setBanner({ type: 'success', text: 'Property listing updated successfully.' });
      } else {
        await apiRequest('/api/properties', {
          method: 'POST',
          body: formData,
        });
        setBanner({
          type: 'success',
          text: 'Property submitted! It is currently PENDING administrator verification before going live.',
        });
      }

      resetPropertyForm();
      await loadAll();
      setActiveTab('properties');
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to save property.',
      });
    } finally {
      setSavingProp(false);
    }
  };

  const handleDeleteProperty = async (id: number) => {
    try {
      await apiRequest(`/api/properties/${id}`, { method: 'DELETE' });
      setBanner({ type: 'success', text: 'Property listing deleted.' });
      await loadAll();
    } catch (err) {
      setBanner({ type: 'error', text: err instanceof Error ? err.message : 'Delete failed.' });
    }
  };

  const handleAdjustAvailability = async (prop: Property, delta: number) => {
    const next = Math.max(0, Math.min(prop.total_rooms, prop.available_rooms + delta));
    if (next === prop.available_rooms) return;
    try {
      await apiRequest(`/api/properties/${prop.id}/availability`, {
        method: 'PATCH',
        body: JSON.stringify({ available_rooms: next }),
      });
      await loadAll();
    } catch (err) {
      setBanner({ type: 'error', text: err instanceof Error ? err.message : 'Update failed.' });
    }
  };

  const handleAppointmentDecision = async (
    id: number,
    status: 'accepted' | 'rejected' | 'completed'
  ) => {
    try {
      await apiRequest(`/api/appointments/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          status,
          landlord_response: responseNotes[id] || '',
        }),
      });
      setBanner({ type: 'success', text: `Appointment marked as ${status}.` });
      await loadAll();
    } catch (err) {
      setBanner({ type: 'error', text: err instanceof Error ? err.message : 'Action failed.' });
    }
  };

  const threads = useMemo(() => {
    const map = new Map<
      string,
      {
        key: string;
        property_id: number;
        property_title: string;
        student_id: number;
        student_name: string;
        student_university: string;
        items: Message[];
      }
    >();
    for (const msg of messages) {
      const key = `${msg.property_id}-${msg.student_id}`;
      if (!map.has(key)) {
        map.set(key, {
          key,
          property_id: msg.property_id,
          property_title: msg.property_title,
          student_id: msg.student_id,
          student_name: msg.student_name,
          student_university: msg.student_university,
          items: [],
        });
      }
      map.get(key)!.items.push(msg);
    }
    return Array.from(map.values());
  }, [messages]);

  useEffect(() => {
    if (!selectedThreadKey && threads.length > 0) {
      setSelectedThreadKey(threads[0].key);
    }
  }, [threads, selectedThreadKey]);

  const activeThread = threads.find((t) => t.key === selectedThreadKey);

  const handleSendReply = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeThread || !replyText.trim()) return;
    await apiRequest('/api/messages', {
      method: 'POST',
      body: JSON.stringify({
        property_id: activeThread.property_id,
        student_id: activeThread.student_id,
        subject: `Re: ${activeThread.property_title}`,
        body: replyText,
      }),
    });
    setReplyText('');
    await loadAll();
  };

  const tabs: DashboardTab[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'properties', label: 'My Properties', icon: Building2, badge: stats.totalListings },
    {
      id: 'form',
      label: editingProperty ? 'Edit Property' : 'Add Property',
      icon: editingProperty ? Edit3 : PlusCircle,
    },
    { id: 'rooms', label: 'Room Availability', icon: BedDouble },
    { id: 'inquiries', label: 'Student Inquiries', icon: MessageSquare, badge: threads.length },
    {
      id: 'appointments',
      label: 'Appointments',
      icon: Calendar,
      badge: stats.pendingAppointments,
    },
  ];

  const statusBadge = (status: string) => {
    if (status === 'approved') return 'text-emerald-700 font-semibold';
    if (status === 'rejected') return 'text-rose-700 font-semibold';
    return 'text-amber-700 font-semibold';
  };

  return (
    <DashboardShell
      roleLabel="Landlord Portal"
      tabs={tabs}
      activeTab={activeTab}
      onSelectTab={(id) => {
        if (id === 'form' && !editingProperty) resetPropertyForm();
        setActiveTab(id);
      }}
      onNavigate={onNavigate}
    >
      {banner && (
        <div
          className={`mb-5 p-3.5 rounded-lg border text-sm flex items-center justify-between ${
            banner.type === 'success'
              ? 'bg-sky-50 border-sky-200 text-[#0F294A]'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          <span>{banner.text}</span>
          <button type="button" onClick={() => setBanner(null)}>
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {activeTab === 'overview' && (
        <div className="space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="font-display text-2xl font-bold text-[#0F294A]">
                {user?.business_name || user?.full_name}
              </h1>
              <p className="text-sm text-slate-600 mt-0.5">
                Manage property listings, room counts, inquiries, and ocular visits.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                resetPropertyForm();
                setActiveTab('form');
              }}
              className="px-4 py-2.5 text-sm font-semibold text-white bg-[#0F294A] hover:bg-[#163A66] rounded-lg inline-flex items-center gap-2 whitespace-nowrap self-start"
            >
              <PlusCircle className="w-4 h-4" />
              <span>Add New Property</span>
            </button>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500">Approved Listings</p>
              <p className="mt-2 font-mono text-2xl font-bold text-[#0F294A] tabular-nums">
                {stats.approvedListings}
              </p>
              <p className="text-xs text-slate-500 mt-1 tabular-nums">
                {stats.pendingListings} pending review
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500">Open Rooms Total</p>
              <p className="mt-2 font-mono text-2xl font-bold text-[#0F294A] tabular-nums">
                {stats.availableRooms}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500">Pending Ocular Visits</p>
              <p className="mt-2 font-mono text-2xl font-bold text-[#0284C7] tabular-nums">
                {stats.pendingAppointments}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500">Student Inquiry Threads</p>
              <p className="mt-2 font-mono text-2xl font-bold text-[#0F294A] tabular-nums">
                {threads.length}
              </p>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <h2 className="font-display text-lg font-bold text-[#0F294A] mb-4">
              Recent Listing Statuses
            </h2>
            <div className="divide-y divide-slate-100">
              {properties.map((p) => (
                <div key={p.id} className="py-3.5 flex items-center justify-between gap-4">
                  <div>
                    <p className="font-semibold text-sm text-[#0F294A]">{p.title}</p>
                    <p className="text-xs text-slate-500">
                      {p.property_type} ·{' '}
                      <span className="font-mono tabular-nums">
                        {formatPHP(p.monthly_price)}/mo
                      </span>{' '}
                      · {p.available_rooms}/{p.total_rooms} rooms open
                    </p>
                  </div>
                  <span className={`text-xs capitalize ${statusBadge(p.approval_status)}`}>
                    {p.approval_status}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'properties' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="font-display text-xl font-bold text-[#0F294A]">My Property Listings</h2>
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                {(['all', 'approved', 'pending', 'rejected'] as const).map((status) => (
                  <button
                    key={status}
                    type="button"
                    onClick={() => setStatusFilter(status)}
                    className={`px-2.5 py-1 text-xs font-semibold rounded-md capitalize transition-colors ${
                      statusFilter === status
                        ? 'bg-white text-[#0F294A] shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {status}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => {
                  resetPropertyForm();
                  setActiveTab('form');
                }}
                className="px-4 py-2 text-sm font-semibold text-white bg-[#0F294A] rounded-lg"
              >
                Add Property
              </button>
            </div>
          </div>

          {properties.filter((p) => statusFilter === 'all' || p.approval_status === statusFilter)
            .length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
              <p className="text-sm text-slate-600">
                No properties match the selected status filter.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {properties
                .filter((p) => statusFilter === 'all' || p.approval_status === statusFilter)
                .map((prop) => (
                <div
                  key={prop.id}
                  className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col md:flex-row gap-5"
                >
                  <div className="w-full md:w-48 aspect-[4/3] rounded-lg overflow-hidden bg-slate-100 shrink-0">
                    {prop.primary_image && (
                      <img
                        src={prop.primary_image}
                        alt={prop.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="font-display text-lg font-bold text-[#0F294A]">
                        {prop.title}
                      </h3>
                      <span className={`text-xs uppercase tracking-wide ${statusBadge(prop.approval_status)}`}>
                        {prop.approval_status}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-1">
                      {prop.property_type} · {prop.address}, {prop.district} ·{' '}
                      <span className="font-mono tabular-nums">
                        {formatPHP(prop.monthly_price)}/mo
                      </span>
                    </p>
                    <p className="text-sm text-slate-600 mt-2 line-clamp-2">{prop.description}</p>

                    {prop.approval_status === 'rejected' && prop.rejection_reason && (
                      <div className="mt-3 p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800">
                        <strong>Rejection Reason:</strong> {prop.rejection_reason} (Edit &amp;
                        resubmit to request re-verification.)
                      </div>
                    )}

                    <div className="mt-4 flex flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => onSelectProperty(prop.id)}
                        className="px-3 py-1.5 text-xs font-semibold text-[#0F294A] border border-slate-300 rounded-lg hover:bg-slate-50"
                      >
                        Preview
                      </button>
                      <button
                        type="button"
                        onClick={() => startEdit(prop)}
                        className="px-3 py-1.5 text-xs font-semibold text-[#0284C7] border border-sky-200 bg-sky-50 rounded-lg hover:bg-sky-100 inline-flex items-center gap-1"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteProperty(prop.id)}
                        className="px-3 py-1.5 text-xs font-semibold text-rose-700 border border-rose-200 rounded-lg hover:bg-rose-50 inline-flex items-center gap-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete</span>
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'form' && (
        <form
          onSubmit={handlePropertySubmit}
          className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6"
        >
          <div className="flex items-center justify-between pb-4 border-b border-slate-200">
            <div>
              <h2 className="font-display text-xl font-bold text-[#0F294A]">
                {editingProperty ? `Edit: ${editingProperty.title}` : 'Add New Student Property'}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                New listings stay in Pending status until verified by a CampusStay administrator.
              </p>
            </div>
            {editingProperty && (
              <button
                type="button"
                onClick={() => {
                  resetPropertyForm();
                  setActiveTab('properties');
                }}
                className="text-xs font-semibold text-slate-600 hover:text-slate-900"
              >
                Cancel Edit
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Property Title
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Golden Country Scholars Boarding House"
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Property Type
              </label>
              <select
                value={propertyType}
                onChange={(e) => setPropertyType(e.target.value as Property['property_type'])}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="Boarding House">Boarding House</option>
                <option value="Dormitory">Dormitory</option>
                <option value="Apartment">Apartment</option>
                <option value="Bedspace">Bedspace</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
            <textarea
              rows={4}
              required
              minLength={20}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe room furnishings, security measures, study atmosphere, and house rules..."
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Street Address
              </label>
              <input
                type="text"
                required
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Block 4 Lot 12, Golden Country Homes"
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Barangay / Subdivision
              </label>
              <input
                type="text"
                required
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                placeholder="Brgy. Alangilan, Batangas City"
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Nearby University
              </label>
              <input
                type="text"
                required
                value={universityNearby}
                onChange={(e) => setUniversityNearby(e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Monthly Rent (₱)
              </label>
              <input
                type="number"
                required
                min={1}
                value={monthlyPrice}
                onChange={(e) => setMonthlyPrice(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Deposit (₱)
              </label>
              <input
                type="number"
                required
                min={0}
                value={securityDeposit}
                onChange={(e) => setSecurityDeposit(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Distance (m)
              </label>
              <input
                type="number"
                required
                min={50}
                value={distanceMeters}
                onChange={(e) => setDistanceMeters(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Room Capacity
              </label>
              <input
                type="number"
                required
                min={1}
                value={roomCapacity}
                onChange={(e) => setRoomCapacity(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Total Rooms</label>
              <input
                type="number"
                required
                min={1}
                value={totalRooms}
                onChange={(e) => setTotalRooms(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Available Rooms
              </label>
              <input
                type="number"
                required
                min={0}
                value={availableRooms}
                onChange={(e) => setAvailableRooms(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Gender Preference
              </label>
              <select
                value={genderPreference}
                onChange={(e) =>
                  setGenderPreference(e.target.value as Property['gender_preference'])
                }
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="Any">Any (Co-ed)</option>
                <option value="Female Only">Female Only</option>
                <option value="Male Only">Male Only</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Payment &amp; Lease Terms
              </label>
              <input
                type="text"
                required
                value={leaseTerms}
                onChange={(e) => setLeaseTerms(e.target.value)}
                placeholder="e.g. 1 month advance, 1 month deposit; sub-metered electric"
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Curfew Policy
              </label>
              <input
                type="text"
                value={curfewPolicy}
                onChange={(e) => setCurfewPolicy(e.target.value)}
                placeholder="e.g. 10:00 PM gate lock"
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          {/* Amenities */}
          <div>
            <p className="text-xs font-semibold text-slate-700 mb-2">Amenities</p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {allAmenities.map((a) => (
                <label
                  key={a.id}
                  className="flex items-center gap-2 text-sm text-slate-700 p-2 rounded-lg border border-slate-200 cursor-pointer hover:bg-slate-50"
                >
                  <input
                    type="checkbox"
                    checked={selectedAmenities.includes(a.id)}
                    onChange={() =>
                      setSelectedAmenities((prev) =>
                        prev.includes(a.id) ? prev.filter((i) => i !== a.id) : [...prev, a.id]
                      )
                    }
                    className="rounded border-slate-300 text-[#0284C7]"
                  />
                  <span>{a.name}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Interactive Map Picker */}
          <div>
            <p className="text-xs font-semibold text-slate-700 mb-2">
              Property Coordinates (Click or Drag Pin)
            </p>
            <PropertyMap
              latitude={latitude}
              longitude={longitude}
              interactivePicker
              onChangeCoordinates={(lat, lng) => {
                setLatitude(lat);
                setLongitude(lng);
              }}
              heightClass="h-64"
            />
          </div>

          {/* Multiple Photo Upload */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-2">
              Property Photos (JPG, PNG, WebP · up to 8 images, max 5MB each)
            </label>

            {editingProperty && editingProperty.images.length > 0 && (
              <div className="mb-3 grid grid-cols-3 sm:grid-cols-6 gap-3">
                {editingProperty.images.map((img) => {
                  const markedRemoved = removedImageIds.includes(img.id);
                  return (
                    <div
                      key={img.id}
                      className={`relative aspect-[4/3] rounded-lg overflow-hidden border ${
                        markedRemoved ? 'opacity-40 border-rose-400' : 'border-slate-200'
                      }`}
                    >
                      <img
                        src={img.image_url}
                        alt="Existing property"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setRemovedImageIds((prev) =>
                            prev.includes(img.id)
                              ? prev.filter((id) => id !== img.id)
                              : [...prev, img.id]
                          )
                        }
                        className="absolute top-1 right-1 bg-white/90 text-rose-700 text-[11px] font-semibold px-1.5 py-0.5 rounded"
                      >
                        {markedRemoved ? 'Undo' : 'Remove'}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            <label className="flex flex-col items-center justify-center border-2 border-dashed border-slate-300 rounded-xl p-6 cursor-pointer hover:border-[#0284C7] hover:bg-sky-50/30 transition-colors">
              <Upload className="w-6 h-6 text-[#0284C7] mb-2" />
              <span className="text-sm font-medium text-[#0F294A]">
                Choose multiple property photos
              </span>
              <span className="text-xs text-slate-500 mt-1">
                {newFiles.length > 0
                  ? `${newFiles.length} file(s) selected`
                  : 'Click to upload exterior, room, and study area photos'}
              </span>
              <input
                type="file"
                multiple
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => {
                  const list = Array.from(e.target.files || []);
                  setNewFiles(list.slice(0, 8));
                }}
                className="sr-only"
              />
            </label>
          </div>

          <div className="pt-2 flex justify-end gap-3">
            <button
              type="button"
              onClick={() => {
                resetPropertyForm();
                setActiveTab('properties');
              }}
              className="px-5 py-2.5 text-sm font-medium text-slate-700 border border-slate-300 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingProp}
              className="px-6 py-2.5 text-sm font-semibold text-white bg-[#0F294A] hover:bg-[#163A66] rounded-lg disabled:opacity-50"
            >
              {savingProp
                ? 'Saving...'
                : editingProperty
                ? 'Save Changes'
                : 'Submit for Verification'}
            </button>
          </div>
        </form>
      )}

      {activeTab === 'rooms' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-5 border-b border-slate-200">
            <h2 className="font-display text-lg font-bold text-[#0F294A]">
              Room Availability Manager
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Update live room openings immediately as students move in or out.
            </p>
          </div>
          <div className="divide-y divide-slate-100">
            {properties.map((p) => (
              <div
                key={p.id}
                className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div>
                  <p className="font-display font-bold text-[#0F294A]">{p.title}</p>
                  <p className="text-xs text-slate-500">
                    {p.property_type} · Capacity {p.room_capacity}/room · Total {p.total_rooms}{' '}
                    rooms
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => handleAdjustAvailability(p, -1)}
                    disabled={p.available_rooms <= 0}
                    aria-label="Decrease available rooms"
                    className="p-2 rounded-lg border border-slate-300 text-slate-700 disabled:opacity-40 hover:bg-slate-50"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="font-mono text-base font-bold text-[#0F294A] w-20 text-center tabular-nums">
                    {p.available_rooms} / {p.total_rooms}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleAdjustAvailability(p, 1)}
                    disabled={p.available_rooms >= p.total_rooms}
                    aria-label="Increase available rooms"
                    className="p-2 rounded-lg border border-slate-300 text-slate-700 disabled:opacity-40 hover:bg-slate-50"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'inquiries' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="p-4 border-b border-slate-200 font-display font-bold text-sm text-[#0F294A]">
              Student Inquiries
            </div>
            {threads.length === 0 ? (
              <p className="p-5 text-sm text-slate-500">No student inquiries yet.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {threads.map((t) => (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => setSelectedThreadKey(t.key)}
                    className={`w-full text-left p-4 ${
                      t.key === selectedThreadKey ? 'bg-sky-50' : 'hover:bg-slate-50'
                    }`}
                  >
                    <p className="font-semibold text-sm text-[#0F294A] truncate">
                      {t.student_name}
                    </p>
                    <p className="text-xs text-slate-500 truncate mt-0.5">{t.property_title}</p>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl flex flex-col min-h-[420px]">
            {activeThread ? (
              <>
                <div className="p-4 border-b border-slate-200">
                  <h3 className="font-display font-bold text-[#0F294A]">
                    {activeThread.student_name}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {activeThread.property_title} ·{' '}
                    {activeThread.student_university || 'University Student'}
                  </p>
                </div>
                <div className="flex-1 p-4 space-y-3 overflow-y-auto max-h-96">
                  {activeThread.items.map((m) => {
                    const isMe = m.sender_id === user?.id;
                    return (
                      <div
                        key={m.id}
                        className={`p-3.5 rounded-xl max-w-[85%] text-sm ${
                          isMe
                            ? 'ml-auto bg-[#0F294A] text-white'
                            : 'bg-slate-100 text-slate-800'
                        }`}
                      >
                        <p className="text-xs opacity-75 mb-1">
                          {m.sender_name} · {new Date(m.created_at).toLocaleDateString()}
                        </p>
                        <p>{m.body}</p>
                      </div>
                    );
                  })}
                </div>
                <form
                  onSubmit={handleSendReply}
                  className="p-4 border-t border-slate-200 flex items-center gap-2"
                >
                  <input
                    type="text"
                    required
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder="Reply to student..."
                    className="flex-1 px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 text-sm font-semibold text-white bg-[#0284C7] rounded-lg inline-flex items-center gap-1.5"
                  >
                    <Send className="w-4 h-4" />
                    <span>Reply</span>
                  </button>
                </form>
              </>
            ) : (
              <div className="flex-1 flex items-center justify-center p-8 text-sm text-slate-500">
                Select a student inquiry thread to respond.
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'appointments' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-5 border-b border-slate-200">
            <h2 className="font-display text-lg font-bold text-[#0F294A]">
              Ocular Visit Appointments
            </h2>
          </div>
          {appointments.length === 0 ? (
            <p className="p-8 text-sm text-slate-600 text-center">No visit requests yet.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {appointments.map((a) => (
                <div key={a.id} className="p-5 space-y-3">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-2">
                    <div>
                      <p className="font-display font-bold text-[#0F294A]">
                        {a.student_name} — {a.property_title}
                      </p>
                      <p className="text-xs text-slate-600 font-mono tabular-nums mt-0.5">
                        {a.visit_date} at {a.visit_time} · {a.student_email}
                      </p>
                      {a.notes && <p className="text-sm text-slate-700 mt-1.5">{a.notes}</p>}
                    </div>
                    <span className="text-xs font-semibold uppercase text-[#0284C7]">
                      {a.status}
                    </span>
                  </div>

                  {a.status === 'pending' && (
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-2">
                      <input
                        type="text"
                        value={responseNotes[a.id] || ''}
                        onChange={(e) =>
                          setResponseNotes((prev) => ({ ...prev, [a.id]: e.target.value }))
                        }
                        placeholder="Optional response note for student (e.g. Meet at lobby desk)..."
                        className="flex-1 px-3 py-1.5 text-sm border border-slate-300 rounded-lg"
                      />
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleAppointmentDecision(a.id, 'accepted')}
                          className="px-3.5 py-1.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg inline-flex items-center gap-1"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>Accept</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleAppointmentDecision(a.id, 'rejected')}
                          className="px-3.5 py-1.5 text-xs font-semibold text-white bg-rose-700 hover:bg-rose-800 rounded-lg inline-flex items-center gap-1"
                        >
                          <X className="w-3.5 h-3.5" />
                          <span>Reject</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {a.status === 'accepted' && (
                    <button
                      type="button"
                      onClick={() => handleAppointmentDecision(a.id, 'completed')}
                      className="px-3.5 py-1.5 text-xs font-semibold text-[#0F294A] bg-sky-50 border border-sky-200 rounded-lg hover:bg-sky-100"
                    >
                      Mark Visit Completed
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </DashboardShell>
  );
}
