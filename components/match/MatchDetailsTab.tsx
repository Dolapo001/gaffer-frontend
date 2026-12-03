'use client'

import { useMemo } from 'react'
import { useRouter } from 'next/navigation'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Calendar, MapPin, Trophy } from 'lucide-react'
import { calculatePlayerRating, eventsForPlayer } from '@/lib/ratingsEngine'
import { getMatchVotes, voteOnMatch } from '@/lib/services/fixture.service'
import { useAuthStore } from '@/store/authStore'
import { useToastStore } from '@/store/toastStore'
import { getErrorMessage } from '@/lib/api'
import { TeamBadge } from '@/components/ui/TeamBadge'
import { Avatar } from './PitchKit'

const idOf = (v: any) => (v && typeof v === 'object' ? String(v._id) : v ? String(v) : '')
const kind = (e: any) => String(e.rawType || e.type || '').toLowerCase()
const nameOf = (p: any) => (p && typeof p === 'object' ? (p.displayName || '').trim() || p.lastName || p.firstName || 'Player' : null)
const ratingColour = (r: number) => (r >= 7 ? 'bg-[#16A34A] text-white' : r >= 6 ? 'bg-[#EAB308] text-black' : 'bg-[#DC2626] text-white')

interface Rated { id: string; name: string; position?: string; photoUrl?: string; teamName: string; teamLogo?: string | null; rating: number }

/** Everyone who played (starters and substitutes who came on), with their rating. */
function ratedPlayers(lineups: any, events: any[], teams: { home: any; away: any }): Rated[] {
  if (!lineups) return []
  const out: Rated[] = []
  const cameOn = new Set(events.filter((e) => kind(e) === 'substitution').map((e) => idOf(e.playerInId)))
  for (const [side, team] of [['homeTeam', teams.home], ['awayTeam', teams.away]] as const) {
    const l = lineups[side]
    if (!l) continue
    const players = [...(l.players || []), ...((l.bench || []).filter((p: any) => cameOn.has(String(p?._id))))]
    for (const p of players) {
      if (!p?._id) continue
      const rating = p.rating != null ? Number(p.rating) : calculatePlayerRating(p.position || 'MID', eventsForPlayer(String(p._id), events))
      out.push({ id: String(p._id), name: nameOf(p) || 'Player', position: p.position, photoUrl: p.photoUrl || p.picture, teamName: team?.name || '', teamLogo: team?.logoUrl, rating })
    }
  }
  return out.sort((a, b) => b.rating - a.rating)
}

/**
 * The match at a glance: the key moments by minute (goals with the assist, cards, substitutions, half time and full
 * time), player of the match (the organiser's pick, the best ratings and the fans' vote), who fans think will win,
 * and where and when it is played.
 */
export function MatchDetailsTab({ fixture, events, lineups, matchId }: { fixture: any; events: any[]; lineups: any; matchId: string }) {
  const router = useRouter()
  const qc = useQueryClient()
  const toast = useToastStore()
  const signedIn = useAuthStore((s) => s.isAuthenticated)
  const home = fixture.homeTeamId && typeof fixture.homeTeamId === 'object' ? fixture.homeTeamId : { name: 'Home' }
  const away = fixture.awayTeamId && typeof fixture.awayTeamId === 'object' ? fixture.awayTeamId : { name: 'Away' }
  const homeId = idOf(fixture.homeTeamId)
  const started = fixture.status !== 'scheduled' && fixture.status !== 'postponed' && fixture.status !== 'cancelled'

  const { data: votes } = useQuery({
    queryKey: ['match-votes', matchId],
    queryFn: () => getMatchVotes(matchId),
    refetchInterval: ['live', 'halftime'].includes(fixture.status) ? 30_000 : false,
    throwOnError: false,
  })
  const vote = useMutation({
    mutationFn: (v: { kind: 'winner' | 'motm'; choice: string }) => voteOnMatch(matchId, v.kind, v.choice),
    onSuccess: (data) => qc.setQueryData(['match-votes', matchId], data),
    onError: (e) => toast.addToast(getErrorMessage(e), 'error'),
  })

  // Key moments, oldest first, with the running score; shown newest first like a score app
  const moments = useMemo(() => {
    const keep = ['goal', 'own_goal', 'penalty_scored', 'penalty_missed', 'yellow_card', 'red_card', 'substitution', 'halftime', 'fulltime']
    const list = [...events]
      .filter((e) => keep.includes(kind(e)))
      .sort((a, b) => (a.minute ?? 0) - (b.minute ?? 0) || new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
    let h = 0
    let a = 0
    return list.map((e) => {
      const k = kind(e)
      const isHome = idOf(e.teamId) === homeId
      if (k === 'goal' || k === 'penalty_scored') isHome ? h++ : a++
      if (k === 'own_goal') isHome ? a++ : h++
      return { e, k, isHome, score: `${h} - ${a}` }
    }).reverse()
  }, [events, homeId])

  const rated = useMemo(() => ratedPlayers(lineups, events, { home, away }), [lineups, events, home, away])
  const organiserPick = useMemo(() => {
    const m = [...events].reverse().find((e) => ['motm', 'motm_award'].includes(kind(e)) && e.playerId)
    if (!m) return null
    return rated.find((r) => r.id === idOf(m.playerId)) || { id: idOf(m.playerId), name: nameOf(m.playerId) || 'Player', teamName: idOf(m.teamId) === homeId ? home.name : away.name, rating: 0 } as Rated
  }, [events, rated, homeId, home.name, away.name])
  const topRated = rated.slice(0, 3)

  const kickoff = fixture.kickoffAt ? new Date(fixture.kickoffAt) : null
  const round = fixture.roundId && typeof fixture.roundId === 'object' ? fixture.roundId.name : null
  const competition = fixture.competitionId && typeof fixture.competitionId === 'object' ? fixture.competitionId : null

  const Card = ({ children, label }: { children: React.ReactNode; label?: string }) => (
    <section className="rounded-2xl bg-[#1B1D25] p-4" aria-label={label}>{children}</section>
  )

  return (
    <div className="flex flex-col gap-3">
      {/* Key moments */}
      {started && moments.length > 0 && (
        <Card label="Key moments">
          <ul className="space-y-0.5">
            {moments.map(({ e, k, isHome, score }) => {
              if (k === 'halftime' || k === 'fulltime') {
                return (
                  <li key={e._id || e.id} className="flex items-center gap-3 py-2">
                    <span className="h-px flex-1 bg-white/10" />
                    <span className="font-body text-[12px] font-semibold text-white/70">{k === 'halftime' ? 'HT' : 'FT'} {score}</span>
                    <span className="h-px flex-1 bg-white/10" />
                  </li>
                )
              }
              const minute = `${e.minute ?? 0}'${e.extraMinute ? `+${e.extraMinute}` : ''}`
              let icon: React.ReactNode = null
              let main = ''
              let sub = ''
              if (k === 'goal' || k === 'penalty_scored' || k === 'own_goal') {
                icon = <span className="rounded-full border border-[#8C8CFF] px-2 py-0.5 font-body text-[13px] font-bold tabular-nums text-white">{score}</span>
                main = nameOf(e.playerId) || (k === 'own_goal' ? 'Own goal' : 'Goal')
                sub = k === 'own_goal' ? 'Own goal' : k === 'penalty_scored' ? 'Penalty' : nameOf(e.assistPlayerId) ? `Assist: ${nameOf(e.assistPlayerId)}` : ''
              } else if (k === 'penalty_missed') {
                icon = <span className="font-body text-[12px] font-bold text-red-400">✕ Pen</span>
                main = nameOf(e.playerId) || 'Penalty missed'
                sub = 'Missed penalty'
              } else if (k === 'yellow_card' || k === 'red_card') {
                const second = e.metadata?.isSecondYellow
                icon = <span className="inline-block h-[15px] w-[11px] rounded-[2px]" style={{ background: k === 'red_card' || second ? '#DC2626' : '#FACC15' }} />
                main = e.isCoach ? e.coachName || 'Coach' : nameOf(e.playerId) || 'Card'
                sub = e.isCoach ? 'Coach' : second ? 'Second yellow' : ''
              } else if (k === 'substitution') {
                icon = <span className="font-body text-[14px]" aria-label="Substitution"><span className="text-[#16A34A]">↑</span><span className="text-red-400">↓</span></span>
                main = nameOf(e.playerInId) || 'Substitution'
                sub = nameOf(e.playerOutId) ? `Off: ${nameOf(e.playerOutId)}` : ''
              }
              return (
                <li key={e._id || e.id} className={`flex items-center gap-2.5 py-2 ${isHome ? '' : 'flex-row-reverse text-right'}`}>
                  <span className="w-9 shrink-0 font-body text-[13px] tabular-nums text-white/60">{minute}</span>
                  <span className="shrink-0">{icon}</span>
                  <span className="min-w-0">
                    <span className="block truncate font-body text-[14px] font-medium text-white">{main}</span>
                    {sub && <span className="block truncate font-body text-[12px] text-white/50">{sub}</span>}
                  </span>
                </li>
              )
            })}
          </ul>
        </Card>
      )}

      {/* Player of the match */}
      {started && (organiserPick || topRated.length > 0 || votes?.motm.open || (votes?.motm.total ?? 0) > 0) && (
        <Card label="Player of the match">
          <h3 className="mb-3 text-center font-body text-[16px] font-semibold text-white">Player of the Match</h3>
          <div className="grid grid-cols-2 gap-2">
            {[
              { label: organiserPick ? 'Organiser’s pick' : 'Top rated', p: organiserPick || topRated[0], extra: organiserPick ? null : topRated[0]?.rating },
              { label: 'Fans’ pick', p: rated.find((r) => r.id === votes?.motm.players[0]?.playerId), extra: null, pct: votes?.motm.total ? Math.round(((votes.motm.players[0]?.votes ?? 0) / votes.motm.total) * 100) : null },
            ].map((c, i) => (
              <div key={i} className="flex flex-col items-center gap-1.5 rounded-xl bg-black/25 px-2 py-3 text-center">
                <span className="font-body text-[12px] text-white/55">{c.label}</span>
                {c.p ? (
                  <>
                    <Avatar photoUrl={c.p.photoUrl} size={52} />
                    <span className="max-w-full truncate font-body text-[14px] font-semibold text-white">{c.p.name}</span>
                    <span className="flex items-center gap-1 font-body text-[12px] text-white/50"><TeamBadge name={c.p.teamName} logoUrl={c.p.teamLogo || undefined} size={14} />{c.p.teamName}</span>
                    {c.extra != null && <span className={`rounded px-2 py-0.5 font-body text-[13px] font-bold tabular-nums ${ratingColour(c.extra)}`}>{c.extra.toFixed(1)}</span>}
                    {'pct' in c && c.pct != null && <span className="font-body text-[12px] text-white/60">{c.pct}% · {votes?.motm.total} votes</span>}
                  </>
                ) : (
                  <span className="py-6 font-body text-[12px] text-white/40">{i === 1 ? (votes?.motm.open ? 'No votes yet' : 'Voting opens in the second half') : '—'}</span>
                )}
              </div>
            ))}
          </div>

          {topRated.length > 0 && (
            <ul className="mt-3 space-y-1">
              {topRated.map((r) => (
                <li key={r.id}>
                  <button onClick={() => router.push(`/app/player/${r.id}`)} className="flex w-full items-center gap-2.5 py-1.5 text-left">
                    <span className={`w-9 rounded px-1 py-0.5 text-center font-body text-[13px] font-bold tabular-nums ${ratingColour(r.rating)}`}>{r.rating.toFixed(1)}</span>
                    <Avatar photoUrl={r.photoUrl} size={28} />
                    <span className="min-w-0 flex-1 truncate font-body text-[14px] text-white">{r.name}</span>
                    <TeamBadge name={r.teamName} logoUrl={r.teamLogo || undefined} size={16} />
                  </button>
                </li>
              ))}
            </ul>
          )}

          {votes?.motm.open && rated.length > 0 && (
            <details className="mt-3 rounded-xl bg-black/25 px-3 py-2">
              <summary className="cursor-pointer font-body text-[13px] font-semibold text-[#8C8CFF]">
                {votes.motm.mine ? 'Change your vote' : 'Vote for the fans’ player of the match'}
              </summary>
              {!signedIn ? (
                <p className="py-2 font-body text-[12px] text-white/55">Sign in to vote.</p>
              ) : (
                <ul className="max-h-64 overflow-y-auto py-1">
                  {rated.map((r) => (
                    <li key={r.id}>
                      <button
                        onClick={() => vote.mutate({ kind: 'motm', choice: r.id })}
                        disabled={vote.isPending}
                        aria-pressed={votes.motm.mine === r.id}
                        className={`flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left ${votes.motm.mine === r.id ? 'bg-[#8C8CFF]/20' : ''}`}
                      >
                        <span className="min-w-0 flex-1 truncate font-body text-[13px] text-white">{r.name}</span>
                        <span className="font-body text-[11px] text-white/40">{r.teamName}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </details>
          )}
        </Card>
      )}

      {/* Who will win? */}
      {votes && (votes.winner.open || votes.winner.total > 0) && (
        <Card label="Who will win">
          <div className="mb-3 flex items-baseline justify-between">
            <h3 className="font-body text-[16px] font-semibold text-white">Who will win?</h3>
            <span className="font-body text-[12px] text-white/45">{votes.winner.total} {votes.winner.total === 1 ? 'vote' : 'votes'}</span>
          </div>
          {(() => {
            const showResults = !votes.winner.open || !!votes.winner.mine
            const pct = (n: number) => (votes.winner.total ? Math.round((n / votes.winner.total) * 100) : 0)
            const options = [
              { key: 'home', label: <TeamBadge name={home.name} logoUrl={home.logoUrl || undefined} size={22} />, n: votes.winner.home, aria: home.name },
              { key: 'draw', label: <span className="font-body text-[14px] font-semibold text-white">X</span>, n: votes.winner.draw, aria: 'Draw' },
              { key: 'away', label: <TeamBadge name={away.name} logoUrl={away.logoUrl || undefined} size={22} />, n: votes.winner.away, aria: away.name },
            ]
            return (
              <div className="grid grid-cols-3 gap-2">
                {options.map((o) => (
                  <button
                    key={o.key}
                    disabled={!votes.winner.open || vote.isPending || !signedIn}
                    onClick={() => vote.mutate({ kind: 'winner', choice: o.key })}
                    aria-label={`${o.aria}${showResults ? `, ${pct(o.n)}%` : ''}`}
                    aria-pressed={votes.winner.mine === o.key}
                    className={`flex h-12 items-center justify-between rounded-full border px-3 ${votes.winner.mine === o.key ? 'border-[#8C8CFF] bg-[#8C8CFF]/15' : 'border-white/10 bg-black/25'} disabled:cursor-default`}
                  >
                    {o.label}
                    {showResults && <span className="font-body text-[14px] font-semibold tabular-nums text-white">{pct(o.n)}%</span>}
                  </button>
                ))}
              </div>
            )
          })()}
          <p className="mt-2 font-body text-[12px] text-white/45">
            {!votes.winner.open ? 'Predictions closed at kick-off.' : !signedIn ? 'Sign in to predict. It’s just for fun.' : votes.winner.mine ? 'You can change your prediction until kick-off.' : 'Just for fun: nobody wins anything.'}
          </p>
        </Card>
      )}

      {/* Match info */}
      <Card label="Match info">
        <ul className="space-y-3 font-body text-[14px] text-white">
          {competition && (
            <li>
              <button onClick={() => router.push(`/app/league/${idOf(competition)}`)} className="flex w-full items-center gap-3 text-left">
                <Trophy size={18} className="shrink-0 text-white/50" />
                <span className="min-w-0 flex-1 truncate">{competition.name}{round ? `, ${round}` : ''}</span>
                <span className="text-[#8C8CFF]">›</span>
              </button>
            </li>
          )}
          {kickoff && (
            <li className="flex items-center gap-3">
              <Calendar size={18} className="shrink-0 text-white/50" />
              <span>{kickoff.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })} · {kickoff.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
            </li>
          )}
          {fixture.venue && (
            <li className="flex items-center gap-3">
              <MapPin size={18} className="shrink-0 text-white/50" />
              <span>{typeof fixture.venue === 'object' ? fixture.venue.name || '' : fixture.venue}</span>
            </li>
          )}
        </ul>
      </Card>
    </div>
  )
}
