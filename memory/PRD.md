# CampSmart AI - Product Requirements Document

## Original Problem Statement
Build a production-ready Camping Gear eCommerce Website ("CampSmart AI"). Requested PHP/MySQL/Apache stack with a Python FastAPI AI side-service. User chose defaults: built on React + FastAPI + MongoDB so it's deployable.

## Tech Stack (as built)
- Frontend: React 19, React Router 7, Tailwind CSS, lucide-react
- Backend: FastAPI 0.110, motor (MongoDB), bcrypt + PyJWT, google-generativeai, openai
- Database: MongoDB
- AI: LLM Provider Layer supporting Google Gemini (gemini-2.5-pro) and OpenAI (gpt-5)

## Theme & UX
"Organic & Earthy" - Forest Green (#2C5F2D), Dark Brown (#4A3B32), Sand Beige (#F4F1EA), white. DM Serif Display for headings, Manrope for body. Sharp corners (rounded-sm), 1px borders, glass-morphism nav.

## User Personas
1. **Customer (camper)** - browses, filters, reads reviews, chats with AI, adds to cart, checks out, tracks orders, downloads invoices.
2. **Admin** - manages products, categories, orders, users (create/edit/delete), coupons; views analytics.
3. **Guest** - browses anonymously, prompted to sign in on cart/checkout/review/wishlist.

## Implemented Features (Iteration 2 — Jan 2026)
- **Admin product image upload**: `POST /api/admin/upload` accepts PNG/JPG/WEBP/GIF up to 5MB and stores under `/app/backend/uploads` served at `/api/uploads/{file}`.
- **Admin product edit-in-place**: New Edit button on each product row opens a modal with all fields prefilled. Multi-image gallery with cover badge, per-thumbnail delete, and Upload tile (multi-file). Partial updates via `PUT /api/admin/products/{id}` (any subset of fields).

## Implemented Features (Iteration 1 — Jan 2026)
### Customer storefront
- Home (hero, categories grid, trending products, AI banner, tips, testimonials, gallery, newsletter)
- Shop with category/price/sort filters & search suggestions
- Product detail (image gallery, color/size, qty, reviews + ratings, related products)
- Wishlist, Cart drawer, Checkout with address + coupon + mock payment
- Order list, order detail with status tracker, HTML invoice download
- Account profile
- Static pages: About, Blog/Field Notes, FAQ, Contact

### Auth
- Register, login, logout, JWT-in-cookie + Bearer fallback
- **Forgot password & reset** (demo mode returns token in response for in-app completion)

### AI
- Floating AI chatbot using Google Gemini / OpenAI with session memory

### Admin Console (`/admin`)
- Dashboard (revenue, orders, products, customers, orders-by-status)
- Products CRUD (create + delete; edit via re-create UX)
- Orders list with status updates (confirmed → processing → shipped → delivered → cancelled)
- **Users management: list, EDIT (name, role, password), DELETE**
  - Primary admin & self-delete protected
- Coupons CRUD

## Seed Data
- 9 categories, 14 products across all categories
- 2 coupons: CAMP10 (10%), WELCOME20 (20%)
- Admin: `admin@campsmart.ai / Admin@123`
- Demo customer: `demo@campsmart.ai / Demo@123`

## Test Results (iteration_1.json)
- Backend: 18/18 pytest pass (auth, forgot/reset round-trip, admin CRUD, cart/checkout, coupons, reviews, AI chat)
- Frontend: 100% of critical flows passing (admin user edit, forgot password, shop→cart→checkout→order)
- Fix applied: `useEffect(load, [])` anti-pattern corrected in `Admin.jsx`

## Backlog
### P0 (none — MVP complete)
### P1
- Email delivery for forgot-password (SendGrid/Resend)
- Google social login
- Real payment integration (Stripe)
- Address book CRUD
- Recently-viewed products tracking
- Product image upload (admin)
- Advanced AI: semantic search via ChromaDB + Sentence Transformers (currently keyword search)
- Review moderation in admin
### P2
- Multi-currency
- Shipping zone calculator
- Wishlist sharing
- PWA / offline mode
- Inventory low-stock alerts

## Architecture Notes
- All API under `/api` prefix; CORS open for preview.
- Single FastAPI process, motor async driver, startup-time admin + seed-data idempotent upsert.
- Frontend uses `withCredentials: true` + Authorization header fallback so cookies + tokens both work.
- AI chat persists each turn in `chat_history` collection by session_id.
