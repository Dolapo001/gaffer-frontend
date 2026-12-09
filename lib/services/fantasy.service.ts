import { asArray } from '@/lib/asArray'
import { track } from '@/lib/analytics'
import { api, ApiError } from '@/lib/api'
import type { SquadRules } from '@/lib/squadRules'
import type { JerseyPattern } from '@/components/jersey/jerseyUtils'
import { mockFantasyTeam, mockPlayers } from '@/lib/testing-mocks/premierLeague'
// TODO: REMOVE MOCK DATA BEFORE PROD

export interface FantasySeason {
  _id: string
  competitionId: string
  squadBudget: number
  pricingFinalized: boolean
  registrationOpen: boolean
  createdAt: string
  /** Squad size, bench, starters, formation limits and club limit for the size of the game. Missing on old servers. */
  resolvedRules?: SquadRules
  /** The points for this tournament's size of game, with the organiser's changes. Missing on old servers. */
  resolvedScoring?: ScoringRules
  /** The organiser's changes to the points; null while the standard points are in use */
  scoring?: unknown
}

export interface ScoringRules {
  /** Small games: one point for anyone who gets on the pitch */
  flatAppearance: boolean
  concededPer: number
  goal: Record<'GK' | 'DEF' | 'MID' | 'FWD', number>
  assist: number
  cleanSheet: Record<'GK' | 'DEF' | 'MID' | 'FWD', number>
}

export interface FantasyGameweek {
  _id: string
  competitionId: string
  roundId: string
  name: string
  deadline: string
  /** When squad changes for this gameweek close, worked out by the server from the first match's kickoff and the
   *  organiser's lead time. Every countdown shows this. */
  lockAt?: string | null
  lockStatus: 'open' | 'locked'
  // Scoring lifecycle — 'completed' is the reliable signal that a gameweek's
  // points are final. The backend never transitions lockStatus away from
  // 'open', so don't gate "has this GW been played" on lockStatus.
  completionStatus: 'pending' | 'scoring' | 'completed'
  gameweekNumber: number
  stage?: 'group_stage' | 'round_of_16' | 'quarter_finals' | 'semi_finals' | 'final'
  /** The organiser's own rules for this round (anything missing follows the usual rules) */
  rules?: Partial<GameweekRules>
  /** What actually applies in this round. Missing on old servers. */
  effectiveRules?: GameweekRules
}

export interface GameweekRules {
  freeTransfers: number
  unlimitedTransfers: boolean
  maxPerClub: number
  /** Points lost for each transfer beyond the free ones */
  transferHit: number
  /** Squads lock this many minutes before the round's first kick-off */
  deadlineLeadMinutes: number
}

export interface StageRules {
  name: string
  freeTransfers: number
  maxPerRealTeam: number
  isUnlimitedTransfers: boolean
}

export function getStageRules(stage?: string): StageRules {
  switch (stage) {
    case 'round_of_16':
      return { name: 'Round of 16', freeTransfers: 99, maxPerRealTeam: 4, isUnlimitedTransfers: true }
    case 'quarter_finals':
      return { name: 'Quarter-Finals', freeTransfers: 3, maxPerRealTeam: 5, isUnlimitedTransfers: false }
    case 'semi_finals':
      return { name: 'Semi-Finals', freeTransfers: 5, maxPerRealTeam: 6, isUnlimitedTransfers: false }
    case 'final':
      return { name: 'Final', freeTransfers: 5, maxPerRealTeam: 8, isUnlimitedTransfers: false }
    default:
      return { name: 'Group Stage', freeTransfers: 1, maxPerRealTeam: 3, isUnlimitedTransfers: false }
  }
}

export interface FantasyPlayer {
  _id: string
  /** False once the player is out of Fantasy (left their squad, or taken out by the organiser) */
  isAvailable?: boolean
  removedAt?: string | null
  removedReason?: 'left_squad' | 'organiser' | null
  playerId: {
    _id: string
    firstName: string
    lastName: string
    displayName?: string
    position?: string
    picture?: string
  }
  teamId: {
    _id: string
    name: string
    shortName?: string
    handle: string
    logoUrl?: string
    // Backend populates as `jersey` (home kit). homeJersey kept for backwards-compat.
    jersey?: {
      primaryColor: string
      secondaryColor: string
      jerseyPattern: JerseyPattern
    }
    homeJersey?: {
      primaryColor: string
      secondaryColor: string
      jerseyPattern: JerseyPattern
    }
  }
  position: 'GK' | 'DEF' | 'MID' | 'FWD'
  price: number
  sellPrice?: number
  tier?: 'marquee' | 'elite' | 'standard' | 'budget'
  totalPoints?: number
}

/** A place left empty because a player's position changed after the manager bought them */
export interface PendingReplacement {
  removedPlayerId: string
  /** The player who was taken out */
  name: string
  /** The position to pick */
  position: 'GK' | 'DEF' | 'MID' | 'FWD'
  /** Their new position */
  nowPlaysAs: string | null
  /** What went back to the bank */
  refund: number
  wasCaptain: boolean
  /** Where the empty place is */
  slot?: 'xi' | 'bench'
}

export interface FantasyTeam {
  _id: string
  /** Places to fill after a position change (free, no transfer used), and when squad changes close */
  pendingReplacements?: PendingReplacement[]
  replacementDeadline?: string | null
  /** The empty places can be filled now; otherwise when the next gameweek opens */
  replacementOpen?: boolean
  userId: string
  competitionId: string
  teamName: string
  squad: FantasyPlayer[]
  startingXI: string[]
  bench: string[]
  captainId: string
  viceCaptainId: string
  totalPoints: number
  /** True once a valid 15-player squad has been saved. A named team without a squad is false. */
  isComplete?: boolean
  formation?: string
  transfersRemaining?: number
  bankBalance?: number
  // Optional — only present once the backend ships the coin-based transfer
  // economy (see BACKEND_CONTRACT.md). Read defensively: when absent, the
  // transfers UI falls back to today's points-hit model unchanged.
  freeTransfersRemaining?: number | null
  /** True before the season's first deadline (or in an unlimited stage) */
  unlimitedTransfers?: boolean
  /** The gameweek squad changes and transfers currently apply to */
  editingGameweekId?: string | null
  transferCostMode?: 'points' | 'coins'
  createdAt: string
}

// Overall (season) and per-gameweek leaderboards come back in genuinely
// different shapes from the backend — overall entries carry a flat userId +
// totalPoints (from FantasyTeam), gameweek entries nest userId under
// fantasyTeamId and use netPoints/grossPoints (from FantasyTeamGameweek).
// Both are wrapped in { data: [...] }, not { leaderboard: [...] }.
export interface OverallLeaderboardEntry {
  rank: number
  _id: string
  teamName: string
  userId: { _id: string; fullName?: string; username?: string; avatarUrl?: string }
  totalPoints: number
  lastGwPoints?: number
}

export interface OverallLeaderboardResponse {
  data: OverallLeaderboardEntry[]
  total: number
  page: number
  pageSize: number
}

export interface GameweekLeaderboardEntry {
  rank: number
  _id: string
  fantasyTeamId: { _id: string; teamName: string; userId: { _id: string; fullName?: string; username?: string } }
  grossPoints: number
  netPoints: number
  benchBoostActive?: boolean
}

export interface GameweekLeaderboardResponse {
  data: GameweekLeaderboardEntry[]
  total: number
  page: number
  pageSize: number
}

// POST /fantasy/:competitionId/enable
export async function enableFantasy(
  competitionId: string,
  squadBudget?: number,
): Promise<FantasySeason> {
  return api.post<FantasySeason>(`/fantasy/${competitionId}/enable`, { squadBudget })
}

// POST /fantasy/:competitionId/players/enroll
export async function enrollPlayers(
  competitionId: string,
  players: { playerId: string; teamId: string; position: string }[],
): Promise<{ data: { enrolled: number; skipped: number; errors: unknown[] } }> {
  return api.post(`/fantasy/${competitionId}/players/enroll`, { players })
}

// POST /fantasy/:competitionId/players/sync
export async function syncTournamentPlayers(
  competitionId: string,
): Promise<{ data: {
  enrolled: number; added: number; skipped: number; errors: unknown[]
  /** Fantasy positions that changed with the squad, and how many managers' squads now need a Reset */
  positionsChanged?: { fantasyPlayerId: string; from: string; to: string; squads: number }[]
  positionsHeld?: { fantasyPlayerId: string; fantasyPosition: string; squadPosition: string; squads: number }[]
  removed?: number
  restored?: number
} }> {
  return api.post(`/fantasy/${competitionId}/players/sync`)
}

export type FantasyPosition = 'GK' | 'DEF' | 'MID' | 'FWD'

// PATCH /fantasy/:competitionId/players/:fantasyPlayerId/position (organisers): always changes; `brokenSquads` say how
// many managers bought the player in the old position and now need a Reset
export const setFantasyPosition = (competitionId: string, fantasyPlayerId: string, position: FantasyPosition) =>
  api.patch<{ position: FantasyPosition; changed: boolean; brokenSquads?: number }>(`/fantasy/${competitionId}/players/${fantasyPlayerId}/position`, { position })

/** Squads that no longer add up because a player's position changed after they were bought, and who to Reset. */
export interface PositionProblems {
  brokenSquads: number
  players: {
    fantasyPlayerId: string
    name: string
    team: string | null
    /** Their Fantasy position now */
    current: FantasyPosition
    /** What managers bought them as: the empty place left by a Reset is for this position */
    from: FantasyPosition
    /** How many broken squads a Reset fixes */
    squads: number
    /** The app saw this change happen: almost certainly the right player */
    recorded: boolean
  }[]
  /** Broken squads no recorded change explains: the organiser picks which player they changed */
  unexplained: number
  /** Squad changes are open now, so managers can fill the empty place straight away */
  replacementOpen?: boolean
}

// POST /fantasy/:competitionId/players/:fantasyPlayerId/reset-position — the player leaves every squad that bought them
// as `fromPosition` and no longer adds up; those managers get back what they paid and fill the place for free
export const resetPlayerPosition = (competitionId: string, fantasyPlayerId: string, fromPosition: FantasyPosition) =>
  api.post<{ removedFrom: number }>(`/fantasy/${competitionId}/players/${fantasyPlayerId}/reset-position`, { fromPosition })

// GET /fantasy/:competitionId/players/position-problems (organisers)
export async function getPositionProblems(competitionId: string): Promise<PositionProblems> {
  const res = await api.get<{ data: PositionProblems }>(`/fantasy/${competitionId}/players/position-problems`)
  return res.data ?? { brokenSquads: 0, players: [], unexplained: 0 }
}

// PATCH /fantasy/:competitionId/season/rules (organiser): squad size, bench, club limit, budget.
// Refused once managers have complete teams.
export async function updateFantasySeasonRules(
  competitionId: string,
  changes: { squadSize?: number; benchSize?: number; maxPerClub?: number; squadBudget?: number },
): Promise<FantasySeason> {
  const res = await api.patch<{ data: FantasySeason }>(`/fantasy/${competitionId}/season/rules`, changes)
  return res.data
}

// PATCH /fantasy/:competitionId/season/scoring (organiser): change points; { reset: true } restores the standard.
export async function updateFantasyScoring(
  competitionId: string,
  changes: {
    goal?: Partial<ScoringRules['goal']>
    assist?: number
    cleanSheet?: { GK?: number; DEF?: number }
    concededPer?: number
    reset?: boolean
  },
): Promise<FantasySeason> {
  const res = await api.patch<{ data: FantasySeason }>(`/fantasy/${competitionId}/season/scoring`, changes)
  return res.data
}

// PATCH /fantasy/:competitionId/gameweeks/:gameweekId/rules (organiser): the rules for one round
export async function updateGameweekRules(
  competitionId: string,
  gameweekId: string,
  changes: Partial<GameweekRules> & { reset?: boolean },
): Promise<FantasyGameweek> {
  const res = await api.patch<{ data: FantasyGameweek }>(`/fantasy/${competitionId}/gameweeks/${gameweekId}/rules`, changes)
  return res.data
}

export interface FantasySyncStatus {
  /** Active players on the tournament's team rosters */
  rosterPlayers: number
  /** Players already in the Fantasy pool */
  inFantasy: number
  /** Registered after the last sync: on a roster but not in Fantasy yet */
  notInFantasy: number
  /** In Fantasy but waiting for a price, so hidden from fans */
  needPrice: number
}

// GET /fantasy/:competitionId/players/sync-status (organiser)
export async function getFantasySyncStatus(competitionId: string): Promise<FantasySyncStatus> {
  const res = await api.get<{ data: FantasySyncStatus }>(`/fantasy/${competitionId}/players/sync-status`)
  return res.data
}

// POST /fantasy/:competitionId/gameweeks
// Backend returns { data: FantasyGameweek[] } — one new gameweek per round
// that doesn't already have one; rounds that already have a gameweek are
// silently skipped (safe to call repeatedly as new rounds get added).
/** What deleting a gameweek would remove, and how later gameweeks would be renumbered. */
export interface GameweekDeletionPreview {
  gameweek: { id: string; number: number; name: string }
  removes: {
    matches: number
    playedMatches: number
    managersWithPoints: number
    transfers: number
    chipsGivenBack: number
    priceChanges: boolean
  }
  renumbers: { from: number; to: number; name: string; newName: string }[]
  roundMissing: boolean
  blockedReason: string | null
  confirmWord: string
}

// GET /fantasy/:competitionId/gameweeks/:gameweekId/deletion-preview (organisation admins)
export const previewGameweekDeletion = (competitionId: string, gameweekId: string) =>
  api.get<GameweekDeletionPreview>(`/fantasy/${competitionId}/gameweeks/${gameweekId}/deletion-preview`)

// DELETE /fantasy/:competitionId/gameweeks/:gameweekId?confirm=… — removes its matches, points and linked data
export const deleteGameweek = (competitionId: string, gameweekId: string, confirm: string) =>
  api.delete<{ message: string; renumbered: { from: number; to: number }[] }>(
    `/fantasy/${competitionId}/gameweeks/${gameweekId}?confirm=${encodeURIComponent(confirm)}`,
  )

export async function createGameweeks(competitionId: string): Promise<FantasyGameweek[]> {
  const res = await api.post<{ data: FantasyGameweek[] }>(`/fantasy/${competitionId}/gameweeks`)
  return res.data
}

// GET /fantasy/:competitionId/season
export async function getFantasySeason(competitionId: string): Promise<FantasySeason | null> {
  if (!/^[0-9a-fA-F]{24}$/.test(competitionId)) return null
  try {
    // The backend wraps this in { data } — without unwrapping, squadBudget was
    // always undefined and every league silently used the 100m default.
    const res = await api.get<FantasySeason | { data: FantasySeason }>(`/fantasy/${competitionId}/season`)
    return (res && 'data' in res && res.data) ? (res as any).data as FantasySeason : res as FantasySeason
  } catch (err) {
    if (err instanceof ApiError && (err.code === 'FANTASY_SEASON_NOT_FOUND' || err.status === 400)) return null
    throw err
  }
}

// GET /fantasy/:competitionId/gameweeks
export async function listGameweeks(competitionId: string): Promise<FantasyGameweek[]> {
  if (!/^[0-9a-fA-F]{24}$/.test(competitionId)) return []
  const res = await api.get<FantasyGameweek[] | { gameweeks: FantasyGameweek[] } | { data: FantasyGameweek[] }>(
    `/fantasy/${competitionId}/gameweeks`,
  )
  if (Array.isArray(res)) return res
  if ('gameweeks' in res) return asArray<FantasyGameweek>(res.gameweeks)
  if ('data' in res) return asArray<FantasyGameweek>(res.data)
  return []
}

// GET /fantasy/:competitionId/players
// POST /fantasy/:competitionId/team/me/replacement — fills a place left empty by a position change (free)
export const fillReplacement = (competitionId: string, playerInId: string, removedPlayerId?: string) =>
  api.post<{ data: { stillWaiting: number } }>(`/fantasy/${competitionId}/team/me/replacement`, { playerInId, ...(removedPlayerId ? { removedPlayerId } : {}) })

export async function listFantasyPlayers(
  competitionId: string,
  params?: { page?: number; pageSize?: number; position?: string; teamId?: string; sortBy?: 'price' | 'totalPoints'; maxPrice?: number },
): Promise<{ data: FantasyPlayer[]; total: number; page: number; pageSize: number }> {
  if (!/^[0-9a-fA-F]{24}$/.test(competitionId)) return { data: [], total: 0, page: 1, pageSize: 100 };
  
  const qs = params
    ? '?' + new URLSearchParams(
        Object.entries(params)
          .filter(([, v]) => v !== undefined && v !== null)
          .map(([k, v]) => [k, String(v)]),
      ).toString()
    : ''
  return api.get(`/fantasy/${competitionId}/players${qs}`)
}

// Pricing endpoints
export async function getTeamPricing(competitionId: string): Promise<unknown> {
  if (!/^[0-9a-fA-F]{24}$/.test(competitionId)) return { teams: [] }
  return api.get(`/fantasy/${competitionId}/pricing/teams`)
}

export async function getPlayerPricing(competitionId: string, teamId: string): Promise<unknown> {
  if (!/^[0-9a-fA-F]{24}$/.test(competitionId)) return { players: [] }
  return api.get(`/fantasy/${competitionId}/pricing/teams/${teamId}/players`)
}

export async function setPlayerPrice(
  competitionId: string,
  teamId: string,
  fantasyPlayerId: string,
  tier: 'marquee' | 'elite' | 'standard' | 'budget',
  price: number,
): Promise<unknown> {
  return api.put(`/fantasy/${competitionId}/pricing/teams/${teamId}/players/${fantasyPlayerId}`, { tier, price })
}

export async function validateTeamPricing(
  competitionId: string,
  teamId: string,
): Promise<{ valid: boolean; errors?: string[] }> {
  return api.post<{ valid: boolean; errors?: string[] }>(
    `/fantasy/${competitionId}/pricing/teams/${teamId}/validate`,
  )
}

export async function finalizeTeamPricing(
  competitionId: string,
  teamId: string,
): Promise<{ message: string }> {
  return api.post<{ message: string }>(
    `/fantasy/${competitionId}/pricing/teams/${teamId}/finalize`,
  )
}

export async function finalizeAllPricing(competitionId: string): Promise<{ message: string }> {
  return api.post<{ message: string }>(`/fantasy/${competitionId}/pricing/finalize`)
}

// POST /fantasy/:competitionId/team
export async function createFantasyTeam(
  competitionId: string,
  teamName: string,
): Promise<FantasyTeam> {
  const team = await api.post<FantasyTeam>(`/fantasy/${competitionId}/team`, { teamName })
  track('fantasy_team_created')
  return team
}

// GET /fantasy/:competitionId/team/me
export async function getMyFantasyTeam(competitionId: string): Promise<FantasyTeam | null> {
  if (!/^[0-9a-fA-F]{24}$/.test(competitionId)) return null;

  try {
    const res = await api.get<FantasyTeam | { data: FantasyTeam }>(`/fantasy/${competitionId}/team/me`)
    return (res && 'data' in res && res.data) ? (res as any).data as FantasyTeam : res as FantasyTeam
  } catch (error: any) {
    if (error.code === 'TEAM_NOT_FOUND') {
      return null
    }
    throw error
  }
}
// GET /fantasy/:competitionId/team/me/gameweek/:gameweekId
export async function getMyFantasyTeamHistory(competitionId: string, gameweekId: string): Promise<FantasyTeam | null> {
  if (!/^[0-9a-fA-F]{24}$/.test(competitionId)) return null;

  try {
    const res = await api.get<FantasyTeam | { data: FantasyTeam }>(`/fantasy/${competitionId}/team/me/gameweek/${gameweekId}`)
    return (res && 'data' in res && res.data) ? (res as any).data as FantasyTeam : res as FantasyTeam
  } catch (error: any) {
    if (error.code === 'TEAM_NOT_FOUND') {
      return null
    }
    throw error
  }
}

export interface FantasySeasonStats {
  yourSC: number
  averageSC: number
  highestSC: number
}

// GET /fantasy/:competitionId/stats
// Errors propagate (React Query then shows nothing) instead of turning into
// made-up zeros on screen
export async function getFantasyStats(competitionId: string): Promise<FantasySeasonStats> {
  const res = await api.get<FantasySeasonStats | { data: FantasySeasonStats }>(`/fantasy/${competitionId}/stats`)
  const stats = (res && 'data' in res && res.data) ? (res as any).data : res
  if (!stats) throw new Error('No fantasy stats returned')
  return stats as FantasySeasonStats
}

// PUT /fantasy/:competitionId/team/squad
export async function setSquad(
  competitionId: string,
  payload: {
    startingXI: string[]
    bench: string[]
    captainId: string
    viceCaptainId: string
  },
): Promise<FantasyTeam> {
  const team = await api.put<FantasyTeam>(`/fantasy/${competitionId}/team/squad`, payload)
  if (payload.captainId) track('captain_set')
  return team
}

// POST /fantasy/:competitionId/team/transfers
export async function makeTransfer(
  competitionId: string,
  playerInId: string,
  playerOutId: string,
): Promise<{
  message: string
  cost: number
  type: string
  // Optional — present only once the backend ships coin-priced transfers.
  coinCost?: number
  walletBalance?: number
}> {
  const res = await api.post<{
    message: string
    cost: number
    type: string
    coinCost?: number
    walletBalance?: number
  }>(`/fantasy/${competitionId}/team/transfers`, { playerInId, playerOutId })
  track('transfer_made')
  return res
}

// POST /fantasy/:competitionId/team/chips
export async function activateChip(
  competitionId: string,
  chipType: 'BENCH_BOOST' | 'WILDCARD' | 'FREE_HIT' | 'TRIPLE_CAPTAIN',
  gameweekId: string,
): Promise<{ message: string }> {
  return api.post<{ message: string }>(`/fantasy/${competitionId}/team/chips`, { chipType, gameweekId })
}

// GET /fantasy/:competitionId/leaderboard
export async function getLeaderboard(
  competitionId: string,
  page: number = 1,
): Promise<OverallLeaderboardResponse> {
  return api.get<OverallLeaderboardResponse>(`/fantasy/${competitionId}/leaderboard?page=${page}`)
}

export interface ManagerRow {
  teamId: string
  teamName: string
  rank: number
  totalPoints: number
  lastGwPoints: number
  manager: { id: string | null; name: string; avatarUrl: string | null }
  isMine: boolean
  /** Organisers only */
  isComplete?: boolean
  hidden?: boolean
}

export interface ManagersResponse {
  data: ManagerRow[]
  total: number
  page: number
  pageSize: number
  isAdmin: boolean
  /** Organisers only, first page: members who joined but have not picked a team */
  withoutTeam?: Array<{ id: string | null; name: string }>
}

// GET /fantasy/:competitionId/managers: every manager, ranked, with search and paging
export async function listManagers(competitionId: string, page = 1, q = ''): Promise<ManagersResponse> {
  const qs = new URLSearchParams({ page: String(page) })
  if (q) qs.set('q', q)
  return api.get<ManagersResponse>(`/fantasy/${competitionId}/managers?${qs.toString()}`)
}

export interface ManagerPlayer {
  id: string
  /** 2 for the captain (3 with Triple Captain), 1 otherwise: the points shown already include it */
  multiplier?: number
  name: string
  position: 'GK' | 'DEF' | 'MID' | 'FWD' | null
  jerseyNumber: number | null
  photoUrl: string | null
  club: { name: string; shortName?: string; logoUrl?: string } | null
  price: number | null
  points: number
  isCaptain: boolean
  isViceCaptain: boolean
}

export interface ManagerTeamData {
  team: { teamId: string; teamName: string; manager: { id: string | null; name: string; avatarUrl: string | null }; totalPoints: number; lastGwPoints: number; rank: number | null; isMine: boolean; isComplete: boolean }
  isAdmin: boolean
  squad: { live: boolean; gameweek: { id: string; name: string; number: number } | null; formation: string; startingXI: ManagerPlayer[]; bench: ManagerPlayer[] } | null
  /** Why there is no squad to show */
  squadHidden: string | null
  history: Array<{ gameweekId: string; name: string; number: number; status: string; points: number; grossPoints: number; transferHit: number; benchBoost: boolean }>
  gameweeks: Array<{ id: string; name: string; number: number }>
}

// GET /fantasy/:competitionId/managers/:teamId: one manager's team and history
export async function getManagerTeam(competitionId: string, teamId: string, gameweekId?: string | null): Promise<ManagerTeamData> {
  const qs = gameweekId ? `?gameweekId=${gameweekId}` : ''
  const res = await api.get<{ data: ManagerTeamData }>(`/fantasy/${competitionId}/managers/${teamId}${qs}`)
  return res.data
}

// GET /fantasy/:competitionId/leaderboard/gameweek/:gameweekId
export async function getGameweekLeaderboard(
  competitionId: string,
  gameweekId: string,
  page: number = 1,
): Promise<GameweekLeaderboardResponse> {
  return api.get<GameweekLeaderboardResponse>(
    `/fantasy/${competitionId}/leaderboard/gameweek/${gameweekId}?page=${page}`,
  )
}

export interface PlayerHistoryEntry {
  _id: string
  gameweekId: { 
    _id: string; 
    name: string; 
    gameweekNumber: number; 
    deadline: string 
  }
  totalPoints: number
  goalsScored: number
  assists: number
  yellowCards: number
  redCards: number
  ownGoals: number
  appeared: boolean
  
  goalPoints?: number
  assistPoints?: number
  yellowCardPoints?: number
  redCardPoints?: number
  ownGoalPoints?: number
  appearancePoints?: number
  cleanSheetPoints?: number
  goalsConcededPoints?: number
  penaltyMissPoints?: number
  penaltySavePoints?: number
  savePoints?: number
  bonusPoints?: number
  /** Points from match statistics (shots on target, key passes...) */
  statsPoints?: number
  /** Whether match stats gave Fantasy points in this gameweek */
  statsCounted?: boolean
  /** The player's team's matches in this gameweek, with the player's recorded stats */
  matches?: PlayerGameweekMatch[]
}

/** One recorded statistic and the Fantasy points it gave. `value` is text for passes: "18/20 (90%)". */
export interface StatRow {
  key: string
  label: string
  value: number | string
  points: number
}

export interface PlayerGameweekMatch {
  fixtureId: string
  home: { _id: string; name: string; shortName?: string | null; logoUrl?: string | null } | null
  away: { _id: string; name: string; shortName?: string | null; logoUrl?: string | null } | null
  score?: { home: number; away: number } | null
  kickoffAt?: string
  status?: string
  stats: StatRow[]
}

// GET /fantasy/:competitionId/players/:fantasyPlayerId/history
export async function getPlayerHistory(
  competitionId: string,
  fantasyPlayerId: string,
): Promise<PlayerHistoryEntry[]> {
  const result = await api.get<{ data: PlayerHistoryEntry[] }>(
    `/fantasy/${competitionId}/players/${fantasyPlayerId}/history`,
  )
  return result.data
}

export interface GameweekTopPlayer {
  fantasyPlayerId: string
  position: 'GK' | 'DEF' | 'MID' | 'FWD'
  totalPoints: number
  player: {
    _id: string
    firstName: string
    lastName: string
    displayName?: string
    picture?: string
  }
  team: {
    _id: string
    name: string
    shortName?: string
    logoUrl?: string
    jersey?: {
      primaryColor: string
      secondaryColor: string
      jerseyPattern: JerseyPattern
    }
  }
}

// GET /fantasy/:competitionId/gameweeks/:gameweekId/top-players
export async function getGameweekTopPlayers(
  competitionId: string,
  gameweekId: string,
): Promise<GameweekTopPlayer[]> {
  const result = await api.get<{ data: GameweekTopPlayer[] }>(
    `/fantasy/${competitionId}/gameweeks/${gameweekId}/top-players`,
  )
  return result.data
}

// Fantasy squad validation rules (mirrors backend)
export const SQUAD_RULES = {
  totalSize: 15,
  startingXISize: 11,
  benchSize: 4,
  positions: { GK: 2, DEF: 5, MID: 5, FWD: 3 },
  startingXI: {
    GK: { min: 1, max: 1 },
    DEF: { min: 2, max: 5 },
    MID: { min: 2, max: 5 },
    FWD: { min: 1, max: 3 },
  },
  maxPerTeam: 3,
  benchSlot4: 'GK' as const, // last bench slot must be GK
} as const

/** A player out of Fantasy, as the organiser sees them. */
export interface RemovedFantasyPlayer {
  id: string
  name: string
  team: string | null
  position: string
  /** left_squad: left their team's squad (comes back if they rejoin). organiser: taken out by the organiser. */
  reason: 'left_squad' | 'organiser' | null
  removedAt: string
  /** Managers who still have the player in their squad (they can replace them for free) */
  managersWithPlayer: number
}

// GET /fantasy/:competitionId/players/removed (organisers)
export async function listRemovedFantasyPlayers(competitionId: string): Promise<RemovedFantasyPlayer[]> {
  const res = await api.get<{ data: RemovedFantasyPlayer[] }>(`/fantasy/${competitionId}/players/removed`)
  return res.data ?? []
}

// POST /fantasy/:competitionId/players/:fantasyPlayerId/remove — take a player out of Fantasy (organisers)
export const removeFantasyPlayer = (competitionId: string, fantasyPlayerId: string) =>
  api.post<{ removed: number; managersTold: number }>(`/fantasy/${competitionId}/players/${fantasyPlayerId}/remove`)

// POST /fantasy/:competitionId/players/:fantasyPlayerId/restore — bring a removed player back (organisers)
export const restoreFantasyPlayer = (competitionId: string, fantasyPlayerId: string) =>
  api.post<{ restored: number }>(`/fantasy/${competitionId}/players/${fantasyPlayerId}/restore`)
