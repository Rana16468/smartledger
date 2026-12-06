import { store } from '../redux/store'
import { crud, ui, formatMoney, sum } from '../redux/appState'

import { useAppSelector } from '../redux/hooks'

export { crud, ui, sum }
export { useAppDispatch, useAppSelector } from '../redux/hooks'
export { store }

export const useMoney = () => {
  const currency = useAppSelector(state => state.ui.currency)
  return (amount: number) => formatMoney(currency, amount)
}

export const resetDemoData = () => {
  store.dispatch(ui.actions.reset())
  Object.values(crud).forEach(slice => store.dispatch(slice.actions.reset()))
}
