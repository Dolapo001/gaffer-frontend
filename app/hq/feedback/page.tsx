'use client'

import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { hqService, type HqFeedback } from '@/lib/services/hq.service'
import { Pager, Pill } from '@/components/hq/ui'
import { formatDateTime } from '@/lib/dates'

const USE_AGAIN: Record<HqFeedback['useAgain'], { label: string; tone: 'good' | 'warn' | 'bad' }> = {
  yes: { label: 'Would use again', tone: 'good' },
  maybe: { label: 'Maybe again', tone: 'warn' },
  no: { label: "Wouldn't use again", tone: 'bad' },
}

function Stars({ n }: { n: number }) {
  return (
    <span className="font-chakra text-lg tracking-wider" aria-label={`${n} out of 5`}>
      <span className="text-gaffer-orange">{'★'.repeat(n)}</span>
      <span className="text-gaffer-subtle">{'★'.repeat(5 - n)}</span>
    </span>
  )
}

function Answer({ label, text }: { label: string; text: string }) {
  if (!text) return null
  return (
    <div>
      <p className="text-xs text-gaffer-muted font-body mb-0.5">{label}</p>
      <p className="font-body text-sm whitespace-pre-wrap break-words">{text}</p>
    </div>
  )
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-2xl bg-gaffer-card border border-gaffer-border p-4">
      <p className="text-xs text-gaffer-muted font-body">{label}</p>
      <p className="font-chakra font-bold text-2xl">{value}</p>
    </div>
  )
}

export default function HqFeedbackPage() {
  const [rating, setRating] = useState('')
  const [page, setPage] = useState(1)
  const { data, isLoading, error } = useQuery({
    queryKey: ['hq', 'feedback', rating, page],
    queryFn: () => hqService.listFeedback({ rating: rating ? Number(rating) : undefined, page }),
  })
  const s = data?.summary
  const pct = (n: number) => (s && s.count ? `${Math.round((n / s.count) * 100)}%` : '—')

  return (
    <div className="space-y-4 max-w-5xl">
      <div>
        <h1 className="font-display font-extrabold text-3xl">Feedback</h1>
        <p className="text-sm text-gaffer-muted font-body">What organizers said on the Gaffer feedback form after their tournaments.</p>
      </div>

      {s && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <Stat label="Responses" value={s.count} />
          <Stat label="Average rating" value={s.averageRating == null ? '—' : `${s.averageRating} / 5`} />
          <Stat label="Would use again" value={pct(s.useAgain.yes)} />
          <Stat label="Wouldn't use again" value={pct(s.useAgain.no)} />
        </div>
      )}

      <select
        aria-label="Filter by rating"
        value={rating}
        onChange={(e) => { setRating(e.target.value); setPage(1) }}
        className="rounded-xl bg-gaffer-surface border border-gaffer-border px-3 py-2 font-body text-white"
      >
        <option value="">All ratings</option>
        {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} star{n === 1 ? '' : 's'}</option>)}
      </select>

      {isLoading ? <p className="text-gaffer-muted font-body">Loading…</p>
        : error || !data ? <p role="alert" className="text-red-400 font-body">Could not load feedback.</p>
        : data.feedback.length === 0 ? <p className="text-gaffer-muted font-body">No feedback yet.</p>
        : (
          <ul className="space-y-3">
            {data.feedback.map((f) => (
              <li key={f.id} className="rounded-2xl bg-gaffer-card border border-gaffer-border p-4 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-display font-bold text-lg truncate">{f.tournament?.name ?? 'General feedback'}</p>
                    <p className="text-xs text-gaffer-muted font-body break-all">
                      {f.organizer ? `${f.organizer.name ?? 'Organizer'} · ${f.organizer.email}` : 'Deleted account'}
                      {f.organisation ? ` · ${f.organisation}` : ''} · {formatDateTime(f.updatedAt)}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Stars n={f.rating} />
                    <Pill label={USE_AGAIN[f.useAgain].label} tone={USE_AGAIN[f.useAgain].tone} />
                    {f.canContact && <Pill label="Happy to be contacted" tone="neutral" />}
                  </div>
                </div>
                <div className="grid md:grid-cols-3 gap-3">
                  <Answer label="What worked well" text={f.liked} />
                  <Answer label="What to improve" text={f.improve} />
                  <Answer label="What to build next" text={f.wishlist} />
                </div>
                {f.canContact && f.organizer && (
                  <a href={`mailto:${f.organizer.email}`} className="inline-block text-sm font-body text-gaffer-orange hover:underline">Email {f.organizer.name ?? 'them'}</a>
                )}
              </li>
            ))}
          </ul>
        )}
      {data && <Pager page={page} total={data.total} pageSize={data.pageSize} onPage={setPage} />}
    </div>
  )
}
