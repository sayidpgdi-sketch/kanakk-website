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
    .headcopy{min-width:0;flex:1}.headcopy b{display:block;font-size:14px}.headcopy span{display:block;font-size:11px;opacity:.78;margin-top:3px}
    .close{border:0;background:transparent;color:white;font-size:24px;cursor:pointer;padding:2px 6px}
    .messages{padding:16px;flex:1;overflow:auto;background:#f7faf8;display:flex;flex-direction:column;gap:10px}
    .msg{max-width:86%;padding:10px 12px;border-radius:14px;font-size:13px;line-height:1.5;white-space:pre-wrap;overflow-wrap:anywhere}
    .bot{align-self:flex-start;background:white;border:1px solid #e4ebe6;border-bottom-left-radius:5px}
    .user{align-self:flex-end;background:#e2f2e7;border-bottom-right-radius:5px}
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
      <div class="headcopy"><b>KANAKK Support</b><span class="presence">Chat with our team</span></div>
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
  let sessionId = null;
  let socket = null;
  let agentOnline = false;
  let liveStatus = null;
  let busy = false;
  let conversationCreated = false;
  let acknowledgementSent = false;

  function addMessage(text, who, attachment) {
    const item = document.createElement('div');
    item.className = 'msg ' + (who === 'user' ? 'user' : 'bot');
    item.textContent = text;
    if (attachment && attachment.downloadUrl) {
      const link = document.createElement('a');
      link.href = 'https://kanakk-api.onrender.com' + attachment.downloadUrl;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.textContent = attachment.name || 'Open attachment';
      link.style.display = 'block';
      link.style.marginTop = '7px';
      link.style.color = '#17623a';
      link.style.textDecoration = 'underline';
      item.appendChild(link);
    }
    messages.appendChild(item);
    messages.scrollTop = messages.scrollHeight;
  }

  function waitStatus(text) {
    if (!text) { if (liveStatus) liveStatus.remove(); liveStatus = null; return; }
    if (!liveStatus) { liveStatus = document.createElement('div'); liveStatus.className = 'status'; messages.appendChild(liveStatus); }
    liveStatus.textContent = text;
    messages.scrollTop = messages.scrollHeight;
  }

  function connectRealtime() {
    if (!sessionId) sessionId = crypto.randomUUID();
    if (socket && (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING)) return;
    socket = new WebSocket(REALTIME + '?sessionId=' + encodeURIComponent(sessionId));
    socket.addEventListener('message', (event) => {
      let packet; try { packet = JSON.parse(String(event.data)); } catch { return; }
      if (packet.type === 'agent.presence') {
        agentOnline = packet.data?.online === true;
        presence.textContent = agentOnline ? 'A KANAKK team member is online' : 'Ask us about KANAKK';
      }
      if (packet.type === 'typing.updated' && packet.data?.role === 'agent') waitStatus(packet.data.typing ? 'KANAKK team is typing…' : '');
      if (packet.type === 'message.created' && packet.data?.direction === 'agent') { waitStatus(''); addMessage(packet.data.text || '', 'bot', packet.data.attachment); }
    });
    socket.addEventListener('close', () => { agentOnline = false; presence.textContent = 'Ask us about KANAKK'; });
  }
  function clearConversation() {
    if (socket) { socket.close(); socket = null; }
    agentOnline = false;
    sessionId = null;
    conversationCreated = false;
    acknowledgementSent = false;
    messages.replaceChildren();
    const welcome = document.createElement('div');
    welcome.className = 'msg bot';
    welcome.textContent = 'Hello! How can our team help you today?';
    messages.appendChild(welcome);
    input.value = '';
    input.disabled = false;
    send.disabled = false;
  }

  function closeChat() {
    panel.classList.remove('open');
    clearConversation();
  }

  launcher.addEventListener('click', () => {
    panel.classList.toggle('open');
    if (panel.classList.contains('open')) { connectRealtime(); input.focus(); }
    else closeChat();
  });
  panel.querySelector('.close').addEventListener('click', closeChat);
  attach.addEventListener('click', () => {
    if (sessionId && conversationCreated) fileInput.click();
    else addMessage('Send your first message before attaching a file.', 'bot');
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
      if (!response.ok || !payload || !payload.data || !payload.data.message) throw new Error((payload && payload.message) || 'File upload failed.');
      addMessage(payload.data.message.text, 'user', payload.data.message.attachment);
    } catch (error) { addMessage(error instanceof Error ? error.message : 'File upload failed.', 'bot'); }
    finally { busy = false; attach.disabled = false; }
  });
  input.addEventListener('input', () => {
    if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ type: input.value.trim() ? 'typing.start' : 'typing.stop' }));
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const message = input.value.trim();
    if (!message || busy) return;
    addMessage(message, 'user');
    input.value = '';
    if (socket && socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ type: 'typing.stop' }));
    busy = true; input.disabled = true; send.disabled = true;
    try {
      if (!sessionId) sessionId = crypto.randomUUID();
      let response;
      if (!conversationCreated) {
        response = await fetch(API + '/conversations', {
          method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({ sessionId, message, sourceUrl: window.location.origin + window.location.pathname })
        });
      } else {
        response = await fetch(API + '/conversations/' + encodeURIComponent(sessionId) + '/messages', {
          method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({ text: message })
        });
      }
      const payload = await response.json().catch(() => null);
      if (!response.ok || !payload || !payload.data) throw new Error((payload && payload.message) || 'Your message could not be saved. Please try again.');
      conversationCreated = true;
      connectRealtime();
      if (!acknowledgementSent) {
        addMessage('An agent will connect with you soon. Please wait.', 'bot');
        acknowledgementSent = true;
      }
    } catch (error) {
      addMessage(error instanceof Error ? error.message : 'Chat is temporarily unavailable. Please try again.', 'bot');
    } finally {
      busy = false; input.disabled = false; send.disabled = false; input.focus();
    }
  });
})();