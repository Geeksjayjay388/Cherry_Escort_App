import React from 'react';
import { ArrowLeft, BookOpen, HeartHandshake, ShieldCheck } from 'lucide-react';
import { CherryLogo } from '../../components/CherryLogo';

type LegalSection = { title: string; body: string; bullets?: string[] };

const termsSections: LegalSection[] = [
  {
    title: '1. Who may use Cherry',
    body: 'Cherry is for adults aged 18 and over. By creating or using an account, you confirm that you are at least 18, can enter into an agreement, and will provide accurate account information. We may request reasonable age or identity verification.',
  },
  {
    title: '2. What Cherry provides',
    body: 'Cherry provides tools for adults to discover and arrange lawful, non-sexual social companionship, communicate, request bookings, and use the payment features shown in the app. Cherry is a platform connecting members; it is not a party to personal arrangements between members and does not guarantee a particular experience or outcome.',
  },
  {
    title: '3. Accounts and profiles',
    body: 'You are responsible for activity on your account and for keeping your sign-in details secure. Keep profile details, prices, availability, photos, and service descriptions accurate and current. Only upload content you own or have permission to use. Verification labels indicate a completed platform review and are not a guarantee of a person’s conduct or safety.',
  },
  {
    title: '4. Bookings, boundaries, and payments',
    body: 'Review the booking details, price, timing, cancellation terms, and each person’s boundaries before confirming. A booking is not confirmed until the app shows it as confirmed. Use the payment options and escrow steps displayed in Cherry, and do not misrepresent a payment or pressure another member to pay. Refunds, cancellations, and disputes are handled under the terms shown for the specific booking and payment.',
  },
  {
    title: '5. Privacy and member content',
    body: 'Use only the information needed to arrange a booking. Do not disclose another member’s private information, messages, photos, or location without their permission. Cherry processes account and service data to operate the platform, protect accounts, provide support, and meet legal obligations. Members may exercise applicable data rights through the account controls or by contacting Cherry through an available support channel.',
  },
  {
    title: '6. Safety, moderation, and appeals',
    body: 'Cherry may review reports, restrict features, remove content, or suspend accounts when needed to protect members or enforce these terms and the Community Guidelines. Each account may submit one suspension appeal. After submitting it, wait for the admin team to finish the review; no second appeal can be sent from that account.',
  },
  {
    title: '7. Changes and availability',
    body: 'We may update Cherry or these terms as the service changes. The current version will be available here. Features may be unavailable during maintenance or due to circumstances outside Cherry’s control.',
  },
];

const guidelineSections: LegalSection[] = [
  {
    title: 'Adults only',
    body: 'Every account holder, person shown in a profile, and person participating in a booking must be 18 or older. Do not create, request, upload, or share content involving anyone under 18.',
  },
  {
    title: 'Companionship only',
    body: 'Cherry is for lawful, non-sexual social companionship. Do not offer, request, negotiate, or arrange sexual services, exploitation, trafficking, forced activity, or any other unlawful service through Cherry.',
  },
  {
    title: 'Consent and boundaries',
    body: 'Respect a person’s stated boundaries and decisions. Consent must be freely given, specific, and ongoing. A booking, payment, profile, or previous agreement never means consent to anything else. Stop when someone says no or changes their mind.',
  },
  {
    title: 'Be truthful and respectful',
    body: 'Use your own identity and authentic profile information. No impersonation, deceptive pricing, scams, threats, harassment, discrimination, blackmail, stalking, or pressure to move faster than another person wants.',
  },
  {
    title: 'Protect privacy',
    body: 'Do not secretly record, photograph, or publish another person. Do not share private messages, images, phone numbers, documents, home addresses, or live locations without consent. Do not use another member’s content outside the purpose for which it was shared.',
  },
  {
    title: 'Meet and pay safely',
    body: 'Confirm the venue and booking details in advance, choose a meeting place where you feel comfortable, and tell someone you trust about your plans. Keep payments and booking changes transparent and use the payment flow shown in Cherry. Never ask another member to bypass a safety or payment control.',
  },
  {
    title: 'Report problems',
    body: 'Use Cherry’s report and safety tools for suspicious, unsafe, or rule-breaking behavior. Do not retaliate against someone for declining a request, setting a boundary, blocking an account, or submitting a report.',
  },
];

export function LegalInfoPage({ initialTab = 'terms' }: { initialTab?: 'terms' | 'guidelines' }) {
  const sections = initialTab === 'terms' ? termsSections : guidelineSections;
  const title = initialTab === 'terms' ? 'Terms & Conditions' : 'Community Guidelines & Rules';
  const Icon = initialTab === 'terms' ? BookOpen : HeartHandshake;

  return (
    <main className="min-h-screen cherry-dotted-bg px-4 py-5 sm:px-7 sm:py-8">
      <div className="mx-auto max-w-4xl">
        <header className="flex flex-wrap items-center justify-between gap-4 rounded-[22px] border border-[#EFE2E7] bg-white/90 px-4 py-3 shadow-[0_8px_24px_-18px_rgba(53,25,35,.24)] backdrop-blur-xl sm:px-5">
          <CherryLogo size="md" variant="dark" showTagline />
          <a href="/" className="inline-flex h-10 items-center gap-2 rounded-full border border-[#EAD9E0] px-3.5 text-xs font-semibold text-[#6B5362] hover:border-[#C13F69] hover:text-[#9F3154]">
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Cherry
          </a>
        </header>

        <section className="relative mt-5 overflow-hidden rounded-[26px] bg-gradient-to-br from-[#351923] via-[#54253B] to-[#9F3154] px-5 py-6 text-white shadow-[0_18px_48px_-24px_rgba(53,25,35,.45)] sm:mt-7 sm:px-8 sm:py-8">
          <div className="pointer-events-none absolute -right-7 -top-16 h-48 w-48 rounded-full border border-white/10 bg-white/[0.035]" />
          <div className="relative flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-[15px] border border-white/15 bg-white/10 text-[#FFD1DF]"><Icon className="h-5 w-5" /></span>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#FFD1DF]">Cherry · Kenya</p>
              <h1 className="mt-0.5 font-display text-2xl font-semibold sm:text-3xl">{title}</h1>
            </div>
          </div>
          <nav aria-label="Legal pages" className="relative mt-5 flex gap-2">
            <a href="/terms" aria-current={initialTab === 'terms' ? 'page' : undefined} className={`rounded-full px-3.5 py-2 text-xs font-semibold transition ${initialTab === 'terms' ? 'bg-white text-[#71364C]' : 'border border-white/20 bg-white/5 text-white/80 hover:bg-white/10'}`}>Terms & Conditions</a>
            <a href="/guidelines" aria-current={initialTab === 'guidelines' ? 'page' : undefined} className={`rounded-full px-3.5 py-2 text-xs font-semibold transition ${initialTab === 'guidelines' ? 'bg-white text-[#71364C]' : 'border border-white/20 bg-white/5 text-white/80 hover:bg-white/10'}`}>Guidelines & Rules</a>
          </nav>
        </section>

        <section className="mt-4 rounded-[22px] border border-[#F0E2E7] bg-white px-5 py-4 text-sm leading-relaxed text-[#6B5362] shadow-[0_8px_24px_-20px_rgba(53,25,35,.2)] sm:px-6">
          <div className="flex items-start gap-2.5">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#C13F69]" />
            <p>Cherry is an adults-only service. These rules apply to clients and companions, including profile content, chats, bookings, and in-person meetings.</p>
          </div>
        </section>

        <div className="mt-4 space-y-3">
          {sections.map((section, index) => (
            <article key={section.title} className="rounded-[20px] border border-[#EFE2E7] bg-white p-5 shadow-[0_6px_20px_-17px_rgba(53,25,35,.2)] sm:px-6 sm:py-5">
              <h2 className="font-display text-lg font-semibold text-[#351923]">{section.title}</h2>
              <p className="mt-2 text-sm leading-[1.75] text-[#65515B]">{section.body}</p>
              {index === 4 && initialTab === 'terms' && (
                <p className="mt-3 text-xs leading-relaxed text-[#8D8187]">
                  For information about Kenya’s data-protection framework, see the <a className="font-semibold text-[#9F3154] underline underline-offset-2" href="https://kenyalaw.org/akn/ke/act/2019/24" target="_blank" rel="noreferrer">Data Protection Act, 2019</a>.
                </p>
              )}
            </article>
          ))}
        </div>

        <footer className="mt-5 rounded-[18px] border border-[#F0E2E7] bg-[#FFF1F6] px-4 py-3 text-xs leading-relaxed text-[#7D6976]">
          Cherry policy draft · Effective 12 December 2026. Review and update these terms with the operating entity’s legal name and support contact before launch.
        </footer>
      </div>
    </main>
  );
}
