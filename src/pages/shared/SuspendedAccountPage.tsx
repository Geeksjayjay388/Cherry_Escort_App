import React, { useState } from 'react';
import { AlertTriangle, ArrowUpRight, Mail, Send, ShieldCheck } from 'lucide-react';
import { useCherry } from '../../hooks/useCherry';
import { CherryLogo } from '../../components/CherryLogo';
import { formatRelativeTime } from '../../utils/format';

export function SuspendedAccountPage() {
  const { userAccount, suspensionAppeals, submitSuspensionAppeal } = useCherry();
  const [message, setMessage] = useState('');
  const [contactInfo, setContactInfo] = useState('');
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const existingAppeal = suspensionAppeals[0];
  const hasAppealed = suspensionAppeals.length > 0;
  const isAppealPending = existingAppeal?.status === 'submitted' || existingAppeal?.status === 'reviewing';
  const canSubmit = message.trim().length >= 20 && !sending && !hasAppealed;

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!canSubmit) return;
    setSending(true);
    setNotice(null);
    try {
      const result = await submitSuspensionAppeal(message, contactInfo);
      if (result.ok) {
        setMessage('');
        setNotice({ ok: true, text: 'Your appeal was sent to the admin team. You can check for a response here.' });
      } else {
        setNotice({ ok: false, text: result.error || 'We could not send your appeal. Please try again in a moment.' });
      }
    } catch {
      setNotice({ ok: false, text: 'A connection problem stopped the appeal from sending. Please try again.' });
    } finally {
      setSending(false);
    }
  };

  return (
    <main className="min-h-screen overflow-y-auto bg-[#FFF7FA] px-4 py-8 sm:px-6 sm:py-12">
      <div className="pointer-events-none fixed inset-0 opacity-50" aria-hidden="true" style={{
        backgroundImage: 'radial-gradient(circle at 1px 1px, rgba(143,41,78,.10) 1px, transparent 1.4px), radial-gradient(ellipse at 18% 10%, rgba(255,220,232,.7), transparent 38%), radial-gradient(ellipse at 88% 85%, rgba(248,220,230,.8), transparent 36%)',
        backgroundSize: '22px 22px, auto, auto',
      }} />

      <div className="relative mx-auto max-w-[940px] space-y-5 sm:space-y-6">
        <header className="flex items-center justify-between gap-4 rounded-[22px] border border-white/90 bg-white/80 px-4 py-3 shadow-[0_10px_28px_-18px_rgba(53,25,35,.25)] backdrop-blur-xl sm:px-5">
          <CherryLogo size="md" variant="dark" showTagline />
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#F1DCE4] bg-[#FFF5F8] px-3 py-2 text-[11px] font-semibold text-[#8F294E]">
            <ShieldCheck className="h-3.5 w-3.5" /> Account access
          </span>
        </header>

        <section className="relative overflow-hidden rounded-[28px] border border-white/20 bg-gradient-to-br from-[#351923] via-[#51253A] to-[#9F3154] px-5 py-7 text-white shadow-[0_24px_60px_-28px_rgba(75,27,48,.55)] sm:px-8 sm:py-9">
          <div className="pointer-events-none absolute -right-8 -top-12 h-48 w-48 rounded-full border border-white/10 bg-white/[0.04]" />
          <div className="pointer-events-none absolute right-16 -bottom-24 h-56 w-56 rounded-full border border-white/10" />
          <div className="relative flex items-start gap-4 sm:gap-5">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[17px] border border-white/15 bg-white/10 text-[#FFC0D3] shadow-inner sm:h-14 sm:w-14">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <div className="min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#FFC0D3]">Cherry account notice</p>
              <h1 className="mt-1 font-display text-2xl font-semibold tracking-tight sm:text-3xl">Account suspended</h1>
              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-white/80">
                Access to Cherry is paused while this account is suspended. If you think this happened by mistake, send an appeal to the admin team below.
              </p>
            </div>
          </div>
          <div className="relative mt-6 flex flex-wrap items-center gap-2 border-t border-white/15 pt-4 text-[11px] text-white/70">
            <span className="h-1.5 w-1.5 rounded-full bg-[#FFB3CA]" />
            <span>Only this account notice and the appeal form are available.</span>
          </div>
        </section>

        <div className="grid gap-5 lg:grid-cols-[0.8fr_1.2fr]">
          <section className="rounded-[24px] border border-[#F0E2E7] bg-white/90 p-5 shadow-[0_12px_32px_-22px_rgba(53,25,35,.28)] sm:p-6">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-[13px] bg-[#F7E9ED] text-[#C13F69]"><Mail className="h-4 w-4" /></span>
              <div>
                <h2 className="text-sm font-semibold text-[#351923]">Contact information</h2>
                <p className="text-[11px] text-[#8D8187]">Details attached to this account</p>
              </div>
            </div>
            <div className="mt-4 rounded-[16px] border border-[#F0E4E9] bg-[#FFFAFC] p-3.5">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-[#9A7B88]">Account email</p>
              <p className="mt-1 break-all text-sm font-medium text-[#49343E]">{userAccount?.email || 'No email on file'}</p>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-[#7D6976]">
              The admin team can review your appeal and reply here. Add another email address or phone number in the form if you prefer to be contacted there.
            </p>
          </section>

          <section className="rounded-[24px] border border-[#F0E2E7] bg-white/95 p-5 shadow-[0_12px_32px_-22px_rgba(53,25,35,.28)] sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#C13F69]">Account review</p>
                <h2 className="mt-1 font-display text-xl font-semibold text-[#351923]">Submit an appeal</h2>
              </div>
              <span className="rounded-full bg-[#F7E9ED] px-2.5 py-1 text-[10px] font-semibold text-[#8F294E]">Private to admins</span>
            </div>
            {hasAppealed && (
              <div role="status" className="mt-4 rounded-[16px] border border-[#EAD8C5] bg-[#FFF8EC] px-4 py-3.5">
                <p className="text-sm font-semibold text-[#704A21]">{isAppealPending ? 'Your appeal has been submitted' : 'Your appeal review is complete'}</p>
                <p className="mt-1 text-xs leading-relaxed text-[#806544]">{isAppealPending ? 'Please wait for the admin team to finish reviewing it. You can’t submit another appeal while you wait.' : 'An appeal has already been submitted for this account. Check your appeal history below for the admin response.'}</p>
              </div>
            )}
            {!hasAppealed && <form onSubmit={handleSubmit} className="mt-4 space-y-3">
              <label className="block">
                <span className="mb-1.5 flex items-center justify-between gap-2 text-xs font-medium text-[#49343E]">
                  <span>Message to the admin team</span>
                  <span className="text-[10px] font-normal text-[#8D8187]">20–3,000 characters · {message.trim().length}/20 minimum</span>
                </span>
                <textarea
                  value={message}
                  onChange={(event) => setMessage(event.target.value)}
                  maxLength={3000}
                  minLength={20}
                  required
                  rows={4}
                  placeholder="Explain why you believe the suspension should be reviewed…"
                  className="w-full resize-y rounded-[15px] border border-[#E9D9E0] bg-[#FFFCFD] px-3.5 py-3 text-sm leading-relaxed text-[#49343E] placeholder:text-[#A3949A] focus:border-[#C13F69] focus:outline-none focus:ring-2 focus:ring-[#C13F69]/10"
                />
                <span className="mt-1 block text-right text-[10px] text-[#A3949A]">{message.length}/3000</span>
              </label>
              <label className="block">
                <span className="mb-1.5 block text-xs font-medium text-[#49343E]">Alternate contact <span className="font-normal text-[#8D8187]">(optional)</span></span>
                <input
                  value={contactInfo}
                  onChange={(event) => setContactInfo(event.target.value)}
                  maxLength={200}
                  placeholder="Email address or phone number"
                  className="h-11 w-full rounded-[14px] border border-[#E9D9E0] bg-[#FFFCFD] px-3.5 text-sm text-[#49343E] placeholder:text-[#A3949A] focus:border-[#C13F69] focus:outline-none focus:ring-2 focus:ring-[#C13F69]/10"
                />
              </label>
              {notice && (
                <p role="status" className={`rounded-xl px-3 py-2.5 text-xs ${notice.ok ? 'bg-emerald-50 text-emerald-800' : 'bg-rose-50 text-rose-800'}`}>
                  {notice.text}
                </p>
              )}
              <button
                type="submit"
                disabled={!canSubmit}
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-[14px] bg-gradient-to-r from-[#C13F69] to-[#9F3154] px-4 text-sm font-semibold text-white shadow-[0_8px_18px_rgba(159,49,84,.22)] transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Send className="h-4 w-4" /> {sending ? 'Sending appeal…' : 'Send appeal'} <ArrowUpRight className="h-4 w-4" />
              </button>
              <p className="text-center text-[10px] text-[#97858D]">Your appeal and contact details are visible only to administrators.</p>
            </form>}
          </section>
        </div>

        {suspensionAppeals.length > 0 && (
          <section className="rounded-[24px] border border-[#F0E2E7] bg-white/85 p-5 shadow-[0_10px_28px_-22px_rgba(53,25,35,.25)] sm:p-6">
            <h2 className="font-display text-lg font-semibold text-[#351923]">Your appeal history</h2>
            <div className="mt-3 space-y-3">
              {suspensionAppeals.map((appeal) => (
                <article key={appeal.id} className="rounded-[16px] border border-[#F0E4E9] bg-[#FFFAFC] p-3.5 sm:p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="rounded-full bg-[#F7E9ED] px-2.5 py-1 text-[10px] font-semibold capitalize text-[#8F294E]">{appeal.status}</span>
                    <time className="text-[10px] text-[#97858D]">{formatRelativeTime(appeal.createdAt)}</time>
                  </div>
                  <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-[#49343E]">{appeal.message}</p>
                  {appeal.adminResponse && <p className="mt-3 rounded-xl border border-[#E5F0E8] bg-emerald-50/70 p-3 text-xs leading-relaxed text-emerald-900"><strong>Admin response:</strong> {appeal.adminResponse}</p>}
                </article>
              ))}
            </div>
          </section>
        )}
        <div className="flex flex-col items-center justify-between gap-2 pb-2 text-[10px] text-[#A3949A] sm:flex-row">
          <span>Cherry · Good company. Better moments.</span>
          <span className="flex items-center gap-3">
            <a href="/terms" className="underline underline-offset-2 hover:text-[#8F294E]">Terms</a>
            <a href="/guidelines" className="underline underline-offset-2 hover:text-[#8F294E]">Guidelines</a>
          </span>
        </div>
      </div>
    </main>
  );
}
