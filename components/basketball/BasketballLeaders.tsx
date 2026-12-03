'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import { getBasketballLeaders, type BBLeader } from '@/lib/services/basketball.service'
import { TeamBadge } from '@/components/ui/TeamBadge'

type Cat = { id: string; label: string; value: (p: BBLeader) => number; total: (p: BBLeader) => string; unit: string }
const CATS: Cat[] = [
  { id: 'pts', label: 'Points', value: (p) => p.perGame.pts, total: (p) => `${p.totals.pts} pts`, unit: 'PPG' },
  { id: 'reb', label: 'Rebounds', value: (p) => p.perGame.reb, total: (p) => `${p.totals.reb} reb`, unit: 'RPG' },
  { id: 'ast', label: 'Assists', value: (p) => p.perGame.ast, total: (p) => `${p.totals.ast} ast`, unit: 'APG' },
  { id: 'stl', label: 'Steals', value: (p) => p.perGame.stl, total: (p) => `${p.totals.stl} stl`, unit: 'SPG' },
  { id: 'blk', label: 'Blocks', value: (p) => p.perGame.blk, total: (p) => `${p.totals.blk} blk`, unit: 'BPG' },
  { id: 'tpm', label: '3-pointers', value: (p) => p.perGame.tpm, total: (p) => `${p.totals.tpm}/${p.totals.tpa} 3P`, unit: '3PM' },
  { id: 'rtg', label: 'Rating', value: (p) => p.rating ?? 0, total: (p) => `${p.gp} games`, unit: 'RTG' },
]

/** The tournament's leaders: points, rebounds, assists, steals, blocks, threes and rating, per game. */
export function BasketballLeaders({ competitionId }: { competitionId: string }) {
  const router = useRouter()
  const [cat, setCat] = useState<Cat>(CATS[0])
  const { data, isLoading } = useQuery({ queryKey: ['bb-leaders', competitionId], queryFn: () => getBasketballLeaders(competitionId), refetchInterval: 60_000 })

  if (isLoading) return <div className="m-4 h-64 animate-pulse rounded-2xl bg-[#1B1D25]" />
  const players = (data?.players ?? []).filter((p) => cat.value(p) > 0).sort((a, b) => cat.value(b) - cat.value(a) || b.gp - a.gp).slice(0, 20)

  return (
    <div className="mx-auto max-w-md space-y-3 px-3 py-4">
      <div className="no-scrollbar flex gap-2 overflow-x-auto" role="tablist" aria-label="Category">
        {CATS.map((c) => (
          <button key={c.id} role="tab" aria-selected={cat.id === c.id} onClick={() => setCat(c)}
            className={`h-9 shrink-0 rounded-full px-4 text-[13px] font-semibold ${cat.id === c.id ? 'bg-white text-black' : 'bg-[#1B1D25] text-white/70'}`}>
            {c.label}
          </button>
        ))}
      </div>
      <section className="overflow-hidden rounded-2xl bg-[#1B1D25]" aria-label={`${cat.label} leaders`}>
        <div className="flex items-center justify-between px-4 py-3 text-[12px] text-white/45">
          <span>{data?.games ?? 0} {data?.games === 1 ? 'game' : 'games'} played</span>
          <span>{cat.unit}</span>
        </div>
        {players.length === 0 ? (
          <p className="px-4 pb-6 text-center text-sm text-white/50">No {cat.label.toLowerCase()} recorded yet.</p>
        ) : (
          <ol>
            {players.map((p, i) => (
              <li key={p.playerId} className="border-t border-white/[0.06]">
                <button onClick={() => router.push(`/app/player/${p.playerId}`)} className="flex w-full items-center gap-3 px-4 py-2.5 text-left">
                  <span className={`w-5 text-center text-[13px] tabular-nums ${i < 3 ? 'font-bold text-gaffer-orange' : 'text-white/50'}`}>{i + 1}</span>
                  <TeamBadge name={p.team?.name || ''} logoUrl={p.team?.logoUrl || undefined} size={26} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14px] font-medium text-white">{p.name}</span>
                    <span className="block truncate text-[12px] text-white/45">{p.team?.shortName || p.team?.name} · {cat.total(p)} · {p.gp} GP</span>
                  </span>
                  <span className="text-[17px] font-bold tabular-nums text-white">{cat.value(p).toFixed(1)}</span>
                </button>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  )
}
