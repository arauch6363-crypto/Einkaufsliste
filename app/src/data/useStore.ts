import { createContext, useContext, useSyncExternalStore } from 'react'
import type { Store, Tabellen } from './store'

export const StoreContext = createContext<Store | null>(null)

export function useStore(): [Tabellen, Store] {
  const store = useContext(StoreContext)
  if (!store) throw new Error('StoreContext fehlt')
  const zustand = useSyncExternalStore(store.abonnieren, () => store.zustand)
  return [zustand, store]
}
