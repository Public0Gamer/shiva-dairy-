import express from 'express';
import cors from 'cors';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 4000;

app.use(cors());
app.use(express.json({ limit: '5mb' }));

// Initialize SQLite database
const dbPath = path.join(__dirname, 'shiva_dairy.db');
const db = new DatabaseSync(dbPath);

db.exec(`
  CREATE TABLE IF NOT EXISTS settings (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    data TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS members (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    phone TEXT NOT NULL,
    createdAt TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS test_slips (
    id TEXT PRIMARY KEY,
    memberId TEXT NOT NULL,
    date TEXT NOT NULL,
    time TEXT NOT NULL,
    shift TEXT NOT NULL,
    fat REAL NOT NULL,
    snf REAL NOT NULL,
    rate REAL NOT NULL,
    quantity REAL NOT NULL,
    totalAmount REAL NOT NULL,
    source TEXT DEFAULT 'Machine',
    createdAt TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS invoices (
    id TEXT PRIMARY KEY,
    invoiceNo TEXT NOT NULL,
    memberId TEXT NOT NULL,
    fromDate TEXT NOT NULL,
    toDate TEXT NOT NULL,
    totalLitres REAL DEFAULT 0,
    milkAmount REAL DEFAULT 0,
    pendingAmount REAL DEFAULT 0,
    advanceAmount REAL DEFAULT 0,
    otherAdjustment REAL DEFAULT 0,
    otherNote TEXT DEFAULT '',
    netPayable REAL DEFAULT 0,
    paidNow REAL DEFAULT 0,
    notes TEXT DEFAULT '',
    createdAt TEXT NOT NULL
  );
`);

const DEFAULT_SETTINGS = {
  dairyName: 'Shiva Dairy Asalatganj',
  ownerPhone: '9120523867',
  ownerPin: '1234',
  address: 'Asalatganj, Rasulabad, Kanpur Dehat',
  whatsappWebhookUrl: '',
  whatsappApiToken: '',
};

function getSettings() {
  const row = db.prepare('SELECT data FROM settings WHERE id = 1').get();
  if (!row) {
    db.prepare('INSERT INTO settings (id, data) VALUES (1, ?)').run(JSON.stringify(DEFAULT_SETTINGS));
    return DEFAULT_SETTINGS;
  }
  return { ...DEFAULT_SETTINGS, ...JSON.parse(row.data) };
}

function saveSettings(newSettings) {
  const merged = { ...DEFAULT_SETTINGS, ...newSettings };
  db.prepare('INSERT OR REPLACE INTO settings (id, data) VALUES (1, ?)').run(JSON.stringify(merged));
  return merged;
}

getSettings();

function normalizePhone(p) {
  return String(p || '').replace(/\D/g, '').slice(-10);
}

function getPublicSettings(settings) {
  const { ownerPin, whatsappApiToken, whatsappWebhookUrl, ...rest } = settings;
  return rest;
}

function requireOwner(req, res, next) {
  const pin = req.headers['x-owner-pin'];
  const settings = getSettings();
  if (!pin || String(pin) !== String(settings.ownerPin)) {
    return res.status(401).json({ error: 'Unauthorized: Invalid Owner PIN' });
  }
  next();
}

async function triggerAutoWhatsApp(settings, member, slip) {
  if (!settings.whatsappWebhookUrl) return { sent: false, reason: 'not_configured' };
  try {
    const cleanPhone = normalizePhone(member.phone);
    const message =
      `*${settings.dairyName}*\n` +
      `Milk Test Slip (ID: ${member.id})\n` +
      `Name: ${member.name}\n` +
      `Date: ${slip.date} | ${slip.time} (${slip.shift})\n` +
      `Qty: ${Number(slip.quantity).toFixed(2)} L\n` +
      `FAT: ${Number(slip.fat).toFixed(1)}% | SNF: ${Number(slip.snf).toFixed(1)}%\n` +
      `Rate: Rs. ${Number(slip.rate).toFixed(2)}/L\n` +
      `*Total Amount: Rs. ${Number(slip.totalAmount).toFixed(2)}*\n\n` +
      `🙏 Shiva Dairy – Asalatganj की ओर से धन्यवाद! आपका आज का दूध बिल प्रस्तुत है। शुद्धता और बेहतर सेवा हमारा संकल्प है। आपका विश्वास हमारी पहचान है। 🥛`;

    const resp = await fetch(settings.whatsappWebhookUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(settings.whatsappApiToken ? { Authorization: `Bearer ${settings.whatsappApiToken}` } : {}),
      },
      body: JSON.stringify({
        phone: `91${cleanPhone}`,
        message,
        slip,
        member,
      }),
    });
    return { sent: resp.ok, status: resp.status };
  } catch (err) {
    return { sent: false, reason: err.message };
  }
}

// --- PUBLIC & AUTH ROUTES ---
app.get('/api/public-info', (req, res) => {
  res.json({ settings: getPublicSettings(getSettings()) });
});

app.post('/api/auth/owner', (req, res) => {
  const { phone, pin } = req.body || {};
  const settings = getSettings();
  const phoneOk = !phone || normalizePhone(phone) === normalizePhone(settings.ownerPhone);
  const pinOk = String(pin || '') === String(settings.ownerPin);
  if (!phoneOk || !pinOk) {
    return res.status(401).json({ error: 'Galat Owner Phone ya PIN!' });
  }
  res.json({ ok: true, role: 'owner', settings });
});

app.post('/api/auth/member', (req, res) => {
  const { memberId, phone } = req.body || {};
  const qId = String(memberId || '').trim().toUpperCase();
  const qPhone = normalizePhone(phone);

  if (!qId || !qPhone) {
    return res.status(400).json({ error: 'Member ID aur Mobile Number dono daalein.' });
  }

  const allMembers = db.prepare('SELECT * FROM members').all();
  const member = allMembers.find(
    (m) => m.id.toUpperCase() === qId && normalizePhone(m.phone) === qPhone
  );

  if (!member) {
    return res.status(401).json({ error: 'Member ID ya Mobile Number match nahi hua!' });
  }

  const slips = db
    .prepare('SELECT * FROM test_slips WHERE memberId = ? ORDER BY date DESC, createdAt DESC')
    .all(member.id);

  res.json({
    ok: true,
    role: 'member',
    member,
    slips,
    settings: getPublicSettings(getSettings()),
  });
});

app.get('/api/member/:id/sync', (req, res) => {
  const qId = String(req.params.id || '').trim().toUpperCase();
  const qPhone = normalizePhone(req.query.phone);
  const member = db.prepare('SELECT * FROM members WHERE UPPER(id) = ?').get(qId);

  if (!member || normalizePhone(member.phone) !== qPhone) {
    return res.status(401).json({ error: 'Session invalid' });
  }

  const slips = db
    .prepare('SELECT * FROM test_slips WHERE memberId = ? ORDER BY date DESC, createdAt DESC')
    .all(member.id);

  res.json({
    member,
    slips,
    settings: getPublicSettings(getSettings()),
    syncedAt: new Date().toISOString(),
  });
});

// --- OWNER ROUTES ---
app.get('/api/owner/data', requireOwner, (req, res) => {
  const members = db.prepare('SELECT * FROM members ORDER BY id ASC').all();
  const slips = db.prepare('SELECT * FROM test_slips ORDER BY date DESC, createdAt DESC').all();
  const invoices = db.prepare('SELECT * FROM invoices ORDER BY createdAt DESC').all();
  const settings = getSettings();
  res.json({ members, slips, invoices, settings });
});

app.post('/api/owner/invoices', requireOwner, (req, res) => {
  const inv = req.body || {};
  if (!inv.memberId || !inv.fromDate || !inv.toDate) {
    return res.status(400).json({ error: 'memberId, fromDate, and toDate are required.' });
  }
  const record = {
    id: inv.id || `${Date.now()}`,
    invoiceNo: inv.invoiceNo || `INV-${String(Date.now()).slice(-6)}`,
    memberId: String(inv.memberId).trim().toUpperCase(),
    fromDate: inv.fromDate,
    toDate: inv.toDate,
    totalLitres: Number(inv.totalLitres) || 0,
    milkAmount: Number(inv.milkAmount) || 0,
    pendingAmount: Number(inv.pendingAmount) || 0,
    advanceAmount: Number(inv.advanceAmount) || 0,
    otherAdjustment: Number(inv.otherAdjustment) || 0,
    otherNote: String(inv.otherNote || '').trim(),
    netPayable: Number(inv.netPayable) || 0,
    paidNow: Number(inv.paidNow) || 0,
    notes: String(inv.notes || '').trim(),
    createdAt: new Date().toISOString(),
  };

  db.prepare(`
    INSERT INTO invoices (
      id, invoiceNo, memberId, fromDate, toDate, totalLitres, milkAmount,
      pendingAmount, advanceAmount, otherAdjustment, otherNote, netPayable, paidNow, notes, createdAt
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    record.id,
    record.invoiceNo,
    record.memberId,
    record.fromDate,
    record.toDate,
    record.totalLitres,
    record.milkAmount,
    record.pendingAmount,
    record.advanceAmount,
    record.otherAdjustment,
    record.otherNote,
    record.netPayable,
    record.paidNow,
    record.notes,
    record.createdAt
  );

  res.json({ invoice: record });
});

app.post('/api/owner/members', requireOwner, (req, res) => {
  const m = req.body || {};
  if (!m.id || !m.phone) {
    return res.status(400).json({ error: 'Member ID and Mobile Number are required.' });
  }
  const cleanId = String(m.id).trim().toUpperCase();
  const exists = db.prepare('SELECT id FROM members WHERE UPPER(id) = ?').get(cleanId);
  if (exists) {
    return res.status(409).json({ error: `Member ID "${cleanId}" already exists!` });
  }
  const record = {
    id: cleanId,
    name: String(m.name || `Member ${cleanId}`).trim(),
    phone: String(m.phone).trim(),
    createdAt: new Date().toISOString(),
  };
  db.prepare('INSERT INTO members (id, name, phone, createdAt) VALUES (?, ?, ?, ?)').run(
    record.id,
    record.name,
    record.phone,
    record.createdAt
  );
  res.json({ member: record });
});

app.delete('/api/owner/members/:id', requireOwner, (req, res) => {
  const id = String(req.params.id).trim().toUpperCase();
  db.prepare('DELETE FROM members WHERE UPPER(id) = ?').run(id);
  res.json({ ok: true });
});

app.post('/api/owner/slips', requireOwner, async (req, res) => {
  const s = req.body || {};
  if (!s.memberId || !s.date) {
    return res.status(400).json({ error: 'memberId and date are required.' });
  }

  const cleanMemberId = String(s.memberId).trim().toUpperCase();
  const member = db.prepare('SELECT * FROM members WHERE UPPER(id) = ?').get(cleanMemberId);
  if (!member) {
    return res.status(404).json({ error: `Member ID "${cleanMemberId}" not found. Save their number once.` });
  }

  const qty = Number(s.quantity) || 0;
  const rate = Number(s.rate) || 0;
  const totalAmount = Number((qty * rate).toFixed(2));

  const record = {
    id: s.id || `${Date.now()}`,
    memberId: cleanMemberId,
    date: s.date,
    time: s.time || new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true }),
    shift: s.shift || 'Morning',
    fat: Number(s.fat) || 0,
    snf: Number(s.snf) || 0,
    rate,
    quantity: qty,
    totalAmount,
    source: s.source || 'Machine',
    createdAt: new Date().toISOString(),
  };

  db.prepare(`
    INSERT INTO test_slips (
      id, memberId, date, time, shift, fat, snf, rate, quantity, totalAmount, source, createdAt
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    record.id,
    record.memberId,
    record.date,
    record.time,
    record.shift,
    record.fat,
    record.snf,
    record.rate,
    record.quantity,
    record.totalAmount,
    record.source,
    record.createdAt
  );

  const settings = getSettings();
  const autoWa = await triggerAutoWhatsApp(settings, member, record);

  res.json({ slip: record, member, autoWa });
});

app.delete('/api/owner/slips/:id', requireOwner, (req, res) => {
  db.prepare('DELETE FROM test_slips WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

app.put('/api/owner/settings', requireOwner, (req, res) => {
  const updated = saveSettings(req.body || {});
  res.json({ settings: updated });
});

// Serve built frontend
const distDir = path.join(__dirname, '..', 'dist');
app.use(express.static(distDir));
app.get('/{*splat}', (req, res, next) => {
  if (req.path.startsWith('/api')) return next();
  res.sendFile(path.join(distDir, 'index.html'), (err) => {
    if (err) res.status(404).send('Run npm run build first.');
  });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Shiva Dairy Asalatganj API running on http://localhost:${PORT}`);
});
