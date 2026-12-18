import { useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { Store } from './data/store'
import { SupabaseBackend, supabase } from './data/supabase'
import { StoreContext, useStore } from './data/useStore'
import { Einkauf } from './ui/Einkauf'
import { Einstellungen } from './ui/Einstellungen'
import { Gerichte } from './ui/Gerichte'

type Reiter = 'einkauf' | 'gerichte' | 'einstellungen'

export default function App() {
  const [session, setSession] = useState<Session | null | undefined>(supabase ? undefined : null)
  const [store, setStore] = useState<Store | null>(null)

  useEffect(() => {
    if (!supabase) return
    void supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (supabase && !session) return
    const s = supabase
      ? new Store(new SupabaseBackend(supabase), `organizer:${session!.user.id}`)
      : new Store(null, 'organizer:demo')
    void s.start()
    setStore(s)
    return () => s.stop()
  }, [session])

  if (supabase && session === undefined) return null
  if (supabase && !session) return <Anmelden />
  if (!store) return null
  return (
    <StoreContext.Provider value={store}>
      <Rahmen />
    </StoreContext.Provider>
  )
}

function Anmelden() {
  return (
    <div className="anmelden">
      <h1>Einkauf & Gerichte</h1>
      <button
        className="haupt"
        onClick={() => void supabase!.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin } })}
      >
        Mit Google anmelden
      </button>
    </div>
  )
}

function Rahmen() {
  const [reiter, setReiter] = useState<Reiter>('einkauf')
  const [, store] = useStore()
  return (
    <div className="app">
      {!supabase && <div className="demo">Demo-Modus: nur auf diesem Gerät gespeichert</div>}
      {supabase && store.status === 'offline' && <div className="demo">Offline: Änderungen werden später übertragen</div>}
      <main>
        {reiter === 'einkauf' && <Einkauf />}
        {reiter === 'gerichte' && <Gerichte />}
        {reiter === 'einstellungen' && <Einstellungen />}
      </main>
      <nav className="reiter">
        <button className={reiter === 'einkauf' ? 'aktiv' : ''} onClick={() => setReiter('einkauf')}>🛒<span>Einkauf</span></button>
        <button className={reiter === 'gerichte' ? 'aktiv' : ''} onClick={() => setReiter('gerichte')}>🍽<span>Gerichte</span></button>
        <button className={reiter === 'einstellungen' ? 'aktiv' : ''} onClick={() => setReiter('einstellungen')}>⚙️<span>Mehr</span></button>
      </nav>
    </div>
  )
}
