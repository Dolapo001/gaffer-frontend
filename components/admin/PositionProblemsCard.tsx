'use client'

import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AlertTriangle } from 'lucide-react'
import { getPositionProblems, resetPlayerPosition, type PositionProblems } from '@/lib/services/fantasy.service'
import { useToastStore } from '@/store/toastStore'
import { getErrorMessage } from '@/lib/api'

type Row = PositionProblems['players'][number]
const NAME: Record<string, string> = { GK: 'goalkeeper', DEF: 'defender', MID: 'midfielder', FWD: 'forward' }

/**
 * Managers' squads that stopped adding up because a player's Fantasy position changed after they were bought (a
 * midfielder turned defender leaves 6 defenders). Reset takes the player out of those squads: each manager gets back
 * what they paid, uses no transfer, and adds a player of the old position in the empty place for free. Managers who
 * bought the player in the new position keep them. Shown only when there is a problem.
 */
export function PositionProblemsCard({ competitionId }: { competitionId: string }) {
  const qc = useQueryClient()
  const toast = useToastStore()
  const [confirming, setConfirming] = useState<Row | null>(null)
  const { data } = useQuery({
    queryKey: ['fantasy-position-problems', competitionId],
    queryFn: () => getPositionProblems(competitionId),
  })
  const reset = useMutation({
    mutationFn: (r: Row) => resetPlayerPosition(competitionId, r.fantasyPlayerId, r.from),
    onSuccess: (res, r) => {
      qc.invalidateQueries({ queryKey: ['fantasy-position-problems', competitionId] })
      qc.invalidateQueries({ queryKey: ['player-pricing', competitionId] })
      setConfirming(null)
      const n = res?.removedFrom ?? 0
      toast.addToast(
        n === 0
          ? `${r.name} wasn't in any broken squad as a ${NAME[r.from]}. Nothing changed.`
          : `${r.name} was taken out of ${n} ${n === 1 ? 'squad' : 'squads'}. Those managers got back what they paid and will add a ${NAME[r.from]} for free.`,
        n === 0 ? 'info' : 'success',
      )
    },
    onError: (e) => toast.addToast(getErrorMessage(e), 'error'),
  })

  if (!data || data.brokenSquads === 0) return null
  const recorded = data.players.filter((p) => p.recorded)
  const pickFrom = data.players.filter((p) => !p.recorded)
  const squads = data.brokenSquads === 1 ? 'manager’s squad no longer adds up' : 'managers’ squads no longer add up'

  const RowItem = ({ r }: { r: Row }) => (
    <li className="py-2.5 flex items-center justify-between gap-3">
      <div className="min-w-0">
        <p className="text-white text-sm font-semibold truncate">
          {r.name}
          {r.team ? <span className="text-gaffer-muted font-normal"> · {r.team}</span> : null}
        </p>
        <p className="text-gaffer-muted text-[11px]">
          Bought as {r.from} · now {r.current} · in {r.squads} broken {r.squads === 1 ? 'squad' : 'squads'}
        </p>
      </div>
      <button
        onClick={() => setConfirming(r)}
        disabled={reset.isPending}
        className="shrink-0 px-3 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-widest text-white bg-gaffer-orange disabled:opacity-40"
      >
        Reset
      </button>
    </li>
  )

  return (
    <div className="bg-red-500/5 border border-red-500/30 rounded-2xl p-6 space-y-3">
      <div className="flex items-center gap-2">
        <AlertTriangle size={16} className="text-red-300" />
        <h3 className="font-display font-bold text-white uppercase tracking-tight">Squads broken by a position change</h3>
      </div>
      <p className="text-gaffer-muted text-xs">
        {data.brokenSquads} {squads} because a player&apos;s position changed after they were bought. Reset takes that
        player out of those squads only. The managers get back what they paid and add a player of the old position for
        free{data.replacementOpen ? '' : ' when the next gameweek opens'}. Anyone who bought the player in the new
        position keeps them.
      </p>

      {recorded.length > 0 && <ul className="divide-y divide-white/5">{recorded.map((r) => <RowItem key={`${r.fantasyPlayerId}-${r.from}`} r={r} />)}</ul>}

      {data.unexplained > 0 && pickFrom.length > 0 && (
        <div className="space-y-1">
          <p className="text-yellow-300 text-xs font-semibold">
            {recorded.length > 0 ? 'Other squads: ' : ''}
            We can&apos;t tell which player you changed in {data.unexplained} {data.unexplained === 1 ? 'squad' : 'squads'}.
            Find the player whose position you changed and press Reset.
          </p>
          <ul className="divide-y divide-white/5 max-h-72 overflow-y-auto">
            {pickFrom.map((r) => <RowItem key={`${r.fantasyPlayerId}-${r.from}`} r={r} />)}
          </ul>
        </div>
      )}

      {data.players.length === 0 && (
        <p className="text-sm text-yellow-300">These squads don&apos;t add up, but no single player explains it. Contact Gaffer support.</p>
      )}

      {confirming && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-6" role="dialog" aria-modal="true" aria-label={`Reset ${confirming.name}`}>
          <div className="absolute inset-0 bg-black/70" onClick={() => !reset.isPending && setConfirming(null)} />
          <div className="relative w-full max-w-sm bg-[#1C1D2B] border border-white/10 rounded-3xl p-6 space-y-4">
            <h4 className="text-white font-bold text-lg">Reset {confirming.name}?</h4>
            <p className="text-white/70 text-sm">
              {confirming.name} leaves {confirming.squads === 1 ? 'the squad that' : `the ${confirming.squads} squads that`} bought
              them as a {NAME[confirming.from]}. {confirming.squads === 1 ? 'That manager gets' : 'Those managers get'} back
              what they paid, {confirming.squads === 1 ? 'uses' : 'use'} no transfer, and {confirming.squads === 1 ? 'adds' : 'add'} a{' '}
              {NAME[confirming.from]} in the empty place for free. Points already scored stay.
            </p>
            <div className="flex gap-2">
              <button onClick={() => setConfirming(null)} disabled={reset.isPending} className="flex-1 h-11 rounded-full border border-white/15 text-white font-bold text-sm">
                Cancel
              </button>
              <button onClick={() => reset.mutate(confirming)} disabled={reset.isPending} className="flex-1 h-11 rounded-full bg-gaffer-orange text-white font-bold text-sm disabled:opacity-50">
                {reset.isPending ? 'Resetting…' : 'Reset'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
