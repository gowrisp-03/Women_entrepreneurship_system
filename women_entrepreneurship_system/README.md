# 🌸 WE-Empower: Women Entrepreneurship System

A full-stack, production-ready system engineered with **Python (FastAPI)**, a **Relational Database (SQLAlchemy + SQLite)**, and a **Modern Responsive Web Interface**. 

Designed as a premier major project to support, fund, mentor, and market women-led enterprises.

---

## 🏗️ Project Architecture & Structure

```
women_entrepreneurship_system/
├── backend/
│   ├── app/
│   │   ├── __init__.py
│   │   ├── database.py       # SQLAlchemy engine & session manager
│   │   ├── models.py         # Relational database models (Users, Businesses, Products, Schemes, etc.)
│   │   ├── schemas.py        # Pydantic validation schemas
│   │   ├── auth.py           # PBKDF2-HMAC salted hashing & JWT tokens
│   │   ├── marketplace_seed.py # Idempotent extras: more products, mentors, benchmarks, starter notifications
│   │   ├── services.py       # notify() helpers + cross-platform price comparison engine
│   │   ├── seed_data.py      # Starter database seed with realistic schemes, products & mentors
│   │   ├── main.py           # FastAPI application, CORS, routers & static mounts
│   │   └── routers/
│   │       ├── auth_routes.py        # Registration, Login, Token generation
│   │       ├── business_routes.py    # Enterprises, marketplace products & order inquiries
│   │       ├── scheme_routes.py      # Govt schemes, eligibility evaluation & applications
│   │       ├── mentor_routes.py      # Advisory profiles, session booking & video links
│   │       ├── forum_routes.py       # Community peer discussions & upvotes
│   │       ├── notification_routes.py # In-app notifications (list, read, clear, admin broadcast)
│   │       ├── comparison_routes.py   # Compare marketplace items with other platforms
│   │       └── stats_routes.py       # Dashboard analytics & KPI counters
│   ├── requirements.txt      # Python dependencies
│   └── entrepreneurship.db   # Auto-created SQLite database file
├── frontend/
│   ├── index.html            # Responsive Single-Page Application (SPA)
│   ├── styles.css            # Custom typography, animations & glassmorphism
│   ├── notifications.js      # Notification bell (portal + all dashboards)
│   └── app.js                # Frontend controller, state management & API integration
├── run.py                    # One-click launcher script
└── README.md                 # Complete documentation
```

---

## ⚙️ Quick Start Guide

### 1. Install Dependencies
Open your command terminal in the `women_entrepreneurship_system` folder and install the required Python packages:

```bash
cd "C:\Users\ravik\OneDrive\Documents\Wome\women_entrepreneurship_system"
py -m pip install -r backend/requirements.txt
```

*(Packages installed: `fastapi`, `uvicorn`, `sqlalchemy`, `pydantic`, `python-jose`, `passlib`, `python-multipart`)*

### 2. Run the Application
Launch the server with the single command:

```bash
py run.py
```

`app.py` is also available as a compatibility launcher:

```bash
py app.py
```

Or directly via Uvicorn:
```bash
uvicorn backend.app.main:app --reload --port 8000
```

### 3. Open in Browser
- **Web Application**: [http://127.0.0.1:8000](http://127.0.0.1:8000)
- **Interactive Swagger API Documentation**: [http://127.0.0.1:8000/docs](http://127.0.0.1:8000/docs)
- **Alternative ReDoc Documentation**: [http://127.0.0.1:8000/redoc](http://127.0.0.1:8000/redoc)

To create a website account, click **Create Account** in the top navigation, complete the form, and submit it. New accounts are automatically signed in. Use **Sign In** with the registered email and password after signing out.

---

## 🔐 Demo Accounts (For Viva & Evaluation)

You can use the **1-Click Role Switcher** dropdown in the top navbar or log in manually with the following credentials:

| Role | Name | Email | Password | Purpose |
| :--- | :--- | :--- | :--- | :--- |
| **Entrepreneur** | Ananya Sharma | `ananya@earthycrafts.com` | `secret123` | Founder of Earthy Crafts. Lists products, checks grant eligibility, books mentors. |
| **Mentor** | Sunita Singhania | `sunita@finmentor.com` | `secret123` | VC Partner & Financial Advisor. Conducts advisory sessions. |
| **Admin** | Director | `admin@shakti.org` | `admin123` | National Cell Admin. Manages schemes, verifies businesses, reviews grants. |

---

## 🌟 Core Modules & Capabilities

### 1. 🛍️ Artisan & Enterprise Marketplace
- Curated catalog of products made by women artisans and innovators (Handicrafts, Organic Food, Fashion, Tech).
- Price filters and sector filtering.
- **Direct Buyer Inquiries**: Customers can submit custom order and wholesale inquiries directly to the entrepreneur.

### 2. 🏛️ Government Schemes & Smart Eligibility Matcher
- Pre-loaded with official Indian schemes:
  - **Stand-Up India Scheme for Women** (Up to ₹1 Crore for greenfield units)
  - **Mudra Yojana for Women** (Up to ₹10 Lakhs collateral-free credit)
  - **TREAD Scheme** (Up to 30% Govt capital grant)
  - **Mahila Udyam Nidhi** (Soft loans for small-scale industries)
  - **PMEGP Special Women Beneficiary Subsidy** (Up to 35% margin subsidy)
- **Interactive Eligibility Calculator**: Real-time evaluation based on enterprise tenure, sector, annual turnover, and funding needed.

### 3. 🎓 Mentorship & 1-on-1 Advisory Hub
- Filter mentors by domain: *Finance & Pitching*, *Marketing & D2C Growth*, *Tech & Healthcare*, *Legal Compliance*, *Operations & Supply Chain*, *Export & Global Trade*. 13 mentors available.
- Scheduling engine: Generates auto-created video conference room links (via Jitsi Meet) upon booking.

### 4. 💬 Community Discussion Forum
- Peer knowledge-sharing tagged by `#SuccessStory`, `#Funding`, `#Marketing`, and `#Legal`.
- Real-time upvoting / liking mechanism.

### 5. 🤖 Customer Help Assistant
- Floating chat assistant for common questions about marketplace inquiries, schemes, mentor sessions, accounts, and community discussions.
- Customers can type questions or use browser-supported speech recognition; replies can also be read aloud.
- Voice features depend on browser support and microphone permission. Chat answers are provided locally by the frontend and do not replace official scheme requirements or seller-confirmed order details.

### 6. 🔔 Notifications
- Bell icon in the navbar of the portal and every role dashboard, with an unread badge, polled every 30 seconds (toast on new alerts).
- Created automatically for: welcome, enterprise registration/verification, product published, buyer inquiries and status changes, scheme applications and decisions, mentor bookings and session updates, forum likes, and competitor price alerts.
- Admins can broadcast announcements via `POST /api/notifications/broadcast`.

#### 📧📱 Email & SMS delivery
Every notification can also be sent to the user's email and mobile number. It is **opt-in per user** (bell icon > ⚙ Settings: tick Email / SMS, enter mobile, **Send test**). New sign-ups start opted in. SMS is limited to important alerts (orders, schemes, sessions, price changes).

To switch it on, copy `backend/.env.example` to `backend/.env` and fill in:
- **Email:** any SMTP server (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM`). For Gmail, use an App Password.
- **SMS:** set `SMS_PROVIDER` to `fast2sms`, `msg91` or `twilio` and add that provider's keys. Indian 10-digit numbers get `+91` automatically.

Until a channel is configured, messages are only printed to the server console ("dry-run"). The seeded demo accounts have made-up emails/numbers and are not opted in, so nothing is ever sent to them. Never commit your `.env` file.

### 🛍️ Customer Shop App & UPI QR Payments (`/shop`)
A mobile-first, installable web app (add to home screen) for customers. No account is needed.
1. Browse and search, add to bag (one bag can hold items from several sellers).
2. Checkout with name, mobile, optional email and address. Prices and stock are always checked on the server.
3. **Scan & pay:** a UPI QR is shown for each seller's order (amount and order number pre-filled). On a phone, a **Pay with UPI app** button opens GPay / PhonePe / Paytm directly.
4. The customer enters the UPI transaction ID (UTR) and taps **I've paid**.
5. The seller sees it under **Orders & UPI Payments** on their dashboard, checks their bank/UPI app, and marks it **Paid → Shipped → Delivered**. The customer gets email/SMS updates (if email/SMS is configured) and can track the order with order number + mobile.

Sellers add their own UPI ID on their dashboard (Orders & UPI Payments > "Where customers pay you"). Money goes straight to the seller's UPI ID; this system never touches it. `DEFAULT_UPI_ID` in `.env` is an optional fallback payee for demos.

#### Product QR codes (`/product-qr`)
Every product has its own QR code. Scanning it opens that product in the shop (`/shop?product=ID`) with **Add to bag** and **Buy now**, which leads to the UPI payment QR.
- Sellers: dashboard > My Listed Products > QR icon (one product) or **Print QR tags** (all of theirs). Anyone can open `/product-qr` for all products.
- Download each as PNG or SVG, or **Print / Save as PDF** for stalls, packaging and posters.
- Set the **Shop address** on that page to your real web address (or your computer's network address, e.g. `http://192.168.1.20:8000`). A `localhost` address only works on the same computer, not on customers' phones.

> **Important:** a QR payment can't be confirmed automatically without a payment gateway (Razorpay, PayU, Cashfree…). Here the *seller* verifies each payment manually, so always check the amount and reference in your bank app before confirming.

### 7. ⚖️ Marketplace Price Comparison
- 22 marketplace items (15 added), including a new seller, Coir & Weave Studio.
- Every item shows a price-position badge; **Compare** opens a table of landed cost (price + shipping) against Amazon India, Flipkart, Meesho, Etsy India, Myntra, BigBasket, JioMart, IndiaMART, TradeIndia and Amazon Business, as relevant to the category.
- Platform prices are **indicative estimates** (marked "estimate") until a seller records a real price from the compare dialog (marked "verified"). Sellers are notified when a competitor undercuts them by more than 10%.

### 8. 📊 Live Analytics Dashboard
- Dynamic KPI counters: Registered Enterprises, Active Schemes, Products Listed, and Mentors.
- Featured schemes and trending product showcases.

---

## 📡 REST API Endpoints Overview

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Register new user account |
| `POST` | `/api/auth/login` | Authenticate user and receive JWT token |
| `GET` | `/api/auth/me` | Fetch authenticated user profile |
| `GET` | `/api/businesses` | List registered businesses with filters |
| `POST` | `/api/businesses` | Register a new woman-led enterprise |
| `GET` | `/api/products` | Browse marketplace products |
| `POST` | `/api/products` | List a new product on the marketplace |
| `POST` | `/api/products/{id}/inquire` | Submit customer purchase/order inquiry |
| `GET` | `/api/schemes` | List government financial assistance schemes |
| `POST` | `/api/schemes/check-eligibility`| Smart eligibility engine matching algorithm |
| `POST` | `/api/schemes/apply` | Submit grant/loan application |
| `GET` | `/api/schemes/applications/my` | View logged-in user's submitted applications |
| `GET` | `/api/mentors` | List industry mentor profiles |
| `POST` | `/api/mentors/book` | Schedule 1-on-1 mentorship session |
| `GET` | `/api/mentors/sessions/my` | View upcoming booked advisory sessions |
| `GET` | `/api/forum/posts` | List community discussion posts |
| `POST` | `/api/forum/posts` | Create new discussion post |
| `POST` | `/api/forum/posts/{id}/like`| Upvote a discussion post |
| `GET` | `/api/notifications` | Your notifications (newest first) |
| `GET` | `/api/notifications/unread-count` | Unread badge count |
| `PUT` | `/api/notifications/read-all` · `/{id}/read` | Mark read |
| `DELETE` | `/api/notifications` · `/{id}` | Clear read / dismiss one |
| `POST` | `/api/notifications/broadcast` | Admin announcement |
| `POST` | `/api/orders` | Customer checkout (one order per seller, returns UPI QR link) |
| `GET` | `/api/orders/track?order_no=&phone=` | Track an order |
| `POST` | `/api/orders/{no}/payment` | Customer submits UPI transaction ID |
| `POST` | `/api/orders/{no}/cancel` | Customer cancels (before payment is confirmed) |
| `GET` | `/api/seller/orders` | Seller's incoming orders |
| `PUT` | `/api/seller/orders/{no}/status` | Seller: Paid / Shipped / Delivered / Cancelled |
| `GET` `PUT` | `/api/seller/payment-profile(s)` | Seller's UPI ID |
| `GET` `PUT` | `/api/notifications/preferences` | Email / SMS opt-in and mobile number |
| `POST` | `/api/notifications/test` | Send yourself a test alert |
| `GET` | `/api/products/{id}/compare` | Compare item with other platforms |
| `GET` | `/api/marketplace/insights` | Price-position summary for all items |
| `POST` | `/api/products/{id}/compare/listings` | Seller/admin: record a real platform price |
| `GET` | `/api/stats/dashboard` | Aggregated metrics & dashboard stats |
