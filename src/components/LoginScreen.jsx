import React, { useState } from 'react';
import { ShieldCheck, MapPin, Phone, Server } from 'lucide-react';
import { api, getApiBaseUrl, isNativeCapacitor, setApiBaseUrl } from '../utils/api';
import DairyLogo from './DairyLogo';

export default function LoginScreen({ publicSettings, onOwnerLogin }) {
  const [ownerPhone, setOwnerPhone] = useState(publicSettings?.ownerPhone || '9120523867');
  const [ownerPin, setOwnerPin] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showServerBox, setShowServerBox] = useState(false);
  const [serverUrl, setServerUrl] = useState(getApiBaseUrl() || 'http://10.69.149.34:4000');

  const handleOwnerSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data = await api.loginOwner(ownerPhone, ownerPin);
      onOwnerLogin({ pin: ownerPin, settings: data.settings });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        background: 'linear-gradient(160deg, #0f766e 0%, #115e59 42%, #f6f7f4 42%)',
        padding: '24px 16px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <div style={{ width: '100%', maxWidth: 420 }}>
        <div style={{ textAlign: 'center', color: 'white', marginBottom: 22 }}>
          <div style={{ display: 'inline-block', marginBottom: 10, boxShadow: '0 8px 24px rgba(0,0,0,0.25)', borderRadius: '50%' }}>
            <DairyLogo size={88} />
          </div>
          <h1 style={{ fontSize: '1.45rem', fontWeight: 800, letterSpacing: '-0.02em' }}>
            {publicSettings?.dairyName || 'Shiva Dairy Asalatganj'}
          </h1>
          <div
            style={{
              fontSize: '0.82rem',
              opacity: 0.92,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
              marginTop: 4,
            }}
          >
            <MapPin size={14} />
            <span>{publicSettings?.address || 'Asalatganj, Rasulabad, Kanpur Dehat'}</span>
          </div>
          <div
            style={{
              fontSize: '0.82rem',
              opacity: 0.92,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
              marginTop: 2,
            }}
          >
            <Phone size={13} />
            <span>Contact: {publicSettings?.ownerPhone || '9120523867'}</span>
          </div>
        </div>

        <div className="card" style={{ padding: 20, boxShadow: '0 18px 40px rgba(15, 23, 42, 0.14)' }}>
          <div style={{ fontWeight: 800, fontSize: '1rem', color: 'var(--primary-dark)', marginBottom: 12, display: 'flex', alignItems: 'center', gap: 8 }}>
            <ShieldCheck size={19} />
            Owner / Head Dashboard Login
          </div>

          {error && (
            <div
              style={{
                background: 'var(--danger-bg)',
                color: 'var(--danger)',
                padding: '10px 12px',
                borderRadius: 10,
                fontSize: '0.84rem',
                fontWeight: 600,
                marginBottom: 14,
              }}
            >
              {error}
            </div>
          )}

          <form onSubmit={handleOwnerSubmit}>
            <div className="form-grid">
              <div className="field">
                <label>Owner Mobile Number</label>
                <input
                  className="input"
                  required
                  type="tel"
                  value={ownerPhone}
                  onChange={(e) => setOwnerPhone(e.target.value)}
                />
              </div>
              <div className="field">
                <label>Owner Secret PIN</label>
                <input
                  className="input input-lg"
                  required
                  type="password"
                  inputMode="numeric"
                  placeholder="Enter PIN (default: 1234)"
                  value={ownerPin}
                  onChange={(e) => setOwnerPin(e.target.value)}
                />
              </div>
            </div>
            <button
              type="submit"
              className="btn btn-primary btn-block"
              style={{ marginTop: 16 }}
              disabled={loading}
            >
              <ShieldCheck size={18} />
              {loading ? 'Verifying...' : 'Open Owner Dashboard'}
            </button>
          </form>

          {(isNativeCapacitor() || showServerBox) && (
            <div style={{ marginTop: 14, paddingTop: 12, borderTop: '1px solid var(--border)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <span style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 5 }}>
                  <Server size={13} /> Server URL (PC IP)
                </span>
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                <input
                  className="input"
                  style={{ fontSize: '0.8rem', padding: '6px 10px' }}
                  value={serverUrl}
                  onChange={(e) => setServerUrl(e.target.value)}
                  placeholder="http://10.69.149.34:4000"
                />
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => {
                    setApiBaseUrl(serverUrl);
                    window.location.reload();
                  }}
                >
                  Save
                </button>
              </div>
            </div>
          )}

          {!isNativeCapacitor() && !showServerBox && (
            <div style={{ marginTop: 12, textAlign: 'center' }}>
              <button
                type="button"
                style={{ background: 'none', border: 'none', color: 'var(--text-muted)', fontSize: '0.75rem', cursor: 'pointer' }}
                onClick={() => setShowServerBox(true)}
              >
                Server IP Settings
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
