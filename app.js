require('dotenv').config();
const express = require('express');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const helmet = require('helmet');
const cors = require('cors');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const app = express();
app.set('trust proxy', 1);
const PORT = process.env.PORT || 3000;
const DATA_FILE = process.env.DATA_PATH ? process.env.DATA_PATH : path.join(__dirname, 'data.json');
const ORIGIN = process.env.ORIGIN || '*';
const WINDOW_MS = Number(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000;
const RATE_MAX = Number(process.env.RATE_LIMIT_MAX) || 200;
const FIRST_MOVE_WINDOW_MS = Number(process.env.FIRST_MOVE_WINDOW_MS) || 24 * 60 * 60 * 1000;

app.use(helmet());
app.use(cors({ origin: ORIGIN === '*' ? true : ORIGIN }));
app.use(morgan('combined'));
app.use(express.json());
const limiter = rateLimit({ windowMs: WINDOW_MS, max: RATE_MAX, standardHeaders: true, legacyHeaders: false });
app.use(limiter);
app.use('/app', express.static(path.join(__dirname, 'public')));

function loadState() {
  try {
    const raw = fs.readFileSync(DATA_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return {
      usersById: parsed.usersById || {},
      connections: parsed.connections || [],
      nextUserId: parsed.nextUserId || 1,
      messagesByConversationId: parsed.messagesByConversationId || {},
    };
  } catch {
    return { usersById: {}, connections: [], nextUserId: 1, messagesByConversationId: {} };
  }
}

function ensureDir(dir) {
  try {
    fs.mkdirSync(dir, { recursive: true });
  } catch {}
}

function saveState(state) {
  const out = JSON.stringify(state, null, 2);
  ensureDir(path.dirname(DATA_FILE));
  fs.writeFileSync(DATA_FILE, out, 'utf8');
}

let state = loadState();

app.get('/', (req, res) => {
  res.json({ ok: true, service: 'match-me', rules: 'Only verified users can connect' });
});

app.get('/users', (req, res) => {
  res.json(Object.values(state.usersById));
});

app.post('/users', (req, res) => {
  const { name, gender } = req.body || {};
  if (!name || typeof name !== 'string' || !name.trim()) {
    return res.status(400).json({ error: 'name is required' });
  }
  const allowed = new Set([undefined, '', 'female', 'male', 'other']);
  const g = typeof gender === 'string' ? gender.trim().toLowerCase() : undefined;
  if (!allowed.has(g)) {
    return res.status(400).json({ error: 'gender must be female, male, or other' });
  }
  const id = String(state.nextUserId++);
  const user = { id, name: name.trim(), isVerified: false, gender: g };
  state.usersById[id] = user;
  saveState(state);
  res.status(201).json(user);
});

app.post('/verify/request/:userId', (req, res) => {
  const { userId } = req.params;
  const user = state.usersById[String(userId)];
  if (!user) {
    return res.status(404).json({ error: 'user not found' });
  }
  const token = crypto.randomBytes(12).toString('hex');
  user.pendingToken = token;
  state.usersById[user.id] = user;
  saveState(state);
  res.json({ id: user.id, token });
});

app.post('/verify/:userId', (req, res) => {
  const { userId } = req.params;
  const { token } = req.body || {};
  const user = state.usersById[String(userId)];
  if (!user) {
    return res.status(404).json({ error: 'user not found' });
  }
  if (!token || token !== user.pendingToken) {
    return res.status(400).json({ error: 'invalid token' });
  }
  user.isVerified = true;
  delete user.pendingToken;
  state.usersById[user.id] = user;
  saveState(state);
  res.json({ id: user.id, isVerified: user.isVerified });
});

app.get('/connections', (req, res) => {
  res.json(state.connections);
});

app.post('/connect', (req, res) => {
  const { fromUserId, toUserId } = req.body || {};
  if (!fromUserId || !toUserId) {
    return res.status(400).json({ error: 'fromUserId and toUserId are required' });
  }
  const from = state.usersById[String(fromUserId)];
  const to = state.usersById[String(toUserId)];
  if (!from || !to) {
    return res.status(404).json({ error: 'one or both users not found' });
  }
  if (!from.isVerified || !to.isVerified) {
    return res.status(403).json({ error: 'connections are allowed only between verified users' });
  }
  const exists = state.connections.find(
    (c) =>
      (c.fromUserId === String(fromUserId) && c.toUserId === String(toUserId)) ||
      (c.fromUserId === String(toUserId) && c.toUserId === String(fromUserId))
  );
  if (exists) {
    return res.status(200).json({ connected: true, message: 'already connected' });
  }
  const a = String(fromUserId);
  const b = String(toUserId);
  const conversationId = [a, b].sort().join('-');
  const connection = {
    fromUserId: String(fromUserId),
    toUserId: String(toUserId),
    createdAt: new Date().toISOString(),
    conversationId,
    status: 'pending',
  };
  state.connections.push(connection);
  if (!state.messagesByConversationId[conversationId]) state.messagesByConversationId[conversationId] = [];
  saveState(state);
  res.status(201).json({ connected: true, connection });
});

app.get('/conversations/:userId', (req, res) => {
  const userId = String(req.params.userId || '');
  const list = state.connections.filter(
    (c) => c.fromUserId === userId || c.toUserId === userId
  );
  res.json(list);
});

app.get('/messages/:conversationId', (req, res) => {
  const cid = String(req.params.conversationId || '');
  const msgs = state.messagesByConversationId[cid] || [];
  res.json(msgs);
});

app.post('/messages', (req, res) => {
  const { conversationId, fromUserId, text } = req.body || {};
  if (!conversationId || !fromUserId || typeof text !== 'string' || !text.trim()) {
    return res.status(400).json({ error: 'conversationId, fromUserId and text are required' });
  }
  const conv = state.connections.find((c) => c.conversationId === String(conversationId));
  if (!conv) {
    return res.status(404).json({ error: 'conversation not found' });
  }
  const now = Date.now();
  const createdTs = new Date(conv.createdAt).getTime();
  const isExpired = conv.status === 'expired' || (!conv.firstMessageAt && now - createdTs > FIRST_MOVE_WINDOW_MS);
  if (isExpired) {
    conv.status = 'expired';
    saveState(state);
    return res.status(403).json({ error: 'conversation expired' });
  }
  const u1 = state.usersById[conv.fromUserId];
  const u2 = state.usersById[conv.toUserId];
  const first = !conv.firstMessageAt;
  if (first) {
    const genders = [u1?.gender, u2?.gender];
    const hasFemale = genders.includes('female');
    const exactlyOneFemale = genders.filter((g) => g === 'female').length === 1;
    if (exactlyOneFemale) {
      const femaleId = u1?.gender === 'female' ? u1.id : u2?.id;
      if (String(fromUserId) !== String(femaleId)) {
        return res.status(403).json({ error: 'first message must be sent by the female' });
      }
    }
    conv.firstMessageAt = new Date().toISOString();
    conv.status = 'active';
  }
  const msg = {
    id: crypto.randomUUID(),
    conversationId: String(conversationId),
    fromUserId: String(fromUserId),
    text: text.trim(),
    sentAt: new Date().toISOString(),
  };
  if (!state.messagesByConversationId[conversationId]) state.messagesByConversationId[conversationId] = [];
  state.messagesByConversationId[conversationId].push(msg);
  saveState(state);
  res.status(201).json(msg);
});
app.use((req, res) => {
  res.status(404).json({ error: 'not found' });
});

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: 'internal server error' });
});

const server = app.listen(PORT, () => {
  console.log(`match-me server listening on http://localhost:${PORT}`);
});

function shutdown() {
  server.close(() => {
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
