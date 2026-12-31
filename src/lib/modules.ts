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
const sampleDate = (daysAgo: number) => {
  const date = new Date()
  date.setDate(date.getDate() - daysAgo)
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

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
        ['INV-1001', 'Meghna Food Corner', sampleDate(2), 28500, 'Paid'],
        ['INV-1002', 'Ruposhi Stationery', sampleDate(5), 16800, 'Paid'],
        ['INV-1003', 'Dhaka Office Supplies', sampleDate(9), 9600, 'Pending'],
        ['INV-1004', 'Padma Cafe', sampleDate(14), 4200, 'Overdue'],
        ['INV-1005', 'Shapla Fashion House', sampleDate(19), 12500, 'Paid'],
        ['INV-1006', 'Green Road Pharmacy', sampleDate(23), 7350, 'Pending'],
        ['INV-1007', 'Meghna Food Corner', sampleDate(27), 21000, 'Paid'],
        ['INV-1008', 'Dhaka Office Supplies', sampleDate(34), 5600, 'Pending'],
        ['INV-1009', 'Ruposhi Stationery', sampleDate(42), 39000, 'Paid'],
        ['INV-1010', 'Padma Cafe', sampleDate(49), 1250, 'Overdue']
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
        ['Meghna Food Corner', 'accounts@meghna.example', 'Dhaka', 0],
        ['Ruposhi Stationery', 'accounts@ruposhi.example', 'Chattogram', 0],
        ['Dhaka Office Supplies', 'accounts@dhakaoffice.example', 'Dhaka', 15200],
        ['Padma Cafe', 'accounts@padmacafe.example', 'Rajshahi', 5450],
        ['Shapla Fashion House', 'accounts@shapla.example', 'Khulna', 0],
        ['Green Road Pharmacy', 'accounts@greenroad.example', 'Dhaka', 7350]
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
        ['PO-201', 'Bengal Wholesale Market', sampleDate(3), 55000, 'Paid'],
        ['PO-202', 'Padma Packaging', sampleDate(11), 25000, 'Paid'],
        ['PO-203', 'Bengal Wholesale Market', sampleDate(18), 18750, 'Unpaid'],
        ['PO-204', 'Padma Packaging', sampleDate(26), 12300, 'Unpaid'],
        ['PO-205', 'Bengal Wholesale Market', sampleDate(35), 16400, 'Paid']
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
        ['Bengal Wholesale Market', 'sales@bengalwholesale.example', 'Dhaka', 18750],
        ['Padma Packaging', 'orders@padmapackaging.example', 'Narayanganj', 12300],
        ['Chattogram Dry Goods', 'hello@ctgdrygoods.example', 'Chattogram', 0]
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
        ['Shop rent', 'Rent', sampleDate(30), 28000],
        ['Staff wages', 'Salaries', sampleDate(28), 45000],
        ['Electricity bill', 'Utilities', sampleDate(21), 6200],
        ['Local promotion', 'Marketing', sampleDate(16), 8500],
        ['Accounting subscription', 'Software', sampleDate(12), 1800],
        ['Supplier delivery', 'Travel', sampleDate(7), 2400],
        ['Shop rent', 'Rent', sampleDate(1), 28000]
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
        [sampleDate(4), 'Tea and snacks for staff', 'Food', 650],
        [sampleDate(3), 'Local delivery fare', 'Transport', 420],
        [sampleDate(2), 'Shop cleaning supplies', 'Office supplies', 950],
        [sampleDate(1), 'Drinking water jar', 'Other', 180],
        [sampleDate(0), 'Staff lunch', 'Food', 1200],
      ]
    ),
  },
  
 
]

export const GROUPS = Array.from(new Set(MODS.map(m => m.group)))