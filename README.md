# Call Force AI — Super-Admin Panel

Staff control panel for **Call Force AI**, an AI voice calling platform where organizations own AI voice agents, purchase credit packages via Stripe test mode, run outbound calling campaigns, and generate per-call cost/revenue/profit transactions.

- **Backend**: Laravel 13 (PHP 8.4), Sanctum API, MySQL / PostgreSQL / SQLite compatible, Stripe PHP SDK, PhpSpreadsheet
- **Frontend**: React 19 + TypeScript + Vite + Tailwind CSS + Recharts

---

## Quick Setup (Under 10 Commands)

```bash
# 1. Backend dependencies & environment
cd backend
composer install
cp .env.example .env
php artisan key:generate

# 2. Migrate & seed demo data (55 orgs, 220 agents, 22,000 transactions, 4 campaigns)
php artisan migrate --seed

# 3. Start Laravel API + Queue Worker (in separate terminals)
php artisan serve
php artisan queue:work

# 4. Frontend dependencies & dev server
cd ../frontend
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.

---

## Demo Logins

All seeded staff accounts use password: `Password123!`

| Role | Email | Capabilities |
|---|---|---|
| **Super Admin** | `superadmin@callforce.local` | Full access: Organizations (including soft delete/restore), Agents, Packages CRUD, Stripe Gateway keys, Finance, Campaigns, Audit Logs, 2FA |
| **Finance** | `finance@callforce.local` | Dashboard, Read Organizations/Agents/Packages, Stripe Checkout, Per-Call Ledger & CSV Export, Org Margin %, Monthly Report Email, Audit Logs |
| **Support** | `support@callforce.local` | Dashboard, Organizations (Create/Edit/Toggle), Agents CRUD, Outbound Campaigns (Create/Upload/Pause/Resume/Stop/Reports), Read Packages |

---

## Running Tests

```bash
cd backend
php artisan test
```

Feature tests cover:
- **RolePermissionsTest**: Enforces `super_admin`, `finance`, and `support` API boundaries.
- **WebhookIdempotencyTest**: Verifies duplicate `checkout.session.completed` webhooks credit the organization wallet only once, and gateway secrets are encrypted at rest and masked in API responses.
- **FinanceTotalsTest**: Verifies organization-level revenue, cost, profit, `margin_percent`, and `profit_only` / `loss_only` filters.
- **CampaignLifecycleTest**: Verifies CSV E.164 validation, deduplication, single-active-campaign-per-agent, active-number conflict blocking across an organization, and `pause` / `resume` / `stop` transitions.

---

## Decisions (What We Chose, What We Skipped, and Why)

1. **Sanctum Bearer Tokens + Role Middleware over Session Cookies**:
   - Chosen so the React SPA and automated PHPUnit/API clients share a stateless, predictable auth flow with `role:...` middleware enforced on every endpoint.
2. **Database-Agnostic Aggregations & Indexes**:
   - Added composite indexes on `call_transactions(organization_id, called_at)`, `call_transactions(organization_id, profit)`, and `campaign_contacts(organization_id, phone, status)`.
   - Monthly chart queries adapt `DATE_FORMAT` (MySQL), `to_char` (PostgreSQL), and `strftime` (SQLite) via `DB::connection()->getDriverName()`, so the app runs zero-config on SQLite locally and scales cleanly on MySQL/PostgreSQL.
3. **Stripe Webhook Idempotency**:
   - Implemented via a dedicated `stripe_events` table (`event_id` unique constraint) inside `DB::transaction` with `lockForUpdate()` on both `PackagePurchase` and `Organization`. Also includes a local test-mode webhook simulator button for demoing without `stripe listen` when no live test keys are entered.
4. **Pure-PHP TOTP 2FA & Encrypted Gateway Keys**:
   - Gateway keys (`publishable_key`, `secret_key`, `webhook_secret`) use Laravel's `encrypted` cast and are always masked (`sk_test_••••••••••••9876`) in API responses.
   - Admin 2FA uses RFC 6238 TOTP in pure PHP (`TwoFactorService`) rather than adding external QR/TOTP dependencies.
5. **CSV String Preservation in Campaign Imports**:
   - `PhpSpreadsheet` strips leading `+` on CSV phone numbers if parsed as floats, so `CampaignContactImporter` uses `fgetcsv` for `.csv`/`.txt` and `StringValueBinder` for `.xlsx`/`.xls` to preserve E.164 `+` prefixes.
6. **What Was Skipped**:
   - Real SIP/WebRTC media streaming and live email SMTP delivery (replaced by `FakeDialerService` and Laravel's queued `MonthlyFinanceSummaryMail` using the configured mail driver).
