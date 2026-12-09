'use client'

/**
 * What one player did in this match, opened by tapping them on the lineup: rating, goals, assists, cards and
 * substitutions from the events, then every statistic the organiser recorded for them (shots on target, passes...).
 * "View profile" goes on to the player's page.
 */
import { useEffect } from 'react'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { X } from 'lucide-react'
import { getMatchStats } from '@/lib/services/fixture.service'
import { eventsForPlayer } from '@/lib/ratingsEngine'
import { TeamBadge } from '@/components/ui/TeamBadge'
import { Avatar, ratingColour } from './PitchKit'
import type { LineupPlayer, TeamLineupData } from './MatchLineupPitch'

const idOf = (v: any) => (v && typeof v === 'object' ? String(v._id) : v ? String(v) : '')
const t = (e: any) => String(e.rawType || e.type || '').toLowerCase()

/** Order the recorded stats are listed in */
const ORDER = [
  'shots_on_target', 'shots_off_target', 'big_chances_missed', 'key_passes', 'big_chances_created', 'passes', 'saves',
  'tackles', 'interceptions', 'blocks', 'goal_line_clearances', 'penalties_won', 'penalties_conceded',
]

function Line({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="flex items-center justify-between gap-4 py-2.5">
      <span className="font-body text-[15px] text-white">{label}</span>
      <span className="font-body text-[15px] tabular-nums text-white">{value}</span>
    </div>
  )
}

export function MatchPlayerSheet({
  fixtureId, player, team, rating, events, onClose,
}: {
  fixtureId?: string
  player: LineupPlayer
  team: TeamLineupData
  rating: number | null
  events: any[]
  onClose: () => void
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const { data: sheet } = useQuery({
    queryKey: ['match-stats', fixtureId],
    queryFn: () => getMatchStats(fixtureId!),
    enabled: !!fixtureId,
  })

  const mine = eventsForPlayer(player.id, events)
  const goals = mine.filter((e) => ['goal', 'penalty_scored'].includes(t(e))).length
  const assists = mine.filter((e) => t(e) === 'assist').length
  const yellow = player.hasYellowCard || mine.some((e) => t(e) === 'yellow_card')
  const red = player.hasRedCard || mine.some((e) => t(e) === 'red_card')
  const subOff = events.find((e) => ['sub', 'substitution'].includes(t(e)) && idOf(e.playerOutId) === String(player.id))
  const subOn = events.find((e) => ['sub', 'substitution'].includes(t(e)) && idOf(e.playerInId || e.relatedPlayerId) === String(player.id))

  const counts = (sheet?.players?.[String(player.id)] || {}) as Record<string, number | string>
  const labels = sheet?.labels || {}
  const recorded = new Set(sheet?.recorded || [])
  const n = (k: string) => Math.max(0, Number(counts[k]) || 0)
  const stats: { label: string; value: string | number }[] = []
  for (const k of ORDER) {
    if (!recorded.has(k)) continue
    if (k === 'passes') {
      if (!n('passes')) continue
      const done = recorded.has('passes_completed') ? Math.min(n('passes_completed'), n('passes')) : null
      stats.push(done == null
        ? { label: labels.passes || 'Passes', value: n('passes') }
        : { label: labels.passes_completed || 'Accurate passes', value: `${done}/${n('passes')} (${Math.round((done / n('passes')) * 100)}%)` })
      continue
    }
    stats.push({ label: labels[k] || k, value: n(k) })
  }

  const summary: { label: string; value: string | number }[] = [
    { label: 'Goals', value: goals },
    { label: 'Assists', value: assists },
  ]
  if (yellow) summary.push({ label: 'Yellow card', value: 1 })
  if (red) summary.push({ label: 'Red card', value: 1 })
  if (subOn) summary.push({ label: 'Came on', value: subOn.minute != null ? `${subOn.minute}'` : 'Yes' })
  if (subOff) summary.push({ label: 'Substituted', value: subOff.minute != null ? `${subOff.minute}'` : 'Yes' })

  return (
    <div className="fixed inset-0 z-[200] flex items-end" role="dialog" aria-modal="true" aria-label={`${player.fullName || player.name} in this match`}>
      <button type="button" aria-label="Close" className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div className="relative mx-auto max-h-[88dvh] w-full max-w-md overflow-y-auto rounded-t-[28px] bg-[#23252F] pb-6">
        <div className="sticky top-0 z-10 flex justify-center bg-[#23252F] pb-2 pt-2">
          <span className="h-1.5 w-12 rounded-full bg-white/20" />
        </div>

        <div className="flex items-start gap-4 px-5">
          <span className="relative shrink-0">
            <Avatar photoUrl={player.photoUrl} size={72} />
            <span className="absolute -bottom-1 -right-1 rounded-full bg-[#23252F] p-0.5">
              <TeamBadge name={team.teamName} logoUrl={team.logoUrl} size={22} />
            </span>
          </span>
          <div className="min-w-0 flex-1 pt-1">
            <p className="truncate font-body text-[20px] font-bold text-white">{player.fullName || player.name}</p>
            <div className="mt-1 flex items-center gap-2">
              {rating != null && <span className="rounded px-1.5 py-0.5 font-body text-[13px] font-bold tabular-nums text-white" style={{ background: ratingColour(rating) }}>{rating.toFixed(1)}</span>}
              <span className="truncate font-body text-[13px] text-white/55">
                {[player.jerseyNumber != null && `#${player.jerseyNumber}`, player.position, team.shortName || team.teamName].filter(Boolean).join(' · ')}
              </span>
            </div>
            <Link href={`/app/player/${player.id}`} className="mt-2 inline-block font-body text-[14px] font-medium text-[#8C8CFF]">View profile</Link>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/[0.06] text-white/70">
            <X size={18} />
          </button>
        </div>

        <section className="mx-4 mt-5 rounded-2xl bg-[#1B1D25] px-4 py-2">
          <h3 className="py-2 font-body text-[16px] font-semibold text-white">This match</h3>
          <div className="divide-y divide-white/[0.06]">{summary.map((r) => <Line key={r.label} {...r} />)}</div>
        </section>

        {sheet?.enabled && (
          <section className="mx-4 mt-3 rounded-2xl bg-[#1B1D25] px-4 py-2">
            <h3 className="py-2 font-body text-[16px] font-semibold text-white">Statistics</h3>
            {stats.some((s) => s.value !== 0)
              ? <div className="divide-y divide-white/[0.06]">{stats.map((r) => <Line key={r.label} {...r} />)}</div>
              : <p className="pb-3 font-body text-[14px] text-white/50">No statistics recorded for this player yet.</p>}
          </section>
        )}
      </div>
    </div>
  )
}
