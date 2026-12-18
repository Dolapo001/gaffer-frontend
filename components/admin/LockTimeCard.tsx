'use client'

import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { updateFantasyLockMinutes, type FantasySeason } from '@/lib/services/fantasy.service'
import { useToastStore } from '@/store/toastStore'
import { getErrorMessage } from '@/lib/api'

const field = 'w-full h-11 bg-[#181928] border border-white/10 rounded-xl px-3 text-white text-sm font-chakra font-bold'

/** The organiser's lock time: how long before a round's first kick-off squads close, for every manager. */
export function LockTimeCard({ competitionId, season }: { competitionId: string; season: FantasySeason }) {
  const qc = useQueryClient()
  const toast = useToastStore()
  const current = season.resolvedLockMinutes ?? 60
  const [minutes, setMinutes] = useState(String(current))

  const save = useMutation({
    mutationFn: (value: number | null) => updateFantasyLockMinutes(competitionId, value),
    onSuccess: () => {
      for (const key of ['fantasy-season', 'gameweeks', 'fantasy-gameweeks']) qc.invalidateQueries({ queryKey: [key, competitionId] })
      toast.addToast('Lock time saved', 'success')
    },
    onError: (err) => toast.addToast(getErrorMessage(err), 'error'),
  })

  const value = Number(minutes)
  const valid = minutes !== '' && value <= 1440

  return (
    <section aria-label="Lock time" className="rounded-2xl bg-gaffer-card border border-gaffer-border p-4 space-y-3">
      <div>
        <h4 className="text-white font-display font-bold text-sm uppercase tracking-tight">Lock time</h4>
        <p className="text-gaffer-muted text-xs mt-1">
          Squads close this many minutes before the first match of each round, for everyone. If matches are running late,
          move the match or change this; a round stays locked once one of its matches has started.
        </p>
      </div>
      <label className="block text-[11px] text-white/50">Minutes before kick-off
        <input inputMode="numeric" className={field} value={minutes} onChange={(e) => setMinutes(e.target.value.replace(/\D/g, ''))} />
      </label>
      <div className="flex items-center gap-3">
        <button
          onClick={() => save.mutate(value)}
          disabled={!valid || value === current || save.isPending}
          className="px-4 py-2.5 rounded-xl bg-gaffer-surface border border-white/10 text-white text-xs font-black uppercase tracking-widest disabled:opacity-40"
        >
          {save.isPending ? 'Saving…' : 'Save lock time'}
        </button>
        {season.lockMinutes != null && (
          <button onClick={() => save.mutate(null)} disabled={save.isPending} className="text-xs text-white/50 underline">
            Use the usual {season.defaultLockMinutes} minutes
          </button>
        )}
      </div>
    </section>
  )
}
