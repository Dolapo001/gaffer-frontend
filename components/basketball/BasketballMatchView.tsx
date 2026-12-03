'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ChevronLeft, Calendar, MapPin, Trophy } from 'lucide-react'
import { fmtClock, getBasketballState, liveRemaining, type BBLine } from '@/lib/services/basketball.service'
import { getMatchVotes, voteOnMatch } from '@/lib/services/fixture.service'
import { useAuthStore } from '@/store/authStore'
import { useToastStore } from '@/store/toastStore'
import { getErrorMessage } from '@/lib/api'
import { TeamBadge } from '@/components/ui/TeamBadge'
import { StandingsTables } from '@/components/league/StandingsTables'
import { BoxScoreTable } from './BoxScoreTable'

type Tab = 'details' | 'box' | 'commentary' | 'standings'
const TABS: { id: Tab; label: string }[] = [{ id: 'details', label: 'Details' }, { id: 'box', label: 'Box score' }, { id: 'commentary', label: 'Commentary' }, { id: 'standings', label: 'Standings' }]
const ratingColour = (r: number) => (r >= 7 ? 'bg-[#16A34A] text-white' : r >= 6 ? 'bg-[#EAB308] text-black' : 'bg-[#DC2626] text-white')

/** A basketball game for fans: score by quarter and the live clock, details, box score, commentary and the live table. */
export function BasketballMatchView({ matchId, fixture, onBack }: { matchId: string; fixture: any; onBack: () => void }) {
  const router = useRouter()
  const qc = useQueryClient()
  const toast = useToastStore()
  const signedIn = useAuthStore((s) => s.isAuthenticated)
  const [tab, setTab] = useState<Tab>('details')
  const live = fixture.status === 'live'
  const { data: s, dataUpdatedAt } = useQuery({ queryKey: ['bb-state', matchId], queryFn: () => getBasketballState(matchId), refetchInterval: live ? 4000 : 30000 })
  const { data: votes } = useQuery({ queryKey: ['match-votes', matchId], queryFn: () => getMatchVotes(matchId), throwOnError: false })
  const vote = useMutation({
    mutationFn: (choice: string) => voteOnMatch(matchId, 'winner', choice),
    onSuccess: (d) => qc.setQueryData(['match-votes', matchId], d),
    onError: (e) => toast.addToast(getErrorMessage(e), 'error'),
  })
  const [, tick] = useState(0)
  const receivedAt = useRef(Date.now())
  useEffect(() => { receivedAt.current = Date.now() }, [dataUpdatedAt])
  useEffect(() => { const t = setInterval(() => tick((n) => n + 1), 500); return () => clearInterval(t) }, [])

  if (!s) return <div className="min-h-screen bg-[#10111d]"><div className="m-4 h-48 animate-pulse rounded-2xl bg-white/5" /></div>
  const remaining = liveRemaining(s, receivedAt.current)
  const forfeitTeam = s.forfeit ? (s.forfeit.teamId === s.home._id ? s.home : s.away) : null
  const status = s.status === 'live' ? (s.clock.periodOver ? `End of ${s.clock.label}` : `${s.clock.label} · ${fmtClock(remaining)}`) : s.status === 'completed' ? (forfeitTeam ? `Final · ${forfeitTeam.shortName || forfeitTeam.name} forfeited` : 'Final') : fixture.kickoffAt ? new Date(fixture.kickoffAt).toLocaleString([], { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : 'Not started'
  const all = [...s.home.players.map((p) => ({ ...p, team: s.home })), ...s.away.players.map((p) => ({ ...p, team: s.away }))]
  const leader = (side: 'home' | 'away', k: keyof BBLine) => [...s[side].players].sort((a, b) => (b[k] as number) - (a[k] as number))[0]
  const topRated = all.filter((p) => p.rating != null).sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0)).slice(0, 3)
  const started = s.status !== 'scheduled'
  const periods = s.periods

  return (
    <div className="min-h-screen bg-[#10111d] pb-6 text-white">
      <header className="px-4 pb-2 pt-[max(env(safe-area-inset-top),16px)]">
        <button onClick={onBack} aria-label="Back" className="flex h-10 w-10 items-center justify-center"><ChevronLeft size={24} /></button>
        <div className="mt-1 grid grid-cols-[1fr_auto_1fr] items-center gap-2">
          <div className="flex flex-col items-center gap-1.5">
            <TeamBadge name={s.home.name} logoUrl={s.home.logoUrl || undefined} size={56} />
            <span className="max-w-full truncate text-center text-[14px] font-semibold">{s.home.name}</span>
          </div>
          <div className="flex flex-col items-center">
            <span className="text-4xl font-black tabular-nums">{started ? `${s.score.home} - ${s.score.away}` : 'vs'}</span>
            <span className={`mt-1 text-[13px] font-semibold ${s.status === 'live' ? 'text-red-400' : 'text-white/55'}`}>{s.status === 'live' && '● '}{status}</span>
          </div>
          <div className="flex flex-col items-center gap-1.5">
            <TeamBadge name={s.away.name} logoUrl={s.away.logoUrl || undefined} size={56} />
            <span className="max-w-full truncate text-center text-[14px] font-semibold">{s.away.name}</span>
          </div>
        </div>
        {started && !forfeitTeam && (
          <table className="mx-auto mt-4 text-[13px] tabular-nums" aria-label="Score by quarter">
            <thead><tr className="text-white/45">{['', ...periods.map((p) => p.label), 'T'].map((h, i) => <th key={i} className="px-2.5 py-1 font-semibold">{h}</th>)}</tr></thead>
            <tbody>
              {(['home', 'away'] as const).map((side) => (
                <tr key={side}>
                  <td className="px-2.5 py-1 text-left font-semibold text-white/70">{s[side].shortName || s[side].name}</td>
                  {periods.map((p) => <td key={p.period} className={`px-2.5 py-1 text-center ${p.period > s.clock.period ? 'text-white/25' : ''}`}>{p.period > s.clock.period ? '–' : p[side]}</td>)}
                  <td className="px-2.5 py-1 text-center font-bold">{s.score[side]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </header>

      <div className="no-scrollbar mt-2 flex overflow-x-auto border-b border-white/[0.08] px-2" role="tablist">
        {TABS.map((t) => (
          <button key={t.id} role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}
            className={`relative shrink-0 px-4 py-3.5 text-[14px] font-semibold ${tab === t.id ? 'text-white' : 'text-white/45'}`}>
            {t.label}
            {tab === t.id && <span className="absolute bottom-[-1px] left-3 right-3 h-[3px] rounded-t bg-gaffer-orange" />}
          </button>
        ))}
      </div>

      <div className="flex flex-col gap-3 px-3 pt-4">
        {tab === 'details' && (
          <>
            {forfeitTeam && (
              <section className="rounded-2xl bg-[#1B1D25] p-4 text-center text-[14px] text-white/80" aria-label="Forfeit">
                {forfeitTeam.name} didn&apos;t turn up. {(forfeitTeam._id === s.home._id ? s.away : s.home).name} win 20-0 by forfeit.
              </section>
            )}
            {started && !forfeitTeam && (
              <section className="rounded-2xl bg-[#1B1D25] p-4" aria-label="Top performers">
                <h3 className="mb-3 text-center text-[16px] font-semibold">Top performers</h3>
                {(['pts', 'reb', 'ast'] as const).map((k) => {
                  const h = leader('home', k); const a = leader('away', k)
                  return (
                    <div key={k} className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 border-t border-white/5 py-2.5 first:border-t-0">
                      <span className="truncate text-[14px]"><b className="tabular-nums">{h?.[k] ?? 0}</b> {h?.name ?? '–'}</span>
                      <span className="text-[12px] uppercase text-white/45">{k === 'pts' ? 'Points' : k === 'reb' ? 'Rebounds' : 'Assists'}</span>
                      <span className="truncate text-right text-[14px]">{a?.name ?? '–'} <b className="tabular-nums">{a?.[k] ?? 0}</b></span>
                    </div>
                  )
                })}
                {topRated.length > 0 && (
                  <>
                    <p className="mt-3 text-[12px] text-white/50">Highest rated</p>
                    <ul className="mt-1 space-y-1">
                      {topRated.map((p) => (
                        <li key={p.playerId}>
                          <button onClick={() => router.push(`/app/player/${p.playerId}`)} className="flex w-full items-center gap-2.5 py-1.5 text-left">
                            <span className={`w-9 rounded px-1 py-0.5 text-center text-[13px] font-bold tabular-nums ${ratingColour(p.rating!)}`}>{p.rating!.toFixed(1)}</span>
                            <span className="min-w-0 flex-1 truncate text-[14px]">{p.name}</span>
                            <span className="text-[12px] text-white/50">{p.pts} pts · {p.reb} reb · {p.ast} ast</span>
                            <TeamBadge name={p.team.name} logoUrl={p.team.logoUrl || undefined} size={16} />
                          </button>
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </section>
            )}

            {votes && (votes.winner.open || votes.winner.total > 0) && (
              <section className="rounded-2xl bg-[#1B1D25] p-4" aria-label="Who will win">
                <div className="mb-3 flex items-baseline justify-between">
                  <h3 className="text-[16px] font-semibold">Who will win?</h3>
                  <span className="text-[12px] text-white/45">{votes.winner.total} {votes.winner.total === 1 ? 'vote' : 'votes'}</span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {(['home', 'away'] as const).map((k) => {
                    const n = votes.winner[k]; const show = !votes.winner.open || !!votes.winner.mine
                    return (
                      <button key={k} disabled={!votes.winner.open || vote.isPending || !signedIn} onClick={() => vote.mutate(k)} aria-pressed={votes.winner.mine === k}
                        className={`flex h-12 items-center justify-between rounded-full border px-3 ${votes.winner.mine === k ? 'border-[#8C8CFF] bg-[#8C8CFF]/15' : 'border-white/10 bg-black/25'}`}>
                        <TeamBadge name={s[k].name} logoUrl={s[k].logoUrl || undefined} size={22} />
                        {show && <span className="text-[14px] font-semibold tabular-nums">{votes.winner.total ? Math.round((n / votes.winner.total) * 100) : 0}%</span>}
                      </button>
                    )
                  })}
                </div>
                <p className="mt-2 text-[12px] text-white/45">{!votes.winner.open ? 'Predictions closed at tip-off.' : !signedIn ? 'Sign in to predict. It’s just for fun.' : 'Just for fun: nobody wins anything.'}</p>
              </section>
            )}

            <section className="rounded-2xl bg-[#1B1D25] p-4" aria-label="Game info">
              <ul className="space-y-3 text-[14px]">
                <li><button onClick={() => router.push(`/app/league/${s.competition._id}`)} className="flex w-full items-center gap-3 text-left"><Trophy size={18} className="text-white/50" /><span className="flex-1 truncate">{s.competition.name}{fixture.roundId?.name ? `, ${fixture.roundId.name}` : ''}</span><span className="text-[#8C8CFF]">›</span></button></li>
                {fixture.kickoffAt && <li className="flex items-center gap-3"><Calendar size={18} className="text-white/50" />{new Date(fixture.kickoffAt).toLocaleString([], { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</li>}
                {fixture.venue && <li className="flex items-center gap-3"><MapPin size={18} className="text-white/50" />{fixture.venue}</li>}
                <li className="text-[12px] text-white/45">4 × {s.settings.quarterMinutes} min quarters · {s.settings.overtimeMinutes} min overtime</li>
              </ul>
            </section>
          </>
        )}

        {tab === 'box' && (
          started ? <><BoxScoreTable team={s.home} foulLimit={s.settings.foulLimit} link /><BoxScoreTable team={s.away} foulLimit={s.settings.foulLimit} link /></>
            : <p className="py-16 text-center text-sm text-white/50">The box score fills in once the game tips off.</p>
        )}

        {tab === 'commentary' && (
          s.recent.length ? (
            <ul className="rounded-2xl bg-[#1B1D25] px-4">
              {s.recent.map((r) => (
                <li key={r._id} className="flex gap-3 border-t border-white/5 py-3 first:border-t-0">
                  <span className="w-16 shrink-0 text-[12px] tabular-nums text-white/45">{r.period ? (r.period > 4 ? 'OT' : `Q${r.period}`) : ''} {r.clock || ''}</span>
                  <span className="text-[14px] text-white/85">{r.description}</span>
                </li>
              ))}
            </ul>
          ) : <p className="py-16 text-center text-sm text-white/50">Play-by-play appears once the game starts.</p>
        )}

        {tab === 'standings' && (
          <StandingsTables leagueId={s.competition._id} onlyTeamIds={[s.home._id, s.away._id]} showFollow={false} basketball />
        )}
      </div>
    </div>
  )
}
