'use client'

import { useState } from 'react'
import { useRouter, usePathname } from 'next/navigation'
import { motion } from 'framer-motion'
import { Rocket, CheckCircle2, AlertCircle, ChevronRight, DollarSign, Users, RefreshCw, CalendarPlus, Trash2 } from 'lucide-react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  getFantasySeason,
  enableFantasy,
  getTeamPricing,
  finalizeAllPricing,
  syncTournamentPlayers,
  getFantasySyncStatus,
  listGameweeks,
  createGameweeks,
} from '@/lib/services/fantasy.service'
import { listRounds } from '@/lib/services/fixture.service'
import { useToastStore } from '@/store/toastStore'
import { SquadRulesCard } from '@/components/admin/SquadRulesCard'
import Link from 'next/link'
import { ScoringCard } from '@/components/admin/ScoringCard'
import { LockTimeCard } from '@/components/admin/LockTimeCard'
import { RoundSettingsCard } from '@/components/admin/RoundSettingsCard'
import { DeleteGameweekDialog } from '@/components/admin/DeleteGameweekDialog'
import { RemovedFantasyPlayersCard } from '@/components/admin/RemovedFantasyPlayersCard'
import { PositionProblemsCard } from '@/components/admin/PositionProblemsCard'
import { getErrorMessage } from '@/lib/api'
import { HQ_BASE, isHqPath } from '@/lib/hqPath'

interface Props {
  competitionId: string
}

export function FantasyAdminPanel({ competitionId }: Props) {
  const router = useRouter()
  // Gaffer HQ opens this same panel; its links stay inside HQ
  const inHq = isHqPath(usePathname())
  const qc = useQueryClient()
  const toast = useToastStore()
  const [deletingGameweekId, setDeletingGameweekId] = useState<string | null>(null)
  const [isSyncing, setIsSyncing] = useState(false)

  const { data: season, isLoading: isLoadingSeason } = useQuery({
    queryKey: ['fantasy-season', competitionId],
    queryFn: () => getFantasySeason(competitionId),
    retry: false
  })

  const { data: teamPricing } = useQuery({
    queryKey: ['team-pricing', competitionId],
    queryFn: () => getTeamPricing(competitionId),
    enabled: !!season
  })

  const { data: rounds } = useQuery({
    queryKey: ['rounds', competitionId],
    queryFn: () => listRounds(competitionId),
    enabled: !!season,
  })

  const { data: gameweeks } = useQuery({
    queryKey: ['fantasy-gameweeks', competitionId],
    queryFn: () => listGameweeks(competitionId),
    enabled: !!season,
  })

  // Players can register at any time, so this stays available after pricing is final
  const { data: syncStatus } = useQuery({
    queryKey: ['fantasy-sync-status', competitionId],
    queryFn: () => getFantasySyncStatus(competitionId),
    enabled: !!season,
    refetchOnWindowFocus: true,
  })

  const syncMutation = useMutation({
    mutationFn: () => syncTournamentPlayers(competitionId),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['team-pricing', competitionId] })
      qc.invalidateQueries({ queryKey: ['fantasy-sync-status', competitionId] })
      const added = res.data.added ?? 0
      const needReset = (res.data.positionsChanged ?? []).filter((c) => c.squads > 0)
      const heldNote = needReset.length > 0
        ? ` ${needReset.length} ${needReset.length === 1 ? 'player' : 'players'} changed position after managers bought them. Press Reset under "Squads broken by a position change".`
        : ''
      toast.addToast(
        (added > 0
          ? `${added} new ${added === 1 ? 'player' : 'players'} added. They stay hidden from fans until you price them.`
          : 'Everyone on the team rosters is already in Fantasy.') + heldNote,
        'success',
      )
      qc.invalidateQueries({ queryKey: ['fantasy-position-problems', competitionId] })
      setIsSyncing(false)
    },
    onError: (err) => {
        toast.addToast(getErrorMessage(err), 'error')
        setIsSyncing(false)
    }
  })

  const enableMutation = useMutation({
    mutationFn: (budget: number) => enableFantasy(competitionId, budget),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['fantasy-season', competitionId] })
      toast.addToast('Fantasy enabled', 'success')
    },
    onError: (err) => toast.addToast(getErrorMessage(err), 'error')
  })

  const finalizeAllMutation = useMutation({
    mutationFn: () => finalizeAllPricing(competitionId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['fantasy-season', competitionId] })
      toast.addToast('Global pricing finalized', 'success')
    },
    onError: (err) => toast.addToast(getErrorMessage(err), 'error')
  })

  const generateGameweeksMutation = useMutation({
    mutationFn: () => createGameweeks(competitionId),
    onSuccess: (created) => {
      qc.invalidateQueries({ queryKey: ['fantasy-gameweeks', competitionId] })
      toast.addToast(
        created.length > 0
          ? `${created.length} gameweek${created.length === 1 ? '' : 's'} created — Home and My Team will now show ${created.length === 1 ? 'it' : 'them'}`
          : 'All rounds already have gameweeks',
        'success',
      )
    },
    onError: (err) => toast.addToast(getErrorMessage(err), 'error'),
  })

  if (isLoadingSeason) return <div className="p-10 text-center animate-pulse text-gaffer-muted">Loading Fantasy...</div>

  if (!season) {
    return (
      <div className="bg-gaffer-card border border-gaffer-border rounded-2xl p-8 text-center space-y-6">
        <div className="w-20 h-20 bg-gaffer-orange/10 rounded-full flex items-center justify-center mx-auto">
          <Rocket size={40} className="text-gaffer-orange" />
        </div>
        <div>
          <h3 className="text-xl font-display font-bold text-white uppercase tracking-tight">Enable Fantasy</h3>
          <p className="text-gaffer-muted text-sm mt-2 max-w-sm mx-auto">
            Ready to turn this competition into a fantasy league? 
            Once enabled, you can set player prices and allow users to build squads.
          </p>
        </div>
        <button 
          onClick={() => enableMutation.mutate(100)} // Default 100M budget
          disabled={enableMutation.isPending}
          className="px-8 py-3 rounded-xl bg-orange-gradient-btn text-white font-display font-bold uppercase tracking-widest shadow-lg shadow-gaffer-orange/20 active:scale-95 transition-all disabled:opacity-50"
        >
          {enableMutation.isPending ? 'Enabling...' : 'Initialize Fantasy'}
        </button>
      </div>
    )
  }

  const teams = (teamPricing as any)?.data?.teams || []
  const allFinalized = teams.length > 0 && teams.every((t: any) => t.pricingFinalized)

  return (
    <div className="space-y-6 pb-20">
      {/* Status Header */}
      <div className="bg-gaffer-card border border-gaffer-border rounded-2xl p-6 flex flex-col md:flex-row items-center gap-6">
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-1">
            <div className={`w-2 h-2 rounded-full ${season.pricingFinalized ? 'bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.5)]' : 'bg-yellow-500 animate-pulse'}`} />
            <h3 className="font-display font-bold text-white uppercase tracking-tight">
              {season.pricingFinalized ? 'Market Open' : 'Pricing Phase'}
            </h3>
          </div>
          <p className="text-gaffer-muted text-xs">
            {season.pricingFinalized 
              ? 'Registration is open and users can buy players.' 
              : 'Complete team-level pricing to open the global market.'}
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => {
              setIsSyncing(true)
              syncMutation.mutate()
            }}
            disabled={isSyncing}
            className="px-4 py-3 rounded-xl bg-gaffer-surface border border-white/5 hover:border-white/20 text-white/60 hover:text-white transition-all active:scale-95 disabled:opacity-50 flex items-center gap-2"
            title="Add players who registered since the last sync"
          >
            <RefreshCw size={14} className={isSyncing ? 'animate-spin' : ''} />
            <span className="text-[10px] font-black uppercase tracking-widest hidden sm:inline">Sync players</span>
          </button>

          {!season.pricingFinalized && (
            <button 
              disabled={!allFinalized || finalizeAllMutation.isPending || teams.length === 0}
              onClick={() => finalizeAllMutation.mutate()}
              className={`px-6 py-3 rounded-xl font-display font-bold text-[10px] uppercase tracking-widest transition-all ${
                allFinalized && teams.length > 0
                  ? 'bg-orange-gradient-btn text-white shadow-lg active:scale-95' 
                  : 'bg-gaffer-surface text-gaffer-subtle border border-gaffer-border cursor-not-allowed'
              }`}
            >
              {finalizeAllMutation.isPending ? 'Processing...' : 'Finalize All Pricing'}
            </button>
          )}
        </div>
      </div>

      <Link
        href={inHq ? `${HQ_BASE}/tournaments/${competitionId}/managers` : `/admin/tournaments/${competitionId}/managers`}
        className="flex items-center justify-between rounded-2xl bg-gaffer-card border border-gaffer-border p-4"
      >
        <div>
          <h4 className="text-white font-display font-bold text-sm uppercase tracking-tight">Managers and their teams</h4>
          <p className="text-gaffer-muted text-xs mt-1">See everyone in this tournament and the team each picked.</p>
        </div>
        <span className="text-gaffer-orange text-xs font-black uppercase tracking-widest">See all</span>
      </Link>
      <SquadRulesCard key={JSON.stringify(season.resolvedRules) + season.squadBudget} competitionId={competitionId} season={season} />
      <LockTimeCard key={season.resolvedLockMinutes} competitionId={competitionId} season={season} />
      <ScoringCard key={JSON.stringify(season.resolvedScoring)} competitionId={competitionId} season={season} />
      <RoundSettingsCard competitionId={competitionId} gameweeks={gameweeks ?? []} />

      {syncStatus && (syncStatus.notInFantasy > 0 || syncStatus.needPrice > 0) && (
        <div role="status" className="rounded-2xl border border-orange-500/30 bg-orange-500/10 p-4 space-y-1">
          {syncStatus.notInFantasy > 0 && (
            <p className="text-orange-200 text-sm font-body">
              <b>{syncStatus.notInFantasy}</b> {syncStatus.notInFantasy === 1 ? 'player has' : 'players have'} registered but {syncStatus.notInFantasy === 1 ? 'is' : 'are'} not in Fantasy yet. Press <b>Sync players</b>.
            </p>
          )}
          {syncStatus.needPrice > 0 && (
            <p className="text-orange-200 text-sm font-body">
              <b>{syncStatus.needPrice}</b> {syncStatus.needPrice === 1 ? 'player needs' : 'players need'} a price. Fans can&apos;t pick them until you price them: open the team below.
            </p>
          )}
        </div>
      )}

      {/* Gameweeks — creating a round/schedule entry does NOT automatically
          create the matching fantasy gameweek; this is that missing step.
          Without it, a round's fixtures show up in Fixtures but never in
          Home or My Team, and scoring has nowhere to go once matches finish. */}
      {(() => {
        const roundCount = rounds?.length ?? 0
        const gameweekCount = gameweeks?.length ?? 0
        const pendingCount = Math.max(0, roundCount - gameweekCount)
        if (roundCount === 0 && gameweekCount === 0) return null
        const sortedGws = [...(gameweeks ?? [])].sort((a, b) => a.gameweekNumber - b.gameweekNumber)

        return (
          <div className="bg-gaffer-card border border-gaffer-border rounded-2xl p-6 space-y-4">
          <div className="flex flex-col md:flex-row items-center gap-6">
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-1">
                <div className={`w-2 h-2 rounded-full ${pendingCount === 0 ? 'bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.5)]' : 'bg-yellow-500 animate-pulse'}`} />
                <h3 className="font-display font-bold text-white uppercase tracking-tight">Gameweeks</h3>
              </div>
              <p className="text-gaffer-muted text-xs">
                {pendingCount === 0
                  ? `All ${roundCount} round${roundCount === 1 ? '' : 's'} have a fantasy gameweek.`
                  : `${gameweekCount} of ${roundCount} rounds have a fantasy gameweek — ${pendingCount} round${pendingCount === 1 ? '' : 's'} won't show in Home or My Team until generated.`}
              </p>
            </div>

            <button
              onClick={() => generateGameweeksMutation.mutate()}
              disabled={pendingCount === 0 || generateGameweeksMutation.isPending}
              className={`px-6 py-3 rounded-xl font-display font-bold text-[10px] uppercase tracking-widest transition-all flex items-center gap-2 whitespace-nowrap ${
                pendingCount > 0
                  ? 'bg-orange-gradient-btn text-white shadow-lg active:scale-95'
                  : 'bg-gaffer-surface text-gaffer-subtle border border-gaffer-border cursor-not-allowed'
              }`}
            >
              <CalendarPlus size={14} />
              {generateGameweeksMutation.isPending ? 'Generating...' : pendingCount === 0 ? 'Up to date' : `Generate ${pendingCount} Gameweek${pendingCount === 1 ? '' : 's'}`}
            </button>
          </div>

          {/* Each gameweek, with a way to delete it (its matches, points and linked data go with it) */}
          {sortedGws.length > 0 && (
            <ul className="divide-y divide-white/5 border-t border-white/5">
              {sortedGws.map((gw) => (
                <li key={gw._id} className="flex items-center gap-3 py-2.5">
                  <span className="w-10 shrink-0 text-gaffer-muted text-xs font-bold">GW{gw.gameweekNumber}</span>
                  <span className="flex-1 min-w-0 truncate text-white text-sm">{gw.name}</span>
                  <button
                    onClick={() => setDeletingGameweekId(gw._id)}
                    aria-label={`Delete Gameweek ${gw.gameweekNumber}`}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-widest text-red-300 border border-red-500/30 hover:bg-red-500/10"
                  >
                    <Trash2 size={12} /> Delete
                  </button>
                </li>
              ))}
            </ul>
          )}
          </div>
        )
      })()}

      <PositionProblemsCard competitionId={competitionId} />

      <RemovedFantasyPlayersCard competitionId={competitionId} />

      {deletingGameweekId && (
        <DeleteGameweekDialog
          competitionId={competitionId}
          gameweekId={deletingGameweekId}
          onClose={() => setDeletingGameweekId(null)}
          onDeleted={(message) => toast.addToast(message, 'success')}
        />
      )}

      {teams.length === 0 ? (
        <div className="bg-gaffer-card border border-gaffer-border border-dashed rounded-3xl p-10 text-center space-y-4">
           <div className="w-16 h-16 bg-white/5 rounded-2xl flex items-center justify-center mx-auto text-gaffer-muted/30">
              <Users size={32} />
           </div>
           <div>
              <h4 className="text-white/60 font-display font-bold uppercase tracking-tight">Waiting for Sync</h4>
              <p className="text-gaffer-muted/40 text-[10px] mt-1 max-w-[200px] mx-auto uppercase tracking-widest leading-relaxed">Sync teams from the tournament roster to start pricing.</p>
           </div>
        </div>
      ) : (
        <div className="space-y-3">
            <h4 className="text-gaffer-muted text-[10px] font-body uppercase tracking-widest px-2">Team Pricing Status</h4>
            <div className="grid grid-cols-1 gap-3">
            {teams.map((t: any, i: number) => (
                <motion.button 
                key={t.teamId}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.05 }}
                onClick={() => router.push(inHq ? `${HQ_BASE}/fantasy/${competitionId}/pricing/${t.teamId}` : `/admin/fantasy/${competitionId}/pricing/${t.teamId}`)}
                className="w-full bg-gaffer-card border border-gaffer-border rounded-2xl p-4 flex items-center gap-4 group hover:border-gaffer-orange/30 transition-all"
                >
                <div className="w-12 h-12 rounded-xl bg-gaffer-surface flex items-center justify-center text-xl overflow-hidden shadow-inner">
                    {t.logoUrl ? <img src={t.logoUrl} className="w-full h-full object-cover" /> : '⚽'}
                </div>
                
                <div className="flex-1 text-left">
                    <p className="text-white font-display font-bold text-sm truncate uppercase tracking-tight">{t.name}</p>
                    <div className="flex items-center gap-2 mt-0.5">
                    <div className="flex items-center gap-1 text-[10px] font-body">
                        {t.pricedCount === t.totalCount ? (
                            <span className="text-green-400 font-bold">ALL PRICED</span>
                        ) : (
                            <span className="text-gaffer-muted">{t.pricedCount}/{t.totalCount} PRICED</span>
                        )}
                    </div>
                    {t.pricingFinalized && (
                        <div className="flex items-center gap-1 bg-green-500/10 border border-green-500/20 px-1.5 py-0.5 rounded-full">
                            <CheckCircle2 size={8} className="text-green-400" />
                            <span className="text-[8px] font-black text-green-400 uppercase tracking-tighter italic">FINAL</span>
                        </div>
                    )}
                    </div>
                </div>

                <div className="w-8 h-8 rounded-full bg-gaffer-surface flex items-center justify-center text-gaffer-subtle group-hover:bg-gaffer-orange/10 group-hover:text-gaffer-orange transition-all">
                    <ChevronRight size={16} />
                </div>
                </motion.button>
            ))}
            </div>
        </div>
      )}
    </div>
  )
}
