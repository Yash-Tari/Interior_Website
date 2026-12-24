# Interior Studio Web

A from-scratch, private, offline-first browser app for creating interior estimates.

## Requirements
- Node.js 20.19+ or 22.12+ recommended
- npm
- Chrome or Edge

## Run on Windows

Open PowerShell or Command Prompt:

```powershell
cd D:\interior-studio-web
npm install
npm run dev
```

Open the local URL printed by Vite, usually `http://localhost:5173`.

## Build for production

```powershell
npm run build
npm run preview
```

## Current features
- Multiple estimates saved in IndexedDB in this browser
- Customer, project and estimate date
- Unlimited rooms and estimate line items
- Area-based pricing with automatic sqft from width × length in inches ÷ 144
- Manual area override
- Fixed-price items with quantity
- Edit, duplicate and delete items; delete rooms and estimates
- Live room totals and estimate grand total
- Print / Save as PDF through the browser print dialog
- CSV export
- Basic service-worker caching for offline app shell

## Important notes
- This first web version is a local single-device app. There is no login, cloud sync or automatic backup.
- Estimates are stored in this browser profile. Clearing browser data can remove them. Export CSV backups regularly.
- Offline first-load is not possible until the app has been opened online once and its files have been cached.
- PDF output uses the browser print dialog. Choose "Save as PDF".
- The starter does not include GST, company branding settings, quotation numbering, or cloud backup yet.
- The service worker and PWA install experience should be tested after serving the production build over localhost or HTTPS.
