import React from 'react';
import { Download, MessageCircle, MessageSquareText, FileUp, X, FileCheck2, CheckCircle2 } from 'lucide-react';
import {
  HINDI_SLOGAN,
  buildTestSlipPDF,
  downloadPdfOnly,
  formatSlipText,
  openSmsApp,
  openWhatsAppChat,
  sharePdfFile,
} from '../utils/pdfGenerator';

export default function BillModal({ slipData, settings, onClose, onNotify }) {
  if (!slipData) return null;

  const { slip, member, autoWa } = slipData;
  const slipText = formatSlipText({ slip, member, settings });

  const handleDownloadPdf = async () => {
    try {
      const { doc, fileName } = await buildTestSlipPDF({ slip, member, settings });
      const res = await downloadPdfOnly(doc, fileName);
      onNotify(`PDF Saved: ${res.savedTo}`);
    } catch (err) {
      onNotify(`Download error: ${err.message}`);
    }
  };

  const handleWhatsAppMessage = () => {
    openWhatsAppChat(member.phone, slipText);
    onNotify('Opening WhatsApp Message...');
  };

  const handleWhatsAppPdf = async () => {
    try {
      const { doc, fileName } = await buildTestSlipPDF({ slip, member, settings });
      await sharePdfFile(doc, fileName, slipText);
      onNotify('Choose WhatsApp to send PDF!');
    } catch (err) {
      onNotify(`Share error: ${err.message}`);
    }
  };

  const handleSmsSend = () => {
    openSmsApp(member.phone, slipText);
    onNotify('Opening SMS / Text Message app...');
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="card-header" style={{ marginBottom: 8 }}>
          <div className="card-title" style={{ color: 'var(--primary-dark)' }}>
            <FileCheck2 size={20} />
            1-Page Milk Test Slip Ready
          </div>
          <button className="btn btn-outline btn-sm" onClick={onClose} aria-label="Close">
            <X size={16} />
          </button>
        </div>

        {autoWa?.sent && (
          <div
            style={{
              background: 'var(--success-bg)',
              color: '#065f46',
              padding: '8px 12px',
              borderRadius: 8,
              fontSize: '0.82rem',
              fontWeight: 700,
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              marginBottom: 10,
            }}
          >
            <CheckCircle2 size={16} />
            Auto-WhatsApp API ne slip {member.phone} par bhej di hai!
          </div>
        )}

        <div className="bill-preview" style={{ background: '#ffffff' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10 }}>
            <div>
              <div style={{ fontWeight: 800, fontSize: '1rem', color: 'var(--primary-dark)' }}>
                {settings.dairyName}
              </div>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                {settings.address} · {settings.ownerPhone}
              </div>
            </div>
            <span className="id-badge">ID: {member.id}</span>
          </div>

          <div style={{ fontSize: '0.84rem', marginBottom: 10, display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
            <span>
              <strong>Member:</strong> {member.name} ({member.phone})
            </span>
            <span>
              <strong>{slip.date}</strong> · {slip.time} ({slip.shift})
            </span>
          </div>

          <div style={{ borderTop: '1px solid var(--border)', borderBottom: '1px solid var(--border)', padding: '8px 0', fontSize: '0.88rem' }}>
            <div className="summary-row">
              <span>FAT (%)</span>
              <strong>{Number(slip.fat).toFixed(1)} %</strong>
            </div>
            <div className="summary-row">
              <span>SNF (%)</span>
              <strong>{Number(slip.snf).toFixed(1)} %</strong>
            </div>
            <div className="summary-row">
              <span>Machine Rate</span>
              <strong>₹{Number(slip.rate).toFixed(2)} / L</strong>
            </div>
            <div className="summary-row">
              <span>Milk Quantity</span>
              <strong>{Number(slip.quantity).toFixed(2)} Litres</strong>
            </div>
          </div>

          <div className="summary-row total" style={{ borderTop: 'none', marginTop: 6 }}>
            <span>Final Amount</span>
            <span>₹{Number(slip.totalAmount).toFixed(2)}</span>
          </div>

          <div
            style={{
              marginTop: 10,
              padding: '8px 10px',
              background: '#f8fafc',
              borderRadius: 8,
              border: '1px solid var(--border)',
              fontSize: '0.76rem',
              color: '#0f172a',
              textAlign: 'center',
              lineHeight: 1.45,
            }}
          >
            {HINDI_SLOGAN}
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
          <button className="btn btn-outline btn-sm" style={{ padding: '10px 8px' }} onClick={handleDownloadPdf}>
            <Download size={16} />
            Download PDF
          </button>
          <button className="btn btn-whatsapp btn-sm" style={{ padding: '10px 8px' }} onClick={handleWhatsAppPdf}>
            <FileUp size={16} />
            WhatsApp PDF
          </button>
          <button
            className="btn btn-whatsapp btn-sm"
            style={{ padding: '10px 8px', background: '#15803d' }}
            onClick={handleWhatsAppMessage}
          >
            <MessageCircle size={16} />
            WhatsApp Msg
          </button>
          <button
            className="btn btn-primary btn-sm"
            style={{ padding: '10px 8px', background: '#0284c7' }}
            onClick={handleSmsSend}
          >
            <MessageSquareText size={16} />
            Send SMS
          </button>
        </div>
      </div>
    </div>
  );
}
