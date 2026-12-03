'use client'

import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { BarChart3 } from 'lucide-react'
import { getStatsSettings, saveStatsSettings } from '@/lib/services/fixture.service'
import { useToastStore } from '@/store/toastStore'
import { getErrorMessage } from '@/lib/api'

function Switch({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)}
      className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${on ? 'bg-gaffer-orange' : 'bg-white/15'}`}>
      <span className={`absolute top-1 h-5 w-5 rounded-full bg-white transition-all ${on ? 'left-6' : 'left-1'}`} />
    </button>
  )
}

/**
 * Tournament settings for match statistics: record them or not, which ones (only those the organiser can really count
 * at the touchline), and whether they give Fantasy points from a gameweek still to come (played gameweeks never change).
 */
export function MatchStatsSettingsCard({ competitionId }: { competitionId: string }) {
  const qc = useQueryClient()
  const toast = useToastStore()
  const { data } = useQuery({ queryKey: ['stats-settings', competitionId], queryFn: () => getStatsSettings(competitionId) })
  const [draft, setDraft] = useState<{ enabled: boolean; recorded: string[]; countsForFantasy: boolean; fromGameweek: number | null } | null>(null)
  useEffect(() => {
    if (data && !draft) setDraft({ enabled: data.enabled, recorded: data.recorded, countsForFantasy: data.countsForFantasy, fromGameweek: data.fromGameweek ?? data.firstOpenGameweek })
  }, [data, draft])

  const save = useMutation({
    mutationFn: () => saveStatsSettings(competitionId, draft!),
    onSuccess: (s) => {
      qc.setQueryData(['stats-settings', competitionId], s)
      setDraft({ enabled: s.enabled, recorded: s.recorded, countsForFantasy: s.countsForFantasy, fromGameweek: s.fromGameweek ?? s.firstOpenGameweek })
      toast.addToast('Match statistics saved', 'success')
    },
    onError: (e) => toast.addToast(getErrorMessage(e), 'error'),
  })

  if (!data || !draft) return <div className="h-24 animate-pulse rounded-2xl bg-white/5" />
  const toggle = (k: string) => setDraft({ ...draft, recorded: draft.recorded.includes(k) ? draft.recorded.filter((x) => x !== k) : [...draft.recorded, k] })
  const dirty = JSON.stringify(draft) !== JSON.stringify({ enabled: data.enabled, recorded: data.recorded, countsForFantasy: data.countsForFantasy, fromGameweek: data.fromGameweek ?? data.firstOpenGameweek })
  const gwOptions = Array.from({ length: 12 }, (_, i) => data.firstOpenGameweek + i)

  const Group = ({ title, keys }: { title: string; keys: string[] }) => (
    <div className="space-y-2">
      <p className="text-[11px] font-bold uppercase tracking-widest text-white/40">{title}</p>
      <div className="flex flex-wrap gap-2">
        {keys.map((k) => (
          <button key={k} type="button" aria-pressed={draft.recorded.includes(k)} onClick={() => toggle(k)}
            className={`rounded-full border px-3 py-1.5 text-[12px] font-semibold ${draft.recorded.includes(k) ? 'border-gaffer-orange bg-gaffer-orange/15 text-white' : 'border-white/10 text-white/60'}`}>
            {data.labels[k] || k}
          </button>
        ))}
      </div>
    </div>
  )

  return (
    <section className="space-y-4 rounded-2xl border border-white/5 bg-white/[0.03] p-5" aria-label="Match statistics">
      <div className="flex items-start gap-3">
        <BarChart3 size={18} className="mt-0.5 shrink-0 text-gaffer-orange" />
        <div className="min-w-0 flex-1">
          <h3 className="font-display font-bold uppercase tracking-tight text-white">Match statistics</h3>
          <p className="text-xs text-white/50">Record more than goals and cards: shots, key passes, saves and more. Fans see them in each match&apos;s Statistics tab.</p>
        </div>
        <Switch on={draft.enabled} onChange={(v) => setDraft({ ...draft, enabled: v, countsForFantasy: v && draft.countsForFantasy })} label="Record match statistics" />
      </div>

      {draft.enabled && (
        <>
          <p className="text-xs text-white/60">Pick only what someone at the match can count. Each one gets a +1 button in the match console.</p>
          <Group title="Team stats" keys={data.available.team} />
          <Group title="Player stats" keys={data.available.player} />

          <div className="space-y-3 rounded-xl bg-black/20 p-4">
            <div className="flex items-center gap-3">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-white">Count towards Fantasy</p>
                <p className="text-xs text-white/50">Players earn points from these stats, as well as goals and assists.</p>
              </div>
              <Switch on={draft.countsForFantasy} onChange={(v) => setDraft({ ...draft, countsForFantasy: v })} label="Stats count towards Fantasy" />
            </div>
            {draft.countsForFantasy && (
              <>
                <label className="flex items-center justify-between gap-3 text-sm text-white">
                  <span>Starting from</span>
                  <select value={draft.fromGameweek ?? data.firstOpenGameweek} onChange={(e) => setDraft({ ...draft, fromGameweek: Number(e.target.value) })}
                    className="rounded-lg border border-white/10 bg-[#11121C] px-3 py-2 text-sm text-white">
                    {data.fromGameweek != null && data.fromGameweek < data.firstOpenGameweek && <option value={data.fromGameweek}>Gameweek {data.fromGameweek}</option>}
                    {gwOptions.map((n) => <option key={n} value={n}>Gameweek {n}</option>)}
                  </select>
                </label>
                <p className="text-xs text-white/45">Gameweeks already played don&apos;t change.</p>
                <ul className="space-y-1 text-xs text-white/60">
                  {data.pointsGuide.filter((g) => draft.recorded.includes(g.key)).map((g) => <li key={g.key}>• {g.text}</li>)}
                </ul>
              </>
            )}
          </div>
        </>
      )}

      {dirty && (
        <button onClick={() => save.mutate()} disabled={save.isPending}
          className="h-11 w-full rounded-full bg-gaffer-orange text-sm font-bold text-white disabled:opacity-50">
          {save.isPending ? 'Saving…' : 'Save match statistics'}
        </button>
      )}
    </section>
  )
}
