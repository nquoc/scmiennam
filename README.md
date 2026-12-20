# Dashboard CRM & AutoReport SC Miền Nam (`_newversion`)

Web Dashboard tĩnh (Vanilla HTML/CSS/JS) phục vụ theo dõi vận hành, hiệu suất, KPI, chấm công và xuất báo cáo tuần tự động cho team **Customer Success (SC) Miền Nam**.

> [!NOTE]
> Thư mục này là bản sao sạch từ bản production `Dashboard_AutoReport_FixedV2` (đã loại bỏ `.git` và `__pycache__`) để phát triển phiên bản mới mà không làm ảnh hưởng nhánh production `https://github.com/nquoc/scmiennam.git` (GitHub Pages: `https://nquoc.github.io/scmiennam/`).

---

## 📚 Tài liệu dành cho AI & Developer

Nếu bạn là AI Agent hoặc lập trình viên mới tiếp nhận dự án, hãy đọc lần lượt 3 file `.md` sau:
1. **`README.md`** *(file này)*: Tổng quan tính năng, cấu trúc thư mục, cách chạy local và deploy.
2. **`AGENTS.md`**: Quy tắc bắt buộc khi sửa code (bảo mật Service Account, cache-busting `?v=`, thứ tự load script, lưu ý `sessionStorage`/`localStorage`, checklist kiểm thử).
3. **`ARCHITECTURE.md`**: Chi tiết kỹ thuật sâu — sơ đồ luồng dữ liệu, danh sách hàm từng module, API Google Apps Script, Google Sheets ID/Ranges, luồng xác thực Web Crypto RS256, và các key lưu trữ trình duyệt.

---

## 🧩 Các Tab & Trang hiện có

### Giao diện chính (`index.html`) — 8 Tab

| STT | Tab ID | Tên hiển thị | File JS phụ trách | Chức năng chính |
| :--- | :--- | :--- | :--- | :--- |
| 1 | `pivotdalam` *(mặc định khi mở trang)* | 🧮 Pivot Data Đã làm | `tab-pivot-da-lam.js` | Bảng tổng hợp hiệu suất theo ngày công (`B524:H541`), xem chi tiết ca/ngày công theo nhân sự (`showSummaryStaffDetails`), Pivot kéo-thả tùy biến, biểu đồ hiệu suất Chart.js, phát hiện bất thường (gian lận ATC tự tạo, 0–5 phút), AI phân tích hiệu suất. |
| 2 | `data` | 📊 DATA TREO | `tab-pivot-treo.js`, `tab-tra-cuu.js` | Theo dõi data tồn/treo, SLA (`>= 9` quá hạn), lọc theo Nguồn/Tỉnh/Xã/Người xử lý, Pivot Data Treo kéo-thả, AI tóm tắt data treo. |
| 3 | `atcdalam` | ⚠️ Lỗi Ghi Nhận ATC | `tab-tra-cuu.js` | Tra cứu và copy báo cáo lỗi ghi nhận ATC. |
| 4 | `thongke` | 📅 Data Đổ Theo Ngày | `tab-thong-ke.js` | Bảng & biểu đồ thống kê data đổ mới theo ngày (`sheet=thongke&range=K3:AQ11`), chế độ List/Chart. |
| 5 | `kpi` | 📈 Báo cáo KPI | `tab-tra-cuu.js`, `core.js` | Bảng điểm KPI 15 cột (`sheet=KPI&range=A21:O37`), tô màu theo ngưỡng %, lọc theo Level, AI phân tích KPI SC. |
| 6 | `leader` | 🏆 Deep Analyze | `tab-leader.js` | Phân tích chuyên sâu 13 nhóm chỉ số cho Leader, lọc theo Tuần & Team, nhiều biểu đồ tổng hợp. |
| 7 | `baocao` | 🧾 Báo cáo tuần | `tab-bao-cao.js` | Tạo báo cáo tuần tự động bằng HTML native (KPI, Hiệu suất, Data treo, Data đổ theo ngày, ATC tự tạo, Thời lượng hỗ trợ), so sánh tuần trước (`Lưu mốc tuần`), chỉnh sửa WYSIWYG trực tiếp, chèn ảnh/bảng/tô màu, Copy sang Atlassian/Confluence, xuất `.docx` (OOXML thật), `.html`, In/PDF. |
| 8 | `chamcong` | 📝 Chấm Công SC | `tab-cham-cong.js` | Chấm công trực tiếp trên trình duyệt (Desktop table & Mobile card), chia Team HCM / Tỉnh, ghi trực tiếp cột `K:L` lên Google Sheets qua Sheets API v4 (hoặc fallback `server.py`), xem bảng tổng hợp công tháng (`B502:O519`). |

### Thành phần bổ trợ
- **Trợ lý AI Chatbot (`tab-ai.js`)**: Nút chat nổi gọi Gemini API (`gemini-2.5-flash`), tự đọc context dữ liệu hiện có trên dashboard để trả lời câu hỏi.
- **Trang báo cáo KPI Addon độc lập (`addon.html`)**: Trang mobile-first standalone để gửi link trực tiếp cho nhân sự xem KPI Addon (`https://nquoc.github.io/scmiennam/addon.html`).
- **Local Python API dự phòng (`server.py`)**: HTTP server cổng `3001` cung cấp `/api/chamcong`, `/api/chamcong/monthly`, `/api/chamcong/submit` (khi không dùng chế độ gọi thẳng từ trình duyệt).

---

## 📁 Cấu trúc thư mục

```text
Dashboard_AutoReport_FixedV2_newversion/
├── README.md                                     # Tổng quan dự án (file này)
├── AGENTS.md                                     # Hướng dẫn & quy tắc cho AI Agent
├── ARCHITECTURE.md                               # Chi tiết kiến trúc, API, Sheets, Auth, State
├── index.html                                    # Shell HTML chính, modal, bộ lọc, nhúng 10 file JS
├── addon.html                                    # Trang xem KPI Addon T11 độc lập cho nhân sự
├── style.css                                     # Toàn bộ CSS + Dark/Light theme + Responsive
├── utils.js                                      # Cache sessionStorage (nén), sort, format ngày/số, parse UPDATE
├── core.js                                       # API_URL, state global, switchTab, fetchData, forceRefreshData
├── tab-tra-cuu.js                                # Bảng dữ liệu chung, KPI table & AI KPI, Lỗi ATC, Modal chi tiết
├── tab-pivot-treo.js                             # Pivot kéo-thả & AI phân tích Data Treo
├── tab-pivot-da-lam.js                           # Hiệu suất theo ngày công, Pivot Đã làm, phát hiện bất thường, modal ngày công
├── tab-thong-ke.js                               # Data đổ theo ngày + Chart + prefetchTabsBackground()
├── tab-ai.js                                     # Chatbot Gemini tích hợp context Dashboard
├── tab-leader.js                                 # Tab Deep Analyze (13 nhóm phân tích & biểu đồ)
├── tab-bao-cao.js                                # Engine tạo & chỉnh sửa Báo cáo tuần, export DOCX/HTML/Atlassian
├── tab-cham-cong.js                              # Chấm công SC + Direct Google Sheets OAuth2 (Web Crypto)
├── server.py                                     # Python HTTP server fallback cổng 3001 cho Chấm công
├── script.js                                     # Stub thông báo file đã tách module (không nhúng vào index.html)
├── hinh-nen-meme-sieu-hai-huoc-anh-che-viral.jpg # Favicon / OG image
├── HUONG_DAN_BAO_CAO_TU_DONG.txt                 # Ghi chú lịch sử tính năng Báo cáo tuần
├── HUONG_DAN_BANG_NATIVE.txt                     # Ghi chú lịch sử nâng cấp bảng native
├── HUONG_DAN_FIX_V2.txt                          # Ghi chú các bản vá V2
└── .gitignore                                    # Loại trừ __pycache__, *.pyc, .vscode, desktop.ini
```

---

## 🚀 Cách chạy & kiểm thử Local

Vì dự án sử dụng `fetch()` và `window.crypto.subtle` (Web Crypto API yêu cầu Secure Context — `localhost`, `127.0.0.1`, hoặc `https://`), **không nên mở trực tiếp bằng `file://`**.

### Chạy web tĩnh bằng Python
```powershell
cd C:\Users\quoc\Downloads\Dashboard_AutoReport_FixedV2_newversion
python -m http.server 8899 --bind 127.0.0.1
```
Sau đó mở trình duyệt tại: `http://127.0.0.1:8899/index.html`

### Chạy kèm API Chấm công local (tùy chọn)
`server.py` chạy cổng `3001` nhưng cần file `service_account.json` ở đường dẫn cấu hình trong `SA_PATH`. Trong chế độ bình thường trên trình duyệt, `tab-cham-cong.js` đã tự lấy thông tin xác thực qua `BOT_CREDENTIALS_URL` nên không cần bật `server.py`.

---

## 🌐 Triển khai (Production reference)
- Repo gốc đang deploy qua GitHub Pages: `https://github.com/nquoc/scmiennam.git` (nhánh `main`).
- Khi muốn đưa thay đổi từ `_newversion` lên production, anh có thể copy/merge sang thư mục repo có `.git` rồi commit & push, đồng thời nhớ tăng chuỗi `?v=...` trong `index.html`.
