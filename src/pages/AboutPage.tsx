interface AboutPageProps {
  onNavigate: (path: string) => void;
}

export function AboutPage({ onNavigate }: AboutPageProps) {
  const objectives = [
    {
      num: '01.',
      title: 'Verify Before Publishing',
      text: 'Every property submitted by a landlord enters a pending verification queue. Administrators inspect location details, room capacities, and photo authenticity before any listing goes live.',
    },
    {
      num: '02.',
      title: 'Standardize Rental Transparency',
      text: 'Monthly rental rates, security deposits, gender preferences, curfew rules, and real-time room openings are presented consistently so students can compare residences fairly.',
    },
    {
      num: '03.',
      title: 'Streamline Student-Landlord Communication',
      text: 'Structured ocular visit scheduling and direct inquiry threads eliminate missed phone calls and keep inspection schedules documented for both students and landlords.',
    },
    {
      num: '04.',
      title: 'Protect Student Safety',
      text: 'Verified visitor and tenant reviews alongside community listing reports enable rapid moderation whenever property conditions or room availability change.',
    },
  ];

  return (
    <div className="bg-white min-h-screen">
      <section className="border-b border-slate-200 bg-slate-50/70">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
          <p className="text-sm font-semibold text-[#0284C7] mb-2">About CampusStay Philippines</p>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#0F294A] leading-tight">
            Helping BatSU Alangilan students locate safe, verified off-campus housing.
          </h1>
          <p className="mt-4 text-base sm:text-lg text-slate-600 leading-relaxed max-w-3xl">
            Relocating to Batangas City for engineering and college studies often forces students
            and parents to search scattered Facebook groups or walk street by street. CampusStay
            centralizes verified boarding houses, dormitories, bedspaces, and student pads around
            Golden Country Homes and Brgy. Alangilan in one trusted directory.
          </p>
        </div>
      </section>

      <section className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 items-center mb-14">
          <div className="md:col-span-6">
            <h2 className="font-display text-2xl font-bold text-[#0F294A]">
              Designed for Students, Landlords, and Housing Administrators
            </h2>
            <p className="mt-3 text-slate-600 leading-relaxed">
              CampusStay operates on a three-role model. Students search, inspect interactive maps,
              and schedule ocular visits; landlords manage room availability and respond to
              applicants; and housing administrators audit every listing prior to public release.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => onNavigate('/browse')}
                className="px-5 py-2.5 text-sm font-semibold text-white bg-[#0F294A] rounded-lg hover:bg-[#163A66]"
              >
                Explore Accommodations
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/contact')}
                className="px-5 py-2.5 text-sm font-semibold text-[#0F294A] border border-slate-300 rounded-lg hover:border-[#0284C7]"
              >
                Contact Our Team
              </button>
            </div>
          </div>
          <div className="md:col-span-6">
            <div className="aspect-[4/3] rounded-xl overflow-hidden border border-slate-200">
              <img
                src="/src/assets/images/ph_study_lounge_1796325854922.jpg"
                alt="Filipino university students studying inside a bright dormitory common study hall"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>

        <h2 className="font-display text-2xl font-bold text-[#0F294A] mb-6">
          Core Platform Objectives
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 border-t border-slate-200 pt-8">
          {objectives.map((obj) => (
            <div key={obj.num} className="pb-6 border-b border-slate-100">
              <span className="font-mono text-sm font-semibold text-[#0284C7]">{obj.num}</span>
              <h3 className="mt-1 font-display text-lg font-bold text-[#0F294A]">{obj.title}</h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">{obj.text}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
