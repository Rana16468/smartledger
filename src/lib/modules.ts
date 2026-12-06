export type Row = { id: string; [k: string]: any }

export type Field = { 
  key: string; 
  label: string; 
  type?: 'text' | 'number' | 'date' | 'select'; 
  options?: string[]; 
  money?: boolean; 
  badge?: boolean 
}

export type ModuleKey = 
  | 'invoices' 
  | 'customers' 
  | 'purchases' 
  | 'suppliers' 
  | 'expenses' 
  | 'daily-expenses'
  | 'products' 
  | 'movements' 
  | 'accounts' 
  | 'transfers' 
  | 'personal' 
  | 'budgets' 
  | 'coa' 
  | 'journal'

export type Mod = { 
  key: ModuleKey; 
  title: string; 
  group: string; 
  blurb: string; 
  fields: Field[]; 
  seed: Row[]; 
  filter?: string 
}

// Helper Functions
const rows = (keys: string[], data: any[][]): Row[] => 
  data.map((v, i) => ({ id: String(i + 1), ...Object.fromEntries(keys.map((k, j) => [k, v[j]])) }))

const T = (key: string, label: string): Field => ({ key, label })
const N = (key: string, label: string, money = false): Field => ({ key, label, type: 'number', money })
const D = (key: string, label: string): Field => ({ key, label, type: 'date' })
const S = (key: string, label: string, options: string[]): Field => ({ key, label, type: 'select', options, badge: true })

// Constants
export const ACCOUNT_TYPES = ['Asset', 'Liability', 'Equity', 'Income', 'Expense']
export const CATEGORIES = ['Rent', 'Salaries', 'Utilities', 'Marketing', 'Software', 'Travel']
const DAILY_EXPENSE_CATEGORIES = ['Food', 'Transport', 'Utilities', 'Office supplies', 'Other']

// Main Modules Array
export const MODS: Mod[] = [
  { 
    key: 'invoices', 
    group: 'Sales', 
    title: 'Invoices',
    blurb: 'Create invoices and track what customers owe you.',
    filter: 'status',
    fields: [
      T('no', 'Invoice #'), 
      T('customer', 'Customer'), 
      D('date', 'Date'), 
      N('amount', 'Amount', true), 
      S('status', 'Status', ['Paid', 'Pending', 'Overdue'])
    ],
    seed: rows(
      ['no', 'customer', 'date', 'amount', 'status'], 
      [
        ['INV-1001', 'Acme Corp', '2025-01-05', 4200, 'Paid'], 
        ['INV-1002', 'Globex Ltd', '2025-01-12', 2850, 'Paid'], 
        ['INV-1003', 'Initech', '2025-01-19', 1900, 'Pending'], 
        ['INV-1004', 'Umbrella Co', '2025-01-23', 6400, 'Overdue'], 
        ['INV-1005', 'Stark Industries', '2025-02-02', 9800, 'Paid'], 
        ['INV-1006', 'Wayne Enterprises', '2025-02-09', 3300, 'Pending'], 
        ['INV-1007', 'Acme Corp', '2025-02-14', 2100, 'Paid'], 
        ['INV-1008', 'Hooli', '2025-02-21', 5600, 'Pending'], 
        ['INV-1009', 'Globex Ltd', '2025-03-01', 3900, 'Paid'], 
        ['INV-1010', 'Initech', '2025-03-08', 1250, 'Overdue']
      ]
    ) 
  },
  { 
    key: 'customers', 
    group: 'Sales', 
    title: 'Customers', 
    blurb: 'Your customer list and outstanding receivables.',
    fields: [
      T('name', 'Name'), 
      T('email', 'Email'), 
      T('city', 'City'), 
      N('balance', 'Receivable', true)
    ],
    seed: rows(
      ['name', 'email', 'city', 'balance'], 
      [
        ['Acme Corp', 'ap@acme.com', 'New York', 0], 
        ['Globex Ltd', 'billing@globex.com', 'London', 0], 
        ['Initech', 'pay@initech.com', 'Austin', 3150], 
        ['Umbrella Co', 'fin@umbrella.com', 'Berlin', 6400], 
        ['Wayne Enterprises', 'ar@wayne.com', 'Gotham', 3300], 
        ['Hooli', 'ap@hooli.com', 'Palo Alto', 5600]
      ]
    ) 
  },
  { 
    key: 'purchases', 
    group: 'Purchases', 
    title: 'Purchases', 
    blurb: 'Record purchases and track payables.', 
    filter: 'status',
    fields: [
      T('ref', 'Reference'), 
      T('supplier', 'Supplier'), 
      D('date', 'Date'), 
      N('amount', 'Amount', true), 
      S('status', 'Status', ['Paid', 'Unpaid'])
    ],
    seed: rows(
      ['ref', 'supplier', 'date', 'amount', 'status'], 
      [
        ['PO-201', 'Northwind Traders', '2025-01-04', 3100, 'Paid'], 
        ['PO-202', 'Contoso Supply', '2025-01-18', 1450, 'Paid'], 
        ['PO-203', 'Fabrikam Ltd', '2025-02-03', 2700, 'Unpaid'], 
        ['PO-204', 'Northwind Traders', '2025-02-17', 1980, 'Unpaid'], 
        ['PO-205', 'Contoso Supply', '2025-03-02', 2250, 'Paid']
      ]
    ) 
  },
  { 
    key: 'suppliers', 
    group: 'Purchases', 
    title: 'Suppliers', 
    blurb: 'Manage suppliers and amounts you owe.',
    fields: [
      T('name', 'Name'), 
      T('email', 'Email'), 
      T('city', 'City'), 
      N('balance', 'Payable', true)
    ],
    seed: rows(
      ['name', 'email', 'city', 'balance'], 
      [
        ['Northwind Traders', 'sales@northwind.com', 'Seattle', 1980], 
        ['Contoso Supply', 'orders@contoso.com', 'Chicago', 0], 
        ['Fabrikam Ltd', 'hello@fabrikam.com', 'Toronto', 2700]
      ]
    ) 
  },
  { 
    key: 'expenses', 
    group: 'Expenses', 
    title: 'Expenses', 
    blurb: 'Track and categorize business spending.', 
    filter: 'category',
    fields: [
      T('description', 'Description'), 
      S('category', 'Category', CATEGORIES),
      D('date', 'Date'), 
      N('amount', 'Amount', true)
    ],
    seed: rows(
      ['description', 'category', 'date', 'amount'], 
      [
        ['Office rent', 'Rent', '2025-01-01', 2000], 
        ['Team salaries', 'Salaries', '2025-01-28', 7500], 
        ['Electricity', 'Utilities', '2025-02-05', 320], 
        ['Google Ads', 'Marketing', '2025-02-10', 900], 
        ['Accounting software', 'Software', '2025-02-12', 150], 
        ['Client trip', 'Travel', '2025-03-03', 640], 
        ['Office rent', 'Rent', '2025-03-01', 2000]
      ]
    ) 
  },
  {
    key: 'daily-expenses',
    group: 'Expenses',
    title: 'Daily Expenses',
    blurb: 'Record and review everyday operating costs.',
    filter: 'category',
    fields: [
      D('date', 'Date'),
      T('description', 'Description'),
      S('category', 'Category', DAILY_EXPENSE_CATEGORIES),
      N('amount', 'Amount', true),
    ],
    seed: rows(
      ['date', 'description', 'category', 'amount'],
      [
        ['2025-03-10', 'Morning tea and snacks', 'Food', 450],
        ['2025-03-10', 'Local delivery fare', 'Travel', 300],
        ['2025-03-11', 'Cleaning supplies', 'Utilities', 680],
        ['2025-03-11', 'Office drinking water', 'Utilities', 250],
        ['2025-03-12', 'Staff lunch', 'Food', 1200],
      ]
    ),
  },
  
 
]

export const GROUPS = Array.from(new Set(MODS.map(m => m.group)))