'use client'

/** Basketball game rules a tournament sets (and can change later): quarter and overtime length, fouls. */
export interface BasketballSettings { quarterMinutes: number; overtimeMinutes: number; foulLimit: number; bonusFouls: number }
export const BASKETBALL_DEFAULTS: BasketballSettings = { quarterMinutes: 10, overtimeMinutes: 5, foulLimit: 5, bonusFouls: 5 }
export const isBasketballSport = (sport?: string | null) => String(sport || '').toLowerCase() === 'basketball'

const FIELDS: { key: keyof BasketballSettings; label: string; hint: string; min: number; max: number }[] = [
  { key: 'quarterMinutes', label: 'Quarter length', hint: 'minutes, 4 quarters', min: 1, max: 20 },
  { key: 'overtimeMinutes', label: 'Overtime length', hint: 'minutes, when level', min: 1, max: 10 },
  { key: 'foulLimit', label: 'Foul out on', hint: 'personal fouls', min: 3, max: 10 },
  { key: 'bonusFouls', label: 'Bonus from', hint: 'team fouls in a quarter', min: 2, max: 10 },
]

export function BasketballSettingsFields({ value, onChange }: { value: BasketballSettings; onChange: (v: BasketballSettings) => void }) {
  return (
    <div className="space-y-3 text-start">
      <p className="text-[11px] font-chakra font-black uppercase tracking-widest text-white/40 ml-1">Basketball rules</p>
      <div className="grid grid-cols-2 gap-3">
        {FIELDS.map((f) => (
          <label key={f.key} className="rounded-2xl border border-white/5 bg-[#1E2032] px-4 py-3">
            <span className="block text-xs font-bold text-white">{f.label}</span>
            <span className="mt-1 flex items-center gap-2">
              <input
                type="number" inputMode="numeric" min={f.min} max={f.max} value={value[f.key]}
                onChange={(e) => onChange({ ...value, [f.key]: Math.max(f.min, Math.min(f.max, Number(e.target.value) || f.min)) })}
                className="w-14 rounded-lg bg-black/30 px-2 py-1.5 text-center text-base font-bold text-white outline-none"
                aria-label={f.label}
              />
              <span className="text-[11px] text-white/40">{f.hint}</span>
            </span>
          </label>
        ))}
      </div>
      <p className="text-[11px] text-white/40 ml-1">No draws: a game level after 4 quarters goes to overtime. Wins get 2 points in the table, losses 1.</p>
    </div>
  )
}
