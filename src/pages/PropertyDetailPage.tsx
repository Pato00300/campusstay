import {
  ArrowLeft,
  Bookmark,
  Building2,
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Flag,
  Images,
  MapPin,
  MessageSquare,
  Phone,
  ShieldCheck,
  Star,
  Users,
  X,
} from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { PropertyMap } from '../components/PropertyMap';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../lib/api';
import { formatPHP } from '../lib/format';
import type { Property, Review } from '../types';

interface PropertyDetailPageProps {
  propertyId: number;
  onNavigate: (path: string) => void;
}

export function PropertyDetailPage({ propertyId, onNavigate }: PropertyDetailPageProps) {
  const { user } = useAuth();
  const [property, setProperty] = useState<Property | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [activeImgIdx, setActiveImgIdx] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Action Modals
  const [showInquiryModal, setShowInquiryModal] = useState(false);
  const [showVisitModal, setShowVisitModal] = useState(false);
  const [showReportModal, setShowReportModal] = useState(false);

  // Forms
  const [inquirySubject, setInquirySubject] = useState('');
  const [inquiryBody, setInquiryBody] = useState('');
  const [visitDate, setVisitDate] = useState('');
  const [visitTime, setVisitTime] = useState('10:00 AM');
  const [visitNotes, setVisitNotes] = useState('');
  const [reportReason, setReportReason] = useState('Inaccurate pricing or room count');
  const [reportDetails, setReportDetails] = useState('');

  // Review Form
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [feedbackBanner, setFeedbackBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );
  const [submitting, setSubmitting] = useState(false);

  const loadProperty = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await apiRequest<{ property: Property; reviews: Review[] }>(
        `/api/properties/${propertyId}`
      );
      setProperty(data.property);
      setReviews(data.reviews);
      setActiveImgIdx(0);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load property.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProperty();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [propertyId, user?.id]);

  useEffect(() => {
    if (!lightboxOpen || !property) return;
    const totalImgs = property.images?.length || 0;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxOpen(false);
      else if (e.key === 'ArrowRight' && totalImgs > 1) {
        setActiveImgIdx((i) => (i + 1) % totalImgs);
      } else if (e.key === 'ArrowLeft' && totalImgs > 1) {
        setActiveImgIdx((i) => (i - 1 + totalImgs) % totalImgs);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [lightboxOpen, property]);

  const handleToggleSave = async () => {
    if (!user || user.role !== 'student') {
      onNavigate('/auth');
      return;
    }
    if (!property) return;
    const next = !property.is_saved;
    try {
      await apiRequest(`/api/student/saved/${property.id}`, {
        method: next ? 'POST' : 'DELETE',
      });
      setProperty({ ...property, is_saved: next });
    } catch {
      // ignore
    }
  };

  const handleInquirySubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!property) return;
    setSubmitting(true);
    setFeedbackBanner(null);
    try {
      await apiRequest('/api/messages', {
        method: 'POST',
        body: JSON.stringify({
          property_id: property.id,
          subject: inquirySubject || `Inquiry regarding ${property.title}`,
          body: inquiryBody,
        }),
      });
      setShowInquiryModal(false);
      setInquirySubject('');
      setInquiryBody('');
      setFeedbackBanner({
        type: 'success',
        text: 'Your inquiry has been sent to the landlord. Track replies in your Student Dashboard.',
      });
    } catch (err) {
      setFeedbackBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to send inquiry.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleVisitSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!property) return;
    setSubmitting(true);
    setFeedbackBanner(null);
    try {
      await apiRequest('/api/appointments', {
        method: 'POST',
        body: JSON.stringify({
          property_id: property.id,
          visit_date: visitDate,
          visit_time: visitTime,
          notes: visitNotes,
        }),
      });
      setShowVisitModal(false);
      setVisitDate('');
      setVisitNotes('');
      setFeedbackBanner({
        type: 'success',
        text: 'Ocular visit request submitted. You will see confirmation updates in My Appointments.',
      });
    } catch (err) {
      setFeedbackBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to request ocular visit.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleReportSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!property) return;
    setSubmitting(true);
    try {
      await apiRequest(`/api/properties/${property.id}/report`, {
        method: 'POST',
        body: JSON.stringify({ reason: reportReason, details: reportDetails }),
      });
      setShowReportModal(false);
      setReportDetails('');
      setFeedbackBanner({
        type: 'success',
        text: 'Thank you. Your report has been routed to CampusStay moderators.',
      });
    } catch (err) {
      setFeedbackBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to submit report.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleReviewSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!property) return;
    setSubmitting(true);
    setFeedbackBanner(null);
    try {
      await apiRequest(`/api/properties/${property.id}/reviews`, {
        method: 'POST',
        body: JSON.stringify({ rating: reviewRating, comment: reviewComment }),
      });
      setReviewComment('');
      setReviewRating(5);
      await loadProperty();
      setFeedbackBanner({
        type: 'success',
        text: 'Your review has been published.',
      });
    } catch (err) {
      setFeedbackBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not publish review.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="h-96 bg-slate-100 rounded-xl animate-pulse" />
      </div>
    );
  }

  if (error || !property) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center">
        <h1 className="font-display text-2xl font-bold text-[#0F294A]">Listing Unavailable</h1>
        <p className="mt-2 text-slate-600">{error || 'This property could not be found.'}</p>
        <button
          type="button"
          onClick={() => onNavigate('/browse')}
          className="mt-6 px-5 py-2.5 text-sm font-semibold text-white bg-[#0F294A] rounded-lg"
        >
          Back to Browse
        </button>
      </div>
    );
  }

  const images = property.images || [];
  const activeImage = images[activeImgIdx]?.image_url || property.primary_image;

  const requireStudentAction = (openFn: () => void) => {
    if (!user) {
      onNavigate('/auth');
      return;
    }
    if (user.role !== 'student') {
      setFeedbackBanner({
        type: 'error',
        text: 'Please sign in with a Student account to send inquiries or book ocular visits.',
      });
      return;
    }
    openFn();
  };

  return (
    <div className="bg-white min-h-screen pb-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6">
        <button
          type="button"
          onClick={() => onNavigate('/browse')}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-[#0F294A]"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to all accommodations</span>
        </button>

        {feedbackBanner && (
          <div
            className={`mt-4 p-4 rounded-xl border text-sm flex items-center justify-between gap-4 ${
              feedbackBanner.type === 'success'
                ? 'bg-sky-50 border-sky-200 text-[#0F294A]'
                : 'bg-rose-50 border-rose-200 text-rose-800'
            }`}
          >
            <span>{feedbackBanner.text}</span>
            <button type="button" onClick={() => setFeedbackBanner(null)}>
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Header Info */}
        <div className="mt-5 flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-6 border-b border-slate-200">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mb-2">
              <span className="font-semibold text-[#0284C7]">{property.property_type}</span>
              <span aria-hidden="true">·</span>
              <span>{property.gender_preference}</span>
              <span aria-hidden="true">·</span>
              <span>{property.university_nearby}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{property.distance_meters}m away</span>
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#0F294A]">
              {property.title}
            </h1>
            <p className="mt-1.5 text-sm text-slate-600 flex items-center gap-1.5">
              <MapPin className="w-4 h-4 text-slate-400" />
              <span>
                {property.address}, {property.district}
              </span>
            </p>
          </div>

          <div className="flex items-center gap-3">
            {user?.role === 'student' && (
              <button
                type="button"
                onClick={handleToggleSave}
                className={`px-4 py-2 text-sm font-semibold rounded-lg border inline-flex items-center gap-2 transition-colors ${
                  property.is_saved
                    ? 'bg-[#0F294A] text-white border-[#0F294A]'
                    : 'bg-white text-slate-700 border-slate-300 hover:border-[#0F294A]'
                }`}
              >
                <Bookmark className="w-4 h-4" fill={property.is_saved ? 'currentColor' : 'none'} />
                <span>{property.is_saved ? 'Saved' : 'Save'}</span>
              </button>
            )}
            {user && (
              <button
                type="button"
                onClick={() => setShowReportModal(true)}
                className="px-3.5 py-2 text-sm font-medium text-slate-600 hover:text-rose-700 border border-slate-200 rounded-lg inline-flex items-center gap-1.5"
              >
                <Flag className="w-4 h-4" />
                <span>Report</span>
              </button>
            )}
          </div>
        </div>

        {/* Main 2-Column Content */}
        <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-10">
          {/* Left Column: Gallery, Details, Amenities, Map, Reviews */}
          <div className="lg:col-span-8 space-y-10">
            {/* Real-Estate Bento Photo Gallery */}
            <div>
              {images.length >= 3 ? (
                <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveImgIdx(0);
                      setLightboxOpen(true);
                    }}
                    className="md:col-span-8 aspect-[16/10] md:h-[390px] md:aspect-auto rounded-xl overflow-hidden border border-slate-200 bg-slate-100 group relative"
                  >
                    <img
                      src={images[0].image_url}
                      alt={`${property.title} main view`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                    />
                  </button>
                  <div className="md:col-span-4 grid grid-cols-2 md:grid-cols-1 gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveImgIdx(1);
                        setLightboxOpen(true);
                      }}
                      className="h-36 md:h-[189px] rounded-xl overflow-hidden border border-slate-200 bg-slate-100 group"
                    >
                      <img
                        src={images[1].image_url}
                        alt={`${property.title} interior`}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveImgIdx(2);
                        setLightboxOpen(true);
                      }}
                      className="relative h-36 md:h-[189px] rounded-xl overflow-hidden border border-slate-200 bg-slate-100 group"
                    >
                      <img
                        src={images[2].image_url}
                        alt={`${property.title} common area`}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                      <span className="absolute bottom-3 right-3 px-3 py-1.5 rounded-lg bg-[#091930]/85 text-white text-xs font-semibold inline-flex items-center gap-1.5">
                        <Images className="w-3.5 h-3.5" />
                        <span>View all {images.length} photos</span>
                      </span>
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => activeImage && setLightboxOpen(true)}
                  className="w-full aspect-[16/10] rounded-xl overflow-hidden border border-slate-200 bg-slate-100 block"
                >
                  {activeImage ? (
                    <img
                      src={activeImage}
                      alt={`${property.title} photo ${activeImgIdx + 1}`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-slate-400">
                      <Building2 className="w-12 h-12" />
                    </div>
                  )}
                </button>
              )}

              {images.length > 1 && (
                <div className="mt-3 grid grid-cols-4 sm:grid-cols-6 gap-2.5">
                  {images.map((img, idx) => (
                    <button
                      key={img.id}
                      type="button"
                      onClick={() => {
                        setActiveImgIdx(idx);
                        setLightboxOpen(true);
                      }}
                      className={`aspect-[4/3] rounded-lg overflow-hidden border-2 transition-all ${
                        idx === activeImgIdx
                          ? 'border-[#0284C7] ring-2 ring-sky-100'
                          : 'border-slate-200 opacity-80 hover:opacity-100'
                      }`}
                    >
                      <img
                        src={img.image_url}
                        alt={`Thumbnail ${idx + 1}`}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Key Specs Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-5 border-y border-slate-200">
              <div>
                <p className="text-xs text-slate-500">Room Capacity</p>
                <p className="mt-1 font-mono text-base font-semibold text-[#0F294A] tabular-nums">
                  {property.room_capacity} {property.room_capacity === 1 ? 'Student' : 'Students'}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Available Rooms</p>
                <p className="mt-1 font-mono text-base font-semibold text-[#0F294A] tabular-nums">
                  {property.available_rooms} / {property.total_rooms} open
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Security Deposit</p>
                <p className="mt-1 font-mono text-base font-semibold text-[#0F294A] tabular-nums">
                  {formatPHP(property.security_deposit)}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Curfew Policy</p>
                <p className="mt-1 text-sm font-semibold text-[#0F294A]">{property.curfew_policy}</p>
              </div>
            </div>

            {/* Description */}
            <div>
              <h2 className="font-display text-xl font-bold text-[#0F294A] mb-3">
                About this residence
              </h2>
              <p className="text-slate-700 leading-relaxed whitespace-pre-line">
                {property.description}
              </p>
            </div>

            {/* Amenities */}
            <div>
              <h2 className="font-display text-xl font-bold text-[#0F294A] mb-4">
                Included Amenities &amp; Facilities
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {property.amenities.map((a) => (
                  <div
                    key={a.id}
                    className="flex items-center gap-2.5 py-2.5 px-3.5 rounded-lg border border-slate-200 bg-slate-50/50 text-sm text-slate-800"
                  >
                    <Check className="w-4 h-4 text-[#0284C7] shrink-0" />
                    <span>{a.name}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Interactive Leaflet + OpenStreetMap */}
            <div>
              <div className="flex items-center justify-between mb-3">
                <h2 className="font-display text-xl font-bold text-[#0F294A]">
                  Campus Location Map
                </h2>
                <span className="text-xs text-slate-500 font-mono tabular-nums">
                  {property.distance_meters}m from {property.university_nearby}
                </span>
              </div>
              <PropertyMap
                latitude={property.latitude}
                longitude={property.longitude}
                title={property.title}
                address={`${property.address}, ${property.district}`}
                heightClass="h-80"
              />
            </div>

            {/* Reviews Section */}
            <div className="pt-4 border-t border-slate-200">
              <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
                <div>
                  <h2 className="font-display text-xl font-bold text-[#0F294A]">
                    Student Reviews &amp; Ratings
                  </h2>
                  <p className="text-sm text-slate-600 mt-0.5 tabular-nums">
                    {property.review_count > 0
                      ? `${property.avg_rating.toFixed(1)} average across ${property.review_count} ${
                          property.review_count === 1 ? 'review' : 'reviews'
                        }`
                      : 'No student reviews yet. Be the first to review after visiting.'}
                  </p>
                </div>
              </div>

              {user?.role === 'student' && (
                <form
                  onSubmit={handleReviewSubmit}
                  className="mb-8 p-5 rounded-xl border border-slate-200 bg-slate-50 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h3 className="font-display text-base font-bold text-[#0F294A]">
                      Share your experience
                    </h3>
                    <div className="flex items-center gap-1">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          onClick={() => setReviewRating(star)}
                          className={`p-1 ${
                            star <= reviewRating ? 'text-amber-500' : 'text-slate-300'
                          }`}
                          aria-label={`Rate ${star} stars`}
                        >
                          <Star className="w-5 h-5" fill="currentColor" />
                        </button>
                      ))}
                    </div>
                  </div>
                  <textarea
                    rows={3}
                    required
                    minLength={10}
                    value={reviewComment}
                    onChange={(e) => setReviewComment(e.target.value)}
                    placeholder="Comment on room cleanliness, Wi-Fi reliability, safety, and landlord responsiveness..."
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-[#0284C7]"
                  />
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={submitting}
                      className="px-4 py-2 text-sm font-semibold text-white bg-[#0F294A] hover:bg-[#163A66] rounded-lg disabled:opacity-50"
                    >
                      Submit Review
                    </button>
                  </div>
                </form>
              )}

              <div className="space-y-4">
                {reviews.map((rev) => (
                  <div key={rev.id} className="p-5 rounded-xl border border-slate-200 bg-white">
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                      <div>
                        <p className="font-semibold text-sm text-[#0F294A]">{rev.student_name}</p>
                        <p className="text-xs text-slate-500">
                          {rev.student_university || 'University Student'}
                          {rev.verified_tenant === 1 && (
                            <>
                              <span className="mx-1.5" aria-hidden="true">·</span>
                              <span className="text-[#0284C7] font-medium inline-flex items-center gap-1">
                                <ShieldCheck className="w-3.5 h-3.5" />
                                Verified Visitor / Tenant
                              </span>
                            </>
                          )}
                        </p>
                      </div>
                      <div className="flex items-center gap-1 text-amber-500">
                        {Array.from({ length: rev.rating }).map((_, idx) => (
                          <Star key={idx} className="w-4 h-4" fill="currentColor" />
                        ))}
                      </div>
                    </div>
                    <p className="text-sm text-slate-700 leading-relaxed">{rev.comment}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right Column: Pricing & Action Card + Landlord Card */}
          <aside className="lg:col-span-4 space-y-6">
            <div className="sticky top-24 space-y-6">
              <div className="p-6 rounded-xl border border-slate-200 bg-white shadow-sm">
                <div className="flex items-baseline justify-between pb-4 border-b border-slate-100">
                  <div>
                    <span className="font-mono text-3xl font-bold text-[#0F294A] tabular-nums">
                      {formatPHP(property.monthly_price)}
                    </span>
                    <span className="text-sm text-slate-500"> / month</span>
                  </div>
                  <span className="text-xs font-semibold text-[#0284C7] tabular-nums">
                    {property.available_rooms} rooms open
                  </span>
                </div>

                <div className="mt-4 space-y-2.5 text-sm text-slate-600">
                  <div className="flex justify-between">
                    <span>Room Capacity</span>
                    <span className="font-medium text-slate-900 tabular-nums">
                      {property.room_capacity} person(s)
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Gender Policy</span>
                    <span className="font-medium text-slate-900">{property.gender_preference}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Security Deposit</span>
                    <span className="font-medium text-slate-900 tabular-nums">
                      {formatPHP(property.security_deposit)}
                    </span>
                  </div>
                  <div className="pt-2 border-t border-slate-100">
                    <span className="block text-xs text-slate-500">Payment &amp; Lease Terms</span>
                    <span className="mt-0.5 block text-xs font-semibold text-[#0F294A]">
                      {property.lease_terms || '1 month advance, 1 month deposit'}
                    </span>
                  </div>
                </div>

                <div className="mt-6 space-y-3">
                  <button
                    type="button"
                    onClick={() => requireStudentAction(() => setShowVisitModal(true))}
                    className="w-full py-3 px-4 text-sm font-semibold text-white bg-[#0F294A] hover:bg-[#163A66] rounded-lg transition-colors inline-flex items-center justify-center gap-2"
                  >
                    <Calendar className="w-4 h-4" />
                    <span>Request Ocular Visit</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => requireStudentAction(() => setShowInquiryModal(true))}
                    className="w-full py-3 px-4 text-sm font-semibold text-[#0F294A] bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-lg transition-colors inline-flex items-center justify-center gap-2"
                  >
                    <MessageSquare className="w-4 h-4" />
                    <span>Send Inquiry to Landlord</span>
                  </button>
                </div>
              </div>

              <div className="p-5 rounded-xl border border-slate-200 bg-slate-50">
                <p className="text-xs font-semibold text-slate-500 mb-2">Verified Property Host</p>
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-lg bg-[#0F294A] text-white flex items-center justify-center font-display font-bold shrink-0">
                    {(property.landlord_name || 'L').charAt(0)}
                  </div>
                  <div className="min-w-0">
                    <p className="font-display font-bold text-[#0F294A] truncate">
                      {property.landlord_name}
                    </p>
                    {property.landlord_business && (
                      <p className="text-xs text-slate-600 truncate">{property.landlord_business}</p>
                    )}
                    {property.landlord_phone && (
                      <p className="mt-1.5 text-xs text-slate-600 flex items-center gap-1.5 font-mono tabular-nums">
                        <Phone className="w-3.5 h-3.5 text-slate-400" />
                        <span>{property.landlord_phone}</span>
                      </p>
                    )}
                    <p className="mt-1 text-xs text-slate-500 flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5 text-slate-400" />
                      <span>Direct landlord messaging enabled</span>
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </aside>
        </div>
      </div>

      {/* Inquiry Modal */}
      {showInquiryModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 max-w-lg w-full p-6 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-display text-lg font-bold text-[#0F294A]">
                Send Inquiry to {property.landlord_name}
              </h3>
              <button type="button" onClick={() => setShowInquiryModal(false)}>
                <X className="w-5 h-5 text-slate-500" />
              </button>
            </div>
            <form onSubmit={handleInquirySubmit} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Subject</label>
                <input
                  type="text"
                  value={inquirySubject}
                  onChange={(e) => setInquirySubject(e.target.value)}
                  placeholder={`Question about ${property.title}`}
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Message</label>
                <textarea
                  rows={4}
                  required
                  value={inquiryBody}
                  onChange={(e) => setInquiryBody(e.target.value)}
                  placeholder="Ask about move-in dates, utility rates, contract length, or room availability..."
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowInquiryModal(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-300 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 text-sm font-semibold text-white bg-[#0F294A] rounded-lg"
                >
                  {submitting ? 'Sending...' : 'Send Inquiry'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Ocular Visit Modal */}
      {showVisitModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 max-w-lg w-full p-6 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-display text-lg font-bold text-[#0F294A]">
                Request Ocular Visit
              </h3>
              <button type="button" onClick={() => setShowVisitModal(false)}>
                <X className="w-5 h-5 text-slate-500" />
              </button>
            </div>
            <form onSubmit={handleVisitSubmit} className="mt-4 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Preferred Date
                  </label>
                  <input
                    type="date"
                    required
                    min={new Date().toISOString().split('T')[0]}
                    value={visitDate}
                    onChange={(e) => setVisitDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Time Slot
                  </label>
                  <select
                    value={visitTime}
                    onChange={(e) => setVisitTime(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="09:00 AM">09:00 AM</option>
                    <option value="10:00 AM">10:00 AM</option>
                    <option value="11:30 AM">11:30 AM</option>
                    <option value="01:30 PM">01:30 PM</option>
                    <option value="03:00 PM">03:00 PM</option>
                    <option value="04:30 PM">04:30 PM</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Visit Notes (Optional)
                </label>
                <textarea
                  rows={3}
                  value={visitNotes}
                  onChange={(e) => setVisitNotes(e.target.value)}
                  placeholder="Let the landlord know which room type you plan to inspect or if a parent is joining."
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowVisitModal(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-300 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 text-sm font-semibold text-white bg-[#0F294A] rounded-lg"
                >
                  {submitting ? 'Submitting...' : 'Confirm Request'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Report Modal */}
      {showReportModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 max-w-md w-full p-6 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-display text-lg font-bold text-[#0F294A]">Report Listing</h3>
              <button type="button" onClick={() => setShowReportModal(false)}>
                <X className="w-5 h-5 text-slate-500" />
              </button>
            </div>
            <form onSubmit={handleReportSubmit} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Reason</label>
                <select
                  value={reportReason}
                  onChange={(e) => setReportReason(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  <option value="Inaccurate pricing or room count">
                    Inaccurate pricing or room count
                  </option>
                  <option value="Misleading photos or location">
                    Misleading photos or location
                  </option>
                  <option value="Safety or compliance concern">Safety or compliance concern</option>
                  <option value="Suspicious or duplicate listing">
                    Suspicious or duplicate listing
                  </option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Details</label>
                <textarea
                  rows={3}
                  required
                  value={reportDetails}
                  onChange={(e) => setReportDetails(e.target.value)}
                  placeholder="Provide specific details so administrators can review this listing..."
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowReportModal(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-300 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 text-sm font-semibold text-white bg-rose-700 hover:bg-rose-800 rounded-lg"
                >
                  Submit Report
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Lightbox Photo Viewer */}
      {lightboxOpen && images.length > 0 && (
        <div className="fixed inset-0 z-50 bg-[#091930]/95 flex flex-col items-center justify-center p-4">
          <div className="w-full max-w-5xl flex items-center justify-between text-white mb-4">
            <div>
              <p className="font-display font-bold text-base">{property.title}</p>
              <p className="text-xs text-slate-300 font-mono tabular-nums">
                Photo {activeImgIdx + 1} of {images.length}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setLightboxOpen(false)}
              aria-label="Close photo viewer"
              className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="relative w-full max-w-5xl flex items-center justify-center">
            {images.length > 1 && (
              <button
                type="button"
                onClick={() =>
                  setActiveImgIdx((idx) => (idx - 1 + images.length) % images.length)
                }
                aria-label="Previous photo"
                className="absolute left-2 sm:left-4 z-10 p-2.5 rounded-full bg-white/90 text-[#0F294A] hover:bg-white shadow-lg"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
            )}

            <img
              src={images[activeImgIdx]?.image_url}
              alt={`${property.title} enlarged view ${activeImgIdx + 1}`}
              referrerPolicy="no-referrer"
              className="max-h-[75vh] w-auto max-w-full rounded-xl object-contain"
            />

            {images.length > 1 && (
              <button
                type="button"
                onClick={() => setActiveImgIdx((idx) => (idx + 1) % images.length)}
                aria-label="Next photo"
                className="absolute right-2 sm:right-4 z-10 p-2.5 rounded-full bg-white/90 text-[#0F294A] hover:bg-white shadow-lg"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
