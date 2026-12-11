import React, { useMemo, useState } from 'react';
import { Receipt, Download, MessageCircle, MessageSquareText, Save, Copy, FileUp } from 'lucide-react';
import {
  HINDI_SLOGAN,
  buildCycleInvoicePDF,
  downloadPdfOnly,
  formatInvoiceText,
  openSmsApp,
  openWhatsAppChat,
  sharePdfFile,
} from '../utils/pdfGenerator';

function getDefaultCycleDates(cycleNum) {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const lastDay = new Date(y, now.getMonth() + 1, 0).getDate();

  if (cycleNum === 1) return { from: `${y}-${m}-01`, to: `${y}-${m}-10` };
  if (cycleNum === 2) return { from: `${y}-${m}-11`, to: `${y}-${m}-20` };
  return { from: `${y}-${m}-21`, to: `${y}-${m}-${String(lastDay).padStart(2, '0')}` };
}

export default function CycleInvoiceTab({
  members,
  slips,
  invoices,
  settings,
  onSaveInvoice,
  onNotify,
}) {
  const day = new Date().getDate();
  const initialCycle = day <= 10 ? 1 : day <= 20 ? 2 : 3;
  const initRange = getDefaultCycleDates(initialCycle);

  const [fromDate, setFromDate] = useState(initRange.from);
  const [toDate, setToDate] = useState(initRange.to);
  const [selectedMemberId, setSelectedMemberId] = useState(members[0]?.id || '');

  // Editable invoice adjustments
  const [invoiceNo, setInvoiceNo] = useState(`SD-${String(Date.now()).slice(-5)}`);
  const [pendingAmount, setPendingAmount] = useState('0');
  const [advanceAmount, setAdvanceAmount] = useState('0');
  const [otherAdjustment, setOtherAdjustment] = useState('0');
  const [otherNote, setOtherNote] = useState('');
  const [paidNow, setPaidNow] = useState('0');
  const [notes, setNotes] = useState('10-Day Milk Payout Settlement');

  const selectedMember = useMemo(
    () => members.find((m) => m.id === selectedMemberId) || null,
    [members, selectedMemberId]
  );

  const cycleSlips = useMemo(() => {
    if (!selectedMember) return [];
    return slips
      .filter((s) => s.memberId === selectedMember.id && s.date >= fromDate && s.date <= toDate)
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [slips, selectedMember, fromDate, toDate]);

  const totalLitres = useMemo(
    () => cycleSlips.reduce((sum, s) => sum + Number(s.quantity || 0), 0),
    [cycleSlips]
  );
  const milkAmount = useMemo(
    () => cycleSlips.reduce((sum, s) => sum + Number(s.totalAmount || 0), 0),
    [cycleSlips]
  );

  const netPayable = useMemo(() => {
    return (
      milkAmount +
      (parseFloat(pendingAmount) || 0) -
      (parseFloat(advanceAmount) || 0) +
      (parseFloat(otherAdjustment) || 0)
    );
  }, [milkAmount, pendingAmount, advanceAmount, otherAdjustment]);

  const currentInvoice = {
    invoiceNo,
    memberId: selectedMember?.id || '',
    fromDate,
    toDate,
    totalLitres,
    milkAmount,
    pendingAmount: parseFloat(pendingAmount) || 0,
    advanceAmount: parseFloat(advanceAmount) || 0,
    otherAdjustment: parseFloat(otherAdjustment) || 0,
    otherNote,
    netPayable,
    paidNow: parseFloat(paidNow) || 0,
    notes,
  };

  const handleSaveRecord = async () => {
    if (!selectedMember) return;
    await onSaveInvoice(currentInvoice);
  };

  const handleDownloadCopy = async (copyLabel) => {
    if (!selectedMember) return;
    try {
      const { doc, fileName } = await buildCycleInvoicePDF({
        invoice: currentInvoice,
        member: selectedMember,
        slips: cycleSlips,
        settings,
        copyLabel,
      });
      const res = await downloadPdfOnly(doc, fileName);
      onNotify(`${copyLabel} saved: ${res.savedTo}`);
    } catch (err) {
      onNotify(`PDF error: ${err.message}`);
    }
  };

  const handleSendWhatsAppPdf = async () => {
    if (!selectedMember) return;
    const text = formatInvoiceText({ invoice: currentInvoice, member: selectedMember, settings });
    try {
      const { doc, fileName } = await buildCycleInvoicePDF({
        invoice: currentInvoice,
        member: selectedMember,
        slips: cycleSlips,
        settings,
        copyLabel: 'CUSTOMER COPY',
      });
      await sharePdfFile(doc, fileName, text);
      onNotify('Choose WhatsApp to send Invoice PDF!');
    } catch (err) {
      onNotify(`Share error: ${err.message}`);
    }
  };

  const handleSendWhatsAppMsg = () => {
    if (!selectedMember) return;
    const text = formatInvoiceText({ invoice: currentInvoice, member: selectedMember, settings });
    openWhatsAppChat(selectedMember.phone, text);
  };

  const handleSendSms = () => {
    if (!selectedMember) return;
    const text = formatInvoiceText({ invoice: currentInvoice, member: selectedMember, settings });
    openSmsApp(selectedMember.phone, text);
    onNotify('Opening SMS app...');
  };

  return (
    <div>
      <div className="card">
        <div className="card-header">
          <div className="card-title">
            <Receipt size={19} color="var(--primary)" />
            10-Day Cycle Billing &amp; Editable Invoice
          </div>
          <div className="quick-chips" style={{ marginTop: 0 }}>
            {[1, 2, 3].map((c) => {
              const label = c === 1 ? '1–10' : c === 2 ? '11–20' : '21–End';
              return (
                <button
                  key={c}
                  type="button"
                  className="chip"
                  onClick={() => {
                    const r = getDefaultCycleDates(c);
                    setFromDate(r.from);
                    setToDate(r.to);
                  }}
                >
                  Cycle {c} ({label})
                </button>
              );
            })}
          </div>
        </div>

        <div className="form-grid form-grid-3">
          <div className="field">
            <label>Select Member ID *</label>
            <select
              className="select"
              value={selectedMemberId}
              onChange={(e) => setSelectedMemberId(e.target.value)}
            >
              <option value="">-- Select Member --</option>
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.id} — {m.name} ({m.phone})
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label>From Date</label>
            <input type="date" className="input" value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
          </div>
          <div className="field">
            <label>To Date</label>
            <input type="date" className="input" value={toDate} onChange={(e) => setToDate(e.target.value)} />
          </div>
        </div>

        {selectedMember && (
          <>
            {/* Editable Adjustments */}
            <div
              style={{
                marginTop: 16,
                padding: 14,
                background: 'var(--surface-muted)',
                borderRadius: 12,
                border: '1px solid var(--border)',
              }}
            >
              <div style={{ fontWeight: 700, fontSize: '0.9rem', marginBottom: 10 }}>
                Edit Invoice Details (Pending / Advance / Other)
              </div>
              <div className="form-grid form-grid-3">
                <div className="field">
                  <label>Invoice No</label>
                  <input className="input" value={invoiceNo} onChange={(e) => setInvoiceNo(e.target.value)} />
                </div>
                <div className="field">
                  <label>Previous Pending (+ ₹)</label>
                  <input
                    type="number"
                    className="input"
                    value={pendingAmount}
                    onChange={(e) => setPendingAmount(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label>Advance Deducted (- ₹)</label>
                  <input
                    type="number"
                    className="input"
                    value={advanceAmount}
                    onChange={(e) => setAdvanceAmount(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label>Other (+ / - ₹)</label>
                  <input
                    type="number"
                    className="input"
                    value={otherAdjustment}
                    onChange={(e) => setOtherAdjustment(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label>Other Note (e.g. Bonus / Chara)</label>
                  <input
                    className="input"
                    placeholder="Optional"
                    value={otherNote}
                    onChange={(e) => setOtherNote(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label>Paid Now (₹)</label>
                  <input
                    type="number"
                    className="input"
                    value={paidNow}
                    onChange={(e) => setPaidNow(e.target.value)}
                  />
                </div>
              </div>
              <div className="field" style={{ marginTop: 10 }}>
                <label>Invoice Note</label>
                <input className="input" value={notes} onChange={(e) => setNotes(e.target.value)} />
              </div>
            </div>

            {/* White-Page Invoice Live Preview */}
            <div
              className="bill-preview"
              style={{
                background: '#ffffff',
                border: '1.5px solid #cbd5e1',
                marginTop: 16,
                padding: 18,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, borderBottom: '2px solid #0f766e', paddingBottom: 10 }}>
                <div>
                  <div style={{ fontWeight: 800, fontSize: '1.1rem', color: '#0f766e' }}>
                    {settings.dairyName}
                  </div>
                  <div style={{ fontSize: '0.78rem', color: '#475569' }}>
                    {settings.address} · Contact: {settings.ownerPhone}
                  </div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <span className="id-badge">{invoiceNo}</span>
                  <div style={{ fontSize: '0.78rem', color: '#475569', marginTop: 4 }}>
                    {fromDate} to {toDate}
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 0', fontSize: '0.88rem' }}>
                <div>
                  <strong>Member:</strong> {selectedMember.name} ({selectedMember.id})
                </div>
                <div>
                  <strong>Mobile:</strong> {selectedMember.phone}
                </div>
              </div>

              <div style={{ fontSize: '0.85rem', color: '#475569', marginBottom: 8 }}>
                <strong>{cycleSlips.length}</strong> Samples Tested · Total Milk:{' '}
                <strong>{totalLitres.toFixed(2)} L</strong>
              </div>

              <div className="summary-box" style={{ background: '#ffffff', borderColor: '#cbd5e1' }}>
                <div className="summary-row">
                  <span>10-Day Milk Total</span>
                  <strong>₹{milkAmount.toFixed(2)}</strong>
                </div>
                <div className="summary-row">
                  <span>Previous Pending (+)</span>
                  <span>₹{(parseFloat(pendingAmount) || 0).toFixed(2)}</span>
                </div>
                <div className="summary-row">
                  <span>Advance Deducted (-)</span>
                  <span>- ₹{(parseFloat(advanceAmount) || 0).toFixed(2)}</span>
                </div>
                <div className="summary-row">
                  <span>Other {otherNote ? `(${otherNote})` : ''}</span>
                  <span>₹{(parseFloat(otherAdjustment) || 0).toFixed(2)}</span>
                </div>
                <div className="summary-row total">
                  <span>Net Payable Amount</span>
                  <span>₹{netPayable.toFixed(2)}</span>
                </div>
              </div>

              <div
                style={{
                  marginTop: 10,
                  padding: '8px 10px',
                  background: '#f8fafc',
                  borderRadius: 8,
                  border: '1px solid #cbd5e1',
                  fontSize: '0.76rem',
                  textAlign: 'center',
                }}
              >
                {HINDI_SLOGAN}
              </div>
            </div>

            {/* Action Buttons */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))', gap: 8, marginTop: 12 }}>
              <button type="button" className="btn btn-primary" onClick={handleSaveRecord}>
                <Save size={16} />
                Save Invoice
              </button>
              <button type="button" className="btn btn-outline" onClick={() => handleDownloadCopy('CUSTOMER COPY')}>
                <Download size={16} />
                Customer PDF
              </button>
              <button type="button" className="btn btn-outline" onClick={() => handleDownloadCopy('OWNER COPY')}>
                <Copy size={16} />
                Owner PDF
              </button>
              <button type="button" className="btn btn-whatsapp" onClick={handleSendWhatsAppPdf}>
                <FileUp size={16} />
                WhatsApp PDF
              </button>
              <button type="button" className="btn btn-whatsapp" style={{ background: '#15803d' }} onClick={handleSendWhatsAppMsg}>
                <MessageCircle size={16} />
                WhatsApp Msg
              </button>
              <button
                type="button"
                className="btn btn-primary"
                style={{ background: '#0284c7' }}
                onClick={handleSendSms}
              >
                <MessageSquareText size={16} />
                Send SMS
              </button>
            </div>
          </>
        )}
      </div>

      {/* Saved 10-Day Invoices History */}
      {invoices.length > 0 && (
        <div className="card">
          <div className="card-header">
            <div className="card-title">Saved 10-Day Invoices ({invoices.length})</div>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Invoice</th>
                  <th>Member ID</th>
                  <th>Cycle</th>
                  <th>Milk</th>
                  <th>Net Payable</th>
                </tr>
              </thead>
              <tbody>
                {invoices.map((inv) => (
                  <tr key={inv.id}>
                    <td><strong>{inv.invoiceNo}</strong></td>
                    <td><span className="id-badge">{inv.memberId}</span></td>
                    <td>{inv.fromDate} → {inv.toDate}</td>
                    <td>{Number(inv.totalLitres).toFixed(2)} L</td>
                    <td><strong>₹{Number(inv.netPayable).toFixed(2)}</strong></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
