'use client'

import { useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { TeamBadge } from '@/components/ui/TeamBadge'
import type { PlayerHistoryEntry, StatRow } from '@/lib/services/fantasy.service'

type Row = { key: string; label: string; value: string | number; points: number }

/** Every line of a player's gameweek: what they did, and the points it gave. */
function rowsFor(h: PlayerHistoryEntry): Row[] {
  const rows: Row[] = []
  const add = (key: string, label: string, value: string | number, points = 0) => rows.push({ key, label, value, points })
  // Stat sheet rows across the gameweek's matches (usually one), counts added together
  const stats = new Map<string, StatRow>()
  for (const m of h.matches ?? []) {
    for (const r of m.stats ?? []) {
      const prev = stats.get(r.key)
      if (prev && typeof prev.value === 'number' && typeof r.value === 'number') stats.set(r.key, { ...prev, value: prev.value + r.value, points: prev.points + r.points })
      else if (!prev) stats.set(r.key, r)
    }
  }
  const saves = stats.get('saves')
  stats.delete('saves')

  add('appeared', 'Played', h.appeared ? 'Yes' : 'No', h.appearancePoints ?? 0)
  add('goals', 'Goals', h.goalsScored, h.goalPoints ?? 0)
  add('assists', 'Assists', h.assists, h.assistPoints ?? 0)
  if (h.cleanSheetPoints) add('clean_sheet', 'Clean sheet', 'Yes', h.cleanSheetPoints)
  if (h.goalsConcededPoints) add('goals_conceded', 'Goals conceded', '–', h.goalsConcededPoints)
  if (saves || h.savePoints) add('saves', 'Saves', saves?.value ?? '–', h.savePoints ?? 0)
  if (h.penaltySavePoints) add('penalty_saved', 'Penalty saved', '–', h.penaltySavePoints)
  if (h.penaltyMissPoints) add('penalty_missed', 'Penalty missed', '–', h.penaltyMissPoints)
  if (h.bonusPoints) add('motm', 'Man of the Match', 'Yes', h.bonusPoints)
  for (const r of Array.from(stats.values())) add(r.key, r.label, r.value, r.points)
  add('yellow', 'Yellow card', h.yellowCards, h.yellowCardPoints ?? 0)
  add('red', 'Red card', h.redCards, h.redCardPoints ?? 0)
  add('own_goals', 'Own goals', h.ownGoals, h.ownGoalPoints ?? 0)
  return rows
}

const fmtPts = (p: number) => (p > 0 ? `+${p}` : String(p))

function Line({ r, muted }: { r: Row; muted?: boolean }) {
  return (
    <div className="grid grid-cols-[1fr_auto_44px] items-center gap-3 py-2.5">
      <span className={`font-body text-[14px] ${muted ? 'text-white/55' : 'text-white'}`}>{r.label}</span>
      <span className={`text-right font-body text-[14px] tabular-nums ${muted ? 'text-white/45' : 'text-white'}`}>{r.value}</span>
      <span className={`text-right font-body text-[14px] font-semibold tabular-nums ${r.points < 0 ? 'text-red-400' : r.points > 0 ? 'text-white' : 'text-white/40'}`}>
        {r.points ? fmtPts(r.points) : 0}
      </span>
    </div>
  )
}

/**
 * A player's points for one gameweek, line by line: the match, then each statistic with its value and the points it
 * gave. Lines that gave no points sit under "Show more", so the ones that count come first.
 */
export function GameweekPointsTable({ entry, title }: { entry: PlayerHistoryEntry; title?: string }) {
  const [open, setOpen] = useState(false)
  const rows = rowsFor(entry)
  const counted = rows.filter((r) => r.points !== 0)
  const other = rows.filter((r) => r.points === 0)
  const statsOff = entry.statsCounted === false && (entry.matches ?? []).some((m) => m.stats?.length)

  return (
    <section className="mt-4">
      {title && (
        <div className="mb-3 flex items-center gap-3">
          <span className="h-px flex-1 bg-white/10" />
          <span className="font-body text-[13px] font-medium text-white/80">{title}</span>
          <span className="h-px flex-1 bg-white/10" />
        </div>
      )}

      {(entry.matches ?? []).map((m) => {
        const done = m.status === 'completed' || m.status === 'live' || m.status === 'halftime'
        return (
          <div key={m.fixtureId} className="mb-2 flex items-center justify-between gap-3 rounded-2xl bg-[#1e2130] px-4 py-3">
            <div className="min-w-0">
              <p className="truncate font-body text-[15px] font-semibold text-white">{m.home?.name ?? 'Home'} - {m.away?.name ?? 'Away'}</p>
              {m.kickoffAt && (
                <p className="font-body text-[12px] text-white/50">
                  {new Date(m.kickoffAt).toLocaleString(undefined, { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
                </p>
              )}
              <div className="mt-1.5 inline-flex items-center gap-1.5 rounded-lg bg-white/[0.06] px-2 py-1">
                <TeamBadge name={m.home?.name || 'Home'} logoUrl={m.home?.logoUrl || undefined} size={16} />
                <span className="font-body text-[13px] font-semibold tabular-nums text-white">
                  {done ? `${m.score?.home ?? 0} - ${m.score?.away ?? 0}` : 'vs'}
                </span>
                <TeamBadge name={m.away?.name || 'Away'} logoUrl={m.away?.logoUrl || undefined} size={16} />
              </div>
            </div>
            {(entry.matches ?? []).length === 1 && <span className="shrink-0 font-body text-[20px] font-bold text-white">{entry.totalPoints}pts</span>}
          </div>
        )
      })}

      <div className="grid grid-cols-[1fr_auto_44px] gap-3 pt-2 font-body text-[12px] text-white/50">
        <span>Statistics</span>
        <span className="text-right">Value</span>
        <span className="text-right">Pts</span>
      </div>
      <div className="divide-y divide-white/[0.04]">
        {counted.length ? counted.map((r) => <Line key={r.key} r={r} />) : <p className="py-3 font-body text-[13px] text-white/50">No points this gameweek.</p>}
      </div>

      {open && other.length > 0 && (
        <>
          <p className="pt-4 pb-1 font-body text-[12px] text-white/50">
            {statsOff ? "Stats that didn't count for points (match stats weren't counting for Fantasy this gameweek):" : "Stats that didn't count for points:"}
          </p>
          <div className="divide-y divide-white/[0.04]">{other.map((r) => <Line key={r.key} r={r} muted />)}</div>
        </>
      )}
      {other.length > 0 && (
        <button onClick={() => setOpen((v) => !v)} className="mx-auto mt-2 flex items-center gap-1 py-2 font-body text-[14px] font-medium text-[#8C8CFF]" aria-expanded={open}>
          {open ? 'Show less' : 'Show more'}
          <ChevronDown size={16} className={open ? 'rotate-180' : ''} />
        </button>
      )}

      <div className="mt-3 flex items-center justify-between rounded-2xl bg-[#1e2130] px-4 py-3.5">
        <span className="font-body text-[16px] font-bold text-white">Total points</span>
        <span className="font-body text-[20px] font-bold text-white">{entry.totalPoints}pts</span>
      </div>
    </section>
  )
}
