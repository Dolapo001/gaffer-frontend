'use client'

import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Minus, Plus, ChevronDown } from 'lucide-react'
import { changeMatchStat, getMatchStats, type MatchStats } from '@/lib/services/fixture.service'
import { useToast } from '@/store/toastStore'
import { getErrorMessage } from '@/lib/api'
import { playerShortName } from '@/lib/playerName'

const TEAM_COUNTERS = ['corners', 'fouls', 'offsides']

/**
 * The console's stats sheet: +1 / -1 for each stat the tournament records, per team (corners, fouls, offsides,
 * possession) and per player (shots, key passes, saves...). Can be filled in live or after full time.
 */
export function StatsRecorder({ fixtureId, home, away, playersOf }: {
  fixtureId: string
  home: { id: string; name: string }
  away: { id: string; name: string }
  /** Everyone who played for that side (starters and substitutes who came on) */
  playersOf: (side: 'home' | 'away') => any[]
}) {
  const qc = useQueryClient()
  const { addToast } = useToast()
  const [side, setSide] = useState<'home' | 'away'>('home')
  const [open, setOpen] = useState<string | null>(null)
  const [pending, setPending] = useState<string | null>(null)
  const key = ['match-stats', fixtureId]
  const { data } = useQuery({ queryKey: key, queryFn: () => getMatchStats(fixtureId) })

  if (!data) return <div className="h-40 animate-pulse rounded-2xl bg-white/5" />
  if (!data.enabled) {
    return <p className="py-10 text-center text-sm text-white/50">This tournament doesn&apos;t record match stats. Switch them on in the tournament&apos;s Fantasy settings.</p>
  }

  const team = side === 'home' ? home : away
  const recorded = new Set(data.recorded)
  const playerKeys = data.recorded.filter((k) => !['possession', ...TEAM_COUNTERS].includes(k))

  const change = async (body: { key: string; playerId?: string; delta?: number; value?: number }) => {
    const tag = `${body.playerId || team.id}-${body.key}`
    setPending(tag)
    try {
      const next = await changeMatchStat(fixtureId, { teamId: team.id, ...body })
      qc.setQueryData<MatchStats>(key, next)
      qc.invalidateQueries({ queryKey: ['match-stats', fixtureId], refetchType: 'none' })
    } catch (e) {
      addToast(getErrorMessage(e), 'error')
    } finally {
      setPending(null)
    }
  }

  const Counter = ({ label, value, onDelta, tag }: { label: string; value: number; onDelta: (d: number) => void; tag: string }) => (
    <div className="flex items-center justify-between gap-3 py-1.5">
      <span className="min-w-0 flex-1 truncate text-sm text-white/80">{label}</span>
      <button aria-label={`One less ${label}`} disabled={value <= 0 || pending === tag} onClick={() => onDelta(-1)} className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-white disabled:opacity-30"><Minus size={16} /></button>
      <span className="w-6 text-center text-base font-bold tabular-nums text-white">{value}</span>
      <button aria-label={`One more ${label}`} disabled={pending === tag} onClick={() => onDelta(1)} className="flex h-9 w-9 items-center justify-center rounded-full bg-[#FF5C00] text-white disabled:opacity-50"><Plus size={16} /></button>
    </div>
  )

  const teamVals = data.teams?.[team.id] || {}
  const possession = data[side].possession

  return (
    <div className="space-y-4 pb-24 pt-4">
      <div className="grid grid-cols-2 rounded-full bg-white/5 p-1" role="tablist" aria-label="Team">
        {(['home', 'away'] as const).map((s) => (
          <button key={s} role="tab" aria-selected={side === s} onClick={() => { setSide(s); setOpen(null) }}
            className={`truncate rounded-full py-2 text-xs font-bold uppercase tracking-wider ${side === s ? 'bg-white text-black' : 'text-white/60'}`}>
            {(s === 'home' ? home : away).name}
          </button>
        ))}
      </div>

      {(recorded.has('possession') || TEAM_COUNTERS.some((k) => recorded.has(k))) && (
        <section className="rounded-2xl border border-white/5 bg-white/5 p-4">
          <p className="mb-1 text-[10px] font-bold uppercase tracking-widest text-white/40">Team</p>
          {recorded.has('possession') && (
            <div className="flex items-center justify-between gap-3 py-1.5">
              <span className="flex-1 text-sm text-white/80">Possession</span>
              <button aria-label="Possession down 5" onClick={() => change({ key: 'possession', value: Math.max(0, (possession ?? 50) - 5) })} className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-white"><Minus size={16} /></button>
              <span className="w-12 text-center text-base font-bold tabular-nums text-white">{possession != null ? `${possession}%` : '—'}</span>
              <button aria-label="Possession up 5" onClick={() => change({ key: 'possession', value: Math.min(100, (possession ?? 50) + 5) })} className="flex h-9 w-9 items-center justify-center rounded-full bg-[#FF5C00] text-white"><Plus size={16} /></button>
            </div>
          )}
          {TEAM_COUNTERS.filter((k) => recorded.has(k)).map((k) => (
            <Counter key={k} tag={`${team.id}-${k}`} label={data.labels[k]} value={Number(teamVals[k]) || 0} onDelta={(d) => change({ key: k, delta: d })} />
          ))}
          {recorded.has('possession') && <p className="pt-1 text-[11px] text-white/40">Set possession at half time and full time. The other team gets the rest.</p>}
        </section>
      )}

      {playerKeys.length > 0 && (
        <section className="rounded-2xl border border-white/5 bg-white/5 p-2">
          <p className="px-2 pb-1 pt-2 text-[10px] font-bold uppercase tracking-widest text-white/40">Players</p>
          {playersOf(side).length === 0 && <p className="px-2 py-4 text-sm text-white/50">Save the lineup first.</p>}
          {playersOf(side).map((p: any) => {
            const pid = String(p._id || p.id)
            const vals = (data.players?.[pid] || {}) as Record<string, number>
            const total = playerKeys.reduce((t, k) => t + (Number(vals[k]) || 0), 0)
            const isOpen = open === pid
            return (
              <div key={pid} className="border-t border-white/5 first:border-t-0">
                <button onClick={() => setOpen(isOpen ? null : pid)} aria-expanded={isOpen} className="flex w-full items-center gap-3 px-2 py-3 text-left">
                  <span className="w-7 text-xs tabular-nums text-white/40">{p.jerseyNumber ?? ''}</span>
                  <span className="min-w-0 flex-1 truncate text-sm font-medium text-white">{playerShortName(p)}</span>
                  {total > 0 && <span className="text-xs text-white/50">{total} recorded</span>}
                  <ChevronDown size={16} className={`text-white/40 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                </button>
                {isOpen && (
                  <div className="px-2 pb-3">
                    {playerKeys.map((k) => (
                      <Counter key={k} tag={`${pid}-${k}`} label={data.labels[k]} value={Number(vals[k]) || 0} onDelta={(d) => change({ key: k, playerId: pid, delta: d })} />
                    ))}
                  </div>
                )}
              </div>
            )
          })}
        </section>
      )}
    </div>
  )
}
