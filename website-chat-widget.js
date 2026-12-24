(() => {
  if (window.__kanakkWebsiteChatLoaded) return;
  window.__kanakkWebsiteChatLoaded = true;

  const API = 'https://kanakk-api.onrender.com/api/v1/website-chat/public';
  const REALTIME = 'wss://kanakk-api.onrender.com/api/v1/website-chat/realtime';
  const host = document.createElement('div');
  host.id = 'kanakk-website-chat';
  document.body.appendChild(host);
  const shadow = host.attachShadow({ mode: 'closed' });

  const style = document.createElement('style');
  style.textContent = `
    :host{all:initial;font-family:Inter,ui-sans-serif,system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;color:#17251d}
    *{box-sizing:border-box}
    .launcher{position:fixed;right:24px;bottom:24px;z-index:2147483000;width:60px;height:60px;border:0;border-radius:50%;background:#163d2b;color:#fff;box-shadow:0 12px 35px #10291e40;display:grid;place-items:center;cursor:pointer;font-size:25px}
    .panel{position:fixed;right:24px;bottom:96px;z-index:2147483000;width:min(380px,calc(100vw - 28px));height:min(560px,calc(100vh - 125px));background:#fff;border:1px solid #dce6df;border-radius:20px;box-shadow:0 22px 70px #10291e30;display:none;overflow:hidden}
    .panel.open{display:flex;flex-direction:column}
    .head{padding:17px 18px;background:#163d2b;color:white;display:flex;align-items:center;gap:12px}
    .avatar{width:38px;height:38px;border-radius:12px;background:#ffffff20;display:grid;place-items:center;font-weight:800}
    .headcopy{min-width:0;flex:1}.headcopy b{display:block;font-size:14px}.headcopy span{display:block;font-size:11px;opacity:.78;margin-top:3px}.headcopy span[hidden]{display:none}
    .close{border:0;background:transparent;color:white;font-size:24px;cursor:pointer;padding:2px 6px}
    .messages{padding:16px;flex:1;overflow:auto;background:#f7faf8;display:flex;flex-direction:column;gap:10px}
    .msg{max-width:86%;padding:10px 12px;border-radius:14px;font-size:13px;line-height:1.5;white-space:pre-wrap;overflow-wrap:anywhere}
    .bot{align-self:flex-start;background:white;border:1px solid #e4ebe6;border-bottom-left-radius:5px}
    .user{align-self:flex-end;background:#e2f2e7;border-bottom-right-radius:5px}
    .sender{font-size:10px;font-weight:700;color:#52675a;margin-bottom:3px}
    .status{font-size:11px;color:#64756a;text-align:center;padding:4px}
    .form{padding:12px;border-top:1px solid #e5ece7;display:flex;gap:8px;background:#fff}
    .entry{min-width:0;flex:1;border:1px solid #d7e2da;border-radius:12px;padding:11px 12px;font:inherit;font-size:13px;outline:none}
    .entry:focus{border-color:#397b56;box-shadow:0 0 0 3px #397b5618}
    .send{border:0;border-radius:12px;background:#163d2b;color:#fff;padding:0 16px;font-size:13px;font-weight:700;cursor:pointer}
    .send:disabled,.entry:disabled{opacity:.55;cursor:not-allowed}
    .foot{font-size:10px;color:#829087;text-align:center;padding:0 12px 10px;background:#fff}
    @media(max-width:480px){.launcher{right:16px;bottom:16px}.panel{right:10px;bottom:86px;width:calc(100vw - 20px);height:min(590px,calc(100vh - 108px))}}
  `;
  shadow.appendChild(style);

  const launcher = document.createElement('button');
  launcher.className = 'launcher';
  launcher.type = 'button';
  launcher.setAttribute('aria-label', 'Chat with KANAKK');
  launcher.textContent = '✦';

  const panel = document.createElement('section');
  panel.className = 'panel';
  panel.setAttribute('aria-label', 'KANAKK website chat');
  panel.innerHTML = `
    <div class="head">
      <div class="avatar">K</div>
      <div class="headcopy"><b>KANAKK Support</b><span class="presence">Chat with our team</span><span class="assignment" hidden></span><span class="responder" hidden></span></div>
      <button class="close" type="button" aria-label="Close chat">×</button>
    </div>
    <div class="messages" aria-live="polite"><div class="msg bot">Hello! How can our team help you today?</div></div>
    <form class="form"><button class="send attach" type="button" aria-label="Attach a file">＋</button><input class="entry" maxlength="1200" autocomplete="off" placeholder="Type your message…" aria-label="Your message"><button class="send" type="submit">Send</button><input class="file" type="file" hidden accept=".pdf,.png,.jpg,.jpeg,.txt,.docx,.xlsx,application/pdf,image/png,image/jpeg,text/plain,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"></form>
    <div class="foot">Messages go directly to the KANAKK support team. PDF and other files up to 5 MB are supported.</div>
  `;
  shadow.appendChild(panel);
  shadow.appendChild(launcher);

  const messages = panel.querySelector('.messages');
  const form = panel.querySelector('.form');
  const input = panel.querySelector('.entry');
  const send = panel.querySelector('button[type="submit"]');
  const attach = panel.querySelector('.attach');
  const fileInput = panel.querySelector('.file');
  const presence = panel.querySelector('.presence');
  const assignmentLabel = panel.querySelector('.assignment');
  const responderLabel = panel.querySelector('.responder');
  const STORAGE_KEY = 'kanakk-website-chat-v1';
  const SESSION_TTL = 60 * 60 * 1000;
  let sessionId = null;
  let conversationId = null;
  let history = [];
  let pending = null;
  let socket = null;
  let agentOnline = false;
  let assignedAgent = null;
  let assignmentKnown = false;
  let liveStatus = null;
  let statusText = '';
  let busy = false;
  let conversationCreated = false;
  let lastActivity = 0;
  let reconnectTimer = null;

  try {
    const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY) || 'null');
    if (saved && typeof saved.sessionId === 'string' && Date.now() - saved.lastActivity < SESSION_TTL) {
      sessionId = saved.sessionId;
      conversationId = saved.conversationId || null;
      conversationCreated = Boolean(conversationId);
      history = Array.isArray(saved.messages) ? saved.messages : [];
      pending = saved.pending || null;
      assignedAgent = saved.assignedAgent || null;
      assignmentKnown = saved.assignmentKnown === true;
      lastActivity = saved.lastActivity;
    }
  } catch { /* Storage is optional. */ }

  function save() {
    if (!sessionId || !lastActivity) return;
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify({
        sessionId, conversationId, messages: history, pending, lastActivity, assignedAgent, assignmentKnown,
      }));
    } catch { /* Chat continues in memory when storage is unavailable. */ }
  }

  function updateIdentityLabels() {
    assignmentLabel.hidden = !assignmentKnown;
    assignmentLabel.textContent = assignedAgent
      ? 'Assigned to ' + assignedAgent.name + ' · AI' + (assignedAgent.autoReplyEnabled ? '' : ' · Replies paused')
      : 'No AI agent assigned';
    const last = history.slice().reverse().find(item =>
      item.direction === 'ai' || item.direction === 'agent' || item.senderType === 'ai_agent' || item.senderType === 'agent');
    responderLabel.hidden = !last;
    if (last) {
      const ai = last.direction === 'ai' || last.senderType === 'ai_agent';
      responderLabel.textContent = 'Last reply · ' + (last.senderName || (ai ? 'SIRAH agent' : 'KANAKK team')) + (ai ? ' · AI' : ' · Team');
    }
  }

  function applyAssignment(value) {
    assignedAgent = value && typeof value.name === 'string' ? value : null;
    assignmentKnown = true;
    updateIdentityLabels();
    save();
  }

  function waitStatus(text) {
    statusText = text || '';
    if (!statusText) {
      if (liveStatus) liveStatus.remove();
      liveStatus = null;
      return;
    }
    if (!liveStatus) { liveStatus = document.createElement('div'); liveStatus.className = 'status'; messages.appendChild(liveStatus); }
    liveStatus.textContent = statusText;
    messages.scrollTop = messages.scrollHeight;
  }

  function renderMessages() {
    messages.replaceChildren();
    liveStatus = null;
    const welcome = document.createElement('div');
    welcome.className = 'msg bot';
    welcome.textContent = 'Hello! How can our team help you today?';
    messages.appendChild(welcome);
    const ordered = history.slice().sort((a, b) =>
      (Date.parse(a.createdAt || '') || 0) - (Date.parse(b.createdAt || '') || 0) ||
      String(a.id || '').localeCompare(String(b.id || '')));
    for (const message of ordered) {
      const visitor = message.senderType === 'visitor' || message.direction === 'visitor';
      const ai = message.senderType === 'ai_agent' || message.direction === 'ai';
      const item = document.createElement('div');
      item.className = 'msg ' + (visitor ? 'user' : 'bot');
      if (!visitor) {
        const sender = document.createElement('div');
        sender.className = 'sender';
        sender.textContent = ai ? (message.senderName || 'SIRAH agent') + ' · AI' : (message.senderName || 'KANAKK team') + ' · Team';
        item.appendChild(sender);
      }
      const text = document.createElement('span');
      text.textContent = message.text || '';
      item.appendChild(text);
      if (message.attachment && message.attachment.downloadUrl) {
        const link = document.createElement('a');
        link.href = 'https://kanakk-api.onrender.com' + message.attachment.downloadUrl;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.textContent = message.attachment.name || 'Open attachment';
        link.style.display = 'block';
        link.style.marginTop = '7px';
        link.style.color = '#17623a';
        link.style.textDecoration = 'underline';
        item.appendChild(link);
      }
      messages.appendChild(item);
    }
    updateIdentityLabels();
    waitStatus(statusText);
    messages.scrollTop = messages.scrollHeight;
  }

  function remember(message) {
    if (!message || typeof message.id !== 'string') return;
    if (message.conversationId && conversationId && message.conversationId !== conversationId) return;
    if (message.conversationId && !conversationId) conversationId = message.conversationId;
    const index = history.findIndex(item => item.id === message.id);
    if (index >= 0) history[index] = message;
    else history.push(message);
    lastActivity = Date.now();
    if (message.direction === 'ai' || message.direction === 'agent' || message.senderType === 'ai_agent') waitStatus('');
    save();
    renderMessages();
  }

  function connectRealtime() {
    if (!sessionId) sessionId = crypto.randomUUID();
    if (socket && (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING)) return;
    const current = new WebSocket(REALTIME + '?sessionId=' + encodeURIComponent(sessionId));
    socket = current;
    current.addEventListener('message', (event) => {
      if (socket !== current) return;
      let packet; try { packet = JSON.parse(String(event.data)); } catch { return; }
      if (packet.type === 'assignment.updated' &&
          (!conversationId || !packet.data?.conversationId || packet.data.conversationId === conversationId)) {
        applyAssignment(packet.data?.assignedAgent || null);
      }
      if (packet.type === 'agent.presence') {
        agentOnline = packet.data?.online === true;
        presence.textContent = agentOnline ? 'A KANAKK team member is online' : 'Ask us about KANAKK';
      }
      if (packet.type === 'typing.updated' && packet.data?.role === 'agent') {
        waitStatus(packet.data.typing ? (packet.data.senderName || 'KANAKK team') + ' is typing…' : '');
      }
      if (packet.type === 'message.created') remember(packet.data);
      if (packet.type === 'conversation.updated' && Array.isArray(packet.data?.messages)) packet.data.messages.forEach(remember);
    });
    current.addEventListener('close', () => {
      if (socket !== current) return;
      socket = null;
      agentOnline = false;
      presence.textContent = 'Ask us about KANAKK';
      if (panel.classList.contains('open')) {
        clearTimeout(reconnectTimer);
        reconnectTimer = setTimeout(connectRealtime, 1500);
      }
    });
  }

  function closeChat() {
    panel.classList.remove('open');
    clearTimeout(reconnectTimer);
    const current = socket;
    socket = null;
    if (current) current.close();
    agentOnline = false;
    save();
  }

  launcher.addEventListener('click', () => {
    panel.classList.toggle('open');
    if (panel.classList.contains('open')) {
      connectRealtime();
      renderMessages();
      input.focus();
      if (pending && !busy) void submitPending();
    } else closeChat();
  });
  panel.querySelector('.close').addEventListener('click', closeChat);
  attach.addEventListener('click', () => {
    if (sessionId && conversationCreated) fileInput.click();
    else waitStatus('Send your first message before attaching a file.');
  });
  fileInput.addEventListener('change', async () => {
    const file = fileInput.files && fileInput.files[0];
    fileInput.value = '';
    if (!file || !sessionId || !conversationCreated || busy) return;
    busy = true; attach.disabled = true;
    try {
      const formData = new FormData(); formData.append('file', file);
      const response = await fetch(API + '/conversations/' + encodeURIComponent(sessionId) + '/attachments', { method: 'POST', body: formData });
      const payload = await response.json().catch(() => null);
      if (!response.ok || !payload?.data?.message) throw new Error('File upload failed.');
      remember(payload.data.message);
    } catch (error) { waitStatus(error instanceof Error ? error.message : 'File upload failed.'); }
    finally { busy = false; attach.disabled = false; }
  });
  input.addEventListener('input', () => {
    if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ type: input.value.trim() ? 'typing.start' : 'typing.stop' }));
  });

  async function submitPending() {
    if (!pending || busy) return;
    const outgoing = pending;
    busy = true; input.disabled = true; send.disabled = true;
    if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ type: 'typing.stop' }));
    waitStatus('Waiting for a reply…');
    try {
      if (!sessionId) sessionId = crypto.randomUUID();
      connectRealtime();
      const url = conversationCreated
        ? API + '/conversations/' + encodeURIComponent(sessionId) + '/messages'
        : API + '/conversations';
      const body = conversationCreated
        ? { text: outgoing.text, messageId: outgoing.id }
        : { sessionId, message: outgoing.text, messageId: outgoing.id, sourceUrl: window.location.origin + window.location.pathname };
      const response = await fetch(url, {
        method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(body),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok || !payload?.data) throw new Error('Your message could not be confirmed. Please retry.');
      const data = payload.data;
      if (data.conversationId) conversationId = data.conversationId;
      if (Object.prototype.hasOwnProperty.call(data, 'assignedAgent')) applyAssignment(data.assignedAgent);
      if (!data.message) throw new Error('Your message could not be confirmed. Please retry.');
      conversationCreated = true;
      remember(data.message);
      if (data.aiMessage) remember(data.aiMessage);
      pending = null;
      save();
      const replied = data.aiMessage || history.some(item => item.replyToMessageId === outgoing.id);
      waitStatus(replied ? '' : 'Message sent. The team can reply here.');
    } catch (error) {
      input.value = outgoing.text;
      waitStatus(error instanceof Error ? error.message : 'Please retry your message.');
      save();
    } finally {
      busy = false; input.disabled = false; send.disabled = false; input.focus();
    }
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const text = input.value.trim();
    if (!text || busy) return;
    if (pending && pending.text !== text) {
      input.value = pending.text;
      waitStatus('Please retry the previous message first.');
      return;
    }
    if (!sessionId) sessionId = crypto.randomUUID();
    if (!pending) {
      pending = { id: crypto.randomUUID(), text };
      remember({
        id: pending.id, conversationId, direction: 'visitor', senderType: 'visitor',
        text, createdAt: new Date().toISOString(),
      });
    }
    input.value = '';
    save();
    await submitPending();
  });

  renderMessages();
})();
