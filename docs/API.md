# API reference

The backend returns JSON envelopes. The `.php` suffixes in legacy API paths are intentional compatibility names; requests are handled by Express, not PHP.

## Shared behavior

- Mutating browser requests use credentials and a CSRF token obtained from `GET /api/auth/csrf.php`; send the token as `X-CSRF-Token`.
- Admin routes require an authenticated session and a server-side `users.is_admin` check.
- Product/order prices and promo discounts are derived or validated on the server.
- Local Vite proxies `/api/auth`, `/api/chat`, `/api/orders`, `/api/promotions`, and `/api/tryon` to `server.ts`; catalog/admin API calls use `VITE_API_BASE_URL` (normally local port 8000).
- Worker paths are routed by `worker.ts` into `server.ts`, which mounts the legacy API from `backend/server.js`.

## Storefront and account routes (`backend/server.js`)

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/auth/csrf.php` | Initialize session and obtain a CSRF token |
| POST | `/api/auth/register.php` | Register a customer |
| POST | `/api/auth/login.php` | Sign in |
| POST | `/api/auth/logout.php` | Sign out |
| GET | `/api/auth/me.php` | Current account |
| GET | `/api/categories/list.php` | Category list |
| GET | `/api/products/list.php` | Product catalog |
| GET | `/api/products/detail.php` | Product detail |
| GET / POST | `/api/wishlist/list.php`, `/api/wishlist/toggle.php` | Wishlist read/update |
| POST | `/api/orders/create.php` | Create an order through the legacy API flow |
| GET | `/api/orders/list.php` | Customer order list |
| GET | `/api/orders/detail.php` | Customer order detail |
| POST / GET | `/api/saved-looks/create.php`, `/api/saved-looks/list.php` | Saved-look operations |
| POST | `/api/saved-looks/delete.php` | Delete a saved look |
| GET | `/api/saved-looks/photo.php` | Owned private try-on photo |
| POST | `/api/tryon-events/log.php` | Record a try-on event |
| GET | `/uploads/products/:filename` | Product upload route in Worker mode |

## Storefront extension routes (`server.ts`)

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/health` | Runtime health response |
| POST | `/api/auth/register`, `/api/auth/login`, `/api/auth/logout` | Customer account/session operations |
| GET | `/api/auth/me` | Current account session |
| POST | `/api/orders/confirm` | Transactional checkout/order confirmation |
| POST | `/api/promotions/validate` | Server-side promo validation |
| POST | `/api/tryon/generate` | Virtual try-on generation |
| POST | `/api/chat` | AI stylist response |

## Administration routes (`backend/server.js`)

All routes below require administrator authorization unless stated otherwise.

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/admin/analytics.php` | Date-filtered dashboard analytics |
| GET | `/api/admin/dashboard.php`, `/api/admin/revenue-history.php` | Dashboard summary and chart data |
| GET | `/api/admin/products-list.php` | Product management list |
| POST | `/api/admin/products-create.php`, `/api/admin/products-update.php`, `/api/admin/products-delete.php` | Product management |
| POST | `/api/admin/products-upload-image.php`, `/api/admin/products-discard-image.php` | Product image workflow |
| GET | `/api/admin/orders-list.php`, `/api/admin/order-detail.php` | Order management reads |
| POST | `/api/admin/orders-update-status.php` | Order status transition |
| GET | `/api/admin/customers-list.php` | Customer administration list |
| GET | `/api/admin/promo-codes.php` | Promotion list and summary |
| POST | `/api/admin/promo-codes-create.php`, `/api/admin/promo-codes-update.php`, `/api/admin/promo-codes-status.php`, `/api/admin/promo-codes-delete.php` | Promotion management |
| GET | `/api/admin/inventory-list.php`, `/api/admin/inventory-movements.php` | Inventory and movement history |
| POST | `/api/admin/inventory-adjust.php` | Transactional stock adjustment |
| POST | `/api/admin/categories-create.php`, `/api/admin/categories-update.php`, `/api/admin/categories-delete.php` | Category management |
| GET | `/api/admin/tryon-stats.php` | Try-on statistics |

The route inventory is based on the current source and should be updated whenever a route is added, removed, or renamed. This file is not a substitute for request/response schema documentation or live endpoint testing.
