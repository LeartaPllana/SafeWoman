import { useEffect, useRef, useState } from 'react';
import { Ellipsis, Heart, MessageCircle, Pencil, Reply, Send, Trash2, UsersRound, X } from 'lucide-react';
import { Screen } from '../ui.jsx';
import { api } from '../../lib/api.js';
import { useI18n, formatDate } from '../../i18n/index.jsx';

const REASONS = ['personal_information','abuse','dangerous_advice','spam','other'];
const CHAT_ROLES = [1, 2, 3];
const Field = ({ label, children }) => <label className="field">{label}{children}</label>;

function CommunityError({ error }) {
  const { t } = useI18n();
  if (!error) return null;
  const code = error.fields?.body === 'personal_info' ? 'community.personalInfoError'
    : ['network','not_found','rate_limited','community_restricted'].includes(error.code) ? `error.${error.code}` : 'error.server_error';
  return <p className="alert" role="alert">{t(code)}</p>;
}

function chatAuthor(t, code) {
  const name = t('community.anonymous');
  return code ? `${name} · ${code}` : name;
}

function ChatQuote({ message }) {
  const { t } = useI18n();
  return <div className="community-quote">
    {message ? <>
      <strong>{chatAuthor(t, message.author_code)}</strong>
      <span>{message.excerpt}</span>
    </> : <span>{t('community.replyUnavailable')}</span>}
  </div>;
}

function CommunityChatRoom({ showMessage }) {
  const { t } = useI18n();
  const [items, setItems] = useState([]);
  const [body, setBody] = useState('');
  const [practicing, setPracticing] = useState(true);
  const [practiceMessages, setPracticeMessages] = useState([]);
  const [practiceDrafts, setPracticeDrafts] = useState({});
  const [activeRole, setActiveRole] = useState(CHAT_ROLES[0]);
  const draft = practicing ? (practiceDrafts[activeRole] ?? '') : body;
  const roleLabel = (role) => `${t('community.rolePerson')} ${role}`;
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const logRef = useRef(null);
  const composerRef = useRef(null);
  const followLatest = useRef(true);
  const [replyToId, setReplyToId] = useState(null);
  const [openMessageId, setOpenMessageId] = useState(null);
  const replyTarget = items.find((item) => item.id === replyToId && item.status === 'published');
  const [error, setError] = useState(null);
  const [refreshError, setRefreshError] = useState(null);
  const placeholder = t(!practicing && replyToId ? 'community.replyPlaceholder' : 'community.messagePlaceholder');
  const composerLabel = practicing ? `${roleLabel(activeRole)} · ${placeholder}` : placeholder;

  useEffect(() => {
    if (practicing) return;
    let active = true;
    let timer;

    async function refresh() {
      let delay = 10000 + Math.random() * 4000;
      try {
        if (!document.hidden) {
          const response = await api('/community/chat/messages');
          if (active) {
            setItems(response.data.items);
            setRefreshError(null);
            setLoading(false);
          }
        }
      } catch (e) {
        delay = e.code === 'rate_limited' ? 60000 : 20000;
        if (active) {
          setRefreshError(e);
          setLoading(false);
        }
      } finally {
        if (active) timer = window.setTimeout(refresh, delay);
      }
    }

    refresh();
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [practicing]);

  useEffect(() => {
    const log = logRef.current;
    if (log && followLatest.current) log.scrollTop = log.scrollHeight;
  }, [items, practiceMessages, practicing]);

  function togglePractice() {
    followLatest.current = true;
    setPracticing((current) => !current);
  }

  function writeDraft(value) {
    if (practicing) setPracticeDrafts((drafts) => ({ ...drafts, [activeRole]: value }));
    else setBody(value);
  }

  function sendPractice(e) {
    e.preventDefault();
    const message = draft.trim();
    if (!message) return;
    followLatest.current = true;
    const outgoing = { role: activeRole, body: message, createdAt: Date.now() };
    setPracticeMessages((messages) => [...messages, outgoing]);
    writeDraft('');
  }

  async function send(e) {
    e.preventDefault();
    if (body.trim().length < 2 || sending) return;
    setSending(true); setError(null);
    try {
      await api('/community/chat/messages', { method: 'POST', body: { body, reply_to_id: replyToId } });
      followLatest.current = true;
      setBody('');
      setReplyToId(null);
      const latest = await api('/community/chat/messages');
      setItems(latest.data.items);
      window.requestAnimationFrame(() => {
        if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight;
      });
    } catch (e) { setError(e); }
    finally { setSending(false); }
  }
  async function remove(id) {
    if (!window.confirm(t('community.deleteConfirm'))) return;
    try {
      await api(`/community/chat/messages/${id}`, { method: 'DELETE' });
      setItems((all) => all.filter((item) => item.id !== id).map((item) =>
        item.reply_to_id === id ? { ...item, reply_to: null } : item));
    }
    catch (e) { setError(e); }
  }
  return <section className="card community-room" aria-label={t('community.groupChat')}>
    {!practicing && <details className="community-chat-info">
      <summary>{t('community.chatNote')}</summary>
      <p>{t('community.safetyNotice')}</p>
    </details>}
    <div className="community-role-header">
      {practicing && <div>
        <strong>{t('community.roleMode')}</strong>
        <small>{t('community.roleLocal')}</small>
      </div>}
      <button type="button" className="text-link" disabled={sending} onClick={togglePractice}>
        {t(practicing ? 'community.roleBack' : 'community.roleMode')}
      </button>
    </div>
    {!practicing && <CommunityError error={error || refreshError} />}
    <div className="community-chat-log community-room-log" role="log" aria-live="polite" ref={logRef}
      onScroll={(e) => {
        const log = e.currentTarget;
        followLatest.current = log.scrollHeight - log.scrollTop - log.clientHeight < 48;
      }}>
      {practicing && practiceMessages.map(({ role, body: message, createdAt }, index) => (
        <article className={`community-chat-message ${role === activeRole ? 'own' : 'other'}`} key={index}>
          <strong className="community-message-author">{roleLabel(role)}</strong>
          <p>{message}</p>
          <div className="community-message-meta"><small>{formatDate(createdAt, true)?.slice(-5)}</small></div>
        </article>
      ))}
      {practicing && !practiceMessages.length && <p className="empty community-chat-empty">{t('community.roleStart')}</p>}
      {!practicing && items.map((item) => {
        const stamp = formatDate(item.created_at, true);
        const published = item.status === 'published';
        const actionsOpen = item.id === openMessageId;
        return <article className={`community-chat-message ${item.is_mine ? 'own' : 'other'}`} key={item.id}>
          <strong className="community-message-author">{item.is_mine ? t('community.you') : chatAuthor(t, item.author_code)}</strong>
          {item.reply_to_id && <ChatQuote message={item.reply_to} />}
          <p>{item.body}</p>
          <div className="community-message-meta">
            {!published && <small>{t('community.pending')}</small>}
            {stamp && <small title={stamp}>{stamp.slice(-5)}</small>}
            {(published || item.is_mine) && <button type="button" className="community-message-options"
              aria-label={t('community.messageOptions')} aria-expanded={actionsOpen} aria-controls={`chat-actions-${item.id}`}
              onClick={() => setOpenMessageId(actionsOpen ? null : item.id)}>
              <Ellipsis size={19} aria-hidden="true" />
            </button>}
          </div>
          {(published || item.is_mine) && <div id={`chat-actions-${item.id}`} className="community-message-actions" hidden={!actionsOpen}>
            {actionsOpen && <>
              {published && <button type="button" className="text-link" disabled={sending} onClick={() => {
                setReplyToId(item.id);
                setOpenMessageId(null);
                composerRef.current?.focus();
              }}><Reply size={15} aria-hidden="true" /> {t('community.reply')}</button>}
              {published && <ReportControl type="message" id={item.id} showMessage={showMessage} onReported={async () => {
                setOpenMessageId(null);
                const latest = await api('/community/chat/messages');
                setItems(latest.data.items);
              }} />}
              {item.is_mine && <button type="button" className="text-link" onClick={() => remove(item.id)}>
                <Trash2 size={15} aria-hidden="true" /> {t('community.delete')}
              </button>}
            </>}
          </div>}
        </article>;
      })}
      {!practicing && loading && <p role="status">{t('common.loading')}</p>}
      {!practicing && !loading && !items.length && !refreshError && <p className="empty community-chat-empty">{t('community.chatEmpty')}</p>}
    </div>
    <form onSubmit={practicing ? sendPractice : send} className="community-comment-form community-room-composer">
      {practicing && <div className="community-role-selector" role="group" aria-label={t('community.roleSelect')}>
        {CHAT_ROLES.map((role) => (
          <button type="button" className="btn" key={role} aria-pressed={role === activeRole} onClick={() => {
            setActiveRole(role);
            composerRef.current?.focus();
          }}>{roleLabel(role)}</button>
        ))}
      </div>}
      {!practicing && replyToId && <div className="community-reply-draft">
        <ChatQuote message={replyTarget && { author_code: replyTarget.author_code, excerpt: replyTarget.body.slice(0, 180) }} />
        <button type="button" className="icon-btn" aria-label={t('community.cancelReply')} disabled={sending} onClick={() => {
          setReplyToId(null);
          composerRef.current?.focus();
        }}><X size={17} aria-hidden="true" /></button>
      </div>}
      <textarea ref={composerRef}
        aria-label={composerLabel} placeholder={composerLabel}
        rows={1} enterKeyHint="send" maxLength={1800} readOnly={sending} value={draft}
        onChange={(e) => writeDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            e.currentTarget.form.requestSubmit();
          }
        }} />
      <button type="submit" className="btn btn-primary community-send" disabled={sending || draft.trim().length < (practicing ? 1 : 2)}
        aria-label={t(sending ? 'community.sending' : 'community.submitComment')}
        title={t(sending ? 'community.sending' : 'community.submitComment')}>
        <Send size={19} aria-hidden="true" />
      </button>
    </form>
  </section>;
}

function CommentThread({ post, refreshPosts, showMessage }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [body, setBody] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  async function loadComments() {
    setLoading(true); setError(null);
    try { const r = await api(`/community/posts/${post.id}/comments`); setItems(r.data.items); }
    catch (e) { setError(e); }
    finally { setLoading(false); }
  }
  useEffect(() => { if (open) loadComments(); }, [open, post.id]);
  async function submit(e) {
    e.preventDefault(); if (!body.trim()) return;
    try {
      await api(`/community/posts/${post.id}/comments`, { method: 'POST', body: { body } });
      setBody(''); showMessage('community.commentSent'); await loadComments(); refreshPosts();
    } catch (e) { setError(e); }
  }
  async function remove(id) {
    if (!window.confirm(t('community.deleteConfirm'))) return;
    try { await api(`/community/comments/${id}`, { method: 'DELETE' }); await loadComments(); refreshPosts(); }
    catch (e) { setError(e); }
  }
  return <div className="community-comments">
    <button type="button" className="btn small community-open-chat" aria-expanded={open} onClick={() => setOpen((v) => !v)}><MessageCircle size={16} aria-hidden="true" /> {t('community.openChat')} <span>{post.comment_count}</span></button>
    {open && <div className="community-comment-panel" aria-label={t('community.chatLabel')}>
      <p className="community-chat-start">{t('community.chatStart')}</p>
      {loading && <p role="status">{t('common.loading')}</p>}
      <CommunityError error={error} />
      <div className="community-chat-log" role="log" aria-live="polite">
      {items.map((comment) => <article className={`community-chat-message ${comment.is_mine ? 'own' : 'other'}`} key={comment.id}>
        <div className="community-byline"><strong>{t('community.anonymous')}</strong><small>{formatDate(comment.created_at, true)}</small>
          {comment.status === 'pending' && <span className="pill pending">{t('community.pending')}</span>}
          {comment.is_mine && <button type="button" className="icon-btn" aria-label={t('community.delete')} onClick={() => remove(comment.id)}><Trash2 size={16} aria-hidden="true" /></button>}
        </div><p>{comment.body}</p>
        {comment.status === 'published' && <ReportControl type="comment" id={comment.id} showMessage={showMessage} onReported={loadComments} />}
      </article>)}
      {items.length === 0 && !loading && <p className="empty community-chat-empty">{t('community.chatEmpty')}</p>}
      </div>
      <form onSubmit={submit} className="community-comment-form">
        <Field label={t('community.commentPlaceholder')}><textarea maxLength={1800} rows={2} value={body} onChange={(e) => setBody(e.target.value)} placeholder={t('community.commentPlaceholder')} /></Field>
        <button type="submit" className="btn btn-primary" disabled={!body.trim()}><Send size={16} aria-hidden="true" /> {t('community.submitComment')}</button>
      </form>
    </div>}
  </div>;
}

function ReportControl({ type, id, showMessage, onReported }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('other');
  const [error, setError] = useState(null);
  async function submit() {
    try {
      await api('/community/reports', { method: 'POST', body: { content_type: type, content_id: id, reason } });
      setOpen(false); showMessage('community.reportSent'); await onReported?.();
    } catch (e) { setError(e); }
  }
  return <div className="community-report">
    <button type="button" className="text-link" onClick={() => setOpen((v) => !v)}>{t('community.report')}</button>
    {open && <div className="community-report-box">
      <label className="field">{t('community.reportReason')}<select value={reason} onChange={(e) => setReason(e.target.value)}>{REASONS.map((r) => <option key={r} value={r}>{t(`community.reason.${r}`)}</option>)}</select></label>
      <button type="button" className="btn small" onClick={submit}>{t('community.sendReport')}</button>
      <CommunityError error={error} />
    </div>}
  </div>;
}

function PostCard({ post, reload, showMessage, onEdit }) {
  const { t } = useI18n();
  const [supported, setSupported] = useState(!!post.supported);
  const [supportCount, setSupportCount] = useState(Number(post.support_count || 0));
  const [error, setError] = useState(null);
  async function react() {
    try { const r = await api(`/community/posts/${post.id}/reaction`, { method: 'POST', body: {} }); setSupported(r.data.supported); setSupportCount(r.data.support_count); }
    catch (e) { setError(e); }
  }
  async function remove() {
    if (!window.confirm(t('community.deleteConfirm'))) return;
    try { await api(`/community/posts/${post.id}`, { method: 'DELETE' }); reload(); }
    catch (e) { setError(e); }
  }
  return <article className="card community-post">
    <div className="community-post-head"><span className="community-avatar" aria-hidden="true"><UsersRound size={18} /></span>
      <div><strong>{t('community.anonymous')}</strong><small>{formatDate(post.created_at, true)}</small></div>
      <span className="community-category">{t(`community.cat.${post.category}`)}</span>
    </div>
    {post.status === 'pending' && <p className="notice community-pending" role="status">{t('community.ownerPending')}</p>}
    <h2 className="community-chat-title">{post.title}</h2><div className="community-post-bubble"><p className="community-body">{post.body}</p></div>
    <CommunityError error={error} />
    <div className="community-post-actions">
      {post.status === 'published' && <>
        <button type="button" className={`btn small community-support ${supported ? 'active' : ''}`} aria-pressed={supported} onClick={react}><Heart size={16} aria-hidden="true" /> {t('community.support')} · {supportCount}</button>
        <CommentThread post={post} refreshPosts={reload} showMessage={showMessage} />
        <ReportControl type="post" id={post.id} showMessage={showMessage} onReported={reload} />
      </>}
      {post.is_mine && <span className="community-owner-actions">
        <button type="button" className="btn small" onClick={() => onEdit(post)}><Pencil size={15} aria-hidden="true" /> {t('community.edit')}</button>
        <button type="button" className="btn small" onClick={remove}><Trash2 size={15} aria-hidden="true" /> {t('community.delete')}</button>
      </span>}
    </div>
  </article>;
}

function CommunityStories({ showMessage }) {
  const { t } = useI18n();
  const [categories, setCategories] = useState([]);
  const [posts, setPosts] = useState([]);
  const [category, setCategory] = useState('');
  const [form, setForm] = useState({ title: '', body: '', category: '' });
  const [editing, setEditing] = useState(null);
  const [preview, setPreview] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);


  async function loadPosts(selected = category) {
    setLoading(true); setError(null);
    try { const q = selected ? `?category=${encodeURIComponent(selected)}` : ''; const r = await api(`/community/posts${q}`); setPosts(r.data.items); }
    catch (e) { setError(e); }
    finally { setLoading(false); }
  }
  useEffect(() => {
    let alive = true;
    Promise.all([api('/community/session'), api('/community/categories')]).then(([_, cats]) => {
      if (!alive) return;
      setCategories(cats.data);
    }).catch((e) => { if (alive) { setError(e); setLoading(false); } });
    return () => { alive = false; };
  }, []);
  useEffect(() => { if (categories.length) loadPosts(category); }, [category, categories.length]);

  function editPost(post) { setEditing(post.id); setForm({ title: post.title, body: post.body, category: post.category }); setPreview(false); setShowForm(true); }
  function newPost() { setEditing(null); setForm({ title: '', body: '', category: categories[0]?.slug || '' }); setPreview(false); setShowForm(true); }
  async function publish() {
    setSaving(true); setError(null);
    try {
      await api(editing ? `/community/posts/${editing}` : '/community/posts', { method: editing ? 'PUT' : 'POST', body: form });
      setShowForm(false); setPreview(false); setEditing(null); setForm({ title: '', body: '', category: '' });
      showMessage('community.postSent'); await loadPosts();
    } catch (e) { setError(e); }
    finally { setSaving(false); }
  }
  return <>
      <button type="button" className="btn btn-primary community-share" onClick={newPost}><Pencil size={18} aria-hidden="true" /> {t('community.share')}</button>

      {showForm && <section className="card community-compose">
        <h2>{editing ? t('community.edit') : t('community.share')}</h2>
        {!preview ? <>
          <Field label={t('community.category')}><select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>{categories.map((c) => <option key={c.slug} value={c.slug}>{t(`community.cat.${c.slug}`)}</option>)}</select></Field>
          <Field label={t('community.titleField')}><input maxLength={140} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></Field>
          <Field label={t('community.story')}><textarea rows={6} maxLength={4000} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} /></Field>
          <p className="notice">{t('community.privacyReminder')}</p>
          <div className="row"><button type="button" className="btn" onClick={() => { setShowForm(false); setEditing(null); }}>{t('common.cancel')}</button><button type="button" className="btn btn-primary" disabled={form.title.trim().length < 4 || form.body.trim().length < 10 || !form.category} onClick={() => setPreview(true)}>{t('community.preview')}</button></div>
        </> : <>
          <article className="community-preview"><span className="community-category">{t(`community.cat.${form.category}`)}</span><h3>{form.title}</h3><p>{form.body}</p></article>
          <p className="note">{t('community.previewNotice')}</p>
          <CommunityError error={error} />
          <div className="row"><button type="button" className="btn" disabled={saving} onClick={() => setPreview(false)}>{t('community.backEdit')}</button><button type="button" className="btn btn-primary" disabled={saving} onClick={publish}>{saving ? t('community.sending') : t('community.publish')}</button></div>
        </>}
      </section>}
      <div className="community-list-head"><h2>{t('community.recent')}</h2><Field label={t('community.category')}><select value={category} onChange={(e) => setCategory(e.target.value)}><option value="">{t('community.all')}</option>{categories.map((c) => <option key={c.slug} value={c.slug}>{t(`community.cat.${c.slug}`)}</option>)}</select></Field></div>
      {error && !showForm && <CommunityError error={error} />}
      {loading ? <p role="status">{t('common.loading')}</p> : posts.length ? <div className="community-post-list">{posts.map((post) => <PostCard key={post.id} post={post} reload={() => loadPosts()} showMessage={showMessage} onEdit={editPost} />)}</div> : <p className="empty">{t('community.empty')}</p>}
  </>;
}

export default function AnonymousCommunity() {
  const { t } = useI18n();
  const [storiesOpened, setStoriesOpened] = useState(false);
  const [message, setMessage] = useState('');
  const messageTimer = useRef(null);

  useEffect(() => () => window.clearTimeout(messageTimer.current), []);

  function showMessage(key) {
    window.clearTimeout(messageTimer.current);
    setMessage(key);
    messageTimer.current = window.setTimeout(() => setMessage(''), 4500);
  }

  return <Screen title={t('community.title')}>
    <div className="community-wrap">
      <CommunityChatRoom showMessage={showMessage} />
      {message && <p className="success" role="status">{t(message)}</p>}
      <details onToggle={(e) => { if (e.currentTarget.open) setStoriesOpened(true); }}>
        <summary>{t('community.recent')}</summary>
        {storiesOpened && <CommunityStories showMessage={showMessage} />}
      </details>
    </div>
  </Screen>;
}
