import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Clock,
  LayoutDashboard,
  Search,
  Star,
  Trash2,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { DashboardShell, type DashboardTab } from '../../components/DashboardShell';
import { apiRequest } from '../../lib/api';
import { formatPHP } from '../../lib/format';
import type { Property, Report, Review, User } from '../../types';

interface AdminDashboardProps {
  onNavigate: (path: string) => void;
  onSelectProperty: (id: number) => void;
}

interface AdminStats {
  students: number;
  landlords: number;
  pendingProperties: number;
  approvedProperties: number;
  rejectedProperties: number;
  totalAppointments: number;
  openReports: number;
  totalReviews: number;
}

export function AdminDashboard({ onNavigate, onSelectProperty }: AdminDashboardProps) {
  const [activeTab, setActiveTab] = useState('overview');

  const [stats, setStats] = useState<AdminStats>({
    students: 0,
    landlords: 0,
    pendingProperties: 0,
    approvedProperties: 0,
    rejectedProperties: 0,
    totalAppointments: 0,
    openReports: 0,
    totalReviews: 0,
  });
  const [users, setUsers] = useState<User[]>([]);
  const [properties, setProperties] = useState<Property[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [reports, setReports] = useState<Report[]>([]);
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Reject Modal
  const [rejectTarget, setRejectTarget] = useState<Property | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [userQuery, setUserQuery] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState<'all' | 'student' | 'landlord' | 'admin'>(
    'all'
  );

  const loadAll = useCallback(async () => {
    try {
      const [statsRes, usersRes, propsRes, revRes, repRes] = await Promise.all([
        apiRequest<{ stats: AdminStats }>('/api/admin/stats'),
        apiRequest<{ users: User[] }>('/api/admin/users'),
        apiRequest<{ properties: Property[] }>('/api/admin/properties'),
        apiRequest<{ reviews: Review[] }>('/api/admin/reviews'),
        apiRequest<{ reports: Report[] }>('/api/admin/reports'),
      ]);
      setStats(statsRes.stats);
      setUsers(usersRes.users);
      setProperties(propsRes.properties);
      setReviews(revRes.reviews);
      setReports(repRes.reports);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleToggleUserStatus = async (u: User) => {
    const next = u.status === 'active' ? 'suspended' : 'active';
    try {
      await apiRequest(`/api/admin/users/${u.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: next }),
      });
      setBanner({ type: 'success', text: `${u.full_name} is now ${next}.` });
      await loadAll();
    } catch (err) {
      setBanner({ type: 'error', text: err instanceof Error ? err.message : 'Action failed.' });
    }
  };

  const handleApproveProperty = async (prop: Property) => {
    try {
      await apiRequest(`/api/admin/properties/${prop.id}/review`, {
        method: 'PATCH',
        body: JSON.stringify({ approval_status: 'approved' }),
      });
      setBanner({ type: 'success', text: `"${prop.title}" approved and published publicly.` });
      await loadAll();
    } catch (err) {
      setBanner({ type: 'error', text: err instanceof Error ? err.message : 'Approval failed.' });
    }
  };

  const handleRejectSubmit = async () => {
    if (!rejectTarget) return;
    try {
      await apiRequest(`/api/admin/properties/${rejectTarget.id}/review`, {
        method: 'PATCH',
        body: JSON.stringify({
          approval_status: 'rejected',
          rejection_reason: rejectionReason,
        }),
      });
      setRejectTarget(null);
      setRejectionReason('');
      setBanner({ type: 'success', text: 'Listing rejected with reason sent to landlord.' });
      await loadAll();
    } catch (err) {
      setBanner({ type: 'error', text: err instanceof Error ? err.message : 'Rejection failed.' });
    }
  };

  const handleToggleFeatured = async (prop: Property) => {
    await apiRequest(`/api/admin/properties/${prop.id}/review`, {
      method: 'PATCH',
      body: JSON.stringify({ is_featured: prop.is_featured !== 1 }),
    });
    await loadAll();
  };

  const handleDeleteProperty = async (id: number) => {
    await apiRequest(`/api/properties/${id}`, { method: 'DELETE' });
    setBanner({ type: 'success', text: 'Property permanently removed.' });
    await loadAll();
  };

  const handleToggleReviewVisibility = async (r: Review) => {
    const next = r.moderation_status === 'hidden' ? 'visible' : 'hidden';
    await apiRequest(`/api/admin/reviews/${r.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ moderation_status: next }),
    });
    await loadAll();
  };

  const handleDeleteReview = async (id: number) => {
    await apiRequest(`/api/reviews/${id}`, { method: 'DELETE' });
    await loadAll();
  };

  const handleResolveReport = async (id: number, status: 'resolved' | 'dismissed') => {
    await apiRequest(`/api/admin/reports/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status, admin_notes: `Marked ${status} by admin` }),
    });
    await loadAll();
  };

  const pendingList = properties.filter((p) => p.approval_status === 'pending');
  const approvedList = properties.filter((p) => p.approval_status === 'approved');
  const rejectedList = properties.filter((p) => p.approval_status === 'rejected');

  const tabs: DashboardTab[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'pending', label: 'Pending Listings', icon: Clock, badge: pendingList.length },
    { id: 'approved', label: 'Approved Listings', icon: CheckCircle2, badge: approvedList.length },
    { id: 'rejected', label: 'Rejected Listings', icon: XCircle, badge: rejectedList.length },
    { id: 'users', label: 'Manage Users', icon: Users, badge: users.length },
    {
      id: 'moderation',
      label: 'Reviews & Reports',
      icon: AlertTriangle,
      badge: stats.openReports,
    },
  ];

  return (
    <DashboardShell
      roleLabel="Admin Control Center"
      tabs={tabs}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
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
          <div>
            <h1 className="font-display text-2xl font-bold text-[#0F294A]">
              CampusStay Administration
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Verify submitted listings, oversee student and landlord accounts, and moderate
              reviews.
            </p>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500">Pending Verification</p>
              <p className="mt-2 font-mono text-2xl font-bold text-amber-700 tabular-nums">
                {stats.pendingProperties}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500">Approved Properties</p>
              <p className="mt-2 font-mono text-2xl font-bold text-[#0F294A] tabular-nums">
                {stats.approvedProperties}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500">Students &amp; Landlords</p>
              <p className="mt-2 font-mono text-2xl font-bold text-[#0F294A] tabular-nums">
                {stats.students + stats.landlords}
              </p>
              <p className="text-xs text-slate-500 mt-1 tabular-nums">
                {stats.students} students · {stats.landlords} landlords
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500">Open Listing Reports</p>
              <p className="mt-2 font-mono text-2xl font-bold text-rose-700 tabular-nums">
                {stats.openReports}
              </p>
            </div>
          </div>

          {pendingList.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-xl p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-display text-lg font-bold text-[#0F294A]">
                  Awaiting Administrator Approval
                </h2>
                <button
                  type="button"
                  onClick={() => setActiveTab('pending')}
                  className="text-xs font-semibold text-[#0284C7]"
                >
                  Open queue
                </button>
              </div>
              <div className="divide-y divide-slate-100">
                {pendingList.map((p) => (
                  <div key={p.id} className="py-3 flex items-center justify-between gap-4">
                    <div>
                      <p className="font-semibold text-sm text-[#0F294A]">{p.title}</p>
                      <p className="text-xs text-slate-500">
                        Submitted by {p.landlord_name} ·{' '}
                        <span className="font-mono tabular-nums">
                          {formatPHP(p.monthly_price)}/mo
                        </span>
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleApproveProperty(p)}
                      className="px-3 py-1.5 text-xs font-semibold text-white bg-emerald-700 rounded-lg"
                    >
                      Approve
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {(activeTab === 'pending' || activeTab === 'approved' || activeTab === 'rejected') && (
        <div className="space-y-4">
          <h2 className="font-display text-xl font-bold text-[#0F294A]">
            {activeTab === 'pending'
              ? 'Pending Property Verification Queue'
              : activeTab === 'approved'
              ? 'Approved Public Properties'
              : 'Rejected Property Listings'}
          </h2>

          {(activeTab === 'pending'
            ? pendingList
            : activeTab === 'approved'
            ? approvedList
            : rejectedList
          ).length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-600">
              No properties in this category.
            </div>
          ) : (
            <div className="space-y-4">
              {(activeTab === 'pending'
                ? pendingList
                : activeTab === 'approved'
                ? approvedList
                : rejectedList
              ).map((prop) => (
                <div
                  key={prop.id}
                  className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col md:flex-row gap-5"
                >
                  <div className="w-full md:w-48 aspect-[4/3] rounded-lg overflow-hidden bg-slate-100 shrink-0">
                    {prop.primary_image ? (
                      <img
                        src={prop.primary_image}
                        alt={prop.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <Building2 className="w-8 h-8 text-slate-400" />
                      </div>
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="font-display text-lg font-bold text-[#0F294A]">
                        {prop.title}
                      </h3>
                      <span className="font-mono text-sm font-semibold text-[#0F294A] tabular-nums">
                        {formatPHP(prop.monthly_price)}/mo
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-1">
                      Host: {prop.landlord_name} ({prop.landlord_business || prop.landlord_email}) ·{' '}
                      {prop.address}, {prop.district}
                    </p>
                    <p className="text-sm text-slate-600 mt-2 line-clamp-2">{prop.description}</p>

                    {prop.rejection_reason && (
                      <p className="mt-2 text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
                        Rejection reason: {prop.rejection_reason}
                      </p>
                    )}

                    <div className="mt-4 flex flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => onSelectProperty(prop.id)}
                        className="px-3 py-1.5 text-xs font-semibold text-[#0F294A] border border-slate-300 rounded-lg hover:bg-slate-50"
                      >
                        Inspect Listing
                      </button>

                      {prop.approval_status !== 'approved' && (
                        <button
                          type="button"
                          onClick={() => handleApproveProperty(prop)}
                          className="px-3.5 py-1.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg"
                        >
                          Approve &amp; Publish
                        </button>
                      )}

                      {prop.approval_status !== 'rejected' && (
                        <button
                          type="button"
                          onClick={() => {
                            setRejectTarget(prop);
                            setRejectionReason('');
                          }}
                          className="px-3.5 py-1.5 text-xs font-semibold text-rose-700 border border-rose-200 bg-rose-50 hover:bg-rose-100 rounded-lg"
                        >
                          Reject with Reason
                        </button>
                      )}

                      {prop.approval_status === 'approved' && (
                        <button
                          type="button"
                          onClick={() => handleToggleFeatured(prop)}
                          className={`px-3 py-1.5 text-xs font-semibold rounded-lg border ${
                            prop.is_featured === 1
                              ? 'bg-[#0F294A] text-white border-[#0F294A]'
                              : 'bg-white text-slate-700 border-slate-300'
                          }`}
                        >
                          {prop.is_featured === 1 ? 'Featured on Home' : 'Feature on Home'}
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => handleDeleteProperty(prop.id)}
                        className="px-3 py-1.5 text-xs font-semibold text-slate-600 hover:text-rose-700 inline-flex items-center gap-1"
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

      {activeTab === 'users' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="font-display text-lg font-bold text-[#0F294A]">
              Registered User Accounts
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={userQuery}
                  onChange={(e) => setUserQuery(e.target.value)}
                  placeholder="Filter name or email..."
                  className="pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                />
              </div>
              <select
                value={userRoleFilter}
                onChange={(e) =>
                  setUserRoleFilter(e.target.value as 'all' | 'student' | 'landlord' | 'admin')
                }
                className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
              >
                <option value="all">All Roles</option>
                <option value="student">Students</option>
                <option value="landlord">Landlords</option>
                <option value="admin">Admins</option>
              </select>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                <tr>
                  <th className="py-3 px-4 font-semibold">Name</th>
                  <th className="py-3 px-4 font-semibold">Email</th>
                  <th className="py-3 px-4 font-semibold">Role</th>
                  <th className="py-3 px-4 font-semibold">Affiliation</th>
                  <th className="py-3 px-4 font-semibold">Status</th>
                  <th className="py-3 px-4 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users
                  .filter((u) => {
                    if (userRoleFilter !== 'all' && u.role !== userRoleFilter) return false;
                    if (userQuery.trim()) {
                      const needle = userQuery.toLowerCase();
                      return (
                        u.full_name.toLowerCase().includes(needle) ||
                        u.email.toLowerCase().includes(needle)
                      );
                    }
                    return true;
                  })
                  .map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50/60">
                    <td className="py-3 px-4 font-semibold text-[#0F294A]">{u.full_name}</td>
                    <td className="py-3 px-4 text-slate-600">{u.email}</td>
                    <td className="py-3 px-4 capitalize text-slate-700">{u.role}</td>
                    <td className="py-3 px-4 text-slate-600">
                      {u.role === 'landlord'
                        ? u.business_name || 'Independent Host'
                        : u.university || '—'}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`text-xs font-semibold capitalize ${
                          u.status === 'active' ? 'text-emerald-700' : 'text-rose-700'
                        }`}
                      >
                        {u.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      {u.role !== 'admin' && (
                        <button
                          type="button"
                          onClick={() => handleToggleUserStatus(u)}
                          className={`px-3 py-1 text-xs font-semibold rounded-lg border ${
                            u.status === 'active'
                              ? 'text-rose-700 border-rose-200 hover:bg-rose-50'
                              : 'text-emerald-700 border-emerald-200 hover:bg-emerald-50'
                          }`}
                        >
                          {u.status === 'active' ? 'Suspend' : 'Activate'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'moderation' && (
        <div className="space-y-8">
          {/* Reported Listings */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="p-5 border-b border-slate-200">
              <h2 className="font-display text-lg font-bold text-[#0F294A]">Reported Listings</h2>
            </div>
            {reports.length === 0 ? (
              <p className="p-6 text-sm text-slate-500">No listing reports submitted.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {reports.map((rep) => (
                  <div
                    key={rep.id}
                    className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
                  >
                    <div>
                      <p className="font-display font-bold text-[#0F294A]">
                        {rep.property_title} — <span className="text-rose-700">{rep.reason}</span>
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Reported by {rep.reporter_name} ({rep.reporter_email}) · Status:{' '}
                        <span className="font-semibold uppercase">{rep.status}</span>
                      </p>
                      {rep.details && <p className="text-sm text-slate-700 mt-1.5">{rep.details}</p>}
                    </div>
                    {rep.status === 'open' && (
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleResolveReport(rep.id, 'resolved')}
                          className="px-3 py-1.5 text-xs font-semibold text-white bg-emerald-700 rounded-lg"
                        >
                          Mark Resolved
                        </button>
                        <button
                          type="button"
                          onClick={() => handleResolveReport(rep.id, 'dismissed')}
                          className="px-3 py-1.5 text-xs font-semibold text-slate-700 border border-slate-300 rounded-lg"
                        >
                          Dismiss
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Reviews Moderation */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="p-5 border-b border-slate-200">
              <h2 className="font-display text-lg font-bold text-[#0F294A]">
                Student Review Moderation
              </h2>
            </div>
            <div className="divide-y divide-slate-100">
              {reviews.map((rev) => (
                <div
                  key={rev.id}
                  className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm text-[#0F294A]">
                        {rev.student_name}
                      </span>
                      <span className="text-xs text-slate-500">on {rev.property_title}</span>
                      <span className="inline-flex items-center gap-0.5 text-amber-500 text-xs font-mono">
                        <Star className="w-3.5 h-3.5" fill="currentColor" />
                        {rev.rating}
                      </span>
                    </div>
                    <p className="text-sm text-slate-700 mt-1">{rev.comment}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleToggleReviewVisibility(rev)}
                      className="px-3 py-1.5 text-xs font-semibold border border-slate-300 rounded-lg text-slate-700"
                    >
                      {rev.moderation_status === 'hidden' ? 'Restore Review' : 'Hide Review'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteReview(rev.id)}
                      className="p-1.5 text-rose-700 hover:bg-rose-50 rounded-lg"
                      aria-label="Delete review"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Reject Reason Modal */}
      {rejectTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 max-w-md w-full p-6 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-display text-lg font-bold text-[#0F294A]">
                Reject Listing: {rejectTarget.title}
              </h3>
              <button type="button" onClick={() => setRejectTarget(null)}>
                <X className="w-5 h-5 text-slate-500" />
              </button>
            </div>
            <div className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Reason for Rejection (Required)
                </label>
                <textarea
                  rows={3}
                  required
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                  placeholder="Explain what the landlord must fix before resubmitting..."
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setRejectTarget(null)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-300 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleRejectSubmit}
                  disabled={rejectionReason.trim().length < 5}
                  className="px-4 py-2 text-sm font-semibold text-white bg-rose-700 hover:bg-rose-800 rounded-lg disabled:opacity-50"
                >
                  Confirm Rejection
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </DashboardShell>
  );
}
