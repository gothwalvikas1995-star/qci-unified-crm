// index.js — QCI Unified CRM API (works as Vercel serverless + standalone Express)
import express from 'express';
import cors from 'cors';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { customAlphabet } from 'nanoid';
import db from './db.js';
import { seedDatabase } from './seed.js';

// Seed once on cold start
seedDatabase();

const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 4000;
const SECRET = process.env.JWT_SECRET || 'qci-crm-dev-secret-2026';
const id = customAlphabet('1234567890abcdefghijklmnopqrstuvwxyz', 10);
const N = v => (v === undefined ? null : v);

// ── auth ──────────────────────────────────────────────────────────────────────
function auth(req, res, next) {
  const h = req.headers.authorization || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'No token' });
  try { req.user = jwt.verify(token, SECRET); next(); }
  catch { res.status(401).json({ error: 'Invalid token' }); }
}

function boardScope(req) {
  const u = req.user;
  const global = ['super_admin', 'crm_admin', 'business_head', 'marketing', 'finance', 'reporting'];
  if (global.includes(u.role) || !u.board_id) return { clause: '', params: [] };
  return { clause: ' AND board_id = ?', params: [u.board_id] };
}

const stmt = sql => {
  const s = db.prepare(sql);
  return {
    get: (...a) => s.get(...a.map(N)),
    all: (...a) => s.all(...a.map(N)),
    run: (...a) => s.run(...a.map(N)),
  };
};

const log = (entity, eid, action, detail, uid) =>
  stmt(`INSERT INTO activities (id,entity_type,entity_id,action,detail,user_id) VALUES (?,?,?,?,?,?)`)
    .run('a_' + id(), entity, eid, action, detail, uid);

// ── auth routes ───────────────────────────────────────────────────────────────
app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body;
  const user = stmt('SELECT * FROM users WHERE email = ? AND active = 1').get(email);
  if (!user || !bcrypt.compareSync(password, user.password_hash))
    return res.status(401).json({ error: 'Invalid credentials' });
  const payload = { id: user.id, name: user.name, email: user.email, role: user.role, board_id: user.board_id, region: user.region };
  res.json({ token: jwt.sign(payload, SECRET, { expiresIn: '12h' }), user: payload });
});

app.get('/api/me', auth, (req, res) => res.json(req.user));
app.get('/api/boards', auth, (req, res) => res.json(stmt('SELECT * FROM boards').all()));
app.get('/api/users', auth, (req, res) =>
  res.json(stmt('SELECT id,name,email,role,board_id,region FROM users').all()));

// ── list helper ────────────────────────────────────────────────────────────────
function listEndpoint(table, searchCols = []) {
  return (req, res) => {
    const s = boardScope(req);
    let sql = `SELECT * FROM ${table} WHERE 1=1${s.clause}`;
    const params = [...s.params];
    if (req.query.board && req.query.board !== 'all') { sql += ' AND board_id = ?'; params.push(req.query.board); }
    if (req.query.stage) { sql += ' AND stage = ?'; params.push(req.query.stage); }
    if (req.query.status) { sql += ' AND status = ?'; params.push(req.query.status); }
    if (req.query.q && searchCols.length) {
      sql += ' AND (' + searchCols.map(c => `${c} LIKE ?`).join(' OR ') + ')';
      searchCols.forEach(() => params.push('%' + req.query.q + '%'));
    }
    sql += ' ORDER BY created_at DESC';
    res.json(stmt(sql).all(...params));
  };
}

// ── leads ─────────────────────────────────────────────────────────────────────
app.get('/api/leads', auth, listEndpoint('leads', ['name', 'organization', 'email', 'mobile']));

app.post('/api/leads', auth, (req, res) => {
  const b = req.body; const lid = 'l_' + id();
  const srcScore = { Event: 25, Referral: 22, Website: 18, 'Call Centre': 16, WhatsApp: 15, Email: 12, Social: 10, Chatbot: 12, 'Mobile App': 10, Offline: 8 };
  const score = Math.min(100, (srcScore[b.source] || 10) + (b.email ? 8 : 0) + (b.mobile ? 8 : 0) + (b.organization ? 6 : 0) + 10);
  stmt(`INSERT INTO leads (id,name,organization,mobile,email,source,stage,score,state,city,industry,board_id,owner_id,notes)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
    .run(lid, b.name, b.organization, b.mobile, b.email, b.source || 'Website',
      b.stage || 'New', score, b.state, b.city, b.industry,
      b.board_id || req.user.board_id, b.owner_id || req.user.id, b.notes);
  log('lead', lid, 'created', `Lead ${b.name} created via ${b.source || 'Website'}`, req.user.id);
  res.json(stmt('SELECT * FROM leads WHERE id = ?').get(lid));
});

app.patch('/api/leads/:id', auth, (req, res) => {
  const cur = stmt('SELECT * FROM leads WHERE id = ?').get(req.params.id);
  if (!cur) return res.status(404).json({ error: 'Not found' });
  const m = { ...cur, ...req.body, updated_at: new Date().toISOString().slice(0, 19).replace('T', ' ') };
  if (req.body.stage && req.body.stage !== cur.stage)
    log('lead', cur.id, 'stage_change', `${cur.stage} → ${req.body.stage}`, req.user.id);
  stmt(`UPDATE leads SET name=?,organization=?,mobile=?,email=?,source=?,stage=?,score=?,owner_id=?,notes=?,lost_reason=?,updated_at=? WHERE id=?`)
    .run(m.name, m.organization, m.mobile, m.email, m.source, m.stage, m.score, m.owner_id, m.notes, m.lost_reason, m.updated_at, cur.id);
  res.json(stmt('SELECT * FROM leads WHERE id = ?').get(cur.id));
});

app.delete('/api/leads/:id', auth, (req, res) => {
  stmt('DELETE FROM leads WHERE id=?').run(req.params.id);
  res.json({ ok: true });
});

// ── contacts ──────────────────────────────────────────────────────────────────
app.get('/api/contacts', auth, listEndpoint('contacts', ['name', 'email', 'mobile', 'designation']));

app.post('/api/contacts', auth, (req, res) => {
  const b = req.body; const cid = 'c_' + id();
  stmt(`INSERT INTO contacts (id,name,designation,department,mobile,email,state,city,account_id,board_id,owner_id,source)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`)
    .run(cid, b.name, b.designation, b.department, b.mobile, b.email,
      b.state, b.city, b.account_id, b.board_id || req.user.board_id, b.owner_id || req.user.id, b.source || 'Manual');
  res.json(stmt('SELECT * FROM contacts WHERE id=?').get(cid));
});

app.patch('/api/contacts/:id', auth, (req, res) => {
  const cur = stmt('SELECT * FROM contacts WHERE id=?').get(req.params.id);
  if (!cur) return res.status(404).json({ error: 'Not found' });
  const m = { ...cur, ...req.body };
  stmt(`UPDATE contacts SET name=?,designation=?,mobile=?,email=?,state=?,city=? WHERE id=?`)
    .run(m.name, m.designation, m.mobile, m.email, m.state, m.city, cur.id);
  res.json(stmt('SELECT * FROM contacts WHERE id=?').get(cur.id));
});

// ── accounts ──────────────────────────────────────────────────────────────────
app.get('/api/accounts', auth, listEndpoint('accounts', ['name', 'city', 'state']));

app.get('/api/accounts/:id', auth, (req, res) => {
  const acc = stmt('SELECT * FROM accounts WHERE id=?').get(req.params.id);
  if (!acc) return res.status(404).json({ error: 'Not found' });
  acc.contacts = stmt('SELECT * FROM contacts WHERE account_id=?').all(acc.id);
  acc.opportunities = stmt('SELECT * FROM opportunities WHERE account_id=?').all(acc.id);
  res.json(acc);
});

app.post('/api/accounts', auth, (req, res) => {
  const b = req.body; const aid = 'a_' + id();
  stmt(`INSERT INTO accounts (id,name,type,industry,state,city,gst,pan,website,board_id,owner_id)
    VALUES (?,?,?,?,?,?,?,?,?,?,?)`)
    .run(aid, b.name, b.type, b.industry, b.state, b.city, b.gst, b.pan, b.website,
      b.board_id || req.user.board_id, b.owner_id || req.user.id);
  res.json(stmt('SELECT * FROM accounts WHERE id=?').get(aid));
});

// ── opportunities ─────────────────────────────────────────────────────────────
const PROB = { Qualification: 10, Discovery: 25, Proposal: 40, Evaluation: 55, Negotiation: 70, Approval: 90, Won: 100, Lost: 0 };

app.get('/api/opportunities', auth, listEndpoint('opportunities', ['name', 'scheme']));

app.post('/api/opportunities', auth, (req, res) => {
  const b = req.body; const oid = 'o_' + id();
  stmt(`INSERT INTO opportunities (id,name,account_id,value,stage,probability,close_date,scheme,board_id,owner_id)
    VALUES (?,?,?,?,?,?,?,?,?,?)`)
    .run(oid, b.name, b.account_id, b.value || 0, b.stage || 'Qualification',
      PROB[b.stage] ?? 10, b.close_date, b.scheme, b.board_id || req.user.board_id, b.owner_id || req.user.id);
  res.json(stmt('SELECT * FROM opportunities WHERE id=?').get(oid));
});

app.patch('/api/opportunities/:id', auth, (req, res) => {
  const cur = stmt('SELECT * FROM opportunities WHERE id=?').get(req.params.id);
  if (!cur) return res.status(404).json({ error: 'Not found' });
  const stage = req.body.stage || cur.stage;
  const m = { ...cur, ...req.body, probability: PROB[stage] ?? cur.probability, updated_at: new Date().toISOString().slice(0, 19).replace('T', ' ') };
  if (req.body.stage && req.body.stage !== cur.stage)
    log('opportunity', cur.id, 'stage_change', `${cur.stage} → ${req.body.stage}`, req.user.id);
  stmt(`UPDATE opportunities SET name=?,value=?,stage=?,probability=?,close_date=?,scheme=?,owner_id=?,updated_at=? WHERE id=?`)
    .run(m.name, m.value, m.stage, m.probability, m.close_date, m.scheme, m.owner_id, m.updated_at, cur.id);
  res.json(stmt('SELECT * FROM opportunities WHERE id=?').get(cur.id));
});

// ── tasks ─────────────────────────────────────────────────────────────────────
app.get('/api/tasks', auth, listEndpoint('tasks', ['title']));

app.post('/api/tasks', auth, (req, res) => {
  const b = req.body; const tid = 't_' + id();
  stmt(`INSERT INTO tasks (id,title,type,due_date,status,priority,board_id,owner_id) VALUES (?,?,?,?,?,?,?,?)`)
    .run(tid, b.title, b.type || 'Follow-up', b.due_date, 'open', b.priority || 'medium',
      b.board_id || req.user.board_id, b.owner_id || req.user.id);
  res.json(stmt('SELECT * FROM tasks WHERE id=?').get(tid));
});

app.patch('/api/tasks/:id', auth, (req, res) => {
  const cur = stmt('SELECT * FROM tasks WHERE id=?').get(req.params.id);
  if (!cur) return res.status(404).json({ error: 'Not found' });
  const m = { ...cur, ...req.body };
  stmt(`UPDATE tasks SET title=?,type=?,due_date=?,status=?,priority=? WHERE id=?`)
    .run(m.title, m.type, m.due_date, m.status, m.priority, cur.id);
  res.json(stmt('SELECT * FROM tasks WHERE id=?').get(cur.id));
});

// ── tickets ───────────────────────────────────────────────────────────────────
app.get('/api/tickets', auth, listEndpoint('tickets', ['subject']));

app.post('/api/tickets', auth, (req, res) => {
  const b = req.body; const tid = 'tk_' + id();
  stmt(`INSERT INTO tickets (id,subject,description,channel,level,priority,status,board_id,owner_id) VALUES (?,?,?,?,?,?,?,?,?)`)
    .run(tid, b.subject, b.description, b.channel || 'Web', b.level || 'L1',
      b.priority || 'medium', 'open', b.board_id || req.user.board_id, b.owner_id || req.user.id);
  res.json(stmt('SELECT * FROM tickets WHERE id=?').get(tid));
});

app.patch('/api/tickets/:id', auth, (req, res) => {
  const cur = stmt('SELECT * FROM tickets WHERE id=?').get(req.params.id);
  if (!cur) return res.status(404).json({ error: 'Not found' });
  const m = { ...cur, ...req.body };
  stmt(`UPDATE tickets SET subject=?,level=?,priority=?,status=? WHERE id=?`)
    .run(m.subject, m.level, m.priority, m.status, cur.id);
  res.json(stmt('SELECT * FROM tickets WHERE id=?').get(cur.id));
});

// ── campaigns ─────────────────────────────────────────────────────────────────
app.get('/api/campaigns', auth, listEndpoint('campaigns'));

// ── activities ────────────────────────────────────────────────────────────────
app.get('/api/activities', auth, (req, res) =>
  res.json(stmt(`SELECT a.*, u.name AS user_name FROM activities a LEFT JOIN users u ON u.id=a.user_id ORDER BY a.created_at DESC LIMIT 30`).all()));

// ── dashboard metrics ─────────────────────────────────────────────────────────
app.get('/api/metrics', auth, (req, res) => {
  const s = boardScope(req);
  const bf = req.query.board && req.query.board !== 'all' ? ' AND board_id = ?' : '';
  const bp = bf ? [req.query.board] : [];
  const W = (clause = '') => `WHERE 1=1${s.clause}${bf}${clause}`;
  const P = [...s.params, ...bp];

  const totalLeads = stmt(`SELECT count(*) n FROM leads ${W()}`).get(...P).n;
  const won = stmt(`SELECT count(*) n FROM leads ${W(" AND stage='Won'")}`).get(...P).n;
  const openOpps = stmt(`SELECT count(*) n, COALESCE(sum(value),0) v FROM opportunities ${W(" AND stage NOT IN ('Won','Lost')")}`).get(...P);
  const wonValue = stmt(`SELECT COALESCE(sum(value),0) v FROM opportunities ${W(" AND stage='Won'")}`).get(...P).v;
  const forecast = stmt(`SELECT COALESCE(sum(value*probability/100.0),0) v FROM opportunities ${W(" AND stage NOT IN ('Won','Lost')")}`).get(...P).v;
  const openTickets = stmt(`SELECT count(*) n FROM tickets ${W(" AND status IN ('open','pending')")}`).get(...P).n;
  const openTasks = stmt(`SELECT count(*) n FROM tasks ${W(" AND status='open'")}`).get(...P).n;
  const byStage = stmt(`SELECT stage, count(*) n FROM leads ${W()} GROUP BY stage`).all(...P);
  const bySource = stmt(`SELECT source, count(*) n FROM leads ${W()} GROUP BY source ORDER BY n DESC`).all(...P);
  const oppByStage = stmt(`SELECT stage, count(*) n, COALESCE(sum(value),0) v FROM opportunities ${W()} GROUP BY stage`).all(...P);
  const byBoard = stmt(`SELECT board_id, count(*) n FROM leads WHERE 1=1${s.clause} GROUP BY board_id`).all(...s.params);

  res.json({
    cards: { totalLeads, won, conversion: totalLeads ? +(won / totalLeads * 100).toFixed(1) : 0, openOpps: openOpps.n, pipelineValue: openOpps.v, wonValue, forecast: Math.round(forecast), openTickets, openTasks },
    byStage, bySource, oppByStage, byBoard,
  });
});

// ── serve built client (local dev / Docker) ───────────────────────────────────
import { fileURLToPath } from 'url';
import path from 'path';
import fs from 'fs';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dist = path.join(__dirname, '..', 'client', 'dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.get('*', (req, res) => res.sendFile(path.join(dist, 'index.html')));
}

// Export for Vercel serverless
export default app;

// Start server when run directly (local dev)
if (process.env.NODE_ENV !== 'production' || process.env.VERCEL !== '1') {
  app.listen(PORT, () => console.log(`QCI CRM API → http://localhost:${PORT}`));
}
