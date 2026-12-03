'use client'

import { useParams } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import { AdminLiveMatchDetails } from '@/components/admin/AdminLiveMatchDetails'
import { BasketballConsole } from '@/components/basketball/BasketballConsole'
import { getMatchState } from '@/lib/services/match.service'

/** The match console: basketball games get the basketball console (clock, quarters, box score), football the usual one. */
export default function AdminLiveMatchPage() {
  const { id } = useParams<{ id: string }>()
  const { data, isLoading } = useQuery({ queryKey: ['match', id], queryFn: () => getMatchState(id) })
  if (isLoading) return <div className="min-h-screen bg-[#181928]" />
  const sport = String((data as any)?.fixture?.competitionId?.sport || '').toLowerCase()
  return sport === 'basketball' ? <BasketballConsole fixtureId={id} /> : <AdminLiveMatchDetails id={id} />
}
