import { describe, expect, it } from 'vitest'
import { playerBothNames, sharedNames } from '../playerName'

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

  it('both names stay visible in the picker label', () => {
    expect(playerBothNames({ firstName: 'Yusuf', lastName: 'Olamide', displayName: 'Musiala' })).toBe('Musiala (Yusuf Olamide)')
  })
})
