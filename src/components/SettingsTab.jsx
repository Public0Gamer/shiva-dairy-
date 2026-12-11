import React, { useState } from 'react';
import { Settings, Save, Lock, Webhook } from 'lucide-react';

export default function SettingsTab({ settings, onSaveSettings, onNotify }) {
  const [form, setForm] = useState(settings);

  const handleSave = async (e) => {
    e.preventDefault();
    await onSaveSettings(form);
    onNotify('Settings saved to database!');
  };

  return (
    <form className="card" onSubmit={handleSave}>
      <div className="card-header">
        <div className="card-title">
          <Settings size={19} color="var(--primary)" />
          Dairy Profile, Security &amp; Auto-WhatsApp API
        </div>
      </div>

      <div className="form-grid form-grid-2">
        <div className="field">
          <label>Dairy Name</label>
          <input
            className="input"
            value={form.dairyName}
            onChange={(e) => setForm({ ...form, dairyName: e.target.value })}
          />
        </div>
        <div className="field">
          <label>Owner Contact Phone</label>
          <input
            className="input"
            value={form.ownerPhone}
            onChange={(e) => setForm({ ...form, ownerPhone: e.target.value })}
          />
        </div>
        <div className="field">
          <label>Location / Address</label>
          <input
            className="input"
            value={form.address}
            onChange={(e) => setForm({ ...form, address: e.target.value })}
          />
        </div>
        <div className="field">
          <label style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <Lock size={14} /> Owner Secret PIN
          </label>
          <input
            className="input"
            type="password"
            value={form.ownerPin || ''}
            onChange={(e) => setForm({ ...form, ownerPin: e.target.value })}
          />
        </div>
      </div>

      <div
        style={{
          marginTop: 18,
          padding: 14,
          background: 'var(--surface-muted)',
          borderRadius: 10,
          border: '1px solid var(--border)',
        }}
      >
        <div style={{ fontWeight: 700, fontSize: '0.9rem', display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
          <Webhook size={16} color="var(--primary)" />
          Automatic Background WhatsApp Sending (Optional)
        </div>
        <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: 10 }}>
          Agar aapke paas WhatsApp API / Webhook (jaise UltraMsg, Wati, ya n8n/Make) hai, toh yahan URL daalein — har test ke baad slip bina click kiye automatically customer ke WhatsApp par chali jayegi.
        </p>
        <div className="form-grid form-grid-2">
          <div className="field">
            <label>Webhook / WhatsApp API URL</label>
            <input
              className="input"
              placeholder="https://..."
              value={form.whatsappWebhookUrl || ''}
              onChange={(e) => setForm({ ...form, whatsappWebhookUrl: e.target.value })}
            />
          </div>
          <div className="field">
            <label>API Bearer Token (Optional)</label>
            <input
              className="input"
              type="password"
              placeholder="Token"
              value={form.whatsappApiToken || ''}
              onChange={(e) => setForm({ ...form, whatsappApiToken: e.target.value })}
            />
          </div>
        </div>
      </div>

      <button type="submit" className="btn btn-primary" style={{ marginTop: 16 }}>
        <Save size={16} />
        Save Settings
      </button>
    </form>
  );
}
