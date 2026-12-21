import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import crypto from 'node:crypto';
import bcrypt from 'bcrypt';

const root = path.dirname(fileURLToPath(import.meta.url));

try {
  if (typeof process.loadEnvFile === 'function') {
    process.loadEnvFile(path.join(root, '.env'));
  }
} catch (error) {
  if (error?.code !== 'ENOENT') console.warn('Could not load .env:', error.message);
}

const port = Number(process.env.PORT || 4173);
const dataDir = path.resolve(root, process.env.DATA_DIR || 'server-data');
const accountsFile = path.join(dataDir, 'accounts.json');
const resetsFile = path.join(dataDir, 'password-resets.json');
const bookingsFile = path.join(dataDir, 'bookings.json');
const productsFile = path.join(dataDir, 'products.json');
const reviewsFile = path.join(dataDir, 'reviews.json');
const distDir = path.join(root, 'dist');

const BREVO_API_KEY = process.env.BREVO_API_KEY;
const BREVO_SENDER_EMAIL = process.env.BREVO_SENDER_EMAIL;
const BREVO_SENDER_NAME = process.env.BREVO_SENDER_NAME || 'FLOREA';
const SITE_URL = process.env.SITE_URL || 'http://127.0.0.1:5173';
const ADMIN_EMAIL = process.env.ADMIN_EMAIL;
const PASSWORD_SALT = process.env.PASSWORD_SALT || 'florea-demo-salt-change-me';
const BCRYPT_ROUNDS = 12;
const RESET_TTL_MS = 30 * 60 * 1000;

if (!process.env.PASSWORD_SALT || PASSWORD_SALT === 'florea-demo-salt-change-me') {
  console.warn('PASSWORD_SALT is not set or uses the default. Set a strong random value in .env.');
}

const mimeTypes = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
};

fs.mkdirSync(dataDir, { recursive: true });
if (!fs.existsSync(accountsFile)) fs.writeFileSync(accountsFile, '[]\n', 'utf8');
if (!fs.existsSync(resetsFile)) fs.writeFileSync(resetsFile, '[]\n', 'utf8');
if (!fs.existsSync(bookingsFile)) fs.writeFileSync(bookingsFile, '[]\n', 'utf8');
if (!fs.existsSync(productsFile)) fs.writeFileSync(productsFile, '[]\n', 'utf8');
if (!fs.existsSync(reviewsFile)) fs.writeFileSync(reviewsFile, '[]\n', 'utf8');

function readJsonFile(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function writeJsonFile(file, data) {
  const temp = `${file}.${process.pid}.${crypto.randomBytes(6).toString('hex')}.tmp`;
  try {
    fs.writeFileSync(temp, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
    fs.renameSync(temp, file);
  } catch (error) {
    if (fs.existsSync(temp)) fs.unlinkSync(temp);
    throw error;
  }
}

function readBookings() {
  return readJsonFile(bookingsFile);
}

function writeBookings(bookings) {
  writeJsonFile(bookingsFile, bookings);
}

function readProducts() {
  return readJsonFile(productsFile);
}

function writeProducts(products) {
  writeJsonFile(productsFile, products);
}

function readReviews() {
  return readJsonFile(reviewsFile);
}

function writeReviews(reviews) {
  writeJsonFile(reviewsFile, reviews);
}

function readAccounts() {
  return readJsonFile(accountsFile);
}

function writeAccounts(accounts) {
  writeJsonFile(accountsFile, accounts);
}

function readResets() {
  return readJsonFile(resetsFile);
}

function writeResets(resets) {
  writeJsonFile(resetsFile, resets);
}

function normalizeEmail(value) {
  return String(value || '').trim().toLowerCase();
}

function isValidEmail(email) {
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function publicUser(account) {
  return {
    id: account.id || account.email,
    name: account.name || account.email,
    email: account.email,
  };
}

function clientIp(request) {
  return request.socket.remoteAddress || 'unknown';
}

function isAdminAccount(account) {
  return Boolean(account.role === 'admin' || (ADMIN_EMAIL && normalizeEmail(account.email) === normalizeEmail(ADMIN_EMAIL)));
}

const sessions = new Map();
const SESSION_TTL_MS = 24 * 60 * 60 * 1000;

function authenticate(request) {
  const auth = String(request.headers.authorization || '');
  const match = /^Bearer\s+(.+)$/i.exec(auth);
  if (!match) return null;
  return getSession(match[1]);
}

function createSession(account) {
  const token = generateToken();
  const now = Date.now();
  sessions.set(token, {
    token,
    userId: account.id,
    email: account.email,
    isAdmin: isAdminAccount(account),
    createdAt: now,
    expiresAt: now + SESSION_TTL_MS,
  });
  return token;
}

function getSession(token) {
  if (!token) return null;
  const session = sessions.get(token);
  if (!session) return null;
  if (session.expiresAt < Date.now()) {
    sessions.delete(token);
    return null;
  }
  return session;
}

function destroySession(token) {
  if (token) sessions.delete(token);
}

function cleanupSessions() {
  const now = Date.now();
  for (const [token, session] of sessions.entries()) {
    if (session.expiresAt < now) sessions.delete(token);
  }
}
setInterval(cleanupSessions, 15 * 60 * 1000);

function isAdmin(request) {
  const session = authenticate(request);
  return Boolean(session && session.isAdmin);
}

function publicBaseUrl(request) {
  const host = request.headers.host;
  if (host && /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(host)) {
    return `http://${host}`;
  }
  return SITE_URL.replace(/\/+$/, '');
}

const rateBuckets = new Map();

function rateLimit(key, limit, windowMs) {
  const now = Date.now();
  const entries = (rateBuckets.get(key) || []).filter((time) => now - time < windowMs);
  if (entries.length >= limit) {
    rateBuckets.set(key, entries);
    return Math.max(1, Math.ceil((entries[0] + windowMs - now) / 1000));
  }
  entries.push(now);
  rateBuckets.set(key, entries);
  return 0;
}

async function hashPassword(password) {
  return bcrypt.hash(password, BCRYPT_ROUNDS);
}

async function verifyPassword(password, hash) {
  if (!hash) return { valid: false, needsRehash: false };
  if (hash.startsWith('$2')) {
    return { valid: await bcrypt.compare(password, hash), needsRehash: false };
  }
  const legacy = crypto.createHash('sha256').update(password + PASSWORD_SALT).digest('hex');
  return { valid: legacy === hash, needsRehash: legacy === hash };
}

function hashResetToken(token) {
  return crypto.createHmac('sha256', PASSWORD_SALT).update(token).digest('hex');
}

let dummyPasswordHash;
async function getDummyPasswordHash() {
  if (!dummyPasswordHash) dummyPasswordHash = await hashPassword(crypto.randomBytes(24).toString('hex'));
  return dummyPasswordHash;
}

function generateToken() {
  return crypto.randomBytes(32).toString('hex');
}

function sendJson(response, status, value, headers = {}) {
  response.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...headers,
  });
  response.end(JSON.stringify(value));
}

function sendRequestError(response, error) {
  if (error && (error.message === 'Invalid JSON' || error.message === 'Request too large')) {
    sendJson(response, 400, { error: 'invalidRequest' });
    return;
  }
  sendJson(response, 500, { error: 'serverError' });
}

function readJson(request) {
  return new Promise((resolve, reject) => {
    let body = '';
    request.on('data', (chunk) => {
      body += chunk;
      if (body.length > 1_000_000) reject(new Error('Request too large'));
    });
    request.on('end', () => {
      try { resolve(body ? JSON.parse(body) : {}); } catch { reject(new Error('Invalid JSON')); }
    });
  });
}

function today() {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60_000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 10);
}

function uniqueId() {
  const suffix = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `BK-${Date.now().toString(36).toUpperCase()}-${suffix}`;
}

function slugifyId(name) {
  return String(name || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'product';
}

async function sendBrevoEmail(to, subject, htmlContent) {
  if (!BREVO_API_KEY) {
    throw new Error('Brevo API key not configured');
  }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10_000);
  try {
    const response = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        'api-key': BREVO_API_KEY,
      },
      body: JSON.stringify({
        sender: { email: BREVO_SENDER_EMAIL, name: BREVO_SENDER_NAME },
        to: [{ email: to }],
        subject,
        htmlContent,
      }),
      signal: controller.signal,
    });
    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Brevo API error: ${response.status} ${errorText}`);
    }
    return response.json();
  } finally {
    clearTimeout(timeout);
  }
}

const server = http.createServer(async (request, response) => {
  const url = new URL(request.url, `http://${request.headers.host}`);

  if (url.pathname === '/api/bookings' && request.method === 'GET') {
    if (!isAdmin(request)) {
      sendJson(response, 403, { error: 'adminRequired' });
      return;
    }
    const bookings = readBookings().sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    sendJson(response, 200, bookings);
    return;
  }

  if (url.pathname === '/api/bookings' && request.method === 'POST') {
    try {
      const body = await readJson(request);
      const required = ['productId', 'productName', 'customerName', 'phone', 'date', 'time', 'quantity'];
      if (required.some((key) => body[key] === undefined || body[key] === null || String(body[key]).trim() === '') || Number(body.quantity) < 1) {
        sendJson(response, 400, { error: 'Заполните все обязательные поля корректно.' });
        return;
      }
      if (body.date < today()) {
        sendJson(response, 400, { error: 'Нельзя выбрать прошедшую дату.' });
        return;
      }

      const booking = {
        id: uniqueId(),
        productId: String(body.productId),
        productName: String(body.productName),
        customerName: String(body.customerName).trim(),
        phone: String(body.phone).trim(),
        date: String(body.date),
        time: String(body.time),
        quantity: Number(body.quantity),
        comment: String(body.comment || '').trim(),
        status: 'Pending',
        createdAt: new Date().toISOString(),
      };
      const bookings = readBookings();
      bookings.push(booking);
      writeBookings(bookings);
      sendJson(response, 201, booking);
    } catch (error) {
      sendJson(response, 400, { error: error.message });
    }
    return;
  }

  if (url.pathname.startsWith('/api/bookings/') && request.method === 'PATCH') {
    const id = decodeURIComponent(url.pathname.slice('/api/bookings/'.length));
    try {
      if (!requireAdmin()) {
        sendJson(response, 403, { error: 'adminRequired' });
        return;
      }
      const body = await readJson(request);
      if (!['Pending', 'Confirmed', 'Cancelled'].includes(body.status)) {
        sendJson(response, 400, { error: 'Недопустимый статус бронирования.' });
        return;
      }
      const bookings = readBookings();
      const index = bookings.findIndex((booking) => booking.id === id);
      if (index === -1) {
        sendJson(response, 404, { error: 'Бронирование не найдено.' });
        return;
      }
      bookings[index] = { ...bookings[index], status: body.status, updatedAt: new Date().toISOString() };
      writeBookings(bookings);
      sendJson(response, 200, bookings[index]);
    } catch (error) {
      sendJson(response, 400, { error: error.message });
    }
    return;
  }

  if (url.pathname === '/api/products' && request.method === 'GET') {
    try {
      const products = readProducts();
      sendJson(response, 200, products);
    } catch (error) {
      sendRequestError(response, error);
    }
    return;
  }

  function requireAdmin() {
    return isAdmin(request);
  }

  if (url.pathname === '/api/products' && request.method === 'POST') {
    try {
      if (!requireAdmin()) {
        sendJson(response, 403, { error: 'adminRequired' });
        return;
      }
      const body = await readJson(request);
      const name = String(body.name || '').trim();
      const category = String(body.category || 'roses');
      const price = Number(body.price);
      const stems = Number(body.stems);
      const rating = Number(body.rating) || 4.9;
      const image = String(body.image || '/images/pink-rose-bouquet.jpg');
      const gallery = Array.isArray(body.gallery) ? body.gallery.slice() : [image];
      const description = String(body.description || '');
      const composition = String(body.composition || '');
      const detailedDescription = String(body.detailedDescription || description);
      const colors = Array.isArray(body.colors) ? body.colors : ['#e9879d'];
      const sizes = Array.isArray(body.sizes) && body.sizes.length ? body.sizes : ['S', 'M', 'L'];
      const packaging = String(body.packaging || '');
      const quality = String(body.quality || '');
      const usage = String(body.usage || '');
      const delivery = String(body.delivery || '');
      const occasions = String(body.occasions || '');
      const careTips = String(body.careTips || '');
      const features = Array.isArray(body.features) ? body.features : [];

      if (!name) {
        sendJson(response, 400, { error: 'nameRequired' });
        return;
      }
      if (!category) {
        sendJson(response, 400, { error: 'categoryRequired' });
        return;
      }
      if (!Number.isFinite(price) || price < 0) {
        sendJson(response, 400, { error: 'invalidPrice' });
        return;
      }
      if (!Number.isFinite(stems) || stems < 1) {
        sendJson(response, 400, { error: 'invalidStems' });
        return;
      }

      const products = readProducts();
      if (products.some((item) => item.name.toLowerCase() === name.toLowerCase())) {
        sendJson(response, 409, { error: 'nameExists' });
        return;
      }
      const id = String(body.id || slugifyId(name));
      if (products.some((item) => item.id === id)) {
        sendJson(response, 409, { error: 'idExists' });
        return;
      }

      const product = {
        id,
        name,
        category,
        price,
        rating: Number.isFinite(rating) ? rating : 4.9,
        stems,
        image,
        gallery,
        colors,
        composition,
        description,
        overview: String(body.overview || description),
        features,
        packaging,
        quality,
        usage,
        delivery,
        detailedDescription,
        occasions,
        careTips,
        sizes,
        archived: Boolean(body.archived),
        createdAt: new Date().toISOString(),
      };
      products.push(product);
      writeProducts(products);
      sendJson(response, 201, product);
    } catch (error) {
      sendRequestError(response, error);
    }
    return;
  }

  if (url.pathname.startsWith('/api/products/') && (request.method === 'PATCH' || request.method === 'DELETE')) {
    const id = decodeURIComponent(url.pathname.slice('/api/products/'.length));
    try {
      if (!requireAdmin()) {
        sendJson(response, 403, { error: 'adminRequired' });
        return;
      }
      const products = readProducts();
      const index = products.findIndex((item) => item.id === id);
      if (index === -1) {
        sendJson(response, 404, { error: 'productNotFound' });
        return;
      }

      if (request.method === 'DELETE') {
        const bookings = readBookings();
        if (bookings.some((booking) => booking.productId === id)) {
          sendJson(response, 409, { error: 'productInOrders' });
          return;
        }
        products.splice(index, 1);
        writeProducts(products);
        sendJson(response, 200, { ok: true, id });
        return;
      }

      const body = await readJson(request);
      const next = { ...products[index] };
      let changed = false;
      const updatable = [
        'name', 'category', 'price', 'rating', 'stems', 'image', 'gallery', 'colors',
        'composition', 'description', 'overview', 'features', 'packaging', 'quality',
        'usage', 'delivery', 'detailedDescription', 'occasions', 'careTips', 'sizes',
      ];
      for (const key of updatable) {
        if (key in body) {
          next[key] = body[key];
          changed = true;
        }
      }
      if ('archived' in body) {
        next.archived = Boolean(body.archived);
        changed = true;
      }
      if (body.name && String(body.name).toLowerCase() !== next.name.toLowerCase()) {
        if (products.some((item) => item.id !== id && item.name.toLowerCase() === String(body.name).toLowerCase())) {
          sendJson(response, 409, { error: 'nameExists' });
          return;
        }
      }
      if (!changed) {
        sendJson(response, 200, products[index]);
        return;
      }
      products[index] = next;
      writeProducts(products);
      sendJson(response, 200, products[index]);
    } catch (error) {
      sendRequestError(response, error);
    }
    return;
  }

  if (url.pathname === '/api/reviews' && request.method === 'GET') {
    try {
      const productId = url.searchParams.get('productId');
      const status = url.searchParams.get('status');
      if (!productId && !isAdmin(request)) {
        sendJson(response, 403, { error: 'adminRequired' });
        return;
      }
      const reviews = readReviews().filter((review) => {
        if (productId && review.productId !== productId) return false;
        if (status && review.status !== status) return false;
        return true;
      });
      reviews.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      sendJson(response, 200, reviews);
    } catch (error) {
      sendRequestError(response, error);
    }
    return;
  }

  if (url.pathname === '/api/reviews' && request.method === 'POST') {
    try {
      const body = await readJson(request);

      const ipRetry = rateLimit(`review:ip:${clientIp(request)}`, 10, 60 * 60 * 1000);
      if (ipRetry) {
        sendJson(response, 429, { error: 'tooManyRequests' }, { 'Retry-After': String(ipRetry) });
        return;
      }

      const productId = String(body.productId || '').trim();
      const author = String(body.author || '').trim();
      const rating = Number(body.rating);
      const text = String(body.text || '').trim();

      if (!productId) {
        sendJson(response, 400, { error: 'productIdRequired' });
        return;
      }
      if (!author || author.length < 1 || author.length > 100) {
        sendJson(response, 400, { error: 'invalidAuthor' });
        return;
      }
      if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
        sendJson(response, 400, { error: 'invalidRating' });
        return;
      }
      if (!text || text.length < 1 || text.length > 1000) {
        sendJson(response, 400, { error: 'invalidText' });
        return;
      }

      const review = {
        id: `RV-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
        productId,
        author,
        rating,
        text,
        status: 'pending',
        createdAt: new Date().toISOString(),
      };
      const reviews = readReviews();
      reviews.push(review);
      writeReviews(reviews);
      sendJson(response, 201, review);
    } catch (error) {
      sendRequestError(response, error);
    }
    return;
  }

  if (url.pathname.startsWith('/api/reviews/') && (request.method === 'PATCH' || request.method === 'DELETE')) {
    const id = decodeURIComponent(url.pathname.slice('/api/reviews/'.length));
    try {
      if (!requireAdmin()) {
        sendJson(response, 403, { error: 'adminRequired' });
        return;
      }
      const reviews = readReviews();
      const index = reviews.findIndex((item) => item.id === id);
      if (index === -1) {
        sendJson(response, 404, { error: 'reviewNotFound' });
        return;
      }

      if (request.method === 'DELETE') {
        reviews.splice(index, 1);
        writeReviews(reviews);
        sendJson(response, 200, { ok: true, id });
        return;
      }

      const body = await readJson(request);
      if (body.status && !['pending', 'approved', 'rejected'].includes(body.status)) {
        sendJson(response, 400, { error: 'invalidStatus' });
        return;
      }
      if ('status' in body) {
        reviews[index] = { ...reviews[index], status: body.status, updatedAt: new Date().toISOString() };
        writeReviews(reviews);
        sendJson(response, 200, reviews[index]);
        return;
      }
      sendJson(response, 400, { error: 'noChanges' });
    } catch (error) {
      sendRequestError(response, error);
    }
    return;
  }

  if (url.pathname === '/api/auth/register' && request.method === 'POST') {
    try {
      const body = await readJson(request);

      const ipRetry = rateLimit(`register:ip:${clientIp(request)}`, 5, 60 * 60 * 1000);
      if (ipRetry) {
        sendJson(response, 429, { error: 'tooManyRequests' }, { 'Retry-After': String(ipRetry) });
        return;
      }

      const name = String(body.name || '').trim();
      const email = normalizeEmail(body.email);
      const password = String(body.password ?? '');

      if (!name || name.length > 100) {
        sendJson(response, 400, { error: 'invalidRegistration' });
        return;
      }
      if (!isValidEmail(email)) {
        sendJson(response, 400, { error: 'invalidEmail' });
        return;
      }
      if (password.length < 6 || Buffer.byteLength(password, 'utf8') > 72) {
        sendJson(response, 400, { error: 'passwordTooShort' });
        return;
      }

      const accounts = readAccounts();
      if (accounts.some((account) => account.email === email)) {
        sendJson(response, 409, { error: 'emailExists' });
        return;
      }

      const passwordHash = await hashPassword(password);
      const account = {
        id: crypto.randomUUID(),
        name,
        email,
        passwordHash,
        createdAt: new Date().toISOString(),
      };
      accounts.push(account);
      writeAccounts(accounts);
      sendJson(response, 201, { user: publicUser(account) });
    } catch (error) {
      sendRequestError(response, error);
    }
    return;
  }

  if (url.pathname === '/api/auth/login' && request.method === 'POST') {
    try {
      const body = await readJson(request);
      const email = normalizeEmail(body.email);
      const password = String(body.password ?? '');

      const ipRetry = rateLimit(`login:ip:${clientIp(request)}`, 10, 15 * 60 * 1000);
      if (ipRetry) {
        sendJson(response, 429, { error: 'tooManyRequests' }, { 'Retry-After': String(ipRetry) });
        return;
      }
      const emailRetry = rateLimit(`login:email:${email}`, 5, 15 * 60 * 1000);
      if (emailRetry) {
        sendJson(response, 429, { error: 'tooManyRequests' }, { 'Retry-After': String(emailRetry) });
        return;
      }

      if (!isValidEmail(email) || !password) {
        sendJson(response, 400, { error: 'invalidCredentials' });
        return;
      }

      const accounts = readAccounts();
      const account = accounts.find((item) => item.email === email);
      const result = await verifyPassword(password, account?.passwordHash || (await getDummyPasswordHash()));

      if (!account || !result.valid) {
        sendJson(response, 401, { error: 'invalidCredentials' });
        return;
      }

      if (result.needsRehash) {
        account.passwordHash = await hashPassword(password);
        account.updatedAt = new Date().toISOString();
        writeAccounts(accounts);
      }

      const sessionToken = createSession(account);
      sendJson(response, 200, {
        user: { ...publicUser(account), role: account.role, isAdmin: isAdminAccount(account) },
        sessionToken,
      });
    } catch (error) {
      sendRequestError(response, error);
    }
    return;
  }

  if (url.pathname === '/api/auth/logout' && request.method === 'POST') {
    try {
      const auth = String(request.headers.authorization || '');
      const match = /^Bearer\s+(.+)$/i.exec(auth);
      if (match) destroySession(match[1]);
      sendJson(response, 200, { ok: true });
    } catch {
      sendJson(response, 200, { ok: true });
    }
    return;
  }

  if (url.pathname === '/api/auth/forgot-password' && request.method === 'POST') {
    try {
      const body = await readJson(request);
      const email = normalizeEmail(body.email);

      const ipRetry = rateLimit(`forgot:ip:${clientIp(request)}`, 5, 15 * 60 * 1000);
      if (ipRetry) {
        sendJson(response, 429, { error: 'tooManyRequests' }, { 'Retry-After': String(ipRetry) });
        return;
      }
      const emailRetry = rateLimit(`forgot:email:${email}`, 3, 60 * 60 * 1000);
      if (emailRetry) {
        sendJson(response, 429, { error: 'tooManyRequests' }, { 'Retry-After': String(emailRetry) });
        return;
      }

      if (!isValidEmail(email)) {
        sendJson(response, 400, { error: 'invalidEmail' });
        return;
      }

      if (!BREVO_API_KEY || !BREVO_SENDER_EMAIL) {
        console.error('Brevo is not configured: set BREVO_API_KEY and BREVO_SENDER_EMAIL in .env');
        sendJson(response, 503, { error: 'emailNotConfigured' });
        return;
      }

      const accounts = readAccounts();
      const account = accounts.find((item) => item.email === email);

      if (account) {
        const resets = readResets();
        const token = generateToken();
        resets.push({
          tokenHash: hashResetToken(token),
          email,
          expiresAt: Date.now() + RESET_TTL_MS,
          used: false,
          createdAt: Date.now(),
        });
        writeResets(resets);

        const resetUrl = `${publicBaseUrl(request)}/reset-password?token=${token}`;
        const html = `
          <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; background: #fffaf7; color: #382c2b;">
            <h2 style="color: #c64b67;">FLOREA — Восстановление пароля</h2>
            <p>Вы запросили сброс пароля.</p>
            <p>Перейдите по ссылке ниже, чтобы создать новый пароль. Ссылка действительна 30 минут.</p>
            <a href="${resetUrl}" style="display: inline-block; padding: 12px 24px; background: #c64b67; color: #ffffff; text-decoration: none; border-radius: 6px; font-weight: 600;">Создать новый пароль</a>
            <p style="font-size: 12px; color: #897a76; margin-top: 20px;">Если вы не запрашивали этот сброс, проигнорируйте это письмо.</p>
          </div>
        `;

        try {
          await sendBrevoEmail(email, 'FLOREA — Восстановление пароля', html);
        } catch (emailError) {
          console.error('Brevo reset email failed:', emailError.message);
        }
      }

      sendJson(response, 200, { ok: true });
    } catch (error) {
      sendRequestError(response, error);
    }
    return;
  }

  if (url.pathname === '/api/auth/reset-password' && request.method === 'POST') {
    try {
      const body = await readJson(request);
      const token = typeof body.token === 'string' ? body.token : '';
      const password = typeof body.password === 'string' ? body.password : '';

      const ipRetry = rateLimit(`reset:ip:${clientIp(request)}`, 10, 15 * 60 * 1000);
      if (ipRetry) {
        sendJson(response, 429, { error: 'tooManyRequests' }, { 'Retry-After': String(ipRetry) });
        return;
      }

      if (!/^[a-f0-9]{64}$/.test(token)) {
        sendJson(response, 400, { error: 'invalidResetToken' });
        return;
      }
      if (password.length < 6 || Buffer.byteLength(password, 'utf8') > 72) {
        sendJson(response, 400, { error: 'passwordTooShort' });
        return;
      }

      const resets = readResets();
      const resetIndex = resets.findIndex((item) => item.tokenHash === hashResetToken(token) && !item.used && item.expiresAt > Date.now());

      if (resetIndex === -1) {
        sendJson(response, 400, { error: 'invalidResetToken' });
        return;
      }

      const reset = resets[resetIndex];
      const accounts = readAccounts();
      const accountIndex = accounts.findIndex((item) => item.email === reset.email);

      if (accountIndex === -1) {
        resets[resetIndex].used = true;
        writeResets(resets);
        sendJson(response, 400, { error: 'invalidResetToken' });
        return;
      }

      accounts[accountIndex] = {
        ...accounts[accountIndex],
        passwordHash: await hashPassword(password),
        updatedAt: new Date().toISOString(),
      };
      writeAccounts(accounts);

      resets[resetIndex].used = true;
      for (const item of resets) {
        if (item.email === reset.email && item !== reset) item.used = true;
      }
      writeResets(resets);

      sendJson(response, 200, { ok: true });
    } catch (error) {
      sendRequestError(response, error);
    }
    return;
  }

  if (url.pathname.startsWith('/api/auth/reset-password/') && request.method === 'GET') {
    try {
      const token = decodeURIComponent(url.pathname.slice('/api/auth/reset-password/'.length));
      if (!/^[a-f0-9]{64}$/.test(token)) {
        sendJson(response, 400, { error: 'invalidResetToken' });
        return;
      }

      const resets = readResets();
      const reset = resets.find((item) => item.tokenHash === hashResetToken(token) && !item.used && item.expiresAt > Date.now());

      if (!reset) {
        sendJson(response, 400, { error: 'invalidResetToken' });
        return;
      }

      sendJson(response, 200, { valid: true });
    } catch (error) {
      sendJson(response, 400, { error: 'invalidResetToken' });
    }
    return;
  }

  if (!fs.existsSync(distDir)) {
    sendJson(response, 404, { error: 'Not found' });
    return;
  }

  let filePath = path.join(distDir, decodeURIComponent(url.pathname === '/' ? 'index.html' : url.pathname.slice(1)));
  if (!filePath.startsWith(distDir)) {
    sendJson(response, 403, { error: 'Forbidden' });
    return;
  }
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) filePath = path.join(distDir, 'index.html');
  response.writeHead(200, { 'Content-Type': mimeTypes[path.extname(filePath)] || 'application/octet-stream' });
  fs.createReadStream(filePath).pipe(response);
});

server.listen(port, '127.0.0.1', () => {
  console.log(`FLOREA API listening at http://127.0.0.1:${port}`);
});
