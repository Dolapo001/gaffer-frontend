import { describe, it, expect } from 'vitest'
import { playerBothNames, playerFullName, playerShortName, sharedNames } from '../playerName'

describe('player names', () => {
  it('uses the name the player asked to be called', () => {
    expect(playerFullName({ displayName: 'Chrissy', firstName: 'Ademofe', lastName: 'Omotolani' })).toBe('Chrissy')
    expect(playerShortName({ displayName: 'Chrissy', firstName: 'Ademofe', lastName: 'Omotolani' })).toBe('Chrissy')
  })
  it('falls back to first and last name, and last name on tiles', () => {
    expect(playerFullName({ firstName: 'Ademofe', lastName: 'Omotolani' })).toBe('Ademofe Omotolani')
    expect(playerShortName({ firstName: 'Ademofe', lastName: 'Omotolani' })).toBe('Omotolani')
  })
  it('ignores a blank chosen name', () => {
    expect(playerFullName({ displayName: '   ', firstName: 'A', lastName: 'B' })).toBe('A B')
  })
  it('never returns an empty name', () => {
    expect(playerFullName(null)).toBe('Player')
    expect(playerShortName({})).toBe('Player')
  })
  it('shows the nickname and the real name in pickers', () => {
    expect(playerBothNames({ firstName: 'Yusuf', lastName: 'Olamide', displayName: 'Musiala' })).toBe('Musiala (Yusuf Olamide)')
  })
})

describe('sharedNames', () => {
  it('marks players shown by the same nickname (the same person added twice)', () => {
    const squad = [
      { _id: 'a', firstName: 'Yusuf', lastName: 'Olamide', displayName: 'Musiala' },
      { _id: 'b', firstName: 'Yusuf', lastName: 'Opemiposi', displayName: 'musiala ' },
      { _id: 'c', firstName: 'Abdulqodri', lastName: 'Awal', displayName: 'QODRI' },
    ]
    expect(sharedNames(squad)).toEqual(new Set(['a', 'b']))
  })
  it('compares the name shown, so different nicknames with the same real name are not marked', () => {
    const squad = [
      { _id: 'a', firstName: 'Ade', lastName: 'Bello', displayName: 'Ace' },
      { _id: 'b', firstName: 'Ade', lastName: 'Bello', displayName: 'King' },
    ]
    expect(sharedNames(squad).size).toBe(0)
  })
  it('falls back to the last name when there is no nickname', () => {
    const squad = [
      { _id: 'a', firstName: 'Tunde', lastName: 'Ade' },
      { _id: 'b', firstName: 'Kola', lastName: 'Ade' },
    ]
    expect(sharedNames(squad)).toEqual(new Set(['a', 'b']))
  })
})
