import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(root, '..');
const dataDir = path.resolve(projectRoot, process.env.DATA_DIR || 'server-data');

// Load .env securely (server-side only). Never expose DATABASE_URL to frontend.
try {
  if (typeof process.loadEnvFile === 'function') {
    process.loadEnvFile(path.join(projectRoot, '.env'));
  }
} catch (error) {
  if (error?.code !== 'ENOENT') console.warn('Could not load .env:', error.message);
}
// Optional dotenv fallback (if installed).
try {
  const dotenv = await import('dotenv');
  dotenv.config({ path: path.join(projectRoot, '.env') });
} catch {
  // dotenv not installed; relying on process.loadEnvFile / process.env
}

const DATABASE_URL = process.env.DATABASE_URL;
if (!DATABASE_URL) {
  console.error('DATABASE_URL is not set. Add it to .env (server-side only).');
  process.exit(1);
}

const files = {
  products: path.join(dataDir, 'products.json'),
  bookings: path.join(dataDir, 'bookings.json'),
  accounts: path.join(dataDir, 'accounts.json'),
  reviews: path.join(dataDir, 'reviews.json'),
  passwordResets: path.join(dataDir, 'password-resets.json'),
};

function readJson(file) {
  if (!fs.existsSync(file)) return [];
  const raw = fs.readFileSync(file, 'utf8');
  const parsed = JSON.parse(raw);
  return Array.isArray(parsed) ? parsed : [];
}

const products = readJson(files.products);
const bookings = readJson(files.bookings);
const accounts = readJson(files.accounts);
const reviews = readJson(files.reviews);
const passwordResets = readJson(files.passwordResets);

console.log('Source counts:', {
  products: products.length,
  bookings: bookings.length,
  accounts: accounts.length,
  reviews: reviews.length,
  passwordResets: passwordResets.length,
});

let pg;
try {
  pg = await import('pg');
} catch {
  console.error("Package 'pg' is not installed. Run: npm install pg");
  process.exit(1);
}

const { Client } = pg;
const ssl = /neon\.tech|sslmode=require/i.test(DATABASE_URL)
  ? { rejectUnauthorized: false }
  : undefined;

const client = new Client({ connectionString: DATABASE_URL, ssl });
await client.connect();

const TABLES = ['products', 'reviews', 'bookings', 'accounts', 'password_resets'];

// Safety check: all target tables must be empty before migration.
for (const table of TABLES) {
  const res = await client.query(`SELECT COUNT(*)::int AS c FROM ${table}`);
  if (res.rows[0].c > 0) {
    console.error(`Migration aborted: table "${table}" is not empty (${res.rows[0].c} rows). No data changed.`);
    await client.end();
    process.exit(1);
  }
}
console.log('All target tables are empty. Starting migration...');

let currentTable = null;
let currentSql = null;

try {
  await client.query('BEGIN');

  // products
  currentTable = 'products';
  console.log('Migrating table:', currentTable);
  const sqlProducts = `INSERT INTO products (id, name, category, price, rating, stems, image, gallery, colors, composition, description, overview, features, packaging, quality, usage, delivery, detailed_description, occasions, care_tips, sizes, featured, archived)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8::jsonb,$9::jsonb,$10,$11,$12,$13::jsonb,$14,$15,$16,$17,$18,$19,$20,$21::jsonb,$22,$23)
       ON CONFLICT (id) DO NOTHING`;
  for (const p of products) {
    currentSql = sqlProducts;
    await client.query(sqlProducts, [
      p.id, p.name, p.category, p.price, p.rating, p.stems, p.image,
      JSON.stringify(p.gallery ?? null), JSON.stringify(p.colors ?? null), p.composition, p.description, p.overview,
      JSON.stringify(p.features ?? null), p.packaging, p.quality, p.usage, p.delivery, p.detailedDescription,
      p.occasions, p.careTips, JSON.stringify(p.sizes ?? null), p.featured ?? false, p.archived ?? false,
    ]);
  }

  // reviews
  currentTable = 'reviews';
  console.log('Migrating table:', currentTable);
  const sqlReviews = `INSERT INTO reviews (id, product_id, author, rating, text, created_at, status)
       VALUES ($1,$2,$3,$4,$5,$6,$7)
       ON CONFLICT (id) DO NOTHING`;
  for (const r of reviews) {
    currentSql = sqlReviews;
    await client.query(sqlReviews, [r.id, r.productId, r.name ?? r.author, r.rating, r.text, r.createdAt, r.status]);
  }

  // bookings
  currentTable = 'bookings';
  console.log('Migrating table:', currentTable);
  const sqlBookings = `INSERT INTO bookings (id, product_id, product_name, customer_name, phone, date, time, quantity, comment, status, created_at, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
       ON CONFLICT (id) DO NOTHING`;
  for (const b of bookings) {
    currentSql = sqlBookings;
    await client.query(sqlBookings, [b.id, b.productId, b.productName, b.customerName, b.phone, b.date, b.time, b.quantity, b.comment, b.status, b.createdAt, b.updatedAt]);
  }

  // accounts (passwordHash preserved verbatim)
  currentTable = 'accounts';
  console.log('Migrating table:', currentTable);
  const sqlAccounts = `INSERT INTO accounts (id, name, email, password_hash, role, created_at, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7)
       ON CONFLICT (id) DO NOTHING`;
  for (const a of accounts) {
    currentSql = sqlAccounts;
    await client.query(sqlAccounts, [a.id, a.name, a.email, a.passwordHash, a.role ?? null, a.createdAt, a.updatedAt ?? null]);
  }

  // password_resets
  currentTable = 'password_resets';
  console.log('Migrating table:', currentTable);
  const sqlPasswordResets = `INSERT INTO password_resets (token_hash, email, expires_at, used, created_at)
       VALUES ($1,$2,$3,$4,$5)
       ON CONFLICT (token_hash) DO NOTHING`;
  for (const r of passwordResets) {
    currentSql = sqlPasswordResets;
    await client.query(sqlPasswordResets, [r.tokenHash, r.email, r.expiresAt, r.used ?? false, r.createdAt]);
  }

  // Verification counts BEFORE commit
  const counts = {};
  for (const table of TABLES) {
    const res = await client.query(`SELECT COUNT(*)::int AS c FROM ${table}`);
    counts[table] = res.rows[0].c;
  }

  const expected = {
    products: products.length,
    reviews: reviews.length,
    bookings: bookings.length,
    accounts: accounts.length,
    password_resets: passwordResets.length,
  };

  const ok =
    counts.products === expected.products &&
    counts.reviews === expected.reviews &&
    counts.bookings === expected.bookings &&
    counts.accounts === expected.accounts &&
    counts.password_resets === expected.password_resets;

  if (!ok) {
    await client.query('ROLLBACK');
    console.error('Count mismatch between JSON and DB. Transaction rolled back.');
    console.error('DB counts:', counts);
    console.error('Expected:', expected);
    process.exitCode = 1;
  } else {
    await client.query('COMMIT');
    console.log('DB counts:', counts);
    console.log('Expected:', expected);
    console.log('All counts match. Migration successful.');
  }
} catch (error) {
  try {
    await client.query('ROLLBACK');
  } catch {
    // ignore
  }
  console.error('Migration failed.');
  console.error('Table:', currentTable);
  console.error('Message:', error.message);
  console.error('Code:', error.code);
  console.error('Position:', error.position);
  console.error('SQL:', currentSql);
  process.exitCode = 1;
} finally {
  await client.end();
}
