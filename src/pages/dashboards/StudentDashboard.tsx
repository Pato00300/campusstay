import {
  Bookmark,
  Calendar,
  LayoutDashboard,
  MessageSquare,
  Send,
  Star,
  Trash2,
  User as UserIcon,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { DashboardShell, type DashboardTab } from '../../components/DashboardShell';
import { PropertyCard } from '../../components/PropertyCard';
import { useAuth } from '../../context/AuthContext';
import { apiRequest } from '../../lib/api';
import type { Appointment, Message, Property, Review } from '../../types';

interface StudentDashboardProps {
  onNavigate: (path: string) => void;
  onSelectProperty: (id: number) => void;
}

export function StudentDashboard({ onNavigate, onSelectProperty }: StudentDashboardProps) {
  const { user, refreshUser } = useAuth();
  const [activeTab, setActiveTab] = useState('overview');

  const [saved, setSaved] = useState<Property[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);

  // Profile form
  const [fullName, setFullName] = useState(user?.full_name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [university, setUniversity] = useState(user?.university || '');
  const [studentIdNumber, setStudentIdNumber] = useState(user?.student_id_number || '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Reply box
  const [selectedThreadKey, setSelectedThreadKey] = useState<string>('');
  const [replyText, setReplyText] = useState('');

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [savedRes, apptRes, msgRes, revRes] = await Promise.all([
        apiRequest<{ properties: Property[] }>('/api/student/saved'),
        apiRequest<{ appointments: Appointment[] }>('/api/appointments'),
        apiRequest<{ messages: Message[] }>('/api/messages'),
        apiRequest<{ reviews: Review[] }>('/api/student/reviews'),
      ]);
      setSaved(savedRes.properties);
      setAppointments(apptRes.appointments);
      setMessages(msgRes.messages);
      setReviews(revRes.reviews);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const threads = useMemo(() => {
    const map = new Map<
      string,
      { key: string; property_id: number; property_title: string; landlord_name: string; items: Message[] }
    >();
    for (const msg of messages) {
      const key = `${msg.property_id}-${msg.landlord_id}`;
      if (!map.has(key)) {
        map.set(key, {
          key,
          property_id: msg.property_id,
          property_title: msg.property_title,
          landlord_name: msg.landlord_name,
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

  const handleUnsave = async (propertyId: number) => {
    await apiRequest(`/api/student/saved/${propertyId}`, { method: 'DELETE' });
    setSaved((prev) => prev.filter((p) => p.id !== propertyId));
  };

  const handleCancelAppointment = async (id: number) => {
    await apiRequest(`/api/appointments/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: 'cancelled' }),
    });
    loadAll();
  };

  const handleDeleteReview = async (id: number) => {
    await apiRequest(`/api/reviews/${id}`, { method: 'DELETE' });
    setReviews((prev) => prev.filter((r) => r.id !== id));
  };

  const handleSendReply = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeThread || !replyText.trim()) return;
    await apiRequest('/api/messages', {
      method: 'POST',
      body: JSON.stringify({
        property_id: activeThread.property_id,
        subject: `Re: ${activeThread.property_title}`,
        body: replyText,
      }),
    });
    setReplyText('');
    await loadAll();
  };

  const handleProfileSave = async (e: FormEvent) => {
    e.preventDefault();
    setBanner(null);
    try {
      await apiRequest('/api/auth/profile', {
        method: 'PUT',
        body: JSON.stringify({
          full_name: fullName,
          phone,
          university,
          student_id_number: studentIdNumber,
        }),
      });
      await refreshUser();
      setBanner({ type: 'success', text: 'Profile updated successfully.' });
    } catch (err) {
      setBanner({ type: 'error', text: err instanceof Error ? err.message : 'Update failed.' });
    }
  };

  const handlePasswordChange = async (e: FormEvent) => {
    e.preventDefault();
    setBanner(null);
    try {
      await apiRequest('/api/auth/password', {
        method: 'PUT',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setCurrentPassword('');
      setNewPassword('');
      setBanner({ type: 'success', text: 'Password updated successfully.' });
    } catch (err) {
      setBanner({ type: 'error', text: err instanceof Error ? err.message : 'Failed to update password.' });
    }
  };

  const tabs: DashboardTab[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'saved', label: 'Saved Properties', icon: Bookmark, badge: saved.length },
    { id: 'inquiries', label: 'My Inquiries', icon: MessageSquare, badge: threads.length },
    { id: 'appointments', label: 'My Appointments', icon: Calendar, badge: appointments.length },
    { id: 'reviews', label: 'My Reviews', icon: Star, badge: reviews.length },
    { id: 'profile', label: 'Profile', icon: UserIcon },
  ];

  const statusTextClass = (status: string) => {
    if (status === 'accepted' || status === 'completed') return 'text-emerald-700 font-semibold';
    if (status === 'rejected' || status === 'cancelled') return 'text-rose-700 font-semibold';
    return 'text-amber-700 font-semibold';
  };

  return (
    <DashboardShell
      roleLabel="Student Portal"
      tabs={tabs}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      onNavigate={onNavigate}
    >
      {banner && (
        <div
          className={`mb-5 p-3.5 rounded-lg border text-sm ${
            banner.type === 'success'
              ? 'bg-sky-50 border-sky-200 text-[#0F294A]'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          {banner.text}
        </div>
      )}

      {activeTab === 'overview' && (
        <div className="space-y-8">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#0F294A]">
              Welcome back, {user?.full_name}
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Track your saved boarding houses, landlord messages, and ocular visit schedules.
            </p>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500">Saved Properties</p>
              <p className="mt-2 font-mono text-2xl font-bold text-[#0F294A] tabular-nums">
                {saved.length}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500">Scheduled Visits</p>
              <p className="mt-2 font-mono text-2xl font-bold text-[#0F294A] tabular-nums">
                {appointments.filter((a) => a.status === 'pending' || a.status === 'accepted').length}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500">Inquiry Threads</p>
              <p className="mt-2 font-mono text-2xl font-bold text-[#0F294A] tabular-nums">
                {threads.length}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500">Reviews Written</p>
              <p className="mt-2 font-mono text-2xl font-bold text-[#0F294A] tabular-nums">
                {reviews.length}
              </p>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-lg font-bold text-[#0F294A]">
                Recent Ocular Visit Requests
              </h2>
              <button
                type="button"
                onClick={() => setActiveTab('appointments')}
                className="text-xs font-semibold text-[#0284C7]"
              >
                View all
              </button>
            </div>
            {loading ? (
              <div className="h-24 bg-slate-50 rounded-lg animate-pulse" />
            ) : appointments.length === 0 ? (
              <p className="text-sm text-slate-600">
                No ocular visits scheduled yet. Browse properties to request an inspection.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {appointments.slice(0, 4).map((a) => (
                  <div
                    key={a.id}
                    className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm"
                  >
                    <div>
                      <button
                        type="button"
                        onClick={() => onSelectProperty(a.property_id)}
                        className="font-semibold text-[#0F294A] hover:text-[#0284C7]"
                      >
                        {a.property_title}
                      </button>
                      <p className="text-xs text-slate-500 font-mono tabular-nums">
                        {a.visit_date} · {a.visit_time}
                      </p>
                    </div>
                    <span className={`text-xs capitalize ${statusTextClass(a.status)}`}>
                      {a.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'saved' && (
        <div>
          <h2 className="font-display text-xl font-bold text-[#0F294A] mb-5">Saved Properties</h2>
          {saved.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
              <p className="text-sm text-slate-600">You have not saved any properties yet.</p>
              <button
                type="button"
                onClick={() => onNavigate('/browse')}
                className="mt-4 px-4 py-2 text-sm font-semibold text-white bg-[#0F294A] rounded-lg"
              >
                Explore Properties
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
              {saved.map((p) => (
                <PropertyCard
                  key={p.id}
                  property={p}
                  onSelect={onSelectProperty}
                  onToggleSave={handleUnsave}
                  showSave
                />
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'inquiries' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="p-4 border-b border-slate-200 font-display font-bold text-sm text-[#0F294A]">
              Conversations
            </div>
            {threads.length === 0 ? (
              <p className="p-5 text-sm text-slate-500">No inquiries sent yet.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {threads.map((t) => (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => setSelectedThreadKey(t.key)}
                    className={`w-full text-left p-4 transition-colors ${
                      t.key === selectedThreadKey ? 'bg-sky-50' : 'hover:bg-slate-50'
                    }`}
                  >
                    <p className="font-semibold text-sm text-[#0F294A] truncate">
                      {t.property_title}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5 truncate">Host: {t.landlord_name}</p>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl flex flex-col min-h-[420px]">
            {activeThread ? (
              <>
                <div className="p-4 border-b border-slate-200 flex items-center justify-between">
                  <div>
                    <h3 className="font-display font-bold text-[#0F294A]">
                      {activeThread.property_title}
                    </h3>
                    <p className="text-xs text-slate-500">Landlord: {activeThread.landlord_name}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectProperty(activeThread.property_id)}
                    className="text-xs font-semibold text-[#0284C7]"
                  >
                    View Property
                  </button>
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
                        <p className="leading-relaxed">{m.body}</p>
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
                    placeholder="Write a follow-up message..."
                    className="flex-1 px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 text-sm font-semibold text-white bg-[#0284C7] hover:bg-[#0369A1] rounded-lg inline-flex items-center gap-1.5"
                  >
                    <Send className="w-4 h-4" />
                    <span>Send</span>
                  </button>
                </form>
              </>
            ) : (
              <div className="flex-1 flex items-center justify-center p-8 text-sm text-slate-500">
                Select a conversation or message a landlord from any property detail page.
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'appointments' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-5 border-b border-slate-200">
            <h2 className="font-display text-lg font-bold text-[#0F294A]">
              My Ocular Visit Appointments
            </h2>
          </div>
          {appointments.length === 0 ? (
            <p className="p-8 text-sm text-slate-600 text-center">No ocular visits scheduled.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {appointments.map((a) => (
                <div
                  key={a.id}
                  className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div>
                    <button
                      type="button"
                      onClick={() => onSelectProperty(a.property_id)}
                      className="font-display font-bold text-[#0F294A] hover:text-[#0284C7]"
                    >
                      {a.property_title}
                    </button>
                    <p className="text-xs text-slate-500 mt-0.5">{a.property_address}</p>
                    <p className="text-xs text-slate-700 font-mono tabular-nums mt-1.5">
                      Scheduled: {a.visit_date} at {a.visit_time} · Host: {a.landlord_name}
                    </p>
                    {a.landlord_response && (
                      <p className="mt-2 text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
                        Landlord note: {a.landlord_response}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className={`text-xs capitalize ${statusTextClass(a.status)}`}>
                      {a.status}
                    </span>
                    {a.status === 'pending' && (
                      <button
                        type="button"
                        onClick={() => handleCancelAppointment(a.id)}
                        className="px-3 py-1.5 text-xs font-medium text-rose-700 border border-rose-200 rounded-lg hover:bg-rose-50"
                      >
                        Cancel Request
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'reviews' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-5 border-b border-slate-200">
            <h2 className="font-display text-lg font-bold text-[#0F294A]">My Submitted Reviews</h2>
          </div>
          {reviews.length === 0 ? (
            <p className="p-8 text-sm text-slate-600 text-center">
              You have not posted any property reviews yet.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {reviews.map((r) => (
                <div key={r.id} className="p-5 flex items-start justify-between gap-4">
                  <div>
                    <button
                      type="button"
                      onClick={() => onSelectProperty(r.property_id)}
                      className="font-display font-bold text-[#0F294A] hover:text-[#0284C7]"
                    >
                      {r.property_title}
                    </button>
                    <div className="flex items-center gap-1 text-amber-500 my-1">
                      {Array.from({ length: r.rating }).map((_, idx) => (
                        <Star key={idx} className="w-3.5 h-3.5" fill="currentColor" />
                      ))}
                    </div>
                    <p className="text-sm text-slate-700">{r.comment}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteReview(r.id)}
                    aria-label="Delete review"
                    className="p-2 text-slate-400 hover:text-rose-700"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'profile' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form
            onSubmit={handleProfileSave}
            className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
          >
            <h2 className="font-display text-lg font-bold text-[#0F294A]">Student Profile</h2>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Mobile Number
              </label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+63 917 000 0000"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">University</label>
              <input
                type="text"
                value={university}
                onChange={(e) => setUniversity(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">SR-Code</label>
              <input
                type="text"
                value={studentIdNumber}
                onChange={(e) => setStudentIdNumber(e.target.value)}
                placeholder="23-04821"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <button
              type="submit"
              className="px-5 py-2 text-sm font-semibold text-white bg-[#0F294A] rounded-lg"
            >
              Save Profile
            </button>
          </form>

          <form
            onSubmit={handlePasswordChange}
            className="bg-white border border-slate-200 rounded-xl p-6 space-y-4 h-fit"
          >
            <h2 className="font-display text-lg font-bold text-[#0F294A]">Change Password</h2>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Current Password
              </label>
              <input
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                New Password (min. 8 characters)
              </label>
              <input
                type="password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <button
              type="submit"
              className="px-5 py-2 text-sm font-semibold text-white bg-[#0284C7] rounded-lg"
            >
              Update Password
            </button>
          </form>
        </div>
      )}
    </DashboardShell>
  );
}
