export type ElementSymbol =
  | 'H'
  | 'C'
  | 'N'
  | 'O'
  | 'F'
  | 'P'
  | 'S'
  | 'Cl'
  | 'Br'
  | 'I'
  | 'Na'
  | 'K'
  | 'Mg'
  | 'Ca'
  | 'Fe'
  | 'Cu'
  | 'Zn'
  | 'Si'
  | 'B'
  | 'Se'
  | 'As'
  | 'Li'
  | 'He'
  | 'Ne'
  | 'Ar'
  | 'Kr'
  | 'Xe'
  | 'Rn'
  | 'Ti'
  | 'Mn'
  | 'Co'
  | 'Ni'
  | 'Ag'
  | 'Au'
  | 'Pb'

export type Atom = {
  id: string
  element: ElementSymbol
  x: number
  y: number
  charge?: number
  hydrogens?: number
}

export type BondOrder = 1 | 2 | 3 | 'aromatic'

export type Bond = {
  id: string
  from: string
  to: string
  order: BondOrder
}

export type Molecule = {
  id: string
  name: string
  atoms: Atom[]
  bonds: Bond[]
}

export const ELEMENT_TABLE: Record<ElementSymbol, { atomicWeight: number; maxValence: number }> = {
  H: { atomicWeight: 1.008, maxValence: 1 },
  C: { atomicWeight: 12.011, maxValence: 4 },
  N: { atomicWeight: 14.007, maxValence: 3 },
  O: { atomicWeight: 15.999, maxValence: 2 },
  F: { atomicWeight: 18.998, maxValence: 1 },
  P: { atomicWeight: 30.974, maxValence: 5 },
  S: { atomicWeight: 32.065, maxValence: 6 },
  Cl: { atomicWeight: 35.45, maxValence: 1 },
  Br: { atomicWeight: 79.904, maxValence: 1 },
  I: { atomicWeight: 126.904, maxValence: 1 },
  Na: { atomicWeight: 22.99, maxValence: 1 },
  K: { atomicWeight: 39.098, maxValence: 1 },
  Mg: { atomicWeight: 24.305, maxValence: 2 },
  Ca: { atomicWeight: 40.078, maxValence: 2 },
  Fe: { atomicWeight: 55.845, maxValence: 3 },
  Cu: { atomicWeight: 63.546, maxValence: 2 },
  Zn: { atomicWeight: 65.38, maxValence: 2 },
  Si: { atomicWeight: 28.085, maxValence: 4 },
  B: { atomicWeight: 10.81, maxValence: 3 },
  Se: { atomicWeight: 78.971, maxValence: 2 },
  As: { atomicWeight: 74.922, maxValence: 3 },
  Li: { atomicWeight: 6.94, maxValence: 1 },
  He: { atomicWeight: 4.0026, maxValence: 0 },
  Ne: { atomicWeight: 20.18, maxValence: 0 },
  Ar: { atomicWeight: 39.948, maxValence: 0 },
  Kr: { atomicWeight: 83.798, maxValence: 0 },
  Xe: { atomicWeight: 131.293, maxValence: 0 },
  Rn: { atomicWeight: 222.0, maxValence: 0 },
  Ti: { atomicWeight: 47.867, maxValence: 4 },
  Mn: { atomicWeight: 54.938, maxValence: 7 },
  Co: { atomicWeight: 58.933, maxValence: 3 },
  Ni: { atomicWeight: 58.693, maxValence: 2 },
  Ag: { atomicWeight: 107.868, maxValence: 1 },
  Au: { atomicWeight: 196.966, maxValence: 3 },
  Pb: { atomicWeight: 207.2, maxValence: 4 },
}

export function deriveFormula(atoms: Atom[]): Record<string, number> {
  const counts: Record<string, number> = {}

  atoms.forEach((atom) => {
    counts[atom.element] = (counts[atom.element] ?? 0) + 1
  })

  return counts
}

export function getFormulaString(atoms: Atom[]): string {
  const counts = deriveFormula(atoms)
  const sorted = Object.entries(counts).sort(([left], [right]) => {
    const order = ['C', 'H', 'N', 'O', 'S', 'P', 'F', 'Cl', 'Br', 'I']
    const leftIndex = order.indexOf(left as (typeof order)[number])
    const rightIndex = order.indexOf(right as (typeof order)[number])
    if (leftIndex === -1 && rightIndex === -1) return left.localeCompare(right)
    if (leftIndex === -1) return 1
    if (rightIndex === -1) return -1
    return leftIndex - rightIndex
  })

  if (!sorted.length) return 'Unknown'

  return sorted.map(([element, count]) => `${element}${count > 1 ? count : ''}`).join('')
}

export function calculateMolecularWeight(atoms: Atom[]): number {
  return atoms.reduce((sum, atom) => sum + (ELEMENT_TABLE[atom.element]?.atomicWeight ?? 0), 0)
}

export function analyzeMolecule(atoms: Atom[], bonds: Bond[]) {
  const formula = getFormulaString(atoms)
  const molecularWeight = calculateMolecularWeight(atoms)
  const heavyAtomCount = atoms.filter((atom) => atom.element !== 'H').length
  const bondCount = bonds.length
  const atomCount = atoms.length
  const issues: string[] = []

  const degreeMap = new Map<string, number>()

  atoms.forEach((atom) => degreeMap.set(atom.id, 0))
  bonds.forEach((bond) => {
    const orderValue = bond.order === 'aromatic' ? 1.5 : Number(bond.order)
    degreeMap.set(bond.from, (degreeMap.get(bond.from) ?? 0) + orderValue)
    degreeMap.set(bond.to, (degreeMap.get(bond.to) ?? 0) + orderValue)
  })

  atoms.forEach((atom) => {
    const valence = degreeMap.get(atom.id) ?? 0
    const maxValence = ELEMENT_TABLE[atom.element]?.maxValence ?? 0
    if (maxValence > 0 && valence > maxValence + Number(atom.charge ?? 0)) {
      issues.push(`${atom.element} atom ${atom.id} exceeds a reasonable valence.`)
    }
  })

  return {
    formula,
    molecularWeight,
    heavyAtomCount,
    bondCount,
    atomCount,
    valid: issues.length === 0,
    issues,
  }
}

export const EXAMPLE_MOLECULES: Molecule[] = [
  {
    id: 'benzene',
    name: 'Benzene',
    atoms: [
      { id: 'a1', element: 'C', x: 104, y: 120 },
      { id: 'a2', element: 'C', x: 156, y: 72 },
      { id: 'a3', element: 'C', x: 220, y: 104 },
      { id: 'a4', element: 'C', x: 220, y: 178 },
      { id: 'a5', element: 'C', x: 156, y: 212 },
      { id: 'a6', element: 'C', x: 104, y: 178 },
      { id: 'a7', element: 'H', x: 72, y: 104 },
      { id: 'a8', element: 'H', x: 156, y: 44 },
      { id: 'a9', element: 'H', x: 252, y: 80 },
      { id: 'a10', element: 'H', x: 252, y: 204 },
      { id: 'a11', element: 'H', x: 156, y: 244 },
      { id: 'a12', element: 'H', x: 72, y: 200 },
    ],
    bonds: [
      { id: 'b1', from: 'a1', to: 'a2', order: 'aromatic' },
      { id: 'b2', from: 'a2', to: 'a3', order: 'aromatic' },
      { id: 'b3', from: 'a3', to: 'a4', order: 'aromatic' },
      { id: 'b4', from: 'a4', to: 'a5', order: 'aromatic' },
      { id: 'b5', from: 'a5', to: 'a6', order: 'aromatic' },
      { id: 'b6', from: 'a6', to: 'a1', order: 'aromatic' },
      { id: 'b7', from: 'a1', to: 'a7', order: 1 },
      { id: 'b8', from: 'a2', to: 'a8', order: 1 },
      { id: 'b9', from: 'a3', to: 'a9', order: 1 },
      { id: 'b10', from: 'a4', to: 'a10', order: 1 },
      { id: 'b11', from: 'a5', to: 'a11', order: 1 },
      { id: 'b12', from: 'a6', to: 'a12', order: 1 },
    ],
  },
  {
    id: 'ethanol',
    name: 'Ethanol',
    atoms: [
      { id: 'e1', element: 'C', x: 150, y: 120 },
      { id: 'e2', element: 'C', x: 210, y: 160 },
      { id: 'e3', element: 'O', x: 270, y: 120 },
      { id: 'e4', element: 'H', x: 110, y: 88 },
      { id: 'e5', element: 'H', x: 122, y: 175 },
      { id: 'e6', element: 'H', x: 180, y: 210 },
      { id: 'e7', element: 'H', x: 245, y: 210 },
      { id: 'e8', element: 'H', x: 270, y: 82 },
      { id: 'e9', element: 'H', x: 310, y: 120 },
    ],
    bonds: [
      { id: 'eb1', from: 'e1', to: 'e2', order: 1 },
      { id: 'eb2', from: 'e2', to: 'e3', order: 1 },
      { id: 'eb3', from: 'e1', to: 'e4', order: 1 },
      { id: 'eb4', from: 'e1', to: 'e5', order: 1 },
      { id: 'eb5', from: 'e2', to: 'e6', order: 1 },
      { id: 'eb6', from: 'e2', to: 'e7', order: 1 },
      { id: 'eb7', from: 'e3', to: 'e8', order: 1 },
      { id: 'eb8', from: 'e3', to: 'e9', order: 1 },
    ],
  },
  {
    id: 'acetone',
    name: 'Acetone',
    atoms: [
      { id: 'a1', element: 'C', x: 160, y: 150 },
      { id: 'a2', element: 'C', x: 220, y: 110 },
      { id: 'a3', element: 'C', x: 220, y: 190 },
      { id: 'a4', element: 'O', x: 120, y: 110 },
      { id: 'a5', element: 'H', x: 260, y: 70 },
      { id: 'a6', element: 'H', x: 260, y: 120 },
      { id: 'a7', element: 'H', x: 260, y: 150 },
      { id: 'a8', element: 'H', x: 260, y: 180 },
      { id: 'a9', element: 'H', x: 260, y: 210 },
      { id: 'a10', element: 'H', x: 260, y: 250 },
    ],
    bonds: [
      { id: 'ab1', from: 'a1', to: 'a2', order: 1 },
      { id: 'ab2', from: 'a1', to: 'a3', order: 1 },
      { id: 'ab3', from: 'a1', to: 'a4', order: 2 },
      { id: 'ab4', from: 'a2', to: 'a5', order: 1 },
      { id: 'ab5', from: 'a2', to: 'a6', order: 1 },
      { id: 'ab6', from: 'a2', to: 'a7', order: 1 },
      { id: 'ab7', from: 'a3', to: 'a8', order: 1 },
      { id: 'ab8', from: 'a3', to: 'a9', order: 1 },
      { id: 'ab9', from: 'a3', to: 'a10', order: 1 },
    ],
  },
]
