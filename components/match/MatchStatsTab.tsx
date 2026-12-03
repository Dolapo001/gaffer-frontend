'use client'

import { useQuery } from '@tanstack/react-query'
import { getMatchStats } from '@/lib/services/fixture.service'

/** Which team numbers to compare, in order. Shown only when the tournament records them. */
const ROWS: { key: string; label: string; needs: string[] }[] = [
  { key: 'shots', label: 'Total shots', needs: ['shots_on_target', 'shots_off_target'] },
  { key: 'shots_on_target', label: 'Shots on target', needs: ['shots_on_target'] },
  { key: 'big_chances_created', label: 'Big chances', needs: ['big_chances_created'] },
  { key: 'key_passes', label: 'Key passes', needs: ['key_passes'] },
  { key: 'saves', label: 'Goalkeeper saves', needs: ['saves'] },
  { key: 'corners', label: 'Corner kicks', needs: ['corners'] },
  { key: 'fouls', label: 'Fouls', needs: ['fouls'] },
  { key: 'offsides', label: 'Offsides', needs: ['offsides'] },
  { key: 'tackles', label: 'Tackles won', needs: ['tackles'] },
  { key: 'interceptions', label: 'Interceptions', needs: ['interceptions'] },
  { key: 'blocks', label: 'Blocks', needs: ['blocks'] },
  { key: 'goal_line_clearances', label: 'Goal-line clearances', needs: ['goal_line_clearances'] },
  { key: 'passes', label: 'Passes', needs: ['passes'] },
  { key: 'yellow_cards', label: 'Yellow cards', needs: [] },
  { key: 'red_cards', label: 'Red cards', needs: [] },
]

function Bar({ label, home, away, suffix = '' }: { label: string; home: number; away: number; suffix?: string }) {
  const total = home + away
  const hw = total ? (home / total) * 100 : 0
  const aw = total ? (away / total) * 100 : 0
  const lead = home > away ? 'home' : away > home ? 'away' : null
  return (
    <li className="space-y-1.5">
      <div className="flex items-center justify-between font-body text-[14px] tabular-nums">
        <span className={lead === 'home' ? 'font-semibold text-white' : 'text-white/70'}>{home}{suffix}</span>
        <span className="text-white/70">{label}</span>
        <span className={lead === 'away' ? 'font-semibold text-white' : 'text-white/70'}>{away}{suffix}</span>
      </div>
      <div className="flex gap-1.5">
        <div className="flex h-1.5 flex-1 justify-end overflow-hidden rounded-full bg-white/[0.08]">
          <div className={`h-full rounded-full ${lead === 'home' ? 'bg-[#16A34A]' : 'bg-[#16A34A]/50'}`} style={{ width: `${hw}%` }} />
        </div>
        <div className="flex h-1.5 flex-1 overflow-hidden rounded-full bg-white/[0.08]">
          <div className={`h-full rounded-full ${lead === 'away' ? 'bg-[#8C8CFF]' : 'bg-[#8C8CFF]/50'}`} style={{ width: `${aw}%` }} />
        </div>
      </div>
    </li>
  )
}

/** The match's team statistics side by side, like a score app. Only in tournaments that record stats. */
export function MatchStatsTab({ matchId, fixture }: { matchId: string; fixture: any }) {
  const live = ['live', 'halftime'].includes(fixture?.status)
  const { data, isLoading } = useQuery({
    queryKey: ['match-stats', matchId],
    queryFn: () => getMatchStats(matchId),
    refetchInterval: live ? 15_000 : false,
    throwOnError: false,
  })

  if (isLoading) return <div className="h-64 animate-pulse rounded-2xl bg-[#1B1D25]" />
  if (!data?.enabled) return <p className="py-16 text-center font-body text-sm text-white/50">This tournament doesn&apos;t record match statistics.</p>

  const on = new Set(data.recorded)
  const rows = ROWS.filter((r) => r.needs.every((k) => on.has(k)))
  const passPct = (s: any) => (s.passes ? Math.round((s.passes_completed / s.passes) * 100) : 0)
  const nothing = fixture?.status === 'scheduled'

  return (
    <section className="rounded-2xl bg-[#1B1D25] p-4" aria-label="Match statistics">
      <h3 className="mb-4 text-center font-body text-[15px] font-semibold text-white">Match overview</h3>
      {nothing ? (
        <p className="py-8 text-center font-body text-sm text-white/50">Statistics appear once the match starts.</p>
      ) : (
        <ul className="space-y-4">
          {on.has('possession') && data.home.possession != null && (
            <li className="space-y-1.5">
              <div className="flex items-center justify-between font-body text-[14px]">
                <span className="rounded-full bg-[#16A34A] px-2 py-0.5 text-[13px] font-semibold tabular-nums text-white">{data.home.possession}%</span>
                <span className="text-white/70">Ball possession</span>
                <span className="rounded-full bg-[#8C8CFF] px-2 py-0.5 text-[13px] font-semibold tabular-nums text-white">{data.away.possession ?? 100 - data.home.possession}%</span>
              </div>
              <div className="flex h-2.5 overflow-hidden rounded-full">
                <div className="bg-[#16A34A]" style={{ width: `${data.home.possession}%` }} />
                <div className="flex-1 bg-[#8C8CFF]" />
              </div>
            </li>
          )}
          {rows.map((r) => <Bar key={r.key} label={r.label} home={Number(data.home[r.key]) || 0} away={Number(data.away[r.key]) || 0} />)}
          {on.has('passes') && on.has('passes_completed') && (
            <Bar label="Pass accuracy" home={passPct(data.home)} away={passPct(data.away)} suffix="%" />
          )}
        </ul>
      )}
    </section>
  )
}
