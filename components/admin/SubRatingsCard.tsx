'use client'

import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { calculatePlayerRating, eventsForPlayer } from '@/lib/ratingsEngine'
import { setBenchRating } from '@/lib/services/fixture.service'
import { useToast } from '@/store/toastStore'
import { getErrorMessage } from '@/lib/api'
import { playerShortName } from '@/lib/playerName'

const idOf = (v: any) => (v && typeof v === 'object' ? String(v._id) : v ? String(v) : '')
const colour = (r: number) => (r >= 7 ? 'bg-[#16A34A] text-white' : r >= 6 ? 'bg-[#EAB308] text-black' : 'bg-[#DC2626] text-white')

interface Side { key: 'home' | 'away'; teamId: string; name: string; squad: any[]; benchRatings: { playerId: string; rating: number | null }[] }

/**
 * Substitutes who came on, with their rating: worked out from what they did (like starters), or the one the organiser
 * set. Tap one to change it. Starters are rated on the pitch above.
 */
export function SubRatingsCard({ fixtureId, events, sides }: { fixtureId: string; events: any[]; sides: Side[] }) {
  const qc = useQueryClient()
  const { addToast } = useToast()
  const [editing, setEditing] = useState<{ side: Side; player: any; value: number } | null>(null)
  const [busy, setBusy] = useState(false)

  const rows = sides.map((side) => {
    const subs = events
      .filter((e: any) => String(e.rawType || e.type) === 'substitution' && idOf(e.teamId) === side.teamId)
      .sort((a: any, b: any) => (a.minute ?? 0) - (b.minute ?? 0))
    const players = subs
      .map((e: any) => ({ minute: e.minute, player: side.squad.find((p: any) => String(p._id) === idOf(e.playerInId)) }))
      .filter((x) => x.player)
    return { side, players }
  })
  if (rows.every((r) => r.players.length === 0)) return null

  const ratingOf = (side: Side, p: any) => {
    const set = side.benchRatings.find((r) => String(r.playerId) === String(p._id))?.rating
    return { set: set ?? null, value: set ?? calculatePlayerRating(p.position || 'MID', eventsForPlayer(p._id, events)) }
  }

  const save = async (rating: number | null) => {
    if (!editing) return
    setBusy(true)
    try {
      await setBenchRating(fixtureId, editing.side.teamId, editing.player._id, rating)
      qc.invalidateQueries({ queryKey: ['lineups', fixtureId] })
      addToast(rating == null ? 'Rating worked out from the match again' : 'Rating saved', 'success')
      setEditing(null)
    } catch (e) {
      addToast(getErrorMessage(e), 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="rounded-2xl bg-white/5 border border-white/5 p-4 space-y-3" aria-label="Substitutes who came on">
      <div>
        <h3 className="text-white font-inter font-bold text-sm">Substitutes who came on</h3>
        <p className="text-white/40 text-xs">Their rating shows on the fans&apos; lineup. Tap one to change it.</p>
      </div>
      {rows.filter((r) => r.players.length).map(({ side, players }) => (
        <div key={side.key} className="space-y-1">
          <p className="text-[10px] font-inter font-bold uppercase tracking-widest text-white/40">{side.name}</p>
          {players.map(({ minute, player }) => {
            const r = ratingOf(side, player)
            return (
              <button
                key={player._id}
                onClick={() => setEditing({ side, player, value: Math.round(r.value * 10) / 10 })}
                className="w-full flex items-center gap-3 py-2 text-left"
              >
                <span className="flex-1 min-w-0 truncate text-white text-sm font-medium">{playerShortName(player)}</span>
                <span className="text-[#16A34A] text-xs font-semibold">↑ {minute}&apos;</span>
                {r.set != null && <span className="text-[10px] text-white/40">set</span>}
                <span className={`rounded px-1.5 py-0.5 text-xs font-bold tabular-nums ${colour(r.value)}`}>{r.value.toFixed(1)}</span>
              </button>
            )
          })}
        </div>
      ))}

      {editing && (
        <div className="fixed inset-0 z-[999] flex items-end justify-center px-4 pb-10" role="dialog" aria-modal="true" aria-label={`Rate ${playerShortName(editing.player)}`}>
          <div className="absolute inset-0 bg-black/80" onClick={() => !busy && setEditing(null)} />
          <div className="relative w-full max-w-sm rounded-3xl bg-[#1C1F2D] border border-white/10 p-6 space-y-4">
            <h4 className="text-white font-bold">Rate {playerShortName(editing.player)}</h4>
            <div className="flex items-center justify-center gap-4">
              <button aria-label="Lower" onClick={() => setEditing({ ...editing, value: Math.max(3, Math.round((editing.value - 0.1) * 10) / 10) })} className="w-11 h-11 rounded-full bg-white/10 text-white text-xl font-bold">−</button>
              <span className={`min-w-[64px] text-center rounded-lg px-3 py-2 text-xl font-bold tabular-nums ${colour(editing.value)}`}>{editing.value.toFixed(1)}</span>
              <button aria-label="Higher" onClick={() => setEditing({ ...editing, value: Math.min(10, Math.round((editing.value + 0.1) * 10) / 10) })} className="w-11 h-11 rounded-full bg-white/10 text-white text-xl font-bold">+</button>
            </div>
            <div className="flex gap-2">
              <button onClick={() => save(null)} disabled={busy} className="flex-1 h-11 rounded-full border border-white/15 text-white text-sm font-bold disabled:opacity-50">Work it out</button>
              <button onClick={() => save(editing.value)} disabled={busy} className="flex-1 h-11 rounded-full bg-[#FF5C00] text-white text-sm font-bold disabled:opacity-50">{busy ? 'Saving…' : 'Save'}</button>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
