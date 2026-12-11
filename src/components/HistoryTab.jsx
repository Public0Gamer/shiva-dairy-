import React, { useMemo, useState } from 'react';
import { CalendarDays, FileText, MessageCircle, MessageSquareText, Trash2 } from 'lucide-react';
import { getTodayISO } from '../utils/storage';
import {
  buildTestSlipPDF,
  downloadPdfOnly,
  formatSlipText,
  openSmsApp,
  openWhatsAppChat,
  sharePdfFile,
} from '../utils/pdfGenerator';

export default function HistoryTab({
  members,
  slips,
  settings,
  onDeleteSlip,
  onNotify,
}) {
  const [filterDate, setFilterDate] = useState(getTodayISO());
  const [showAllDates, setShowAllDates] = useState(false);

  const memberMap = useMemo(() => {
    const map = {};
    for (const m of members) map[m.id] = m;
    return map;
  }, [members]);

  const filteredSlips = useMemo(() => {
    const list = showAllDates ? slips : slips.filter((s) => s.date === filterDate);
    return [...list].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }, [slips, filterDate, showAllDates]);

  const handleDownload = async (slip) => {
    const member = memberMap[slip.memberId];
    if (!member) return;
    const { doc, fileName } = await buildTestSlipPDF({ slip, member, settings });
    const res = await downloadPdfOnly(doc, fileName);
    onNotify(`Saved: ${res.savedTo}`);
  };

  const handleShare = async (slip) => {
    const member = memberMap[slip.memberId];
    if (!member) return;
    const text = formatSlipText({ slip, member, settings });
    const { doc, fileName } = await buildTestSlipPDF({ slip, member, settings });
    try {
      await sharePdfFile(doc, fileName, text);
    } catch {
      openWhatsAppChat(member.phone, text);
    }
  };

  const handleSms = (slip) => {
    const member = memberMap[slip.memberId];
    if (!member) return;
    openSmsApp(member.phone, formatSlipText({ slip, member, settings }));
  };

  return (
    <div className="card">
      <div className="card-header">
        <div className="card-title">
          <CalendarDays size={19} color="var(--primary)" />
          Test Slip Register ({filteredSlips.length})
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <input
            type="date"
            className="input"
            style={{ width: 'auto', padding: '6px 10px', fontSize: '0.84rem' }}
            value={filterDate}
            disabled={showAllDates}
            onChange={(e) => setFilterDate(e.target.value)}
          />
          <button
            className={`chip ${showAllDates ? 'active' : ''}`}
            onClick={() => setShowAllDates((s) => !s)}
          >
            {showAllDates ? 'Showing All' : 'Show All Dates'}
          </button>
        </div>
      </div>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Date / Shift</th>
              <th>Member</th>
              <th>FAT / SNF</th>
              <th>Qty × Rate</th>
              <th>Total</th>
              <th>Slip</th>
            </tr>
          </thead>
          <tbody>
            {filteredSlips.length === 0 ? (
              <tr>
                <td colSpan={6} style={{ textAlign: 'center', padding: 26, color: 'var(--text-muted)' }}>
                  No test slips for this date.
                </td>
              </tr>
            ) : (
              filteredSlips.map((slip) => {
                const mem = memberMap[slip.memberId];
                return (
                  <tr key={slip.id}>
                    <td>
                      <div style={{ fontWeight: 700, fontSize: '0.82rem' }}>{slip.date}</div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                        {slip.shift} · {slip.time}
                      </div>
                    </td>
                    <td>
                      <span className="id-badge">{slip.memberId}</span>
                      <div style={{ fontWeight: 700, marginTop: 2 }}>{mem?.name || 'Unknown'}</div>
                    </td>
                    <td>
                      {Number(slip.fat).toFixed(1)}% / {Number(slip.snf).toFixed(1)}%
                    </td>
                    <td>
                      {Number(slip.quantity).toFixed(2)} L × ₹{Number(slip.rate).toFixed(2)}
                    </td>
                    <td>
                      <strong>₹{Number(slip.totalAmount).toFixed(2)}</strong>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button className="btn btn-outline btn-sm" onClick={() => handleDownload(slip)}>
                          <FileText size={14} />
                          PDF
                        </button>
                        <button className="btn btn-whatsapp btn-sm" onClick={() => handleShare(slip)} title="WhatsApp">
                          <MessageCircle size={14} />
                        </button>
                        <button
                          className="btn btn-primary btn-sm"
                          style={{ background: '#0284c7' }}
                          onClick={() => handleSms(slip)}
                          title="Send SMS"
                        >
                          <MessageSquareText size={14} />
                        </button>
                        <button className="btn btn-danger-soft btn-sm" onClick={() => onDeleteSlip(slip.id)}>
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
