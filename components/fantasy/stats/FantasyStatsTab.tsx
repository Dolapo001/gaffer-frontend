'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { listFantasyPlayers, getMyFantasyTeam, type FantasyPlayer, type FantasyTeam } from '@/lib/services/fantasy.service'
import { useFantasyStore } from '@/store/fantasyStore'
import { useToastStore } from '@/store/toastStore'
import { getTopScorers, getTopAssists, getCleanSheets, getDisciplineStats } from '@/lib/services/stats.service'
import { TopPlayersList } from '@/components/league/TopPlayersList'
import { PlayerDetailDrawer } from '@/components/fantasy/PlayerDetailDrawer'
import type { FantasySquadPlayer } from '@/lib/fantasyMockData'

const idOf = (v: unknown): string | undefined =>
  typeof v === 'string' ? v : (v as { _id?: string } | null | undefined)?._id

/** The FantasyPlayer for a real Player: history lives under the FantasyPlayer id, not the Player id. */
async function findFantasyPlayer(competitionId: string, playerId: string, teamId?: string): Promise<FantasyPlayer | null> {
  const matches = (list: FantasyPlayer[]) => list.find((fp) => idOf(fp.playerId) === playerId) ?? null
  // A team's players fit in one page; fall back to the whole list if the team filter misses
  if (teamId) {
    const res = await listFantasyPlayers(competitionId, { teamId, pageSize: 100 })
    const hit = matches(res.data ?? [])
    if (hit) return hit
  }
  const first = await listFantasyPlayers(competitionId, { pageSize: 100, page: 1 })
  let hit = matches(first.data ?? [])
  const pages = Math.ceil((first.total ?? 0) / 100)
  for (let page = 2; !hit && page <= pages; page++) {
    hit = matches((await listFantasyPlayers(competitionId, { pageSize: 100, page })).data ?? [])
  }
  return hit
}

function inMyTeam(team: FantasyTeam | null | undefined, fantasyPlayerId: string) {
  if (!team) return false
  return [...(team.startingXI ?? []), ...(team.bench ?? []), ...(team.squad ?? [])].some((e) => idOf(e) === fantasyPlayerId)
}

export function FantasyStatsTab({ competitionId }: { competitionId: string }) {
  const [tab, setTab] = useState<'goals' | 'assists' | 'cleanSheets' | 'discipline'>('goals')
  const [selectedPlayer, setSelectedPlayer] = useState<FantasySquadPlayer | null>(null)
  // Captain / Sub / Transfer only make sense for players in the manager's own squad
  const [inSquad, setInSquad] = useState(false)
  const qc = useQueryClient()
  const router = useRouter()
  const toast = useToastStore()

  const { data: scorers } = useQuery({
    queryKey: ['top-scorers', competitionId],
    queryFn: () => getTopScorers(competitionId),
  })

  const { data: assisters } = useQuery({
    queryKey: ['top-assists', competitionId],
    queryFn: () => getTopAssists(competitionId),
  })

  const { data: cleanSheets } = useQuery({
    queryKey: ['clean-sheets', competitionId],
    queryFn: () => getCleanSheets(competitionId),
  })

  const { data: discipline } = useQuery({
    queryKey: ['discipline-stats', competitionId],
    queryFn: () => getDisciplineStats(competitionId),
  })

  const handleSelectPlayer = async (_: string, rawPlayer?: any) => {
    if (!rawPlayer) return
    const pObj = rawPlayer.playerId || rawPlayer
    const tObj = rawPlayer.teamId || {}

    const name = pObj.displayName?.trim() || (pObj.firstName ? `${pObj.firstName} ${pObj.lastName}`.trim() : (pObj.name || 'Player'))
    const teamCode = tObj.shortName || tObj.name || 'TEAM'

    const realPlayerId: string = pObj._id || rawPlayer._id

    // The drawer reads /fantasy/:competitionId/players/:fantasyPlayerId/history, so it needs the FantasyPlayer id
    let fantasyPlayer: FantasyPlayer | null = null
    let myTeam: FantasyTeam | null = null
    try {
      ;[fantasyPlayer, myTeam] = await Promise.all([
        qc.fetchQuery({
          queryKey: ['fantasy-player-by-player', competitionId, realPlayerId],
          queryFn: () => findFantasyPlayer(competitionId, realPlayerId, tObj._id),
          staleTime: 5 * 60_000,
        }),
        qc.fetchQuery({ queryKey: ['fantasy-team-me', competitionId], queryFn: () => getMyFantasyTeam(competitionId), staleTime: 60_000 }).catch(() => null),
      ])
    } catch {
      fantasyPlayer = null
    }
    if (!fantasyPlayer) {
      toast.addToast(`${name} isn't in Fantasy for this competition`, 'info')
      return
    }

    // In the manager's squad: open their own squad entry, so the armbands and pitch/bench state are right
    const store = useFantasyStore.getState()
    const squadEntry =
      store.competitionId === competitionId && inMyTeam(myTeam, fantasyPlayer._id)
        ? store.players.find((p) => p.id === fantasyPlayer!._id)
        : undefined
    setInSquad(!!squadEntry)
    if (squadEntry) {
      setSelectedPlayer(squadEntry)
      return
    }

    const kit = (fantasyPlayer.teamId as any)?.jersey?.primaryColor as string | undefined
    const playerModalData: FantasySquadPlayer = {
      id: fantasyPlayer._id,
      name,
      shortName: pObj.lastName || name,
      teamName: tObj.name || teamCode,
      teamCode,
      teamId: tObj._id,
      teamColor: kit || '#ff5500',
      teamLogoUrl: (fantasyPlayer.teamId as any)?.logoUrl,
      position: ((fantasyPlayer as any).position || pObj.position || rawPlayer.position || 'FWD').toUpperCase() as any,
      points: (fantasyPlayer as any).totalPoints ?? rawPlayer.totalPoints ?? rawPlayer.points ?? 0,
      price: typeof (fantasyPlayer as any).price === 'number' ? (fantasyPlayer as any).price : Number.NaN,
      pitchRow: 0,
      isOnPitch: false,
      isCaptain: false,
      isViceCaptain: false,
      goals: rawPlayer.goals ?? (rawPlayer.stats?.goals ?? 0),
      assists: rawPlayer.assists ?? (rawPlayer.stats?.assists ?? 0),
      form: 0,
      gwHistory: [],
      avatarUrl: pObj.photoUrl,
      nextFixtures: [],
    }

    setSelectedPlayer(playerModalData)
  }

  const TABS = [
    { key: 'goals', label: 'Goals', title: 'Top scorers', statKey: 'goals', statLabel: 'Goals', data: scorers },
    { key: 'assists', label: 'Assists', title: 'Top assists', statKey: 'assists', statLabel: 'Assists', data: assisters },
    // Golden Glove: goalkeepers only (the backend credits keepers who played)
    { key: 'cleanSheets', label: 'Clean sheets', title: 'Clean sheets', statKey: 'cleanSheets', statLabel: 'GK Clean Sheets', emptyText: 'No goalkeeper clean sheets yet', data: cleanSheets },
    { key: 'discipline', label: 'Cards', title: 'Discipline', statKey: 'cards', statLabel: 'Yellow · Red', data: discipline },
  ] as const

  const currentTabInfo = TABS.find((t) => t.key === tab)!

  return (
    <div className="p-4 space-y-4">
      {/* Which list: four equal segments that always fit the screen */}
      <div className="flex gap-1 rounded-full bg-white/[0.06] p-1" role="tablist">
        {TABS.map((t) => (
          <button
            key={t.key}
            role="tab"
            aria-selected={tab === t.key}
            onClick={() => setTab(t.key)}
            className={`flex-auto whitespace-nowrap rounded-full px-2 py-2 font-body text-[13px] font-semibold leading-tight transition-colors ${
              tab === t.key ? 'bg-white text-black' : 'text-white/60'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Leaderboard Table */}
      <TopPlayersList
        title={currentTabInfo.title}
        players={currentTabInfo.data}
        statKey={currentTabInfo.statKey as any}
        statLabel={currentTabInfo.statLabel}
        emptyText={'emptyText' in currentTabInfo ? currentTabInfo.emptyText : undefined}
        onSelectPlayer={handleSelectPlayer}
      />

      {/* Player Detail Drawer / Profile Modal */}
      {selectedPlayer && (
        <PlayerDetailDrawer
          player={selectedPlayer}
          competitionId={competitionId}
          showActions={inSquad}
          onClose={() => setSelectedPlayer(null)}
          // Subs and transfers happen on My Team: take the manager there with the move started
          onSubOut={() => router.push(`/app/fantasy/${competitionId}/team`)}
          onTransfer={(id) => router.push(`/app/fantasy/${competitionId}/team?transferOut=${id}`)}
        />
      )}
    </div>
  )
}
