import React, { useEffect, useState } from 'react';
import { RefreshCw, LogOut, FileText, FileDown, Phone, MapPin, Droplets, IndianRupee } from 'lucide-react';
import { api } from '../utils/api';
import { buildTestSlipPDF, buildMemberStatementPDF, savePdfReliably } from '../utils/pdfGenerator';
import DairyLogo from './DairyLogo';

export default function CustomerPortal({ initialData, onLogout }) {
  const [member, setMember] = useState(initialData.member);
  const [slips, setSlips] = useState(initialData.slips || []);
  const [settings, setSettings] = useState(initialData.settings);
  const [syncing, setSyncing] = useState(false);
  const [lastSynced, setLastSynced] = useState(new Date().toLocaleTimeString());

  const handleSync = async () => {
    setSyncing(true);
    try {
      const fresh = await api.syncMember(member.id, member.phone);
      setMember(fresh.member);
      setSlips(fresh.slips || []);
      setSettings(fresh.settings);
      setLastSynced(new Date().toLocaleTimeString());
    } catch {
      // ignore transient error
    } finally {
      setSyncing(false);
    }
  };

  useEffect(() => {
    const timer = setInterval(handleSync, 15000);
    return () => clearInterval(timer);
  }, [member.id, member.phone]);

  const totalQty = slips.reduce((s, x) => s + Number(x.quantity || 0), 0);
  const totalAmt = slips.reduce((s, x) => s + Number(x.totalAmount || 0), 0);

  const handleDownloadSlip = async (slip) => {
    const { doc, fileName } = buildTestSlipPDF({ slip, member, settings });
    await savePdfReliably(doc, fileName, `Milk Slip ${slip.date} (${member.id})`);
  };

  const handleDownloadStatement = async () => {
    const periodLabel = new Date().toLocaleString('en-IN', { month: 'long', year: 'numeric' });
    const { doc, fileName } = buildMemberStatementPDF({
      member,
      slips,
      settings,
      periodLabel,
    });
    await savePdfReliably(doc, fileName, `Milk Statement ${periodLabel}`);
  };

  return (
    <div className="app-shell" style={{ paddingBottom: 28 }}>
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand">
            <DairyLogo size={42} />
            <div>
              <h1>{settings.dairyName}</h1>
              <p style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                <MapPin size={12} /> {settings.address} · <Phone size={12} /> {settings.ownerPhone}
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 8 }}>
            <button className="nav-pill" onClick={handleSync} disabled={syncing}>
              <RefreshCw size={14} />
              {syncing ? 'Syncing...' : 'Sync'}
            </button>
            <button className="nav-pill" onClick={onLogout}>
              <LogOut size={14} />
              Logout
            </button>
          </div>
        </div>
      </header>

      <main className="main-content">
        <div className="customer-banner" style={{ marginTop: 4 }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
              <span className="id-badge">ID: {member.id}</span>
              <strong style={{ fontSize: '1.1rem' }}>{member.name}</strong>
            </div>
            <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
              Mobile: <strong>{member.phone}</strong>
            </div>
            <div style={{ fontSize: '0.75rem', color: 'var(--primary-dark)', marginTop: 4 }}>
              Live Synced · Last updated: {lastSynced}
            </div>
          </div>
        </div>

        <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(2, 1fr)' }}>
          <div className="stat-card">
            <div className="stat-label">
              Total Milk <Droplets size={14} color="var(--primary)" />
            </div>
            <div className="stat-value">{totalQty.toFixed(2)} L</div>
            <div className="stat-sub">{slips.length} Test Slips</div>
          </div>
          <div className="stat-card">
            <div className="stat-label">
              Total Amount <IndianRupee size={14} color="var(--success)" />
            </div>
            <div className="stat-value" style={{ color: 'var(--success)' }}>
              ₹{totalAmt.toFixed(2)}
            </div>
            <div className="stat-sub">All Recorded Tests</div>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div className="card-title">Mere Daily Milk Test Slips</div>
            <button className="btn btn-primary btn-sm" onClick={handleDownloadStatement}>
              <FileDown size={15} />
              Statement PDF
            </button>
          </div>

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Date &amp; Shift</th>
                  <th>FAT / SNF</th>
                  <th>Rate</th>
                  <th>Qty</th>
                  <th>Total</th>
                  <th>1-Page PDF</th>
                </tr>
              </thead>
              <tbody>
                {slips.length === 0 ? (
                  <tr>
                    <td colSpan={6} style={{ textAlign: 'center', padding: 26, color: 'var(--text-muted)' }}>
                      Abhi koi milk test slip nahi hai. Jaise hi machine par test hoga, yahan turant dikhega.
                    </td>
                  </tr>
                ) : (
                  slips.map((slip) => (
                    <tr key={slip.id}>
                      <td>
                        <strong>{slip.date}</strong>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                          {slip.shift} · {slip.time}
                        </div>
                      </td>
                      <td>
                        {Number(slip.fat).toFixed(1)}% / {Number(slip.snf).toFixed(1)}%
                      </td>
                      <td>₹{Number(slip.rate).toFixed(2)}</td>
                      <td>{Number(slip.quantity).toFixed(2)} L</td>
                      <td>
                        <strong>₹{Number(slip.totalAmount).toFixed(2)}</strong>
                      </td>
                      <td>
                        <button className="btn btn-outline btn-sm" onClick={() => handleDownloadSlip(slip)}>
                          <FileText size={14} />
                          PDF
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </main>
    </div>
  );
}
