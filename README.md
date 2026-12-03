# Aadhaar Center Pro

An offline-first personal daily work register, automatic fee management, reporting, and local SQLite backup application for Aadhaar Center operators in **English** and **Hindi (हिंदी)**.

## Key Features

- **100% Local Offline SQLite Storage**: Runs SQLite (`sql.js`) persisted locally on-device with five structured tables (`work_categories`, `daily_entries`, `payment_records`, `app_settings`, `backup_history`).
- **Automatic Fee Management**: Configurable categories with default fees (Enrolment ₹75, Aadhaar Update ₹125, Mobile Number Update ₹75, New Aadhaar ₹0 / Free).
- **Daily Entry & Validation**: Automatic current date, live fee calculation, status count validation (`Successful + Rejected + Pending <= Quantity`), Cash/UPI splits, and PII privacy guard blocking 12-digit Aadhaar numbers or OTPs.
- **Dashboard & Daily Register**: Real-time today totals, category counts, search by date/category/keyword, and edit/delete with confirmation.
- **Reports & Export**: Daily, Weekly, Monthly, and Custom Date Range reports with charts plus offline **PDF** and **Excel (`.xlsx`)** downloads.
- **Backup & Restore**: Download and restore `.sqlite` or `.json` backups locally with full backup history tracking.
- **Security & Customization**: 4-digit Operator PIN lock (default `1234`) with offline Forgot PIN recovery (Center Code `ASK-204` or reset to `1234`), Hindi/English switching, and Light/Dark mode.
- **Optional Desk Help (Online)**: Multi-turn operations assistant and Google Maps nearby center locator via server-side Gemini API routes.

## Local Development

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

### Build for Production

```bash
npm run build
```

### Environment Variables

Copy `.env.example` to `.env` if you want to enable the optional online Desk Help assistant and Maps locator:

```env
GEMINI_API_KEY="YOUR_GEMINI_API_KEY"
```

All core daily register, SQLite storage, reports, PDF/Excel export, and backup/restore features work completely offline without any API key.
