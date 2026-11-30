# CAZKA Dashboard — Implementation Documentation

## 1. Overview
`cazka-dashboard` adalah aplikasi web Owner & Operator untuk sistem **CAZKA Phone Charging Smart Station**. Aplikasi ini diimplementasikan dengan **React 18 + TypeScript 5 + Vite 7 + Tailwind CSS 4 + React Router 6 + Lucide React**, mengikuti:
- Desain visual Figma (`Style Guide` + `Prototype`: Login, Overview, All Lockers, Locker Detail, All Transactions).
- Spesifikasi [CAZKA_Dashboard_PRD_v0.1.md](./CAZKA_Dashboard_PRD_v0.1.md).
- Kontrak HTTP public API melalui **API Gateway** (tidak pernah menghubungi microservice backend secara langsung).

---

## 2. Design System & Visual Tokens
- **Tipografi**: `Montserrat` (Google Fonts, `tabular-nums` untuk jam live & metrik numerik).
- **Palet Warna Resmi**:
  - `Cazka Orange`: `#FF6B00` (aksen brand, judul halaman, CTA utama, label loker)
  - `Cazka Blue`: `#08AED6` (grafik area/line chart, satuan `Rp`, `kWh`, `Wh`, `Volt`, `Ampere`, `Watt`)
  - `Cazka Dark`: `#16202C` (sidebar, hero login, teks utama, border tabel)
  - `Cazka Dark 2`: `#1C314A` (navigasi aktif sidebar)
  - `Cazka Light`: `#EEEEEE` (canvas utama & elevated cards)
  - `Cazka Gray`: `#747474` (label sekunder & metadata)
  - `Cazka Green`: `#00C31D` (status `AVAILABLE` / `COMPLETED`)
  - `Cazka Red`: `#FF170F` (status `OUT_OF_SERVICE`, bahaya, `Log Out`)
- **Aset Lokal**: `src/assets/cazka-icon.png` dan `src/assets/cazka-wordmark.png` (diunduh lokal dari Figma; nol referensi temporary URL eksternal).
- **UX & Animasi**:
  - Collapsible desktop sidebar dengan pull-tab sinkron di tepi tengah (`300ms ease-in-out`).
  - Semua modal dirender via `ReactDOM.createPortal(..., document.body)` dengan backdrop full-viewport, tombol `Escape`, dan klik-luar untuk menutup.
  - Non-blocking refetch (`hasLoadedOnce`) agar ganti filter/tab tidak membuat scroll halaman melompat ke atas.

---

## 3. Arsitektur & Struktur Folder

```text
src/
├── assets/                   # Logo PNG lokal dari Figma
├── components/
│   ├── layout/
│   │   └── DashboardLayout.tsx   # App shell (collapsible sidebar, topbar, profile dropdown, logout confirm)
│   └── ui/
│       ├── AreaLineChart.tsx     # SVG area/line chart (gap-preserving untuk power curve)
│       ├── ConfirmModal.tsx      # Portal-based confirmation modal
│       ├── ErrorBoundary.tsx     # Global React error boundary
│       ├── PaginationBar.tsx     # Kontrol pagination gaya Figma
│       ├── PeakHeatmap.tsx       # Heatmap Mon–Sun × 00–23
│       └── StateFeedback.tsx     # ErrorBanner, LoadingBlock, EmptyBlock, StaleTimestampBadge
├── context/
│   └── AuthContext.tsx           # Lifecycle login, profile (/auth/me), logout, RBAC state
├── pages/
│   ├── LoginPage.tsx             # Split hero diagonal beams + underline form
│   ├── OverviewPage.tsx          # Live Summary, Trends, Utilization & Peak Heatmap
│   ├── LockersPage.tsx           # Station locker grid, filter/search, provision + one-time credential modal
│   ├── LockerDetailPage.tsx      # V/I/P/E cards, hardware state, manual unlock, OOS toggle, device lifecycle
│   ├── TransactionsPage.tsx      # Session history, filter bar, backend CSV export
│   ├── TransactionDetailPage.tsx # Billing breakdown (integer Rupiah) + gap-preserving power curve
│   ├── TariffsPage.tsx           # Active global tariff, history, OWNER-only create tariff
│   ├── CardsPage.tsx             # Read-only RFID card monitor (masked UID hash, no top-up/create)
│   ├── AuditLogsPage.tsx         # OWNER-only registry audit logs
│   └── SettingsPage.tsx          # Profile, regional preferences, station CRUD (OWNER), bottom Log Out
├── services/
│   ├── apiClient.ts              # Typed Fetch wrapper, X-Request-Id, single-flight 401 refresh, CSV download
│   └── cazkaApi.ts               # Typed API endpoints (API-AUTH, REG, CORE, BIL, CRD, SES, TEL, ANL)
├── types/
│   └── api.ts                    # Kontrak TypeScript sesuai envelope & DTO backend
└── utils/
    ├── errorLogger.ts            # Isolated sanitized diagnostic logger -> logs/client-diagnostics.log (dev)
    ├── format.ts                 # Integer Rupiah, Asia/Jakarta (WIB), duration, UID hash masking
    └── safeError.ts              # Filter pesan error agar detail internal tidak bocor ke UI
```

---

## 4. Security, RBAC & Error Handling Policy

1. **Sanitasi Error Message (`src/utils/safeError.ts`)**:
   - Seluruh error dari API/jaringan disaring melalui `getSafeUserErrorMessage()`.
   - Pesan mentah yang mengandung istilah infrastruktur/vendor (`AWS`, `IoT Core`, `PostgreSQL`, `JDBC`, `Hibernate`, `Gateway`, `Core Service`, `Device Registry`, stack trace, URL/IP internal) diblokir dan diganti pesan aman yang ramah pengguna.
   - `ErrorBanner` hanya menampilkan pesan aman + `Reference ID` (`X-Request-Id`) untuk keperluan pelacakan tanpa menampilkan kode/stack internal.
2. **Isolated Diagnostic Logging (`src/utils/errorLogger.ts` + Vite middleware)**:
   - Log teknis **tidak ditampilkan di UI** (dihapus dari Settings).
   - Pada mode development lokal (`npm run dev`), semua kegagalan network/API/auth/runtime yang telah disanitasi (tanpa token `Bearer`, `password`, `privateKeyPem`) otomatis ditulis ke file lokal terpisah: **`cazka-dashboard/logs/client-diagnostics.log`** (sudah masuk `.gitignore`).
3. **One-Time Provisioning Credentials**:
   - Kredensial perangkat hasil `POST /api/v1/stations/{stationId}/lockers` hanya hidup di state lokal modal untuk sekali unduh JSON dan tidak pernah disimpan di `localStorage`, `sessionStorage`, atau state global.
4. **RBAC UI & Kepatuhan Dropped Features**:
   - Role yang didukung hanya `OWNER` dan `OPERATOR` (UI gating sebagai UX; enforcement utama tetap di backend).
   - Tidak ada fitur yang sudah di-drop: tidak ada top-up, tidak ada input `initialBalance`, tidak ada registrasi kartu dari dashboard (Cards murni read-only), tidak ada `FULL_BATTERY` / `NO_LOAD` / `minCurrentThresholdA` / `isBelowThreshold` / `overtimeCostRp`.

---

## 5. Cara Menjalankan & Verifikasi

### Menjalankan Lokal (dengan Backend Docker Compose)
1. Jalankan backend CAZKA dari root workspace:
   ```powershell
   docker compose --profile full up -d
   ```
2. Pastikan `.env` di `cazka-dashboard/` mengarah ke API Gateway (default proxy dev `http://localhost:8081`):
   ```env
   VITE_API_BASE_URL=
   VITE_API_PROXY_TARGET=http://localhost:8081
   ```
3. Jalankan dev server:
   ```powershell
   npm install
   npm run dev
   ```

### Quality Gates (Code Analysis & Build)
```powershell
npm run type-check   # tsc --noEmit (strict, noUnusedLocals, noUnusedParameters)
npm run lint         # ESLint 9 flat config (--max-warnings 0, no-console: error)
npm run build        # tsc && vite build
```
