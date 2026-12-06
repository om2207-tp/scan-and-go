# Scan & Go

Skip the billing counter. Customers type the barcode number of each item, see its details, pay the total (demo payment, no real money), and show an exit pass at the door.

**Stack:** Node.js + Express, MongoDB (Mongoose), React + Vite.

> This version uses **manual barcode entry** (works on a laptop). A USB barcode scanner also works, because it types the digits and presses Enter. Phone-camera scanning can be added later in `client/src/components/BarcodeEntry.jsx`.

---

## How it works

```
Customer                                   Store staff (admin panel)
────────                                   ─────────────────────────
1. Enter barcode → see product details
2. Add to cart (stock is checked)
3. Checkout with name + mobile
4. Tap "Pay" (demo payment)
5. Get exit pass (code + QR)  ───────────► 6. Exit gate: type the code
                                              ✓ Valid  → "Allow exit"
                                              ✗ Used / unpaid → red warning
```

## Features

**Customer app**
- Barcode entry that draws real EAN-13 bars as you type, and warns when the check digit doesn't match (catches typos)
- Product details: name, brand, pack size, price, MRP, savings, GST rate, stock
- "Add to cart straight away" mode for fast scanning
- Cart saved in the browser, quantities limited to stock
- Demo payment: one "Pay" button marks the order paid and creates a fake transaction ID
- Exit pass with a short code and QR, printable bill, updates live when staff verify the exit
- "My orders" list on the device (no login needed)

**Admin panel** (`/admin`)
- Dashboard: today's sales, items sold, low stock
- Exit gate: check a pass, allow exit once, blocks reused passes
- Orders: filter by status, search by code / mobile / transaction ID
- Products: add, edit, delete, search

**Backend safety**
- Prices always come from the database, never from the browser
- Money calculated in paise (no rounding errors), GST extracted from inclusive prices
- An order can only be paid once (even on double-click) and an exit pass used once
- Admin routes protected with JWT

---

## Quick start: double-click to run

1. Install **Node.js** (LTS) from https://nodejs.org and make sure **MongoDB** is running (see below).
2. In the `scan-and-go` folder, double-click:
   - **Windows:** `start.bat`
   - **Mac:** `start.command` (the first time, right-click it and choose **Open**, because macOS blocks downloaded scripts)
   - **Linux:** run `./start.command` in a terminal

The first run installs packages, creates `server/.env` and adds sample products. Then the app opens in your browser. Keep the window open while you use it; close it to stop.

---

## Run it on your laptop (step by step)

### 1. Install the tools
- **Node.js 20.19+ or 22+** — https://nodejs.org
- **MongoDB** — either
  - MongoDB Community Server installed locally (https://www.mongodb.com/try/download/community), or
  - a free MongoDB Atlas cluster (https://www.mongodb.com/atlas) — copy its connection string

### 2. Install packages
```bash
cd scan-and-go
npm run install:all
```

### 3. Configure the server
```bash
cd server
cp .env.example .env      # on Windows: copy .env.example .env
```
Open `server/.env` and set at least:
- `MONGO_URI` — leave as is for local MongoDB, or paste your Atlas string
- `STORE_NAME` — shown in the app and on bills
- `ADMIN_PASSWORD` and `JWT_SECRET`

### 4. Add sample products
```bash
cd ..
npm run seed
```
This prints the barcodes you can type, e.g. `8906001000020` (Fresh Paneer).

### 5. Start
```bash
npm run dev
```
- Customer app: http://localhost:5173
- Admin panel: http://localhost:5173/admin (default login `admin` / `admin123`)

To try it on your phone, open `http://<your-laptop-ip>:5173` on the same Wi-Fi.

---

## About payments

Payments are **simulated**. On the payment screen the customer taps **Pay**, the order is marked paid with a fake transaction ID (like `TXN2610061008CANH6V`), and the exit pass appears. No real money moves.

To add real payments later, change `POST /api/orders/:id/pay` in `server/src/routes/orders.js` to confirm the payment with a gateway (for example Razorpay, Cashfree or PhonePe PG) before marking the order paid.

---

## Production build (one server)
```bash
npm run build      # builds the React app into client/dist
npm start          # Express serves the API and the built app on PORT (5000)
```
Set `NODE_ENV=production`, a strong `JWT_SECRET`, and `CLIENT_ORIGIN` to your site's URL.

---

## API

| Method | Route | Who | What |
|---|---|---|---|
| GET | `/api/config` | public | Store name, sample barcodes on/off |
| GET | `/api/products/barcode/:barcode` | public | Product details |
| GET | `/api/products/samples` | public | Sample barcodes (if `SHOW_SAMPLE_BARCODES=true`) |
| POST | `/api/orders` | public | Create order `{ items:[{barcode, qty}], customer:{name, phone} }` |
| GET | `/api/orders/:id` | public | Order details |
| POST | `/api/orders/:id/pay` | public | Demo payment: marks order paid |
| POST | `/api/orders/:id/cancel` | public | Cancel unpaid order |
| POST | `/api/admin/login` | public | `{ username, password }` → `{ token }` |
| GET | `/api/admin/stats` | admin | Dashboard numbers |
| GET | `/api/admin/orders?status=&q=` | admin | List orders |
| GET | `/api/admin/orders/code/:code` | admin | Find order by exit code |
| POST | `/api/admin/orders/:id/exit` | admin | Mark exit pass as used |
| GET/POST | `/api/products` | admin | List / create products |
| PUT/DELETE | `/api/products/:id` | admin | Update / delete product |

Admin routes need the header `Authorization: Bearer <token>`.

## Folder structure
```
scan-and-go/
├── start.bat               double-click to start (Windows)
├── start.command           double-click to start (Mac / Linux)
├── package.json            run both apps together (npm run dev)
├── server/
│   ├── .env.example
│   └── src/
│       ├── index.js        Express app
│       ├── config.js       reads .env
│       ├── db.js           MongoDB connection
│       ├── seed.js         sample products
│       ├── models/         Product, Order
│       ├── routes/         products, orders, admin
│       ├── middleware/     auth (JWT), error handler
│       └── utils/billing.js  totals, GST, order code, transaction ID
└── client/
    ├── vite.config.js      proxies /api to the server
    └── src/
        ├── api.js          all API calls
        ├── context/        cart, store settings
        ├── components/     barcode entry, product tag, receipt…
        ├── pages/          shop, cart, checkout, pay, pass, orders
        ├── pages/admin/    dashboard, exit gate, orders, products
        └── styles.css
```

## Ideas for next steps
- Camera barcode scanning on phones (e.g. the `html5-qrcode` or `@zxing/browser` package)
- Real payments through a gateway (Razorpay, Cashfree, PhonePe PG)
- Customer login with mobile OTP
- Random bag checks: flag every Nth exit for a full check
