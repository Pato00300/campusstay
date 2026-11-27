import { CheckCircle2, Mail, MapPin, Phone } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { apiRequest } from '../lib/api';

export function ContactPage() {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    setSuccess(false);
    try {
      await apiRequest('/api/contact', {
        method: 'POST',
        body: JSON.stringify({ fullName, email, subject, message }),
      });
      setSuccess(true);
      setFullName('');
      setEmail('');
      setSubject('');
      setMessage('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send message.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-slate-50 min-h-screen py-14">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl mb-10">
          <p className="text-sm font-semibold text-[#0284C7] mb-2">Contact Us</p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#0F294A]">
            Student Housing Support &amp; Landlord Inquiries
          </h1>
          <p className="mt-2 text-slate-600">
            Have a question about property verification, listing guidelines, or student account
            support? Send a message directly to our administrative desk.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-5 space-y-6">
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
              <div className="flex items-start gap-3">
                <MapPin className="w-5 h-5 text-[#0284C7] mt-0.5 shrink-0" />
                <div>
                  <h2 className="font-display font-bold text-[#0F294A]">Batangas Housing Desk</h2>
                  <p className="text-sm text-slate-600 mt-1">
                    Golden Country Homes, Brgy. Alangilan, Batangas City, 4200 Batangas, Philippines
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Phone className="w-5 h-5 text-[#0284C7] mt-0.5 shrink-0" />
                <div>
                  <h2 className="font-display font-bold text-[#0F294A]">Telephone &amp; Mobile</h2>
                  <p className="text-sm text-slate-600 mt-1 font-mono tabular-nums">
                    (043) 980-0385 · +63 917 512 4400
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Mail className="w-5 h-5 text-[#0284C7] mt-0.5 shrink-0" />
                <div>
                  <h2 className="font-display font-bold text-[#0F294A]">Email Support</h2>
                  <p className="text-sm text-slate-600 mt-1">support@campusstay.ph</p>
                </div>
              </div>
              <div className="pt-4 border-t border-slate-100 text-xs text-slate-500">
                Office Hours: Monday – Saturday, 8:00 AM – 6:00 PM PHT
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
            <h2 className="font-display text-xl font-bold text-[#0F294A] mb-5">
              Send a Message
            </h2>

            {success && (
              <div className="mb-5 p-4 rounded-lg bg-sky-50 border border-sky-200 text-[#0F294A] text-sm flex items-center gap-2.5">
                <CheckCircle2 className="w-5 h-5 text-[#0284C7] shrink-0" />
                <span>
                  Your message has been received. Our support team will reply to your email shortly.
                </span>
              </div>
            )}

            {error && (
              <div className="mb-5 p-4 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-sm">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Your full name"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#0284C7]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Email Address
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@g.batstate-u.edu.ph"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#0284C7]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Subject</label>
                <input
                  type="text"
                  required
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="How can we help?"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#0284C7]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Message</label>
                <textarea
                  rows={5}
                  required
                  minLength={10}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Write your inquiry in detail..."
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#0284C7]"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="px-6 py-2.5 text-sm font-semibold text-white bg-[#0F294A] hover:bg-[#163A66] rounded-lg transition-colors disabled:opacity-50"
              >
                {submitting ? 'Sending...' : 'Send Message'}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
