# FLOREA

Responsive React flower shop with Vite, React Router, and an Express API.

## Run locally

```sh
npm install
npm run dev
```

`npm run dev` starts the Vite dev server at `http://127.0.0.1:5173` and the API at
`http://127.0.0.1:4173`.

Create a production build with:

```sh
npm run build
```

## Environment

Copy `.env.example` to `.env` and set:

- `BREVO_API_KEY` and `BREVO_SENDER_EMAIL`: a Brevo API key and a verified sender
  email. If either is empty, password reset returns `503 emailNotConfigured` and
  no email is sent.
- `SITE_URL`: public URL used in reset links. Local reset links use the current
  localhost origin through the Vite proxy; set this to the public HTTPS URL in
  production.
- `PASSWORD_SALT`: random 64-character hex value. Generate one with:
  `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.
- `DATA_DIR`: optional data directory (default: `server-data`).

Do not commit `.env` or real credentials. `.env` is gitignored; `.env.example` is
the template.

## Password reset

Open Account, choose sign in, and select "Forgot password?". Enter a registered
email; the UI shows a generic confirmation whether or not the account exists.
Brevo emails a single-use link that is valid for 30 minutes. Tokens are stored
only as HMAC-SHA256 hashes, and passwords are hashed with bcrypt cost 12. A reset
also invalidates other outstanding tokens for the same email. Login, registration,
and reset requests have IP and email rate limits. For local email testing, provide
Brevo credentials or mock the Brevo API; the app does not print reset links.

## Production

```sh
npm run build
npm run server
```

The server serves the built app and API on `127.0.0.1:4173` by default. Put it
behind HTTPS and set `SITE_URL` to the public HTTPS URL. `npm run preview` serves
static files only and does not include the API, so it is not suitable for the
full app with authentication.

## Data and behavior

Accounts, password resets, and bookings are stored in JSON files under
`server-data` (or `DATA_DIR`). Cart contents, favorites, orders, and contact
messages remain in browser localStorage. Payments are not processed. The server
creates missing data files automatically; do not delete existing data files.

Flower photographs are bundled locally in `public/images` so the site does not
depend on remote image URLs at runtime. The catalog is limited to pink, white,
and red roses, pink peonies, pink tulips, and a pastel mixed bouquet.

The homepage hero photo is by Amelia Cui
(`photo-1680563899402-26c3a712831f`). Catalog images and the florist and delivery
photos are local Unsplash downloads:

- Pink roses: `pink-rose-bouquet.jpg`, `pink-rose-wrapped.jpg`,
  `pink-rose-vase.jpg`, `pink-rose-white.jpg`.
- White roses: `white-rose-bouquet.jpg`, `white-rose-table.jpg`,
  `white-rose-vase.jpg`, `white-rose-bunch.jpg`.
- Red roses: `red-rose-crate.jpg`, `red-rose-vase.jpg`, `red-rose-bunch.jpg`,
  `red-rose-white.jpg`.
- Pink peonies: `pink-peonies.jpg`.
- Pink tulips: `pink-tulips.jpg`, `pink-tulips-white.jpg`,
  `pink-tulips-vase.jpg`, `pink-tulips-bunch.jpg`.
- Pastel mixed bouquet: `mixed-bouquet-premium.jpg`.
- Page photography: `florist-arranging-roses.jpg`,
  `person-holding-pink-roses.jpg`.

Product and supporting photographs are stored as high-resolution local JPEGs.