# Krishi Bondhu (কৃষি বন্ধু)

**Aethermind 2026 · Agrotech (2.1) · UN SDG Target 2.3**

A farmer-first platform for Bangladesh's small farmers, combining three solutions that feed each other:

1. **Direct market (সরাসরি বাজার).** Farmers sell straight to supershops, mudi dokans and restaurants with a fair-price suggestion, escrow payment (simulated for now, bKash planned) and delivery tracking.
2. **Krishi credit (কৃষি ক্রেডিট).** An explainable credit score built from platform sales history (mobile-money, yield and weather data are planned) unlocks collateral-free micro-loans from lenders.
3. **Crop doctor (ফসল ডাক্তার).** A photo of a sick plant gives a disease diagnosis, a Bangla treatment plan with correct dosage, and a link to local DAE experts, cutting chemical overuse.

> **Current status (build window, Dec 2026).** The app has a working backend (Express + Postgres) behind login, the market and orders, credit and loans, auctions, labour, expert advice, warehouse bookings, the community and notifications. These run on **demo data** and **simulated payments**.
>
> **Not built yet:** the crop doctor AI is built but **untested with a live API key** (without a key the assistant shows pre-written sample diagnoses; price, credit, order, listing and weather questions use real data), real bKash payments (checkout is simulated), SMS OTP (built, but untested with a live provider; the code is shown on screen in demo mode), an ML price model (the suggestion is a median of demo prices). Deployment is configured (`render.yaml`, `netlify.toml`) but has not been run on the hosts yet.

## Language
A বাংলা / English switch sits in the header of every screen. The choice is remembered in the browser. All text lives in `[Bangla, English]` pairs (see `src/data.js` and `src/i18n.jsx`).

## Screens
| Route | Screen |
|---|---|
| `#/` | Landing: problem, solution, how it works |
| `#/login` | Log in or sign up (name, gender, district) by phone + OTP, with role choice (farmer, buyer, farm worker, expert, lender) |
| `#/app` | Farmer dashboard: income, buyer requests, weather alert, orders, credit, crop doctor |
| `#/app/market` | Sell produce, buyer requests, browse listings, my orders |
| `#/app/track/KB-2481` | Order tracking: real order status with the time of each step (no map or live GPS) |
| `#/app/credit` | Credit score with factor explanation, matched loan offers, apply flow |
| `#/app/impact` | SDG 2.3 indicators, revenue model, architecture, go-to-market |
| `#/app/market` (sell form) | Shows a fair price and a 7-day price outlook, both calculated from the real prices people post and pay on the platform (outlook needs 5+ days of prices from 2+ people) |
| Photos | Farmers can attach a photo to a listing or an auction (shrunk in the browser, stored in the database as `product_images`, served at `/api/images/:kind/:id`) |
| Courses | Admin > Courses: attach a YouTube or .mp4 link to each lesson (`PUT /api/admin/courses/:id/videos`); the lesson count follows the list |
| Expert certificate | An expert attaches a certificate (photo or PDF) at signup or from the dashboard; only that expert and admins can open it (`/api/certificate`) |
| `#/login` > "Apply here" | A lender (MFI) applies with organisation, licence number and an OTP-checked phone. The admin approves it in Admin > Lenders, which creates the lender account |
| `#/app/doctor` | Crop doctor and AI assistant in one chat (tap the mic to ask by voice in Bangla or English, Chrome/Edge/Android Chrome): send a leaf photo for a diagnosis and treatment, or ask a question (photo diagnosis uses the AI when `ANTHROPIC_API_KEY` is set, otherwise samples) |
| `#/app/auctions` | Live crop auctions with countdown, and a form to start an auction |
| `#/app/auctions/101` | Auction detail: place a bid, bid history |
| `#/app/warehouse` | Book dry or cold storage space near you |
| `#/app/labour` | Hire farm workers (wages are simulated) |
| `#/app/experts` | Ask a verified expert a written question (the sample screen also shows call and video) |
| `#/app/learn` | Bangla courses with saved progress and certificates (no real videos yet: the farmer marks each lesson done) |
| `#/app/community` | Farmer posts, questions and expert replies |
| `#/app/profile` | Farmer profile, data-sharing consent, activity |
| `#/labour` | Farm worker dashboard: job requests, availability, skills and daily wage |
| `#/expert` | Expert dashboard: farmer consultation requests with the AI scan, reply with advice, schedule, local disease trend |
| `#/admin` | Admin: verify or remove experts |
| `#/lender` | Lender (MFI) dashboard: loan applications with explainable scores, approve or decline |
| `#/buyer` | Buyer view: browse farm listings and place an order |

## Run locally
```bash
npm install
npm run fetch-photos   # downloads the farm photos into public/photos (needs internet)
npm run dev      # http://localhost:5173
npm run build    # static site in dist/
```


## Backend
Express 5 + Postgres, Node 22.13 or newer. Code lives in `server/`. In production the database is **Supabase** (set `DATABASE_URL`). With no `DATABASE_URL` the server uses PGlite, a real Postgres that runs inside Node and keeps its files in `server/data/pglite`, so you need no database server to develop. All tables have row level security switched on with no policies, so Supabase's public (anon) key cannot read them; only this server, which connects as the database owner, can.
```bash
npm run server        # API on http://localhost:3001 (auto-seeds demo data)
npm run test:server   # API tests (each file gets its own in-memory PGlite)
# To run the same tests against a real Postgres: TEST_DATABASE_URL=postgresql://user@localhost:5432/postgres npm run test:server
```
| Endpoint | Purpose |
|---|---|
| `POST /api/auth/request-otp` | Texts a 6-digit code to a Bangladesh mobile number. With no SMS provider set (dev or demo) the code is returned on screen instead. Real SMS is limited to 1 code/minute and 3 per 10 minutes per number, 10 per hour per network, and `SMS_DAILY_LIMIT` per day |
| `POST /api/auth/verify-otp` | Verify OTP, sign up (name, role) if new, return a signed token |
| `GET /api/auth/me` | Current user |
| `GET /api/listings` | Active listings, filter by `crop` and `district` |
| `POST /api/listings` | Farmer creates a listing |
| `GET /api/listings/price-suggestion?crop=&grade=` | Fair-price range (baseline median model, ML model due Day 3) |

| `GET /api/credit/score` | Farmer's own score (300 to 900) with each factor explained |
| `POST /api/credit/applications` | Farmer applies for a loan: `amount`, `purpose`, `consent: true` |
| `GET /api/credit/applications` | Farmer sees own applications; lender sees all |
| `PATCH /api/credit/applications/:id` | Lender sets `approved` or `declined` |
| `POST /api/orders` | Buyer orders from a listing: `listing_id`, `qty` |
| `GET /api/orders`, `GET /api/orders/:id` | Orders where you are the buyer or the farmer |
| `POST /api/orders/:id/:action` | `confirm` (buyer), `ship` and `deliver` (farmer), `cancel` (either, before shipping). Paying goes through `/api/payments` |
| `POST /api/payments` | Buyer starts a bKash-style checkout: `order_id`, `phone`. Returns a one-time code (shown on screen, no SMS) |
| `POST /api/payments/:id/confirm` | Confirm with `otp` and `pin` (demo PIN `12345`); the order moves into escrow. 3 wrong tries lock it; it expires in 5 minutes |
| `GET /api/payments` | Your money history (charges, payouts, refunds) with transaction ids and totals |
| `GET /api/auctions` | Buyers see all auctions, farmers see their own |
| `POST /api/auctions` | Farmer starts an auction (up to 72 hours) |
| `POST /api/auctions/:id/bids` | Buyer bids at least the top bid plus the increment |
| `POST /api/auctions/:id/close` | Farmer ends their auction now |

When an auction ends with the reserve price met, the top bid becomes a normal order. Expired auctions are settled on the next auction request.
| `GET /api/labour/workers` | Farmer browses worker profiles |
| `GET/PUT /api/labour/me` | Worker's own profile: `wage`, `available`, `skills` |
| `POST /api/labour/requests` | Farmer hires a worker: `worker_id`, `skill`, `start_date`, `days` |
| `POST /api/labour/requests/:id/:action` | `accept` and `decline` (worker), `cancel` and `complete` (farmer) |

Wages are simulated. Demo worker: `01611000005`.
| `GET /api/experts` | Farmer lists verified experts |
| `GET /api/profile` | Farmer's details, real totals (sales, score, courses, certificates) and recent activity |
| `PUT /api/profile` | Edit name, district, village, land (acres), main crops |
| `GET /api/courses` | Courses with the farmer's progress and certificate count |
| `POST /api/courses/:id/lessons/:n/complete` | Mark lesson `n` done (lessons unlock in order) |
| `GET /api/doctor/status`, `POST /api/doctor`, `POST /api/doctor/ask`, `GET /api/doctor/history` | AI crop doctor (farmers): send a photo, get a bilingual diagnosis. Returns 501 `not_configured` without an API key, 429 after the daily limit |
| `POST /api/assistant` | Farm assistant: answers price, credit, order and listing questions from the farmer's own data (keyword-based, not an AI model). Returns `intent: null` for anything else |
| `GET /api/dashboard` | Farmer dashboard: 6-month income and kg sold, open orders, active listings, credit score |
| `GET /api/requests` | Buyer: own requests with offers. Farmer: open requests from buyers |
| `POST /api/requests` | Buyer posts a request: `crop_en`, `qty`, `offer_price`, optional `needed_by` (max 5 open) |
| `POST /api/requests/:id/offers` | Farmer offers stock from a listing at the buyer's price |
| `POST /api/requests/:id/offers/:offerId/accept` | Buyer accepts (creates an order) or `decline`s |
| `POST /api/requests/:id/close` | Buyer closes a request |
| `GET /api/weather` | 7-day forecast and heavy-rain alert for the farmer's district, from Open-Meteo (cached 30 min) |
| `GET /api/stats` | Public platform totals (counts and sums only) for the Landing and Impact pages |
| `GET /api/admin/experts` | Admin lists all experts, pending first |
| `POST /api/admin/experts/:id/verify` | Admin verifies or removes an expert: `verified` (true/false) |
| `POST /api/experts/consultations` | Farmer asks a written question: `expert_id`, `crop`, `question` |
| `GET /api/experts/consultations` | Your own questions (farmer) or the ones sent to you (expert) |
| `POST /api/experts/consultations/:id/reply` | Expert replies |
| `GET/PUT /api/experts/me` | Expert's own profile |

Advice is written only (no calls or video). Experts who sign up themselves stay hidden until an admin verifies them on `#/admin`. Demo expert: `01511000007`. Admins and lenders cannot sign up. They are created at every start-up from `ADMIN_PHONE` and `LENDER_PHONE` (with optional `ADMIN_NAME` and `LENDER_NAME`), so a hosted database can have them without any demo data. Local demo data adds a demo admin `01999000000` and lender `01911000004`. The admin screen (`#/admin`) also manages the warehouse list that farmers book from.
| `GET /api/warehouses` | Farmer lists warehouses with free space |
| `POST /api/warehouses/bookings` | Reserve space: `warehouse_id`, `tons`, `months` (1 to 12) |
| `GET /api/warehouses/bookings`, `POST .../:id/cancel` | Your bookings, and cancel one |

Warehouses are demo listings, and space is reserved at once (no owner approval step yet). Rent is simulated.
| `GET/POST /api/community/posts` | Read the latest 50 posts, or post (`tag`: question, success, market; `body`) |
| `POST /api/community/posts/:id/replies`, `.../like` | Reply, or like and unlike |
| `DELETE /api/community/posts/:id` | Delete your own post |

Replies from verified experts show a badge. There is no moderation yet beyond a limit of 10 posts per hour per user.
| `GET /api/notifications`, `POST .../read-all`, `POST .../:id/read` | Your notifications and unread count |

Notifications are created for new orders and order steps, auction bids, outbids and results, loan applications and decisions, hire requests and replies, expert questions and answers, and replies to your community posts. The bell in each header refreshes every 15 seconds; there is no SMS or push yet.
| `POST /api/ratings` | Rate a finished item 1 to 5 stars, once: `kind` (order, hire, consult), `ref_id`, `stars` |
| `GET /api/ratings/mine` | The ratings you have given |

Buyers rate sellers after an order completes, farmers rate workers after a job and experts after an answer. Averages show on listings, worker cards and expert cards. Ratings do not feed the credit score yet, because they are easy to fake with second accounts.

Order flow: placed, paid_escrow, in_transit, delivered, released. **Payments are simulated.** The checkout looks like bKash (number, one-time code, PIN) and produces a transaction id and receipt, but no real money moves. On confirm the farmer gets a payout record; cancelling after payment records a refund. In production the checkout is off unless `SIMULATED_PAYMENTS=1` is set. A real bKash merchant integration would replace the two checkout steps in `server/routes/payments.js`.

The credit score is a rule-based scorecard (`server/credit.js`), not a trained model. It uses platform sales, order completion and membership time only. Mobile-money, yield and weather data are not included yet. A loan needs at least 3 completed sales. Lender accounts cannot be self-registered; the demo lender is `01911000004`.

Roadmap: real bKash escrow, ML price model, crop-disease AI, hosted deployment.

## Run the app with the backend
Run `npm run server` and `npm run dev` in two terminals, then open http://localhost:5173/#/login. Demo farmer `01711000001`, demo buyer `01811000003` (the OTP is filled in for you). Use two tabs to show an order from both sides.

Login, Market (sell, listings, my orders), the Buyer screen, Credit, Auctions, Labour, Experts, Warehouse, Community, Profile, Courses, weather, buyer requests, order tracking and the assistant's data answers (farmer and worker/expert screens), the Lender dashboard and the farmer dashboard (income, orders, credit score) use the API. The demo lender is `01911000004`. The other screens still show sample data. Without a backend (for example on GitHub Pages) the whole app uses sample data. With a backend, every screen past the landing page requires signing in or signing up first. To point a build at a hosted backend, set `VITE_API_URL` (e.g. `https://api.example.com`).

## Deploy
- **GitHub Pages:** push to `main`, then in repo **Settings → Pages** set Source to "GitHub Actions". The included workflow `.github/workflows/pages.yml` builds and publishes.
- **Netlify (frontend) + Render (API), the full app with a backend:**
  0. Supabase: create a project (free), then **Connect** (top of the dashboard) and copy the **Transaction pooler** connection string, which looks like `postgresql://postgres.xxxx:[YOUR-PASSWORD]@aws-0-region.pooler.supabase.com:6543/postgres`. Put your database password in place of `[YOUR-PASSWORD]`. The server creates its tables by itself on first start. A hosted database starts empty (real users only); set `SEED_DEMO=1` on the API if you want the demo accounts and listings there. On a real database, set `ADMIN_PHONE` (and `LENDER_PHONE`) to your own numbers on Render, sign in as that admin, and add the real warehouses on the admin screen. Market prices are not imported: they build up from the prices farmers list and the sales that are completed, and the price suggestion appears once at least two people have contributed 3 or more observations for a crop.
  1. Render: **New > Blueprint**, pick this repo (it reads `render.yaml`). Paste the connection string as `DATABASE_URL` when asked. Add `ANTHROPIC_API_KEY` too if you want the AI crop doctor. `AUTH_SECRET` is generated for you.
  2. Copy the API address Render gives you (like `https://krishi-bondhu-api.onrender.com`) and open `/api/health` on it to check it is up.
  3. Netlify: **Add new site > Import from Git**, pick this repo (it reads `netlify.toml`). Under **Site settings > Environment variables** add `VITE_API_URL` = the Render address (no trailing slash), then trigger a redeploy.
  4. The Render free plan sleeps when idle (the first request takes about 30 s), but data now lives in Supabase, so accounts and everything users post are kept. `render.yaml` runs in demo mode (`SHOW_DEV_CODES=1`, `SIMULATED_PAYMENTS=1`): login codes appear on screen and payments are simulated. Remove both and set `SMS_PROVIDER` for real use.
- **Vercel:** import the repo; build command `npm run build`, output directory `dist`.

## Tech
React 19, Vite, Tailwind CSS v4, React Router (hash routing), lucide-react icons, Hind Siliguri font (Google Fonts).

## AI and third-party tool disclosure (rulebook 7.2)
- The frontend prototype code was written with help from **Claude (Anthropic)**, an AI coding assistant.
- The backend credit score, loan, order, auction, labour, expert, warehouse and community APIs, and their connection to the screens, were also written with help from Claude.
- Sample data (prices, names, diagnoses) is illustrative and was drafted with AI help; it is not real user data.
- Open-source libraries: React, Vite, Tailwind CSS, React Router, lucide-react. Font: Hind Siliguri (OFL).
- Photos: free-to-use images from Pexels under the [Pexels licence](https://www.pexels.com/license/), by Shardar Tarikul Islam, Shuvrasankha Paul, Musaddek Sayek, K, Nirjon Nakib and Simon Reza (see `src/photos.js`). They are real photographs, not AI-generated.
- Fallback illustrations are original hand-coded SVG (src/components/Art.jsx); emoji stand in for product photos. No AI-generated images are included.

## Licence
MIT, see [LICENSE](LICENSE).

**Weather data:** forecasts come from [Open-Meteo](https://open-meteo.com), which is free for non-commercial use without a key. Commercial use needs a paid Open-Meteo plan. The server needs outbound internet access to `api.open-meteo.com`; if it is blocked the weather card says it is unavailable and everything else keeps working.

## SMS login codes

Login codes are texted through a pluggable sender in `server/sms.js`. Copy `.env.example` to `.env` and set:

```
SMS_PROVIDER=bulksmsbd
BULKSMSBD_API_KEY=your-key
BULKSMSBD_SENDER_ID=your-approved-sender-id
```

Then check your keys with one real text: `npm run sms:test -- 01XXXXXXXXX`. **The BulkSMSBD request format has not been tested against a live account** (it is written from their public HTTP API); the test command prints the provider's raw reply so any difference is easy to fix. Bangladesh operators require an approved sender ID, so ask BulkSMSBD to register one.

- With no `SMS_PROVIDER`, nothing is sent: the code is shown on screen in development, and in production only if `SHOW_DEV_CODES=1` (hosted demo). A production server with neither prints a warning at start-up.
- If the provider fails, the login screen says the SMS could not be sent; provider details stay in the server log.
- Behind a hosting proxy set `TRUST_PROXY=1`, otherwise the per-network limit is switched off.

## AI crop doctor

The photo diagnosis calls the Anthropic Messages API from the server (`server/doctor.js`). Put your key in `.env`, never in the code:

```
# Free option (Google Gemini, key from aistudio.google.com/apikey):
GEMINI_API_KEY=your-key
# Or paid Anthropic (used first when both are set):
# ANTHROPIC_API_KEY=your-key
CROP_DOCTOR_MODEL=claude-sonnet-5-5   # optional
DOCTOR_DAILY_LIMIT=15                 # optional, photo scans per farmer per 24 h
ASK_DAILY_LIMIT=40                    # optional, typed questions per farmer per 24 h
```

- Typed questions: the assistant first tries to answer from the farmer's own data (credit, orders, listings, prices, weather). Anything else goes to the AI, with the last few messages for context (`POST /api/doctor/ask`).
- With no key the app keeps showing the pre-written sample diagnoses, and `POST /api/doctor` returns 501.
- The phone shrinks the photo to 1280 px before upload. The server checks the real file type (JPEG, PNG or WebP) and a 5 MB limit.
- The model must call a `report_diagnosis` tool, and its output is checked and trimmed before it reaches the app. A photo that is not a plant or is too unclear gets a "try again" message, not a guessed disease.
- Low confidence (under 70%) shows a warning to see an expert, and every result says it is an AI estimate from one photo.
- Each scan costs API money, so the daily limit counts every attempt, including failed ones.
- **Not tested with a live key or with real crop photos.** It was tested with a stubbed API only. Judge the diagnoses with an agronomist before relying on them, especially the doses.
