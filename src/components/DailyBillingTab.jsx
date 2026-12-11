import React, { useMemo, useRef, useState } from 'react';
import { Usb, Unplug, FileText, UserPlus, CheckCircle2, Clock } from 'lucide-react';
import { getAutoShift, getCurrentTimeFormatted, getTodayISO } from '../utils/storage';
import { connectMilkAnalyzer, isSerialSupported } from '../utils/machineSerial';

export default function DailyBillingTab({
  members,
  onAddMember,
  onSaveSlip,
}) {
  // Machine Serial Connection State
  const [machineConnected, setMachineConnected] = useState(false);
  const [baudRate, setBaudRate] = useState('9600');
  const [lastRawLine, setLastRawLine] = useState('');
  const serialConnRef = useRef(null);

  // Member Lookup / Quick Register
  const [memberIdInput, setMemberIdInput] = useState('');
  const [showQuickSave, setShowQuickSave] = useState(false);
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');

  // Auto Date, Time & Shift + Machine Test Values
  const [date, setDate] = useState(getTodayISO());
  const [time, setTime] = useState(getCurrentTimeFormatted());
  const [shift, setShift] = useState(getAutoShift());
  const [fat, setFat] = useState('');
  const [snf, setSnf] = useState('');
  const [rate, setRate] = useState('');
  const [quantity, setQuantity] = useState('');

  const matchedMember = useMemo(() => {
    const q = memberIdInput.trim().toUpperCase();
    if (!q) return null;
    return members.find((m) => m.id.toUpperCase() === q) || null;
  }, [memberIdInput, members]);

  const finalAmount = useMemo(() => {
    const q = parseFloat(quantity) || 0;
    const r = parseFloat(rate) || 0;
    return q * r;
  }, [quantity, rate]);

  const handleConnectMachine = async () => {
    if (machineConnected && serialConnRef.current) {
      await serialConnRef.current.disconnect();
      serialConnRef.current = null;
      setMachineConnected(false);
      return;
    }

    try {
      const conn = await connectMilkAnalyzer({
        baudRate,
        onRawLine: (line) => setLastRawLine(line),
        onReading: (reading) => {
          setDate(getTodayISO());
          setTime(getCurrentTimeFormatted());
          setShift(getAutoShift());
          if (reading.memberId) setMemberIdInput(reading.memberId);
          if (reading.fat !== undefined) setFat(String(reading.fat));
          if (reading.snf !== undefined) setSnf(String(reading.snf));
          if (reading.rate !== undefined) setRate(String(reading.rate));
          if (reading.quantity !== undefined) setQuantity(String(reading.quantity));
        },
        onDisconnect: () => {
          setMachineConnected(false);
          serialConnRef.current = null;
        },
      });
      serialConnRef.current = conn;
      setMachineConnected(true);
    } catch (err) {
      alert(err.message);
    }
  };

  const handleQuickRegister = async (e) => {
    e.preventDefault();
    if (!memberIdInput.trim() || !newPhone.trim()) return;
    const created = await onAddMember({
      id: memberIdInput.trim().toUpperCase(),
      name: newName.trim() || `Member ${memberIdInput.trim().toUpperCase()}`,
      phone: newPhone.trim(),
    });
    if (created) {
      setShowQuickSave(false);
      setNewName('');
      setNewPhone('');
    }
  };

  const handleRefreshTime = () => {
    setDate(getTodayISO());
    setTime(getCurrentTimeFormatted());
    setShift(getAutoShift());
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!matchedMember) return;
    const nowTime = getCurrentTimeFormatted();
    const nowShift = shift || getAutoShift();

    await onSaveSlip({
      memberId: matchedMember.id,
      date,
      time: nowTime,
      shift: nowShift,
      fat: parseFloat(fat) || 0,
      snf: parseFloat(snf) || 0,
      rate: parseFloat(rate) || 0,
      quantity: parseFloat(quantity) || 0,
      source: machineConnected ? 'Machine' : 'Manual',
    });

    setFat('');
    setSnf('');
    setRate('');
    setQuantity('');
    handleRefreshTime();
  };

  return (
    <div>
      {/* 1. Milk Testing Machine Connection */}
      <div className="card">
        <div className="card-header" style={{ marginBottom: 8 }}>
          <div className="card-title">
            <Usb size={19} color={machineConnected ? 'var(--success)' : 'var(--primary)'} />
            Milk Testing Machine (USB / Serial Port)
          </div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <select
              className="select"
              style={{ width: 'auto', padding: '6px 10px', fontSize: '0.84rem' }}
              value={baudRate}
              disabled={machineConnected}
              onChange={(e) => setBaudRate(e.target.value)}
            >
              <option value="9600">9600 Baud</option>
              <option value="2400">2400 Baud</option>
              <option value="4800">4800 Baud</option>
              <option value="19200">19200 Baud</option>
            </select>
            <button
              type="button"
              className={`btn btn-sm ${machineConnected ? 'btn-danger-soft' : 'btn-primary'}`}
              onClick={handleConnectMachine}
              disabled={!isSerialSupported()}
            >
              {machineConnected ? <Unplug size={15} /> : <Usb size={15} />}
              {machineConnected ? 'Disconnect Machine' : 'Connect Machine'}
            </button>
          </div>
        </div>

        <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
          {machineConnected
            ? 'Machine connected! Sample dalte hi FAT, SNF aur Rate automatically niche fill ho jayenge.'
            : isSerialSupported()
            ? 'Apni Milk Testing Machine (Ekomilk / Lactoscan / DPU) ko USB cable se lagakar "Connect Machine" dabayein, ya niche reading directly fill karein.'
            : 'Web Serial Chrome/Edge desktop browser me support hota hai. Aap niche reading manually bhi daal sakte hain.'}
        </p>

        {lastRawLine && (
          <div
            style={{
              marginTop: 8,
              padding: '6px 10px',
              background: '#0f172a',
              color: '#34d399',
              borderRadius: 8,
              fontSize: '0.78rem',
              fontFamily: 'monospace',
            }}
          >
            Machine Raw: {lastRawLine}
          </div>
        )}
      </div>

      {/* 2. Member ID + Test Sample Entry */}
      <form className="card" onSubmit={handleSave}>
        <div className="card-header">
          <div className="card-title">Sample Test &amp; Auto Slip</div>
          <div style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: '0.82rem', color: 'var(--text-muted)' }}>
            <Clock size={14} />
            <span>{date} · {time}</span>
            <select
              className="select"
              style={{ width: 'auto', padding: '4px 8px', fontSize: '0.8rem', fontWeight: 700 }}
              value={shift}
              onChange={(e) => setShift(e.target.value)}
            >
              <option value="Morning">Morning</option>
              <option value="Evening">Evening</option>
            </select>
          </div>
        </div>

        <div className="field">
          <label>Member / Machine ID *</label>
          <input
            type="text"
            className="input input-lg"
            required
            placeholder="Enter Member ID (e.g. 101)"
            value={memberIdInput}
            onChange={(e) => {
              setMemberIdInput(e.target.value);
              setShowQuickSave(false);
            }}
          />
        </div>

        {matchedMember ? (
          <div className="customer-banner" style={{ margin: '12px 0' }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span className="id-badge">ID: {matchedMember.id}</span>
                <strong>{matchedMember.name}</strong>
              </div>
              <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginTop: 2 }}>
                Mobile: <strong>{matchedMember.phone}</strong> (Slip isi number par sync hogi)
              </div>
            </div>
          </div>
        ) : (
          memberIdInput.trim() !== '' && (
            <div
              style={{
                margin: '12px 0',
                padding: 12,
                background: 'var(--warning-bg)',
                borderRadius: 10,
                fontSize: '0.84rem',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <span>
                  ID <strong>{memberIdInput.toUpperCase()}</strong> ka number abhi save nahi hai.
                </span>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => setShowQuickSave((s) => !s)}
                >
                  <UserPlus size={14} />
                  Save Number Once
                </button>
              </div>

              {showQuickSave && (
                <div className="form-grid form-grid-2" style={{ marginTop: 10 }}>
                  <input
                    className="input"
                    placeholder="Member Name"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                  />
                  <div style={{ display: 'flex', gap: 8 }}>
                    <input
                      className="input"
                      type="tel"
                      placeholder="10-digit Mobile *"
                      value={newPhone}
                      onChange={(e) => setNewPhone(e.target.value)}
                    />
                    <button type="button" className="btn btn-primary btn-sm" onClick={handleQuickRegister}>
                      <CheckCircle2 size={15} />
                      Save
                    </button>
                  </div>
                </div>
              )}
            </div>
          )
        )}

        <div className="form-grid form-grid-2" style={{ marginTop: 12 }}>
          <div className="field">
            <label>FAT (%) — Machine Reading *</label>
            <input
              type="number"
              step="0.1"
              min="0"
              required
              className="input input-lg"
              placeholder="e.g. 6.5"
              value={fat}
              onChange={(e) => setFat(e.target.value)}
            />
          </div>
          <div className="field">
            <label>SNF (%) — Machine Reading *</label>
            <input
              type="number"
              step="0.1"
              min="0"
              required
              className="input input-lg"
              placeholder="e.g. 8.8"
              value={snf}
              onChange={(e) => setSnf(e.target.value)}
            />
          </div>
          <div className="field">
            <label>Machine Rate (₹ / Litre) *</label>
            <input
              type="number"
              step="0.01"
              min="0"
              required
              className="input input-lg"
              placeholder="e.g. 62.50"
              value={rate}
              onChange={(e) => setRate(e.target.value)}
            />
          </div>
          <div className="field">
            <label>Milk Quantity (Litres) *</label>
            <input
              type="number"
              step="0.01"
              min="0"
              required
              className="input input-lg"
              placeholder="e.g. 5.5"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
            />
          </div>
        </div>

        <div className="summary-box">
          <div className="summary-row total" style={{ borderTop: 'none', marginTop: 0, paddingTop: 0 }}>
            <span>Final Calculated Price ({quantity || 0} L × ₹{rate || 0})</span>
            <span>₹{finalAmount.toFixed(2)}</span>
          </div>
        </div>

        <button type="submit" className="btn btn-primary btn-block" disabled={!matchedMember}>
          <FileText size={19} />
          Save Test &amp; Generate 1-Page Slip
        </button>
      </form>
    </div>
  );
}
