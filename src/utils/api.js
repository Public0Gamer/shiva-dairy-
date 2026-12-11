import { DEFAULT_SETTINGS } from './storage';

const SERVER_URL_KEY = 'shiva_dairy_server_url';
const DEFAULT_LAN_SERVER = 'http://10.69.149.34:4000';

const LOCAL_KEYS = {
  MEMBERS: 'shiva_dairy_local_members_v1',
  SLIPS: 'shiva_dairy_local_slips_v1',
  INVOICES: 'shiva_dairy_local_invoices_v1',
  SETTINGS: 'shiva_dairy_local_settings_v1',
};

export function isNativeCapacitor() {
  return typeof window !== 'undefined' && Boolean(window.Capacitor?.isNativePlatform?.());
}

export function getApiBaseUrl() {
  const saved = localStorage.getItem(SERVER_URL_KEY);
  if (saved) return saved.replace(/\/+$/, '');
  if (isNativeCapacitor()) return DEFAULT_LAN_SERVER;
  return '';
}

export function setApiBaseUrl(url) {
  const clean = String(url || '').trim().replace(/\/+$/, '');
  if (clean) {
    localStorage.setItem(SERVER_URL_KEY, clean);
  } else {
    localStorage.removeItem(SERVER_URL_KEY);
  }
}

function readLocal(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeLocal(key, val) {
  localStorage.setItem(key, JSON.stringify(val));
}

function normalizePhone(p) {
  return String(p || '').replace(/\D/g, '').slice(-10);
}

async function tryServer(path, options = {}) {
  const base = getApiBaseUrl();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2500);
  try {
    const res = await fetch(`${base}${path}`, {
      ...options,
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {}),
      },
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new Error(data.error || `Request failed (${res.status})`);
      err.isHttpError = true;
      throw err;
    }
    return data;
  } finally {
    clearTimeout(timer);
  }
}

export const api = {
  getPublicInfo: async () => {
    try {
      const res = await tryServer('/api/public-info');
      if (res.settings) {
        const curr = readLocal(LOCAL_KEYS.SETTINGS, DEFAULT_SETTINGS);
        writeLocal(LOCAL_KEYS.SETTINGS, { ...curr, ...res.settings });
      }
      return res;
    } catch {
      return { settings: readLocal(LOCAL_KEYS.SETTINGS, DEFAULT_SETTINGS) };
    }
  },

  loginOwner: async (phone, pin) => {
    try {
      const res = await tryServer('/api/auth/owner', {
        method: 'POST',
        body: JSON.stringify({ phone, pin }),
      });
      if (res.settings) writeLocal(LOCAL_KEYS.SETTINGS, res.settings);
      return res;
    } catch (err) {
      if (err.isHttpError) throw err;
      // Offline standalone login on phone
      const settings = readLocal(LOCAL_KEYS.SETTINGS, DEFAULT_SETTINGS);
      const phoneOk = !phone || normalizePhone(phone) === normalizePhone(settings.ownerPhone);
      const pinOk = String(pin || '') === String(settings.ownerPin || '1234');
      if (!phoneOk || !pinOk) {
        throw new Error('Galat Owner Phone ya PIN!');
      }
      return { ok: true, role: 'owner', settings, offline: true };
    }
  },

  getOwnerData: async (pin) => {
    try {
      const data = await tryServer('/api/owner/data', {
        headers: { 'x-owner-pin': pin },
      });
      writeLocal(LOCAL_KEYS.MEMBERS, data.members || []);
      writeLocal(LOCAL_KEYS.SLIPS, data.slips || []);
      writeLocal(LOCAL_KEYS.INVOICES, data.invoices || []);
      if (data.settings) writeLocal(LOCAL_KEYS.SETTINGS, data.settings);
      return data;
    } catch (err) {
      if (err.isHttpError) throw err;
      return {
        members: readLocal(LOCAL_KEYS.MEMBERS, []),
        slips: readLocal(LOCAL_KEYS.SLIPS, []),
        invoices: readLocal(LOCAL_KEYS.INVOICES, []),
        settings: readLocal(LOCAL_KEYS.SETTINGS, DEFAULT_SETTINGS),
      };
    }
  },

  addMember: async (pin, member) => {
    const cleanId = String(member.id).trim().toUpperCase();
    const localMembers = readLocal(LOCAL_KEYS.MEMBERS, []);
    if (localMembers.some((m) => m.id.toUpperCase() === cleanId)) {
      throw new Error(`Member ID "${cleanId}" already exists!`);
    }
    const newRecord = {
      id: cleanId,
      name: String(member.name || `Member ${cleanId}`).trim(),
      phone: String(member.phone).trim(),
      createdAt: new Date().toISOString(),
    };

    try {
      const res = await tryServer('/api/owner/members', {
        method: 'POST',
        headers: { 'x-owner-pin': pin },
        body: JSON.stringify(newRecord),
      });
      writeLocal(LOCAL_KEYS.MEMBERS, [...localMembers, res.member]);
      return res;
    } catch (err) {
      if (err.isHttpError) throw err;
      writeLocal(LOCAL_KEYS.MEMBERS, [...localMembers, newRecord]);
      return { member: newRecord };
    }
  },

  deleteMember: async (pin, memberId) => {
    const localMembers = readLocal(LOCAL_KEYS.MEMBERS, []).filter(
      (m) => m.id.toUpperCase() !== String(memberId).toUpperCase()
    );
    writeLocal(LOCAL_KEYS.MEMBERS, localMembers);
    try {
      return await tryServer(`/api/owner/members/${encodeURIComponent(memberId)}`, {
        method: 'DELETE',
        headers: { 'x-owner-pin': pin },
      });
    } catch (err) {
      if (err.isHttpError) throw err;
      return { ok: true };
    }
  },

  addSlip: async (pin, slip) => {
    const cleanMemberId = String(slip.memberId).trim().toUpperCase();
    const localMembers = readLocal(LOCAL_KEYS.MEMBERS, []);
    const member = localMembers.find((m) => m.id.toUpperCase() === cleanMemberId);
    const qty = Number(slip.quantity) || 0;
    const rate = Number(slip.rate) || 0;

    const newSlip = {
      id: slip.id || `${Date.now()}`,
      memberId: cleanMemberId,
      date: slip.date,
      time: slip.time,
      shift: slip.shift,
      fat: Number(slip.fat) || 0,
      snf: Number(slip.snf) || 0,
      rate,
      quantity: qty,
      totalAmount: Number((qty * rate).toFixed(2)),
      source: slip.source || 'Machine',
      createdAt: new Date().toISOString(),
    };

    const localSlips = readLocal(LOCAL_KEYS.SLIPS, []);
    try {
      const res = await tryServer('/api/owner/slips', {
        method: 'POST',
        headers: { 'x-owner-pin': pin },
        body: JSON.stringify(newSlip),
      });
      writeLocal(LOCAL_KEYS.SLIPS, [res.slip, ...localSlips]);
      return res;
    } catch (err) {
      if (err.isHttpError) throw err;
      if (!member) {
        throw new Error(`Member ID "${cleanMemberId}" not found.`);
      }
      writeLocal(LOCAL_KEYS.SLIPS, [newSlip, ...localSlips]);
      return { slip: newSlip, member, autoWa: { sent: false } };
    }
  },

  deleteSlip: async (pin, slipId) => {
    const localSlips = readLocal(LOCAL_KEYS.SLIPS, []).filter((s) => s.id !== slipId);
    writeLocal(LOCAL_KEYS.SLIPS, localSlips);
    try {
      return await tryServer(`/api/owner/slips/${encodeURIComponent(slipId)}`, {
        method: 'DELETE',
        headers: { 'x-owner-pin': pin },
      });
    } catch (err) {
      if (err.isHttpError) throw err;
      return { ok: true };
    }
  },

  saveSettings: async (pin, settings) => {
    writeLocal(LOCAL_KEYS.SETTINGS, settings);
    try {
      return await tryServer('/api/owner/settings', {
        method: 'PUT',
        headers: { 'x-owner-pin': pin },
        body: JSON.stringify(settings),
      });
    } catch (err) {
      if (err.isHttpError) throw err;
      return { settings };
    }
  },

  addInvoice: async (pin, invoice) => {
    const newInv = {
      ...invoice,
      id: invoice.id || `${Date.now()}`,
      createdAt: new Date().toISOString(),
    };
    const localInvs = readLocal(LOCAL_KEYS.INVOICES, []);
    try {
      const res = await tryServer('/api/owner/invoices', {
        method: 'POST',
        headers: { 'x-owner-pin': pin },
        body: JSON.stringify(newInv),
      });
      writeLocal(LOCAL_KEYS.INVOICES, [res.invoice, ...localInvs]);
      return res;
    } catch (err) {
      if (err.isHttpError) throw err;
      writeLocal(LOCAL_KEYS.INVOICES, [newInv, ...localInvs]);
      return { invoice: newInv };
    }
  },
};
