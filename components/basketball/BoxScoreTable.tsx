'use client'

import { useRouter } from 'next/navigation'
import { TeamBadge } from '@/components/ui/TeamBadge'
import type { BBTeam } from '@/lib/services/basketball.service'

const ratingColour = (r: number) => (r >= 7 ? 'bg-[#16A34A] text-white' : r >= 6 ? 'bg-[#EAB308] text-black' : 'bg-[#DC2626] text-white')
const pct = (v: number | null) => (v == null ? '–' : `${v}%`)

/** One team's box score: a row per player (minutes, points, rebounds, assists, steals, blocks, turnovers, fouls, shooting, rating) and the totals. */
export function BoxScoreTable({ team, foulLimit, link = false }: { team: BBTeam; foulLimit: number; link?: boolean }) {
  const router = useRouter()
  const rows = team.players.filter((p) => p.min > 0 || p.pts || p.reb || p.ast || p.pf || p.onCourt)
  const th = 'px-1.5 py-2 text-right font-semibold text-white/45'
  const td = 'px-1.5 py-2 text-right tabular-nums'
  return (
    <section className="overflow-hidden rounded-2xl bg-[#1B1D25]" aria-label={`${team.name} box score`}>
      <div className="flex items-center gap-2 px-4 py-3">
        <TeamBadge name={team.name} logoUrl={team.logoUrl || undefined} size={22} />
        <h3 className="flex-1 truncate text-sm font-semibold text-white">{team.name}</h3>
        <span className="text-xs text-white/45">FG {pct(team.totals.fgPct)} · 3P {pct(team.totals.tpPct)} · FT {pct(team.totals.ftPct)}</span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-[12px] text-white">
          <thead>
            <tr className="border-t border-white/5">
              <th className="sticky left-0 bg-[#1B1D25] px-3 py-2 text-left font-semibold text-white/45">Player</th>
              {['MIN', 'PTS', 'REB', 'AST', 'STL', 'BLK', 'TO', 'PF', 'FG', '3P', 'FT', 'RTG'].map((h) => <th key={h} className={th}>{h}</th>)}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr><td colSpan={13} className="px-4 py-4 text-center text-white/45">No one has played yet.</td></tr>
            )}
            {rows.map((p) => (
              <tr key={p.playerId} className="border-t border-white/5">
                <td className="sticky left-0 max-w-[140px] bg-[#1B1D25] px-3 py-2">
                  <button disabled={!link} onClick={() => router.push(`/app/player/${p.playerId}`)} className="flex w-full min-w-0 items-center gap-1.5 text-left">
                    <span className="w-5 shrink-0 text-white/40 tabular-nums">{p.jerseyNumber ?? ''}</span>
                    <span className="truncate font-medium">{p.name}</span>
                    {p.onCourt && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-green-400" title="On court" />}
                  </button>
                </td>
                <td className={td}>{p.min}</td>
                <td className={`${td} font-bold`}>{p.pts}</td>
                <td className={td}>{p.reb}</td>
                <td className={td}>{p.ast}</td>
                <td className={td}>{p.stl}</td>
                <td className={td}>{p.blk}</td>
                <td className={td}>{p.to}</td>
                <td className={`${td} ${p.pf >= foulLimit ? 'font-bold text-red-400' : ''}`}>{p.pf}{p.pf >= foulLimit ? ' ✕' : ''}</td>
                <td className={td}>{p.fgm}/{p.fga}</td>
                <td className={td}>{p.tpm}/{p.tpa}</td>
                <td className={td}>{p.ftm}/{p.fta}</td>
                <td className="px-2 py-1 text-right">{p.rating != null && <span className={`rounded px-1.5 py-0.5 text-[11px] font-bold tabular-nums ${ratingColour(p.rating)}`}>{p.rating.toFixed(1)}</span>}</td>
              </tr>
            ))}
            <tr className="border-t border-white/10 font-semibold">
              <td className="sticky left-0 bg-[#1B1D25] px-3 py-2">Team</td>
              <td className={td} />
              <td className={td}>{team.totals.pts}</td>
              <td className={td}>{team.totals.reb}</td>
              <td className={td}>{team.totals.ast}</td>
              <td className={td}>{team.totals.stl}</td>
              <td className={td}>{team.totals.blk}</td>
              <td className={td}>{team.totals.to}</td>
              <td className={td}>{team.totals.pf}</td>
              <td className={td}>{team.totals.fgm}/{team.totals.fga}</td>
              <td className={td}>{team.totals.tpm}/{team.totals.tpa}</td>
              <td className={td}>{team.totals.ftm}/{team.totals.fta}</td>
              <td />
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  )
}
