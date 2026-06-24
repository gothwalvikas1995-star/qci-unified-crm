import React, { useState, useEffect } from 'react';
import { api, setToken, getToken } from './api';
import { initials } from './ui.jsx';
import { Dashboard, Leads, Contacts, Accounts, Opportunities, Tasks, Tickets, Campaigns } from './views.jsx';

const NAV = [
  { sec: 'Overview' },
  { id: 'dashboard', label: 'Dashboard', ico: '▦' },
  { sec: 'Sales' },
  { id: 'leads', label: 'Leads', ico: '⊙' },
  { id: 'opportunities', label: 'Pipeline', ico: '◫' },
  { id: 'accounts', label: 'Accounts', ico: '▤' },
  { id: 'contacts', label: 'Contacts', ico: '☷' },
  { sec: 'Engage' },
  { id: 'campaigns', label: 'Campaigns', ico: '✉' },
  { id: 'tasks', label: 'Tasks', ico: '✓' },
  { id: 'tickets', label: 'Support', ico: '◷' },
];
const TITLES = { dashboard: 'Dashboard', leads: 'Lead Management', opportunities: 'Opportunity Pipeline', accounts: 'Account Management', contacts: 'Contact Management', campaigns: 'Campaigns', tasks: 'Task Management', tickets: 'Support & Ticketing' };

const DEMO = [
  { email: 'admin@qci.org', label: 'Super Admin', note: 'all boards' },
  { email: 'anjali.nabh@qci.org', label: 'Dr. Anjali Verma', note: 'NABH head' },
  { email: 'suresh.nabl@qci.org', label: 'Suresh Iyer', note: 'NABL head' },
  { email: 'amit.sales@qci.org', label: 'Amit Sharma', note: 'Sales · NABH' },
];

export default function App() {
  const [user, setUser] = useState(null);
  const [booting, setBooting] = useState(true);

  useEffect(() => {
    if (getToken()) api.me().then(setUser).catch(() => setToken(null)).finally(() => setBooting(false));
    else setBooting(false);
  }, []);

  if (booting) return null;
  if (!user) return <Login onLogin={setUser} />;
  return <Shell user={user} onLogout={() => { setToken(null); setUser(null); }} />;
}

function Login({ onLogin }) {
  const [email, setEmail] = useState('admin@qci.org');
  const [password, setPassword] = useState('qci123');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (em = email) => {
    setBusy(true); setErr('');
    try { const { token, user } = await api.login(em, password); setToken(token); onLogin(user); }
    catch (e) { setErr('Invalid credentials. Use any demo account with password qci123.'); }
    finally { setBusy(false); }
  };
  return (
    <div className="login-wrap">
      <div className="login-art">
        <div className="logo">Q</div>
        <h1>QCI Unified CRM</h1>
        <p>One engagement platform for every constituent board — NABH, NABL, NABCB, NABET and ZED. Capture, qualify and convert stakeholders across accreditation, certification, training and government programs.</p>
        <div className="mods">
          {['Leads','Pipeline','Accounts','Campaigns','Support','Lead Scoring','Board Scoping','Forecasting'].map(m => <span key={m}>{m}</span>)}
        </div>
      </div>
      <div className="login-form">
        <div className="login-card">
          <h2>Sign in</h2>
          <div className="sub">Access your QCI CRM workspace</div>
          {err && <div className="err">{err}</div>}
          <div className="field"><label>Email</label><input value={email} onChange={e => setEmail(e.target.value)} onKeyDown={e => e.key === 'Enter' && submit()} /></div>
          <div className="field"><label>Password</label><input type="password" value={password} onChange={e => setPassword(e.target.value)} onKeyDown={e => e.key === 'Enter' && submit()} /></div>
          <button className="btn" disabled={busy} onClick={() => submit()}>{busy ? 'Signing in…' : 'Sign in'}</button>
          <div className="demo-users">
            <p>Demo accounts (password: qci123) — note how board scoping changes what each role sees:</p>
            {DEMO.map(d => (
              <button key={d.email} onClick={() => { setEmail(d.email); submit(d.email); }}>
                <span><b>{d.label}</b> · {d.email}</span><span className="muted">{d.note}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function Shell({ user, onLogout }) {
  const [view, setView] = useState('dashboard');
  const [boards, setBoards] = useState([]);
  const [board, setBoard] = useState('all');

  useEffect(() => { api.boards().then(setBoards); }, []);
  // a board-scoped user is locked to their board
  const scoped = !['super_admin', 'crm_admin', 'business_head', 'marketing', 'finance', 'reporting'].includes(user.role) && user.board_id;
  useEffect(() => { if (scoped) setBoard(user.board_id); }, [scoped, user.board_id]);

  const props = { board, boards };
  const VIEW = {
    dashboard: <Dashboard {...props} />, leads: <Leads {...props} />, opportunities: <Opportunities {...props} />,
    accounts: <Accounts {...props} />, contacts: <Contacts {...props} />, campaigns: <Campaigns {...props} />,
    tasks: <Tasks {...props} />, tickets: <Tickets {...props} />,
  };
  const roleLabel = user.role.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand"><div className="logo">Q</div><div><b>QCI CRM</b><span>Unified Platform</span></div></div>
        <nav className="nav">
          {NAV.map((n, i) => n.sec
            ? <div className="sec" key={i}>{n.sec}</div>
            : <button key={n.id} className={view === n.id ? 'active' : ''} onClick={() => setView(n.id)}><span className="ico">{n.ico}</span>{n.label}</button>)}
        </nav>
        <div style={{ marginTop: 'auto', paddingTop: 14 }}>
          <button className="nav-logout" onClick={onLogout} style={{ background: 'rgba(255,255,255,.06)', border: 0, color: '#c3ccdd', width: '100%', padding: '9px', borderRadius: 8, fontSize: 13 }}>Sign out</button>
        </div>
      </aside>
      <div className="main">
        <header className="topbar">
          <h1>{TITLES[view]}</h1>
          <div className="spacer" />
          <div className="board-pills">
            {!scoped && <button className={`pill ${board === 'all' ? 'active' : ''}`} onClick={() => setBoard('all')}>All Boards</button>}
            {boards.filter(b => !scoped || b.id === user.board_id).map(b => (
              <button key={b.id} className={`pill ${board === b.id ? 'active' : ''}`} onClick={() => setBoard(b.id)}>{b.name}</button>
            ))}
          </div>
          <div className="user-chip">
            <div className="avatar">{initials(user.name)}</div>
            <div className="meta"><b>{user.name}</b><br /><span>{roleLabel}</span></div>
          </div>
        </header>
        <div className="content">{VIEW[view]}</div>
      </div>
    </div>
  );
}
