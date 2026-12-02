import { describe, expect, it } from 'vitest'
import { analyzeMolecule, EXAMPLE_MOLECULES, getFormulaString } from './chemistry'

describe('chemistry utilities', () => {
  it('derives formulas from example molecules', () => {
    expect(getFormulaString(EXAMPLE_MOLECULES[0].atoms)).toBe('C6H6')
    expect(getFormulaString(EXAMPLE_MOLECULES[1].atoms)).toBe('C2H6O')
  })

  it('detects valid molecule structures', () => {
    const analysis = analyzeMolecule(EXAMPLE_MOLECULES[2].atoms, EXAMPLE_MOLECULES[2].bonds)
    expect(analysis.valid).toBe(true)
    expect(analysis.formula).toBe('C3H6O')
  })
})
