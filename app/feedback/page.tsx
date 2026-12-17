'use client'

import { useEffect, useState, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { motion } from 'framer-motion'
import { AlertCircle, CheckCircle, Star } from 'lucide-react'
import { GafferLogo } from '@/components/GafferLogo'
import { GradientButton } from '@/components/GradientButton'
import { ApiError } from '@/lib/api'
import { feedbackService, type FeedbackForm, type FeedbackLink, type UseAgain } from '@/lib/services/feedback.service'

const RATING_LABELS = ['', 'Poor', 'Fair', 'Good', 'Great', 'Excellent']
const USE_AGAIN: { value: UseAgain; label: string }[] = [
  { value: 'yes', label: 'Yes' },
  { value: 'maybe', label: 'Maybe' },
  { value: 'no', label: 'No' },
]

const field =
  'w-full rounded-xl bg-gaffer-surface border border-gaffer-border px-4 py-3 font-body text-white placeholder:text-gaffer-subtle focus:outline-none focus:border-gaffer-orange transition-colors'

function Message({ ok, title, text }: { ok: boolean; title: string; text: string }) {
  const router = useRouter()
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className="flex-1 flex flex-col items-center justify-center text-center gap-5 max-w-sm mx-auto"
    >
      <div className={`w-16 h-16 rounded-full border flex items-center justify-center ${ok ? 'bg-green-500/10 border-green-500/30' : 'bg-red-500/10 border-red-500/30'}`}>
        {ok ? <CheckCircle size={32} className="text-green-400" /> : <AlertCircle size={32} className="text-red-400" />}
      </div>
      <div>
        <h2 className="font-display font-bold text-2xl text-white mb-2">{title}</h2>
        <p className="font-body text-gaffer-muted text-sm leading-relaxed">{text}</p>
      </div>
      <GradientButton onClick={() => router.push('/')}>Go to The Gaffer</GradientButton>
    </motion.div>
  )
}

function Question({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <p className="font-display font-bold text-lg text-white">{label}</p>
      {hint && <p className="font-body text-xs text-gaffer-muted -mt-1">{hint}</p>}
      {children}
    </div>
  )
}

function FeedbackFormView() {
  const searchParams = useSearchParams()
  const u = searchParams.get('u')
  const t = searchParams.get('t')
  const c = searchParams.get('c') || undefined
  const link: FeedbackLink | null = u && t ? { u, t, c } : null

  const [form, setForm] = useState<FeedbackForm | null>(null)
  const [loadError, setLoadError] = useState(false)
  const [rating, setRating] = useState(0)
  const [hover, setHover] = useState(0)
  const [useAgain, setUseAgain] = useState<UseAgain | null>(null)
  const [liked, setLiked] = useState('')
  const [improve, setImprove] = useState('')
  const [wishlist, setWishlist] = useState('')
  const [canContact, setCanContact] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)

  useEffect(() => {
    if (!link) return
    feedbackService
      .getForm(link)
      .then((f) => {
        setForm(f)
        if (f.answers) {
          setRating(f.answers.rating)
          setUseAgain(f.answers.useAgain)
          setLiked(f.answers.liked)
          setImprove(f.answers.improve)
          setWishlist(f.answers.wishlist)
          setCanContact(f.answers.canContact)
        }
      })
      .catch(() => setLoadError(true))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [u, t, c])

  if (!link || loadError) {
    return <Message ok={false} title="Invalid link" text="This feedback link is not valid. Please use the button in your most recent email from The Gaffer." />
  }
  if (done) {
    return <Message ok title="Thank you!" text="We read every response, and yours helps shape what we build next. We hope to have you back for your next season." />
  }
  if (!form) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-gaffer-border border-t-gaffer-orange rounded-full animate-spin" aria-label="Loading" />
      </div>
    )
  }

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!rating || !useAgain) {
      setError("Please give a rating and tell us whether you'd use The Gaffer again.")
      return
    }
    setSaving(true)
    setError(null)
    try {
      await feedbackService.submit(link, { rating, useAgain, liked, improve, wishlist, canContact })
      setDone(true)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  const shown = hover || rating

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-xl mx-auto">
      <div className="mb-8">
        <p className="font-display font-bold text-sm tracking-[0.2em] uppercase text-gaffer-orange mb-1">Organizer feedback</p>
        <h1 className="font-display font-extrabold text-4xl text-white leading-tight uppercase">
          {form.tournamentName ? `How did ${form.tournamentName} go?` : 'How was running your tournament?'}
        </h1>
        <p className="font-body text-gaffer-muted text-sm mt-3 leading-relaxed">
          Hi {form.firstName}, thanks for organizing with The Gaffer. It takes about 2 minutes, and we read every response.
          {form.answers ? ' You have answered before, so your earlier answers are filled in.' : ''}
        </p>
      </div>

      <form onSubmit={onSubmit} className="rounded-2xl bg-gaffer-card border border-gaffer-border p-5 md:p-6 space-y-7">
        <Question label="Overall, how was The Gaffer for running your tournament?">
          <div className="flex items-center gap-2" role="radiogroup" aria-label="Rating" onMouseLeave={() => setHover(0)}>
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                role="radio"
                aria-checked={rating === n}
                aria-label={`${n} star${n === 1 ? '' : 's'}: ${RATING_LABELS[n]}`}
                onClick={() => setRating(n)}
                onMouseEnter={() => setHover(n)}
                className="p-1 transition-transform hover:scale-110"
              >
                <Star size={34} className={n <= shown ? 'text-gaffer-orange fill-gaffer-orange' : 'text-gaffer-subtle'} />
              </button>
            ))}
            <span className="ml-2 font-display font-bold text-gaffer-muted">{RATING_LABELS[shown]}</span>
          </div>
        </Question>

        <Question label="Would you run your next tournament on The Gaffer?">
          <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Would you use The Gaffer again">
            {USE_AGAIN.map((o) => (
              <button
                key={o.value}
                type="button"
                role="radio"
                aria-checked={useAgain === o.value}
                onClick={() => setUseAgain(o.value)}
                className={`rounded-xl border py-3 font-display font-bold text-lg transition-colors ${
                  useAgain === o.value
                    ? 'bg-orange-gradient-btn border-transparent text-white shadow-orange-glow'
                    : 'bg-gaffer-surface border-gaffer-border text-gaffer-muted hover:text-white'
                }`}
              >
                {o.label}
              </button>
            ))}
          </div>
        </Question>

        <Question label="What worked well?">
          <textarea aria-label="What worked well" value={liked} onChange={(e) => setLiked(e.target.value)} maxLength={2000} rows={3} placeholder="Fixtures, live scores, standings, fantasy…" className={field} />
        </Question>

        <Question label="What should we improve?">
          <textarea aria-label="What should we improve" value={improve} onChange={(e) => setImprove(e.target.value)} maxLength={2000} rows={3} placeholder="Anything that was confusing, slow or missing" className={field} />
        </Question>

        <Question label="What should we build next?" hint="A feature that would make your next tournament easier">
          <textarea aria-label="What should we build next" value={wishlist} onChange={(e) => setWishlist(e.target.value)} maxLength={2000} rows={3} className={field} />
        </Question>

        <label className="flex items-start gap-3 cursor-pointer">
          <input type="checkbox" checked={canContact} onChange={(e) => setCanContact(e.target.checked)} className="mt-1 w-4 h-4 accent-[#FF6B00]" />
          <span className="font-body text-sm text-gaffer-muted">The Gaffer team can contact me about my feedback.</span>
        </label>

        {error && (
          <div role="alert" className="px-4 py-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-sm font-body">
            {error}
          </div>
        )}

        <GradientButton type="submit" loading={saving}>
          {form.answers ? 'Update my feedback' : 'Send feedback'}
        </GradientButton>
      </form>
    </motion.div>
  )
}

export default function FeedbackPage() {
  return (
    <div className="min-h-screen bg-gaffer-bg flex flex-col px-5 py-10">
      <div className="flex justify-center mb-10">
        <GafferLogo size="sm" />
      </div>
      <Suspense fallback={<div className="flex-1" />}>
        <FeedbackFormView />
      </Suspense>
    </div>
  )
}
