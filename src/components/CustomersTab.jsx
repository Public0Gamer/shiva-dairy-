import React, { useMemo, useState } from 'react';
import { Users, UserPlus, Search, FileDown, Trash2 } from 'lucide-react';
import { buildMemberStatementPDF, downloadPdfOnly } from '../utils/pdfGenerator';

export default function CustomersTab({
  members,
  slips,
  settings,
  onAddMember,
  onDeleteMember,
  onNotify,
}) {
  const [search, setSearch] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({ id: '', name: '', phone: '' });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return members;
    return members.filter(
      (m) =>
        m.id.toLowerCase().includes(q) ||
        m.name.toLowerCase().includes(q) ||
        String(m.phone).includes(q)
    );
  }, [members, search]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.id.trim() || !form.phone.trim()) return;
    const created = await onAddMember({
      id: form.id.trim().toUpperCase(),
      name: form.name.trim() || `Member ${form.id.trim().toUpperCase()}`,
      phone: form.phone.trim(),
    });
    if (created) {
      setShowAdd(false);
      setForm({ id: '', name: '', phone: '' });
    }
  };

  const handleDownloadStatement = async (member) => {
    const memberSlips = slips
      .filter((s) => s.memberId === member.id)
      .sort((a, b) => b.date.localeCompare(a.date));
    const periodLabel = new Date().toLocaleString('en-IN', { month: 'long', year: 'numeric' });
    const { doc, fileName } = await buildMemberStatementPDF({
      member,
      slips: memberSlips,
      settings,
      periodLabel,
    });
    const res = await downloadPdfOnly(doc, fileName);
    onNotify(`Statement saved: ${res.savedTo}`);
  };

  return (
    <div className="card">
      <div className="card-header">
        <div className="card-title">
          <Users size={19} color="var(--primary)" />
          Members Directory ({members.length})
        </div>
        <button className="btn btn-primary btn-sm" onClick={() => setShowAdd((s) => !s)}>
          <UserPlus size={15} />
          {showAdd ? 'Close' : 'Add Member'}
        </button>
      </div>

      {showAdd && (
        <form
          onSubmit={handleSubmit}
          style={{
            padding: 14,
            background: 'var(--surface-muted)',
            borderRadius: 'var(--radius-sm)',
            border: '1px solid var(--border)',
            marginBottom: 16,
          }}
        >
          <div className="form-grid form-grid-3">
            <div className="field">
              <label>Machine / Member ID *</label>
              <input
                className="input"
                required
                placeholder="e.g. 101"
                value={form.id}
                onChange={(e) => setForm({ ...form, id: e.target.value })}
              />
            </div>
            <div className="field">
              <label>Member Name</label>
              <input
                className="input"
                placeholder="Full Name"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </div>
            <div className="field">
              <label>WhatsApp / Mobile Number *</label>
              <input
                className="input"
                required
                type="tel"
                placeholder="10-digit mobile"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
            </div>
          </div>
          <button type="submit" className="btn btn-primary" style={{ marginTop: 12 }}>
            Save Member
          </button>
        </form>
      )}

      <div className="field" style={{ marginBottom: 12 }}>
        <div style={{ position: 'relative' }}>
          <Search
            size={16}
            style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }}
          />
          <input
            className="input"
            style={{ paddingLeft: 36 }}
            placeholder="Search by ID, Name, or Mobile..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Member ID</th>
              <th>Name &amp; Mobile</th>
              <th>Total Slips</th>
              <th>Total Payout</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={5} style={{ textAlign: 'center', padding: 24, color: 'var(--text-muted)' }}>
                  No members saved yet.
                </td>
              </tr>
            ) : (
              filtered.map((m) => {
                const mSlips = slips.filter((s) => s.memberId === m.id);
                const totalPay = mSlips.reduce((sum, s) => sum + Number(s.totalAmount || 0), 0);
                return (
                  <tr key={m.id}>
                    <td>
                      <span className="id-badge">{m.id}</span>
                    </td>
                    <td>
                      <div style={{ fontWeight: 700 }}>{m.name}</div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{m.phone}</div>
                    </td>
                    <td>{mSlips.length}</td>
                    <td>
                      <strong>₹{totalPay.toFixed(2)}</strong>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button
                          className="btn btn-outline btn-sm"
                          onClick={() => handleDownloadStatement(m)}
                          title="Download 1-Page Statement PDF"
                        >
                          <FileDown size={14} />
                          PDF
                        </button>
                        <button
                          className="btn btn-danger-soft btn-sm"
                          onClick={() => onDeleteMember(m.id)}
                          title="Delete Member"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
