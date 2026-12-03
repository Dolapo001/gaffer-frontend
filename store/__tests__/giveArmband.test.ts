import { describe, it, expect } from 'vitest'
import { giveArmband } from '../fantasyStore'

const team = () => [
  { id: 'gk', isCaptain: false, isViceCaptain: false },
  { id: 'a', isCaptain: true, isViceCaptain: false },
  { id: 'b', isCaptain: false, isViceCaptain: true },
  { id: 'c', isCaptain: false, isViceCaptain: false },
] as never[]

describe('giveArmband', () => {
  it('a new captain keeps the vice-captain the manager chose (not the goalkeeper)', () => {
    const r = giveArmband(team(), 'c', 'captain')
    expect(r).toMatchObject({ captainId: 'c', viceCaptainId: 'b' })
  })
  it('making the vice the captain swaps the two', () => {
    expect(giveArmband(team(), 'b', 'captain')).toMatchObject({ captainId: 'b', viceCaptainId: 'a' })
  })
  it('a new vice-captain keeps the captain', () => {
    expect(giveArmband(team(), 'c', 'vice')).toMatchObject({ captainId: 'a', viceCaptainId: 'c' })
  })
  it('making the captain the vice swaps the two', () => {
    expect(giveArmband(team(), 'a', 'vice')).toMatchObject({ captainId: 'b', viceCaptainId: 'a' })
  })
  it('moves the armbands on the players to match what is saved', () => {
    const r = giveArmband(team(), 'c', 'vice').players as any[]
    expect(r.filter((p) => p.isCaptain).map((p) => p.id)).toEqual(['a'])
    expect(r.filter((p) => p.isViceCaptain).map((p) => p.id)).toEqual(['c'])
  })
})
