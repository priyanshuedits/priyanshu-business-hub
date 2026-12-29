import React, { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { createClient } from '@supabase/supabase-js'
import './style.css'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_ANON_KEY
const db = url && key ? createClient(url, key) : null
const blank = { name: '', phone: '', notes: '' }
const rs = n => '₹' + Number(n).toLocaleString('en-IN')
const icons = { Dashboard: '🏠', Clients: '👥', Orders: '🎬', Settings: '⚙️' }
const wa = p => { const d = p.replace(/\D/g, ''); return 'https://wa.me/' + (d.length === 10 ? '91' + d : d) }

function Login() {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [signup, setSignup] = useState(false)
  const [notice, setNotice] = useState('')
  async function submit(e) {
    e.preventDefault(); setBusy(true); setError(''); setNotice('')
    const f = new FormData(e.target)
    const login = { email: f.get('email'), password: f.get('password') }
    const { data, error } = signup
      ? await db.auth.signUp({ ...login, options: { emailRedirectTo: window.location.origin + window.location.pathname } })
      : await db.auth.signInWithPassword(login)
    if (error) setError((signup ? 'Account nahi bana: ' : 'Login nahi hua: ') + error.message)
    else if (signup && !data.session) setNotice('Email check karke account confirm karein, phir login karein.')
    setBusy(false)
  }
  return <form className="page" onSubmit={submit}>
    <h1>Business Hub</h1>
    <label>Email<input name="email" type="email" required /></label>
    <label>Password<input name="password" type="password" required minLength={signup ? 6 : undefined} autoComplete={signup ? 'new-password' : 'current-password'} /></label>
    {error && <p role="alert">{error}</p>}
    {notice && <p role="status">{notice}</p>}
    <button className="primary" disabled={busy}>{signup ? 'Account banayein' : 'Login karein'}</button>
    <button type="button" onClick={() => { setSignup(!signup); setError(''); setNotice('') }}>{signup ? 'Pehle se account hai? Login' : 'Naya account banayein'}</button>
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
  const [orders, setOrders] = useState([])
  const [order, setOrder] = useState(null)

  async function loadOrders() {
    const { data, error } = await db.from('orders').select('*').order('deadline', { ascending: true, nullsFirst: false })
    if (error) setError('Orders load nahi hue: ' + error.message)
    else setOrders(data)
  }
  async function saveOrder(e) {
    e.preventDefault(); setBusy(true)
    const row = { client_id: order.client_id, title: order.title.trim(), deadline: order.deadline || null, price: Number(order.price || 0), paid: Number(order.paid || 0), status: order.status }
    const { error } = order.id
      ? await db.from('orders').update(row).eq('id', order.id)
      : await db.from('orders').insert(row)
    setBusy(false)
    if (error) return setError('Order save nahi hua: ' + error.message)
    setError(''); setOrder(null); loadOrders()
  }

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
  useEffect(() => { if (session) { load(); loadOrders() } else { setClients([]); setForm(null); setOrders([]); setOrder(null) } }, [session?.user.id])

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

  const of = k => ({ value: order[k] ?? '', onChange: e => setOrder({ ...order, [k]: e.target.value }) })
  const sum = f => orders.reduce((t, o) => t + f(o), 0)
  const active = orders.filter(o => o.status !== 'Done')
  const today = new Date().toLocaleDateString('en-CA')
  const row = o => <button className="card" key={o.id} onClick={() => { setTab('Orders'); setOrder(o) }}>
    <b>{o.title}</b>
    <span>{clients.find(c => c.id === o.client_id)?.name}</span>
    <span className={o.status !== 'Done' && o.deadline && o.deadline < today ? 'late' : ''}>{o.status} · {o.deadline || 'No deadline'}</span>
    <span>{rs(o.price)} · Baaki {rs(Math.max(o.price - o.paid, 0))}</span>
  </button>

  return <>
    <main className="page">
      <h1>{tab}</h1>
      {error && <p role="alert">{error}</p>}
      {tab === 'Dashboard' && <>
        <div className="card hero"><span>Total kamai</span><strong>{rs(sum(o => Number(o.paid)))}</strong><span>Baaki: {rs(sum(o => Math.max(o.price - o.paid, 0)))}</span></div>
        <div className="grid">
          <div className="card"><span>Clients</span><strong>{clients.length}</strong></div>
          <div className="card"><span>Active orders</span><strong>{active.length}</strong></div>
        </div>
        {orders.length > 0 && <label>Kaam poora: {orders.length - active.length}/{orders.length}<progress value={orders.length - active.length} max={orders.length} /></label>}
        <h2>Agli deadlines</h2>
        {active.slice(0, 3).map(row)}
        {!active.length && <p>Koi pending kaam nahi.</p>}
      </>}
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
            {shown.map(c => <div className="card" key={c.id}>
              <button className="link" onClick={() => setForm(c)}><b>{c.name}</b><span>{c.phone}</span></button>
              {c.phone && <div className="grid"><a href={'tel:' + c.phone}>📞 Call</a><a href={wa(c.phone)} target="_blank" rel="noreferrer">💬 WhatsApp</a></div>}
            </div>)}
            {!shown.length && <p>{query ? 'Koi client nahi mila.' : 'Pehla client add karke shuru karein.'}</p>}
          </>)}
      {tab === 'Orders' && (order
        ? <form onSubmit={saveOrder}>
            <label>Client<select {...of('client_id')} required><option value="">Chunein</option>{clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
            <label>Kaam<input {...of('title')} required pattern=".*\S.*" /></label>
            <label>Deadline<input {...of('deadline')} type="date" /></label>
            <label>Price (₹)<input {...of('price')} type="number" min="0" /></label>
            <label>Mila hua (₹)<input {...of('paid')} type="number" min="0" /></label>
            <label>Status<select {...of('status')}>{['Naya', 'Editing', 'Done'].map(x => <option key={x}>{x}</option>)}</select></label>
            <button className="primary" disabled={busy}>Order save karein</button>
            <button type="button" onClick={() => setOrder(null)}>Cancel</button>
          </form>
        : <>
            {clients.length
              ? <button className="primary" onClick={() => setOrder({ client_id: '', title: '', status: 'Naya' })}>Naya order</button>
              : <button className="primary" onClick={() => { setTab('Clients'); setForm(blank) }}>Pehle client add karein</button>}
            {orders.map(row)}
          </>)}
      {tab === 'Settings' && <><p>{session.user.email}</p><button onClick={() => db.auth.signOut()}>Logout</button></>}
    </main>
    <nav>{['Dashboard', 'Clients', 'Orders', 'Settings'].map(t =>
      <button key={t} aria-current={t === tab ? 'page' : undefined} onClick={() => setTab(t)}><div>{icons[t]}</div>{t}</button>)}</nav>
  </>
}

createRoot(document.getElementById('root')).render(db ? <App /> : <p className="page">.env mein Supabase URL aur anon key daalein.</p>)
