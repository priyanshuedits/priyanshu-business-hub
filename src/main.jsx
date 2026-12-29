import React, { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { createClient } from '@supabase/supabase-js'
import './style.css'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_ANON_KEY
const db = url && key ? createClient(url, key) : null
const blank = { name: '', phone: '', notes: '' }

function Login() {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function submit(e) {
    e.preventDefault(); setBusy(true); setError('')
    const f = new FormData(e.target)
    const { error } = await db.auth.signInWithPassword({ email: f.get('email'), password: f.get('password') })
    if (error) setError('Login nahi hua: ' + error.message)
    setBusy(false)
  }
  return <form className="page" onSubmit={submit}>
    <h1>Business Hub</h1>
    <label>Email<input name="email" type="email" required /></label>
    <label>Password<input name="password" type="password" required /></label>
    {error && <p role="alert">{error}</p>}
    <button className="primary" disabled={busy}>Login karein</button>
  </form>
}

function App() {
  const [session, setSession] = useState(null)
  const [tab, setTab] = useState('Dashboard')
  const [clients, setClients] = useState([])
  const [query, setQuery] = useState('')
  const [form, setForm] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    db.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = db.auth.onAuthStateChange((_, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])

  async function load() {
    const { data, error } = await db.from('clients').select('*').order('created_at', { ascending: false })
    if (error) setError('Clients load nahi hue: ' + error.message)
    else { setClients(data); setError('') }
  }
  useEffect(() => { if (session) load(); else { setClients([]); setForm(null) } }, [session?.user.id])

  async function save(e) {
    e.preventDefault(); setBusy(true)
    const row = { name: form.name.trim(), phone: form.phone, notes: form.notes }
    const { error } = form.id
      ? await db.from('clients').update(row).eq('id', form.id)
      : await db.from('clients').insert(row)
    setBusy(false)
    if (error) return setError('Save nahi hua: ' + error.message)
    setForm(null); load()
  }

  if (!session) return <Login />
  const shown = clients.filter(c => `${c.name} ${c.phone || ''}`.toLowerCase().includes(query.toLowerCase()))
  const field = k => ({ value: form[k] || '', onChange: e => setForm({ ...form, [k]: e.target.value }) })

  return <>
    <main className="page">
      <h1>{tab}</h1>
      {error && <p role="alert">{error}</p>}
      {tab === 'Dashboard' && <div className="card"><span>Total clients</span><strong>{clients.length}</strong></div>}
      {tab === 'Clients' && (form
        ? <form onSubmit={save}>
            <label>Naam<input {...field('name')} required pattern=".*\S.*" /></label>
            <label>Phone<input {...field('phone')} type="tel" /></label>
            <label>Notes<textarea {...field('notes')} rows="3" /></label>
            <button className="primary" disabled={busy}>Client save karein</button>
            <button type="button" onClick={() => setForm(null)}>Cancel</button>
          </form>
        : <>
            <input aria-label="Client search" placeholder="Naam ya phone search karein" value={query} onChange={e => setQuery(e.target.value)} />
            <button className="primary" onClick={() => setForm(blank)}>Client add karein</button>
            {shown.map(c => <button className="card" key={c.id} onClick={() => setForm(c)}><b>{c.name}</b><span>{c.phone}</span></button>)}
            {!shown.length && <p>{query ? 'Koi client nahi mila.' : 'Pehla client add karke shuru karein.'}</p>}
          </>)}
      {tab === 'Orders' && <p>Orders aur deadlines Phase 2 mein judenge.</p>}
      {tab === 'Settings' && <><p>{session.user.email}</p><button onClick={() => db.auth.signOut()}>Logout</button></>}
    </main>
    <nav>{['Dashboard', 'Clients', 'Orders', 'Settings'].map(t =>
      <button key={t} aria-current={t === tab ? 'page' : undefined} onClick={() => setTab(t)}>{t}</button>)}</nav>
  </>
}

createRoot(document.getElementById('root')).render(db ? <App /> : <p className="page">.env mein Supabase URL aur anon key daalein.</p>)
