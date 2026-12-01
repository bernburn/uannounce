
import express from 'express';
import multer from 'multer';
import path from 'node:path';
import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { rows, one, change, blobs, hosted } from './data.mjs';

const derive = promisify(scrypt);
const stamp = () => new Date().toISOString();
const later = hours => new Date(Date.now() + hours * 3600000).toISOString();
const key = () => randomUUID();
const app = express();
const port = Number(process.env.PORT || 3000);
const origin = process.env.APP_ORIGIN;
const listenHost = process.env.HOST || (hosted ? '0.0.0.0' : '127.0.0.1');
const demo = !hosted && listenHost === '127.0.0.1' && process.env.DEMO_MODE !== '0';
if (hosted && (!origin || !origin.startsWith('https://'))) throw new Error('Set APP_ORIGIN to the public HTTPS URL.');
const registrationSender = process.env.REGISTRATION_SENDER;
const registrationConnection = process.env.REGISTRATION_EMAIL_CONNECTION_STRING;
let registrationMail;
if (hosted && registrationSender && registrationConnection) {
  const { EmailClient } = await import('@azure/communication-email');
  registrationMail = new EmailClient(registrationConnection);
}
const registrationEnabled = demo || Boolean(registrationMail);
app.disable('x-powered-by');
if (hosted) app.set('trust proxy', 1);
app.use((req, res, next) => {
  res.set({
    'Content-Security-Policy': "default-src 'self'; img-src 'self' data:; style-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'same-origin'
  });
  next();
});
app.use('/api', (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  const expected = origin || ('http://' + req.get('host'));
  if (!['GET', 'HEAD'].includes(req.method) && req.get('origin') !== expected) {
    return res.status(403).json({ error: 'This request must come from the school portal.' });
  }
  next();
});
app.use(express.json({ limit: '40kb' }));

const categories = ['Academic', 'Events', 'Examinations', 'Class Suspensions', 'Enrollment', 'Administrative', 'Emergency'];
const priorities = ['Normal', 'Important', 'Urgent'];
const roles = ['admin', 'staff', 'teacher', 'student'];
const schoolDomain = 'ua.edu.ph';
const demoEmails = new Set(roles.map(role => role + '@campuswire.test'));
const hashToken = token => createHash('sha256').update(token).digest('hex');
const activeTime = () => ({ now: stamp() });
const userFields = 'id, name, email, role, active, protected';
const postFields = 'a.id,a.title,a.body,a.category,a.priority,a.status,a.authorId,a.createdAt,a.updatedAt,a.publishedAt,a.expiresAt,a.fileName,a.blobId,u.name AS author';
const joined = ' FROM [announcements] a JOIN [users] u ON a.authorId=u.id ';
const live = "a.status='published' AND (a.expiresAt IS NULL OR a.expiresAt>@now)";
const canWrite = user => ['admin', 'staff'].includes(user.role);
const canEdit = (user, post) => user.role === 'admin' || (user.role === 'staff' && post.authorId === user.id);
const isLive = post => post.status === 'published' && (!post.expiresAt || post.expiresAt > stamp());
const canRead = (user, post) => post.status !== 'deleted' && (isLive(post) || canEdit(user, post));
const present = ({ blobId, ...post }) => ({ ...post, hasAttachment: Boolean(blobId) });
const byId = id => one('SELECT ' + postFields + joined + 'WHERE a.id=@id', { id });
const clean = value => typeof value === 'string' ? value.trim() : '';
const validEmail = email => email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
const isSchoolEmail = email => validEmail(email) && email.toLowerCase().endsWith('@' + schoolDomain);
const canSignInWithEmail = email => isSchoolEmail(email) || (demo && demoEmails.has(email));
const passwordOK = value => typeof value === 'string' && value.length >= 12 && value.length <= 128;
const cookieOptions = { httpOnly: true, secure: hosted, sameSite: 'lax', path: '/' };
const fail = (status, message) => { throw Object.assign(new Error(message), { status }); };

async function hashPassword(password, salt = randomBytes(16).toString('hex')) {
  return salt + ':' + Buffer.from(await derive(password, salt, 64)).toString('hex');
}
const dummy = await hashPassword(randomBytes(20).toString('hex'));
async function verify(password, encoded) {
  const candidate = await hashPassword(password, encoded.split(':')[0]);
  return timingSafeEqual(Buffer.from(candidate), Buffer.from(encoded));
}
async function addUser({ name, email, role, password, protected: safeguard = 0 }) {
  const id = key();
  await change('INSERT INTO [users] (id,name,email,role,password,protected) VALUES (@id,@name,@email,@role,@password,@safeguard)',
    { id, name, email, role, password: await hashPassword(password), safeguard });
  return id;
}

if (demo) {
  const demoUsers = [
    ['Alex Santos','admin'],['Mara Reyes','staff'],['Jordan Cruz','teacher'],['Sam Garcia','student']
  ];
  for (const [name, role] of demoUsers) {
    const email = role + '@campuswire.test';
    if (!(await one('SELECT id FROM [users] WHERE email=@email', { email }))) {
      await addUser({ name, email, role, password: 'CampusDemo!2026', protected: role === 'admin' ? 1 : 0 });
    }
  }
  const owner = await one("SELECT id FROM [users] WHERE email='staff@campuswire.test'");
  const samples = [
    ['Campus assembly this Friday','Administrative','Urgent','All students and teachers are invited to the school assembly. Please be at the covered court by 8:00 AM. Class advisers will share seating assignments before the assembly.'],
    ['Midterm examination schedule','Examinations','Important','The midterm examinations will be held across three school days. Check with your subject teachers for room assignments and bring your school ID each day.'],
    ['Student organization fair','Events','Normal','Meet student organizations at the activity center from 1:00 to 4:00 PM. New and returning students are welcome to sign up.'],
    ['Library hours for exam week','Academic','Normal','The library will extend its weekday hours until 7:00 PM during examination week. Study rooms can be reserved at the circulation desk.'],
    ['Enrollment advising appointments','Enrollment','Important','Schedule an advising appointment with your program adviser before enrolling. Bring a copy of your latest class schedule.'],
    ['Campus clean-up volunteer sign-ups','Events','Normal','Volunteers can register through their class representatives. Meet at the main gate on the morning of the activity.']
  ];
  for (const [index, [title, category, priority, body]] of samples.entries()) {
    const id = 'sample-' + (index + 1);
    if (await one('SELECT id FROM [announcements] WHERE id=@id', { id })) continue;
    const now = later(-index * 14);
    await change("INSERT INTO [announcements] (id,title,body,category,priority,status,authorId,createdAt,updatedAt,publishedAt) VALUES (@id,@title,@body,@category,@priority,'published',@authorId,@now,@now,@now)",
      { id, title, body, category, priority, authorId: owner.id, now });
  }
} else {
  const email = clean(process.env.INITIAL_ADMIN_EMAIL).toLowerCase();
  const password = process.env.INITIAL_ADMIN_PASSWORD;
  const admins = await rows("SELECT email FROM [users] WHERE role='admin' AND active=1");
  if (!admins.some(account => isSchoolEmail(account.email))) {
    if (!isSchoolEmail(email) || !passwordOK(password)) throw new Error('Set INITIAL_ADMIN_EMAIL to an @ua.edu.ph address and provide INITIAL_ADMIN_PASSWORD (12–128 characters).');
    await addUser({ name: 'School Administrator', email, role: 'admin', password, protected: 1 });
  }
}
await change('DELETE FROM [sessions] WHERE expiresAt<=@now', activeTime());

const attempts = new Map();
const registrationAttempts = new Map();
function countAttempt(store, ip, limit, message) {
  const now = Date.now();
  for (const [key, entry] of store) if (entry.until <= now) store.delete(key);
  const entry = store.get(ip) || { count: 0, until: now + 10 * 60000 };
  if (entry.count >= limit || (!store.has(ip) && store.size >= 5000)) fail(429, message);
  entry.count++;
  store.set(ip, entry);
  return entry;
}
app.get('/api/config', (req, res) => res.json({ demo, categories, priorities, schoolDomain, registrationEnabled }));
app.get('/api/health', async (req, res) => {
  await one('SELECT 1 AS ok');
  res.json({ ok: true });
});
app.post('/api/login', async (req, res) => {
  const email = clean(req.body?.email).toLowerCase();
  const password = req.body?.password;
  const entry = countAttempt(attempts, req.ip, 20, 'Too many sign-in attempts. Try again in a few minutes.');
  if (!canSignInWithEmail(email)) fail(401, 'Use your @' + schoolDomain + ' school email.');
  if (!passwordOK(password)) fail(401, 'Check your email and password.');
  const user = await one('SELECT ' + userFields + ', password FROM [users] WHERE email=@email', { email });
  const valid = await verify(password, user?.password || dummy);
  if (!valid || !user?.active) fail(401, 'Check your email and password.');
  entry.count--;
  const token = randomBytes(32).toString('hex');
  const expiresAt = later(12);
  await change('INSERT INTO [sessions] (token,userId,expiresAt) VALUES (@token,@userId,@expiresAt)',
    { token: hashToken(token), userId: user.id, expiresAt });
  res.cookie('campuswire', token, { ...cookieOptions, maxAge: 12 * 3600000 });
  const { password: _, ...profile } = user;
  res.json(profile);
});

function checkRegistration(req, res, next) {
  if (!registrationEnabled) fail(404, 'Self-registration is unavailable.');
  countAttempt(registrationAttempts, req.ip, 30, 'Too many registration attempts. Try again in a few minutes.');
  next();
}
app.post('/api/registration', checkRegistration, async (req, res) => {
  const email = clean(req.body?.email).toLowerCase();
  if (!isSchoolEmail(email)) fail(400, 'Enter an @' + schoolDomain + ' school email.');
  const accepted = () => res.status(202).json({ accepted: true });
  if (await one('SELECT id FROM [users] WHERE email=@email', { email })) return accepted();
  const now = stamp();
  await change('DELETE FROM [registration_requests] WHERE expiresAt<=@now', { now });
  const token = randomBytes(32).toString('hex');
  const tokenHash = hashToken(token);
  try {
    await change('INSERT INTO [registration_requests] (email,tokenHash,expiresAt) VALUES (@email,@tokenHash,@expiresAt)',
      { email, tokenHash, expiresAt: later(15 / 60) });
  } catch (error) {
    if (await one('SELECT email FROM [registration_requests] WHERE email=@email', { email })) return accepted();
    throw error;
  }
  const route = '/#verify=' + token;
  if (demo) return res.status(202).json({ accepted: true, demoLink: route });
  const link = new URL(route, origin).href;
  try {
    await registrationMail.beginSend({
      senderAddress: registrationSender,
      recipients: { to: [{ address: email }] },
      content: {
        subject: 'Verify your UAnnounce school email',
        plainText: 'Open this link within 15 minutes to verify your school email and create your UAnnounce account:\n\n' +
          link + '\n\nYou can ignore this email if you did not request an account.'
      }
    }, { abortSignal: AbortSignal.timeout(12000) });
  } catch {
    await change('DELETE FROM [registration_requests] WHERE tokenHash=@tokenHash', { tokenHash });
    console.error('Registration email submission failed.');
  }
  return accepted();
});
app.post('/api/registration/complete', checkRegistration, async (req, res) => {
  const name = clean(req.body?.name);
  const { token, password } = req.body || {};
  if (!name || name.length > 100 || !passwordOK(password)) fail(400, 'Enter a name and a password of 12–128 characters.');
  const invalidLink = () => fail(400, 'This verification link is invalid, expired, or already used.');
  if (typeof token !== 'string' || !/^[a-f0-9]{64}$/.test(token)) invalidLink();
  const tokenHash = hashToken(token);
  const pending = await one('SELECT email FROM [registration_requests] WHERE tokenHash=@tokenHash AND expiresAt>@now',
    { tokenHash, ...activeTime() });
  if (!pending || !isSchoolEmail(pending.email)) invalidLink();
  const values = { id: key(), name, password: await hashPassword(password), tokenHash, now: stamp() };
  let added;
  try {
    added = await change("INSERT INTO [users] (id,name,email,password,role) SELECT @id,@name,r.email,@password,'student' FROM [registration_requests] r WHERE r.tokenHash=@tokenHash AND r.expiresAt>@now AND NOT EXISTS (SELECT 1 FROM [users] u WHERE u.email=r.email)", values);
  } catch (error) {
    if (await one('SELECT id FROM [users] WHERE email=@email', { email: pending.email })) invalidLink();
    throw error;
  }
  if (!added) invalidLink();
  await change('DELETE FROM [registration_requests] WHERE tokenHash=@tokenHash', { tokenHash })
    .catch(() => console.error('Registration token cleanup failed.'));
  res.status(201).json({ created: true });
});

app.use('/api', async (req, res, next) => {
  const token = req.get('cookie')?.match(/(?:^|;\s*)campuswire=([a-f0-9]{64})(?:;|$)/)?.[1];
  if (!token) fail(401, 'Sign in to access the portal.');
  req.token = hashToken(token);
  req.user = await one('SELECT u.id,u.name,u.email,u.role,u.active,u.protected FROM [sessions] s JOIN [users] u ON s.userId=u.id WHERE s.token=@token AND s.expiresAt>@now AND u.active=1',
    { token: req.token, ...activeTime() });
  if (!req.user || !canSignInWithEmail(req.user.email)) fail(401, 'Your session has ended. Sign in again.');
  next();
});
app.get('/api/me', (req, res) => res.json(req.user));
app.post('/api/logout', async (req, res) => {
  await change('DELETE FROM [sessions] WHERE token=@token', { token: req.token });
  res.clearCookie('campuswire', cookieOptions).sendStatus(204);
});

app.get('/api/announcements', async (req, res) => {
  const { user } = req;
  const managed = req.query.scope === 'manage';
  if (managed && !canWrite(user)) fail(403, 'You do not have announcement management access.');
  const condition = managed ? "a.status<>'deleted'" + (user.role === 'admin' ? '' : ' AND a.authorId=@authorId') : live;
  const params = managed ? (user.role === 'admin' ? {} : { authorId: user.id }) : activeTime();
  const posts = await rows('SELECT ' + postFields + joined + 'WHERE ' + condition + ' ORDER BY a.createdAt DESC', params);
  res.json(posts.map(present));
});
app.get('/api/announcements/:id', async (req, res) => {
  const post = await byId(req.params.id);
  if (!post || !canRead(req.user, post)) fail(404, 'Announcement not found.');
  res.json(present(post));
});

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 8, fieldSize: 26000, parts: 10 } }).single('attachment');
const writers = (req, res, next) => { if (!canWrite(req.user)) fail(403, 'Only authorized staff can manage announcements.'); next(); };
function fileMetadata(file) {
  const bytes = file.buffer;
  const type = bytes.subarray(0, 5).toString() === '%PDF-' ? 'application/pdf'
    : bytes.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex')) ? 'image/png'
    : bytes.subarray(0, 3).equals(Buffer.from('ffd8ff', 'hex')) ? 'image/jpeg' : '';
  const ext = path.extname(file.originalname).toLowerCase();
  const extensions = { 'application/pdf': ['.pdf'], 'image/png': ['.png'], 'image/jpeg': ['.jpg', '.jpeg'] };
  if (!extensions[type]?.includes(ext)) fail(400, 'Upload a PDF, PNG, or JPEG file.');
  const base = path.basename(file.originalname, ext).replace(/[^a-z0-9 ._-]/gi, '_').slice(0, 125);
  return { blobId: key(), fileName: (base || 'attachment') + ext, fileType: type };
}
function postInput(body) {
  const title = clean(body.title);
  const content = clean(body.body);
  const { category, priority, status } = body;
  if (!title || title.length > 150 || !content || content.length > 6000) fail(400, 'Enter a title and message within the displayed limits.');
  if (!categories.includes(category) || !priorities.includes(priority) || !['draft','published','archived'].includes(status)) fail(400, 'Choose a valid category, priority, and status.');
  let expiresAt = null;
  const date = clean(body.expiration);
  if (date) {
    const parsed = new Date(date + 'T15:59:59.999Z');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(+parsed) || !parsed.toISOString().startsWith(date)) fail(400, 'Choose a valid expiration date.');
    expiresAt = parsed.toISOString();
  }
  if (status === 'published' && expiresAt && expiresAt <= stamp()) fail(400, 'Choose an expiration date that has not passed.');
  return { title, body: content, category, priority, status, expiresAt };
}
async function savePost(req, res) {
  const existing = req.params.id ? await byId(req.params.id) : null;
  if (req.params.id && (!existing || existing.status === 'deleted' || !canEdit(req.user, existing))) fail(404, 'Announcement not found.');
  const input = postInput(req.body || {});
  if (existing && req.body.expectedUpdate !== existing.updatedAt) fail(409, 'This announcement changed. Reopen it and try again.');
  if (!existing && input.status === 'archived') fail(400, 'Save a draft or publish the announcement first.');
  const now = existing ? new Date(Math.max(Date.now(), Date.parse(existing.updatedAt) + 1)).toISOString() : stamp();
  const id = existing?.id || key();
  const publishedAt = existing?.publishedAt || (input.status === 'published' ? now : null);
  const newFile = req.file ? fileMetadata(req.file) : null;
  const keep = existing?.blobId && req.body.removeAttachment !== '1';
  const previous = keep ? await one('SELECT blobId,fileName,fileType FROM [announcements] WHERE id=@id', { id }) : null;
  const attachment = newFile || previous || { blobId: null, fileName: null, fileType: null };
  const values = { ...input, ...attachment, id, now, publishedAt };
  if (newFile) await blobs.put(newFile.blobId, req.file.buffer);
  try {
    if (existing) {
      const changes = await change('UPDATE [announcements] SET title=@title,body=@body,category=@category,priority=@priority,status=@status,updatedAt=@now,publishedAt=@publishedAt,expiresAt=@expiresAt,blobId=@blobId,fileName=@fileName,fileType=@fileType WHERE id=@id AND updatedAt=@previousUpdate AND status<>\'deleted\'',
        { ...values, previousUpdate: existing.updatedAt });
      if (!changes) fail(409, 'This announcement changed. Refresh and try again.');
    } else {
      await change('INSERT INTO [announcements] (id,title,body,category,priority,status,authorId,createdAt,updatedAt,publishedAt,expiresAt,blobId,fileName,fileType) VALUES (@id,@title,@body,@category,@priority,@status,@authorId,@now,@now,@publishedAt,@expiresAt,@blobId,@fileName,@fileType)',
        { ...values, authorId: req.user.id });
    }
  } catch (error) {
    if (newFile && error.status === 409) await blobs.remove(newFile.blobId).catch(() => {});
    throw error;
  }
  if (existing?.blobId && existing.blobId !== attachment.blobId) await blobs.remove(existing.blobId).catch(() => {});
  res.status(existing ? 200 : 201).json(present(await byId(id)));
}
app.post('/api/announcements', writers, upload, savePost);
app.put('/api/announcements/:id', writers, upload, savePost);
app.delete('/api/announcements/:id', writers, async (req, res) => {
  const post = await byId(req.params.id);
  if (!post || post.status === 'deleted' || !canEdit(req.user, post)) fail(404, 'Announcement not found.');
  if (req.user.role !== 'admin' && post.publishedAt) fail(403, 'Ask a system administrator to delete a previously published notice.');
  const deleted = await change("UPDATE [announcements] SET status='deleted',updatedAt=@now WHERE id=@id AND updatedAt=@previousUpdate AND status<>'deleted'",
    { id: post.id, now: stamp(), previousUpdate: post.updatedAt });
  if (!deleted) fail(409, 'This announcement changed. Refresh and try again.');
  res.sendStatus(204);
});
app.get('/api/announcements/:id/file', async (req, res) => {
  const post = await byId(req.params.id);
  if (!post?.blobId || !canRead(req.user, post)) fail(404, 'Attachment not found.');
  const data = await blobs.get(post.blobId);
  res.attachment(post.fileName).type('application/octet-stream').send(data);
});

app.get('/api/notifications', async (req, res) => {
  const notices = await rows('SELECT a.id,a.title,a.category,a.priority,a.publishedAt,r.readAt FROM [announcements] a LEFT JOIN [receipts] r ON r.announcementId=a.id AND r.userId=@userId WHERE ' + live + ' ORDER BY a.publishedAt DESC',
    { userId: req.user.id, ...activeTime() });
  res.json(notices);
});
app.post('/api/notifications/:id/read', async (req, res) => {
  const post = await byId(req.params.id);
  if (!post || !isLive(post)) fail(404, 'Notification not found.');
  const params = { userId: req.user.id, id: post.id, now: stamp() };
  try {
    await change('INSERT INTO [receipts] (userId,announcementId,readAt) VALUES (@userId,@id,@now)', params);
  } catch (error) {
    if (!(await one('SELECT readAt FROM [receipts] WHERE userId=@userId AND announcementId=@id', { userId: params.userId, id: params.id }))) throw error;
  }
  res.sendStatus(204);
});

app.use('/api/users', (req, res, next) => { if (req.user.role !== 'admin') fail(403, 'System administrator access is required.'); next(); });
app.get('/api/users', async (req, res) => res.json(await rows('SELECT ' + userFields + ' FROM [users] ORDER BY name')));
app.post('/api/users', async (req, res) => {
  const name = clean(req.body?.name);
  const email = clean(req.body?.email).toLowerCase();
  const { role, password } = req.body || {};
  if (!isSchoolEmail(email)) fail(400, 'Enter an @' + schoolDomain + ' school email.');
  if (!name || name.length > 100 || !roles.includes(role) || !passwordOK(password)) fail(400, 'Enter a valid name, role, and password of 12–128 characters.');
  let id;
  try {
    id = await addUser({ name, email, role, password });
  } catch (error) {
    if (await one('SELECT id FROM [users] WHERE email=@email', { email })) fail(409, 'An account already uses that email.');
    throw error;
  }
  res.status(201).json(await one('SELECT ' + userFields + ' FROM [users] WHERE id=@id', { id }));
});
app.patch('/api/users/:id', async (req, res) => {
  const id = req.params.id;
  const { role, active } = req.body || {};
  if (!roles.includes(role) || typeof active !== 'boolean') fail(400, 'Choose a valid role and account status.');
  const account = await one('SELECT ' + userFields + ' FROM [users] WHERE id=@id', { id });
  if (!account) fail(404, 'Account not found.');
  if ((account.protected || account.id === req.user.id) && (role !== account.role || !active)) fail(400, 'This account must remain an active administrator.');
  await change('UPDATE [users] SET role=@role,active=@active WHERE id=@id', { id, role, active: Number(active) });
  if (!active) await change('DELETE FROM [sessions] WHERE userId=@id', { id });
  res.json(await one('SELECT ' + userFields + ' FROM [users] WHERE id=@id', { id }));
});

app.use('/api', (req, res) => res.status(404).json({ error: 'Endpoint not found.' }));
app.use(express.static('dist'));
app.get('/', (req, res) => res.sendFile(path.resolve('dist/index.html')));
app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  if (error instanceof multer.MulterError) return res.status(400).json({ error: 'Upload one PDF, PNG, or JPEG file up to 5 MB.' });
  const status = error.status >= 400 && error.status < 500 ? error.status : 500;
  if (status === 500) console.error('Request error:', error.code || error.name);
  res.status(status).json({ error: status === 500 ? 'The portal could not complete your request.' : error.message });
});
app.listen(port, listenHost, () => console.log('UAnnounce listening on http://' + listenHost + ':' + port));
