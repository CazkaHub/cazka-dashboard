---
document_id: CAZKA-PRD-DASH-001
title: CAZKA Dashboard Product Requirements Document
version: "0.1"
status: draft_for_review
language: id-ID
last_updated: 2026-11-22
parent_document:
  document_id: CAZKA-PRD-GEN-ENG-001
  version: "1.1"
related_artifacts:
  - CAZKA_API_Gateway_PRD_v0.1.md
  - CAZKA_Auth_Service_PRD_v0.8.md
  - CAZKA_Billing_Service_PRD_v0.1.md
  - CAZKA_Card_Service_PRD_v0.1.md
  - CAZKA_Core_Service_PRD_v0.1.md
  - CAZKA_Device_Registry_Service_PRD_v0.1.md
  - CAZKA_Session_Service_PRD_v0.1.md
  - CAZKA_Telemetry_Service_PRD_v0.1.md
  - CAZKA_Analytics_Service_PRD_v0.1.md
  - CAZKA_Integration_Test_PRD_v0.1.md
repository: cazka-dashboard
application: CAZKA Owner/Operator Web Dashboard
runtime_environment: development
audience:
  - CAZKA project team
  - Frontend developers
  - Backend developers
  - UI/UX designers
  - Security reviewers
  - Integration Test contributors
  - AI assistants and coding agents
---

# CAZKA — Dashboard PRD

> Dokumen ini menetapkan kebutuhan fungsional dan implementasi frontend untuk repository `cazka-dashboard`. Dashboard merupakan aplikasi web untuk Owner dan Operator dalam mengelola station/locker/device, memantau operasional, mengelola tarif, kartu, session, telemetry, dan analytics. Dashboard mengakses seluruh backend melalui API Gateway dan bukan sumber kebenaran business rules, authorization, maupun data bisnis.

## Instruksi untuk Kontributor dan AI

1. General & Engineering PRD v1.1 adalah baseline utama CAZKA. PRD ini tidak boleh mengubah product scope, business rules, API/MQTT contracts, atau keputusan teknis yang sudah disetujui.
2. Repository `cazka-dashboard` merupakan frontend web React + TypeScript + Vite dengan npm dan `package-lock.json`.
3. Seluruh HTTP public API dashboard diakses melalui API Gateway. Dashboard tidak memanggil backend microservices secara langsung.
4. ESP32 tidak berkomunikasi langsung dengan browser/frontend. Device menggunakan AWS IoT Core MQTT dan backend path yang ditentukan.
5. Dashboard bukan tempat business rules dan bukan security enforcement utama. Semua authorization harus ditegakkan oleh backend service pemilik endpoint.
6. Role aplikasi saat ini adalah `OWNER` dan `OPERATOR`. Jangan menambahkan role `AUDITOR`, `ADMIN`, atau role lain tanpa keputusan/Enum Catalog update.
7. UI boleh menyembunyikan atau menonaktifkan action berdasarkan role untuk usability, tetapi hal itu bukan pengganti backend authorization.
8. Gunakan API ID dan public path yang tersedia pada API Schema. Jangan membuat endpoint, query field, request property, atau response property frontend-only yang tidak didukung kontrak.
9. Nilai uang menggunakan integer Rupiah. Jangan format atau menyimpan money sebagai floating-point number; format Rupiah dilakukan untuk presentation.
10. Timestamp dari backend adalah ISO 8601 UTC. Dashboard menampilkan waktu dalam `Asia/Jakarta` untuk prototype.
11. Jangan menampilkan atau mengaktifkan fitur top-up, refund otomatis, `FULL_BATTERY`, `NO_LOAD`, threshold current, overtime fee, max daily fee, atau maximum session duration charge.
12. `API-SES-03` dan `API-TEL-01` memiliki contoh field threshold/load status lama; field tersebut tidak boleh ditampilkan karena fitur terkait DROPPED.
13. `API-CRD-02.initialBalance` pada API Schema belum selaras dengan keputusan saldo demo melalui manual database insert. Dashboard tidak boleh menyediakan initial balance input sampai kontrak dan keputusan saldo direkonsiliasi.
14. General PRD menyatakan door-close timeout configurable melalui dashboard (default awal 60 detik), tetapi API untuk membaca/mengubah konfigurasi tersebut belum tersedia. Jangan membuat halaman/form aktif sampai contract, role, dan storage owner disepakati.
15. Konfigurasi frontend non-secret (misalnya API base URL) boleh diberikan saat build/runtime melalui konfigurasi publik. Tidak boleh ada database credentials, JWT signing keys, AWS secret, device private key, atau backend secret di browser bundle.
16. Token storage policy, refresh-token handling, CSRF/cookie strategy, dan exact JWT claim mapping harus mengikuti keputusan Auth/Gateway. Jangan memutuskan localStorage/sessionStorage/cookie secara sepihak.
17. Dokumen ini tidak mendefinisikan CI/CD atau deployment.

## Status Keputusan

| Status | Makna |
|---|---|
| `DISETUJUI` | Sudah ditetapkan pada General & Engineering PRD atau disetujui eksplisit pemilik proyek. |
| `PROPOSAL DISETUJUI` | Rekomendasi engineering yang telah disetujui sebagai standar. |
| `PENDING` | Belum ada keputusan/kontrak final; implementasi terkait tidak boleh mengarang perilaku. |
| `NOT APPLICABLE` | Tidak relevan untuk Dashboard; alasan dicantumkan. |
| `OUT OF SCOPE / DROPPED` | Tidak boleh diimplementasikan pada prototype. |

---

# 1. Kontrol Dokumen dan Riwayat Versi

| Atribut | Nilai |
|---|---|
| Nama dokumen | CAZKA Dashboard PRD |
| Document ID | `CAZKA-PRD-DASH-001` |
| Repository | `cazka-dashboard` |
| Application | CAZKA Owner/Operator Web Dashboard |
| Versi | `0.1` |
| Status | Draft for Review |
| Parent document | General & Engineering PRD v1.1 |
| API baseline | CAZKA API Schema |
| Gateway reference | API Gateway PRD v0.1 |
| Individual Repository PRD Template | v0.8 |
| Framework | React + TypeScript + Vite |
| Package manager | npm |
| Runtime environment | `development` |
| Backend base URL | Melalui API Gateway; nilai aktual PENDING |
| Database | NOT APPLICABLE; browser client tidak memiliki DB access |
| Pemilik | Tim proyek CAZKA |
| Format | Markdown |

## 1.1 Riwayat Versi

| Versi | Tanggal | Perubahan | Status |
|---|---|---|---|
| 0.1 | 22 Nov 2026 | PRD Dashboard pertama berdasarkan General & Engineering PRD v1.1, API Schema, dan PRD backend terkait. | Draft for Review |

# 2. Referensi dan Source Artifacts

| Artefak | Versi/ID | Bagian yang digunakan | Catatan |
|---|---|---|---|
| General & Engineering PRD | v1.1 | Dashboard scope, FR-DSH-01..09, security, API access, frontend technology, configuration, observability, single environment. | Parent baseline. |
| API Schema | `Teks yang ditempel (1).txt` | API-AUTH-01..04, API-REG-01..09, API-CORE-01..02, API-BIL-01..03, API-CRD-01..02, API-SES-01..04, API-TEL-01, API-ANL-01..04. | Source of truth untuk public API. |
| API Gateway PRD | v0.1 | Public entry, route map, JWT edge validation, CORS, X-Request-Id, error passthrough. | Dashboard hanya memakai Gateway base URL. |
| Auth Service PRD | v0.8 | Login, refresh, logout, me, roles, JWT lifecycle. | Token storage and refresh client details masih PENDING. |
| Device Registry Service PRD | v0.1 | Station/locker/device list, provisioning, replacement, revoke, registry audit. | UI mengikuti endpoint Registry yang tersedia. |
| Core Service PRD | v0.1 | Manual unlock dan locker service status. | UI tidak mengirim MQTT langsung. |
| Billing Service PRD | v0.1 | Active tariff, tariff history, create tariff. | Tarif hanya dapat diubah Owner. |
| Card Service PRD | v0.1 | Card list/register dan payment business rules. | Tidak ada top-up; initial balance API reconciliation. |
| Session Service PRD | v0.1 | Session list/export/detail, realtime locker states. | `loadStatus`/overtime fields lama tidak boleh ditampilkan. |
| Telemetry Service PRD | v0.1 | Power curve API-TEL-01. | Threshold-related fields tidak boleh ditampilkan. |
| Analytics Service PRD | v0.1 | Overview, period summary, trends, utilization. | Beberapa aggregation semantics masih PENDING. |
| Integration Test PRD | v0.1 | Frontend component and E2E test expectations. | Parent testing strategy. |

Jika API Schema memiliki contoh lama yang bertentangan dengan General PRD v1.1 atau business rule terbaru, Dashboard harus mengikuti kontrak setelah reconciliation dan tidak boleh mempertahankan fitur lama hanya karena masih terlihat pada contoh response.

# 3. Component Overview

CAZKA Dashboard adalah web application untuk Owner dan Operator. Aplikasi menyediakan:
- Login dan session management untuk pengguna dashboard.
- Ringkasan kondisi operasional station/locker.
- Pengelolaan station, locker, device, dan audit registry.
- Pemantauan door/lock/relay/occupancy.
- Daftar dan registrasi kartu RFID.
- Pengelolaan tarif global bagi Owner.
- Riwayat/detail session dan export CSV.
- Power curve untuk session.
- Analytics revenue, energi, peak-hour, dan utilization.
- Manual unlock dan perubahan service status locker.

Dashboard tidak memproses transaksi RFID secara langsung dan tidak menjadi customer app. Alur Tap In/Tap Out dimulai dari RFID reader pada ESP32 dan diorkestrasi Core Service.

## 3.1 Tujuan

1. Memberikan satu antarmuka operasional bagi Owner dan Operator.
2. Menampilkan status station/locker/device berdasarkan API backend.
3. Memudahkan Owner mengelola tarif dan operasi administrasi yang diizinkan.
4. Memudahkan Operator melakukan aktivitas operasional yang diperbolehkan.
5. Menyediakan visibility terhadap charging sessions, pembayaran yang tercatat, power curve, dan analytics.
6. Memberikan feedback visual untuk loading, success, rejection, stale data, dan service failure.
7. Menampilkan data yang aman dan sesuai role tanpa mengambil alih backend authorization.
8. Menjaga semua request melalui API Gateway dan membawa `X-Request-Id` untuk traceability.
9. Memastikan nominal, timestamp, status, dan label yang terlihat konsisten dengan backend contract.

## 3.2 Non-goals

- Customer mobile app atau customer-facing self-service app.
- Customer account/profile management.
- Top-up, e-wallet, payment gateway, atau refund otomatis.
- Proses Tap In/Tap Out dari browser.
- Mengendalikan relay/solenoid secara langsung lewat browser/MQTT.
- Mengakses AWS IoT Core langsung dari browser.
- Mengambil atau menyimpan ESP32 private key/certificate.
- Menjadi sumber kebenaran saldo kartu, tarif, session, telemetry, atau analytics.
- Menghitung ulang tagihan atau revenue di frontend.
- Mengubah hardware state secara optimistik tanpa konfirmasi backend.
- Menampilkan battery-full/NO_LOAD/threshold-current status.
- Mengelola deployment, infrastructure, atau backend secrets.

# 4. Users, Roles, dan Permission Boundary

## 4.1 Actors

| Actor | Description |
|---|---|
| OWNER | Pengguna dengan hak administrasi yang lebih luas, termasuk membuat/memperbarui station sesuai API, mengubah tarif, serta melihat informasi audit tertentu. |
| OPERATOR | Pengguna operasional yang dapat melihat data dan melakukan tindakan operasional sesuai permission API. |

Tidak ada role Dashboard lain di baseline sekarang.

## 4.2 Role-based UI Behavior

Dashboard boleh mengatur visibility/action availability berdasarkan role yang diketahui dari Auth API-AUTH-04 atau trusted authentication context.

| Capability | OWNER | OPERATOR | Source |
|---|---:|---:|---|
| Login | Ya | Ya | API-AUTH-01 |
| View current profile | Ya | Ya | API-AUTH-04 |
| View station list | Ya | Ya | API-REG-01 |
| Create station | Ya | Tidak | API-REG-02 |
| Update station | Ya | Tidak | API-REG-03 |
| View station lockers | Ya | Ya | API-REG-04 |
| Provision locker/device | Ya | Ya | API-REG-05 |
| Replace device | Ya | Ya | API-REG-06 |
| Revoke device | Ya | Ya | API-REG-07 |
| Update locker label | Ya | Ya | API-REG-08 |
| View registry audit logs | OWNER only per API access | Tidak | API-REG-09 |
| Manual unlock | Ya | Ya | API-CORE-01 |
| Set locker OOS/ACTIVE | Ya | Ya | API-CORE-02 |
| View active tariff/history | Ya | Ya | API-BIL-01/02 |
| Create tariff | Ya | Tidak | API-BIL-03 |
| View card list | Ya | Ya | API-CRD-01 |
| Register card | Ya | Ya | API-CRD-02; initial balance input blocked pending reconciliation |
| View session list/export/detail | Ya | Ya | API-SES-01/02/03 |
| View realtime locker state | Ya | Ya | API-SES-04 |
| View power curve | Ya | Ya | API-TEL-01 |
| View analytics | Ya | Ya | API-ANL-01..04 |

**Important:** API Schema API-REG-09 error example menyebut Auditor, tetapi allowed role kolom menyebut OWNER. Current user role enum hanya OWNER/OPERATOR. UI mengikuti explicit allowed role kolom OWNER; mismatch tetap harus direkonsiliasi di API Schema/Registry PRD. Dashboard tidak boleh membuat role AUDITOR.

## 4.3 Authorization Enforcement

- UI role gating adalah user experience.
- Backend provider tetap memeriksa role dan resource permission setiap request.
- Gateway melakukan edge authentication; domain service melakukan role/resource authorization.
- Dashboard tidak boleh mengirim `X-User-Role` atau `X-User-Id` untuk menentukan permission.
- Jika backend merespons 403, Dashboard menampilkan akses ditolak dan tidak mencoba menyiasati dengan request lain.
- Role tidak boleh hanya disimpan sebagai UI state yang dapat diubah oleh browser user untuk memperoleh akses.

# 5. Information Architecture dan Navigation

## 5.1 Proposed Main Navigation

Susunan navigasi berikut merupakan rekomendasi UX berdasarkan kemampuan backend yang tersedia. Nama menu dan grouping visual dapat disesuaikan melalui review desain, tetapi tidak boleh menciptakan fitur baru.

| Main menu | Pages/sub-pages | Endpoint utama |
|---|---|---|
| Overview | Realtime Overview | API-ANL-01 |
| Stations & Lockers | Station List, Station Detail/Locker List, Create/Edit Station, Locker Detail/Management | API-REG-01..08, API-SES-04 |
| Devices | Device Details/Replacement/Revocation (sebagai bagian detail locker atau station) | API-REG-04..07 |
| Cards | Card List, Register Card | API-CRD-01..02 |
| Tariffs | Active Tariff, Tariff History, Create Tariff | API-BIL-01..03 |
| Sessions | Session History, Session Detail, Export CSV, Power Curve | API-SES-01..03, API-TEL-01 |
| Analytics | Period Summary, Trends, Utilization | API-ANL-02..04 |
| Registry Audit | Registry Audit Log | API-REG-09; Owner only |
| Profile / Account | Current User, Logout | API-AUTH-03..04 |

`Realtime Overview` dapat menyediakan quick access ke Stations & Lockers and Sessions, tetapi tidak boleh menambahkan API baru.

## 5.2 Layout Proposal

Recommended dashboard shell:
- Sidebar navigation.
- Header dengan nama aplikasi, current user, role, dan logout.
- Main content area.
- Station selector/global filter bila relevan.
- Page-level loading/error feedback.
- Responsive layout untuk desktop dan tablet; mobile layout dapat dioptimalkan untuk kebutuhan operasional tetapi tidak menggantikan desktop admin use.

Exact visual design system, logo/brand palette, typography, sidebar collapse behavior, and responsive breakpoints masih merupakan UI design decision.

## 5.3 Protected Routes

- Public route: `/login`.
- Protected application routes memerlukan authentication.
- Jika token expired/invalid, arahkan ke login setelah refresh behavior yang disepakati gagal.
- Jika user sudah authenticated dan membuka `/login`, redirect ke default landing page yang dipilih aplikasi.
- Route guards hanya sebagai UX; backend tetap enforcement.
- Deep links harus mempertahankan intended destination setelah login, tanpa membawa token atau secret pada URL.

Exact client-side route naming adalah frontend implementation detail dan tidak mengubah backend API path.

# 6. Feature Requirements and Page Behavior

## 6.1 Authentication

**Related APIs**
- `API-AUTH-01` POST `/api/v1/auth/login`
- `API-AUTH-02` POST `/api/v1/auth/refresh`
- `API-AUTH-03` POST `/api/v1/auth/logout`
- `API-AUTH-04` GET `/api/v1/auth/me`

Requirements:
1. Login form menerima `username` dan `password`.
2. Validasi required fields sebelum request.
3. Menampilkan error `ERR_INVALID_CREDENTIALS`, `ERR_ACCOUNT_INACTIVE`, dan `ERR_VALIDATION_FAILED` tanpa mengungkapkan detail tambahan yang tidak diberikan API.
4. Setelah login sukses, mendapatkan access token, refresh token, expiry seconds, dan user role.
5. Memuat profil user menggunakan API-AUTH-04 sesuai Auth contract.
6. Logout memanggil API-AUTH-03 dengan refresh token sesuai request contract.
7. Saat refresh diperlukan, gunakan API-AUTH-02 sesuai Auth rotation/reuse policy yang difinalisasi.
8. Menangani simultaneous 401/refresh flow agar tidak membuat banyak refresh requests bersamaan.
9. Jika refresh gagal/expired, clear authenticated state dengan aman dan redirect ke login.
10. Jangan menampilkan token pada UI, route URL, toast, log, atau browser console.

PENDING:
- Apakah token disimpan pada memory, sessionStorage, localStorage, atau HttpOnly cookie.
- CSRF strategy jika cookie digunakan.
- Exact refresh token rotation/reuse behavior di browser.
- Logout behavior jika refresh token tidak tersedia atau access token expired.
- JWT issuer/audience/claim mapping.
- Apakah refresh dipicu proactively sebelum expiry atau hanya pada 401.

Dashboard tidak boleh menentukan token persistence/rotation secara sepihak; ikuti keputusan Auth/Gateway security.

## 6.2 Realtime Overview

**Related API:** `API-ANL-01` GET `/api/v1/analytics/realtime-overview`

Tujuan:
- Menampilkan jumlah active sessions.
- Occupied lockers.
- Available lockers.
- Out-of-service lockers.
- Revenue hari ini.
- Energy hari ini.

UI behavior:
1. Menyediakan station filter, termasuk opsi `all` sesuai API Schema.
2. Memuat nilai KPI dari API response, bukan menghitung ulang dari daftar sesi di browser.
3. Menampilkan waktu update data menggunakan response timestamp.
4. Menyediakan manual refresh.
5. Auto-refresh interval belum ditetapkan; default periodic polling tidak boleh di-hard-code tanpa keputusan/konfigurasi.
6. Menampilkan loading, error, empty, dan stale-data states.
7. Tidak menganggap nilai kosong/null sama dengan 0 kecuali API contract menyatakan demikian.
8. Bila source timestamp stale, tampilkan indikator data terakhir diperbarui; jangan mengklaim real-time jika backend hanya memberikan data agregat tertunda.
9. Jika `stationId=all`, tampilkan scope all stations dengan jelas.
10. Revenue harus ditampilkan sebagai integer Rupiah dari API setelah schema reconciliation.
11. Energy kWh ditampilkan sesuai precision response.

UI sections proposal:
- KPI cards: Active sessions, Occupied lockers, Available lockers, OOS lockers.
- KPI cards: Today's revenue, Today's energy.
- Latest operational state summary jika data tersedia dari API-SES-04.
- Shortcut: Session History, Stations & Lockers, Analytics.

PENDING:
- API-ANL-01 dependency/freshness semantics.
- Polling/refresh interval.
- Whether API-SES-04 is queried separately to render individual locker states on overview.
- Error partial-loading policy if analytics is available but state service is not.

## 6.3 Station Management

**Related APIs**
- `API-REG-01` GET `/api/v1/stations`
- `API-REG-02` POST `/api/v1/stations`
- `API-REG-03` PATCH `/api/v1/stations/{stationId}`
- `API-REG-04` GET `/api/v1/stations/{stationId}/lockers`

Features:
1. Station list page dengan pagination dan filter status ACTIVE/INACTIVE sesuai API-REG-01.
2. Menampilkan station name, address, status, timezone, dan total lockers.
3. Owner dapat membuat station via API-REG-02.
4. Owner dapat mengubah name, address, status via API-REG-03.
5. Operator dapat melihat daftar/details tetapi tidak melihat active create/edit control untuk station.
6. Menangani `ERR_INVALID_QUERY_PARAM`, `ERR_STATION_NOT_FOUND`, `ERR_STATION_HAS_ACTIVE_SESSIONS`, dan validation errors sesuai provider response.
7. Nonaktifkan aksi update status yang tidak valid jika API response mengembalikan active-session conflict; jangan memaksa override di frontend.
8. Station detail menyediakan locker list melalui API-REG-04.
9. Timezone station ditampilkan; prototype baseline `Asia/Jakarta`.
10. Jangan menyimpan station data sebagai authoritative local state; query cache hanya cache response API.

Create/edit form fields:
- `name`
- `address`
- `timezone` untuk create sesuai API request schema.

**PENDING:** update endpoint API-REG-03 contoh request tidak secara eksplisit memasukkan timezone; frontend tidak boleh menambah field update yang tidak didukung.

## 6.4 Locker and Device Registry Management

**Related APIs**
- `API-REG-04` GET `/api/v1/stations/{stationId}/lockers`
- `API-REG-05` POST `/api/v1/stations/{stationId}/lockers`
- `API-REG-06` POST `/api/v1/lockers/{lockerId}/replace-device`
- `API-REG-07` POST `/api/v1/devices/{deviceId}/revoke`
- `API-REG-08` PATCH `/api/v1/lockers/{lockerId}`

UI behavior:
1. Station detail menunjukkan locker label, administrative status, out-of-service reason, dan active device summary sesuai API-REG-04.
2. Provision locker menggunakan API-REG-05 dengan label.
3. Setelah provisioning sukses, tampilkan one-time credentials bundle hanya dalam secure one-time display/download flow yang didukung API/client design.
4. Warning yang jelas bahwa private key hanya ditampilkan sekali.
5. Jangan menaruh private key, certificate bundle, atau one-time credentials pada React global state persisten, localStorage, sessionStorage, analytics, logs, browser console, atau URL.
6. Setelah halaman credential ditutup/ditinggalkan, jangan mencoba mengambil ulang secret dari state/cache.
7. Jika backend menyatakan private key hanya tampil sekali, UI harus membuat user menyadari bahwa bundle perlu diamankan sebelum menutup halaman.
8. Device replacement memakai API-REG-06 dengan `reason` yang tersedia pada Enum Catalog/API.
9. Revoke memakai API-REG-07 dengan reason valid.
10. Update locker label memakai API-REG-08.
11. REVOKED device ditampilkan jelas dan tidak ditampilkan sebagai active device.
12. Riwayat device replacement harus tetap dapat dibedakan dari locker identity yang tetap.
13. Jangan menampilkan private material atau full certificate secret setelah initial provisioning response.
14. Semua mutation menampilkan confirmation dialog dan hasil dari backend; jangan menandai sukses sebelum provider success.
15. Duplicate locker label, missing station/locker/device, AWS provisioning failure, AWS sync failure, and already-revoked errors ditampilkan sesuai message/code response.

Provisioning one-time credential special handling:
- Avoid caching response in TanStack Query persistent cache.
- Avoid browser service worker/cache persistence for credential response.
- Set response data cache policy through backend/gateway consistent with sensitive one-time response.
- Dashboard must not attempt to save secret bundle to app database (there is no frontend DB).
- Exact "download credentials" UX and browser file generation method are frontend implementation decisions, subject to security review.

## 6.5 Operational Locker State

**Related API**
- `API-SES-04` GET `/api/v1/stations/{stationId}/realtime-states`
- `API-CORE-01` POST `/api/v1/lockers/{lockerId}/manual-unlock`
- `API-CORE-02` PATCH `/api/v1/lockers/{lockerId}/service-status`

Locker state information:
- `occupancyStatus`: AVAILABLE/OCCUPIED.
- `doorState`: OPEN/CLOSED.
- `lockState`: LOCKED/UNLOCKED.
- `relayState`: ON/OFF.
- `currentSessionId`.
- `updatedAt`.
- Registry administrative status: ACTIVE/OUT_OF_SERVICE, shown separately from operational occupancy.

Rules:
1. Do not merge Registry administrative status and Session occupancy status into one invented status enum.
2. Show last update timestamp and identify stale data.
3. Door OPEN should visually indicate relay safety expectation OFF; however backend-reported relay state remains the value to display. If state conflicts (door OPEN + relay ON), show a warning/incident indication and do not assume frontend can switch relay.
4. Publish success/command sent is not proof of physical lock movement.
5. Command acknowledgment is not required by product baseline; physical status awareness comes from hardware-state updates.
6. Locker unavailable due to OOS cannot be treated as AVAILABLE for new transaction.
7. Manual unlock and service status actions require explicit user confirmation.
8. On success, refresh operational state from API; don't optimistically set door/lock/relay state to success.
9. On failure/timeout, show uncertain result and request state refresh; do not blindly repeat physical command.
10. In case payment succeeded but lock failed, display/operational state must reflect source service rules: session COMPLETED, wallet payment SUCCESS, relay OFF, locker OOS, physical occupancy OCCUPIED until item removed. Dashboard must not show charge reversal/refund as if automatic.

### Manual Unlock

Request `API-CORE-01`:
- `reason`
- `forceCompleteActiveSession`

UI should:
- Require reason text.
- Clearly warn user this is an administrative physical override.
- Ask whether active session should be force-completed only if allowed by policy and request schema.
- Show confirmation modal with locker label/identifier.
- Send POST request.
- Display `MANUAL_UNLOCK_SENT` or backend error.
- Refresh state via API-SES-04.
- Never publish MQTT directly from browser.

### Locker Service Status

Request `API-CORE-02`:
- status ACTIVE or OUT_OF_SERVICE per API contract.
- reason fields per API Schema if required.

UI should:
- Confirm action and show impact: locker will not accept new Tap In while OOS.
- Refresh Registry admin status and Session operational state after mutation.
- If active session blocks transition, show downstream conflict; do not override from UI.
- Distinguish setting locker OOS/ACTIVE from changing physical door/lock/relay state.

## 6.6 Card Management

**Related APIs**
- `API-CRD-01` GET `/api/v1/cards`
- `API-CRD-02` POST `/api/v1/cards`

Card list page:
- Shows card identifier, masked UID hash, balance integer Rupiah, ACTIVE/BLOCKED status, last tap time.
- Pagination and status filter follow API-CRD-01.
- Sensitive UID hash must be masked; do not show full hash by default.
- Do not expose raw RFID UID anywhere.

Card registration:
- API Schema API-CRD-02 currently has `uidHash` and `initialBalance`.
- Current approved business rule says demo balances are seeded by manual database insert; there is no top-up/payment gateway in prototype.
- The Card Service PRD flags `initialBalance` as a contract mismatch/pending.
- Therefore Dashboard must not ship an active initial balance form or promise that registration funds a card until Card/General/API Schema decisions are reconciled.
- If card registration is approved without initial balance, request shape must be updated first; do not send a fabricated zero/default unless contract permits it.

Out of scope:
- Top-up.
- Refund.
- Payment gateway.
- Customer mobile wallet.
- Customer self-service card balance operations.

## 6.7 Tariff Management

**Related APIs**
- `API-BIL-01` GET `/api/v1/tariffs/active`
- `API-BIL-02` GET `/api/v1/tariffs/history`
- `API-BIL-03` POST `/api/v1/tariffs`

Features:
1. View current active global tariff.
2. View tariff history.
3. Owner can create a new tariff via API-BIL-03.
4. Operator can view current tariff/history but cannot create/update.
5. Display currency as integer Rupiah.
6. Show effective date/time in Asia/Jakarta presentation while preserving UTC backend timestamp.
7. New tariff takes effect at 00:00 Asia/Jakarta on effective date; dashboard form must capture the approved effective date field once API schema is reconciled.
8. Tariff changes do not mutate existing active-session snapshots.
9. Require confirmation before creating a new global tariff, because it affects new sessions across stations.
10. Validate non-negative values on client for usability, but backend remains authoritative.

### Tariff Fields

Based on current ERD/approved business rules:
- `name`
- `baseFeeRp`
- `energyRateRpPerWh`
- `rentalRateRpPerMinute`
- `minBalanceRequiredRp`
- `plnCostRpPerKwh`
- `effectiveDate`/effective-from concept

Reconciliation:
- Existing API-BIL-01/02/03 examples still contain old fields: time block, fee per time block, fee per kWh, max session duration, overtime fee, max daily fee.
- Those fields must not be shown.
- API-BIL-03 does not yet include explicit `effectiveDate` even though product rules require effective date at local 00:00.
- Dashboard tariff create form is blocked until API Schema/Billing PRD are reconciled to current tariff fields and effective date semantics.
- Do not create tariff with old field set.
- No tariff per station; tariff scope is global.

## 6.8 Session History

**Related API:** `API-SES-01` GET `/api/v1/sessions`

Fields:
- `startDate`
- `endDate`
- `stationId`
- `cardId`
- `status`
- `page`
- `limit`

UI behavior:
1. Search sessions by date range, station, card, status.
2. Validate startDate not greater than endDate.
3. Pagination controlled by frontend using returned `meta`.
4. Show status accurately: ACTIVE, COMPLETED, CANCELLED_TIMEOUT, FORCE_CLOSED_ADMIN.
5. Show station and locker labels, card reference, start/end time, rental duration, energy delta, and total cost if provided.
6. All money values formatted as integer Rupiah.
7. Show time in Asia/Jakarta.
8. Clicking a row opens detail via API-SES-03.
9. Preserve filters when navigating to details and back.
10. Do not label `CANCELLED_TIMEOUT` or `FORCE_CLOSED_ADMIN` as paid transactions.

## 6.9 Session CSV Export

**Related API:** `API-SES-02` GET `/api/v1/sessions/export-csv`

- Export filters should match current session list filters.
- Do not include pagination params if API schema does not require them.
- Maximum export range 365 days, per API contract.
- Download file using content headers from provider/gateway.
- Filename should be provided by backend; do not invent server filename if absent.
- Show meaningful validation for `ERR_EXPORT_RANGE_TOO_LARGE`.
- Do not reconstruct CSV in frontend from current visible table page, because user requested complete filtered export.
- Protect against accidental repeated download clicks while one export is active.
- CSV may contain session/card identifiers according to backend contract; do not log the file contents.

## 6.10 Session Detail

**Related API:** `API-SES-03` GET `/api/v1/sessions/{sessionId}`

Display:
- Session ID.
- Session status.
- Station name.
- Locker label.
- Masked card UID hash.
- Start time and end time.
- Rental duration.
- Total energy Wh (if valid).
- Billing breakdown.

Billing UI fields after schema reconciliation:
- Base cost.
- Rental cost.
- Energy cost.
- Total cost.
- Estimated PLN cost.

Fields explicitly removed from UI:
- `loadStatus`.
- `belowThresholdSinceWib`.
- `overtimeCostRp`.
- `timeCostRp` old naming (replaced with `rentalCostRp`).
- Battery-full and NO_LOAD labels.

If `totalEnergyWh` is NULL due to invalid/missing meter data, show unavailable/under review state; do not display 0 Wh as if it were a valid reading.

## 6.11 Power Curve

**Related API:** `API-TEL-01` GET `/api/v1/telemetry/sessions/{sessionId}/power-curve`

Display chart data:
- recorded timestamp.
- voltage V.
- current A.
- power W.
- accumulated energy Wh.

Rules:
1. Data points are associated with the same sessionId as session detail.
2. Show chart in timestamp order.
3. Preserve gaps in telemetry; do not draw interpolated energy values for billing or imply continuous sensor samples where data is missing.
4. Label `energyWh` as accumulated meter reading, not interval consumption.
5. Show last measurement timestamp and stale indicator.
6. `recordedAt` backend timestamp should be UTC; presentation converts to Asia/Jakarta.
7. Do not display `minCurrentThresholdA` or `isBelowThreshold`.
8. Do not show FULL_BATTERY/NO_LOAD.
9. Handle `ERR_TELEMETRY_NOT_FOUND` with empty chart state and explanatory message.

Chart library has not been selected in the Global PRD; a charting library recommendation is PENDING. Do not choose a library in the shared standard without approval.

## 6.12 Analytics

**Related APIs**
- `API-ANL-01` Realtime overview.
- `API-ANL-02` Period summary.
- `API-ANL-03` Trends.
- `API-ANL-04` Utilization.

Pages/components:
1. Period summary with DAILY/WEEKLY/MONTHLY selector.
2. Revenue and energy trend charts by station and date range.
3. Peak-hour distribution.
4. Locker utilization table/chart.
5. PLN cost and gross margin metrics where API supplies valid fields.

Rules:
- Filter station/date range must drive the request parameters.
- Revenue excludes top-up; prototype has no top-up.
- Revenue includes successful charge payments of completed sessions, including payment success with subsequent lock failure.
- Do not infer margin/revenue from raw card balance movements or sum of wallet records in browser.
- Gross margin comes from Analytics API, not frontend formula.
- Use API field precision and integer money convention after response schema reconciliation.
- Show `timestamp`/updated time where possible to distinguish current from stale analytics.
- Empty/partial response should not be converted to made-up zeros.
- Do not label hourly session count or utilization as authoritative where upstream formula semantics remain PENDING.

Reconciliation items:
- API example money values use decimals; replace with integer Rupiah after contract update.
- `grossMarginPercentage` formula and zero-revenue behavior remain PENDING.
- Unique user semantic remains PENDING.
- Hourly traffic attribution remains PENDING.
- Utilization denominator/occupied interval definition remains PENDING.
- Weekly first day remains PENDING.

## 6.13 Registry Audit Log

**Related API:** `API-REG-09` GET `/api/v1/registry/audit-logs`

- Menu/page is OWNER-only based on API allowed-role column.
- Filters/pagination follow API Schema.
- Display actor, action, target type/ID, old value, new value, timestamp as returned.
- Render `oldValue`/`newValue` safely; do not render raw HTML or execute embedded content.
- Operator menu hidden, but backend 403 still handled.
- API Schema error example says OWNER or Auditor while allowed role column says OWNER; current role catalog has only OWNER/OPERATOR. Dashboard follows OWNER until source reconciliation; do not add Auditor role.

# 7. Frontend API Integration Map

All base paths in this table are public API paths. They must be called through API Gateway base URL.

| Dashboard feature | API ID | Method | Path | Provider | Access |
|---|---|---|---|---|---|
| Login | API-AUTH-01 | POST | `/api/v1/auth/login` | Auth | Public |
| Refresh | API-AUTH-02 | POST | `/api/v1/auth/refresh` | Auth | Refresh-token flow |
| Logout | API-AUTH-03 | POST | `/api/v1/auth/logout` | Auth | OWNER/OPERATOR |
| Current profile | API-AUTH-04 | GET | `/api/v1/auth/me` | Auth | OWNER/OPERATOR |
| Station list | API-REG-01 | GET | `/api/v1/stations` | Registry | OWNER/OPERATOR |
| Station create | API-REG-02 | POST | `/api/v1/stations` | Registry | OWNER |
| Station update | API-REG-03 | PATCH | `/api/v1/stations/{stationId}` | Registry | OWNER |
| Station lockers | API-REG-04 | GET | `/api/v1/stations/{stationId}/lockers` | Registry | OWNER/OPERATOR |
| Locker/device provision | API-REG-05 | POST | `/api/v1/stations/{stationId}/lockers` | Registry | OWNER/OPERATOR |
| Device replacement | API-REG-06 | POST | `/api/v1/lockers/{lockerId}/replace-device` | Registry | OWNER/OPERATOR |
| Device revoke | API-REG-07 | POST | `/api/v1/devices/{deviceId}/revoke` | Registry | OWNER/OPERATOR |
| Locker label update | API-REG-08 | PATCH | `/api/v1/lockers/{lockerId}` | Registry | OWNER/OPERATOR |
| Registry audit | API-REG-09 | GET | `/api/v1/registry/audit-logs` | Registry | OWNER |
| Manual unlock | API-CORE-01 | POST | `/api/v1/lockers/{lockerId}/manual-unlock` | Core | OWNER/OPERATOR |
| Locker service status | API-CORE-02 | PATCH | `/api/v1/lockers/{lockerId}/service-status` | Core | OWNER/OPERATOR |
| Active tariff | API-BIL-01 | GET | `/api/v1/tariffs/active` | Billing | OWNER/OPERATOR |
| Tariff history | API-BIL-02 | GET | `/api/v1/tariffs/history` | Billing | OWNER/OPERATOR |
| Create tariff | API-BIL-03 | POST | `/api/v1/tariffs` | Billing | OWNER |
| Card list | API-CRD-01 | GET | `/api/v1/cards` | Card | OWNER/OPERATOR |
| Card register | API-CRD-02 | POST | `/api/v1/cards` | Card | OWNER/OPERATOR; initialBalance blocked |
| Session list | API-SES-01 | GET | `/api/v1/sessions` | Session | OWNER/OPERATOR |
| Session CSV | API-SES-02 | GET | `/api/v1/sessions/export-csv` | Session | OWNER/OPERATOR |
| Session detail | API-SES-03 | GET | `/api/v1/sessions/{sessionId}` | Session | OWNER/OPERATOR |
| Realtime locker states | API-SES-04 | GET | `/api/v1/stations/{stationId}/realtime-states` | Session | OWNER/OPERATOR |
| Power curve | API-TEL-01 | GET | `/api/v1/telemetry/sessions/{sessionId}/power-curve` | Telemetry | OWNER/OPERATOR |
| Analytics overview | API-ANL-01 | GET | `/api/v1/analytics/realtime-overview` | Analytics | OWNER/OPERATOR |
| Analytics period summary | API-ANL-02 | GET | `/api/v1/analytics/period-summary` | Analytics | OWNER/OPERATOR |
| Analytics trends | API-ANL-03 | GET | `/api/v1/analytics/trends` | Analytics | OWNER/OPERATOR |
| Analytics utilization | API-ANL-04 | GET | `/api/v1/analytics/utilization` | Analytics | OWNER/OPERATOR |

Dropped endpoints are intentionally omitted:
- `API-CRD-03` card top-up.
- `API-TEL-02` get threshold configuration.
- `API-TEL-03` update threshold configuration.
- Any API for FULL_BATTERY/NO_LOAD.
- Automatic refund/top-up APIs.

# 8. State Management and API Data Handling

## 8.1 Recommended State Separation

Use three categories:

1. Server state: API responses, pagination, filters tied to server, station lists, session lists, tariff info, analytics. Recommended tool: TanStack Query.
2. Local UI state: modal open/close, selected tab, temporary form state, sidebar collapse, chart hover/selection. Use React state/context as appropriate.
3. Authentication/session state: current user/role and token lifecycle; exact secure persistence follows Auth/Gateway security decisions.

Do not duplicate server state in multiple global stores without a reason.

## 8.2 Query Behavior

- Query keys must include relevant route parameters and filter values.
- Avoid duplicate calls when navigating between tabs if valid cache can be reused.
- Configure staleTime/refetch based on data volatility; exact values PENDING.
- Mutation success invalidates/refetches relevant query keys.
- Do not assume mutation success until API success response.
- Sensitive one-time provisioning credential data must not be persisted in query cache.
- Do not persist auth tokens or sensitive data in generic cache persistence.
- Do not keep outdated locker states presented as current without `updatedAt`/stale indicator.
- All requests include/allow `X-Request-Id` handling according to Gateway/API client strategy.

## 8.3 API Client

A single typed API client module should:
- Use configured Gateway base URL.
- Serialize query parameters consistently.
- Handle JSON success/error envelopes.
- Handle CSV/binary response separately.
- Attach access token according to approved Auth model.
- Support refresh flow without concurrent refresh storms.
- Preserve `X-Request-Id` response header for troubleshooting.
- Map HTTP errors to safe user messages.
- Avoid logging request bodies, Authorization, refresh tokens, or secret values.

**HTTP client library:** Not fixed by General PRD. Native Fetch wrapper is a lightweight recommendation; Axios is also possible but must be selected consistently. Keep this as `PENDING` until frontend implementation baseline is approved.

# 9. UX Requirements and Common Interaction Patterns

## 9.1 Loading / Empty / Error States

Every data-driven page must support:
- Initial loading state.
- Refresh/loading state that does not unnecessarily blank all visible content.
- Empty state if API returns no records.
- Error state with retry action where safe.
- Unauthorized/forbidden state.
- Stale-data state using last update time where available.
- Partial failure state when page uses multiple independent endpoints.

## 9.2 Forms

- Use React Hook Form and Zod as approved/proposed frontend stack.
- Client validation improves UX; backend validation remains authoritative.
- Preserve user input after safe validation errors where possible.
- Disable submit while request is in progress to avoid duplicate click.
- For mutations with physical/financial/administrative impact, show confirmation before submit.
- Do not automatically repeat POST/PATCH after ambiguous network timeout unless idempotency behavior is confirmed.
- Use field-specific errors when API returns `errors[]`.
- Backend `message`/`code` must be surfaced in a concise understandable manner without exposing technical internals.

## 9.3 Confirmation and Dangerous Operations

Require confirmation for:
- Station deactivation or state update.
- Locker OOS/ACTIVE.
- Manual unlock.
- Device replacement.
- Certificate/device revoke.
- Global tariff creation.
- Any operation where it changes access, availability, or charging operation.

Confirmation copy must state target station/locker/device and consequence. Do not rely on color alone to signify danger.

## 9.4 Date, Time, Currency, and Units

- Backend date-time communication: ISO 8601 UTC.
- UI presentation: `Asia/Jakarta` for prototype.
- Money: integer Rupiah, format with Indonesian locale; no fractional `.00` as business value.
- Energy: clearly label Wh/kWh.
- Electrical values: V, A, W, Wh.
- Rental duration: readable hours/minutes/seconds derived from backend `durationSeconds`; frontend must not recalculate billing duration.
- Do not use client browser timezone as authoritative timezone for station date aggregation; use station timezone from Registry/Analytics context.

## 9.5 Accessibility and Usability

- Keyboard accessible navigation, dialog, form, table and action controls.
- Visible focus states.
- Semantic labels for form controls.
- Error messages associated with inputs.
- Charts must have readable labels/legend and an accessible data summary or table where practical.
- Do not encode status solely through color; include text/status label.
- Responsive layout should preserve critical information and actions; avoid horizontal overflow for primary workflows.

Exact accessibility conformance target and supported browser matrix remain PENDING.

# 10. Frontend Architecture and Technology

## 10.1 Approved/Agreed Stack

| Area | Standard | Status |
|---|---|---|
| UI library | React | PROPOSAL DISETUJUI |
| Language | TypeScript | PROPOSAL DISETUJUI |
| Build tool/dev server | Vite | PROPOSAL DISETUJUI |
| Package manager | npm | DISETUJUI |
| Lockfile | `package-lock.json` committed | DISETUJUI |
| Routing | React Router | PROPOSAL DISETUJUI |
| Server state/cache | TanStack Query | PROPOSAL DISETUJUI |
| Form handling | React Hook Form | PROPOSAL DISETUJUI |
| Schema validation | Zod | PROPOSAL DISETUJUI |
| Styling | Tailwind CSS | PROPOSAL DISETUJUI |
| Unit/component tests | Vitest + React Testing Library | PROPOSAL DISETUJUI |
| E2E | Playwright | PROPOSAL DISETUJUI |
| Lint | ESLint | PROPOSAL DISETUJUI |
| Formatting | Prettier | PROPOSAL DISETUJUI |
| Charting library | Not selected | PENDING |
| HTTP client | Fetch wrapper recommended; library decision not final | PENDING |
| Icons/component library | Not selected | PENDING |
| Frontend error monitoring backend | AWS backend for application observability is selected; browser error telemetry mechanism not specified | PENDING |

Vite adalah build tool dan dev server; npm adalah package manager. Jangan menyebut Vite sebagai package manager.

## 10.2 Architecture Style

Use feature-oriented frontend architecture with shared presentation/infrastructure utilities.

```text
cazka-dashboard/
├── public/
├── src/
│   ├── app/
│   │   ├── App.tsx
│   │   ├── router/
│   │   ├── providers/
│   │   └── layouts/
│   ├── features/
│   │   ├── auth/
│   │   ├── overview/
│   │   ├── stations/
│   │   ├── lockers/
│   │   ├── devices/
│   │   ├── cards/
│   │   ├── tariffs/
│   │   ├── sessions/
│   │   ├── telemetry/
│   │   ├── analytics/
│   │   ├── registry-audit/
│   │   └── profile/
│   ├── components/
│   │   ├── ui/
│   │   ├── layout/
│   │   ├── feedback/
│   │   └── data-display/
│   ├── services/
│   │   ├── api/
│   │   ├── auth/
│   │   └── request/
│   ├── hooks/
│   ├── lib/
│   │   ├── formatting/
│   │   ├── date-time/
│   │   ├── validation/
│   │   └── security/
│   ├── types/
│   ├── styles/
│   └── main.tsx
├── tests/
│   ├── e2e/
│   └── fixtures/
├── index.html
├── package.json
├── package-lock.json
├── tsconfig.json
├── vite.config.ts
├── eslint.config.js
└── README.md
```

## 10.3 Feature Package Structure

Example feature:

```text
features/sessions/
├── api/
│   ├── sessionApi.ts
│   └── sessionQueries.ts
├── components/
│   ├── SessionFilters.tsx
│   ├── SessionTable.tsx
│   └── SessionStatusBadge.tsx
├── pages/
│   ├── SessionListPage.tsx
│   └── SessionDetailPage.tsx
├── schemas/
│   └── sessionFiltersSchema.ts
├── hooks/
├── types/
└── utils/
```

Rules:
- Feature folder owns page-specific API mapping, types, forms, and components.
- Generic reusable UI belongs in `components/ui`.
- API client/auth handling belongs in `services`.
- Date/currency/unit formatting belongs in shared `lib`.
- Do not create one giant component/page containing all service API calls.
- Avoid circular imports across features.
- Do not make a frontend domain service that recreates backend business rules.

## 10.4 Responsibilities per Module

| Module | Responsibility | Must not do |
|---|---|---|
| `app/router` | Route definitions, protected route shells, navigation fallback. | Authorization enforcement. |
| `app/providers` | Router/query/theme/auth providers. | Business calculation. |
| `app/layouts` | Dashboard shell, sidebar, header, content layout. | Fetch all page data. |
| `features/auth` | Login, current profile, logout/refresh UI integration. | Implement password validation or token signing logic. |
| `features/overview` | Display analytics overview/selected operational indicators. | Recalculate revenue/energy from other pages. |
| `features/stations` | Station list/create/edit/detail. | Persist station records locally. |
| `features/lockers` | Locker list/state/action UX. | Control hardware directly. |
| `features/devices` | Provision/replacement/revoke UI and one-time credentials display. | Persist private key/cert in client storage. |
| `features/cards` | List/register cards. | Top-up or alter balance directly. |
| `features/tariffs` | View/create tariff forms/history. | Calculate active session bills. |
| `features/sessions` | Session list/detail/export. | Change session state outside API contract. |
| `features/telemetry` | Power curve graph. | Battery threshold classification. |
| `features/analytics` | Period/trends/utilization presentation. | Recalculate official summary values. |
| `features/registry-audit` | Display Registry audit logs. | Alter audit history. |
| `services/api` | Gateway API client, envelopes, headers, error normalization. | Contain page UI. |
| `services/auth` | Current authentication state and approved token integration. | Decide unapproved storage/CSRF strategy. |
| `lib/formatting` | Currency, date-time, duration, unit formatting. | Convert unknown/null values into fake zeros. |
| `components/feedback` | Loading/error/empty/stale states, toast/dialog. | Swallow errors silently. |

# 11. Coding Style dan TypeScript Conventions

## 11.1 General

- Use TypeScript strict mode.
- Avoid `any`; use `unknown` plus validation for untrusted API responses where necessary.
- Functional React components and hooks.
- PascalCase components; camelCase functions/variables.
- `UPPER_SNAKE_CASE` only for constants that are genuinely global constants; normal local constants camelCase.
- Use named exports by default unless a framework/tool requires default export.
- Keep components focused and composed.
- Keep effect dependencies explicit; avoid using effects to duplicate query state.
- No business rule hidden inside JSX.
- Do not use `console.log` for production diagnostics or log tokens/user data.
- ESLint and Prettier define formatting; exact rule set is configured in repository.

## 11.2 Type Definitions

- API request/response interfaces/types must follow API Schema naming/shape.
- Domain presentation models may be separate from wire response shape when needed, with explicit mapper.
- Never cast API data blindly to a trusted type when response is unvalidated.
- Treat nullable values explicitly.
- Money fields should be integer number safe for JavaScript integer precision; if values may exceed safe integer range, contract must use string representation or safe integer strategy after approval.
- Avoid converting large integer Rupiah into floating-point calculations.
- Use branded types or clear naming for `Rupiah`, `Wh`, `Kwh`, `DurationSeconds` if useful; implementation detail not mandatory.
- Enum literals must match backend Enum Catalog exactly; do not add frontend-only status enums that imply unsupported backend state.

## 11.3 API Types and Mapping

- Keep API wire types under feature API/types packages.
- Keep `apiClient` generic and provider-agnostic.
- Domain-specific types stay within feature.
- Do not copy JPA entity models.
- No DTO generation codegen tool has been selected; manual typed contracts follow API Schema for prototype.

# 12. Authentication and Browser Security

## 12.1 Login/Logout

- Login request goes only through API Gateway to Auth.
- Login form never stores password beyond request lifecycle.
- Password input uses masked field and should not retain value after successful login.
- Logout calls Auth API-AUTH-03 according to API contract.
- If logout request fails due to network uncertainty, UI must not falsely claim server-side refresh token was revoked; show safe failure state and clear/retain local auth according to the approved security policy.
- Auth error messages should not reveal whether username exists except what backend contract returns.

## 12.2 Token Handling — PENDING

Token storage approach is a security architecture decision:
- Memory-only access token.
- Secure HttpOnly cookie arrangement.
- Session storage.
- Local storage.

Do not silently choose localStorage. Current API schema returns access and refresh tokens in JSON, but does not fully define browser storage/CSRF model. Auth, Gateway, and Dashboard must agree on:
1. access-token storage.
2. refresh-token storage.
3. refresh rotation and concurrent refresh.
4. browser restart behavior.
5. logout/revocation behavior.
6. CSRF protection if cookie-based.
7. cross-origin credentials/CORS settings.
8. XSS risk mitigation and Content Security Policy.

## 12.3 Browser Security

- No secret values in `VITE_`/public build variables.
- Never bundle AWS secrets, database connection strings, private signing keys, device private keys, or Config Server credentials.
- Dashboard must not connect directly to PostgreSQL, AWS Secrets Manager, AWS IoT Core, or Spring Cloud Config.
- Use HTTPS for shared runtime access; local development can use the configured development endpoint.
- Avoid injecting API/backend HTML into DOM. Render user-provided reason/label/message as text, not raw HTML.
- Do not place access token or credential bundle in URL/query parameters.
- Restrict browser permissions to what is necessary.
- Prevent sensitive provisioning response data from entering persistent caches or client telemetry.

# 13. Configuration and API Gateway Integration

## 13.1 Single Runtime Environment

Only one runtime environment is defined: `development`.

- Local developer execution is not another runtime environment.
- Tests use mock services/Testcontainers or dedicated test data and credentials.
- No separate `staging`/`production` environment in this prototype scope.

## 13.2 Vite Configuration

Dashboard uses Vite. API base URL is a non-secret public configuration value pointing to API Gateway.

Proposed key:
- `CAZKA_API_BASE_URL`

Vite exposes variables according to `envPrefix`. Since the global project convention requires `CAZKA_` prefix, configure Vite to expose only `CAZKA_` values (or another explicitly approved public configuration mechanism). Never expose secret values through this prefix.

Example shape:

```ts
// vite.config.ts
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  envPrefix: ["CAZKA_"],
});
```

Example `.env.example` (non-secret only):

```dotenv
CAZKA_API_BASE_URL=http://localhost:<gateway-port>
```

Gateway port remains PENDING confirmation in General PRD; do not assume 8081 as final until approved.

## 13.3 Environment Configuration

| Key | Purpose | Status |
|---|---|---|
| `CAZKA_API_BASE_URL` | Public API Gateway base URL | Name proposal; value/port PENDING |
| `CAZKA_APP_NAME` | Optional application display identifier | Optional frontend config |
| `CAZKA_ENVIRONMENT` | `development` label if required in frontend diagnostics | Non-secret |
| Authentication secrets/tokens | Browser session credentials | Not Vite build config; token handling PENDING |

No frontend `CAZKA_POSTGRES_*`, AWS secret, JWT signing key, or device certificate variables are permitted.

# 14. Error Handling and User Feedback

## 14.1 API Error Envelope

Public API errors follow:
- `success`
- `code`
- `message`
- `errors`
- `timestamp`

The API client should:
1. Parse the envelope when available.
2. Preserve HTTP status and provider error code.
3. Map common error codes to user-facing messages.
4. Display field errors next to form controls when appropriate.
5. Handle generic gateway/network errors without claiming a backend business rejection.
6. Retain `X-Request-Id` response header for support/troubleshooting.
7. Avoid exposing raw network stack, SQL, stack trace, or sensitive backend detail.

## 14.2 Error Categories

| Category | UI behavior |
|---|---|
| 400 Validation | Show field-specific errors and preserve safe form values. |
| 401 Unauthorized/token expired | Trigger approved refresh flow; otherwise clear auth and redirect login. |
| 403 Forbidden | Show access denied; hide unauthorized action on subsequent render. |
| 404 Not Found | Show not found/empty state appropriate to page. |
| 409 Conflict | Show business conflict and next step without retrying mutation. |
| 422 Business validation | Show provider message/code; no blind retry. |
| 429 Rate limited | Show retry-after when provided; no rapid retry loop. |
| 5xx/502/503/504 | Show service unavailable/timeout; allow safe manual retry if operation is read-only. |
| Network/offline | Preserve page and form input where safe; show connection problem. |

# 15. Logging, Frontend Diagnostics, and Observability

Global observability platform is AWS:
- Amazon CloudWatch Logs.
- Amazon CloudWatch Metrics.
- AWS X-Ray through CloudWatch Transaction Search.
- CloudWatch Agent as OpenTelemetry collector for backend workloads.

Dashboard itself runs in a browser and does not use Logback (Logback is backend logging). Frontend diagnostic telemetry mechanism is not fully specified.

## 15.1 Frontend Diagnostic Rules

- Do not log tokens, passwords, card UID hashes, private keys, provisioning credential bundles, full request body, or personal data to browser console.
- Do not serialize complete error object if it contains request config/headers.
- Surface `X-Request-Id` to an operator in a support-friendly error details area only when useful.
- Browser logs should not claim an operation succeeded before API response.
- If frontend error reporting is added, it must follow AWS observability/security strategy and redact sensitive values. Exact browser collector/error tracking integration is `PENDING`.

## 15.2 Metrics/Tracing Context

- Gateway generates/propagates `X-Request-Id`.
- Dashboard should preserve/allow response correlation metadata for support, but the browser is not the owner of backend trace generation.
- W3C trace propagation behavior is handled by Gateway/backend client instrumentation; frontend trace propagation is PENDING.
- Do not create high-cardinality metric labels in client telemetry.
- No user tracking/analytics product is approved beyond CAZKA business analytics endpoints.

# 16. Non-Functional Requirements

| ID | Category | Requirement | Validation |
|---|---|---|---|
| DASH-NFR-01 | Security | Tokens and secrets are not exposed in logs, URLs, or public build config. | Browser storage/console inspection. |
| DASH-NFR-02 | Authorization | UI role gating aligns with API role contracts; backend remains authority. | OWNER/OPERATOR E2E tests. |
| DASH-NFR-03 | API integrity | All HTTP requests go through API Gateway and preserve API contracts. | Network inspection/contract test. |
| DASH-NFR-04 | Data correctness | Money uses integer Rupiah; times rendered in Asia/Jakarta; energy units are explicit. | Formatting/unit tests. |
| DASH-NFR-05 | Stale data visibility | Latest hardware/telemetry update timestamp is visible where available. | Stale-state UI tests. |
| DASH-NFR-06 | Usability | Loading, empty, error, success, confirmation, and disabled states are consistent. | Component tests/usability review. |
| DASH-NFR-07 | Maintainability | Feature-oriented code organization, typed API integration, and lint/format conventions. | Code review/ESLint/TypeScript. |
| DASH-NFR-08 | Responsiveness | Core screens work on agreed desktop/tablet viewport sizes. | Responsive browser tests; exact viewport matrix PENDING. |
| DASH-NFR-09 | Accessibility | Forms, tables, dialogs, navigation and charts have keyboard/semantic support. | Accessibility review/automated checks. |
| DASH-NFR-10 | Reliability | Mutating actions are not blindly retried; UI refreshes source state after mutation. | E2E/failure testing. |
| DASH-NFR-11 | Performance | Initial load, page transitions, API query, and chart rendering should be measured. Numeric target PENDING. | Browser performance tests. |
| DASH-NFR-12 | Compatibility | Supported browser/version matrix is stated before final acceptance. | Cross-browser test. |

# 17. Testing Strategy dan Test Matrix

## 17.1 Unit Tests

Tools:
- Vitest.
- React Testing Library.

Test areas:
- API client serialization/error mapping.
- Currency/date/time/duration formatting.
- Role-aware navigation.
- Login and form validation.
- Session filters.
- Tariff form field validation after schema reconciliation.
- Empty/error/loading/stale state components.
- Confirmation dialog behavior.
- Safe credential display component (no persistence).
- API response mapper (especially nullable energy and integer Rupiah).

## 17.2 Component Tests

- Login form.
- Dashboard layout/sidebar.
- Station table/form.
- Locker/device management controls.
- Card table and blocked initial balance UI.
- Tariff table/form.
- Session table/filter/detail.
- CSV export button state.
- Power curve graph and missing telemetry state.
- Analytics filters/cards/charts/tables.
- Registry audit log.
- Manual unlock confirmation.
- OOS/ACTIVE confirmation.
- Role-based button visibility.

## 17.3 API Contract / Integration Tests

Dashboard integration should use Gateway/mock backend or approved development endpoints:
- Every active API ID in Section 7.
- HTTP status and public envelope parsing.
- OWNER and OPERATOR permissions.
- Downstream provider errors.
- CSV headers/content.
- Request ID exposure.
- API route through Gateway, never direct microservice host.
- 401 refresh and logout behavior after security contract finalized.
- One-time provisioning credential handling.
- No request to dropped APIs.

## 17.4 E2E Test Scenarios

| Test ID | Scenario | Expected result |
|---|---|---|
| DASH-E2E-01 | Owner login | User lands on protected dashboard; owner menu rendered. |
| DASH-E2E-02 | Operator login | Operator menu/actions reflect allowed APIs only. |
| DASH-E2E-03 | Invalid login | API error message shown safely; no credential logged. |
| DASH-E2E-04 | Expired access token | Approved refresh flow; failed refresh redirects login. |
| DASH-E2E-05 | Realtime overview | KPI data and last update timestamp shown for station filter. |
| DASH-E2E-06 | Station list/create/edit | Owner can create/update; Operator cannot invoke Owner-only action. |
| DASH-E2E-07 | Provision new locker | One-time credential warning/display; no private key persisted in browser storage/log. |
| DASH-E2E-08 | Replace device | Old/new device identity and one-time credentials handled safely. |
| DASH-E2E-09 | Revoke device | Confirmation and final REVOKED status from Registry. |
| DASH-E2E-10 | Locker realtime state | Occupancy/door/lock/relay displayed with timestamp and stale status. |
| DASH-E2E-11 | Manual unlock | User confirms; Core API called; UI waits for result and refreshes physical state. |
| DASH-E2E-12 | Set locker OOS/ACTIVE | Confirmation, API response, admin status refresh. |
| DASH-E2E-13 | Card list/register | Card list shown; registration does not expose unsupported initial balance/top-up functionality. |
| DASH-E2E-14 | Tariff create | Owner can create only after current schema includes approved fields/effective date; Operator cannot. |
| DASH-E2E-15 | Session history | Date/card/station/status filters and pagination work. |
| DASH-E2E-16 | Session CSV export | Export uses current filters; range >365 days displays API error. |
| DASH-E2E-17 | Session detail | Rental cost shown; old loadStatus/overtime fields hidden. |
| DASH-E2E-18 | Power curve | Voltage/current/power/accumulated Wh chart; threshold status absent. |
| DASH-E2E-19 | Analytics | Daily/weekly/monthly summary, trends, peak-hour and utilization displayed. |
| DASH-E2E-20 | Registry audit | Owner can view; Operator gets UI restriction and backend 403 handling. |
| DASH-E2E-21 | Network timeout after mutation | UI does not blindly resubmit dangerous operation. |
| DASH-E2E-22 | Payment success + lock failure | Dashboard shows completed/payment success and OOS/occupied operational state; no automatic refund claim. |
| DASH-E2E-23 | Invalid/missing meter | Energy displays unavailable/review state, not fabricated zero. |
| DASH-E2E-24 | Internal route attempt | Browser cannot call `/internal/v1/**` through public Gateway route. |

## 17.5 Test Environment

- One runtime environment `development`.
- Tests use mocked API Gateway/backends or dedicated disposable test resources.
- Test accounts/roles and test JWT material are separate from shared/demo credentials.
- No live secret, AWS private key, ESP32 private key, production user, or real customer card UID.
- Do not use persistent browser profile containing real authentication tokens for automated E2E.
- No fixed code coverage threshold has been decided.

# 18. Build and Repository Convention

## 18.1 Required Files

- `package.json`
- `package-lock.json`
- `vite.config.ts`
- `tsconfig.json`
- ESLint config
- Prettier config (or agreed shared project settings copied into repository)
- `README.md`
- `.env.example` containing non-secret public values only.

## 18.2 npm Scripts — Proposed

Exact script names are implementation decisions; expected capabilities:
- `dev`: local Vite dev server.
- `build`: production-optimized frontend build for the configured development runtime target.
- `preview`: preview Vite build.
- `lint`: ESLint.
- `format`: Prettier formatting.
- `typecheck`: TypeScript type check.
- `test`: Vitest unit/component tests.
- `test:e2e`: Playwright E2E tests.

Use `npm ci` for deterministic install in clean environment; package manager is npm and lockfile is committed.

## 18.3 Dependency Management

- Pin dependencies using package lock.
- Do not add duplicate libraries for the same concern.
- Keep React/React DOM and Vite/plugin versions compatible.
- Chart library, component kit, icon library, HTTP client are not yet selected.
- No frontend database SDK or AWS Secrets Manager SDK.
- No direct AWS IoT MQTT browser SDK.

# 19. Risks, Assumptions, dan Constraints

| ID | Risiko/asumsi | Dampak | Mitigasi | Status |
|---|---|---|---|---|
| DASH-R01 | API-CRD-02 still includes initialBalance but demo balance must be seeded manually. | Card registration UI may create balance workflow that is not approved. | Block initial balance input until contract reconciled. | BLOCKER/PENDING |
| DASH-R02 | API-BIL-03 still contains old tariff fields and lacks explicit effectiveDate. | Tariff create form can submit wrong schema or reintroduce dropped fees. | Block form activation until Billing/API schema update. | BLOCKER/PENDING |
| DASH-R03 | Door-close timeout is configurable from dashboard but no API exists. | UI cannot safely persist timeout. | Define owner/service/config storage and API before implementing form. | PENDING |
| DASH-R04 | Browser token storage/refresh policy not finalized. | XSS/CSRF/session behavior risk. | Agree Auth/Gateway/Dashboard security design. | BLOCKER/PENDING |
| DASH-R05 | One-time device credentials in provisioning response. | Private key leakage through cache/log/storage. | Ephemeral handling, no persistence, security review. | MUST CONTROL |
| DASH-R06 | Realtime/analytics data has different freshness semantics. | Dashboard may show misleading "real-time" state. | Display update timestamps and pending/freshness semantics. | PENDING |
| DASH-R07 | API example fields conflict with current business rules (threshold/load/overtime/money). | Legacy features may reappear in UI. | Apply explicit field reconciliation and tests. | MUST CONTROL |
| DASH-R08 | API schema example IDs include legacy non-UUID forms. | UI route/query mapping can conflict with ERD UUID. | Reconcile identifiers and avoid assumptions. | PENDING |
| DASH-R09 | Registry audit allowed role column and error sample disagree. | Audit menu visibility/permission mismatch. | Keep OWNER only until Registry/API schema corrected. | PENDING |
| DASH-R10 | Utilization, unique users, hourly attribution formulas pending in Analytics. | Charts may misrepresent business performance. | Show API values only; add labels/disclaimer until semantics final. | PENDING |
| DASH-R11 | Gateway port/base URL pending. | Local frontend cannot connect until gateway URI confirmed. | Set `CAZKA_API_BASE_URL` through config after approval. | PENDING |
| DASH-R12 | Charting/accessibility library not chosen. | Inconsistent graph implementation. | Select after frontend prototype/design review. | PENDING |

# 20. Pending Decisions

| ID | Decision needed | Why needed | Blocks |
|---|---|---|---|
| DASH-P01 | Secure browser token storage strategy | JSON token response has no final storage/CSRF model. | Auth implementation |
| DASH-P02 | Exact refresh concurrency/reuse behavior | Avoid multiple refresh requests and invalid session state. | Auth client |
| DASH-P03 | Gateway base URL and port | API connectivity. | Local running |
| DASH-P04 | HTTP client library | Fetch wrapper vs Axios. | API client implementation standard |
| DASH-P05 | Charting library | Power curve/analytics graph. | Graph pages |
| DASH-P06 | Component/UI library and icons | Consistent interaction/design system. | UI implementation |
| DASH-P07 | Dashboard visual design system | Colors, typography, layout, responsive breakpoints. | UI polish |
| DASH-P08 | CORS origin/credentials exact settings | Browser API access. | Cross-origin integration |
| DASH-P09 | Tariff API schema reconciliation | Correct form fields and effective date. | Tariff create form |
| DASH-P10 | Card registration initial balance decision | API body conflicts with manual demo balance seeding. | Card registration form |
| DASH-P11 | Door-close timeout configuration API/owner | Dashboard configuration capability. | Timeout settings UI |
| DASH-P12 | API-REG-09 OWNER vs Auditor mismatch | Role permission. | Registry audit UI |
| DASH-P13 | API/session/analytics identifier UUID reconciliation | Consistent links and filters. | Entity detail navigation |
| DASH-P14 | Auto-refresh intervals for overview/realtime locker state | Data freshness vs request volume. | Polling strategy |
| DASH-P15 | Frontend browser error reporting mechanism | Browser observability not specified. | Client error telemetry |
| DASH-P16 | Supported browsers/viewport matrix | Compatibility criteria. | Final acceptance |
| DASH-P17 | Accessibility conformance target | Define measurable accessibility testing. | Final acceptance |
| DASH-P18 | Door/locker stale state threshold | UI stale indicator requires threshold. | Operational monitoring |
| DASH-P19 | One-time credential download/display behavior | Secure provisioning UX. | Device provisioning UI |

# 21. Reconciliation dan Change Impact

| Source artifact | Current issue | Required action | Affected component |
|---|---|---|---|
| API Schema API-CRD-02 | Request includes `initialBalance`; demo balance manual DB seeding. | Decide card registration flow; update API Schema/PRD before form active. | Card, Dashboard |
| API Schema API-BIL-01/02/03 | Old time-block/kWh/overtime/max daily fields. | Align to base fee, energy Rp/Wh, rental Rp/min, minimum balance, PLN Rp/kWh. | Billing, Dashboard |
| API Schema API-BIL-03 | No explicit effective date in request example. | Add/clarify approved effective date semantics. | Billing, Dashboard |
| API Schema API-SES-03 | `loadStatus`, `belowThresholdSinceWib`, `timeCostRp`, `overtimeCostRp`. | Remove obsolete fields, use rentalCostRp. | Session, Dashboard |
| API Schema API-TEL-01 | `minCurrentThresholdA`, `isBelowThreshold`. | Remove from UI/API active contract. | Telemetry, Dashboard |
| API Schema API-ANL-01..04 | Decimal Rupiah example payloads. | Use integer Rupiah. | Analytics, Dashboard |
| API Schema API-ANL-02 | grossMarginPercentage formula unspecified. | Define/remove via schema decision. | Analytics, Dashboard |
| API Schema API-ANL-03 | `hourOfDayWib` field naming and hourly attribution semantics. | Align timezone and attribution. | Analytics, Dashboard |
| API Schema API-ANL-04 | utilization denominator pending. | Define calculation before interpreting chart. | Analytics, Dashboard |
| API Schema API-REG-09 | Allowed role OWNER, error text Auditor. | Update source contract; current Dashboard supports OWNER/OPERATOR only. | Registry, Auth, Dashboard |
| General PRD v1.1 | Dashboard can configure door-close timeout but no API defined. | Define configuration owner/storage/API before implementation. | Core/Session/Infrastructure/Dashboard |
| API Gateway PRD v0.1 | Gateway port and token verification details pending. | Finalize API base URL and Auth validation contract. | Gateway, Auth, Dashboard |
| Analytics Service PRD v0.1 | Unique user/hour attribution/utilization semantics pending. | Finalize meanings before labels/calculations are treated as official. | Analytics, Dashboard |
| Device Registry PRD v0.1 | One-time credentials must only be displayed once. | Confirm secure response/cache/download handling. | Registry, Gateway, Dashboard |

# 22. Acceptance Criteria dan Definition of Done

Dashboard PRD terpenuhi bila:

1. React + TypeScript + Vite + npm digunakan dan `package-lock.json` committed.
2. Dashboard memiliki login/current user/logout sesuai Auth API.
3. Semua public API dipanggil melalui API Gateway.
4. OWNER dan OPERATOR melihat navigasi/action sesuai API permission matrix.
5. Backend tetap menjadi authorization authority; UI role gating tidak dianggap security.
6. Realtime overview menampilkan KPI dan last update time dari Analytics API.
7. Station/locker/device management menggunakan Registry API.
8. Manual unlock dan service status memakai Core API, tidak mengakses MQTT dari browser.
9. Device one-time credentials tidak tersimpan di persistent browser storage/cache/log.
10. Card list/register tidak mengaktifkan top-up dan tidak mengasumsikan initial balance sampai API reconciliation selesai.
11. Tariff management tidak menampilkan old time-block/overtime/max daily fields dan create form dibuka setelah API contract diperbaiki.
12. Session history/filter/export/detail sesuai API.
13. Power curve menampilkan voltage/current/power/accumulated energy tanpa threshold/battery-full UI.
14. Analytics pages menampilkan data sesuai API dengan caveat atas semantics yang belum final.
15. Rupiah integer formatting, UTC-to-Asia/Jakarta display, Wh/kWh labels konsisten.
16. Loading/empty/error/stale/confirmation states tersedia.
17. Sensitive values tidak muncul dalam console/URL/public env/bundle.
18. Vitest/RTL component tests dan Playwright critical E2E tests lulus.
19. Pending security/API/UI decisions yang memblokir fitur telah ditutup sebelum release acceptance.

# 23. Glossary

| Istilah | Definisi |
|---|---|
| Owner | Role dashboard dengan hak administrasi yang lebih luas sesuai API. |
| Operator | Role dashboard untuk tugas operasional sesuai API. |
| API Gateway | Single public HTTP entry point untuk dashboard. |
| Realtime overview | Ringkasan operasional/finansial berdasarkan Analytics API dan data update timestamps. |
| Operational state | Occupancy, door, lock, relay, current session. |
| Administrative locker status | ACTIVE/OUT_OF_SERVICE dari Registry. |
| Power curve | Grafik measurement telemetry per session. |
| Accumulated energy | Pembacaan meter kumulatif, bukan interval consumption. |
| One-time credentials bundle | Paket certificate/private key untuk provisioning device yang hanya ditampilkan sekali. |
| Stale data | Data dengan update timestamp lebih lama daripada freshness threshold yang disepakati. |
| Server state | Data yang bersumber dari API backend. |
| Local UI state | State sementara interaksi browser. |

# 24. Review Notes

1. Dashboard adalah frontend web Owner/Operator, bukan customer app.
2. Dashboard memakai React + TypeScript + Vite + npm dengan `package-lock.json`.
3. Seluruh HTTP traffic melalui API Gateway; browser tidak terhubung ke microservices, PostgreSQL, AWS IoT Core, AWS Secrets Manager, atau Spring Cloud Config.
4. UI authorization mengikuti OWNER/OPERATOR API matrix, tetapi backend tetap enforcement authority.
5. Halaman dan action diturunkan dari API Schema dan FR-DSH-01..09.
6. Fitur top-up, refund otomatis, FULL_BATTERY, NO_LOAD, threshold, overtime, max daily fee tidak boleh hadir.
7. Initial balance form, tariff create form versi terbaru, dan timeout configuration UI ditandai contract-gated/PENDING.
8. API examples yang masih menggunakan field legacy tidak boleh dianggap sebagai approval fitur tersebut.
9. Status dokumen adalah Draft for Review. Blocking browser token security and API reconciliation decisions harus diselesaikan sebelum implementasi terkait dianggap final.

---

**Akhir dokumen — CAZKA Dashboard PRD v0.1**
