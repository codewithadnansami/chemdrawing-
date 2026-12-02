import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { analyzeMolecule, EXAMPLE_MOLECULES, type Atom, type Bond, type BondOrder, type Molecule } from './lib/chemistry'
import './App.css'

const toolButtons = ['Select', 'Move', 'Erase', 'Atom', 'Bond', 'Chain', 'Ring', 'Text', 'Charge', 'Zoom']
const toolGlyphs: Record<string, string> = {
  Select: '↖',
  Move: '✥',
  Erase: '⌫',
  Atom: 'C',
  Bond: '／',
  Chain: '⌁',
  Ring: '⬡',
  Text: 'T',
  Charge: '±',
  Zoom: '⌕',
}
const templateFilters = ['All', 'Aromatic', 'Alcohol', 'Ketone', 'Inorganic']
const atomOptions = ['C', 'H', 'N', 'O', 'S', 'P', 'F', 'Cl', 'Br', 'I'] as const
const bondOptions: Array<{ label: string; value: BondOrder }> = [
  { label: 'Single', value: 1 },
  { label: 'Double', value: 2 },
  { label: 'Triple', value: 3 },
  { label: 'Aromatic', value: 'aromatic' },
]

const cloneMolecule = (source: Molecule): Molecule => {
  const atomIdMap = new Map<string, string>()
  const atoms = source.atoms.map((atom, index) => {
    const nextId = `atom-${Date.now()}-${index}`
    atomIdMap.set(atom.id, nextId)
    return { ...atom, id: nextId }
  })

  const bonds = source.bonds.map((bond, index) => ({
    ...bond,
    id: `bond-${Date.now()}-${index}`,
    from: atomIdMap.get(bond.from) ?? bond.from,
    to: atomIdMap.get(bond.to) ?? bond.to,
  }))

  return {
    ...source,
    id: `${source.id}-${Date.now()}`,
    name: `${source.name} copy`,
    atoms,
    bonds,
  }
}

const deriveSmilesFromMolecule = (molecule: Molecule): string => {
  if (molecule.name === 'Benzene') return 'C1=CC=CC=C1'
  if (molecule.name === 'Ethanol') return 'CCO'
  if (molecule.name === 'Acetone') return 'CC(C)=O'
  if (molecule.name === 'Untitled Molecule') return 'C'
  return analysisToFallbackSmiles(molecule)
}

const analysisToFallbackSmiles = (molecule: Molecule): string => {
  const formula = analyzeMolecule(molecule.atoms, molecule.bonds).formula

  if (formula === 'C6H6') return 'C1=CC=CC=C1'
  if (formula === 'C2H6O') return 'CCO'
  if (formula === 'C3H6O') return 'CC(C)=O'
  if (formula === 'Unknown') return 'C'
  return formula
}

const createBlankMolecule = (): Molecule => ({
  id: `blank-${Date.now()}`,
  name: 'Untitled Molecule',
  atoms: [
    { id: 'atom-start-1', element: 'C', x: 210, y: 210 },
    { id: 'atom-start-2', element: 'C', x: 330, y: 210 },
  ],
  bonds: [{ id: 'bond-start-1', from: 'atom-start-1', to: 'atom-start-2', order: 1 }],
})

function App() {
  const svgRef = useRef<SVGSVGElement | null>(null)
  const [selectedTool, setSelectedTool] = useState('Bond')
  const [selectedElement, setSelectedElement] = useState<(typeof atomOptions)[number]>('C')
  const [selectedBondOrder, setSelectedBondOrder] = useState<BondOrder>(1)
  const [filter, setFilter] = useState('All')
  const [query, setQuery] = useState('')
  const [selectedMolecule, setSelectedMolecule] = useState<Molecule>(EXAMPLE_MOLECULES[0])
  const [selectedAtomId, setSelectedAtomId] = useState<string | null>(null)
  const [pendingBondAtomId, setPendingBondAtomId] = useState<string | null>(null)
  const [draggingAtomId, setDraggingAtomId] = useState<string | null>(null)
  const [activeDockTab, setActiveDockTab] = useState<'properties' | 'templates'>('properties')
  const [smilesInput, setSmilesInput] = useState('C1=CC=CC=C1')
  const [engineStatus, setEngineStatus] = useState<'ready' | 'offline' | 'error'>('offline')
  const [rdkitSummary, setRdkitSummary] = useState<{
    formula: string
    molecular_weight: number | null
    atom_count: number
    valid: boolean
    status: string
    notes: string
    smiles?: string
  } | null>(null)

  const deleteSelectedAtom = useCallback(() => {
    if (!selectedAtomId) return

    setSelectedMolecule((current) => ({
      ...current,
      atoms: current.atoms.filter((atom) => atom.id !== selectedAtomId),
      bonds: current.bonds.filter(
        (bond) => bond.from !== selectedAtomId && bond.to !== selectedAtomId,
      ),
    }))
    setSelectedAtomId(null)
    setPendingBondAtomId(null)
  }, [selectedAtomId])

  const handleExportJson = useCallback(() => {
    const blob = new Blob([JSON.stringify(selectedMolecule, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `${selectedMolecule.name.replace(/\s+/g, '-').toLowerCase() || 'molecule'}.json`
    link.click()
    URL.revokeObjectURL(url)
  }, [selectedMolecule])

  const handleNewDocument = useCallback(() => {
    const next = createBlankMolecule()
    setSelectedMolecule(next)
    setSelectedAtomId(null)
    setPendingBondAtomId(null)
    setDraggingAtomId(null)
  }, [])

  const analysis = useMemo(
    () => analyzeMolecule(selectedMolecule.atoms, selectedMolecule.bonds),
    [selectedMolecule],
  )

  const openDockTab = (tab: 'properties' | 'templates') => {
    setActiveDockTab(tab)
    window.requestAnimationFrame(() => {
      document.getElementById(tab === 'properties' ? 'properties-panel' : 'templates-panel')
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    })
  }

  const filteredTemplates = useMemo(() => {
    return EXAMPLE_MOLECULES.filter((molecule) => {
      const matchesFilter =
        filter === 'All' ||
        (filter === 'Aromatic' && molecule.name.toLowerCase().includes('benzene')) ||
        (filter === 'Alcohol' && molecule.name.toLowerCase().includes('ethanol')) ||
        (filter === 'Ketone' && molecule.name.toLowerCase().includes('acetone')) ||
        (filter === 'Inorganic' && molecule.name.toLowerCase().includes('water'))

      const matchesQuery = !query || molecule.name.toLowerCase().includes(query.toLowerCase())
      return matchesFilter && matchesQuery
    })
  }, [filter, query])

  const atomMap = useMemo(
    () => new Map(selectedMolecule.atoms.map((atom) => [atom.id, atom])),
    [selectedMolecule],
  )

  const getSvgCoordinates = (event: React.PointerEvent<SVGSVGElement> | React.PointerEvent<SVGCircleElement>) => {
    const rect = svgRef.current?.getBoundingClientRect()
    if (!rect) return { x: 0, y: 0 }

    return {
      x: ((event.clientX - rect.left) / rect.width) * 680,
      y: ((event.clientY - rect.top) / rect.height) * 420,
    }
  }

  const addAtom = (x: number, y: number) => {
    const newAtom: Atom = {
      id: `atom-${Date.now()}`,
      element: selectedElement,
      x,
      y,
    }

    setSelectedMolecule((current) => ({
      ...current,
      atoms: [...current.atoms, newAtom],
      name: current.name,
    }))
    setSelectedAtomId(newAtom.id)
  }

  const addBond = (fromId: string, toId: string) => {
    if (fromId === toId) return

    const duplicate = selectedMolecule.bonds.some(
      (bond) =>
        (bond.from === fromId && bond.to === toId) ||
        (bond.to === fromId && bond.from === toId),
    )

    if (duplicate) {
      setPendingBondAtomId(null)
      return
    }

    const newBond: Bond = {
      id: `bond-${Date.now()}`,
      from: fromId,
      to: toId,
      order: selectedBondOrder,
    }

    setSelectedMolecule((current) => ({
      ...current,
      bonds: [...current.bonds, newBond],
    }))
    setPendingBondAtomId(null)
  }

  const handleCanvasPointerDown = (event: React.PointerEvent<SVGSVGElement>) => {
    if (event.target !== event.currentTarget) return

    const point = getSvgCoordinates(event)

    if (selectedTool === 'Atom') {
      addAtom(point.x, point.y)
      return
    }

    setSelectedAtomId(null)
  }

  const handleAtomPointerDown = (event: React.PointerEvent<SVGCircleElement>, atomId: string) => {
    event.stopPropagation()
    setSelectedAtomId(atomId)

    if (selectedTool === 'Erase') {
      setSelectedMolecule((current) => ({
        ...current,
        atoms: current.atoms.filter((atom) => atom.id !== atomId),
        bonds: current.bonds.filter((bond) => bond.from !== atomId && bond.to !== atomId),
      }))
      setSelectedAtomId(null)
      setPendingBondAtomId(null)
      return
    }

    if (selectedTool === 'Atom') {
      setSelectedMolecule((current) => ({
        ...current,
        atoms: current.atoms.map((atom) =>
          atom.id === atomId ? { ...atom, element: selectedElement } : atom,
        ),
      }))
      return
    }

    if (selectedTool === 'Bond') {
      if (!pendingBondAtomId) {
        setPendingBondAtomId(atomId)
        return
      }

      if (pendingBondAtomId !== atomId) {
        addBond(pendingBondAtomId, atomId)
      }
      return
    }

    if (selectedTool === 'Move' || selectedTool === 'Select') {
      setDraggingAtomId(atomId)
    }
  }

  const handlePointerMove = (event: React.PointerEvent<SVGSVGElement>) => {
    if (!draggingAtomId) return

    const point = getSvgCoordinates(event)
    setSelectedMolecule((current) => ({
      ...current,
      atoms: current.atoms.map((atom) =>
        atom.id === draggingAtomId ? { ...atom, x: point.x, y: point.y } : atom,
      ),
    }))
  }

  const handlePointerUp = () => {
    setDraggingAtomId(null)
  }

  const handleRDKitValidation = useCallback(async () => {
    const payload = {
      smiles: smilesInput.trim() || deriveSmilesFromMolecule(selectedMolecule),
      formula: analysis.formula,
      atoms: selectedMolecule.atoms,
      bonds: selectedMolecule.bonds,
    }

    try {
      const response = await fetch('http://127.0.0.1:8000/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })

      if (!response.ok) {
        const errorBody = await response.json().catch(() => null)
        throw new Error(errorBody?.detail ?? 'RDKit validation failed.')
      }

      const data = await response.json()
      setRdkitSummary(data)
      setEngineStatus('ready')
    } catch (error) {
      setEngineStatus('error')
      setRdkitSummary({
        formula: analysis.formula,
        molecular_weight: null,
        atom_count: selectedMolecule.atoms.length,
        valid: false,
        status: 'error',
        notes: error instanceof Error ? error.message : 'The chemistry service could not be reached.',
      })
    }
  }, [analysis.formula, selectedMolecule, smilesInput])

  useEffect(() => {
    setSmilesInput(deriveSmilesFromMolecule(selectedMolecule))
  }, [selectedMolecule])

  useEffect(() => {
    const checkEngine = async () => {
      try {
        const response = await fetch('http://127.0.0.1:8000/health')
        if (!response.ok) {
          setEngineStatus('offline')
          return
        }

        const data = await response.json()
        setEngineStatus(data?.rdkit_available ? 'ready' : 'offline')
      } catch {
        setEngineStatus('offline')
      }
    }

    void checkEngine()
    const retryTimer = window.setInterval(() => {
      if (engineStatus !== 'ready') void checkEngine()
    }, 2000)

    return () => window.clearInterval(retryTimer)
  }, [engineStatus])

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target
      const isEditingText =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        (target instanceof HTMLElement && target.isContentEditable)
      if (!isEditingText && (event.key === 'Delete' || event.key === 'Backspace') && selectedAtomId) {
        deleteSelectedAtom()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [deleteSelectedAtom, selectedAtomId])

  useEffect(() => {
    return window.chemStudio?.onCommand((command) => {
      if (command === 'new') handleNewDocument()
      if (command === 'delete') deleteSelectedAtom()
      if (command === 'duplicate') setSelectedMolecule((current) => cloneMolecule(current))
      if (command === 'export') handleExportJson()
      if (command === 'validate') void handleRDKitValidation()
    })
  }, [deleteSelectedAtom, handleExportJson, handleNewDocument, handleRDKitValidation])

  return (
    <div className="studio-shell">
      <header className="topbar">
        <div className="brand-wrap">
          <div className="brand-mark">C</div>
          <div className="brand-name">ChemStudio</div>
        </div>

        <div className="document-tab">
          <span className="document-indicator" />
          <span>{selectedMolecule.name}</span>
          <span className="document-unsaved" title="Local document">●</span>
        </div>

        <div className="status-cluster">
          <span className={engineStatus === 'ready' ? 'engine-indicator online' : 'engine-indicator'}>
            <span />
            {engineStatus === 'ready' ? 'Chemistry engine' : engineStatus === 'error' ? 'Engine error' : 'Engine starting'}
          </span>
        </div>
      </header>

      <div className="toolbar-row">
        <div className="context-options">
          <span className="context-label">ATOM</span>
          <div className="element-picker compact-picker">
            {atomOptions.map((element) => (
              <button
                key={element}
                type="button"
                className={selectedElement === element ? 'chip active' : 'chip'}
                onClick={() => setSelectedElement(element)}
              >
                {element}
              </button>
            ))}
          </div>
          <span className="toolbar-divider" />
          <span className="context-label">BOND</span>
          <select
            aria-label="Bond order"
            className="bond-select"
            value={String(selectedBondOrder)}
            onChange={(event) => {
              const value = event.target.value
              const nextOrder = bondOptions.find((order) => String(order.value) === value)?.value
              if (nextOrder) setSelectedBondOrder(nextOrder)
            }}
          >
            {bondOptions.map((order) => (
              <option key={order.label} value={String(order.value)}>{order.label}</option>
            ))}
          </select>
        </div>

        <div className="workspace-actions">
          <button type="button" className="icon-action" title="New structure" onClick={handleNewDocument}>＋</button>
          <button type="button" className="icon-action" title="Duplicate structure" onClick={() => setSelectedMolecule(cloneMolecule(selectedMolecule))}>▢</button>
          <button type="button" className="icon-action" title="Delete selected atom" onClick={deleteSelectedAtom} disabled={!selectedAtomId}>⌫</button>
          <span className="toolbar-divider" />
          <button type="button" className="secondary-button" onClick={handleExportJson}>Export</button>
          <button type="button" className="primary-button" onClick={() => void handleRDKitValidation()}>Check structure</button>
        </div>
      </div>

      <main className="content-shell">
        <aside className="tool-panel">
          <div className="tool-stack" role="toolbar" aria-label="Drawing tools">
            {toolButtons.map((tool) => (
              <button
                key={tool}
                type="button"
                title={tool}
                aria-label={tool}
                aria-pressed={selectedTool === tool}
                className={tool === selectedTool ? 'tool-button active' : 'tool-button'}
                onClick={() => {
                  setSelectedTool(tool)
                  if (tool !== 'Bond') setPendingBondAtomId(null)
                }}
              >
                <span aria-hidden="true">{toolGlyphs[tool]}</span>
              </button>
            ))}
          </div>
          <span className="tool-rail-spacer" />
          <button
            type="button"
            className="tool-button rail-utility"
            title="Templates"
            aria-label="Templates"
            onClick={() => openDockTab('templates')}
          >
            ◇
          </button>
        </aside>

        <section className="canvas-panel">
          <div className="canvas-header">
            <div>
              <span className="canvas-document-name">{selectedMolecule.name}</span>
              <span className="canvas-document-meta">{analysis.formula} <span>·</span> {selectedMolecule.atoms.length} atoms</span>
            </div>
            <div className="canvas-meta">
              <span className={analysis.valid ? 'validation-dot' : 'validation-dot warning'} />
              <span>{analysis.valid ? 'No valence conflicts' : 'Check structure'}</span>
              <span className="canvas-zoom">100%</span>
            </div>
          </div>

          <div className="canvas-surface">
            <div className="artboard">
              <svg
                ref={svgRef}
                viewBox="0 0 680 420"
                role="img"
                aria-label="Molecular drawing canvas"
                onPointerDown={handleCanvasPointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerLeave={handlePointerUp}
              >
              {selectedMolecule.bonds.map((bond) => {
                const source = atomMap.get(bond.from)
                const target = atomMap.get(bond.to)
                if (!source || !target) return null

                const dx = target.x - source.x
                const dy = target.y - source.y
                const length = Math.hypot(dx, dy) || 1
                const nx = dx / length
                const ny = dy / length
                const offset = 8
                const ox = -ny * offset
                const oy = nx * offset

                if (bond.order === 2) {
                  return (
                    <g key={bond.id}>
                      <line
                        x1={source.x + ox}
                        y1={source.y + oy}
                        x2={target.x + ox}
                        y2={target.y + oy}
                        className="bond bond-primary"
                      />
                      <line
                        x1={source.x - ox}
                        y1={source.y - oy}
                        x2={target.x - ox}
                        y2={target.y - oy}
                        className="bond bond-primary"
                      />
                    </g>
                  )
                }

                if (bond.order === 3) {
                  return (
                    <g key={bond.id}>
                      <line x1={source.x} y1={source.y} x2={target.x} y2={target.y} className="bond bond-primary" />
                      <line
                        x1={source.x + ox}
                        y1={source.y + oy}
                        x2={target.x + ox}
                        y2={target.y + oy}
                        className="bond bond-primary"
                      />
                      <line
                        x1={source.x - ox}
                        y1={source.y - oy}
                        x2={target.x - ox}
                        y2={target.y - oy}
                        className="bond bond-primary"
                      />
                    </g>
                  )
                }

                if (bond.order === 'aromatic') {
                  return (
                    <line
                      key={bond.id}
                      x1={source.x}
                      y1={source.y}
                      x2={target.x}
                      y2={target.y}
                      className="bond bond-aromatic"
                    />
                  )
                }

                return (
                  <line
                    key={bond.id}
                    x1={source.x}
                    y1={source.y}
                    x2={target.x}
                    y2={target.y}
                    className={selectedAtomId === source.id || selectedAtomId === target.id ? 'bond bond-primary selected' : 'bond bond-primary'}
                  />
                )
              })}

              {selectedMolecule.atoms.map((atom) => {
                const showLabel = atom.element !== 'C'
                const isSelected = selectedAtomId === atom.id
                const isPendingBond = pendingBondAtomId === atom.id
                return (
                  <g key={atom.id} className="atom-node">
                    <circle
                      cx={atom.x}
                      cy={atom.y}
                      r={showLabel ? 17 : 10}
                      className={isSelected ? 'atom-shell atom-polar selected' : showLabel ? 'atom-shell atom-polar' : 'atom-shell atom-carbon'}
                      onPointerDown={(event) => handleAtomPointerDown(event, atom.id)}
                    />
                    {showLabel && (
                      <text x={atom.x} y={atom.y + 4} textAnchor="middle">
                        {atom.element}
                      </text>
                    )}
                    {isPendingBond && <circle cx={atom.x} cy={atom.y} r={18} className="bond-highlight" />}
                  </g>
                )
              })}
              </svg>
            </div>
          </div>

          <div className="canvas-footer">
            <span>{selectedTool} tool</span>
            <span>{selectedAtomId ? '1 atom selected' : 'No selection'}</span>
            <span>{analysis.bondCount} bonds</span>
          </div>
        </section>

        <aside className="info-panel">
          <div className="dock-tabs">
            <button type="button" className={activeDockTab === 'properties' ? 'dock-tab active' : 'dock-tab'} onClick={() => openDockTab('properties')}>Properties</button>
            <button type="button" className={activeDockTab === 'templates' ? 'dock-tab active' : 'dock-tab'} onClick={() => openDockTab('templates')}>Templates</button>
          </div>

          <div id="properties-panel" className="metric-grid">
            <div className="metric-card">
              <span>Formula</span>
              <strong>{analysis.formula}</strong>
            </div>
            <div className="metric-card">
              <span>Molecular weight</span>
              <strong>{analysis.molecularWeight.toFixed(3)} Da</strong>
            </div>
            <div className="metric-card">
              <span>Heavy atoms</span>
              <strong>{analysis.heavyAtomCount}</strong>
            </div>
            <div className="metric-card">
              <span>Bond count</span>
              <strong>{analysis.bondCount}</strong>
            </div>
          </div>

          <div className="analysis-box">
            <h4>Structure</h4>
            {analysis.valid ? (
              <p className="status-ok">No valence conflicts detected in the current structure.</p>
            ) : (
              <ul>
                {analysis.issues.map((issue) => (
                  <li key={issue}>{issue}</li>
                ))}
              </ul>
            )}
          </div>

          <div className="analysis-box rdkit-panel">
            <h4>CHEMISTRY ENGINE</h4>
            <div className="engine-state">
              <span className={engineStatus === 'ready' ? 'status-pill status-success' : 'status-pill'}>
                {engineStatus === 'ready' ? 'RDKit online' : engineStatus === 'error' ? 'Service error' : 'Service offline'}
              </span>
            </div>

            <label className="setting-label" htmlFor="smiles-input">SMILES</label>
            <textarea
              id="smiles-input"
              value={smilesInput}
              onChange={(event) => setSmilesInput(event.target.value)}
              className="smiles-input"
              rows={3}
              placeholder="C1=CC=CC=C1"
            />

            <div className="engine-actions">
              <button type="button" className="primary-button" onClick={() => void handleRDKitValidation()}>
                Validate with RDKit
              </button>
              <button type="button" className="secondary-button" onClick={() => setSmilesInput(deriveSmilesFromMolecule(selectedMolecule))}>
                Use current molecule
              </button>
            </div>

            {rdkitSummary && (
              <div className="engine-result">
                <strong>{rdkitSummary.status}</strong>
                <span>Formula: {rdkitSummary.formula}</span>
                <span>Weight: {rdkitSummary.molecular_weight ? `${rdkitSummary.molecular_weight.toFixed(3)} Da` : 'Unavailable'}</span>
                <span>Atoms: {rdkitSummary.atom_count}</span>
                <small>{rdkitSummary.notes}</small>
              </div>
            )}
          </div>

          <div id="templates-panel" className="analysis-box">
            <h4>Template library</h4>
            <div className="filter-row">
              {templateFilters.map((templateFilter) => (
                <button
                  key={templateFilter}
                  type="button"
                  className={filter === templateFilter ? 'filter-button active' : 'filter-button'}
                  onClick={() => setFilter(templateFilter)}
                >
                  {templateFilter}
                </button>
              ))}
            </div>

            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              className="search-box"
              placeholder="Search templates"
              aria-label="Search templates"
            />

            <div className="template-list">
              {filteredTemplates.map((molecule) => (
                <button
                  key={molecule.id}
                  type="button"
                  className={molecule.id === selectedMolecule.id ? 'template-item active' : 'template-item'}
                  onClick={() => setSelectedMolecule(cloneMolecule(molecule))}
                >
                  <span>{molecule.name}</span>
                  <small>{analyzeMolecule(molecule.atoms, molecule.bonds).formula}</small>
                </button>
              ))}
            </div>
          </div>

        </aside>
      </main>

      <footer className="status-bar">
        <span>Ready</span>
        <span>{selectedMolecule.name}</span>
        <span>{analysis.formula}</span>
        <span>{analysis.valid ? 'Structure OK' : 'Review structure'}</span>
      </footer>
    </div>
  )
}

export default App
