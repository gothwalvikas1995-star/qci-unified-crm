import React, { useState, useEffect, useMemo } from 'react';
import { api } from './api';
import { Badge, ScoreBar, Modal, Field, useList, fmtINR, fmtCr, fmtDate, initials } from './ui.jsx';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell,
  FunnelChart, Funnel, LabelList, CartesianGrid,
} from 'recharts';

const BOARD_COLOR = { nabh: '#2E75B6', nabl: '#16A34A', nabcb: '#9333EA', nabet: '#EA580C', zed: '#0891B2' };
const PIE = ['#2E6BD8', '#16A34A', '#9333EA', '#EA580C', '#0891B2', '#D97706', '#DC2626', '#0EA5E9', '#7C3AED', '#059669'];

/* ============================ DASHBOARD ============================ */
export function Dashboard({ board, boards }) {
  const [m, setM] = useState(null);
  const [acts, setActs] = useState([]);
  useEffect(() => { api.metrics(board).then(setM); api.activities().then(setActs); }, [board]);
  if (!m) return <div className="empty">Loading dashboard…</div>;

  const boardName = id => boards.find(b => b.id === id)?.name || id;
  const cards = m.cards;
  const stageOrder = ['New','Assigned','Contacted','Qualified','Proposal Sent','Follow-up','Negotiation','Won','Lost','Dormant'];
  const funnel = stageOrder.map(s => ({ name: s, value: (m.byStage.find(x => x.stage === s)?.n) || 0 }))
    .filter(x => ['New','Contacted','Qualified','Proposal Sent','Negotiation','Won'].includes(x.name));
  const sources = m.bySource.map(s => ({ name: s.source, value: s.n }));
  const oppStages = ['Qualification','Discovery','Proposal','Evaluation','Negotiation','Approval'];
  const oppData = oppStages.map(s => {
    const r = m.oppByStage.find(x => x.stage === s);
    return { name: s, value: r ? r.v : 0, count: r ? r.n : 0 };
  });

  return (
    <>
      <div className="grid kpis">
        <Kpi label="Total Leads" value={cards.totalLeads} sub={`${cards.won} won`} color="var(--blue)" />
        <Kpi label="Conversion Rate" value={cards.conversion + '%'} sub="lead → won" color="var(--green)" />
        <Kpi label="Open Pipeline" value={fmtCr(cards.pipelineValue)} sub={`${cards.openOpps} opportunities`} color="var(--amber)" />
        <Kpi label="Weighted Forecast" value={fmtCr(cards.forecast)} sub="probability-adjusted" color="var(--blue)" />
      </div>

      <div className="grid two-col" style={{ marginTop: 14 }}>
        <div className="panel">
          <h3>Lead Funnel</h3>
          <div className="body" style={{ height: 260 }}>
            <ResponsiveContainer>
              <BarChart data={funnel} layout="vertical" margin={{ left: 30 }}>
                <XAxis type="number" hide /><YAxis dataKey="name" type="category" width={90} tick={{ fontSize: 12 }} />
                <Tooltip /><Bar dataKey="value" fill="#2E6BD8" radius={[0, 4, 4, 0]} barSize={20} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="panel">
          <h3>Leads by Source</h3>
          <div className="body" style={{ height: 260 }}>
            <ResponsiveContainer>
              <PieChart>
                <Pie data={sources} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={85} innerRadius={48}>
                  {sources.map((e, i) => <Cell key={i} fill={PIE[i % PIE.length]} />)}
                </Pie><Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="grid two-col" style={{ marginTop: 14 }}>
        <div className="panel">
          <h3>Opportunity Value by Stage</h3>
          <div className="body" style={{ height: 240 }}>
            <ResponsiveContainer>
              <BarChart data={oppData} margin={{ left: 10 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#eef0f3" />
                <XAxis dataKey="name" tick={{ fontSize: 10 }} interval={0} angle={-15} textAnchor="end" height={50} />
                <YAxis tick={{ fontSize: 11 }} tickFormatter={v => v >= 1e7 ? (v/1e7)+'Cr' : (v/1e5)+'L'} />
                <Tooltip formatter={v => fmtCr(v)} />
                <Bar dataKey="value" fill="#9333EA" radius={[4, 4, 0, 0]} barSize={34} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="panel">
          <h3>Recent Activity</h3>
          <div className="body" style={{ maxHeight: 240, overflowY: 'auto', padding: 0 }}>
            {acts.slice(0, 12).map(a => (
              <div key={a.id} style={{ padding: '10px 16px', borderBottom: '1px solid #f1f2f4', fontSize: 13 }}>
                <b>{a.user_name || 'System'}</b> <span className="muted">{a.detail}</span>
                <div className="muted" style={{ fontSize: 11, marginTop: 2 }}>{fmtDate(a.created_at)}</div>
              </div>
            ))}
            {!acts.length && <div className="empty">No recent activity</div>}
          </div>
        </div>
      </div>

      {board === 'all' && (
        <div className="panel" style={{ marginTop: 14 }}>
          <h3>Leads by Board</h3>
          <div className="body chips-row">
            {m.byBoard.map(b => (
              <div key={b.board_id} style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                <span style={{ width: 12, height: 12, borderRadius: 3, background: BOARD_COLOR[b.board_id] }} />
                <b>{boardName(b.board_id)}</b> <span className="muted mono">{b.n} leads</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </>
  );
}
function Kpi({ label, value, sub, color }) {
  return (
    <div className="kpi">
      <div className="label"><span className="dot" style={{ background: color }} />{label}</div>
      <div className="value">{value}</div>
      <div className="sub">{sub}</div>
    </div>
  );
}

/* ============================ LEADS ============================ */
const LEAD_STAGES = ['New','Assigned','Contacted','Qualified','Proposal Sent','Follow-up','Negotiation','Won','Lost','Dormant'];
const SOURCES = ['Website','WhatsApp','Chatbot','Email','Social','Event','Referral','Call Centre','Offline','Mobile App'];
const INDUSTRIES = ['Hospital','Laboratory','Industry','University','MSME','Government Body'];

export function Leads({ board, boards }) {
  const [q, setQ] = useState('');
  const [stage, setStage] = useState('');
  const [editing, setEditing] = useState(null);
  const params = { ...(board !== 'all' ? { board } : {}), ...(q ? { q } : {}), ...(stage ? { stage } : {}) };
  const [rows, reload, loading] = useList(() => api.list('leads', params), [board, q, stage]);

  const save = async (form) => {
    if (form.id) await api.update('leads', form.id, form);
    else await api.create('leads', { ...form, board_id: form.board_id || (board !== 'all' ? board : 'nabh') });
    setEditing(null); reload();
  };

  return (
    <>
      <div className="toolbar">
        <div className="search"><input placeholder="Search leads by name, org, email…" value={q} onChange={e => setQ(e.target.value)} /></div>
        <select className="filter" value={stage} onChange={e => setStage(e.target.value)}>
          <option value="">All stages</option>
          {LEAD_STAGES.map(s => <option key={s}>{s}</option>)}
        </select>
        <div className="spacer" />
        <button className="btn" onClick={() => setEditing({})}>+ New Lead</button>
      </div>
      <div className="table-wrap">
        <table>
          <thead><tr><th>Name</th><th>Organization</th><th>Source</th><th>Stage</th><th>Score</th><th>Board</th><th>Created</th></tr></thead>
          <tbody>
            {rows.map(l => (
              <tr key={l.id} onClick={() => setEditing(l)}>
                <td><b>{l.name}</b><div className="muted" style={{ fontSize: 11 }}>{l.email}</div></td>
                <td>{l.organization}</td>
                <td><span className="muted">{l.source}</span></td>
                <td><Badge>{l.stage}</Badge></td>
                <td><ScoreBar value={l.score} /></td>
                <td><BoardTag id={l.board_id} boards={boards} /></td>
                <td className="muted mono">{fmtDate(l.created_at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!loading && !rows.length && <div className="empty">No leads match. Create one to get started.</div>}
      </div>
      {editing && <LeadModal lead={editing} boards={boards} board={board} onClose={() => setEditing(null)} onSave={save}
        onDelete={async () => { await api.remove('leads', editing.id); setEditing(null); reload(); }} />}
    </>
  );
}

function LeadModal({ lead, boards, board, onClose, onSave, onDelete }) {
  const [f, setF] = useState({ source: 'Website', stage: 'New', industry: 'Hospital', ...lead });
  const set = (k, v) => setF(s => ({ ...s, [k]: v }));
  return (
    <Modal title={lead.id ? 'Edit Lead' : 'New Lead'} onClose={onClose} onSave={() => onSave(f)}>
      <div className="field-row">
        <Field label="Name"><input value={f.name || ''} onChange={e => set('name', e.target.value)} /></Field>
        <Field label="Organization"><input value={f.organization || ''} onChange={e => set('organization', e.target.value)} /></Field>
      </div>
      <div className="field-row">
        <Field label="Email"><input value={f.email || ''} onChange={e => set('email', e.target.value)} /></Field>
        <Field label="Mobile"><input value={f.mobile || ''} onChange={e => set('mobile', e.target.value)} /></Field>
      </div>
      <div className="field-row">
        <Field label="Source"><select value={f.source} onChange={e => set('source', e.target.value)}>{SOURCES.map(s => <option key={s}>{s}</option>)}</select></Field>
        <Field label="Industry"><select value={f.industry} onChange={e => set('industry', e.target.value)}>{INDUSTRIES.map(s => <option key={s}>{s}</option>)}</select></Field>
      </div>
      <div className="field-row">
        <Field label="Stage"><select value={f.stage} onChange={e => set('stage', e.target.value)}>{LEAD_STAGES.map(s => <option key={s}>{s}</option>)}</select></Field>
        <Field label="Board"><select value={f.board_id || (board !== 'all' ? board : 'nabh')} onChange={e => set('board_id', e.target.value)}>{boards.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}</select></Field>
      </div>
      {f.stage === 'Lost' && <Field label="Lost reason"><input value={f.lost_reason || ''} onChange={e => set('lost_reason', e.target.value)} /></Field>}
      <Field label="Notes"><textarea rows={2} value={f.notes || ''} onChange={e => set('notes', e.target.value)} /></Field>
      {lead.id && <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid var(--line)', paddingTop: 12 }}>
        <span className="muted" style={{ fontSize: 12 }}>Lead score: <b style={{ color: f.score >= 70 ? 'var(--green)' : 'var(--amber)' }}>{f.score}</b> / 100</span>
        <button className="btn danger sm" onClick={onDelete}>Delete</button>
      </div>}
    </Modal>
  );
}

/* ============================ CONTACTS ============================ */
export function Contacts({ board, boards }) {
  const [q, setQ] = useState('');
  const [editing, setEditing] = useState(null);
  const params = { ...(board !== 'all' ? { board } : {}), ...(q ? { q } : {}) };
  const [rows, reload, loading] = useList(() => api.list('contacts', params), [board, q]);
  const save = async (form) => {
    if (form.id) await api.update('contacts', form.id, form);
    else await api.create('contacts', { ...form, board_id: form.board_id || (board !== 'all' ? board : 'nabh') });
    setEditing(null); reload();
  };
  return (
    <>
      <div className="toolbar">
        <div className="search"><input placeholder="Search contacts…" value={q} onChange={e => setQ(e.target.value)} /></div>
        <div className="spacer" /><button className="btn" onClick={() => setEditing({})}>+ New Contact</button>
      </div>
      <div className="table-wrap">
        <table>
          <thead><tr><th>Name</th><th>Designation</th><th>Mobile</th><th>Email</th><th>City</th><th>Board</th></tr></thead>
          <tbody>
            {rows.map(c => (
              <tr key={c.id} onClick={() => setEditing(c)}>
                <td><div style={{ display: 'flex', alignItems: 'center', gap: 9 }}><span className="avatar" style={{ width: 28, height: 28, fontSize: 11 }}>{initials(c.name)}</span><b>{c.name}</b></div></td>
                <td className="muted">{c.designation}</td><td className="mono">{c.mobile}</td><td className="muted">{c.email}</td>
                <td>{c.city}</td><td><BoardTag id={c.board_id} boards={boards} /></td>
              </tr>
            ))}
          </tbody>
        </table>
        {!loading && !rows.length && <div className="empty">No contacts found.</div>}
      </div>
      {editing && <Modal title={editing.id ? 'Edit Contact' : 'New Contact'} onClose={() => setEditing(null)} onSave={() => save(editing)}>
        <div className="field-row">
          <Field label="Name"><input value={editing.name || ''} onChange={e => setEditing({ ...editing, name: e.target.value })} /></Field>
          <Field label="Designation"><input value={editing.designation || ''} onChange={e => setEditing({ ...editing, designation: e.target.value })} /></Field>
        </div>
        <div className="field-row">
          <Field label="Mobile"><input value={editing.mobile || ''} onChange={e => setEditing({ ...editing, mobile: e.target.value })} /></Field>
          <Field label="Email"><input value={editing.email || ''} onChange={e => setEditing({ ...editing, email: e.target.value })} /></Field>
        </div>
        <div className="field-row">
          <Field label="City"><input value={editing.city || ''} onChange={e => setEditing({ ...editing, city: e.target.value })} /></Field>
          <Field label="Board"><select value={editing.board_id || board} onChange={e => setEditing({ ...editing, board_id: e.target.value })}>{boards.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}</select></Field>
        </div>
      </Modal>}
    </>
  );
}

/* ============================ ACCOUNTS ============================ */
export function Accounts({ board, boards }) {
  const [q, setQ] = useState('');
  const [detail, setDetail] = useState(null);
  const params = { ...(board !== 'all' ? { board } : {}), ...(q ? { q } : {}) };
  const [rows, , loading] = useList(() => api.list('accounts', params), [board, q]);
  const open = async (a) => setDetail(await api.get('accounts', a.id));
  return (
    <>
      <div className="toolbar"><div className="search"><input placeholder="Search accounts…" value={q} onChange={e => setQ(e.target.value)} /></div></div>
      <div className="table-wrap">
        <table>
          <thead><tr><th>Account</th><th>Type</th><th>City</th><th>GST</th><th>Board</th></tr></thead>
          <tbody>
            {rows.map(a => (
              <tr key={a.id} onClick={() => open(a)}>
                <td><b>{a.name}</b></td><td><span className="badge gray">{a.type}</span></td>
                <td>{a.city}, {a.state}</td><td className="mono muted" style={{ fontSize: 11 }}>{a.gst}</td>
                <td><BoardTag id={a.board_id} boards={boards} /></td>
              </tr>
            ))}
          </tbody>
        </table>
        {!loading && !rows.length && <div className="empty">No accounts found.</div>}
      </div>
      {detail && <AccountDrawer acc={detail} boards={boards} onClose={() => setDetail(null)} />}
    </>
  );
}
function AccountDrawer({ acc, boards, onClose }) {
  return (
    <>
      <div className="drawer-bg" onClick={onClose} />
      <div className="drawer">
        <header>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div><h3 style={{ margin: 0 }}>{acc.name}</h3><span className="badge gray" style={{ marginTop: 6, display: 'inline-block' }}>{acc.type}</span></div>
            <button className="x" style={{ background: 'none', border: 0, fontSize: 22 }} onClick={onClose}>×</button>
          </div>
        </header>
        <div className="sect">
          <h4>Details</h4>
          <div className="kv">
            <span className="k">Location</span><span>{acc.city}, {acc.state}</span>
            <span className="k">GST</span><span className="mono">{acc.gst}</span>
            <span className="k">PAN</span><span className="mono">{acc.pan}</span>
            <span className="k">Website</span><span>{acc.website}</span>
            <span className="k">Board</span><span><BoardTag id={acc.board_id} boards={boards} /></span>
          </div>
        </div>
        <div className="sect">
          <h4>Contacts ({acc.contacts.length})</h4>
          {acc.contacts.map(c => (
            <div key={c.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '7px 0' }}>
              <span className="avatar" style={{ width: 30, height: 30, fontSize: 11 }}>{initials(c.name)}</span>
              <div><b style={{ fontSize: 13 }}>{c.name}</b><div className="muted" style={{ fontSize: 11 }}>{c.designation} · {c.mobile}</div></div>
            </div>
          ))}
          {!acc.contacts.length && <span className="muted" style={{ fontSize: 13 }}>No contacts linked.</span>}
        </div>
        <div className="sect">
          <h4>Opportunities ({acc.opportunities.length})</h4>
          {acc.opportunities.map(o => (
            <div key={o.id} style={{ padding: '8px 0', borderBottom: '1px solid #f1f2f4' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}><b style={{ fontSize: 13 }}>{o.scheme}</b><span className="mono">{fmtCr(o.value)}</span></div>
              <div style={{ marginTop: 4 }}><Badge>{o.stage}</Badge> <span className="muted" style={{ fontSize: 11 }}>{o.probability}% · close {fmtDate(o.close_date)}</span></div>
            </div>
          ))}
          {!acc.opportunities.length && <span className="muted" style={{ fontSize: 13 }}>No opportunities yet.</span>}
        </div>
      </div>
    </>
  );
}

/* ============================ OPPORTUNITIES (KANBAN) ============================ */
const OPP_STAGES = ['Qualification','Discovery','Proposal','Evaluation','Negotiation','Approval','Won','Lost'];
export function Opportunities({ board }) {
  const params = board !== 'all' ? { board } : {};
  const [rows, reload, loading] = useList(() => api.list('opportunities', params), [board]);
  const [drag, setDrag] = useState(null);

  const move = async (opp, stage) => {
    if (opp.stage === stage) return;
    await api.update('opportunities', opp.id, { stage });
    reload();
  };
  const byStage = useMemo(() => {
    const g = {}; OPP_STAGES.forEach(s => g[s] = []);
    rows.forEach(o => (g[o.stage] = g[o.stage] || []).push(o));
    return g;
  }, [rows]);

  if (loading) return <div className="empty">Loading pipeline…</div>;
  return (
    <div className="kanban">
      {OPP_STAGES.map(s => {
        const items = byStage[s] || [];
        const total = items.reduce((a, o) => a + o.value, 0);
        return (
          <div key={s} className="kcol"
            onDragOver={e => e.preventDefault()}
            onDrop={() => { if (drag) move(drag, s); setDrag(null); }}>
            <h4>{s}<span className="count">{items.length}</span></h4>
            {total > 0 && <div className="kcol-total">{fmtCr(total)}</div>}
            {items.map(o => (
              <div key={o.id} className="kcard" draggable onDragStart={() => setDrag(o)}>
                <div className="t">{o.name}</div>
                <div className="v">{fmtCr(o.value)}</div>
                <div className="m">{o.probability}% · {o.scheme}</div>
              </div>
            ))}
          </div>
        );
      })}
    </div>
  );
}

/* ============================ TASKS ============================ */
export function Tasks({ board }) {
  const params = board !== 'all' ? { board } : {};
  const [rows, reload, loading] = useList(() => api.list('tasks', params), [board]);
  const toggle = async (t) => { await api.update('tasks', t.id, { status: t.status === 'done' ? 'open' : 'done' }); reload(); };
  return (
    <div className="table-wrap">
      <table>
        <thead><tr><th style={{ width: 36 }}></th><th>Task</th><th>Type</th><th>Priority</th><th>Due</th><th>Status</th></tr></thead>
        <tbody>
          {rows.map(t => (
            <tr key={t.id}>
              <td><input type="checkbox" checked={t.status === 'done'} onChange={() => toggle(t)} /></td>
              <td style={{ textDecoration: t.status === 'done' ? 'line-through' : 'none', color: t.status === 'done' ? 'var(--muted)' : 'inherit' }}>{t.title}</td>
              <td><span className="badge blue">{t.type}</span></td>
              <td><Badge>{t.priority}</Badge></td>
              <td className="mono muted">{fmtDate(t.due_date)}</td>
              <td><Badge>{t.status}</Badge></td>
            </tr>
          ))}
        </tbody>
      </table>
      {!loading && !rows.length && <div className="empty">No tasks.</div>}
    </div>
  );
}

/* ============================ TICKETS ============================ */
export function Tickets({ board }) {
  const params = board !== 'all' ? { board } : {};
  const [rows, reload, loading] = useList(() => api.list('tickets', params), [board]);
  const cycle = async (t) => {
    const next = { open: 'pending', pending: 'resolved', resolved: 'closed', closed: 'open' }[t.status];
    await api.update('tickets', t.id, { status: next }); reload();
  };
  return (
    <div className="table-wrap">
      <table>
        <thead><tr><th>Subject</th><th>Channel</th><th>Level</th><th>Priority</th><th>Status</th><th>Created</th></tr></thead>
        <tbody>
          {rows.map(t => (
            <tr key={t.id} onClick={() => cycle(t)}>
              <td><b>{t.subject}</b></td><td className="muted">{t.channel}</td>
              <td><span className="badge purple">{t.level}</span></td><td><Badge>{t.priority}</Badge></td>
              <td><Badge>{t.status}</Badge></td><td className="mono muted">{fmtDate(t.created_at)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {!loading && !rows.length && <div className="empty">No tickets.</div>}
      <div className="muted" style={{ fontSize: 11, padding: '8px 14px' }}>Tip: click a ticket to advance its status (open → pending → resolved → closed).</div>
    </div>
  );
}

/* ============================ CAMPAIGNS ============================ */
export function Campaigns({ board, boards }) {
  const params = board !== 'all' ? { board } : {};
  const [rows, , loading] = useList(() => api.list('campaigns', params), [board]);
  return (
    <div className="table-wrap">
      <table>
        <thead><tr><th>Campaign</th><th>Channel</th><th>Status</th><th>Sent</th><th>Open Rate</th><th>Leads</th><th>CPL</th></tr></thead>
        <tbody>
          {rows.map(c => (
            <tr key={c.id}>
              <td><b>{c.name}</b></td><td><span className="badge blue">{c.channel}</span></td>
              <td><Badge>{c.status === 'active' ? 'open' : 'closed'}</Badge></td>
              <td className="mono">{c.sent.toLocaleString('en-IN')}</td>
              <td className="mono">{c.sent ? Math.round(c.opened / c.sent * 100) : 0}%</td>
              <td className="mono">{c.leads}</td>
              <td className="mono">{c.leads ? fmtINR(Math.round(c.cost / c.leads)) : '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {!loading && !rows.length && <div className="empty">No campaigns.</div>}
    </div>
  );
}

/* ============================ shared ============================ */
function BoardTag({ id, boards }) {
  const b = boards.find(x => x.id === id);
  if (!b) return <span className="muted">{id}</span>;
  return <span className="badge" style={{ background: (BOARD_COLOR[id] || '#888') + '1a', color: BOARD_COLOR[id] || '#555' }}>{b.name}</span>;
}
