import { createSlice, nanoid, type PayloadAction, type Reducer } from '@reduxjs/toolkit'
import { MODS, type ModuleKey, type Row } from '../lib/modules'

export type CrudState = { items: Row[]; q: string; filter: string }

const makeCrud = (name: string, seed: Row[]) => createSlice({
  name,
  initialState: { items: seed, q: '', filter: 'All' } as CrudState,
  reducers: {
    add: (state, action: PayloadAction<Omit<Row, 'id'>>) => {
      state.items.unshift({ ...action.payload, id: nanoid(6) })
    },
    remove: (state, action: PayloadAction<string>) => {
      state.items = state.items.filter(item => item.id !== action.payload)
    },
    update: (state, action: PayloadAction<Row>) => {
      state.items = state.items.map(item => item.id === action.payload.id ? action.payload : item)
    },
    removeEntry: (state, action: PayloadAction<string>) => {
      state.items = state.items.filter(item => item.ref !== action.payload)
    },
    setQ: (state, action: PayloadAction<string>) => {
      state.q = action.payload
    },
    setFilter: (state, action: PayloadAction<string>) => {
      state.filter = action.payload
    },
    reset: state => {
      state.items = seed
      state.q = ''
      state.filter = 'All'
    },
  },
})

export const crud = Object.fromEntries(
  MODS.map(module => [module.key, makeCrud(module.key, module.seed)]),
) as { [Key in ModuleKey]: ReturnType<typeof makeCrud> }

export const crudReducers = Object.fromEntries(
  Object.entries(crud).map(([key, slice]) => [key, slice.reducer]),
) as { [Key in ModuleKey]: Reducer<CrudState> }

export type Organization = {
  businessName: string
  ownerName: string
  country: string
  businessType: string
}

export type UiState = {
  dark: boolean
  currency: string
  collapsed: boolean
  organization: Organization
}

const initialUiState: UiState = {
  dark: false,
  currency: 'BDT',
  collapsed: false,
  organization: {
    businessName: 'Sohel Trading Store',
    ownerName: 'Sohel',
    country: 'Bangladesh',
    businessType: 'Retail Shop',
  },
}

export const ui = createSlice({
  name: 'ui',
  initialState: initialUiState,
  reducers: {
    toggleDark: state => {
      state.dark = !state.dark
    },
    toggleSidebar: state => {
      state.collapsed = !state.collapsed
    },
    setCurrency: (state, action: PayloadAction<string>) => {
      state.currency = action.payload
    },
    setOrganization: (state, action: PayloadAction<Organization>) => {
      state.organization = action.payload
    },
    reset: () => initialUiState,
  },
})

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null

const isCrudState = (value: unknown): value is CrudState =>
  isRecord(value) &&
  Array.isArray(value.items) &&
  typeof value.q === 'string' &&
  typeof value.filter === 'string'

export const loadPersistedAppState = (): Record<string, unknown> | undefined => {
  if (typeof window === 'undefined') return undefined

  try {
    const raw = window.localStorage.getItem('finora-demo-state')
    if (!raw) return undefined

    const parsed: unknown = JSON.parse(raw)
    if (!isRecord(parsed) || !isRecord(parsed.ui) ||
      typeof parsed.ui.dark !== 'boolean' ||
      typeof parsed.ui.currency !== 'string' ||
      typeof parsed.ui.collapsed !== 'boolean' ||
      !isRecord(parsed.ui.organization) ||
      typeof parsed.ui.organization.businessName !== 'string' ||
      typeof parsed.ui.organization.ownerName !== 'string' ||
      typeof parsed.ui.organization.country !== 'string' ||
      typeof parsed.ui.organization.businessType !== 'string') {
      throw new Error('Saved Finora data has an invalid shape.')
    }

    const migratedState = { ...parsed }
    for (const module of MODS) {
      const savedModule = migratedState[module.key]
      if (savedModule === undefined) {
        migratedState[module.key] = {
          items: module.seed,
          q: '',
          filter: 'All',
        }
      } else if (!isCrudState(savedModule)) {
        throw new Error(`Saved ${module.title} data has an invalid shape.`)
      }
    }

    return migratedState
  } catch (error) {
    console.error('FINORA_LOCAL_STORAGE_LOAD_FAILED', error)
    return undefined
  }
}

export const persistAppState = (state: object) => {
  if (typeof window === 'undefined') return

  try {
    const stateValues = state as Record<string, unknown>
    const appState = Object.fromEntries([
      ['ui', stateValues.ui],
      ...MODS.map(module => [module.key, stateValues[module.key]]),
    ])
    window.localStorage.setItem('finora-demo-state', JSON.stringify(appState))
  } catch (error) {
    console.error('FINORA_LOCAL_STORAGE_SAVE_FAILED', error)
  }
}

export const formatMoney = (currency: string, amount: number) =>
  new Intl.NumberFormat('en-BD', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(amount)

export const sum = (rows: Row[], key: string) =>
  rows.reduce((total, row) => total + Number(row[key] || 0), 0)
