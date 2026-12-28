import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import crypto from 'node:crypto';
import bcrypt from 'bcrypt';
import { pool, query } from './db.js';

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
const ordersFile = path.join(dataDir, 'orders.json');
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
const USE_DB = process.env.USE_DB === 'true';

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
if (!fs.existsSync(ordersFile)) fs.writeFileSync(ordersFile, '[]\n', 'utf8');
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

async function readBookingsFromDB() {
  const result = await query('SELECT id, product_id, product_name, customer_name, phone, date, time, quantity, comment, status, user_id, created_at, updated_at FROM bookings');
  return result.rows.map((row) => ({
    id: row.id,
    productId: row.product_id,
    productName: row.product_name,
    customerName: row.customer_name,
    phone: row.phone,
    date: row.date,
    time: row.time,
    quantity: row.quantity,
    comment: row.comment,
    status: row.status,
    userId: row.user_id || null,
    createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : row.created_at,
    updatedAt: row.updated_at instanceof Date ? row.updated_at.toISOString() : row.updated_at,
  }));
}

function writeBookings(bookings) {
  writeJsonFile(bookingsFile, bookings);
}

function readOrders() {
  return readJsonFile(ordersFile);
}

function writeOrders(orders) {
  writeJsonFile(ordersFile, orders);
}

async function readOrdersFromDB() {
  const result = await query(`SELECT id, order_number, customer_name, phone, email, items, total, delivery_method, address, date, time, note, payment_method, status, user_id, created_at, updated_at FROM orders ORDER BY created_at DESC`);
  return result.rows.map((row) => ({
    id: row.id,
    orderNumber: row.order_number,
    customerName: row.customer_name,
    phone: row.phone,
    email: row.email,
    items: row.items ?? [],
    total: row.total,
    deliveryMethod: row.delivery_method,
    address: row.address,
    date: row.date,
    time: row.time,
    note: row.note,
    paymentMethod: row.payment_method,
    status: row.status,
    userId: row.user_id || null,
    createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : row.created_at,
    updatedAt: row.updated_at instanceof Date ? row.updated_at.toISOString() : row.updated_at,
  }));
}

async function createOrderInDB(order) {
  const sql = `INSERT INTO orders (id, order_number, customer_name, phone, email, items, total, delivery_method, address, date, time, note, payment_method, status, user_id, created_at, updated_at)
    VALUES ($1,$2,$3,$4,$5,$6::jsonb,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)`;
  await query(sql, [
    order.id,
    order.orderNumber,
    order.customerName,
    order.phone,
    order.email,
    JSON.stringify(order.items),
    order.total,
    order.deliveryMethod,
    order.address,
    order.date,
    order.time,
    order.note,
    order.paymentMethod,
    order.status,
    order.userId ?? null,
    order.createdAt,
    order.updatedAt,
  ]);
  return order.id;
}

async function updateOrderStatusInDB(id, status) {
  const sql = `UPDATE orders SET status = $1, updated_at = $2 WHERE id = $3 RETURNING id`;
  const result = await query(sql, [status, new Date().toISOString(), id]);
  return result.rows[0]?.id ?? null;
}

function readProducts() {
  return readJsonFile(productsFile);
}

async function readProductsFromDB() {
  const result = await query('SELECT id, name, category, price, rating, stems, image, gallery, colors, composition, description, overview, features, packaging, quality, usage, delivery, detailed_description, occasions, care_tips, sizes, featured, archived, created_at FROM products');
  return result.rows.map((row) => ({
    id: row.id,
    name: row.name,
    category: row.category,
    price: row.price,
    rating: row.rating,
    stems: row.stems,
    image: row.image,
    gallery: row.gallery,
    colors: row.colors,
    composition: row.composition,
    description: row.description,
    overview: row.overview,
    features: row.features,
    packaging: row.packaging,
    quality: row.quality,
    usage: row.usage,
    delivery: row.delivery,
    detailedDescription: row.detailed_description,
    occasions: row.occasions,
    careTips: row.care_tips,
    sizes: row.sizes,
    featured: row.featured,
    archived: row.archived,
    createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : row.created_at,
  }));
}

function mapProductDbError(error) {
  if (error && error.code === '23505') {
    const mapped = new Error('nameExists');
    mapped.code = 'NAME_EXISTS';
    if (error) mapped.cause = error;
    return mapped;
  }
  return error;
}

const PRODUCT_COLUMN_MAP = {
  name: 'name',
  category: 'category',
  price: 'price',
  rating: 'rating',
  stems: 'stems',
  image: 'image',
  gallery: 'gallery',
  colors: 'colors',
  composition: 'composition',
  description: 'description',
  overview: 'overview',
  features: 'features',
  packaging: 'packaging',
  quality: 'quality',
  usage: 'usage',
  delivery: 'delivery',
  detailedDescription: 'detailed_description',
  occasions: 'occasions',
  careTips: 'care_tips',
  sizes: 'sizes',
  featured: 'featured',
  archived: 'archived',
};

async function createProductInDB(product) {
  const columns = [
    'id', 'name', 'category', 'price', 'rating', 'stems', 'image', 'gallery', 'colors',
    'composition', 'description', 'overview', 'features', 'packaging', 'quality', 'usage',
    'delivery', 'detailed_description', 'occasions', 'care_tips', 'sizes', 'featured', 'archived',
  ];
  const values = [
    product.id,
    product.name,
    product.category ?? 'roses',
    product.price,
    product.rating ?? 4.9,
    product.stems,
    product.image ?? '/images/pink-rose-bouquet.jpg',
    JSON.stringify(product.gallery ?? [product.image ?? '/images/pink-rose-bouquet.jpg']),
    JSON.stringify(product.colors ?? ['#e9879d']),
    product.composition ?? '',
    product.description ?? '',
    product.overview ?? product.description ?? '',
    JSON.stringify(product.features ?? []),
    product.packaging ?? '',
    product.quality ?? '',
    product.usage ?? '',
    product.delivery ?? '',
    product.detailedDescription ?? product.description ?? '',
    product.occasions ?? '',
    product.careTips ?? '',
    JSON.stringify(product.sizes && product.sizes.length ? product.sizes : ['S', 'M', 'L']),
    Boolean(product.featured),
    Boolean(product.archived),
  ];
  const placeholders = values.map((_, i) => `$${i + 1}`).join(',');
  const sql = `INSERT INTO products (${columns.join(',')}) VALUES (${placeholders}) RETURNING id`;
  const result = await query(sql, values);
  return result.rows[0]?.id ?? product.id;
}

async function updateProductInDB(id, updates) {
  const setClauses = [];
  const values = [];
  let idx = 1;
  for (const [key, column] of Object.entries(PRODUCT_COLUMN_MAP)) {
    if (Object.prototype.hasOwnProperty.call(updates, key) && updates[key] !== undefined) {
      let value = updates[key];
      if (['gallery', 'colors', 'features', 'sizes'].includes(key)) {
        value = JSON.stringify(value);
      }
      if (key === 'archived') value = Boolean(value);
      if (key === 'featured') value = Boolean(value);
      setClauses.push(`${column} = $${idx}`);
      values.push(value);
      idx += 1;
    }
  }
  if (setClauses.length === 0) return null;
  values.push(id);
  const sql = `UPDATE products SET ${setClauses.join(', ')} WHERE id = $${idx} RETURNING id`;
  const result = await query(sql, values);
  return result.rows[0]?.id ?? null;
}

async function deleteProductInDB(id) {
  if (!pool) throw new Error('PostgreSQL pool is not configured (DATABASE_URL missing).');
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const exists = await client.query('SELECT id FROM products WHERE id = $1', [id]);
    if (exists.rows.length === 0) {
      await client.query('ROLLBACK');
      const err = new Error('productNotFound');
      err.code = 'PRODUCT_NOT_FOUND';
      throw err;
    }
    const bookings = await client.query('SELECT 1 FROM bookings WHERE product_id = $1 LIMIT 1', [id]);
    if (bookings.rows.length > 0) {
      await client.query('ROLLBACK');
      const err = new Error('productInOrders');
      err.code = 'PRODUCT_IN_ORDERS';
      throw err;
    }
    const reviews = await client.query('SELECT 1 FROM reviews WHERE product_id = $1 LIMIT 1', [id]);
    if (reviews.rows.length > 0) {
      await client.query('ROLLBACK');
      const err = new Error('productInReviews');
      err.code = 'PRODUCT_IN_REVIEWS';
      throw err;
    }
    await client.query('DELETE FROM products WHERE id = $1', [id]);
    await client.query('COMMIT');
    return true;
  } catch (error) {
    try { await client.query('ROLLBACK'); } catch { /* ignore */ }
    throw error;
  } finally {
    client.release();
  }
}

function writeProducts(products) {
  writeJsonFile(productsFile, products);
}

function readReviews() {
  return readJsonFile(reviewsFile);
}

async function readReviewsFromDB() {
  const result = await query('SELECT id, product_id, author, rating, text, created_at, status FROM reviews');
  return result.rows.map((row) => ({
    id: row.id,
    productId: row.product_id,
    author: row.author,
    rating: row.rating,
    text: row.text,
    createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : row.created_at,
    status: row.status,
  }));
}

function writeReviews(reviews) {
  writeJsonFile(reviewsFile, reviews);
}

function readAccounts() {
  return readJsonFile(accountsFile);
}

async function readAccountsFromDB() {
  const result = await query('SELECT id, name, email, password_hash, role, created_at, updated_at FROM accounts');
  return result.rows.map((row) => ({
    id: row.id,
    name: row.name,
    email: row.email,
    passwordHash: row.password_hash,
    role: row.role,
    createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : row.created_at,
    updatedAt: row.updated_at instanceof Date ? row.updated_at.toISOString() : row.updated_at,
  }));
}

async function findAccountByEmailInDB(email) {
  const result = await query('SELECT id, name, email, password_hash, role, created_at, updated_at FROM accounts WHERE email = $1 LIMIT 1', [email]);
  const row = result.rows[0];
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    passwordHash: row.password_hash,
    role: row.role,
    createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : row.created_at,
    updatedAt: row.updated_at instanceof Date ? row.updated_at.toISOString() : row.updated_at,
  };
}

async function createAccountInDB(account) {
  const sql = `INSERT INTO accounts (id, name, email, password_hash, role, created_at, updated_at)
    VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`;
  const result = await query(sql, [
    account.id,
    account.name,
    account.email,
    account.passwordHash,
    account.role ?? null,
    account.createdAt ?? new Date().toISOString(),
    account.updatedAt ?? null,
  ]);
  return result.rows[0]?.id ?? account.id;
}

async function updateAccountPasswordInDB(id, passwordHash) {
  const sql = `UPDATE accounts SET password_hash = $1, updated_at = $2 WHERE id = $3 RETURNING id`;
  const result = await query(sql, [passwordHash, new Date().toISOString(), id]);
  return result.rows[0]?.id ?? null;
}


async function updateAccountInDB(id, updates) {
  const fields = [];
  const values = [];
  let idx = 1;
  if (updates.name !== undefined) { fields.push(`name = $${idx++}`); values.push(updates.name); }
  if (updates.email !== undefined) { fields.push(`email = $${idx++}`); values.push(updates.email); }
  if (updates.phone !== undefined) { fields.push(`phone = $${idx++}`); values.push(updates.phone); }
  if (fields.length === 0) return null;
  fields.push(`updated_at = $${idx++}`);
  values.push(new Date().toISOString());
  values.push(id);
  const sql = `UPDATE accounts SET ${fields.join(', ')} WHERE id = $${idx} RETURNING id, name, email, phone, role, created_at, updated_at`;
  const result = await query(sql, values);
  const row = result.rows[0];
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone || null,
    role: row.role,
    createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : row.created_at,
    updatedAt: row.updated_at instanceof Date ? row.updated_at.toISOString() : row.updated_at,
  };
}

function mapAccountDbError(error) {
  if (error && error.code === '23505') {
    const mapped = new Error('emailExists');
    mapped.code = 'EMAIL_EXISTS';
    if (error) mapped.cause = error;
    return mapped;
  }
  return error;
}

function writeAccounts(accounts) {
  writeJsonFile(accountsFile, accounts);
}

function readResets() {
  return readJsonFile(resetsFile);
}

async function readResetsFromDB() {
  const result = await query('SELECT token_hash, email, expires_at, used, created_at FROM password_resets');
  return result.rows.map((row) => ({
    tokenHash: row.token_hash,
    email: row.email,
    expiresAt: Number(row.expires_at),
    used: row.used,
    createdAt: Number(row.created_at),
  }));
}

async function createPasswordResetInDB(reset) {
  const sql = `INSERT INTO password_resets (token_hash, email, expires_at, used, created_at)
    VALUES ($1, $2, $3, $4, $5)`;
  await query(sql, [
    reset.tokenHash,
    reset.email,
    reset.expiresAt,
    reset.used ?? false,
    reset.createdAt,
  ]);
  return reset.tokenHash;
}

async function markPasswordResetUsedInDB(tokenHash) {
  const sql = `UPDATE password_resets SET used = TRUE WHERE token_hash = $1 RETURNING token_hash`;
  const result = await query(sql, [tokenHash]);
  return result.rows.length > 0;
}

async function markPasswordResetTokensUsedByEmailInDB(email) {
  const sql = `UPDATE password_resets SET used = TRUE WHERE email = $1`;
  const result = await query(sql, [email]);
  return result.rowCount ?? 0;
}

async function resetPasswordInDB(token, password) {
  if (!pool) throw new Error('PostgreSQL pool is not configured (DATABASE_URL missing).');
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const tokenHash = hashResetToken(token);
    const now = Date.now();
    const resetRes = await client.query(
      `SELECT token_hash, email, expires_at, used FROM password_resets
       WHERE token_hash = $1 AND used = FALSE AND expires_at > $2 LIMIT 1`,
      [tokenHash, now]
    );
    const reset = resetRes.rows[0];
    if (!reset) {
      await client.query('ROLLBACK');
      const err = new Error('invalidResetToken');
      err.code = 'INVALID_RESET_TOKEN';
      throw err;
    }
    const acctRes = await client.query('SELECT id FROM accounts WHERE email = $1 LIMIT 1', [reset.email]);
    if (acctRes.rows.length === 0) {
      await client.query('UPDATE password_resets SET used = TRUE WHERE email = $1', [reset.email]);
      await client.query('COMMIT');
      const err = new Error('invalidResetToken');
      err.code = 'INVALID_RESET_TOKEN';
      throw err;
    }
    const newHash = await hashPassword(password);
    await client.query('UPDATE accounts SET password_hash = $1, updated_at = $2 WHERE email = $3', [newHash, new Date().toISOString(), reset.email]);
    await client.query('UPDATE password_resets SET used = TRUE WHERE email = $1', [reset.email]);
    await client.query('COMMIT');
    return true;
  } catch (error) {
    try { await client.query('ROLLBACK'); } catch { /* ignore */ }
    throw error;
  } finally {
    client.release();
  }
}

async function findValidResetInDB(token) {
  const tokenHash = hashResetToken(token);
  const now = Date.now();
  const sql = `SELECT token_hash, email, expires_at, used, created_at
    FROM password_resets
    WHERE token_hash = $1 AND used = FALSE AND expires_at > $2
    LIMIT 1`;
  const result = await query(sql, [tokenHash, now]);
  const row = result.rows[0];
  if (!row) return null;
  return {
    tokenHash: row.token_hash,
    email: row.email,
    expiresAt: Number(row.expires_at),
    used: row.used,
    createdAt: Number(row.created_at),
  };
}

async function createReviewInDB(review) {
  const sql = `INSERT INTO reviews (id, product_id, author, rating, text, created_at, status)
    VALUES ($1, $2, $3, $4, $5, $6, $7)`;
  await query(sql, [
    review.id, review.productId, review.author, review.rating, review.text,
    review.createdAt, review.status,
  ]);
  return review.id;
}

async function updateReviewInDB(id, updates) {
  const setClauses = [];
  const values = [];
  let idx = 1;
  for (const [key, column] of Object.entries({ status: 'status' })) {
    if (Object.prototype.hasOwnProperty.call(updates, key) && updates[key] !== undefined) {
      setClauses.push(`${column} = $${idx}`);
      values.push(updates[key]);
      idx += 1;
    }
  }
  if (setClauses.length === 0) return null;
  values.push(id);
  const sql = `UPDATE reviews SET ${setClauses.join(', ')} WHERE id = $${idx} RETURNING id`;
  const result = await query(sql, values);
  return result.rows[0]?.id ?? null;
}

async function deleteReviewInDB(id) {
  const result = await query('DELETE FROM reviews WHERE id = $1 RETURNING id', [id]);
  return result.rowCount > 0;
}

async function createBookingInDB(booking) {
  const sql = `INSERT INTO bookings (id, product_id, product_name, customer_name, phone, date, time, quantity, comment, status, user_id, created_at, updated_at)
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)`;
  await query(sql, [
    booking.id, booking.productId, booking.productName, booking.customerName,
    booking.phone, booking.date, booking.time, booking.quantity, booking.comment,
    booking.status, booking.userId ?? null, booking.createdAt, booking.updatedAt,
  ]);
  return booking.id;
}

async function updateBookingInDB(id, updates) {
  const setClauses = [];
  const values = [];
  let idx = 1;
  for (const [key, column] of Object.entries({ status: 'status' })) {
    if (Object.prototype.hasOwnProperty.call(updates, key) && updates[key] !== undefined) {
      setClauses.push(`${column} = $${idx}`);
      values.push(updates[key]);
      idx += 1;
    }
  }
  values.push(new Date().toISOString());
  setClauses.push(`updated_at = $${idx}`);
  idx += 1;
  values.push(id);
  const sql = `UPDATE bookings SET ${setClauses.join(', ')} WHERE id = $${idx} RETURNING id`;
  const result = await query(sql, values);
  return result.rows[0]?.id ?? null;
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

import net from 'node:net';

function clientIp(request) {
  const remoteAddress = request.socket?.remoteAddress || '';
  if (net.isIP(remoteAddress)) return remoteAddress;
  return 'unknown';
}

function isAdminAccount(account) {
  return Boolean(account.role === 'admin' || (ADMIN_EMAIL && normalizeEmail(account.email) === normalizeEmail(ADMIN_EMAIL)));
}

const sessions = new Map();
const SESSION_TTL_MS = 24 * 60 * 60 * 1000;

async function authenticate(request) {
  const auth = String(request.headers.authorization || '');
  const match = /^Bearer\s+(.+)$/i.exec(auth);
  if (!match) return null;
  return await getSession(match[1]);
}

async function createSession(account) {
  const token = generateToken();
  const now = Date.now();
  const session = {
    token,
    userId: account.id,
    email: account.email,
    isAdmin: isAdminAccount(account),
    createdAt: now,
    expiresAt: now + SESSION_TTL_MS,
  };
  if (USE_DB) {
    await createSessionInDB(session);
  } else {
    sessions.set(token, session);
  }
  return token;
}

async function getSession(token) {
  if (!token) return null;
  if (USE_DB) {
    return await getSessionFromDB(token);
  }
  const session = sessions.get(token);
  if (!session) return null;
  if (session.expiresAt < Date.now()) {
    sessions.delete(token);
    return null;
  }
  return session;
}

async function destroySession(token) {
  if (!token) return;
  if (USE_DB) {
    await destroySessionInDB(token);
  } else {
    sessions.delete(token);
  }
}

function cleanupSessions() {
  const now = Date.now();
  for (const [token, session] of sessions.entries()) {
    if (session.expiresAt < now) sessions.delete(token);
  }
}
setInterval(cleanupSessions, 15 * 60 * 1000);

async function createSessionInDB(session) {
  const sql = `INSERT INTO auth_sessions (token, user_id, email, is_admin, created_at, expires_at)
    VALUES ($1, $2, $3, $4, $5, $6)`;
  await query(sql, [
    session.token,
    session.userId,
    session.email,
    Boolean(session.isAdmin),
    session.createdAt,
    session.expiresAt,
  ]);
  return session.token;
}

async function getSessionFromDB(token) {
  const now = Date.now();
  const result = await query(
    `SELECT token, user_id, email, is_admin, created_at, expires_at
     FROM auth_sessions WHERE token = $1 LIMIT 1`,
    [token]
  );
  const row = result.rows[0];
  if (!row) return null;
  if (Number(row.expires_at) < now) {
    await query('DELETE FROM auth_sessions WHERE token = $1', [token]);
    return null;
  }
  return {
    token: row.token,
    userId: row.user_id,
    email: row.email,
    isAdmin: row.is_admin,
    createdAt: Number(row.created_at),
    expiresAt: Number(row.expires_at),
  };
}

async function destroySessionInDB(token) {
  const result = await query('DELETE FROM auth_sessions WHERE token = $1', [token]);
  return (result.rowCount ?? 0) > 0;
}

async function cleanupExpiredSessionsInDB() {
  const result = await query('DELETE FROM auth_sessions WHERE expires_at < $1', [Date.now()]);
  return result.rowCount ?? 0;
}

async function isAdmin(request) {
  const session = await authenticate(request);
  if (!session) return false;

  let account = null;
  if (USE_DB) {
    const result = await query('SELECT id, email, role FROM accounts WHERE id = $1 LIMIT 1', [session.userId]);
    account = result.rows[0] || null;
  } else {
    account = readAccounts().find((item) => item.id === session.userId) || null;
  }

  if (!account) return false;
  return Boolean(account.role === 'admin' || (ADMIN_EMAIL && normalizeEmail(account.email) === normalizeEmail(ADMIN_EMAIL)));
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
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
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

const ORDER_STATUSES = ['Pending', 'Confirmed', 'Preparing', 'Shipped', 'Delivered', 'Completed', 'Cancelled'];
const DELIVERY_METHODS = new Set(['courier', 'pickup']);
const PAYMENT_METHODS = new Set(['cash', 'card', 'qr']);

function generateOrderNumber() {
  return `FL-${crypto.randomInt(1000000, 10000000)}`;
}

function normalizeOrderItems(items) {
  if (!Array.isArray(items) || items.length === 0) return null;
  const normalized = [];
  let total = 0;
  for (const item of items) {
    if (!item || typeof item !== 'object') return null;
    const name = String(item.name ?? item.productName ?? item.title ?? '').trim();
    const price = Number(item.price);
    const quantity = Number(item.quantity);
    if (!name || !Number.isFinite(price) || price < 0 || !Number.isFinite(quantity) || quantity < 1) return null;
    const unitPrice = Math.round(price);
    const itemQuantity = Math.floor(quantity);
    normalized.push({
      id: item.id != null ? String(item.id) : null,
      name,
      size: item.size != null ? String(item.size) : null,
      quantity: itemQuantity,
      price: unitPrice,
      image: item.image ? String(item.image) : null,
    });
    total += unitPrice * itemQuantity;
  }
  return { items: normalized, total };
}

function parseOrderPayload(body) {
  const source = body && typeof body === 'object' ? body : {};
  const customer = source.customer && typeof source.customer === 'object' ? source.customer : source;
  const customerName = String(customer.name ?? customer.customerName ?? source.customerName ?? source.name ?? '').trim();
  const phone = String(customer.phone ?? source.phone ?? '').trim();
  const email = normalizeEmail(customer.email ?? source.email ?? '');
  const itemsResult = normalizeOrderItems(source.items);
  const deliveryMethod = String(customer.deliveryMethod ?? source.deliveryMethod ?? '').toLowerCase();
  const address = String(customer.address ?? source.address ?? '').trim();
  const date = String(customer.date ?? source.date ?? '').trim();
  const time = String(customer.time ?? source.time ?? '').trim();
  const note = String(customer.note ?? source.note ?? '').trim();
  const paymentMethod = String(customer.payment ?? customer.paymentMethod ?? source.payment ?? source.paymentMethod ?? '').toLowerCase();

  if (!customerName || !phone || !isValidEmail(email) || !itemsResult || !DELIVERY_METHODS.has(deliveryMethod) || !date || !time || !PAYMENT_METHODS.has(paymentMethod)) {
    return null;
  }
  if (deliveryMethod === 'courier' && !address) return null;
  if (date < today()) return null;

  return {
    customerName,
    phone,
    email,
    items: itemsResult.items,
    total: itemsResult.total,
    deliveryMethod,
    address: deliveryMethod === 'courier' ? address : '',
    date,
    time,
    note,
    paymentMethod,
    status: 'Pending',
  };
}

function normalizeStatus(value) {
  if (typeof value !== 'string') return null;
  return ORDER_STATUSES.find((status) => status.toLowerCase() === value.trim().toLowerCase()) ?? null;
}

function buildOrder(parsed, orderNumber) {
  const now = new Date().toISOString();
  return {
    id: orderNumber,
    orderNumber,
    customerName: parsed.customerName,
    phone: parsed.phone,
    email: parsed.email,
    items: parsed.items,
    total: parsed.total,
    deliveryMethod: parsed.deliveryMethod,
    address: parsed.address,
    date: parsed.date,
    time: parsed.time,
    note: parsed.note,
    paymentMethod: parsed.paymentMethod,
    status: parsed.status,
    paymentStatus: 'pending',
    transactionId: null,
    paidAt: null,
    createdAt: now,
    updatedAt: now,
  };
}

function buildOrderWithUser(parsed, orderNumber, userId) {
  const order = buildOrder(parsed, orderNumber);
  if (userId) order.userId = userId;
  return order;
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
    if (!(await isAdmin(request))) {
      sendJson(response, 403, { error: 'adminRequired' });
      return;
    }
    const bookings = (USE_DB ? await readBookingsFromDB() : readBookings()).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    sendJson(response, 200, bookings);
    return;
  }

  if (url.pathname === '/api/bookings' && request.method === 'POST') {
    try {
      const ipRetry = rateLimit(`booking:ip:${clientIp(request)}`, 5, 15 * 60 * 1000);
      if (ipRetry) {
        sendJson(response, 429, { error: 'tooManyRequests' }, { 'Retry-After': String(ipRetry) });
        return;
      }

      const body = await readJson(request);
      const required = ['productId', 'productName', 'customerName', 'phone', 'date', 'time', 'quantity'];
      if (required.some((key) => body[key] === undefined || body[key] === null || String(body[key]).trim() === '') || Number(body.quantity) < 1) {
        sendJson(response, 400, { error: 'Р—Р°РїРѕР»РЅРёС‚Рµ РІСЃРµ РѕР±СЏР·Р°С‚РµР»СЊРЅС‹Рµ РїРѕР»СЏ РєРѕСЂСЂРµРєС‚РЅРѕ.' });
        return;
      }
      if (body.date < today()) {
        sendJson(response, 400, { error: 'РќРµР»СЊР·СЏ РІС‹Р±СЂР°С‚СЊ РїСЂРѕС€РµРґС€СѓСЋ РґР°С‚Сѓ.' });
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
        updatedAt: new Date().toISOString(),
      };

const bookingSession = await authenticate(request);
if (bookingSession?.userId) {
  booking.userId = bookingSession.userId;
  const userRetry = rateLimit(`booking:user:${bookingSession.userId}`, 10, 15 * 60 * 1000);
  if (userRetry) {
    sendJson(response, 429, { error: 'tooManyRequests' }, { 'Retry-After': String(userRetry) });
    return;
  }
}

      if (USE_DB) {
        try {
          await createBookingInDB(booking);
        } catch (error) {
          sendJson(response, 400, { error: error.message });
          return;
        }
        sendJson(response, 201, booking);
        return;
      }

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
      const adminIpRetry = rateLimit(`admin:ip:${clientIp(request)}`, 60, 5 * 60 * 1000);
      if (adminIpRetry) {
        sendJson(response, 429, { error: 'tooManyRequests' }, { 'Retry-After': String(adminIpRetry) });
        return;
      }
      if (!(await requireAdmin())) {
        sendJson(response, 403, { error: 'adminRequired' });
        return;
      }
      const body = await readJson(request);
      if (!['Pending', 'Confirmed', 'Cancelled'].includes(body.status)) {
        sendJson(response, 400, { error: 'РќРµРґРѕРїСѓСЃС‚РёРјС‹Р№ СЃС‚Р°С‚СѓСЃ Р±СЂРѕРЅРёСЂРѕРІР°РЅРёСЏ.' });
        return;
      }
      if (USE_DB) {
        try {
          const updatedId = await updateBookingInDB(id, { status: body.status });
          if (!updatedId) {
            sendJson(response, 404, { error: 'Р‘СЂРѕРЅРёСЂРѕРІР°РЅРёРµ РЅРµ РЅР°Р№РґРµРЅРѕ.' });
            return;
          }
          const list = await readBookingsFromDB();
          const updated = list.find((item) => item.id === id);
          sendJson(response, 200, updated || { id });
        } catch (error) {
          sendJson(response, 400, { error: error.message });
        }
        return;
      }

      const bookings = readBookings();
      const index = bookings.findIndex((booking) => booking.id === id);
      if (index === -1) {
        sendJson(response, 404, { error: 'Р‘СЂРѕРЅРёСЂРѕРІР°РЅРёРµ РЅРµ РЅР°Р№РґРµРЅРѕ.' });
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

  if (url.pathname === '/api/admin/stats' && request.method === 'GET') {
    try {
      const adminIpRetry = rateLimit(`admin:ip:${clientIp(request)}`, 60, 5 * 60 * 1000);
      if (adminIpRetry) {
        sendJson(response, 429, { error: 'tooManyRequests' }, { 'Retry-After': String(adminIpRetry) });
        return;
      }
      if (!(await isAdmin(request))) {
        sendJson(response, 403, { error: 'adminRequired' });
        return;
      }
      const orders = USE_DB ? await readOrdersFromDB() : readOrders();
      const bookings = USE_DB ? await readBookingsFromDB() : readBookings();
      const reviews = USE_DB ? await readReviewsFromDB() : readReviews();
      const products = USE_DB ? await readProductsFromDB() : readProducts();
      const completedStatuses = ['Delivered', 'Completed'];
      const stats = {
        ordersTotal: orders.length,
        ordersNew: orders.filter((order) => order.status === 'Pending').length,
        ordersPaid: orders.filter((order) => order.paymentStatus === 'paid').length,
        ordersCompleted: orders.filter((order) => completedStatuses.includes(order.status)).length,
        bookingsTotal: bookings.length,
        reviewsPending: reviews.filter((review) => review.status === 'pending').length,
        productsTotal: products.length,
      };
      sendJson(response, 200, stats);
    } catch (error) {
      sendRequestError(response, error);
    }
    return;
  }
  if (url.pathname === '/api/orders' && request.method === 'GET') {
    try {
      const adminIpRetry = rateLimit(`admin:ip:${clientIp(request)}`, 60, 5 * 60 * 1000);
      if (adminIpRetry) {
        sendJson(response, 429, { error: 'tooManyRequests' }, { 'Retry-After': String(adminIpRetry) });
        return;
      }
      if (!(await isAdmin(request))) {
        sendJson(response, 403, { error: 'adminRequired' });
        return;
      }
      const orders = (USE_DB ? await readOrdersFromDB() : readOrders())
        .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
      sendJson(response, 200, orders);
    } catch (error) {
      sendRequestError(response, error);
    }
    return;
  }

  if (url.pathname === '/api/orders' && request.method === 'POST') {
    try {
      const ipRetry = rateLimit(`order:ip:${clientIp(request)}`, 5, 15 * 60 * 1000);
      if (ipRetry) {
        sendJson(response, 429, { error: 'tooManyRequests' }, { 'Retry-After': String(ipRetry) });
        return;
      }

      const body = await readJson(request);
      const parsed = parseOrderPayload(body);
      if (!parsed) {
        sendJson(response, 400, { error: 'invalidOrder' });
        return;
      }

let orderUserId = null;
const session = await authenticate(request);
if (session) {
  orderUserId = session.userId;
  if (session.userId) {
    const userRetry = rateLimit(`order:user:${session.userId}`, 10, 15 * 60 * 1000);
    if (userRetry) {
      sendJson(response, 429, { error: 'tooManyRequests' }, { 'Retry-After': String(userRetry) });
      return;
    }
  }
}

      let order = null;
      for (let attempt = 0; attempt < 5; attempt += 1) {
        order = buildOrderWithUser(parsed, generateOrderNumber(), orderUserId);
        try {
          if (USE_DB) {
            await createOrderInDB(order);
          } else {
            const orders = readOrders();
            orders.push(order);
            writeOrders(orders);
          }
          break;
        } catch (error) {
          if (error?.code === '23505' && attempt < 4) continue;
          throw error;
        }
      }
      sendJson(response, 201, order);
    } catch (error) {
      sendJson(response, 500, { error: 'orderSaveFailed' });
    }
    return;
  }

  if (url.pathname.startsWith('/api/orders/') && request.method === 'PATCH') {
    const id = decodeURIComponent(url.pathname.slice('/api/orders/'.length));
    try {
      const adminIpRetry = rateLimit(`admin:ip:${clientIp(request)}`, 60, 5 * 60 * 1000);
      if (adminIpRetry) {
        sendJson(response, 429, { error: 'tooManyRequests' }, { 'Retry-After': String(adminIpRetry) });
        return;
      }
      if (!(await requireAdmin())) {
        sendJson(response, 403, { error: 'adminRequired' });
        return;
      }
      const adminRetry = rateLimit(`admin:ip:${clientIp(request)}`, 30, 5 * 60 * 1000);
      if (adminRetry) {
        sendJson(response, 429, { error: 'tooManyRequests' }, { 'Retry-After': String(adminRetry) });
        return;
      }
      const body = await readJson(request);
      const status = normalizeStatus(body.status);
      if (!status) {
        sendJson(response, 400, { error: 'invalidStatus' });
        return;
      }
      if (USE_DB) {
        const updatedId = await updateOrderStatusInDB(id, status);
        if (!updatedId) {
          sendJson(response, 404, { error: 'orderNotFound' });
          return;
        }
        const orders = await readOrdersFromDB();
        const updated = orders.find((order) => order.id === id);
        sendJson(response, 200, updated || { id, status });
        return;
      }

      const orders = readOrders();
      const index = orders.findIndex((order) => order.id === id);
      if (index === -1) {
        sendJson(response, 404, { error: 'orderNotFound' });
        return;
      }
      orders[index] = { ...orders[index], status, updatedAt: new Date().toISOString() };
      writeOrders(orders);
      sendJson(response, 200, orders[index]);
    } catch (error) {
      sendJson(response, 400, { error: 'orderUpdateFailed' });
    }
    return;
  }


  if (url.pathname === '/api/auth/profile' && request.method === 'GET') {
    try {
      const session = await authenticate(request);
      if (!session) {
        sendJson(response, 401, { error: 'authRequired' });
        return;
      }
      let account = null;
      if (USE_DB) {
        const result = await query('SELECT id, name, email, phone, role, created_at, updated_at FROM accounts WHERE id = $1 LIMIT 1', [session.userId]);
        const row = result.rows[0];
        if (!row) {
          sendJson(response, 404, { error: 'accountNotFound' });
          return;
        }
        account = {
          id: row.id,
          name: row.name,
          email: row.email,
          phone: row.phone || null,
          role: row.role,
          createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : row.created_at,
          updatedAt: row.updated_at instanceof Date ? row.updated_at.toISOString() : row.updated_at,
        };
      } else {
        const accounts = readAccounts();
        account = accounts.find((item) => item.id === session.userId) || null;
      }
      if (!account) {
        sendJson(response, 404, { error: 'accountNotFound' });
        return;
      }
      sendJson(response, 200, { user: publicUser(account), phone: account.phone || null });
    } catch (error) {
      sendRequestError(response, error);
    }
    return;
  }

  if (url.pathname === '/api/auth/profile' && request.method === 'PATCH') {
    try {
      const session = await authenticate(request);
      if (!session) {
        sendJson(response, 401, { error: 'authRequired' });
        return;
      }
      const body = await readJson(request);
      const name = body.name !== undefined ? String(body.name).trim() : undefined;
      const phone = body.phone !== undefined ? String(body.phone).trim() : undefined;
      const email = body.email !== undefined ? normalizeEmail(body.email) : undefined;

      if (name !== undefined && (!name || name.length > 100)) {
        sendJson(response, 400, { error: 'invalidRegistration' });
        return;
      }
      if (email !== undefined && !isValidEmail(email)) {
        sendJson(response, 400, { error: 'invalidEmail' });
        return;
      }
      if (email !== undefined) {
        let existing = null;
        if (USE_DB) {
          const result = await query('SELECT id FROM accounts WHERE email = $1 LIMIT 1', [email]);
          existing = result.rows[0] || null;
        } else {
          const accounts = readAccounts();
          existing = accounts.find((item) => item.email === email) || null;
        }
        if (existing && existing.id !== session.userId) {
          sendJson(response, 409, { error: 'emailExists' });
          return;
        }
      }

      let updated = null;
      if (USE_DB) {
        updated = await updateAccountInDB(session.userId, { name, email, phone });
      } else {
        const accounts = readAccounts();
        const idx = accounts.findIndex((item) => item.id === session.userId);
        if (idx === -1) {
          sendJson(response, 404, { error: 'accountNotFound' });
          return;
        }
        if (name !== undefined) accounts[idx].name = name;
        if (phone !== undefined) accounts[idx].phone = phone;
        if (email !== undefined) accounts[idx].email = email;
        accounts[idx].updatedAt = new Date().toISOString();
        writeAccounts(accounts);
        updated = { ...accounts[idx], passwordHash: undefined };
      }
      if (!updated) {
        sendJson(response, 404, { error: 'accountNotFound' });
        return;
      }
      sendJson(response, 200, { user: publicUser(updated), phone: updated.phone || null });
    } catch (error) {
      if (error && error.code === 'EMAIL_EXISTS') {
        sendJson(response, 409, { error: 'emailExists' });
        return;
      }
      sendRequestError(response, error);
    }
    return;
  }

  if (url.pathname === '/api/orders/me' && request.method === 'GET') {
    try {
      const session = await authenticate(request);
      if (!session) {
        sendJson(response, 401, { error: 'authRequired' });
        return;
      }
      const allOrders = USE_DB ? await readOrdersFromDB() : readOrders();
      const myOrders = allOrders.filter((order) => String(order.userId || '') === String(session.userId))
        .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
      sendJson(response, 200, myOrders);
    } catch (error) {
      sendRequestError(response, error);
    }
    return;
  }

  if (url.pathname === '/api/bookings/me' && request.method === 'GET') {
    try {
      const session = await authenticate(request);
      if (!session) {
        sendJson(response, 401, { error: 'authRequired' });
        return;
      }
      const allBookings = USE_DB ? await readBookingsFromDB() : readBookings();
      const myBookings = allBookings.filter((booking) => String(booking.userId || '') === String(session.userId))
        .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
      sendJson(response, 200, myBookings);
    } catch (error) {
      sendRequestError(response, error);
    }
    return;
  }

  if (url.pathname === '/api/products' && request.method === 'GET') {
    try {
      if (USE_DB) {
        const products = await readProductsFromDB();
        sendJson(response, 200, products);
      } else {
        const products = readProducts();
        sendJson(response, 200, products);
      }
    } catch (error) {
      sendRequestError(response, error);
    }
    return;
  }

  async function requireAdmin() {
    return await isAdmin(request);
  }

  if (url.pathname === '/api/products' && request.method === 'POST') {
    try {
      const adminIpRetry = rateLimit(`admin:ip:${clientIp(request)}`, 60, 5 * 60 * 1000);
      if (adminIpRetry) {
        sendJson(response, 429, { error: 'tooManyRequests' }, { 'Retry-After': String(adminIpRetry) });
        return;
      }
      if (!(await requireAdmin())) {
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

      const id = String(body.id || slugifyId(name));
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

      if (USE_DB) {
        try {
          const existingProducts = await readProductsFromDB();
          if (existingProducts.some((item) => item.name.toLowerCase() === name.toLowerCase())) {
            sendJson(response, 409, { error: 'nameExists' });
            return;
          }
          if (existingProducts.some((item) => item.id === id)) {
            sendJson(response, 409, { error: 'idExists' });
            return;
          }
          await createProductInDB(product);
        } catch (error) {
          const mapped = mapProductDbError(error);
          if (mapped && mapped.code === 'NAME_EXISTS') {
            sendJson(response, 409, { error: 'nameExists' });
            return;
          }
          if (error && error.code === '23505') {
            sendJson(response, 409, { error: 'idExists' });
            return;
          }
          sendRequestError(response, error);
          return;
        }
        sendJson(response, 201, product);
        return;
      }

      const products = readProducts();
      if (products.some((item) => item.name.toLowerCase() === name.toLowerCase())) {
        sendJson(response, 409, { error: 'nameExists' });
        return;
      }
      if (products.some((item) => item.id === id)) {
        sendJson(response, 409, { error: 'idExists' });
        return;
      }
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
      const adminIpRetry = rateLimit(`admin:ip:${clientIp(request)}`, 60, 5 * 60 * 1000);
      if (adminIpRetry) {
        sendJson(response, 429, { error: 'tooManyRequests' }, { 'Retry-After': String(adminIpRetry) });
        return;
      }
      if (!(await requireAdmin())) {
        sendJson(response, 403, { error: 'adminRequired' });
        return;
      }
      if (USE_DB) {
        if (request.method === 'DELETE') {
          try {
            await deleteProductInDB(id);
            sendJson(response, 200, { ok: true, id });
          } catch (error) {
            if (error && error.code === 'PRODUCT_NOT_FOUND') {
              sendJson(response, 404, { error: 'productNotFound' });
            } else if (error && error.code === 'PRODUCT_IN_ORDERS') {
              sendJson(response, 409, { error: 'productInOrders' });
            } else if (error && error.code === 'PRODUCT_IN_REVIEWS') {
              sendJson(response, 409, { error: 'productInReviews' });
            } else {
              sendRequestError(response, error);
            }
          }
          return;
        }

        const body = await readJson(request);
        try {
          const updatedId = await updateProductInDB(id, body);
          if (!updatedId) {
            sendJson(response, 404, { error: 'productNotFound' });
            return;
          }
          const list = await readProductsFromDB();
          const updated = list.find((item) => item.id === id);
          sendJson(response, 200, updated || { id });
        } catch (error) {
          const mapped = mapProductDbError(error);
          if (mapped && mapped.code === 'NAME_EXISTS') {
            sendJson(response, 409, { error: 'nameExists' });
            return;
          }
          if (error && error.code === '23505') {
            sendJson(response, 409, { error: 'nameExists' });
            return;
          }
          sendRequestError(response, error);
        }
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
      if (!productId && !(await isAdmin(request))) {
        sendJson(response, 403, { error: 'adminRequired' });
        return;
      }
      const reviews = (USE_DB ? await readReviewsFromDB() : readReviews()).filter((review) => {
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
      const ipRetry = rateLimit(`review:ip:${clientIp(request)}`, 10, 60 * 60 * 1000);
      if (ipRetry) {
        sendJson(response, 429, { error: 'tooManyRequests' }, { 'Retry-After': String(ipRetry) });
        return;
      }

      const body = await readJson(request);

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

      if (USE_DB) {
        try {
          await createReviewInDB(review);
        } catch (error) {
          sendRequestError(response, error);
          return;
        }
        sendJson(response, 201, review);
        return;
      }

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
      const adminIpRetry = rateLimit(`admin:ip:${clientIp(request)}`, 60, 5 * 60 * 1000);
      if (adminIpRetry) {
        sendJson(response, 429, { error: 'tooManyRequests' }, { 'Retry-After': String(adminIpRetry) });
        return;
      }
      if (!(await requireAdmin())) {
        sendJson(response, 403, { error: 'adminRequired' });
        return;
      }
      const adminRetry = rateLimit(`admin:ip:${clientIp(request)}`, 30, 5 * 60 * 1000);
      if (adminRetry) {
        sendJson(response, 429, { error: 'tooManyRequests' }, { 'Retry-After': String(adminRetry) });
        return;
      }
      if (USE_DB) {
        if (request.method === 'DELETE') {
          try {
            const deleted = await deleteReviewInDB(id);
            if (!deleted) {
              sendJson(response, 404, { error: 'reviewNotFound' });
              return;
            }
            sendJson(response, 200, { ok: true, id });
          } catch (error) {
            sendRequestError(response, error);
          }
          return;
        }

        const body = await readJson(request);
        if (body.status && !['pending', 'approved', 'rejected'].includes(body.status)) {
          sendJson(response, 400, { error: 'invalidStatus' });
          return;
        }
        if ('status' in body) {
          try {
            const updatedId = await updateReviewInDB(id, { status: body.status });
            if (!updatedId) {
              sendJson(response, 404, { error: 'reviewNotFound' });
              return;
            }
            const list = await readReviewsFromDB();
            const updated = list.find((item) => item.id === id);
            sendJson(response, 200, updated || { id });
          } catch (error) {
            sendRequestError(response, error);
          }
          return;
        }
        sendJson(response, 400, { error: 'noChanges' });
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
      const ipRetry = rateLimit(`register:ip:${clientIp(request)}`, 5, 60 * 60 * 1000);
      if (ipRetry) {
        sendJson(response, 429, { error: 'tooManyRequests' }, { 'Retry-After': String(ipRetry) });
        return;
      }

      const body = await readJson(request);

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

      if (USE_DB) {
        const existing = await findAccountByEmailInDB(email);
        if (existing) {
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
        try {
          await createAccountInDB(account);
        } catch (error) {
          const mapped = mapAccountDbError(error);
          if (mapped && mapped.code === 'EMAIL_EXISTS') {
            sendJson(response, 409, { error: 'emailExists' });
            return;
          }
          sendRequestError(response, error);
          return;
        }
        sendJson(response, 201, { user: publicUser(account) });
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
      return;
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

      let account = null;
      if (USE_DB) {
        account = await findAccountByEmailInDB(email);
      } else {
        const accounts = readAccounts();
        account = accounts.find((item) => item.email === email) || null;
        // keep accounts reference for rehash in JSON mode
        if (account) account.__accounts = accounts;
      }

      const result = await verifyPassword(password, account?.passwordHash || (await getDummyPasswordHash()));

      if (!account || !result.valid) {
        sendJson(response, 401, { error: 'invalidCredentials' });
        return;
      }

      if (result.needsRehash) {
        const newHash = await hashPassword(password);
        if (USE_DB) {
          await updateAccountPasswordInDB(account.id, newHash);
        } else {
          const accounts = account.__accounts;
          const idx = accounts.findIndex((item) => item.id === account.id);
          if (idx !== -1) {
            accounts[idx].passwordHash = newHash;
            accounts[idx].updatedAt = new Date().toISOString();
            writeAccounts(accounts);
          }
        }
        account.passwordHash = newHash;
        account.updatedAt = new Date().toISOString();
      }

      const sessionToken = await createSession(account);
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
      if (match) await destroySession(match[1]);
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

      let accountExists = false;
      if (USE_DB) {
        const dbAccount = await findAccountByEmailInDB(email);
        accountExists = Boolean(dbAccount);
      } else {
        const accounts = readAccounts();
        accountExists = accounts.some((item) => item.email === email);
      }

      if (accountExists) {
        const token = generateToken();
        if (USE_DB) {
          await markPasswordResetTokensUsedByEmailInDB(email);
          await createPasswordResetInDB({
            tokenHash: hashResetToken(token),
            email,
            expiresAt: Date.now() + RESET_TTL_MS,
            used: false,
            createdAt: Date.now(),
          });
        } else {
          const resets = readResets();
          resets.push({
            tokenHash: hashResetToken(token),
            email,
            expiresAt: Date.now() + RESET_TTL_MS,
            used: false,
            createdAt: Date.now(),
          });
          writeResets(resets);
        }

        const resetUrl = `${publicBaseUrl(request)}/reset-password?token=${token}`;
        const html = `
          <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; background: #fffaf7; color: #382c2b;">
            <h2 style="color: #c64b67;">FLOREA вЂ” Р’РѕСЃСЃС‚Р°РЅРѕРІР»РµРЅРёРµ РїР°СЂРѕР»СЏ</h2>
            <p>Р’С‹ Р·Р°РїСЂРѕСЃРёР»Рё СЃР±СЂРѕСЃ РїР°СЂРѕР»СЏ.</p>
            <p>РџРµСЂРµР№РґРёС‚Рµ РїРѕ СЃСЃС‹Р»РєРµ РЅРёР¶Рµ, С‡С‚РѕР±С‹ СЃРѕР·РґР°С‚СЊ РЅРѕРІС‹Р№ РїР°СЂРѕР»СЊ. РЎСЃС‹Р»РєР° РґРµР№СЃС‚РІРёС‚РµР»СЊРЅР° 30 РјРёРЅСѓС‚.</p>
            <a href="${resetUrl}" style="display: inline-block; padding: 12px 24px; background: #c64b67; color: #ffffff; text-decoration: none; border-radius: 6px; font-weight: 600;">РЎРѕР·РґР°С‚СЊ РЅРѕРІС‹Р№ РїР°СЂРѕР»СЊ</a>
            <p style="font-size: 12px; color: #897a76; margin-top: 20px;">Р•СЃР»Рё РІС‹ РЅРµ Р·Р°РїСЂР°С€РёРІР°Р»Рё СЌС‚РѕС‚ СЃР±СЂРѕСЃ, РїСЂРѕРёРіРЅРѕСЂРёСЂСѓР№С‚Рµ СЌС‚Рѕ РїРёСЃСЊРјРѕ.</p>
          </div>
        `;

        try {
          await sendBrevoEmail(email, 'FLOREA вЂ” Р’РѕСЃСЃС‚Р°РЅРѕРІР»РµРЅРёРµ РїР°СЂРѕР»СЏ', html);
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

      if (USE_DB) {
        try {
          const ok = await resetPasswordInDB(token, password);
          if (!ok) {
            sendJson(response, 400, { error: 'invalidResetToken' });
            return;
          }
          sendJson(response, 200, { ok: true });
          return;
        } catch (error) {
          sendJson(response, 400, { error: 'invalidResetToken' });
          return;
        }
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

      if (USE_DB) {
        const reset = await findValidResetInDB(token);
        if (!reset) {
          sendJson(response, 400, { error: 'invalidResetToken' });
          return;
        }
        sendJson(response, 200, { valid: true });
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

server.listen(port, '0.0.0.0', () => {
  console.log(`FLOREA API listening at http://127.0.0.1:${port}`);
});
