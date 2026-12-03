'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { TeamBadge } from '@/components/ui/TeamBadge'
import { getMatchFeed, type FeedFixture } from '@/lib/services/fixture.service'

const LIVE = ['live', 'halftime', 'suspended']

/** YYYY-MM-DD for a day `offset` days from today, in the viewer's timezone. */
function dayKey(offset: number) {
  const d = new Date()
  d.setDate(d.getDate() + offset)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function dayLabel(offset: number) {
  if (offset === 0) return 'Today'
  if (offset === -1) return 'Yesterday'
  if (offset === 1) return 'Tomorrow'
  const d = new Date()
  d.setDate(d.getDate() + offset)
  return d.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })
}

function StatusCell({ f }: { f: FeedFixture }) {
  const time = f.kickoffAt ? new Date(f.kickoffAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '--:--'
  if (f.status === 'halftime') return <><span className="text-red-400 font-semibold">HT</span><span className="text-white/40">{time}</span></>
  if (LIVE.includes(f.status)) return <><span className="text-red-400 font-semibold">Live</span><span className="text-white/40">{time}</span></>
  if (f.status === 'completed') return <><span className="text-white/45">{time}</span><span className="text-white/60">FT</span></>
  if (f.status === 'postponed') return <><span className="text-white/45">{time}</span><span className="text-yellow-400">Postp.</span></>
  if (f.status === 'cancelled') return <><span className="text-white/45">{time}</span><span className="text-white/45">Canc.</span></>
  return <span className="text-white/60">{time}</span>
}

/**
 * Every league's matches for one day, grouped under the league, like a score app's matches screen: live first, a date
 * switcher and a Live filter. Tap the league to open it, tap a match to open the match.
 */
export function MatchFeed() {
  const router = useRouter()
  const [offset, setOffset] = useState(0)
  const [liveOnly, setLiveOnly] = useState(false)
  const date = useMemo(() => dayKey(offset), [offset])

  const { data, isLoading, isError } = useQuery({
    queryKey: ['match-feed', liveOnly ? 'live' : date],
    queryFn: () => getMatchFeed({ date, tz: new Date().getTimezoneOffset(), live: liveOnly }),
    refetchInterval: (q) => ((q.state.data as any)?.live || liveOnly ? 20_000 : 120_000),
    throwOnError: false,
  })
  const groups = data?.groups ?? []

  return (
    <div className="space-y-3 px-3">
      <div className="flex items-center gap-2">
        <button
          onClick={() => setLiveOnly((v) => !v)}
          aria-pressed={liveOnly}
          className={`h-10 shrink-0 rounded-full border px-4 font-body text-[14px] font-semibold ${liveOnly ? 'border-red-500 bg-red-500 text-white' : 'border-red-500/60 text-red-400'}`}
        >
          Live
        </button>
        <div className={`flex h-10 flex-1 items-center justify-between rounded-full bg-[#1e1f30] px-2 ${liveOnly ? 'opacity-40' : ''}`}>
          <button aria-label="Previous day" disabled={liveOnly} onClick={() => setOffset((o) => o - 1)} className="flex h-8 w-8 items-center justify-center text-[#8C8CFF]">
            <ChevronLeft size={20} />
          </button>
          <span className="font-body text-[15px] font-medium text-[#8C8CFF]">{liveOnly ? 'Playing now' : dayLabel(offset)}</span>
          <button aria-label="Next day" disabled={liveOnly} onClick={() => setOffset((o) => o + 1)} className="flex h-8 w-8 items-center justify-center text-[#8C8CFF]">
            <ChevronRight size={20} />
          </button>
        </div>
      </div>

      {isLoading ? (
        [0, 1].map((i) => <div key={i} className="h-40 animate-pulse rounded-2xl bg-[#1B1D25]" />)
      ) : isError ? (
        <p className="py-16 text-center font-body text-sm text-white/50">Couldn&apos;t load the matches. Pull down to try again.</p>
      ) : groups.length === 0 ? (
        <div className="py-16 text-center">
          <p className="font-body text-[15px] font-semibold text-white">{liveOnly ? 'No matches being played right now' : `No matches ${dayLabel(offset).toLowerCase() === 'today' ? 'today' : `on ${dayLabel(offset)}`}`}</p>
          <p className="mt-1 font-body text-sm text-white/50">Try another day with the arrows.</p>
        </div>
      ) : (
        groups.map((g) => (
          <section key={g.competition._id} className="overflow-hidden rounded-2xl bg-[#1B1D25]">
            <button
              onClick={() => router.push(`/app/league/${g.competition._id}`)}
              className="flex w-full items-center gap-3 px-4 py-3 text-left"
              aria-label={`Open ${g.competition.name}`}
            >
              <TeamBadge name={g.competition.orgName || g.competition.name} logoUrl={g.competition.logoUrl || undefined} size={32} />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-body text-[15px] font-semibold text-white">{g.competition.name}</span>
                {g.competition.orgName && <span className="block truncate font-body text-[12px] text-white/50">{g.competition.orgName}</span>}
              </span>
              <ChevronRight size={18} className="shrink-0 text-white/30" />
            </button>
            <ul>
              {g.fixtures.map((f) => {
                const live = LIVE.includes(f.status)
                const showScore = live || f.status === 'completed'
                const hs = f.score?.home ?? 0
                const as = f.score?.away ?? 0
                const done = f.status === 'completed'
                const pens = f.shootout && (f.shootout.home || f.shootout.away) ? f.shootout : null
                return (
                  <li key={f._id} className="border-t border-white/[0.06]">
                    <button onClick={() => router.push(`/app/match/${f._id}`)} className="flex w-full items-center gap-3 px-4 py-2.5 text-left">
                      <span className="flex w-[52px] shrink-0 flex-col items-center gap-0.5 whitespace-nowrap font-body text-[11px] tabular-nums">
                        <StatusCell f={f} />
                      </span>
                      <span className="min-w-0 flex-1 space-y-1">
                        {[{ t: f.home, s: hs, o: as }, { t: f.away, s: as, o: hs }].map(({ t, s, o }, i) => (
                          <span key={i} className="flex items-center gap-2">
                            <TeamBadge name={t?.name || 'Team'} logoUrl={t?.logoUrl || undefined} size={18} />
                            <span className={`min-w-0 flex-1 truncate font-body text-[14px] ${done && s < o ? 'text-white/50' : 'text-white'}`}>{t?.name || 'TBC'}</span>
                            {showScore && (
                              <span className={`w-5 shrink-0 text-right font-body text-[14px] font-semibold tabular-nums ${live ? 'text-red-400' : done && s < o ? 'text-white/50' : 'text-white'}`}>{s}</span>
                            )}
                          </span>
                        ))}
                        {pens && <span className="block font-body text-[11px] text-white/45">Penalties {pens.home}–{pens.away}</span>}
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </section>
        ))
      )}
    </div>
  )
}
