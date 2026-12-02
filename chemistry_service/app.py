from collections import Counter
from typing import Any, Optional

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

try:
    from rdkit import Chem
    from rdkit.Chem import Descriptors
    from rdkit.Chem import rdMolDescriptors

    RDKIT_AVAILABLE = True
except ImportError:  # pragma: no cover - optional dependency for local environments
    Chem = None
    Descriptors = None
    rdMolDescriptors = None
    RDKIT_AVAILABLE = False

app = FastAPI(title='ChemStudio Chemistry Service', version='0.1.0')
app.add_middleware(
    CORSMiddleware,
    allow_origins=['http://localhost:5173', 'http://127.0.0.1:5173', 'null'],
    allow_credentials=False,
    allow_methods=['*'],
    allow_headers=['*'],
)


class MoleculeRequest(BaseModel):
    formula: Optional[str] = None
    smi: Optional[str] = None
    smiles: Optional[str] = None
    atoms: Optional[list[dict[str, Any]]] = None
    bonds: Optional[list[dict[str, Any]]] = None


def _parse_formula_from_atoms(atoms: list[dict[str, Any]]) -> str:
    counts: Counter[str] = Counter()
    for atom in atoms:
        element = atom.get('element')
        if element:
            counts[str(element)] += 1

    if not counts:
        return 'Unknown'

    ordered = sorted(counts.items(), key=lambda item: ['C', 'H', 'N', 'O', 'S', 'P', 'F', 'Cl', 'Br', 'I'].index(item[0]) if item[0] in ['C', 'H', 'N', 'O', 'S', 'P', 'F', 'Cl', 'Br', 'I'] else 999)
    return ''.join(f'{element}{count if count > 1 else ""}' for element, count in ordered)


@app.get('/health')
def health() -> dict[str, Any]:
    return {
        'status': 'ok',
        'service': 'chemistry',
        'engine': 'rdkit' if RDKIT_AVAILABLE else 'local',
        'rdkit_available': RDKIT_AVAILABLE,
    }


@app.post('/analyze')
def analyze(payload: MoleculeRequest) -> dict[str, Any]:
    atoms = payload.atoms or []
    heavy_atoms = sum(1 for atom in atoms if atom.get('element') != 'H')
    formula = payload.formula or _parse_formula_from_atoms(atoms) or 'C0H0'
    smiles = payload.smiles or payload.smi

    if smiles:
        if not RDKIT_AVAILABLE:
            raise HTTPException(status_code=503, detail='RDKit is not available in this environment.')

        mol = Chem.MolFromSmiles(smiles)
        if mol is None:
            raise HTTPException(status_code=400, detail='Invalid SMILES string supplied for RDKit validation.')

        formula = rdMolDescriptors.CalcMolFormula(mol)
        return {
            'formula': formula,
            'molecular_weight': float(Descriptors.MolWt(mol)),
            'heavy_atom_count': mol.GetNumHeavyAtoms(),
            'atom_count': mol.GetNumAtoms(),
            'valid': True,
            'status': 'validated',
            'notes': 'RDKit validation succeeded on the supplied structure.',
            'smiles': Chem.MolToSmiles(mol),
        }

    return {
        'formula': formula,
        'molecular_weight': sum((atom.get('atomicWeight') or 0) for atom in atoms),
        'heavy_atom_count': heavy_atoms,
        'atom_count': len(atoms),
        'status': 'ready',
        'valid': True,
        'notes': 'Local chemistry validation is available for supported structures.',
    }
