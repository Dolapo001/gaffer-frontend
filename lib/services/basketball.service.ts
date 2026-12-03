import { api } from '@/lib/api'

/** One player's line in the box score */
export interface BBLine {
  playerId: string
  name: string
  fullName: string
  jerseyNumber: number | null
  position: string | null
  photoUrl: string | null
  min: number
  pts: number; fgm: number; fga: number; tpm: number; tpa: number; ftm: number; fta: number
  oreb: number; dreb: number; reb: number; ast: number; stl: number; blk: number; to: number; pf: number; tech: number
  onCourt: boolean
  fouledOut: boolean
  rating: number | null
  ratingSet: boolean
}
export interface BBTotals {
  pts: number; fgm: number; fga: number; tpm: number; tpa: number; ftm: number; fta: number
  oreb: number; dreb: number; reb: number; ast: number; stl: number; blk: number; to: number; pf: number
  fgPct: number | null; tpPct: number | null; ftPct: number | null
}
export interface BBTeam {
  _id: string
  name: string
  shortName: string | null
  logoUrl: string | null
  players: BBLine[]
  totals: BBTotals
  teamFouls: number
  inBonus: boolean
  timeouts: number
  onCourt: string[]
}
export interface BBState {
  fixtureId: string
  competition: { _id: string; name: string }
  status: string
  /** The team that didn't turn up, when the game was forfeited */
  forfeit: { teamId: string } | null
  settings: { quarterMinutes: number; overtimeMinutes: number; foulLimit: number; bonusFouls: number }
  clock: { period: number; label: string; running: boolean; remainingMs: number; periodOver: boolean; periodMs: number }
  serverNow: number
  score: { home: number; away: number }
  home: BBTeam
  away: BBTeam
  periods: { period: number; label: string; home: number; away: number }[]
  lineupsReady: boolean
  recent: { _id: string; type: string; teamId: string; playerId: string | null; description: string; clock: string | null; period: number | null }[]
}

export type BBAction = 'made' | 'miss' | 'rebound' | 'assist' | 'steal' | 'block' | 'turnover' | 'foul' | 'timeout' | 'sub'

const base = (id: string) => `/basketball/fixtures/${id}`
export const getBasketballState = (fixtureId: string) => api.get<BBState>(base(fixtureId), { public: true })
export const startBasketballGame = (fixtureId: string) => api.post<BBState>(`${base(fixtureId)}/start`)
export const basketballClock = (fixtureId: string, action: 'start' | 'pause' | 'adjust', seconds?: number) =>
  api.post<BBState>(`${base(fixtureId)}/clock`, { action, seconds })
export const basketballAction = (fixtureId: string, body: { action: BBAction; teamId: string; playerId?: string; points?: number; kind?: string; isCoach?: boolean; coachName?: string; playerOutId?: string; playerInId?: string; clientEventId?: string }) =>
  api.post<BBState>(`${base(fixtureId)}/actions`, body)
export const basketballUndo = (fixtureId: string, eventId: string) => api.delete<BBState>(`${base(fixtureId)}/actions/${eventId}`)
export const basketballEndPeriod = (fixtureId: string) => api.post<BBState>(`${base(fixtureId)}/period/end`)
export const basketballNextPeriod = (fixtureId: string) => api.post<BBState>(`${base(fixtureId)}/period/next`)
export const basketballEndGame = (fixtureId: string) => api.post<BBState>(`${base(fixtureId)}/end`)

/** The clock as it stands now, worked out from the server's reading. */
export function liveRemaining(state: Pick<BBState, 'clock' | 'serverNow'>, receivedAt: number) {
  if (!state.clock.running) return state.clock.remainingMs
  return Math.max(0, state.clock.remainingMs - (Date.now() - receivedAt))
}
export const fmtClock = (ms: number) => {
  const s = Math.ceil(ms / 1000)
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

/** Season numbers: games played, totals, per game, shooting and average rating */
export interface BBSeason {
  gp: number
  totals: { min: number; pts: number; reb: number; ast: number; stl: number; blk: number; to: number; pf: number; fgm: number; fga: number; tpm: number; tpa: number; ftm: number; fta: number }
  perGame: { min: number; pts: number; reb: number; ast: number; stl: number; blk: number; to: number; tpm: number }
  fgPct: number | null
  tpPct: number | null
  ftPct: number | null
  rating: number | null
}
export interface BBLeader extends BBSeason {
  playerId: string
  name: string
  jerseyNumber: number | null
  position: string | null
  photoUrl: string | null
  team: { _id: string; name: string; shortName: string | null; logoUrl: string | null } | null
}
export interface BBGameLine {
  fixtureId: string
  status: string
  kickoffAt: string
  competition: { _id: string; name: string }
  opponent: { _id: string; name: string; shortName: string | null; logoUrl: string | null } | null
  home: boolean
  score: string
  result: 'W' | 'L' | null
  line: { min: number; pts: number; reb: number; ast: number; stl: number; blk: number; to: number; pf: number; fgm: number; fga: number; tpm: number; tpa: number; ftm: number; fta: number; rating: number | null }
}
// GET /basketball/competitions/:id/leaders — public
export const getBasketballLeaders = (competitionId: string) =>
  api.get<{ competition: { _id: string; name: string }; games: number; players: BBLeader[] }>(`/basketball/competitions/${competitionId}/leaders`, { public: true })
// GET /basketball/players/:id — public: the player's games and season numbers
export const getBasketballPlayer = (playerId: string) =>
  api.get<{ games: BBGameLine[]; season: BBSeason }>(`/basketball/players/${playerId}`, { public: true })

// POST /basketball/fixtures/:id/forfeit — a team didn't turn up: the other team wins 20-0, the absent team gets 0 points
export const basketballForfeit = (fixtureId: string, teamId: string) => api.post<BBState>(`/basketball/fixtures/${fixtureId}/forfeit`, { teamId })
