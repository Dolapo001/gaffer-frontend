'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ChevronLeft, Pause, Play, Undo2, RotateCcw } from 'lucide-react'
import {
  basketballAction, basketballClock, basketballForfeit, basketballEndGame, basketballEndPeriod, basketballNextPeriod, basketballUndo,
  fmtClock, getBasketballState, liveRemaining, startBasketballGame, type BBAction, type BBLine, type BBState,
} from '@/lib/services/basketball.service'
import { listLineups, saveLineup } from '@/lib/services/fixture.service'
import { listPlayers } from '@/lib/services/team.service'
import { useToast } from '@/store/toastStore'
import { useUIStore } from '@/store/uiStore'
import { setBenchRating } from '@/lib/services/fixture.service'
import { getErrorMessage } from '@/lib/api'
import { TeamBadge } from '@/components/ui/TeamBadge'
import { BoxScoreTable } from './BoxScoreTable'

type Side = 'home' | 'away'
const flat = (p: any) => {
  const inner = p?.playerId && typeof p.playerId === 'object' ? p.playerId : p
  return { _id: String(inner?._id || p?._id), name: (inner?.displayName || '').trim() || [inner?.firstName, inner?.lastName].filter(Boolean).join(' ') || 'Player', jerseyNumber: inner?.jerseyNumber ?? p?.jerseyNumber ?? null, role: p?.role }
}

/** Before tip-off: each team's 5 starters and bench, saved as the lineup. */
function LineupSetup({ fixtureId, side, team, onSaved }: { fixtureId: string; side: Side; team: { _id: string; name: string }; onSaved: () => void }) {
  const { addToast } = useToast()
  const { data: squad = [] } = useQuery({ queryKey: ['team-players', team._id], queryFn: () => listPlayers(team._id) })
  const { data: lineups } = useQuery({ queryKey: ['lineups', fixtureId], queryFn: () => listLineups(fixtureId) })
  const players = useMemo(() => (squad as any[]).map(flat).filter((p) => p.role !== 'coach'), [squad])
  const saved = (lineups as any)?.[side === 'home' ? 'homeTeam' : 'awayTeam']
  const [pick, setPick] = useState<Record<string, 'start' | 'bench' | 'out'> | null>(null)
  useEffect(() => {
    if (pick || !players.length) return
    const starters = new Set((saved?.players || []).map((p: any) => String(p._id)))
    setPick(Object.fromEntries(players.map((p) => [p._id, starters.has(p._id) ? 'start' : 'bench'])))
  }, [players, saved, pick])
  const [busy, setBusy] = useState(false)
  if (!pick) return <div className="h-24 animate-pulse rounded-2xl bg-white/5" />
  const starters = Object.entries(pick).filter(([, v]) => v === 'start').map(([k]) => k)
  const bench = Object.entries(pick).filter(([, v]) => v === 'bench').map(([k]) => k)
  const cycle = (id: string) => setPick({ ...pick, [id]: pick[id] === 'start' ? 'bench' : pick[id] === 'bench' ? 'out' : starters.length < 5 ? 'start' : 'bench' })
  const save = async () => {
    setBusy(true)
    try { await saveLineup(fixtureId, { teamId: team._id, starters, bench }); addToast(`${team.name} lineup saved`, 'success'); onSaved() }
    catch (e) { addToast(getErrorMessage(e), 'error') }
    finally { setBusy(false) }
  }
  return (
    <section className="rounded-2xl border border-white/5 bg-white/5 p-4 space-y-3" aria-label={`${team.name} lineup`}>
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-bold text-white">{team.name}</h3>
        <span className={`text-xs font-bold ${starters.length === 5 ? 'text-green-400' : 'text-yellow-400'}`}>{starters.length}/5 starters</span>
      </div>
      <p className="text-xs text-white/45">Tap a player: starter → bench → not playing.</p>
      <div className="grid grid-cols-2 gap-2">
        {players.map((p) => (
          <button key={p._id} onClick={() => cycle(p._id)} aria-label={`${p.name}: ${pick[p._id]}`}
            className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left ${pick[p._id] === 'start' ? 'border-[#FF5C00] bg-[#FF5C00]/15' : pick[p._id] === 'bench' ? 'border-white/10 bg-black/20' : 'border-white/5 opacity-40'}`}>
            <span className="w-6 text-xs tabular-nums text-white/50">{p.jerseyNumber ?? ''}</span>
            <span className="min-w-0 flex-1 truncate text-sm text-white">{p.name}</span>
            <span className="text-[10px] font-bold uppercase text-white/50">{pick[p._id] === 'start' ? 'Start' : pick[p._id] === 'bench' ? 'Bench' : 'Out'}</span>
          </button>
        ))}
      </div>
      <button onClick={save} disabled={busy || starters.length !== 5} className="h-11 w-full rounded-full bg-[#FF5C00] text-sm font-bold text-white disabled:opacity-40">
        {busy ? 'Saving…' : starters.length !== 5 ? 'Pick 5 starters' : 'Save lineup'}
      </button>
    </section>
  )
}

const BTN = 'h-12 rounded-xl text-sm font-bold active:scale-95 transition-transform disabled:opacity-40'

/**
 * The basketball console: game clock, quarters, and one tap per action. Several organisers can record the same game
 * at once (one per team works well): everything goes to the server and this screen refreshes every 2 seconds.
 */
export function BasketballConsole({ fixtureId }: { fixtureId: string }) {
  const router = useRouter()
  const qc = useQueryClient()
  const { addToast } = useToast()
  const key = ['bb-state', fixtureId]
  const { data: state, dataUpdatedAt, refetch } = useQuery({ queryKey: key, queryFn: () => getBasketballState(fixtureId), refetchInterval: 2000 })
  const { data: lineups } = useQuery({ queryKey: ['lineups', fixtureId], queryFn: () => listLineups(fixtureId) })
  const [side, setSide] = useState<Side>('home')
  const [player, setPlayer] = useState<BBLine | null>(null)
  const [assistFor, setAssistFor] = useState<{ teamId: string; scorerId: string } | null>(null)
  const [subOut, setSubOut] = useState<BBLine | null>(null)
  const [forfeitSide, setForfeitSide] = useState<Side | null>(null)
  const [rating, setRating] = useState<{ player: BBLine; teamId: string; value: number } | null>(null)
  // The console is full screen: the bottom menu would cover the action buttons
  const { hideNavbar, showNavbar } = useUIStore()
  useEffect(() => { hideNavbar(); return () => showNavbar() }, [hideNavbar, showNavbar])
  const [busy, setBusy] = useState(false)
  const [, tick] = useState(0)
  const receivedAt = useRef(Date.now())
  useEffect(() => { receivedAt.current = Date.now() }, [dataUpdatedAt])
  useEffect(() => { const t = setInterval(() => tick((n) => n + 1), 250); return () => clearInterval(t) }, [])

  const run = async (fn: () => Promise<BBState>, ok?: string) => {
    setBusy(true)
    try { const s = await fn(); qc.setQueryData(key, s); receivedAt.current = Date.now(); if (ok) addToast(ok, 'success') }
    catch (e) { addToast(getErrorMessage(e), 'error') }
    finally { setBusy(false) }
  }
  if (!state) return <div className="min-h-screen bg-[#181928] p-6"><div className="h-40 animate-pulse rounded-2xl bg-white/5" /></div>

  const team = state[side]
  const other = state[side === 'home' ? 'away' : 'home']
  const coachName = (lineups as any)?.[side === 'home' ? 'homeTeam' : 'awayTeam']?.coach?.name
  const remaining = liveRemaining(state, receivedAt.current)
  const live = state.status === 'live'
  const ended = state.status === 'completed'
  const act = (action: BBAction, extra: Record<string, unknown> = {}) =>
    run(() => basketballAction(fixtureId, { action, teamId: team._id, clientEventId: `${Date.now()}-${Math.random().toString(36).slice(2)}`, ...extra } as any))
  const onCourt = team.players.filter((p) => p.onCourt)
  const bench = team.players.filter((p) => !p.onCourt)

  const tap = async (action: BBAction, extra: Record<string, unknown> = {}) => {
    if (!player) return
    const scorer = player
    setPlayer(null)
    await act(action, { playerId: scorer.playerId, ...extra })
    if (action === 'made' && (extra.points === 2 || extra.points === 3)) setAssistFor({ teamId: team._id, scorerId: scorer.playerId })
  }

  return (
    <div className="mx-auto min-h-screen max-w-xl bg-[#181928] pb-16 text-white">
      <header className="sticky top-0 z-20 border-b border-white/5 bg-[#181928]/95 px-4 pb-3 pt-[max(env(safe-area-inset-top),12px)] backdrop-blur">
        <div className="flex items-center gap-2">
          <button onClick={() => router.back()} aria-label="Back" className="flex h-9 w-9 items-center justify-center rounded-full bg-white/5"><ChevronLeft size={18} /></button>
          <span className="flex-1 truncate text-xs font-bold uppercase tracking-widest text-white/40">{state.competition.name}</span>
          <span className={`text-xs font-bold ${live ? 'text-red-400' : 'text-white/50'}`}>{live ? 'LIVE' : ended ? (state.forfeit ? 'FINAL · FORFEIT' : 'FINAL') : 'NOT STARTED'}</span>
        </div>
        <div className="mt-3 grid grid-cols-[1fr_auto_1fr] items-center gap-2">
          {(['home', 'away'] as const).map((s, i) => (
            <div key={s} className={`flex flex-col items-center ${i === 1 ? 'order-3' : ''}`}>
              <TeamBadge name={state[s].name} logoUrl={state[s].logoUrl || undefined} size={36} />
              <span className="mt-1 max-w-full truncate text-xs font-bold">{state[s].shortName || state[s].name}</span>
              <span className="text-[10px] text-white/45">Fouls {state[s].teamFouls}{state[s].inBonus ? ' · BONUS' : ''} · TO {state[s].timeouts}</span>
            </div>
          ))}
          <div className="order-2 flex flex-col items-center">
            <span className="text-3xl font-black tabular-nums">{state.score.home} - {state.score.away}</span>
            <span className="text-xs font-bold text-white/60">{state.clock.label}</span>
          </div>
        </div>
        {live && (
          <div className="mt-3 flex items-center justify-center gap-2">
            <button disabled={busy} onClick={() => run(() => basketballClock(fixtureId, 'adjust', -10))} className="h-9 w-11 rounded-lg bg-white/5 text-xs">-10s</button>
            <button disabled={busy} onClick={() => run(() => basketballClock(fixtureId, 'adjust', -1))} className="h-9 w-9 rounded-lg bg-white/5 text-xs">-1</button>
            <span className={`min-w-[96px] text-center text-3xl font-black tabular-nums ${state.clock.running ? 'text-white' : 'text-yellow-300'}`} aria-label="Game clock">{fmtClock(remaining)}</span>
            <button disabled={busy} onClick={() => run(() => basketballClock(fixtureId, 'adjust', 1))} className="h-9 w-9 rounded-lg bg-white/5 text-xs">+1</button>
            <button disabled={busy} onClick={() => run(() => basketballClock(fixtureId, 'adjust', 10))} className="h-9 w-11 rounded-lg bg-white/5 text-xs">+10s</button>
          </div>
        )}
        {live && (
          <div className="mt-2 flex gap-2">
            {!state.clock.periodOver ? (
              <>
                <button disabled={busy || remaining <= 0} onClick={() => run(() => basketballClock(fixtureId, state.clock.running ? 'pause' : 'start'))}
                  className={`${BTN} flex flex-1 items-center justify-center gap-2 ${state.clock.running ? 'bg-yellow-400 text-black' : 'bg-green-500 text-black'}`}>
                  {state.clock.running ? <><Pause size={16} /> Pause clock</> : <><Play size={16} /> Start clock</>}
                </button>
                <button disabled={busy} onClick={() => run(() => basketballEndPeriod(fixtureId), `End of ${state.clock.label}`)} className={`${BTN} flex-1 bg-white/10 text-white`}>End {state.clock.label}</button>
              </>
            ) : state.clock.period >= 4 && state.score.home !== state.score.away ? (
              <button disabled={busy} onClick={() => run(() => basketballEndGame(fixtureId), 'Game over')} className={`${BTN} flex-1 bg-[#FF5C00] text-white`}>End game: final {state.score.home}-{state.score.away}</button>
            ) : (
              <button disabled={busy} onClick={() => run(() => basketballNextPeriod(fixtureId))} className={`${BTN} flex-1 bg-green-500 text-black`}>
                {state.clock.period >= 4 ? 'Start overtime' : `Start Q${state.clock.period + 1}`}
              </button>
            )}
          </div>
        )}
      </header>

      <main className="space-y-4 px-4 pt-4">
        {state.status === 'scheduled' && (
          <>
            <LineupSetup fixtureId={fixtureId} side="home" team={state.home} onSaved={() => refetch()} />
            <LineupSetup fixtureId={fixtureId} side="away" team={state.away} onSaved={() => refetch()} />
            <button disabled={busy || !state.lineupsReady} onClick={() => run(() => startBasketballGame(fixtureId), 'Tip-off!')} className={`${BTN} w-full bg-green-500 text-black`}>
              {state.lineupsReady ? 'Start the game (tip-off)' : 'Save both lineups (5 starters each) to start'}
            </button>
            <section className="space-y-2 rounded-2xl border border-white/5 bg-white/5 p-4" aria-label="Forfeit">
              <p className="text-sm font-bold text-white">A team didn&apos;t turn up?</p>
              <p className="text-xs text-white/50">The other team wins 20-0 and the absent team gets 0 points in the table.</p>
              <div className="grid grid-cols-2 gap-2">
                {(['home', 'away'] as const).map((s) => (
                  <button key={s} disabled={busy} onClick={() => setForfeitSide(s)} className={`${BTN} bg-white/10 text-white`}>{state[s].shortName || state[s].name} absent</button>
                ))}
              </div>
            </section>
          </>
        )}

        {(live || ended) && (
          <>
            <div className="grid grid-cols-2 rounded-full bg-white/5 p-1" role="tablist" aria-label="Team">
              {(['home', 'away'] as const).map((s) => (
                <button key={s} role="tab" aria-selected={side === s} onClick={() => setSide(s)}
                  className={`truncate rounded-full py-2 text-xs font-bold uppercase tracking-wider ${side === s ? 'bg-white text-black' : 'text-white/60'}`}>
                  {state[s].shortName || state[s].name} · {state.score[s]}
                </button>
              ))}
            </div>

            <section aria-label="On court">
              <p className="mb-2 text-[10px] font-bold uppercase tracking-widest text-white/40">On court · tap a player</p>
              <div className="grid grid-cols-2 gap-2">
                {onCourt.map((p) => (
                  <button key={p.playerId} onClick={() => setPlayer(p)} className="rounded-xl border border-white/10 bg-white/5 px-3 py-3 text-left active:scale-95">
                    <span className="flex items-baseline gap-2">
                      <span className="text-xs tabular-nums text-white/50">{p.jerseyNumber ?? ''}</span>
                      <span className="min-w-0 flex-1 truncate text-sm font-bold">{p.name}</span>
                    </span>
                    <span className="mt-1 flex gap-3 text-[11px] text-white/60">
                      <span>{p.pts} pts</span><span>{p.reb} reb</span><span>{p.ast} ast</span>
                      <span className={p.pf >= state.settings.foulLimit - 1 ? 'font-bold text-red-400' : ''}>{p.pf} PF</span>
                      {p.rating != null && <span className="ml-auto font-bold tabular-nums text-white/80">{p.rating.toFixed(1)}</span>}
                    </span>
                  </button>
                ))}
              </div>
            </section>

            <div className="grid grid-cols-2 gap-2">
              <button disabled={busy} onClick={() => act('timeout')} className={`${BTN} bg-white/10`}>Timeout {team.shortName || team.name}</button>
              <button disabled={busy} onClick={() => act('foul', { isCoach: true, kind: 'technical', coachName })} className={`${BTN} bg-white/10`}>Coach technical</button>
            </div>

            <section aria-label="Latest actions" className="rounded-2xl border border-white/5 bg-white/5 p-3">
              <p className="mb-1 text-[10px] font-bold uppercase tracking-widest text-white/40">Latest · tap ↶ to undo a wrong tap</p>
              <ul>
                {state.recent.filter((r) => r.type.startsWith('bb_') && !r.type.startsWith('bb_period') || r.type === 'substitution').slice(0, 8).map((r) => (
                  <li key={r._id} className="flex items-center gap-2 border-t border-white/5 py-2 first:border-t-0">
                    <span className="w-14 text-[11px] tabular-nums text-white/40">{r.period ? `Q${r.period > 4 ? 'OT' : r.period}` : ''} {r.clock}</span>
                    <span className="min-w-0 flex-1 truncate text-xs text-white/80">{r.description}</span>
                    <button disabled={busy} onClick={() => run(() => basketballUndo(fixtureId, r._id), 'Undone')} aria-label={`Undo: ${r.description}`} className="flex h-8 w-8 items-center justify-center rounded-full bg-white/5"><Undo2 size={14} /></button>
                  </li>
                ))}
              </ul>
            </section>

            <BoxScoreTable team={team} foulLimit={state.settings.foulLimit} />
            <BoxScoreTable team={other} foulLimit={state.settings.foulLimit} />
          </>
        )}
      </main>

      {/* Forfeit: confirm before ending the game */}
      {forfeitSide && (
        <div className="fixed inset-0 z-[300] flex items-center justify-center p-6" role="dialog" aria-modal="true" aria-label="Confirm forfeit">
          <div className="absolute inset-0 bg-black/70" onClick={() => setForfeitSide(null)} />
          <div className="relative w-full max-w-sm space-y-4 rounded-3xl bg-[#1C1F2D] p-6">
            <h3 className="text-lg font-bold">{state[forfeitSide].name} didn&apos;t turn up?</h3>
            <p className="text-sm text-white/70">{state[forfeitSide === 'home' ? 'away' : 'home'].name} win 20-0. {state[forfeitSide].name} get 0 points in the table. The game ends.</p>
            <div className="flex gap-2">
              <button onClick={() => setForfeitSide(null)} className={`${BTN} flex-1 bg-white/10`}>Cancel</button>
              <button disabled={busy} onClick={() => { const s = forfeitSide; setForfeitSide(null); run(() => basketballForfeit(fixtureId, state[s]._id), 'Forfeit recorded') }} className={`${BTN} flex-1 bg-red-500 text-white`}>Confirm forfeit</button>
            </div>
          </div>
        </div>
      )}

      {/* Actions for the tapped player */}
      {player && (
        <div className="fixed inset-0 z-[300] mx-auto flex max-w-xl items-end" role="dialog" aria-modal="true" aria-label={`${player.name} actions`}>
          <div className="absolute inset-0 bg-black/70" onClick={() => setPlayer(null)} />
          <div className="relative w-full space-y-2 rounded-t-3xl bg-[#1C1F2D] p-4 pb-8">
            <p className="text-center text-sm font-bold">{player.jerseyNumber ?? ''} {player.name} · {player.pts} pts · {player.pf} fouls</p>
            <div className="grid grid-cols-3 gap-2">
              <button onClick={() => tap('made', { points: 2 })} className={`${BTN} bg-green-500 text-black`}>+2</button>
              <button onClick={() => tap('made', { points: 3 })} className={`${BTN} bg-green-500 text-black`}>+3</button>
              <button onClick={() => tap('made', { points: 1 })} className={`${BTN} bg-green-500/80 text-black`}>FT ✓</button>
              <button onClick={() => tap('miss', { points: 2 })} className={`${BTN} bg-white/10`}>Miss 2</button>
              <button onClick={() => tap('miss', { points: 3 })} className={`${BTN} bg-white/10`}>Miss 3</button>
              <button onClick={() => tap('miss', { points: 1 })} className={`${BTN} bg-white/10`}>FT ✗</button>
              <button onClick={() => tap('rebound', { kind: 'off' })} className={`${BTN} bg-blue-500/30`}>Off reb</button>
              <button onClick={() => tap('rebound', { kind: 'def' })} className={`${BTN} bg-blue-500/30`}>Def reb</button>
              <button onClick={() => tap('assist')} className={`${BTN} bg-blue-500/30`}>Assist</button>
              <button onClick={() => tap('steal')} className={`${BTN} bg-blue-500/30`}>Steal</button>
              <button onClick={() => tap('block')} className={`${BTN} bg-blue-500/30`}>Block</button>
              <button onClick={() => tap('turnover')} className={`${BTN} bg-white/10`}>Turnover</button>
              <button onClick={() => tap('foul', { kind: 'personal' })} className={`${BTN} bg-red-500/30`}>Foul</button>
              <button onClick={() => tap('foul', { kind: 'technical' })} className={`${BTN} bg-red-500/30`}>Technical</button>
              <button onClick={() => { setSubOut(player); setPlayer(null) }} className={`${BTN} bg-yellow-400/30`}>Sub off</button>
            </div>
            <button onClick={() => { setRating({ player, teamId: team._id, value: player.rating ?? 6 }); setPlayer(null) }} className={`${BTN} flex w-full items-center justify-center gap-2 bg-white/10`}>
              Rate {player.name}
              {player.rating != null && <span className="rounded bg-black/30 px-1.5 py-0.5 text-xs tabular-nums">{player.rating.toFixed(1)}{player.ratingSet ? ' · set' : ''}</span>}
            </button>
            <button onClick={() => setPlayer(null)} className="h-11 w-full text-sm text-white/50">Cancel</button>
          </div>
        </div>
      )}

      {/* Rate a player: the rating is worked out from the box score; the organiser can set their own */}
      {rating && (
        <div className="fixed inset-0 z-[300] mx-auto flex max-w-xl items-end" role="dialog" aria-modal="true" aria-label={`Rate ${rating.player.name}`}>
          <div className="absolute inset-0 bg-black/70" onClick={() => setRating(null)} />
          <div className="relative w-full space-y-4 rounded-t-3xl bg-[#1C1F2D] p-5 pb-8">
            <p className="text-center text-sm font-bold">Rate {rating.player.name}</p>
            <div className="flex items-center justify-center gap-3">
              <button aria-label="Lower by 0.5" onClick={() => setRating({ ...rating, value: Math.max(3, Math.round((rating.value - 0.5) * 10) / 10) })} className="h-11 w-11 rounded-full bg-white/10 text-sm font-bold">−.5</button>
              <button aria-label="Lower by 0.1" onClick={() => setRating({ ...rating, value: Math.max(3, Math.round((rating.value - 0.1) * 10) / 10) })} className="h-11 w-11 rounded-full bg-white/10 text-sm font-bold">−.1</button>
              <span className={`min-w-[72px] rounded-lg px-3 py-2 text-center text-2xl font-black tabular-nums ${rating.value >= 7 ? 'bg-[#16A34A]' : rating.value >= 6 ? 'bg-[#EAB308] text-black' : 'bg-[#DC2626]'}`}>{rating.value.toFixed(1)}</span>
              <button aria-label="Raise by 0.1" onClick={() => setRating({ ...rating, value: Math.min(10, Math.round((rating.value + 0.1) * 10) / 10) })} className="h-11 w-11 rounded-full bg-white/10 text-sm font-bold">+.1</button>
              <button aria-label="Raise by 0.5" onClick={() => setRating({ ...rating, value: Math.min(10, Math.round((rating.value + 0.5) * 10) / 10) })} className="h-11 w-11 rounded-full bg-white/10 text-sm font-bold">+.5</button>
            </div>
            <p className="text-center text-xs text-white/50">Fans see this rating. &ldquo;Automatic&rdquo; goes back to the one worked out from the box score.</p>
            <div className="flex gap-2">
              <button disabled={busy} onClick={() => { const r = rating; setRating(null); run(async () => { await setBenchRating(fixtureId, r.teamId, r.player.playerId, null); return getBasketballState(fixtureId) }, 'Back to the automatic rating') }} className={`${BTN} flex-1 bg-white/10`}>Automatic</button>
              <button disabled={busy} onClick={() => { const r = rating; setRating(null); run(async () => { await setBenchRating(fixtureId, r.teamId, r.player.playerId, r.value); return getBasketballState(fixtureId) }, 'Rating saved') }} className={`${BTN} flex-1 bg-[#FF5C00] text-white`}>Save rating</button>
            </div>
          </div>
        </div>
      )}

      {/* Who assisted the basket? */}
      {assistFor && (
        <div className="fixed inset-0 z-[300] mx-auto flex max-w-xl items-end" role="dialog" aria-modal="true" aria-label="Assist">
          <div className="absolute inset-0 bg-black/70" onClick={() => setAssistFor(null)} />
          <div className="relative w-full space-y-2 rounded-t-3xl bg-[#1C1F2D] p-4 pb-8">
            <p className="text-center text-sm font-bold">Assisted by?</p>
            <div className="grid grid-cols-2 gap-2">
              {state[side].players.filter((p) => p.onCourt && p.playerId !== assistFor.scorerId).map((p) => (
                <button key={p.playerId} onClick={() => { setAssistFor(null); act('assist', { playerId: p.playerId }) }} className={`${BTN} bg-blue-500/30`}>{p.jerseyNumber ?? ''} {p.name}</button>
              ))}
            </div>
            <button onClick={() => setAssistFor(null)} className={`${BTN} w-full bg-white/10`}>No assist</button>
          </div>
        </div>
      )}

      {/* Substitution: who comes on? */}
      {subOut && (
        <div className="fixed inset-0 z-[300] mx-auto flex max-w-xl items-end" role="dialog" aria-modal="true" aria-label="Substitution">
          <div className="absolute inset-0 bg-black/70" onClick={() => setSubOut(null)} />
          <div className="relative w-full space-y-2 rounded-t-3xl bg-[#1C1F2D] p-4 pb-8">
            <p className="text-center text-sm font-bold">{subOut.name} off. Who comes on?</p>
            <div className="grid max-h-[50vh] grid-cols-2 gap-2 overflow-y-auto">
              {bench.map((p) => (
                <button key={p.playerId} disabled={p.fouledOut} onClick={() => { const o = subOut; setSubOut(null); act('sub', { playerOutId: o.playerId, playerInId: p.playerId }) }} className={`${BTN} bg-white/10`}>
                  {p.jerseyNumber ?? ''} {p.name}{p.fouledOut ? ' (fouled out)' : ''}
                </button>
              ))}
            </div>
            <button onClick={() => setSubOut(null)} className="flex h-11 w-full items-center justify-center gap-1 text-sm text-white/50"><RotateCcw size={14} /> Cancel</button>
          </div>
        </div>
      )}
    </div>
  )
}
