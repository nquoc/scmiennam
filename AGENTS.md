# AGENTS.md — Hướng dẫn cho AI Coding Assistant

Tài liệu này giúp các AI Agent hiểu nhanh các quy tắc bất di bất dịch, cấu trúc phụ thuộc và các lỗi dễ mắc phải khi chỉnh sửa dự án **Dashboard_AutoReport_FixedV2_newversion**.

---

## 1. Bản chất kỹ thuật của dự án

- **Kiến trúc:** Pure Vanilla JS (Global scope — không dùng ES Modules `import`/`export`, không có bundler/Vite/Webpack).
- **Load Order rất quan trọng:** Toàn bộ 10 file JS chia sẻ chung `window` / global scope và được load tuần tự ở cuối `<body>` trong `index.html` (dòng 637–646):
  1. `utils.js`
  2. `core.js`
  3. `tab-tra-cuu.js`
  4. `tab-pivot-treo.js`
  5. `tab-pivot-da-lam.js`
  6. `tab-thong-ke.js`
  7. `tab-ai.js`
  8. `tab-leader.js`
  9. `tab-bao-cao.js`
  10. `tab-cham-cong.js`
- **Thư viện ngoài (CDN):**
  - `Chart.js` (`https://cdn.jsdelivr.net/npm/chart.js`) — load trong `<head>` của `index.html`.
  - `Flatpickr` (`https://cdn.jsdelivr.net/npm/flatpickr`) — load trước các script nội bộ để chọn khoảng ngày.

---

## 2. Các quy tắc BẮT BUỘC phải tuân thủ

### 🔴 Quy tắc 1: KHÔNG BAO GIỜ hardcode Google Service Account Private Key vào repo
- Repo gốc được host công khai trên GitHub (`nquoc/scmiennam`). Google Cloud **tự động phát hiện và thu hồi (revoke) vĩnh viễn** private key ngay khi bị lộ trên GitHub hoặc public zip/source (gây lỗi `invalid_grant: Invalid JWT Signature`).
- Hiện tại `tab-cham-cong.js` lấy credentials / `access_token` động qua `BOT_CREDENTIALS_URL` (`getBotAuthData()`), tuyệt đối giữ nguyên cơ chế này hoặc dùng backend proxy. Không dán chuỗi khóa PEM private key vào bất kỳ file `.js`, `.html`, `.py`, `.md` nào.

### 🟡 Quy tắc 2: Luôn cập nhật Cache-Buster (`?v=...`) trong `index.html`
- GitHub Pages và trình duyệt cache file `.css`/`.js` rất mạnh.
- Mỗi khi sửa bất kỳ file `.js` nào hoặc `style.css`, **BẮT BUỘC** cập nhật query version trong `index.html` (ví dụ `style.css?v=20261115_01`, `core.js?v=20261118_01`, `tab-cham-cong.js?v=20261115_01`) theo ngày chỉnh sửa `YYYYMMDD_XX`.

### 🟡 Quy tắc 3: Nguồn dữ liệu Google Sheets API v4 tập trung tại `core.js`
Toàn bộ 6 nguồn dữ liệu (`data`, `atcdalam`, `thongke`, `hieusuat`, `kpi`, `ngaycong`) đều được đọc qua hàm trung tâm `fetchSheetDataDirect(tabName)` trong `core.js`:
- **KPI (`kpi`)**: Đọc từ `'KPI all team offline'!A1:Q100`, lọc `Coacher` chứa `"Nguyễn Ái Quốc"`, tự tính `% impact = Act impact / Đã làm` và `KPI Tổng = 70% * % Điểm tổng + 30% * % Điểm addon` để xuất đúng 15 cột chuẩn cho `tab-tra-cuu.js` và `tab-bao-cao.js`.
- **Hiệu suất (`hieusuat`)**: Đọc từ `'dataCongMNTinh'!A1:AB`, lấy tất cả ca từ ngày `01` của tháng mới nhất (gồm cả `Đã làm` / `Đang làm` / `Chưa làm`), bỏ dòng của Coacher `8201`.
- Nếu thay đổi logic nguồn hoặc cột dữ liệu, chỉ cần sửa tại `fetchSheetDataDirect()` trong `core.js` và tăng version key `crm_data_source_v` / `crm_kpi_range_v` trong `window.onload` để tự động làm sạch `sessionStorage` cũ.

### 🟡 Quy tắc 4: Tách biệt hai vùng ngày công trên sheet `Chi tiết công MN (Tỉnh & HCM)`
Đừng nhầm lẫn 2 bảng công ở cuối sheet `Chi tiết công MN (Tỉnh & HCM)`:
- **`B502:O519`**: Bảng tổng hợp chấm công **theo chu kỳ lương (26 → 25)**. Dùng trong Modal "Tổng hợp công tháng" ở tab Chấm Công (`tab-cham-cong.js`).
- **`B524:H541`**: Bảng chấm công **tính từ ngày 01** của tháng. Dùng để chia mẫu số `T công` cho chỉ số hiệu suất (`TB ATC/Ngày`, `TB KM/Ngày`, `TB Time/Ngày`) ở tab `Pivot Data Đã làm` (`tab-pivot-da-lam.js`) và `Báo cáo tuần` (`tab-bao-cao.js`).

### 🟡 Quy tắc 5: Không phá vỡ Dark Mode
- Dark mode kích hoạt bằng class `html.dark-theme` (lưu tại `localStorage.getItem('theme')`).
- Khi thêm UI/modal/table mới, luôn viết CSS hỗ trợ cả Light mode và `html.dark-theme`, và kiểm tra tương phản chữ/nền trên cả 2 theme.
- Lưu ý: Tab `Báo cáo tuần` (`tab-bao-cao.js`) có logic export HTML/Copy Atlassian/DOCX — bảng xem trước dùng CSS tương thích sáng/tối nhưng khi copy sang Confluence/DOCX cần inline style hợp lý để không bị nền đen chữ trắng khi paste vào trang nền trắng.

### 🟡 Quy tắc 6: Không nhúng secrets mới vào frontend
- Lưu ý hiện trạng: `tab-ai.js` đang có `GEMINI_API_KEY` dạng `atob(...)` ở client-side (đây là nợ kỹ thuật cũ đã ghi chú trong `HUONG_DAN_BAO_CAO_TU_DONG.txt`). Không nhân bản hoặc thêm API key trả phí khác vào code client.

---

## 3. Lưu ý về Cross-File Dependencies

- `core.js` định nghĩa tầng xác thực Service Account & Google Sheets API v4 dùng chung và export lên `window`:
  - `window.CRM_SPREADSHEET_ID` (`1j7zhKDWEty1tAqDy6mX6-zxkjp_TVnAE7RPqXKDsvnM`)
  - `window.SPREADSHEET_ID` (`1mEuMm3Pntsn3HenWQ33aNlRG50W9daVM5HjrV9pmxY8`)
  - `window.TARGET_SHEET` (`Chi tiết công MN (Tỉnh & HCM)`)
  - `window.getBotAuthData`, `window.getBotCredentials`, `window.getDirectAccessToken`
  - `window.fetchGoogleSheetValues`, `window.batchFetchGoogleSheetValues`, `window.fetchSheetDataDirect`
- Các tab sau (`tab-pivot-treo.js`, `tab-pivot-da-lam.js`, `tab-thong-ke.js`, `tab-bao-cao.js`, `tab-cham-cong.js`) gọi chung các hàm global này (không khai báo lại `const SPREADSHEET_ID` / `const TARGET_SHEET` ở top-level để tránh lỗi `SyntaxError: Identifier has already been declared`).
- `tab-thong-ke.js` chứa hàm `prefetchTabsBackground()` được gọi trong `core.js` (`window.onload` sau 1.5s và `forceRefreshData` sau 2s).

---

## 4. Quy trình kiểm thử sau khi sửa code

1. Mở server local (không dùng `file://`):
   ```powershell
   python -m http.server 8899 --bind 127.0.0.1
   ```
2. Mở trình duyệt tới `http://127.0.0.1:8899/index.html` (hoặc dùng Selenium/Playwright headless).
3. Kiểm tra Console không có lỗi JS (`Uncaught ReferenceError`, `SyntaxError`, `TypeError`).
4. Kiểm tra các luồng chính:
   - Tab `pivotdalam`: tải `hieusuat` + `B524:H541`, bấm vào số `TB ATC/Ngày` để mở modal ngày công chi tiết.
   - Tab `kpi`: hiển thị đủ 15 cột và 16 nhân sự + dòng tổng (`A21:O37`), test nút `Làm mới`.
   - Tab `chamcong`: tải bảng chấm công từ Google Sheets API (`A2:L`) và mở modal tổng hợp (`B502:O519`).
   - Tab `baocao`: bấm `Tạo báo cáo tự động` và kiểm tra đủ các bảng không bị lỗi dữ liệu.
   - Chuyển đổi Light / Dark theme.
