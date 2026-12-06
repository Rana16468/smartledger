export const safeDivide = (numerator: number, denominator: number) =>
  denominator === 0 ? null : numerator / denominator

export const financialRatios = (values: {
  currentAssets: number
  currentLiabilities: number
  inventory: number
  cash: number
  grossProfit: number
  revenue: number
  netIncome: number
  assets: number
  equity: number
  cogs: number
  averageInventory: number
  receivables: number
  liabilities: number
  interest: number
}) => [
  { name: 'Current ratio', formula: 'Current assets / Current liabilities', value: safeDivide(values.currentAssets, values.currentLiabilities), suffix: 'x', description: 'Ability to cover short-term obligations.' },
  { name: 'Quick ratio', formula: '(Current assets − Inventory) / Current liabilities', value: safeDivide(values.currentAssets - values.inventory, values.currentLiabilities), suffix: 'x', description: 'Short-term coverage without relying on inventory.' },
  { name: 'Cash ratio', formula: 'Cash and equivalents / Current liabilities', value: safeDivide(values.cash, values.currentLiabilities), suffix: 'x', description: 'Immediate liquidity available to pay obligations.' },
  { name: 'Gross profit margin', formula: 'Gross profit / Revenue × 100', value: safeDivide(values.grossProfit, values.revenue) === null ? null : safeDivide(values.grossProfit, values.revenue)! * 100, suffix: '%', description: 'Revenue remaining after direct costs.' },
  { name: 'Net profit margin', formula: 'Net income / Revenue × 100', value: safeDivide(values.netIncome, values.revenue) === null ? null : safeDivide(values.netIncome, values.revenue)! * 100, suffix: '%', description: 'Share of revenue retained as profit.' },
  { name: 'Return on assets', formula: 'Net income / Total assets × 100', value: safeDivide(values.netIncome, values.assets) === null ? null : safeDivide(values.netIncome, values.assets)! * 100, suffix: '%', description: 'How effectively assets generate profit.' },
  { name: 'Return on equity', formula: 'Net income / Equity × 100', value: safeDivide(values.netIncome, values.equity) === null ? null : safeDivide(values.netIncome, values.equity)! * 100, suffix: '%', description: 'Profit generated for the owners’ investment.' },
  { name: 'Inventory turnover', formula: 'Cost of goods sold / Average inventory', value: safeDivide(values.cogs, values.averageInventory), suffix: 'x', description: 'How often inventory is sold and replenished.' },
  { name: 'Receivables turnover', formula: 'Revenue / Accounts receivable', value: safeDivide(values.revenue, values.receivables), suffix: 'x', description: 'Efficiency of collecting customer balances.' },
  { name: 'Debt ratio', formula: 'Total liabilities / Total assets', value: safeDivide(values.liabilities, values.assets), suffix: 'x', description: 'Share of assets financed by liabilities.' },
  { name: 'Debt-to-equity', formula: 'Total liabilities / Total equity', value: safeDivide(values.liabilities, values.equity), suffix: 'x', description: 'Relative reliance on creditors versus owners.' },
  { name: 'Interest coverage', formula: 'Operating income / Interest expense', value: safeDivide(values.netIncome, values.interest), suffix: 'x', description: 'Capacity to cover interest from earnings.' },
]

export const breakEven = (fixed: number, price: number, variable: number, quantity: number) => {
  const contribution = price - variable
  const margin = safeDivide(contribution, price)
  return {
    contribution,
    margin,
    units: contribution <= 0 ? null : Math.ceil(fixed / contribution),
    revenue: margin === null || margin <= 0 ? null : fixed / margin,
    expectedProfit: (contribution * quantity) - fixed,
  }
}

export const netPresentValue = (initial: number, flows: number[], annualRate: number) =>
  flows.reduce((total, flow, index) => total + flow / (1 + annualRate) ** (index + 1), -initial)

export const internalRateOfReturn = (initial: number, flows: number[]) => {
  let low = -0.9999
  let high = 10
  const valueAt = (rate: number) => netPresentValue(initial, flows, rate)
  if (valueAt(low) * valueAt(high) > 0) return null
  for (let i = 0; i < 100; i += 1) {
    const mid = (low + high) / 2
    if (valueAt(mid) > 0) low = mid
    else high = mid
  }
  return (low + high) / 2
}
