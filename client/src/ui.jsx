import React, { useState, useEffect } from 'react';

export const fmtINR = (n) => '₹' + Number(n || 0).toLocaleString('en-IN');
export const fmtCr = (n) => {
  n = Number(n || 0);
  if (n >= 1e7) return '₹' + (n / 1e7).toFixed(2) + ' Cr';
  if (n >= 1e5) return '₹' + (n / 1e5).toFixed(1) + ' L';
  return '₹' + n.toLocaleString('en-IN');
};
export const initials = (s = '') => s.split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase();
export const fmtDate = (s) => s ? new Date(s.replace(' ', 'T')).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }) : '—';

const STAGE_BADGE = {
  New: 'gray', Assigned: 'blue', Contacted: 'blue', Qualified: 'green', 'Proposal Sent': 'purple',
  'Follow-up': 'amber', Negotiation: 'amber', Won: 'green', Lost: 'red', Dormant: 'gray',
  Qualification: 'gray', Discovery: 'blue', Proposal: 'purple', Evaluation: 'amber', Approval: 'green',
  open: 'blue', pending: 'amber', resolved: 'green', closed: 'gray',
  high: 'red', medium: 'amber', low: 'gray',
};
export function Badge({ children }) {
  const c = STAGE_BADGE[children] || 'gray';
  return <span className={`badge ${c}`}>{children}</span>;
}

export function ScoreBar({ value }) {
  const color = value >= 70 ? 'var(--green)' : value >= 40 ? 'var(--amber)' : 'var(--muted)';
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
      <span className="score mono" style={{ color }}>{value}</span>
      <span style={{ width: 46, height: 5, background: '#eef0f3', borderRadius: 3, overflow: 'hidden' }}>
        <span style={{ display: 'block', width: value + '%', height: '100%', background: color }} />
      </span>
    </span>
  );
}

export function Modal({ title, onClose, children, onSave, saveLabel = 'Save' }) {
  return (
    <div className="overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <header><h3>{title}</h3><button className="x" onClick={onClose}>×</button></header>
        <div className="form">{children}</div>
        <footer>
          <button className="btn ghost" onClick={onClose}>Cancel</button>
          {onSave && <button className="btn" onClick={onSave}>{saveLabel}</button>}
        </footer>
      </div>
    </div>
  );
}

export function Field({ label, children }) {
  return <div className="field"><label>{label}</label>{children}</div>;
}

export function useList(loader, deps = []) {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const reload = () => { setLoading(true); loader().then(d => { setData(d); setLoading(false); }).catch(() => setLoading(false)); };
  useEffect(reload, deps);
  return [data, reload, loading];
}
