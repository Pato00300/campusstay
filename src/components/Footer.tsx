interface FooterProps {
  onNavigate: (path: string) => void;
}

export function Footer({ onNavigate }: FooterProps) {
  return (
    <footer className="bg-[#091930] text-slate-300 border-t border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-10 border-b border-slate-800">
          <div className="md:col-span-5">
            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="font-display text-xl font-bold text-white tracking-tight"
            >
              CampusStay
            </button>
            <p className="mt-3 text-sm text-slate-400 leading-relaxed max-w-sm">
              Connecting Batangas State University – Alangilan students with verified boarding
              houses, dormitories, bedspaces, and student pads around Brgy. Alangilan and nearby
              barangays.
            </p>
          </div>

          <div className="md:col-span-3">
            <h3 className="text-sm font-semibold text-white mb-3">Explore</h3>
            <ul className="space-y-2.5 text-sm">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('/browse')}
                  className="hover:text-sky-400 transition-colors"
                >
                  Browse Properties
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('/about')}
                  className="hover:text-sky-400 transition-colors"
                >
                  About CampusStay
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('/contact')}
                  className="hover:text-sky-400 transition-colors"
                >
                  Contact Support
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('/auth')}
                  className="hover:text-sky-400 transition-colors"
                >
                  Landlord Portal
                </button>
              </li>
            </ul>
          </div>

          <div className="md:col-span-4">
            <h3 className="text-sm font-semibold text-white mb-3">Batangas Housing Desk</h3>
            <p className="text-sm text-slate-400 leading-relaxed">
              Golden Country Homes, Brgy. Alangilan
              <br />
              Batangas City, 4200 Batangas, Philippines
              <br />
              Monday – Saturday, 8:00 AM – 6:00 PM PHT
              <br />
              support@campusstay.ph · (043) 980-0385
            </p>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400">
          <p>© {new Date().getFullYear()} CampusStay Philippines · BatSU Alangilan Housing Locator.</p>
          <p>Every public listing is reviewed prior to publication.</p>
        </div>
      </div>
    </footer>
  );
}
