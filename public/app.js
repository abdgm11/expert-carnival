const api = {
  async createUser(name, gender) {
    const res = await fetch('/users', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, gender }) });
    return res.json();
  },
  async requestToken(userId) {
    const res = await fetch(`/verify/request/${userId}`, { method: 'POST' });
    return res.json();
  },
  async verify(userId, token) {
    const res = await fetch(`/verify/${userId}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token }) });
    return res.json();
  },
  async connect(fromUserId, toUserId) {
    const res = await fetch('/connect', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ fromUserId, toUserId }) });
    return res.json();
  },
  async users() {
    const res = await fetch('/users');
    return res.json();
  },
  async connections() {
    const res = await fetch('/connections');
    return res.json();
  },
  async messages(conversationId) {
    const res = await fetch(`/messages/${conversationId}`);
    return res.json();
  },
  async sendMessage(conversationId, fromUserId, text) {
    const res = await fetch('/messages', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ conversationId, fromUserId, text }) });
    return res.json();
  },
};

const el = (id) => document.getElementById(id);
const out = (id, data) => (el(id).textContent = JSON.stringify(data, null, 2));

el('create-btn').addEventListener('click', async () => {
  const name = el('create-name').value.trim();
  const gender = el('create-gender').value;
  if (!name) return;
  const result = await api.createUser(name, gender);
  out('create-out', result);
});

el('request-token-btn').addEventListener('click', async () => {
  const id = el('verify-user-id').value.trim();
  if (!id) return;
  const result = await api.requestToken(id);
  out('verify-out', result);
  if (result && result.token) el('token-input').value = result.token;
});

el('verify-btn').addEventListener('click', async () => {
  const id = el('verify-user-id').value.trim();
  const token = el('token-input').value.trim();
  if (!id || !token) return;
  const result = await api.verify(id, token);
  out('verify-out', result);
});

el('connect-btn').addEventListener('click', async () => {
  const fromId = el('from-id').value.trim();
  const toId = el('to-id').value.trim();
  if (!fromId || !toId) return;
  const result = await api.connect(fromId, toId);
  out('connect-out', result);
});

el('refresh-users').addEventListener('click', async () => {
  const data = await api.users();
  el('users-list').textContent = JSON.stringify(data, null, 2);
});

el('refresh-connections').addEventListener('click', async () => {
  const data = await api.connections();
  el('connections-list').textContent = JSON.stringify(data, null, 2);
});

el('prefill-latest').addEventListener('click', async () => {
  const data = await api.connections();
  if (!Array.isArray(data) || data.length === 0) return;
  const latest = data[data.length - 1];
  if (latest.conversationId) el('msg-conv').value = latest.conversationId;
  if (latest.fromUserId) el('msg-from').value = latest.fromUserId;
  el('messages-list').textContent = '';
  el('msg-out').textContent = '';
});

el('refresh-msgs').addEventListener('click', async () => {
  const cid = el('msg-conv').value.trim();
  if (!cid) return;
  const data = await api.messages(cid);
  el('messages-list').textContent = JSON.stringify(data, null, 2);
});

el('send-msg').addEventListener('click', async () => {
  const cid = el('msg-conv').value.trim();
  const fromId = el('msg-from').value.trim();
  const text = el('msg-text').value.trim();
  if (!cid || !fromId || !text) return;
  const result = await api.sendMessage(cid, fromId, text);
  out('msg-out', result);
});
