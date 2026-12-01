const users = [
  ['admin', 'Alex Santos'], ['staff', 'Mara Reyes'], ['teacher', 'Jordan Cruz'], ['student', 'Sam Garcia']
].map(([role, name]) => ({ id: role, name, role, email: role + '@campuswire.test', active: true, protected: role === 'admin' }));
const config = {
  demo: true, groupDemo: true, registrationEnabled: false, schoolDomain: 'ua.edu.ph',
  categories: ['Academic', 'Events', 'Examinations', 'Class Suspensions', 'Enrollment', 'Administrative', 'Emergency'],
  priorities: ['Normal', 'Important', 'Urgent']
};
const samples = [
  ['Campus assembly this Friday', 'Administrative', 'Urgent', 'The campus assembly begins at 8:00 AM at the covered court. Class advisers will share seating assignments.'],
  ['Midterm examination schedule', 'Examinations', 'Important', 'Check your class schedule for exam dates and confirm room assignments with your subject teachers.'],
  ['Student organization fair', 'Events', 'Normal', 'Meet student organizations at the activity center from 1:00 to 4:00 PM.'],
  ['Library hours for exam week', 'Academic', 'Normal', 'The library is open until 7:00 PM on weekdays during examination week.'],
  ['Enrollment advising appointments', 'Enrollment', 'Important', 'Schedule an appointment with your program adviser before enrolling.'],
  ['Campus clean-up volunteer sign-ups', 'Events', 'Normal', 'Sign up through your class representative. Volunteers will meet at the main gate.']
].map(([title, category, priority, body], index) => {
  const date = new Date(Date.now() - index * 86400000).toISOString();
  return { id: 'sample-' + (index + 1), title, category, priority, body, status: 'published',
    authorId: 'staff', author: 'Mara Reyes', createdAt: date, updatedAt: date, publishedAt: date };
});
const storageKey = 'uannounce-group-demo';
const sessionKey = storageKey + '-role';
let archive;
function data() {
  if (archive) return archive;
  try { archive = JSON.parse(localStorage.getItem(storageKey)); } catch { /* A fresh demo works without storage. */ }
  return archive ??= { posts: samples, reads: {} };
}
function save() {
  try { localStorage.setItem(storageKey, JSON.stringify(archive)); } catch { /* Changes remain in this tab. */ }
}
function reject(status, message) {
  throw Object.assign(new Error(message), { status });
}
const active = post => post.status === 'published' && (!post.expiresAt || Date.parse(post.expiresAt) > Date.now());

export async function demoApi(endpoint, { method = 'GET', body } = {}) {
  if (endpoint === '/config') return config;
  if (endpoint === '/login') {
    const user = users.find(account => account.email === body.email && body.password === 'CampusDemo!2026');
    if (!user) reject(401, 'Choose a demo account to sign in to this preview.');
    sessionStorage.setItem(sessionKey, user.id);
    return user;
  }
  const user = users.find(account => account.id === sessionStorage.getItem(sessionKey));
  if (!user) reject(401, 'Choose a demo account to continue.');
  if (endpoint === '/me') return user;
  if (endpoint === '/logout') { sessionStorage.removeItem(sessionKey); return; }
  const { posts, reads } = data();
  const readMap = reads[user.id] ??= {};
  if (endpoint === '/notifications') return posts.filter(active).map(post => ({ ...post, readAt: readMap[post.id] }));
  if (endpoint.startsWith('/notifications/') && endpoint.endsWith('/read')) {
    const id = endpoint.split('/')[2];
    if (!posts.some(post => post.id === id && active(post))) reject(404, 'Notice unavailable.');
    readMap[id] = new Date().toISOString();
    return save();
  }
  const writer = ['admin','staff'].includes(user.role);
  const owns = post => user.role === 'admin' || post.authorId === user.id;
  if (endpoint === '/announcements?scope=manage' && writer) return posts.filter(owns);
  if (endpoint === '/announcements' && method === 'GET') return posts.filter(active);
  if (endpoint === '/announcements' || endpoint.startsWith('/announcements/')) {
    const id = endpoint.split('/')[2];
    const existing = posts.find(post => post.id === id);
    if (method === 'GET' && existing && (active(existing) || writer && owns(existing))) return existing;
    if (writer && (!id || existing && owns(existing))) {
      if (method === 'DELETE' && existing && (user.role === 'admin' || existing.status !== 'published')) {
        posts.splice(posts.indexOf(existing), 1);
        return save();
      }
      if (method === 'POST' || method === 'PUT') {
        const { title, body: message, priority, category, status, expiration } = Object.fromEntries(body);
        if (!title.trim() || !message.trim()) reject(400, 'Enter a title and a message.');
        const now = new Date().toISOString();
        const post = {
          ...existing, id: existing?.id ?? crypto.randomUUID(), title: title.trim(), body: message.trim(), priority, category, status,
          author: existing?.author ?? user.name, authorId: existing?.authorId ?? user.id,
          createdAt: existing?.createdAt ?? now, updatedAt: now,
          publishedAt: status === 'published' ? existing?.publishedAt ?? now : null,
          expiresAt: expiration ? new Date(expiration + 'T23:59:59+08:00').toISOString() : null
        };
        if (existing) posts[posts.indexOf(existing)] = post;
        else posts.unshift(post);
        save();
        return post;
      }
    }
  }
  reject(404, 'This action is unavailable in the group preview.');
}
