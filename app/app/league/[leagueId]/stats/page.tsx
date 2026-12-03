'use client'

import { useParams } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import { FantasyStatsTab } from '@/components/fantasy/stats/FantasyStatsTab'
import { BasketballLeaders } from '@/components/basketball/BasketballLeaders'
import { getCompetition } from '@/lib/services/competition.service'

/** Football: the stats lists. Basketball: the tournament's leaders. */
export default function LeagueStatsPage() {
  const { leagueId } = useParams<{ leagueId: string }>()
  const { data: competition, isLoading } = useQuery({ queryKey: ['competition', leagueId], queryFn: () => getCompetition(leagueId) })
  if (isLoading) return <div className="m-4 h-64 animate-pulse rounded-2xl bg-[#1B1D25]" />
  if (String((competition as any)?.sport || '').toLowerCase() === 'basketball') return <BasketballLeaders competitionId={leagueId} />
  return <FantasyStatsTab competitionId={leagueId} />
}
