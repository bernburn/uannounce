
import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  AlertTriangle, Archive, Bell, BookOpen, CalendarDays, ChevronDown, ChevronLeft, ChevronRight, CircleHelp, Clock3,
  Download, FileText, GraduationCap, LayoutGrid, LogOut, Megaphone, Paperclip,
  Plus, Search, Shield, SlidersHorizontal, Users, X
} from 'lucide-react';
import './style.css';
import './interactions.css';
const brandMark = '/uannounce-mark.png?v=4';
const compactNavigation = '(max-width: 820px)';

const roleNames = { admin: 'System administrator', staff: 'School personnel', teacher: 'Teacher', student: 'Student' };
const icons = { Administrative: Megaphone, Examinations: CalendarDays, Events: CalendarDays, Academic: BookOpen, Enrollment: GraduationCap, Emergency: AlertTriangle, 'Class Suspensions': Clock3 };
const today = new Intl.DateTimeFormat('en-PH', { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'Asia/Manila' });
const shortDate = new Intl.DateTimeFormat('en-PH', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'Asia/Manila' });
const statusName = post => post.status === 'published' && post.expiresAt && new Date(post.expiresAt) <= Date.now() ? 'expired' : post.status;
const initials = name => name.split(' ').slice(0, 2).map(part => part[0]).join('').toUpperCase();

async function api(endpoint, options = {}) {
  if (import.meta.env.MODE === 'group-demo') {
    const { demoApi } = await import('./group-demo.mjs');
    return demoApi(endpoint, options);
  }
  const request = { ...options };
  if (options.body && !(options.body instanceof FormData)) {
    request.headers = { 'Content-Type': 'application/json' };
    request.body = JSON.stringify(options.body);
  }
  const response = await fetch('/api' + endpoint, request);
  if (response.status === 204) return;
  if (!response.headers.get('content-type')?.includes('application/json')) {
    throw new Error('UAnnounce could not reach the server. Try again in a moment.');
  }
  const result = await response.json();
  if (!response.ok) throw Object.assign(new Error(result.error), { status: response.status });
  return result;
}

function Brand({ onHome, compact = false }) {
  return <a href="/" aria-label="UAnnounce home" className={'brand' + (compact ? ' brand-compact' : '')} onClick={onHome}><img className="brand-icon" src={brandMark} alt=""/><span>UAnnounce{!compact && <small>School announcement portal</small>}</span></a>;
}

function replayAlertIcon(event) {
  if (event.pointerType === 'touch' || !window.matchMedia('(hover: hover) and (prefers-reduced-motion: no-preference)').matches) return;
  const icon = event.currentTarget.querySelector('.login-preview-icon');
  const animations = icon.getAnimations({ subtree: true }).filter(animation => animation.effect.getTiming().iterations !== Infinity);
  if (!animations.length) return;
  const firstDelay = Math.min(...animations.map(animation => animation.effect.getTiming().delay));
  for (const animation of animations) {
    animation.currentTime = firstDelay;
    animation.play();
  }
}

function AuthLayout({ children, signIn = false }) {
  return <main className={signIn ? 'login-layout login-layout-sign-in' : 'login-layout'}>
    <section className="login-brand">
      <Brand/>
      <div className="login-broadcast" aria-hidden="true">
        <div className="login-broadcast-orbit"><i/><i/><i/></div>
        <div className="login-broadcast-pulse"/>
        <div className="login-broadcast-pulse login-broadcast-echo"/>
        <img src={brandMark} alt=""/>
      </div>
      <div className="login-intro">
        <h1><span>Every school</span><span>update starts here.</span></h1>
        <p>Find official notices, events, exam schedules, and urgent updates in one place.</p>
        <div className="login-preview">
          <div className="login-preview-card" onPointerEnter={replayAlertIcon}>
            <span className="login-preview-icon" aria-hidden="true"><CalendarDays size={22} className="login-calendar-glyph"/></span>
            <div><strong>Exam schedules</strong><small>Find exam dates and instructions.</small></div>
          </div>
          <div className="login-preview-card" onPointerEnter={replayAlertIcon}>
            <span className="login-preview-icon" aria-hidden="true">
              <span className="login-alert-ripple"/>
              <span className="login-alert-ripple"/>
              <Megaphone size={22} className="login-megaphone-glyph"/>
            </span>
            <div><strong>Campus events</strong><small>See upcoming activities and school events.</small></div>
          </div>
        </div>
      </div>
    </section>
    <section className="login-main"><div className="login-form">{children}</div></section>
  </main>;
}

function AuthSubmit({ pending, children }) {
  return <button type="submit" className="button primary full" disabled={pending} aria-busy={pending}>
    {pending && <span className="auth-spinner" aria-hidden="true"/>}
    {children}
  </button>;
}

function Login({ config, onLogin, onRegister }) {
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [demoOpen, setDemoOpen] = useState(false);
  async function signIn(email, password) {
    setError('');
    setPending(true);
    try { onLogin(await api('/login', { method: 'POST', body: { email, password } })); }
    catch (reason) { setError(reason.message); }
    finally { setPending(false); }
  }
  return <AuthLayout signIn>
      <span className="icon-tile blue login-shield" aria-hidden="true"><Shield size={22}/></span>
      <h2><span className="login-heading-wide">Welcome to UAnnounce</span><span className="login-heading-compact">Sign in</span></h2>
      <p className="muted">{config.groupDemo ? 'Group preview. Choose a demo account below. Changes stay in this browser.' : 'Use your @' + config.schoolDomain + ' email.'}</p>
      {!config.groupDemo && <form className="sign-in-form" onSubmit={event => { event.preventDefault(); const values = new FormData(event.currentTarget); signIn(values.get('email'), values.get('password')); }}>
        <label>School email<input name="email" type="email" placeholder={'you@' + config.schoolDomain} autoComplete="username" maxLength={254} required/></label>
        <div className="login-password-field">
          <label htmlFor="sign-in-password">Password</label>
          <div className="login-password-control" data-revealed={passwordVisible}>
            <input id="sign-in-password" name="password" type={passwordVisible ? 'text' : 'password'} placeholder="Enter your password" autoComplete="current-password" autoCapitalize="none" spellCheck={false} required/>
            <button type="button" className="password-toggle" aria-label={passwordVisible ? 'Hide password' : 'Show password'} aria-controls="sign-in-password" onClick={() => setPasswordVisible(visible => !visible)}>{passwordVisible ? 'Hide' : 'Show'}</button>
          </div>
        </div>
        {error && <p className="error" role="alert">{error}</p>}
        <AuthSubmit pending={pending}>{pending ? 'Signing in…' : 'Sign in'}</AuthSubmit>
      </form>}
      {config.groupDemo && error && <p className="error" role="alert">{error}</p>}
      {config.registrationEnabled && <p className="auth-next">New to UAnnounce? <button type="button" className="text-action" onClick={onRegister}>Create an account</button></p>}
      {config.demo && <div className="demo" data-open={demoOpen}>
        <h3>Try a demo account</h3>
        <button type="button" className="demo-toggle" aria-expanded={demoOpen} aria-controls="sign-in-demo-accounts" onClick={() => setDemoOpen(open => !open)}>Try a demo account <ChevronDown size={18} aria-hidden="true"/></button>
        <div id="sign-in-demo-accounts" className="demo-grid">{Object.entries(roleNames).map(([role, label]) => <button key={role} type="button" className="button secondary" disabled={pending} onClick={() => signIn(role + '@campuswire.test', 'CampusDemo!2026')}>{label}</button>)}</div>
      </div>}
  </AuthLayout>;
}

function Registration({ config, token, onBack, onRequestNewLink }) {
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState(null);
  async function submit(event) {
    event.preventDefault();
    setError('');
    const fields = new FormData(event.currentTarget);
    if (token && fields.get('password') !== fields.get('confirmation')) {
      setError('The passwords must match.');
      return;
    }
    setPending(true);
    const body = token
      ? { token, name: fields.get('name'), password: fields.get('password') }
      : { email: fields.get('email') };
    try { setResult(await api(token ? '/registration/complete' : '/registration', { method: 'POST', body })); }
    catch (reason) { setError(reason.message); }
    finally { setPending(false); }
  }
  let heading = token ? 'Finish creating your account' : 'Create a student account';
  if (result) heading = token ? 'Your account is ready' : (result.demoLink ? 'Demo verification link' : 'Check your school email');
  return <AuthLayout>
    <span className="icon-tile blue"><GraduationCap size={22}/></span>
    <h2>{heading}</h2>
    {result ? <>
      <p className="muted" role="status">{token ? 'Sign in with your school email and the UAnnounce password you just set.' : (result.demoLink ? 'Open the demo link below to continue. The local demo sends no email.' : 'If your address is eligible, we’ll send a verification link that expires in 15 minutes.')}</p>
      {result.demoLink && <a className="button secondary full demo-verification" href={result.demoLink}>Open demo verification link</a>}
    </> : <>
      <p className="muted">{token ? 'Set your name and a separate password for UAnnounce.' : 'Use your @' + config.schoolDomain + ' email to get started.'}</p>
      <form onSubmit={submit}>
        {token ? <>
          <label>Full name<input name="name" autoComplete="name" maxLength={100} required/></label>
          <label>Password<input name="password" type="password" autoComplete="new-password" minLength={12} maxLength={128} required/><small className="muted">Use at least 12 characters.</small></label>
          <label>Confirm password<input name="confirmation" type="password" autoComplete="new-password" minLength={12} maxLength={128} required/></label>
        </> : <label>School email<input name="email" type="email" placeholder={'you@' + config.schoolDomain} autoComplete="email" maxLength={254} required/></label>}
        {error && <p className="error" role="alert">{error}</p>}
        <AuthSubmit pending={pending}>{pending ? 'Please wait…' : token ? 'Create account' : 'Send verification link'}</AuthSubmit>
      </form>
    </>}
    <p className="auth-next"><button type="button" className="text-action" onClick={onBack}>Back to sign in</button>
      {token && !result && <button type="button" className="text-action" onClick={onRequestNewLink}>Request a new link</button>}
    </p>
  </AuthLayout>;
}

function Modal({ title, onClose, className, children }) {
  const ref = useRef();
  useEffect(() => { ref.current.showModal(); }, []);
  return <dialog className={className} ref={ref} onCancel={event => { event.preventDefault(); onClose(); }} onClick={event => { if (event.target === event.currentTarget) onClose(); }} aria-label={title}>
    <div className="dialog-inner"><div className="dialog-heading"><h2>{title}</h2><button className="icon-button" aria-label="Close" onClick={onClose}><X size={21}/></button></div>{children}</div>
  </dialog>;
}

function Editor({ post, config, onClose, onSave, onFailure }) {
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  async function submit(event) {
    event.preventDefault();
    const body = new FormData(event.currentTarget);
    if (!body.get('attachment')?.size) body.delete('attachment');
    setPending(true);
    setError('');
    try { await api('/announcements' + (post ? '/' + post.id : ''), { method: post ? 'PUT' : 'POST', body }); onSave('Announcement saved.'); }
    catch (reason) { if (reason.status === 401) onFailure(reason); else setError(reason.message); }
    finally { setPending(false); }
  }
  return <Modal title={post ? 'Edit announcement' : 'New announcement'} onClose={onClose}>
    <form className="edit-form" onSubmit={submit}>
      {post && <input type="hidden" name="expectedUpdate" value={post.updatedAt}/>}
      <label>Title<input name="title" required maxLength={150} defaultValue={post?.title}/></label>
      <label>Message<textarea name="body" maxLength={6000} rows="5" required defaultValue={post?.body}/></label>
      <div className="form-grid">
        <label>Category<select name="category" defaultValue={post?.category || 'Academic'}>{config.categories.map(item => <option key={item}>{item}</option>)}</select></label>
        <label>Priority<select name="priority" defaultValue={post?.priority || 'Normal'}>{config.priorities.map(item => <option key={item}>{item}</option>)}</select></label>
        <label>Status<select name="status" defaultValue={post?.status || 'draft'}><option value="draft">Draft</option><option value="published">Published</option>{post && <option value="archived">Archived</option>}</select></label>
        <label>Expires on (optional)<input type="date" name="expiration" defaultValue={post?.expiresAt?.slice(0,10)}/><small className="muted">End of day, Manila time</small></label>
      </div>
      {!config.groupDemo && <label>Attachment<input name="attachment" type="file" accept=".pdf,.png,.jpg,.jpeg"/><small className="muted">One PDF, PNG, or JPEG up to 5 MB</small></label>}
      {post?.hasAttachment && <label className="check"><input name="removeAttachment" type="checkbox" value="1"/>Remove {post.fileName}</label>}
      {error && <p className="error" role="alert">{error}</p>}
      <div className="dialog-actions"><button type="button" className="button secondary" onClick={onClose}>Cancel</button><button type="submit" className="button primary" disabled={pending}>{pending ? 'Saving…' : 'Save announcement'}</button></div>
    </form>
  </Modal>;
}

function UserEditor({ account, schoolDomain, onClose, onSave, onFailure }) {
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  async function submit(event) {
    event.preventDefault();
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    const body = account ? { role: fields.role || account.role, active: account.protected ? true : fields.active === 'on' } : fields;
    setPending(true);
    setError('');
    try { await api('/users' + (account ? '/' + account.id : ''), { method: account ? 'PATCH' : 'POST', body }); onSave('Account saved.'); }
    catch (reason) { if (reason.status === 401) onFailure(reason); else setError(reason.message); }
    finally { setPending(false); }
  }
  return <Modal title={account ? 'Edit account' : 'Add account'} onClose={onClose}><form className="edit-form" onSubmit={submit}>
    {account ? <p>{account.name} · {account.email}</p> : <>
      <label>Full name<input name="name" required maxLength={100}/></label>
      <label>School email<input name="email" type="email" placeholder={'you@' + schoolDomain} required maxLength={254}/></label>
      <label>Initial password<input name="password" type="password" autoComplete="new-password" minLength={12} maxLength={128} required/></label>
    </>}
    <label>Role<select name="role" defaultValue={account?.role || 'student'} disabled={Boolean(account?.protected)}>{Object.entries(roleNames).map(([role, label]) => <option value={role} key={role}>{label}</option>)}</select></label>
    {account && <label className="check"><input type="checkbox" name="active" defaultChecked={Boolean(account.active)} disabled={Boolean(account.protected)}/>Active account</label>}
    {error && <p className="error" role="alert">{error}</p>}
    <div className="dialog-actions"><button type="button" className="button secondary" onClick={onClose}>Cancel</button><button type="submit" className="button primary" disabled={pending}>{pending ? 'Saving…' : 'Save account'}</button></div>
  </form></Modal>;
}

function Pill({ value }) {
  return <span className={'pill ' + value.toLowerCase()}>{value}</span>;
}

function NoticeCard({ post, onOpen }) {
  const Icon = icons[post.category] || FileText;
  return <article className="notice-card">
    <button type="button" className="card-hit-area" onClick={() => onOpen(post.id)} aria-label={'Open ' + post.title}/>
    <div className="card-top"><span className={'icon-tile ' + (post.priority === 'Urgent' ? 'red' : post.priority === 'Important' ? 'amber' : 'blue')}><Icon size={20}/></span><Pill value={post.priority}/></div>
    <div className="card-category">{post.category}</div>
    <h3>{post.title}</h3>
    <p className="excerpt">{post.body}</p>
    <div className="card-footer"><span><CalendarDays size={15}/>{shortDate.format(new Date(post.publishedAt || post.createdAt))}</span>{post.hasAttachment && <span title="Has attachment"><Paperclip size={16}/></span>}</div>
    <ChevronRight className="notice-open-cue" size={16} aria-hidden="true"/>
  </article>;
}

function Portal({ user, config, onLogout }) {
  const writer = ['admin','staff'].includes(user.role);
  const [view, setView] = useState('announcements');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [isCompact, setIsCompact] = useState(() => window.matchMedia(compactNavigation).matches);
  const navigationOpen = isCompact || sidebarOpen;
  useEffect(() => {
    const layout = window.matchMedia(compactNavigation);
    const update = () => setIsCompact(layout.matches);
    layout.addEventListener('change', update);
    update();
    return () => layout.removeEventListener('change', update);
  }, []);
  const [profileOpen, setProfileOpen] = useState(false);
  const profileRef = useRef(null);
  const profileButton = useRef(null);
  const feedRef = useRef(null);
  const [posts, setPosts] = useState([]);
  const [managed, setManaged] = useState([]);
  const [notices, setNotices] = useState([]);
  const [users, setUsers] = useState([]);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [priority, setPriority] = useState('');
  const [limit, setLimit] = useState(6);
  const [modal, setModal] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState('');
  const [revision, setRevision] = useState(0);
  const unread = notices.filter(item => !item.readAt).length;

  function handleError(reason) {
    if (reason.status === 401) { onLogout(); return; }
    setError(reason.message);
  }
  useEffect(() => {
    let current = true;
    setLoading(true);
    setError('');
    const jobs = [api('/announcements'), api('/notifications')];
    if (view === 'manage') jobs.push(api('/announcements?scope=manage'));
    if (view === 'users') jobs.push(api('/users'));
    Promise.all(jobs).then(([feed, notifications, extra]) => {
      if (!current) return;
      setPosts(feed);
      setNotices(notifications);
      if (view === 'manage') setManaged(extra);
      if (view === 'users') setUsers(extra);
    }).catch(reason => { if (current) handleError(reason); }).finally(() => { if (current) setLoading(false); });
    return () => { current = false; };
  }, [view, revision]);
  useEffect(() => {
    if (!feedback) return;
    const timer = setTimeout(() => setFeedback(''), 4000);
    return () => clearTimeout(timer);
  }, [feedback]);
  useEffect(() => {
    if (!profileOpen) return;
    function dismissOutside(event) {
      if (!profileRef.current?.contains(event.target)) setProfileOpen(false);
    }
    function dismissOnEscape(event) {
      if (event.key !== 'Escape') return;
      setProfileOpen(false);
      profileButton.current?.focus();
    }
    document.addEventListener('pointerdown', dismissOutside);
    document.addEventListener('keydown', dismissOnEscape);
    return () => {
      document.removeEventListener('pointerdown', dismissOutside);
      document.removeEventListener('keydown', dismissOnEscape);
    };
  }, [profileOpen]);

  async function openPost(id) {
    setError('');
    try {
      const post = await api('/announcements/' + id);
      setModal({ type: 'detail', post });
      if (statusName(post) === 'published' && notices.some(item => item.id === id && !item.readAt)) {
        await api('/notifications/' + id + '/read', { method: 'POST' });
        setNotices(values => values.map(item => item.id === id ? { ...item, readAt: new Date().toISOString() } : item));
      }
    } catch (reason) { handleError(reason); }
  }
  function saved(message) {
    setModal(null); setFeedback(message); setRevision(value => value + 1);
  }
  async function removePost(post) {
    try { await api('/announcements/' + post.id, { method: 'DELETE' }); saved('Announcement deleted.'); }
    catch (reason) { setModal(null); handleError(reason); }
  }

  const filtered = posts.filter(post =>
    (!category || post.category === category) && (!priority || post.priority === priority) &&
    (!query.trim() || (post.title + ' ' + post.body).toLowerCase().includes(query.trim().toLowerCase()))
  ).sort((a,b) => b.publishedAt.localeCompare(a.publishedAt));
  const navigation = [
    ['announcements', 'Announcements', LayoutGrid],
    ['notifications', 'Notifications', Bell],
    ...(writer ? [['manage', 'Manage posts', Archive]] : []),
    ...(user.role === 'admin' && !config.groupDemo ? [['users', 'User accounts', Users]] : [])
  ];
  const heading = navigation.find(item => item[0] === view)?.[1];
  const close = () => setModal(null);
  const openEditor = post => setModal({ type: 'editor', post });
  const EdgeIcon = sidebarOpen ? ChevronLeft : ChevronRight;
  const sidebarLabel = sidebarOpen ? 'Hide sidebar' : 'Show sidebar';
  const sidebarToggle = {
    'aria-controls': 'workspace-sidebar',
    'aria-expanded': sidebarOpen,
    'aria-label': sidebarLabel,
    onClick: () => setSidebarOpen(open => !open)
  };

  function setFeedFilters(nextPriority = '') {
    setQuery('');
    setCategory('');
    setPriority(nextPriority);
    setLimit(6);
  }
  function goHome(event) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    setView('announcements');
    setFeedFilters();
    window.scrollTo({ top: 0 });
  }
  function jumpToFeed(nextPriority) {
    setFeedFilters(nextPriority);
    requestAnimationFrame(() => feedRef.current?.scrollIntoView({ block: 'start' }));
  }
  async function signOut() {
    setProfileOpen(false);
    try { await api('/logout', { method: 'POST' }); onLogout(); }
    catch (reason) { handleError(reason); }
  }

  return <div className={'shell' + (navigationOpen ? '' : ' sidebar-hidden')}>
      <header className="topbar">
        <div className="breadcrumb">
          <div className="topbar-brand"><Brand onHome={goHome} compact/></div>
          {sidebarOpen && <a href="/" className="home-crumb" onClick={goHome}>Campus portal</a>}
          <span className="crumb-divider">/</span><strong>{heading}</strong>
        </div>
        <div className="top-actions">
          <button type="button" className="icon-button top-bell" aria-label={unread + ' unread notifications'} onClick={() => setView('notifications')}><Bell size={20}/>{unread > 0 && <i/>}</button>
          <div className="profile" ref={profileRef}>
            <button type="button" className="avatar profile-button" ref={profileButton} aria-label={'Profile for ' + user.name} aria-expanded={profileOpen} aria-controls="profile-panel" onClick={() => setProfileOpen(open => !open)}>{initials(user.name)}</button>
            <div className="profile-panel" id="profile-panel" inert={!profileOpen} aria-hidden={!profileOpen}>
              <div className="profile-identity"><span className="avatar" aria-hidden="true">{initials(user.name)}</span><div><strong>{user.name}</strong><small>{roleNames[user.role]}</small></div></div>
              <button type="button" className="profile-signout" onClick={signOut}><LogOut size={17}/> Sign out</button>
            </div>
          </div>
        </div>
      </header>
      <button type="button" className="sidebar-edge-toggle" title={sidebarLabel} {...sidebarToggle}>
        <EdgeIcon size={14} strokeWidth={1.8} aria-hidden="true"/>
      </button>
      <aside id="workspace-sidebar" className="sidebar" inert={!navigationOpen} aria-hidden={!navigationOpen}>
        <div className="sidebar-inner">
          <Brand onHome={goHome}/>
          <nav aria-label="Workspace">
            <small className="nav-heading">WORKSPACE</small>
            {navigation.map(([key, label, Icon]) => <button type="button" key={key} className={'nav-link ' + (view === key ? 'active' : '')} aria-current={view === key ? 'page' : undefined} onClick={() => setView(key)}><Icon size={18}/><span>{label}</span>{key === 'notifications' && unread > 0 && <span className="nav-count">{unread}</span>}</button>)}
          </nav>
        </div>
      </aside>
      <main className="workspace content">
        {error && <div className="error banner" role="alert">{error} <button className="text-action" onClick={() => setRevision(value => value + 1)}>Retry</button></div>}
        {feedback && <div className="success banner" role="status">{feedback}</div>}
        <div className="view-panel" key={view}>
        {view === 'announcements' && <>
          <section className="hero">
            <div className="hero-copy"><p className="hero-date"><CalendarDays size={16}/>{today.format(new Date())}</p><h1>School announcements</h1><p>Official notices, upcoming events, and important campus updates.</p></div>
            <div className="hero-art" aria-hidden="true"><div className="art-ring"/><div className="art-tile"><Megaphone size={76} strokeWidth={1.35}/></div><span className="art-spark">✦</span><span className="art-dot"/></div>
          </section>
          <div className="overview">
            <button type="button" className="stat interactive" onClick={() => jumpToFeed('')}><span className="icon-tile blue"><FileText size={20}/></span><span><small><span className="stat-label-wide">Published notices</span><span className="stat-label-compact">All notices</span></small><strong>{posts.length}</strong></span></button>
            <button type="button" className="stat interactive" onClick={() => jumpToFeed('Urgent')}><span className="icon-tile red"><AlertTriangle size={20}/></span><span><small><span className="stat-label-wide">Urgent updates</span><span className="stat-label-compact">Urgent</span></small><strong>{posts.filter(post => post.priority === 'Urgent').length}</strong></span></button>
            <button type="button" className="stat interactive" onClick={() => setView('notifications')}><span className="icon-tile amber"><Bell size={20}/></span><span><small><span className="stat-label-wide">Unread notifications</span><span className="stat-label-compact">Unread</span></small><strong>{unread}</strong></span></button>
          </div>
          <section className="feed" ref={feedRef}><div className="section-heading"><div><h2>Latest announcements</h2><p className="muted">Browse all published notices from your school.</p></div>{writer && <button className="button primary" onClick={() => openEditor()}><Plus size={17}/> New announcement</button>}</div>
            <div className="filterbar">
              <label className="search"><Search size={19}/><input aria-label="Search announcements" placeholder="Search announcements…" value={query} onChange={event => { setQuery(event.target.value); setLimit(6); }}/></label>
              <label className="filter"><SlidersHorizontal size={16}/><select aria-label="Filter by category" value={category} onChange={event => { setCategory(event.target.value); setLimit(6); }}><option value="">All categories</option>{config.categories.map(item => <option key={item}>{item}</option>)}</select><ChevronDown size={15}/></label>
              <label className="filter"><select aria-label="Filter by priority" value={priority} onChange={event => { setPriority(event.target.value); setLimit(6); }}><option value="">All priorities</option>{config.priorities.map(item => <option key={item}>{item}</option>)}</select><ChevronDown size={15}/></label>
            </div>
            {loading && posts.length === 0 ? <p className="empty">Loading announcements…</p> : filtered.length ? <>
              <p className="results muted">{filtered.length} {filtered.length === 1 ? 'announcement' : 'announcements'}</p>
              <div className="cards">{filtered.slice(0, limit).map(post => <NoticeCard post={post} key={post.id} onOpen={openPost}/>)}</div>
              {limit < filtered.length && <button className="button secondary load-more" onClick={() => setLimit(value => value + 6)}>Show more announcements</button>}
            </> : <p className="empty">No announcements match your filters.</p>}
          </section>
        </>}
        {view === 'notifications' && <section><div className="section-heading"><div><h1>Notifications</h1><p className="muted">{unread} unread {unread === 1 ? 'notice' : 'notices'}</p></div></div>
          <div className="list">{notices.map(notice => <button type="button" className={'list-row notice-row ' + (!notice.readAt ? 'is-unread' : '')} key={notice.id} onClick={() => openPost(notice.id)}><span className="icon-tile blue"><Bell size={18}/></span><span><strong>{notice.title}</strong><small>{shortDate.format(new Date(notice.publishedAt))} · {notice.category}</small></span><span className="notice-status">{notice.readAt ? 'Read' : 'Unread'}</span></button>)}{!notices.length && <p className="empty">{loading ? 'Loading notifications…' : 'No notifications yet.'}</p>}</div>
        </section>}
        {view === 'manage' && <section><div className="section-heading"><div><h1>Manage announcements</h1><p className="muted">Create, publish, and archive school notices.</p></div><button className="button primary" onClick={() => openEditor()}><Plus size={18}/> New announcement</button></div>
          <div className="list">{managed.map(post => <div className="list-row" key={post.id}><span className="icon-tile blue"><FileText size={18}/></span><span className="list-copy"><button className="text-action" onClick={() => openPost(post.id)}>{post.title}</button><small>{post.category} · {post.author}</small></span><Pill value={statusName(post)}/><div className="row-actions"><button className="button secondary" onClick={() => openEditor(post)}>Edit</button>{(user.role === 'admin' || !post.publishedAt) && <button className="button secondary danger-text" onClick={() => setModal({ type: 'delete', post })}>Delete</button>}</div></div>)}{!managed.length && <p className="empty">{loading ? 'Loading announcements…' : 'No announcements to manage.'}</p>}</div>
        </section>}
        {view === 'users' && <section><div className="section-heading"><div><h1>User accounts</h1><p className="muted">Assign roles and manage who can access the portal.</p></div><button className="button primary" onClick={() => setModal({ type: 'user' })}><Plus size={18}/> Add account</button></div>
          <div className="list">{users.map(account => <div className="list-row" key={account.id}><span className="avatar">{initials(account.name)}</span><span className="list-copy"><strong>{account.name}</strong><small>{account.email} · {roleNames[account.role]}</small></span><Pill value={account.active ? 'Active' : 'Inactive'}/><button className="button secondary" disabled={Boolean(account.protected) || account.id === user.id} onClick={() => setModal({ type: 'user', account })}>Edit</button></div>)}{loading && !users.length && <p className="empty">Loading accounts…</p>}</div>
        </section>}
        </div>
        <footer className="page-footer"><CircleHelp size={15}/> Contact your school administration for access or announcement questions.</footer>
      </main>
    {modal?.type === 'editor' && <Editor post={modal.post} config={config} onClose={close} onSave={saved} onFailure={handleError}/>}
    {modal?.type === 'user' && <UserEditor account={modal.account} schoolDomain={config.schoolDomain} onClose={close} onSave={saved} onFailure={handleError}/>}
    {modal?.type === 'delete' && <Modal title="Delete announcement?" onClose={close}><p>{modal.post.title} will be removed from the portal.</p><div className="dialog-actions"><button className="button secondary" onClick={close}>Cancel</button><button className="button danger" onClick={() => removePost(modal.post)}>Delete announcement</button></div></Modal>}
    {modal?.type === 'detail' && <Modal className="announcement-dialog" title={modal.post.title} onClose={close}><div className="detail-meta"><span>{modal.post.category}</span><Pill value={modal.post.priority}/><Pill value={statusName(modal.post)}/></div><p className="muted">{modal.post.author} · {shortDate.format(new Date(modal.post.publishedAt || modal.post.createdAt))}</p><p className="post-body">{modal.post.body}</p>{modal.post.hasAttachment && <a className="button secondary" href={'/api/announcements/' + modal.post.id + '/file'}><Download size={17}/>{modal.post.fileName}</a>}</Modal>}
  </div>;
}

function App() {
  const [state, setState] = useState({ loading: true });
  const [revision, setRevision] = useState(0);
  const [authView, setAuthView] = useState('login');
  const [token, setToken] = useState('');
  useEffect(() => {
    let pressed;
    let pointerId;
    let pressedAt;
    let releaseTimer;
    function clearPress() {
      clearTimeout(releaseTimer);
      pressed?.removeAttribute('data-pressed');
      pressed = null;
    }
    function startPress(event) {
      if (!event.isPrimary || event.button !== 0) return;
      const control = event.target.closest?.('button:not(:disabled), a[href], .search, .filter');
      if (!control) return;
      clearPress();
      pressed = control;
      pointerId = event.pointerId;
      pressedAt = performance.now();
      pressed.setAttribute('data-pressed', '');
    }
    function endPress(event) {
      if (!pressed || event.pointerId !== pointerId) return;
      if (event.type === 'pointercancel') {
        clearPress();
      } else {
        releaseTimer = setTimeout(clearPress, Math.max(0, 110 - (performance.now() - pressedAt)));
      }
    }
    document.addEventListener('pointerdown', startPress, true);
    document.addEventListener('pointerup', endPress, true);
    document.addEventListener('pointercancel', endPress, true);
    window.addEventListener('blur', clearPress);
    return () => {
      document.removeEventListener('pointerdown', startPress, true);
      document.removeEventListener('pointerup', endPress, true);
      document.removeEventListener('pointercancel', endPress, true);
      window.removeEventListener('blur', clearPress);
      clearPress();
    };
  }, []);
  useEffect(() => {
    function readVerificationLink() {
      const value = new URLSearchParams(window.location.hash.slice(1)).get('verify');
      if (!value) return;
      setToken(value);
      setAuthView('verify');
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
    readVerificationLink();
    window.addEventListener('hashchange', readVerificationLink);
    return () => window.removeEventListener('hashchange', readVerificationLink);
  }, []);
  useEffect(() => {
    let active = true;
    setState({ loading: true });
    Promise.all([api('/config'), api('/me').catch(error => { if (error.status !== 401) throw error; return null; })])
      .then(([config, user]) => { if (active) setState({ config, user }); })
      .catch(error => { if (active) setState({ error: error.message }); });
    return () => { active = false; };
  }, [revision]);
  if (state.loading) return <main className="empty">Loading UAnnounce…</main>;
  if (state.error) return <main className="empty"><p role="alert">{state.error}</p><button className="button primary" onClick={() => setRevision(value => value + 1)}>Retry</button></main>;
  const setUser = user => setState(value => ({ ...value, user }));
  function showAuth(next) {
    setToken('');
    setAuthView(next);
  }
  if (state.config.registrationEnabled && authView !== 'login') {
    return <Registration key={authView + token} config={state.config} token={token} onBack={() => showAuth('login')} onRequestNewLink={() => showAuth('register')}/>;
  }
  return state.user ? <Portal user={state.user} config={state.config} onLogout={() => setUser(null)}/> : <Login config={state.config} onLogin={setUser} onRegister={() => showAuth('register')}/>;
}

createRoot(document.getElementById('root')).render(<App/>);
