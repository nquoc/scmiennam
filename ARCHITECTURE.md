# ARCHITECTURE.md — Tài liệu Kiến trúc & Dữ liệu Hệ thống

Tài liệu mô tả chi tiết luồng dữ liệu, API endpoint, cấu trúc Google Sheets, cơ chế xác thực, quản lý cache/state và trách nhiệm từng file trong `Dashboard_AutoReport_FixedV2_newversion`.

---

## 1. Tổng quan Kiến trúc & Luồng Dữ liệu

Hệ thống không có database riêng mà lấy dữ liệu **100% trực tiếp từ Google Sheets API v4 (OAuth2 Service Account)** thông qua tầng dịch vụ dùng chung tại `core.js`:

1. **Kênh Read/Write trực tiếp Google Sheets API v4 (`core.js` — `fetchSheetDataDirect`)**:
   - **File 1 (`CRM_SPREADSHEET_ID`):** `"1j7zhKDWEty1tAqDy6mX6-zxkjp_TVnAE7RPqXKDsvnM"` *(File: "DATA CÒN TREO SC TỈNH MN")*
   - **File 2 (`SPREADSHEET_ID`):** `"1mEuMm3Pntsn3HenWQ33aNlRG50W9daVM5HjrV9pmxY8"` *(File: "Chấm Công SC Tỉnh - MN")*
   - Lấy thông tin xác thực động qua `BOT_CREDENTIALS_URL` (`getBotAuthData()` → `getDirectAccessToken()` ký RS256 JWT bằng `window.crypto.subtle`) rồi gọi trực tiếp `https://sheets.googleapis.com/v4/spreadsheets/...` (`values.get`, `values:batchGet`, `values:batchUpdate`).
2. **Kênh Gemini AI (`tab-ai.js`)**:
   - Endpoint: `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent`
   - Dùng cho chatbot nổi (`tab-ai.js`), AI phân tích Data Treo (`tab-pivot-treo.js`), AI phân tích KPI (`tab-tra-cuu.js`), AI phát hiện bất thường & báo cáo hiệu suất (`tab-pivot-da-lam.js`).

---

## 2. Bản đồ Nguồn Dữ liệu Google Sheets (100% Google Sheets API v4)

### A. File 1 — `DATA CÒN TREO SC TỈNH MN` (`1j7zhKDWEty1tAqDy6mX6-zxkjp_TVnAE7RPqXKDsvnM`)

| Tab / Nghiệp vụ | Sheet & Range | Quy tắc lọc / Chuẩn hóa trong `fetchSheetDataDirect` | Cache Key |
| :--- | :--- | :--- | :--- |
| **DATA TREO** (`data`) | `'data'!A1:M` + `'Thống Kê'!A1:A25` | Lấy toàn bộ dòng có `Người xử lý` khác rỗng (không lọc cột `Tinh hay không`); gắn mốc thời gian update từ `'Thống Kê'!A14` | `data` (`crm_dashboard_cache_v2_data`) |
| **Lỗi Ghi Nhận ATC** (`atcdalam`) | `'atcdalam'!A1:P` + `'Thống Kê'!A1:A25` | Chỉ lấy dòng có `Retailer ID` khác rỗng và loại trừ Coacher `8201 - Nguyễn Ái Quốc` | `atcdalam` (`crm_dashboard_cache_v2_atcdalam`) |
| **Data Đổ Theo Ngày** (`thongke`) | `'Thống Kê'!K3:AQ25` (`gid=2048728675`) | Lấy toàn bộ dòng có `Khu vực` / `Tỉnh/Thành phố` đến dòng `Grand Total` và các cột ngày `1..31` | `thongke` (`crm_dashboard_cache_v2_thongke`) |
| **Chi tiết Data Đổ Theo Ngày** (`datadaily`) | `'datadaily'!A1:Z` (`gid=1722342203`) | Đọc các dòng có `Retailer ID` & `Người xử lý` khác rỗng và `Khu vực` khác `"Khác"` (hỗ trợ `Product`, chuẩn hóa cột ngày `)`/`Ngay`) để dựng Pivot Table (`Khu vực` × `Ngay`, đếm `Retailer ID`, lọc `Nguồn data` & `Product`) và bảng TB/Tỉnh/Nguồn | `datadaily` (`crm_dashboard_cache_v2_datadaily`) |
| **Phần cứng** (`phancung`) | `'OTP_Phancung'!A1:Z` (`gid=158384250`) | Chỉ lấy dòng có cột `Tính hay không` = `"Tính"`, parse `Thành tiền` và chuẩn hóa tên nhân sự | `phancung` (`crm_dashboard_cache_v2_phancung`) |

### B. File 2 — `Chấm Công SC Tỉnh - MN` (`1mEuMm3Pntsn3HenWQ33aNlRG50W9daVM5HjrV9pmxY8`)

| Tab / Nghiệp vụ | Sheet & Range | Quyền | Quy tắc lọc / Chuẩn hóa | File sử dụng |
| :--- | :--- | :---: | :--- | :--- |
| **Hiệu suất đã làm** (`hieusuat`) | `'dataCongMNTinh'!A1:AB` | Read | Lấy tất cả ca có `Retailer ID` từ ngày `01` của tháng mới nhất trong sheet (gồm cả `Đã làm` / `Đang làm` / `Chưa làm`), loại trừ Coacher `8201`, chuẩn hóa ngày giờ `DD/MM/YYYY HH:mm` sang ISO local | `core.js`, `tab-pivot-da-lam.js`, `tab-leader.js`, `tab-bao-cao.js`, `tab-ai.js` |
| **Báo cáo KPI** (`kpi`) | `'KPI all team offline'!A1:Q100` (`gid=1186594011`) | Read | Lọc `Coacher` chứa `"Nguyễn Ái Quốc"` (17 SC), tự tính `% impact = Act impact / Đã làm` và `KPI Tổng = 70% * % Điểm tổng + 30% * % Điểm addon` thành đúng 15 cột chuẩn | `core.js`, `tab-tra-cuu.js`, `tab-bao-cao.js` |
| **Chấm công chi tiết** | `'Chi tiết công MN (Tỉnh & HCM)'!A2:L` | Read | Đọc chi tiết chấm công từng ngày của từng SC (dừng trước dòng bảng tổng hợp `Tên NS` ở cuối sheet) | `tab-cham-cong.js`, `tab-pivot-da-lam.js` |
| **Ghi chấm công** | `'Chi tiết công MN (Tỉnh & HCM)'!K{row}:L{row}` | Write | Ghi `batchUpdate` (`USER_ENTERED`) cột `Chấm công` (K) và `Ghi Chú` (L) | `tab-cham-cong.js` |
| **Tổng hợp công chu kỳ** | `'Chi tiết công MN (Tỉnh & HCM)'!B533:O551` *(quét động trong `B495:O650`)* | Read | Bảng tổng hợp chấm công theo chu kỳ lương (26 → 25) trong Modal tổng hợp tháng | `core.js`, `tab-cham-cong.js` |
| **Ngày công từ ngày 01** (`ngaycong`) | `'Chi tiết công MN (Tỉnh & HCM)'!B556:H574` *(quét động trong `B495:O650`)* | Read | Đọc thẳng cột D (`T công` từ ngày 01) làm mẫu số hiệu suất; nhân sự mới chưa có trong bảng chấm công thì `T công = 0` | `core.js`, `tab-pivot-da-lam.js`, `tab-bao-cao.js`, `tab-ai.js` |

### C. Cấu trúc 15 cột KPI chuẩn (tổng hợp từ `'KPI all team offline'` — Coacher Nguyễn Ái Quốc)
15 cột chuẩn (17 dòng SC + 1 dòng Tổng cộng / Trung bình):
`Tên SC`, `Level`, `Đã làm`, `Act impact`, `% impact`, `KPI active`, `active`, `% KPI active`, `KPI tổng`, `Tổng điểm`, `% Điểm tổng`, `KPI addon`, `Điểm addon`, `% Điểm addon`, `KPI Tổng`.

*(Lưu ý trong `tab-tra-cuu.js` & `tab-bao-cao.js`: có 2 cột gần giống tên là `KPI tổng` [mục tiêu điểm, số lớn >= 50] và `KPI Tổng` [tỷ lệ % đạt KPI chung, số thập phân <= 5 hoặc chuỗi `%`]. Hàm `isPercentHeader()` phân biệt 2 cột này bằng chữ hoa/thường và giá trị ô).*

---

## 3. Cơ chế Xác thực Direct Google Sheets API (`tab-cham-cong.js`)

1. Khi mở trang, `tab-cham-cong.js` gọi `getBotAuthData()` (prefetch tự động).
2. `getBotAuthData()` kiểm tra cache `sessionStorage.getItem('crm_bot_auth_v1')`, nếu chưa có sẽ gọi `BOT_CREDENTIALS_URL`:
   - `https://script.google.com/macros/s/AKfycbwHmR0xSG4uZrBdyPrv-lypX5qjP1bOC2Ca1_8vY1oRfIAe_LeFnJa7wAWrGzCmPrU/exec?action=getBotCredentials&apiKey=my_secret_token_2026`
3. `getDirectAccessToken()` hỗ trợ **2 chế độ trả về** từ GAS endpoint:
   - **Nếu GAS trả `{ status: "success", access_token, expires_in }`**: dùng luôn `access_token` (lưu RAM `directTokenCache`).
   - **Nếu GAS trả `{ status: "success", credentials: { client_email, private_key } }`**: trình duyệt dùng `window.crypto.subtle` (Web Crypto `RSASSA-PKCS1-v1_5` SHA-256, import PKCS8 key) để tự ký JWT tại client và đổi lấy OAuth2 `access_token` tại `https://oauth2.googleapis.com/token` với scope `https://www.googleapis.com/auth/spreadsheets`.
4. `tab-cham-cong.js` cũng hỗ trợ fallback về `LOCAL_API_BASE` (`http://localhost:3001/api/chamcong` từ `server.py`) nếu cần chạy qua server local.

---

## 4. Quản lý Trạng thái & Bộ nhớ trình duyệt (Storage)

### Global State (`core.js`)
- `currentTab`: tab đang mở (`'pivotdalam'`, `'data'`, `'atcdalam'`, `'thongke'`, `'kpi'`, `'leader'`, `'baocao'`, `'chamcong'`).
- `cacheData`: `{ data, atcdalam, thongke, hieusuat, ngaycong, kpi }`.
- `allData`: mảng dữ liệu đang render ở tab hiện tại (`data`, `atcdalam`, `thongke`, `kpi`).
- Các biến Pivot: `pivotRows`, `pivotCols`, `pivotVals`, `pivotRawData`, `pivotFilteredData`, `pivotDaLamRows`, `pivotDaLamCols`, `pivotDaLamVals`, `pivotDaLamRawData`, `pivotDaLamFilteredData`.

### `sessionStorage` (TTL = 3 phút trong `utils.js`, có nén `{ headers, rows, _compressed: true }`)
- Prefix: `crm_dashboard_cache_v2_<key>` (`data`, `atcdalam`, `thongke`, `hieusuat`, `ngaycong`, `kpi`, `chamcong_daily_v1`).
- `crm_kpi_range_v`: đánh dấu version range KPI (hiện tại `'A21:O37'`) để tự invalidate cache KPI cũ khi đổi vùng.
- `crm_bot_auth_v1`: cache JSON credentials/token lấy từ GAS bot.

### `localStorage` (bền vững qua các phiên)
- `theme`: `'light'` | `'dark'`.
- `crm_ai_chat_history`: tối đa 20 tin nhắn gần nhất của chatbot (`tab-ai.js`).
- `ai_treo_analysis_text`, `ai_treo_analysis_time`: cache phân tích AI Data Treo.
- `ai_kpi_analysis_text`, `ai_kpi_analysis_time`: cache phân tích AI KPI.
- `ai_dalam_active_report_type`, `ai_dalam_analysis_*`, `ai_dalam_perf_*`: cache phân tích AI Data Đã làm.
- `crm_weekly_report_manual_v1`: nội dung nhập tay & các mục tùy chỉnh (Rich Text + ảnh + bảng) trong tab Báo cáo tuần.
- `crm_weekly_report_snapshots_v1`: các mốc tuần đã lưu để đối chiếu tuần sau.

---

## 5. Chi tiết từng File JS/HTML/Python

| File | Dòng | Vai trò & Hàm trọng tâm |
| :--- | :---: | :--- |
| `index.html` | 1116 | Khung DOM toàn trang, thanh 8 tab, bộ lọc từng tab, workspace Pivot, modal chi tiết, AI chat widget, CSS inline dark-mode override cho Leader & Báo cáo tuần. |
| `style.css` | 3454 | Hệ thống design tokens, layout table/card, dark theme (`html.dark-theme`), responsive mobile, style modal/pivot/báo cáo tuần. |
| `utils.js` | 214 | `saveToSessionCache`, `getFromSessionCache` (nén cột/dòng), `smartSort`, `formatNumber`, `formatTimeHelper`, `getUpdateTimestamp`, `isValidHieuSuatRow`, `normalizeNgayCongData`. |
| `core.js` | 540 | `window.onload`, `switchTab`, `fetchData`, `cleanCorruptedKeys`, `onDataLoaded`, `toggleTheme`, `forceRefreshData`, `openDetailFromPivot`, `closeModal`, `closePivotListModal`. |
| `tab-tra-cuu.js` | 921 | `isPercentHeader`, `getPercentFloat`, `setupFilters`, `renderDashboard`, `applyFilters`, `renderTable`, `openModal`, `copyErrorBaoCao`, `runAIKPIAnalysis`, `populateLevelKPIFilter`. |
| `tab-pivot-treo.js` | 647 | `initPivotWorkspace`, drag-drop zone (`Rows`/`Cols`/`Vals`), `calculatePivot`, `exportPivotToCSV`, `showPivotCellDetails`, `runAITreoAnalysis`. |
| `tab-pivot-da-lam.js` | 2786 | `fetchAttendanceDataForPivot` (`B524:H541`), `fetchPivotDaLamData`, `renderSummaryPerformanceTable`, `ensureDailyChamCongRecords` (`A2:L`), `showSummaryStaffDetails` (popup hiển thị ca + thứ + công từng ngày), `showSummaryDayDetails`, `detectAnomalies`, `runAIPivotDaLamAnalysis`, `runAIPerformanceReport`. |
| `tab-thong-ke.js` | 318 | `setupFiltersThongKe`, `applyFiltersThongKe`, `renderThongKeTable`, `toggleViewMode`, `renderThongKeCharts`, `prefetchTabsBackground`. |
| `tab-ai.js` | 338 | `toggleAIChat`, `sendAIChatMessage`, `getDashboardContext`, `calculateSummaryPerformanceData`, `callGeminiAPI`. |
| `tab-leader.js` | 1945 | `getWeekInfoFromCheckin`, `initLeaderTab` — dựng 13 nhóm phân tích chuyên sâu & biểu đồ Chart.js với custom datalabel plugin `leaderLabelPlugin`. |
| `tab-bao-cao.js` | 2310 | `wrEnsureAllData`, các hàm `wrBuild*Metrics` (KPI, Performance, Backlog, Incoming, SelfCreated, SupportDuration), editor WYSIWYG + chèn ảnh/bảng/màu, `saveWeeklyReportSnapshot`, Copy Atlassian HTML inline, xuất file `.docx` (OOXML tự build) / `.html`. |
| `tab-cham-cong.js` | 1727 | `getBotAuthData`, `getDirectAccessToken`, `getStaffTeam` (phân Team `HCM` / `TINH` theo `HCM_STAFF_CODES`), `initChamCongTab`, load/filter/edit/submit `A2:L`, modal tổng hợp công tháng `B502:O519`. |
| `addon.html` | 935 | Trang báo cáo KPI Addon T11 (18/11) standalone dành riêng cho mobile/desktop gửi nhân sự xem trực tiếp (`https://nquoc.github.io/scmiennam/addon.html`). |
| `server.py` | 197 | HTTP server Python local (port `3001`) đọc/ghi `'Chi tiết công MN (Tỉnh & HCM)'` bằng Python `google-api-python-client` khi không dùng mode direct browser. |
| `script.js` | 14 | Chỉ giữ comment lịch sử việc tách file modular, không được nhúng trong `index.html`. |

---

## 6. Quy ước Team HCM vs Team Tỉnh (`tab-cham-cong.js`)

Một số tab (Chấm Công, Deep Analyze, Báo cáo tuần) phân nhóm nhân sự dựa theo danh sách mã NV Team HCM (`HCM_STAFF_CODES` trong `tab-cham-cong.js` dòng 74):
- **Team HCM:** `8467`, `8440`, `8447`, `8437`, `8231`, `8448`, `8462` (hoặc `Mã NV` bắt đầu bằng `SG`).
- **Team Tỉnh:** Các nhân sự còn lại thuộc team Miền Nam (`CTO`, `LĐG`, `GLI`, `BĐH`, `VTU`, ...).
