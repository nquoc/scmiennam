// --- TAB PHẦN CỨNG (OTP_Phancung - Tính hay không = Tính) ---
var pcRawData = [];
var pcFilteredData = [];
var _pcFetchPromise = null;
var _pcSelectedStaffFromSummary = '';

function pcEscapeHtml(val) {
    return String(val ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function pcFormatMoney(amount) {
    const n = Number(amount) || 0;
    return n.toLocaleString('vi-VN', { maximumFractionDigits: 0 }) + ' đ';
}

function pcParseDateISO(rawStr) {
    if (!rawStr) return '';
    if (typeof parseSheetDateTime === 'function') {
        const parsed = parseSheetDateTime(rawStr);
        if (parsed && parsed.dateISO) return parsed.dateISO;
    }
    const m = String(rawStr).trim().match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
    if (m) {
        return `${m[1]}-${String(m[2]).padStart(2, '0')}-${String(m[3]).padStart(2, '0')}`;
    }
    return '';
}

function pcParseSortTime(rawStr) {
    if (!rawStr) return 0;
    const s = String(rawStr).trim();
    if (typeof parseSheetDateTime === 'function') {
        const p = parseSheetDateTime(s);
        if (p && p.isoLocal) {
            const t = Date.parse(p.isoLocal);
            if (!isNaN(t)) return t;
        }
    }
    const t = Date.parse(s);
    return isNaN(t) ? 0 : t;
}

function pcFormatDateVN(isoStr) {
    if (!isoStr || !isoStr.includes('-')) return isoStr || '';
    const p = isoStr.split('-');
    return p.length === 3 ? `${p[2]}/${p[1]}/${p[0]}` : isoStr;
}

async function initPhanCungTab(forceReload = false) {
    const statusEl = document.getElementById('pcStatusNote');
    const detailBody = document.getElementById('pcDetailBody');

    if (!forceReload && Array.isArray(cacheData['phancung']) && cacheData['phancung'].length > 0) {
        onPhanCungDataLoaded(cacheData['phancung']);
        return;
    }

    if (!forceReload && typeof getFromSessionCache === 'function') {
        const cached = getFromSessionCache('phancung');
        if (Array.isArray(cached) && cached.length > 0) {
            cacheData['phancung'] = cached;
            onPhanCungDataLoaded(cached);
            return;
        }
    }

    if (statusEl) statusEl.innerText = '⏳ Đang tải dữ liệu Phần cứng (OTP_Phancung)...';
    if (detailBody) {
        detailBody.innerHTML = '<tr><td colspan="100%" style="text-align:center; padding:28px; color:#64748b; font-style:italic;">⏳ Đang đọc dữ liệu từ Google Sheets...</td></tr>';
    }

    if (!_pcFetchPromise) {
        _pcFetchPromise = fetchSheetDataDirect('phancung').finally(() => {
            _pcFetchPromise = null;
        });
    }

    try {
        const data = await _pcFetchPromise;
        cacheData['phancung'] = Array.isArray(data) ? data : [];
        if (typeof saveToSessionCache === 'function' && cacheData['phancung'].length > 0) {
            saveToSessionCache('phancung', cacheData['phancung']);
        }
        onPhanCungDataLoaded(cacheData['phancung']);
    } catch (err) {
        console.error('initPhanCungTab error:', err);
        if (statusEl) statusEl.innerText = '❌ Không thể tải dữ liệu Phần cứng';
        if (detailBody) {
            detailBody.innerHTML = `<tr><td colspan="100%" style="text-align:center; padding:28px; color:#ef4444;">❌ Lỗi tải dữ liệu: ${pcEscapeHtml(err.message || err)}</td></tr>`;
        }
    }
}

function onPhanCungDataLoaded(data) {
    pcRawData = (Array.isArray(data) ? data : []).filter(r =>
        String(r['Tính hay không'] || '').trim().toLowerCase() === 'tính'
    );
    _pcSelectedStaffFromSummary = '';
    setupPhanCungFilters(pcRawData);
    applyPhanCungFilters();
}

function setupPhanCungFilters(data) {
    const staffSelect = document.getElementById('pcStaffFilter');
    if (staffSelect) {
        const staffs = [...new Set(data.map(r => r['_staff'] || r['Người xử lý']).filter(Boolean))]
            .sort((a, b) => a.localeCompare(b, 'vi'));
        staffSelect.innerHTML = '<option value="">👨‍💼 Tất cả nhân sự</option>';
        staffs.forEach(s => {
            staffSelect.innerHTML += `<option value="${pcEscapeHtml(s)}">${pcEscapeHtml(s)}</option>`;
        });
    }

    const statusSelect = document.getElementById('pcStatusFilter');
    if (statusSelect) {
        const statuses = [...new Set(data.map(r => String(r['Tình trạng'] || '').trim()).filter(Boolean))]
            .sort((a, b) => a.localeCompare(b, 'vi'));
        statusSelect.innerHTML = '<option value="">📌 Tất cả tình trạng</option>';
        statuses.forEach(st => {
            statusSelect.innerHTML += `<option value="${pcEscapeHtml(st)}">${pcEscapeHtml(st)}</option>`;
        });
    }

    setupPhanCungDateFilter(data);
}

function setupPhanCungDateFilter(data) {
    const input = document.getElementById('pcDateRangeFilter');
    if (!input) return;

    const dates = (data || []).map(r => {
        const iso = pcParseDateISO(r['Thời gian tạo']);
        if (!iso) return null;
        const p = iso.split('-').map(Number);
        return new Date(p[0], p[1] - 1, p[2]);
    }).filter(Boolean).sort((a, b) => a - b);

    const minDate = dates.length > 0 ? dates[0] : null;
    const maxDate = dates.length > 0 ? dates[dates.length - 1] : null;

    if (window.fpPhanCung && window.fpPhanCung.input === input) {
        window.fpPhanCung.set('minDate', minDate);
        window.fpPhanCung.set('maxDate', maxDate);
        window.fpPhanCung.clear(false);
        updatePhanCungDateClearBtn();
        return;
    }

    if (typeof flatpickr === 'function') {
        window.fpPhanCung = flatpickr(input, {
            mode: 'range',
            dateFormat: 'Y-m-d',
            altInput: true,
            altFormat: 'd/m/Y',
            altInputClass: 'date-picker-input atc-date-input',
            minDate: minDate,
            maxDate: maxDate,
            locale: { rangeSeparator: ' → ' },
            onChange: function(selectedDates) {
                updatePhanCungDateClearBtn();
                if (selectedDates.length === 0 || selectedDates.length === 2) {
                    applyPhanCungFilters();
                }
            },
            onClose: function(selectedDates) {
                updatePhanCungDateClearBtn();
                if (selectedDates.length === 1) {
                    applyPhanCungFilters();
                }
            }
        });
    } else {
        input.removeAttribute('readonly');
        input.placeholder = 'YYYY-MM-DD → YYYY-MM-DD';
        input.addEventListener('change', () => {
            updatePhanCungDateClearBtn();
            applyPhanCungFilters();
        });
    }
    updatePhanCungDateClearBtn();
}

function getSelectedPhanCungDateRange() {
    const input = document.getElementById('pcDateRangeFilter');
    const raw = input ? String(input.value || '').trim() : '';
    if (!raw) return { fromDayVal: '', toDayVal: '' };
    const sep = raw.includes(' → ') ? ' → ' : ' to ';
    const parts = raw.split(sep).map(s => s.trim()).filter(Boolean);
    if (parts.length >= 2) {
        return { fromDayVal: parts[0], toDayVal: parts[1] };
    }
    return { fromDayVal: parts[0] || '', toDayVal: parts[0] || '' };
}

function updatePhanCungDateClearBtn() {
    const input = document.getElementById('pcDateRangeFilter');
    const btn = document.getElementById('clearDateRangePC');
    if (!btn) return;
    if (input && String(input.value || '').trim() !== '') {
        btn.classList.remove('hidden');
    } else {
        btn.classList.add('hidden');
    }
}

function clearPhanCungDateFilter(skipApply = false) {
    if (window.fpPhanCung) {
        window.fpPhanCung.clear(false);
    } else {
        const input = document.getElementById('pcDateRangeFilter');
        if (input) input.value = '';
    }
    updatePhanCungDateClearBtn();
    if (!skipApply) applyPhanCungFilters();
}

function resetPhanCungFilters() {
    const kwEl = document.getElementById('pcSearchInput');
    const staffEl = document.getElementById('pcStaffFilter');
    const statusEl = document.getElementById('pcStatusFilter');
    if (kwEl) kwEl.value = '';
    if (staffEl) staffEl.value = '';
    if (statusEl) statusEl.value = '';
    _pcSelectedStaffFromSummary = '';
    clearPhanCungDateFilter(true);
    applyPhanCungFilters();
}

function onPhanCungStaffSelectChange() {
    _pcSelectedStaffFromSummary = '';
    applyPhanCungFilters();
}

function togglePhanCungStaffSummaryFilter(staffName) {
    const staffEl = document.getElementById('pcStaffFilter');
    if (_pcSelectedStaffFromSummary === staffName) {
        _pcSelectedStaffFromSummary = '';
        if (staffEl) staffEl.value = '';
    } else {
        _pcSelectedStaffFromSummary = staffName;
        if (staffEl && [...staffEl.options].some(o => o.value === staffName)) {
            staffEl.value = staffName;
        }
    }
    applyPhanCungFilters();
}

function applyPhanCungFilters() {
    const kw = document.getElementById('pcSearchInput') ? document.getElementById('pcSearchInput').value.trim().toLowerCase() : '';
    const staffVal = document.getElementById('pcStaffFilter') ? document.getElementById('pcStaffFilter').value : '';
    const statusVal = document.getElementById('pcStatusFilter') ? document.getElementById('pcStatusFilter').value : '';
    const { fromDayVal, toDayVal } = getSelectedPhanCungDateRange();

    pcFilteredData = (pcRawData || []).filter(row => {
        const staffName = row['_staff'] || row['Người xử lý'] || '';
        if (staffVal && staffName !== staffVal) return false;
        if (statusVal && String(row['Tình trạng'] || '').trim() !== statusVal) return false;
        if (fromDayVal && toDayVal) {
            const rowISO = pcParseDateISO(row['Thời gian tạo']);
            if (!rowISO || rowISO < fromDayVal || rowISO > toDayVal) return false;
        }
        if (kw) {
            const hit = Object.keys(row).some(k => !k.startsWith('_') && String(row[k] ?? '').toLowerCase().includes(kw));
            if (!hit) return false;
        }
        return true;
    }).sort((a, b) => pcParseSortTime(b['Thời gian tạo']) - pcParseSortTime(a['Thời gian tạo']));

    const statusEl = document.getElementById('pcStatusNote');
    if (statusEl) {
        const rangeText = (fromDayVal && toDayVal)
            ? ` · Ngày tạo: ${fromDayVal === toDayVal ? pcFormatDateVN(fromDayVal) : `${pcFormatDateVN(fromDayVal)} → ${pcFormatDateVN(toDayVal)}`}`
            : '';
        statusEl.innerText = `Đang hiển thị ${pcFilteredData.length} / ${pcRawData.length} đơn Phần cứng (Chỉ lấy dòng "Tính")${rangeText}`;
    }

    renderPhanCungSummaryCards(pcFilteredData);
    renderPhanCungStaffTable(pcFilteredData);
    renderPhanCungDetailTable(pcFilteredData);
}

function getPhanCungStatusClass(status) {
    const s = String(status || '').trim().toLowerCase();
    if (s === 'thành công') return 'pc-badge-success';
    if (s === 'kh đã thanh toán') return 'pc-badge-paid';
    if (s === 'chờ xét duyệt') return 'pc-badge-pending';
    return 'pc-badge-sale';
}

function renderPhanCungSummaryCards(rows) {
    const container = document.getElementById('pcSummaryCards');
    if (!container) return;

    let totalAmount = 0;
    let successCount = 0;
    let successAmount = 0;
    let pendingCount = 0;
    let pendingAmount = 0;
    const distinctRetailers = new Set();

    rows.forEach(r => {
        const amt = Number(r['_amount']) || 0;
        const st = String(r['Tình trạng'] || '').trim().toLowerCase();
        const rid = String(r['Retailer ID'] || '').trim();
        if (rid) distinctRetailers.add(rid);
        totalAmount += amt;
        if (st === 'thành công') {
            successCount += 1;
            successAmount += amt;
        } else {
            pendingCount += 1;
            pendingAmount += amt;
        }
    });

    container.innerHTML = `
        <div class="treo-kpi-card kpi-blue">
            <div class="kpi-info">
                <span class="kpi-title">🖥️ TỔNG ĐƠN PHẦN CỨNG</span>
                <span class="kpi-number">${rows.length.toLocaleString('vi-VN')} <small>đơn (${distinctRetailers.size} GH)</small></span>
            </div>
        </div>
        <div class="treo-kpi-card kpi-purple">
            <div class="kpi-info">
                <span class="kpi-title">💰 TỔNG THÀNH TIỀN</span>
                <span class="kpi-number">${pcFormatMoney(totalAmount)}</span>
            </div>
        </div>
        <div class="treo-kpi-card pc-kpi-green">
            <div class="kpi-info">
                <span class="kpi-title">✅ THÀNH CÔNG</span>
                <span class="kpi-number">${successCount.toLocaleString('vi-VN')} <small>đơn · ${pcFormatMoney(successAmount)}</small></span>
            </div>
        </div>
        <div class="treo-kpi-card kpi-amber">
            <div class="kpi-info">
                <span class="kpi-title">⏳ CHỜ DUYỆT / ĐANG XL</span>
                <span class="kpi-number">${pendingCount.toLocaleString('vi-VN')} <small>đơn · ${pcFormatMoney(pendingAmount)}</small></span>
            </div>
        </div>
    `;
}

function renderPhanCungStaffTable(rows) {
    const tbody = document.getElementById('pcStaffSummaryBody');
    if (!tbody) return;

    if (!rows || rows.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" style="text-align:center; padding:24px; color:#64748b; font-style:italic;">Không có dữ liệu phù hợp</td></tr>';
        return;
    }

    const staffMap = {};
    rows.forEach(r => {
        const staff = r['_staff'] || r['Người xử lý'] || 'Không rõ';
        const amt = Number(r['_amount']) || 0;
        const isDone = String(r['Tình trạng'] || '').trim().toLowerCase() === 'thành công';
        if (!staffMap[staff]) {
            staffMap[staff] = { staff, total: 0, success: 0, pending: 0, totalAmt: 0, successAmt: 0 };
        }
        staffMap[staff].total += 1;
        staffMap[staff].totalAmt += amt;
        if (isDone) {
            staffMap[staff].success += 1;
            staffMap[staff].successAmt += amt;
        } else {
            staffMap[staff].pending += 1;
        }
    });

    const list = Object.values(staffMap).sort((a, b) => (b.totalAmt - a.totalAmt) || (b.total - a.total));
    let sumTotal = 0;
    let sumSuccess = 0;
    let sumPending = 0;
    let sumAmt = 0;
    let sumSuccessAmt = 0;

    let html = '';
    list.forEach((item, idx) => {
        sumTotal += item.total;
        sumSuccess += item.success;
        sumPending += item.pending;
        sumAmt += item.totalAmt;
        sumSuccessAmt += item.successAmt;
        const isSelected = _pcSelectedStaffFromSummary === item.staff;
        html += `<tr class="${isSelected ? 'pc-row-active' : ''}" style="cursor:pointer;" title="Bấm để lọc theo nhân sự này" onclick="togglePhanCungStaffSummaryFilter('${item.staff.replace(/'/g, "\\'")}')">
            <td style="text-align:center;">${idx + 1}</td>
            <td class="row-label">${pcEscapeHtml(item.staff)}</td>
            <td style="text-align:center; font-weight:700;">${item.total}</td>
            <td style="text-align:center; color:#059669; font-weight:600;">${item.success}</td>
            <td style="text-align:center; color:#d97706; font-weight:600;">${item.pending}</td>
            <td style="text-align:right; font-weight:700;">${pcFormatMoney(item.totalAmt)}</td>
            <td style="text-align:right; color:#059669; font-weight:700;">${pcFormatMoney(item.successAmt)}</td>
        </tr>`;
    });

    html += `<tr class="total-row">
        <td></td>
        <td style="text-align:left; font-weight:bold;">Tổng cộng (${list.length} NS)</td>
        <td style="text-align:center; font-weight:bold;">${sumTotal}</td>
        <td style="text-align:center; font-weight:bold;">${sumSuccess}</td>
        <td style="text-align:center; font-weight:bold;">${sumPending}</td>
        <td style="text-align:right; font-weight:bold;">${pcFormatMoney(sumAmt)}</td>
        <td style="text-align:right; font-weight:bold;">${pcFormatMoney(sumSuccessAmt)}</td>
    </tr>`;

    tbody.innerHTML = html;
}

function renderPhanCungDetailTable(rows) {
    const tbody = document.getElementById('pcDetailBody');
    if (!tbody) return;

    if (!rows || rows.length === 0) {
        tbody.innerHTML = '<tr><td colspan="9" style="text-align:center; padding:28px; color:#64748b; font-style:italic;">Không tìm thấy hợp đồng phần cứng phù hợp</td></tr>';
        return;
    }

    let html = '';
    rows.forEach((row, idx) => {
        const badgeCls = getPhanCungStatusClass(row['Tình trạng']);
        const staffDisplay = row['_staff'] || row['Người xử lý'] || '-';
        html += `<tr style="cursor:pointer;" onclick="openPhanCungDetailModal(${idx})">
            <td style="text-align:center;">${idx + 1}</td>
            <td class="clickable-id">${pcEscapeHtml(row['Số hợp đồng'] || '-')}</td>
            <td>${pcEscapeHtml(row['Retailer ID'] || '-')}</td>
            <td>${pcEscapeHtml(row['Tên gian hàng'] || '-')}</td>
            <td style="text-align:right; font-weight:700; font-variant-numeric:tabular-nums;">${pcFormatMoney(row['_amount'])}</td>
            <td style="text-align:center;"><span class="pc-status-badge ${badgeCls}">${pcEscapeHtml(row['Tình trạng'] || '-')}</span></td>
            <td>${pcEscapeHtml(staffDisplay)}</td>
            <td>${pcEscapeHtml(row['Thời gian tạo'] || '-')}</td>
            <td>${pcEscapeHtml(row['Ngày xác nhận'] || '-')}</td>
        </tr>`;
    });
    tbody.innerHTML = html;
}

function openPhanCungDetailModal(idx) {
    const row = pcFilteredData[idx];
    if (!row) return;

    let detailHtml = '';
    for (const [key, value] of Object.entries(row)) {
        if (key.startsWith('_')) continue;
        const displayVal = key === 'Thành tiền' ? pcFormatMoney(row['_amount']) : value;
        detailHtml += `
            <div class="detail-item">
                <span class="detail-label">${pcEscapeHtml(key)}</span>
                <span class="detail-value">${displayVal !== '' && displayVal !== undefined ? pcEscapeHtml(displayVal) : "<em style='color:#9ca3af;'>Chưa cập nhật</em>"}</span>
            </div>
        `;
    }

    document.getElementById('modalBody').innerHTML = detailHtml;
    document.getElementById('detailModal').style.display = 'flex';
}

function exportPhanCungCSV() {
    if (!pcFilteredData || pcFilteredData.length === 0) {
        alert('Không có dữ liệu Phần cứng để xuất!');
        return;
    }

    const headers = ['Record ID', 'Số hợp đồng', 'Retailer ID', 'Thành tiền', 'Thời gian tạo', 'Ngày xác nhận', 'Tên gian hàng', 'Thời gian chỉnh sửa', 'Cơ hội', 'Tình trạng', 'Người xử lý', 'Tính hay không'];
    let csvContent = headers.map(h => `"${h}"`).join('\t') + '\r\n';
    pcFilteredData.forEach(row => {
        const line = headers.map(h => {
            const val = h === 'Thành tiền' ? (row['_amount'] ?? 0) : (row[h] ?? '');
            return `"${String(val).replace(/"/g, '""')}"`;
        });
        csvContent += line.join('\t') + '\r\n';
    });

    const buffer = new ArrayBuffer(csvContent.length * 2 + 2);
    const view = new DataView(buffer);
    view.setUint16(0, 0xFEFF, true);
    for (let i = 0; i < csvContent.length; i++) {
        view.setUint16((i + 1) * 2, csvContent.charCodeAt(i), true);
    }

    const blob = new Blob([buffer], { type: 'text/csv;charset=utf-16le;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', 'phan_cung_' + new Date().toISOString().slice(0, 10) + '.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
}
