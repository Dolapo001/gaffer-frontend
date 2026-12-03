'use client'

import { useParams } from 'next/navigation'
import { StandingsTables } from '@/components/league/StandingsTables'

export default function LeagueStandingsPage() {
  const { leagueId } = useParams<{ leagueId: string }>()
  return <StandingsTables leagueId={leagueId} />
}
