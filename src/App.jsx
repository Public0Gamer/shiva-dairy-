import React, { useEffect, useMemo, useState } from 'react';
import {
  FileText,
  Users,
  CalendarDays,
  Settings,
  IndianRupee,
  Droplets,
  LogOut,
  MapPin,
  Receipt,
} from 'lucide-react';
import { DEFAULT_SETTINGS, getTodayISO } from './utils/storage';
import { api } from './utils/api';
import DailyBillingTab from './components/DailyBillingTab';
import CustomersTab from './components/CustomersTab';
import HistoryTab from './components/HistoryTab';
import CycleInvoiceTab from './components/CycleInvoiceTab';
import SettingsTab from './components/SettingsTab';
import BillModal from './components/BillModal';
import LoginScreen from './components/LoginScreen';
import DairyLogo from './components/DairyLogo';

const SESSION_KEY = 'shiva_dairy_owner_session_v4';

export default function App() {
  const [session, setSession] = useState(() => {
    try {
      const raw = sessionStorage.getItem(SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });

  const [publicSettings, setPublicSettings] = useState(DEFAULT_SETTINGS);
  const [activeTab, setActiveTab] = useState('test');
  const [members, setMembers] = useState([]);
  const [slips, setSlips] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [slipModalData, setSlipModalData] = useState(null);
  const [toast, setToast] = useState('');

  const notify = (msg) => {
    setToast(msg);
    setTimeout(() => {
      setToast((curr) => (curr === msg ? '' : curr));
    }, 3500);
  };

  useEffect(() => {
    api
      .getPublicInfo()
      .then((res) => {
        if (res.settings) setPublicSettings(res.settings);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!session) return;
    api
      .getOwnerData(session.pin)
      .then((data) => {
        setMembers(data.members || []);
        setSlips(data.slips || []);
        setInvoices(data.invoices || []);
        setSettings(data.settings || DEFAULT_SETTINGS);
      })
      .catch(() => {
        sessionStorage.removeItem(SESSION_KEY);
        setSession(null);
      });
  }, [session]);

  const handleOwnerLogin = ({ pin, settings: ownerSettings }) => {
    const sess = { role: 'owner', pin };
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(sess));
    setSettings(ownerSettings);
    setSession(sess);
  };

  const handleLogout = () => {
    sessionStorage.removeItem(SESSION_KEY);
    setSession(null);
    setMembers([]);
    setSlips([]);
    setInvoices([]);
  };

  const todayISO = getTodayISO();

  const stats = useMemo(() => {
    const todaySlips = slips.filter((s) => s.date === todayISO);
    const todayMilk = todaySlips.reduce((sum, s) => sum + Number(s.quantity || 0), 0);
    const todayPayout = todaySlips.reduce((sum, s) => sum + Number(s.totalAmount || 0), 0);
    const avgFat = todaySlips.length
      ? todaySlips.reduce((sum, s) => sum + Number(s.fat || 0), 0) / todaySlips.length
      : 0;
    return { todayMilk, todayPayout, avgFat, todayCount: todaySlips.length };
  }, [slips, todayISO]);

  if (!session) {
    return (
      <LoginScreen
        publicSettings={publicSettings}
        onOwnerLogin={handleOwnerLogin}
      />
    );
  }

  const handleAddMember = async (newMember) => {
    try {
      const { member } = await api.addMember(session.pin, newMember);
      setMembers((prev) => [...prev, member]);
      notify(`Member ID ${member.id} saved!`);
      return member;
    } catch (err) {
      notify(err.message);
      return null;
    }
  };

  const handleDeleteMember = async (memberId) => {
    try {
      await api.deleteMember(session.pin, memberId);
      setMembers((prev) => prev.filter((m) => m.id !== memberId));
      notify(`Member ${memberId} removed.`);
    } catch (err) {
      notify(err.message);
    }
  };

  const handleSaveSlip = async (slipPayload) => {
    try {
      const { slip, member, autoWa } = await api.addSlip(session.pin, slipPayload);
      setSlips((prev) => [slip, ...prev]);
      setSlipModalData({ slip, member, autoWa });
      notify(`Test slip saved for ID ${member.id}!`);
    } catch (err) {
      notify(err.message);
    }
  };

  const handleDeleteSlip = async (slipId) => {
    try {
      await api.deleteSlip(session.pin, slipId);
      setSlips((prev) => prev.filter((s) => s.id !== slipId));
      notify('Slip deleted.');
    } catch (err) {
      notify(err.message);
    }
  };

  const handleSaveSettings = async (newSettings) => {
    try {
      const { settings: saved } = await api.saveSettings(session.pin, newSettings);
      setSettings(saved);
      setPublicSettings(saved);
      if (saved.ownerPin && saved.ownerPin !== session.pin) {
        const updatedSess = { ...session, pin: saved.ownerPin };
        sessionStorage.setItem(SESSION_KEY, JSON.stringify(updatedSess));
        setSession(updatedSess);
      }
    } catch (err) {
      notify(err.message);
    }
  };

  const handleSaveInvoice = async (invoicePayload) => {
    try {
      const { invoice } = await api.addInvoice(session.pin, invoicePayload);
      setInvoices((prev) => [invoice, ...prev]);
      notify(`10-Day Invoice ${invoice.invoiceNo} saved!`);
    } catch (err) {
      notify(err.message);
    }
  };

  const navItems = [
    { id: 'test', label: 'Milk Test', icon: FileText },
    { id: 'cycle', label: '10-Day Bill', icon: Receipt },
    { id: 'members', label: 'Members', icon: Users },
    { id: 'register', label: 'Register', icon: CalendarDays },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand">
            <DairyLogo size={44} />
            <div>
              <h1>{settings.dairyName}</h1>
              <p style={{ display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
                <MapPin size={12} /> {settings.address} · {settings.ownerPhone}
              </p>
            </div>
          </div>

          <nav className="desktop-nav">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  className={`nav-pill ${activeTab === item.id ? 'active' : ''}`}
                  onClick={() => setActiveTab(item.id)}
                >
                  <Icon size={15} />
                  {item.label}
                </button>
              );
            })}
            <button className="nav-pill" onClick={handleLogout}>
              <LogOut size={15} />
              Logout
            </button>
          </nav>
        </div>
      </header>

      <main className="main-content">
        <div className="stats-grid">
          <div className="stat-card">
            <div className="stat-label">
              Today&apos;s Milk <Droplets size={14} color="var(--primary)" />
            </div>
            <div className="stat-value">{stats.todayMilk.toFixed(1)} L</div>
            <div className="stat-sub">{stats.todayCount} Samples Tested</div>
          </div>
          <div className="stat-card">
            <div className="stat-label">
              Today&apos;s Payout <IndianRupee size={14} color="var(--success)" />
            </div>
            <div className="stat-value" style={{ color: 'var(--success)' }}>
              ₹{stats.todayPayout.toFixed(0)}
            </div>
            <div className="stat-sub">Auto-calculated</div>
          </div>
          <div className="stat-card">
            <div className="stat-label">Avg FAT Today</div>
            <div className="stat-value">{stats.avgFat.toFixed(1)} %</div>
            <div className="stat-sub">Machine Average</div>
          </div>
          <div className="stat-card">
            <div className="stat-label">Total Members</div>
            <div className="stat-value">{members.length}</div>
            <div className="stat-sub">Active IDs</div>
          </div>
        </div>

        {activeTab === 'test' && (
          <DailyBillingTab
            members={members}
            onAddMember={handleAddMember}
            onSaveSlip={handleSaveSlip}
          />
        )}

        {activeTab === 'cycle' && (
          <CycleInvoiceTab
            members={members}
            slips={slips}
            invoices={invoices}
            settings={settings}
            onSaveInvoice={handleSaveInvoice}
            onNotify={notify}
          />
        )}

        {activeTab === 'members' && (
          <CustomersTab
            members={members}
            slips={slips}
            settings={settings}
            onAddMember={handleAddMember}
            onDeleteMember={handleDeleteMember}
            onNotify={notify}
          />
        )}

        {activeTab === 'register' && (
          <HistoryTab
            members={members}
            slips={slips}
            settings={settings}
            onDeleteSlip={handleDeleteSlip}
            onNotify={notify}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsTab
            settings={settings}
            onSaveSettings={handleSaveSettings}
            onNotify={notify}
          />
        )}
      </main>

      <nav className="bottom-nav">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              className={`bottom-nav-btn ${activeTab === item.id ? 'active' : ''}`}
              onClick={() => setActiveTab(item.id)}
            >
              <Icon size={20} />
              <span>{item.label}</span>
            </button>
          );
        })}
        <button className="bottom-nav-btn" onClick={handleLogout}>
          <LogOut size={20} />
          <span>Logout</span>
        </button>
      </nav>

      <BillModal
        slipData={slipModalData}
        settings={settings}
        onClose={() => setSlipModalData(null)}
        onNotify={notify}
      />

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
