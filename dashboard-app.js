import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.4';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './supabase-config.js';

const $ = (id) => document.getElementById(id);
const STATUSES = ['open', 'waiting', 'resolved'];
const configured = /^https:\/\//.test(SUPABASE_URL) && Boolean(SUPABASE_ANON_KEY) && !SUPABASE_ANON_KEY.includes('YOUR_');

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (d) => new Date(d).toLocaleString();
const showListError = (el, error) => { el.innerHTML = `<p class="empty">${esc(error.message)}</p>`; };

let sb = null;
let lastReply = '';
let lastContent = '';

/* ---------- Inquiries ---------- */
async function loadInquiries() {
  const { data, error } = await sb.from('inquiries')
    .select('id,customer_name,message,status,created_at')
    .order('created_at', { ascending: false }).limit(50);
  if (error) return showListError($('inquiryList'), error);

  $('openCount').textContent = data.filter((x) => x.status !== 'resolved').length;
  $('inquiryList').innerHTML = data.length
    ? data.map((x) => `
      <article class="item">
        <div class="item-body">
          <strong>${esc(x.customer_name || 'Customer')}</strong>
          <p>${esc(x.message)}</p>
          <small>${esc(fmt(x.created_at))}</small>
        </div>
        <div class="item-actions">
          <select data-status-id="${esc(x.id)}" aria-label="Inquiry status">
            ${STATUSES.map((s) => `<option value="${s}"${s === x.status ? ' selected' : ''}>${s}</option>`).join('')}
          </select>
          <button class="danger-button" data-delete-inquiry="${esc(x.id)}" type="button">Delete</button>
        </div>
      </article>`).join('')
    : '<p class="empty">No inquiries yet. Add your first customer inquiry above.</p>';
}

/* ---------- Business knowledge ---------- */
async function loadKnowledge() {
  const { data, error } = await sb.from('knowledge_items')
    .select('id,title,content,created_at')
    .order('created_at', { ascending: false }).limit(50);
  if (error) return showListError($('knowledgeList'), error);

  $('knowledgeCount').textContent = data.length;
  $('knowledgeList').innerHTML = data.length
    ? data.map((x) => `
      <article class="item">
        <div class="item-body"><strong>${esc(x.title)}</strong><p>${esc(x.content)}</p></div>
        <button class="danger-button" data-delete-knowledge="${esc(x.id)}" type="button">Delete</button>
      </article>`).join('')
    : '<p class="empty">No business knowledge saved yet.</p>';
}

/* ---------- Saved content and counts ---------- */
async function loadContent() {
  const [content, replies] = await Promise.all([
    sb.from('ai_generations').select('id,title,output_text,created_at')
      .eq('kind', 'content').order('created_at', { ascending: false }).limit(30),
    sb.from('ai_generations').select('id', { count: 'exact', head: true }).eq('kind', 'reply'),
  ]);
  if (content.error) return showListError($('savedContentList'), content.error);

  $('contentCount').textContent = content.data.length;
  $('replyCount').textContent = replies.count ?? 0;
  $('savedContentList').innerHTML = content.data.length
    ? content.data.map((x) => `
      <article class="item">
        <div class="item-body">
          <strong>${esc(x.title || 'Generated content')}</strong>
          <p>${esc(x.output_text)}</p>
          <small>${esc(new Date(x.created_at).toLocaleDateString())}</small>
        </div>
      </article>`).join('')
    : '<p class="empty">No saved content yet.</p>';
}

async function loadAll() {
  await Promise.all([loadInquiries(), loadKnowledge(), loadContent()]);
}

/* ---------- AI generation ---------- */
async function generate(kind) {
  const isReply = kind === 'reply';
  const input = ($(isReply ? 'question' : 'contentBrief')).value.trim();
  if (!input) {
    alert(isReply ? 'Enter the customer question first.' : 'Describe the content you want first.');
    return;
  }

  const btn = $(isReply ? 'replyBtn' : 'contentBtn');
  const out = $(isReply ? 'replyOutput' : 'contentOutput');
  const idleLabel = isReply ? 'Generate reply' : 'Generate content';
  btn.disabled = true;
  btn.textContent = 'Generating…';
  out.textContent = 'Generating your draft…';

  try {
    const { data: { session } } = await sb.auth.getSession();
    if (!session) throw new Error('Your session has expired. Please sign in again.');

    const resp = await fetch('/api/ai', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
      body: JSON.stringify({
        kind,
        input,
        tone: $('tone').value,
        contentType: $('contentType').value,
      }),
    });
    const result = await resp.json().catch(() => ({}));
    if (!resp.ok) throw new Error(result.error || 'The AI request failed. Please try again.');

    out.textContent = result.output; // textContent: never rendered as HTML
    if (isReply) {
      lastReply = result.output;
      $('saveReplyBtn').classList.remove('hidden');
    } else {
      lastContent = result.output;
      $('saveContentBtn').classList.remove('hidden');
    }
  } catch (err) {
    out.textContent = err.message;
  } finally {
    btn.disabled = false;
    btn.textContent = idleLabel;
  }
}

/* ---------- Wiring ---------- */
function bindEvents() {
  $('inquiryForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const message = $('inquiryMessage').value.trim();
    if (!message) return;
    const { error } = await sb.from('inquiries').insert({
      customer_name: $('customerName').value.trim() || null,
      message,
      status: $('inquiryStatus').value,
    });
    if (error) return alert(error.message);
    e.target.reset();
    loadInquiries();
  });

  $('knowledgeForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const { error } = await sb.from('knowledge_items').insert({
      title: $('knowledgeTitle').value.trim(),
      content: $('knowledgeBody').value.trim(),
    });
    if (error) return alert(error.message);
    e.target.reset();
    loadKnowledge();
  });

  // Event delegation: one listener per list, no inline handlers.
  $('inquiryList').addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-delete-inquiry]');
    if (!btn || !confirm('Delete this inquiry?')) return;
    const { error } = await sb.from('inquiries').delete().eq('id', btn.dataset.deleteInquiry);
    if (error) alert(error.message); else loadInquiries();
  });

  $('inquiryList').addEventListener('change', async (e) => {
    const sel = e.target.closest('[data-status-id]');
    if (!sel) return;
    const { error } = await sb.from('inquiries').update({ status: sel.value }).eq('id', sel.dataset.statusId);
    if (error) alert(error.message);
    loadInquiries();
  });

  $('knowledgeList').addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-delete-knowledge]');
    if (!btn || !confirm('Delete this business note?')) return;
    const { error } = await sb.from('knowledge_items').delete().eq('id', btn.dataset.deleteKnowledge);
    if (error) alert(error.message); else loadKnowledge();
  });

  $('replyBtn').addEventListener('click', () => generate('reply'));
  $('contentBtn').addEventListener('click', () => generate('content'));

  $('saveReplyBtn').addEventListener('click', async () => {
    if (!lastReply) return;
    const { error } = await sb.from('ai_generations').insert({
      kind: 'reply',
      title: 'Customer reply',
      input_text: $('question').value.trim().slice(0, 6000),
      output_text: lastReply,
      model: 'configured-provider',
    });
    if (error) return alert(error.message);
    lastReply = '';
    $('saveReplyBtn').classList.add('hidden');
    alert('Reply saved.');
    loadContent();
  });

  $('saveContentBtn').addEventListener('click', async () => {
    if (!lastContent) return;
    const { error } = await sb.from('ai_generations').insert({
      kind: 'content',
      title: $('contentType').value,
      input_text: $('contentBrief').value.trim().slice(0, 6000),
      output_text: lastContent,
      model: 'configured-provider',
    });
    if (error) return alert(error.message);
    lastContent = '';
    $('saveContentBtn').classList.add('hidden');
    alert('Content saved.');
    loadContent();
  });

  $('refreshBtn').addEventListener('click', loadAll);

  $('signoutBtn').addEventListener('click', async () => {
    await sb.auth.signOut();
    location.replace('index.html');
  });
}

async function init() {
  const { data, error } = await sb.auth.getUser();
  if (error || !data.user) {
    location.replace('auth.html');
    return;
  }
  $('welcome').textContent = `Signed in as ${data.user.email}`;
  sb.auth.onAuthStateChange((event) => {
    if (event === 'SIGNED_OUT') location.replace('auth.html');
  });
  await loadAll();
}

function start() {
  if (!configured) {
    const notice = $('setupNotice');
    notice.textContent = 'The workspace is temporarily unavailable. Please try again later.';
    notice.classList.remove('hidden');
    document.querySelectorAll('form input, form textarea, form select, form button, main button')
      .forEach((el) => { el.disabled = true; });
    return;
  }
  sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  bindEvents();
  init();
}

start();
