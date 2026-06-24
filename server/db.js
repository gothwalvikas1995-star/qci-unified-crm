// db.js — in-memory SQLite for Vercel serverless (node:sqlite, Node 22+)
// Data is seeded fresh on cold start - perfect for a live prototype
import { DatabaseSync } from 'node:sqlite';

const db = new DatabaseSync(':memory:');
db.exec('PRAGMA foreign_keys = ON;');

db.exec(`
CREATE TABLE IF NOT EXISTS boards (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, full_name TEXT, type TEXT, color TEXT
);
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL, role TEXT NOT NULL,
  board_id TEXT, region TEXT, active INTEGER DEFAULT 1,
  created_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS accounts (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, type TEXT, industry TEXT,
  state TEXT, district TEXT, city TEXT, gst TEXT, pan TEXT, website TEXT,
  parent_id TEXT, board_id TEXT, owner_id TEXT,
  created_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS contacts (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, designation TEXT, department TEXT,
  mobile TEXT, email TEXT, linkedin TEXT, state TEXT, district TEXT, city TEXT,
  account_id TEXT, board_id TEXT, owner_id TEXT, source TEXT, status TEXT DEFAULT 'active',
  created_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS leads (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, organization TEXT, mobile TEXT, email TEXT,
  source TEXT, stage TEXT DEFAULT 'New', score INTEGER DEFAULT 0,
  state TEXT, city TEXT, industry TEXT, board_id TEXT, owner_id TEXT,
  campaign TEXT, utm_source TEXT, utm_medium TEXT, utm_campaign TEXT,
  notes TEXT, lost_reason TEXT,
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS opportunities (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, account_id TEXT, contact_id TEXT,
  value REAL DEFAULT 0, stage TEXT DEFAULT 'Qualification', probability INTEGER DEFAULT 10,
  close_date TEXT, scheme TEXT, board_id TEXT, owner_id TEXT,
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS tasks (
  id TEXT PRIMARY KEY, title TEXT NOT NULL, type TEXT, due_date TEXT,
  status TEXT DEFAULT 'open', priority TEXT DEFAULT 'medium',
  related_type TEXT, related_id TEXT, board_id TEXT, owner_id TEXT,
  created_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS tickets (
  id TEXT PRIMARY KEY, subject TEXT NOT NULL, description TEXT,
  channel TEXT, level TEXT DEFAULT 'L1', priority TEXT DEFAULT 'medium',
  status TEXT DEFAULT 'open', contact_id TEXT, board_id TEXT, owner_id TEXT,
  created_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS activities (
  id TEXT PRIMARY KEY, entity_type TEXT, entity_id TEXT,
  action TEXT, detail TEXT, user_id TEXT,
  created_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS campaigns (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, channel TEXT, status TEXT DEFAULT 'draft',
  board_id TEXT, sent INTEGER DEFAULT 0, opened INTEGER DEFAULT 0,
  clicked INTEGER DEFAULT 0, leads INTEGER DEFAULT 0, cost REAL DEFAULT 0,
  created_at TEXT DEFAULT (datetime('now'))
);
`);

export default db;
