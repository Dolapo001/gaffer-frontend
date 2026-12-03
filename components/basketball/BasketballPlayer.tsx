'use client'

import { useRouter } from 'next/navigation'
import type { BBGameLine, BBSeason } from '@/lib/services/basketball.service'
import { TeamBadge } from '@/components/ui/TeamBadge'

const ratingColour = (r: number) => (r >= 7 ? 'bg-[#16A34A] text-white' : r >= 6 ? 'bg-[#EAB308] text-black' : 'bg-[#DC2626] text-white')
const pct = (v: number | null) => (v == null ? '–' : `${v}%`)

function Tile({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-2xl bg-white/5 px-3 py-3 text-center">
      <p className="text-xl font-black tabular-nums text-white">{value}</p>
      <p className="mt-0.5 text-[11px] font-semibold uppercase tracking-wide text-white/45">{label}</p>
    </div>
  )
}

/** One game in the log: opponent, result, and the player's line. */
function GameRow({ g }: { g: BBGameLine }) {
  const router = useRouter()
  const l = g.line
  return (
    <button onClick={() => router.push(`/app/match/${g.fixtureId}`)} className="flex w-full items-center gap-3 border-t border-white/5 py-3 text-left first:border-t-0">
      <TeamBadge name={g.opponent?.name || ''} logoUrl={g.opponent?.logoUrl || undefined} size={28} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm text-white">{g.home ? 'vs' : '@'} {g.opponent?.name || 'TBC'}</span>
        <span className="block truncate text-xs text-white/45">
          {g.result ? <b className={g.result === 'W' ? 'text-green-400' : 'text-red-400'}>{g.result} {g.score}</b> : <b className="text-red-400">Live {g.score}</b>}
          {' · '}{l.min} min · {l.fgm}/{l.fga} FG
        </span>
      </span>
      <span className="text-right text-xs tabular-nums text-white/70">
        <b className="text-base text-white">{l.pts}</b> pts<br />{l.reb} reb · {l.ast} ast
      </span>
      {l.rating != null && <span className={`rounded px-1.5 py-0.5 text-xs font-bold tabular-nums ${ratingColour(l.rating)}`}>{l.rating.toFixed(1)}</span>}
    </button>
  )
}

/** Season averages and the latest games. */
export function BasketballPlayerOverview({ season, games }: { season: BBSeason; games: BBGameLine[] }) {
  if (!season.gp) return <p className="py-10 text-center text-sm text-white/50">No games played yet.</p>
  const g = season.perGame
  return (
    <div className="space-y-4">
      <section aria-label="Season averages">
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-white/45">Per game · {season.gp} {season.gp === 1 ? 'game' : 'games'}</p>
        <div className="grid grid-cols-3 gap-2">
          <Tile label="Points" value={g.pts.toFixed(1)} />
          <Tile label="Rebounds" value={g.reb.toFixed(1)} />
          <Tile label="Assists" value={g.ast.toFixed(1)} />
          <Tile label="Steals" value={g.stl.toFixed(1)} />
          <Tile label="Blocks" value={g.blk.toFixed(1)} />
          <Tile label="Minutes" value={g.min.toFixed(1)} />
          <Tile label="FG%" value={pct(season.fgPct)} />
          <Tile label="3P%" value={pct(season.tpPct)} />
          <Tile label="FT%" value={pct(season.ftPct)} />
        </div>
        {season.rating != null && (
          <p className="mt-3 flex items-center gap-2 text-sm text-white/70">Average rating <span className={`rounded px-1.5 py-0.5 text-xs font-bold tabular-nums ${ratingColour(season.rating)}`}>{season.rating.toFixed(1)}</span></p>
        )}
      </section>
      <section aria-label="Latest games" className="rounded-2xl bg-white/5 px-4">
        <p className="pt-3 text-xs font-semibold uppercase tracking-wide text-white/45">Latest games</p>
        {games.slice(0, 5).map((x) => <GameRow key={x.fixtureId} g={x} />)}
      </section>
    </div>
  )
}

/** Every game, newest first, plus season totals. */
export function BasketballGameLog({ season, games }: { season: BBSeason; games: BBGameLine[] }) {
  if (!games.length) return <p className="py-10 text-center text-sm text-white/50">No games played yet.</p>
  const t = season.totals
  return (
    <div className="space-y-3">
      <section className="rounded-2xl bg-white/5 px-4">{games.map((x) => <GameRow key={x.fixtureId} g={x} />)}</section>
      <p className="text-center text-xs text-white/45">Totals: {t.pts} pts · {t.reb} reb · {t.ast} ast · {t.stl} stl · {t.blk} blk · {t.fgm}/{t.fga} FG · {t.tpm}/{t.tpa} 3P · {t.ftm}/{t.fta} FT</p>
    </div>
  )
}
