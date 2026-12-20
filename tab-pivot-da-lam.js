// --- TAB PIVOT DATA ĐÃ LÀM ---
let staffTotalActiveDaysMap = {};
let staffFilteredActiveDaysMap = {};

// Danh sách nhân sự mặc định từ Sheet 'Chi tiết công MN (Tỉnh & HCM)'!B524:H541 (Từ ngày 01) phòng hờ mạng lỗi
const DEFAULT_ATTENDANCE_B502_O519 = [
    { 'Tên NS': '8458 - Đặng Duy Khương - Customer Success - CTO', 'Mã NV': 'CT00464', 'T công': 7.0, _isFallback: true },
    { 'Tên NS': '8466 - Lê Cao Minh Đức - Customer Success - CTO', 'Mã NV': 'CT00475', 'T công': 7.5, _isFallback: true },
    { 'Tên NS': '8470 - Lương Trọng Đạo - Customer Success - CTO', 'Mã NV': 'CT00474', 'T công': 6.5, _isFallback: true },
    { 'Tên NS': '8460 - Lê Minh Hiển - Customer Success - CTO', 'Mã NV': 'CT00470', 'T công': 7.0, _isFallback: true },
    { 'Tên NS': '8461 - Trịnh Đức Phong - Customer Success - LĐG', 'Mã NV': 'LĐ00144', 'T công': 7.0, _isFallback: true },
    { 'Tên NS': '8489 - Nguyễn Hà Anh Vũ - Customer Success - LĐG', 'Mã NV': 'LĐ00158', 'T công': 6.0, _isFallback: true },
    { 'Tên NS': '8178 - Phan Ngọc Nguyên - Customer Success - BĐH', 'Mã NV': 'ĐN00286', 'T công': 6.0, _isFallback: true },
    { 'Tên NS': '8469 - Nguyễn Hưng Hải - Customer Success - GLI', 'Mã NV': 'GL00146', 'T công': 6.5, _isFallback: true },
    { 'Tên NS': '8484 - Trần Thanh Nam - Customer Success - VTU', 'Mã NV': 'VT00157', 'T công': 5.0, _isFallback: true },
    { 'Tên NS': '8409 - Trương Hải Hà - Customer Success - DLK', 'Mã NV': 'BMT00187', 'T công': 0.0, _isFallback: true },
    { 'Tên NS': '8467 - Nguyễn Thành Đạt - Customer Success', 'Mã NV': 'SG02817', 'T công': 5.5, _isFallback: true },
    { 'Tên NS': '8440 - Doãn Việt Tùng - Customer Success - SGN', 'Mã NV': 'SG02390', 'T công': 7.0, _isFallback: true },
    { 'Tên NS': '8447 - Võ Khánh Duy - Customer Success - SGN', 'Mã NV': 'SG02388', 'T công': 7.0, _isFallback: true },
    { 'Tên NS': '8437 - Nguyễn Đoàn Hưng Phát - Customer Success - SGN', 'Mã NV': 'SG02379', 'T công': 4.5, _isFallback: true },
    { 'Tên NS': '8231 - Thượng Thái Hiếu - Customer Success - SGN', 'Mã NV': 'SG01485', 'T công': 7.0, _isFallback: true },
    { 'Tên NS': '8448 - Nguyễn Đỗ Nhật Minh - Customer Success', 'Mã NV': 'SG02818', 'T công': 6.5, _isFallback: true },
    { 'Tên NS': '8462 - Nguyễn Hoàng Khang - Customer Success', 'Mã NV': 'SG02829', 'T công': 7.0, _isFallback: true }
];

function isValidNovNgayCongList(list) {
    return Array.isArray(list) && list.length > 0 && !list[0]?._isFallback && list[0]?._sourceRange === 'B524:H541';
}

async function fetchAttendanceDataForPivot() {
    // 1. Kiểm tra cacheData / sessionCache trước (chỉ dùng nếu là dữ liệu B524:H541 thật)
    if (isValidNovNgayCongList(cacheData['ngaycong'])) {
        return cacheData['ngaycong'];
    }
    if (typeof getFromSessionCache === 'function') {
        const sCached = getFromSessionCache('ngaycong');
        if (isValidNovNgayCongList(sCached)) {
            return sCached;
        }
    }

    // 2. Lấy trực tiếp bảng ngày công từ ngày 01 (B524:H541) qua Google Sheets API v4
    if (typeof fetchSheetDataDirect === 'function') {
        try {
            const list = await fetchSheetDataDirect('ngaycong');
            if (Array.isArray(list) && list.length > 0) {
                return list;
            }
        } catch (e) {
            console.warn("Direct Sheets API B524:H541 fetch warning:", e);
        }
    }

    // 3. Trả về danh sách mặc định B524:H541 phòng hờ mất kết nối mạng hoàn toàn
    return DEFAULT_ATTENDANCE_B502_O519;
}

async function fetchPivotDaLamData() {
    const loadingEl = document.getElementById('loading');
    if (loadingEl) {
        loadingEl.style.display = 'block';
        loadingEl.innerText = "⏳ Đang đọc trực tiếp Dữ liệu Đã làm (dataCongMNTinh) và Ngày công từ Google Sheets...";
    }

    try {
        const [rawHieuSuat, attendanceData] = await Promise.all([
            fetchSheetDataDirect('hieusuat'),
            fetchAttendanceDataForPivot()
        ]);

        if (loadingEl) loadingEl.style.display = 'none';

        const cleanHieuSuat = typeof isValidHieuSuatRow === 'function'
            ? (rawHieuSuat || []).filter(isValidHieuSuatRow)
            : (rawHieuSuat || []);
        cacheData['hieusuat'] = cleanHieuSuat;
        if (typeof saveToSessionCache === 'function') saveToSessionCache('hieusuat', cleanHieuSuat);

        if (attendanceData && Array.isArray(attendanceData) && attendanceData.length > 0) {
            cacheData['ngaycong'] = attendanceData;
            if (typeof saveToSessionCache === 'function' && !attendanceData[0]?._isFallback) {
                saveToSessionCache('ngaycong', attendanceData);
            }
        } else if (!cacheData['ngaycong'] || cacheData['ngaycong'].length === 0) {
            cacheData['ngaycong'] = DEFAULT_ATTENDANCE_B502_O519;
        }

        onPivotDaLamDataLoaded(cacheData['hieusuat']);
    } catch (error) {
        if (loadingEl) loadingEl.innerText = "❌ Không thể đọc Google Sheets: " + (error.message || error);
        console.error("fetchPivotDaLamData error:", error);
    }
}

function onPivotDaLamDataLoaded(rawInputData) {
    const data = typeof isValidHieuSuatRow === 'function' ? (rawInputData || []).filter(isValidHieuSuatRow) : (rawInputData || []);
    cacheData['hieusuat'] = data;
    if (cacheData['ngaycong'] && Array.isArray(cacheData['ngaycong'])) {
        cacheData['ngaycong'] = typeof normalizeNgayCongData === 'function' ? normalizeNgayCongData(cacheData['ngaycong']) : cacheData['ngaycong'];
    }
    let cleanedData = data.map(row => {
        let newRow = {...row};
        if (newRow['Người xử lý']) {
            let parts = String(newRow['Người xử lý']).split('-');
            if (parts.length >= 2) {
                newRow['Người xử lý'] = parts[1].trim();
            }
        }
        if (newRow['Người tạo']) {
            let parts = String(newRow['Người tạo']).split('-');
            if (parts.length >= 2) {
                newRow['Người tạo'] = parts[1].trim();
            }
        }
        return newRow;
    });
    
    pivotDaLamRawData = cleanedData;
    
    if (cleanedData.length > 0) {
        const updateKey = typeof getUpdateTimestamp === 'function' ? getUpdateTimestamp(cleanedData) : Object.keys(cleanedData[0]).find(k => k.toUpperCase().includes("UPDATE"));
        if (updateKey) {
            window.lastUpdateTimestamp = updateKey;
            document.getElementById('lastUpdated').innerText = '🕒 ' + updateKey;
        } else if (window.lastUpdateTimestamp) {
            document.getElementById('lastUpdated').innerText = '🕒 ' + window.lastUpdateTimestamp;
        }
    }
    
    if (pivotDaLamRows.length === 0 && pivotDaLamCols.length === 0 && pivotDaLamVals.length === 0) {
        pivotDaLamRows = ['Người xử lý'];
        pivotDaLamCols = ['Ngày checkin'];
        pivotDaLamVals = ['Retailer ID'];
        const aggrSelect = document.getElementById('pivotDaLamAggrType');
        if (aggrSelect) aggrSelect.value = 'count';
    }
    
    updateDropZonesUIPivotDaLam();
    setupFiltersPivotDaLam(pivotDaLamRawData);
    applyFiltersPivotDaLam();

    if (typeof currentTab !== 'undefined' && currentTab === 'leader') {
        if (typeof initLeaderTab === 'function') initLeaderTab();
    }

    if (typeof ensureDailyChamCongRecords === 'function') {
        ensureDailyChamCongRecords().then(() => {
            const { fromDayVal, toDayVal } = (typeof getSelectedDateRange === 'function') ? getSelectedDateRange() : { fromDayVal: '', toDayVal: '' };
            if (fromDayVal || toDayVal) {
                const dataset = pivotDaLamFilteredData || pivotDaLamRawData || [];
                const updatedSummary = renderSummaryPerformanceTable(dataset);
                renderPivotDaLamCharts(updatedSummary);
            }
        }).catch(() => {});
    }

    // Đồng bộ lại HIEUSUAT_ACTIVE_PERIOD nếu dữ liệu đọc từ cache
    if (!window.HIEUSUAT_ACTIVE_PERIOD && Array.isArray(data) && data.length > 0) {
        let latestYM = 0;
        let minIso = '';
        let maxIso = '';
        data.forEach(r => {
            const rawDt = r['Thời gian checkin'] || r['Thời gian tạo'];
            const dt = typeof parseSheetDateTime === 'function' ? parseSheetDateTime(rawDt) : null;
            if (!dt) return;
            const ym = dt.year * 100 + dt.month;
            if (ym > latestYM) latestYM = ym;
            const ymd = `${dt.year}-${String(dt.month).padStart(2, '0')}-${String(dt.day).padStart(2, '0')}`;
            if (!minIso || ymd < minIso) minIso = ymd;
            if (!maxIso || ymd > maxIso) maxIso = ymd;
        });
        if (latestYM > 0) {
            window.HIEUSUAT_ACTIVE_PERIOD = {
                ym: latestYM,
                year: Math.floor(latestYM / 100),
                month: latestYM % 100,
                minDate: minIso,
                maxDate: maxIso
            };
        }
    }

    // Nếu tab ngaycong trước đó load theo tháng khác với HIEUSUAT_ACTIVE_PERIOD thì đồng bộ lại ngay
    if (window.HIEUSUAT_ACTIVE_PERIOD && window.CHAMCONG_CYCLE_SUMMARY_META) {
        const meta = window.CHAMCONG_CYCLE_SUMMARY_META;
        if (meta.targetMonth !== window.HIEUSUAT_ACTIVE_PERIOD.month || meta.targetYear !== window.HIEUSUAT_ACTIVE_PERIOD.year) {
            if (typeof fetchSheetDataDirect === 'function') {
                fetchSheetDataDirect('ngaycong').then(freshNC => {
                    if (Array.isArray(freshNC) && freshNC.length > 0) {
                        cacheData['ngaycong'] = freshNC;
                        if (typeof saveToSessionCache === 'function') saveToSessionCache('ngaycong', freshNC);
                        const dataset = pivotDaLamFilteredData || pivotDaLamRawData || [];
                        const updatedSummary = renderSummaryPerformanceTable(dataset);
                        renderPivotDaLamCharts(updatedSummary);
                    }
                }).catch(() => {});
            }
        }
    }
}

function renderPivotDaLamFields() {
    if (!pivotDaLamRawData || pivotDaLamRawData.length === 0) return;
    
    const fieldsContainer = document.getElementById('pivotDaLamFieldsList');
    if (!fieldsContainer) return;
    fieldsContainer.innerHTML = '';
    
    const allFields = Object.keys(pivotDaLamRawData[0]).filter(f => typeof isUpdateKey === 'function' ? !isUpdateKey(f) : !f.toUpperCase().includes('UPDATE'));
    
    allFields.forEach(field => {
        const isRow = pivotDaLamRows.includes(field);
        const isCol = pivotDaLamCols.includes(field);
        
        const card = document.createElement('div');
        card.className = 'pivot-field-card';
        card.setAttribute('draggable', 'true');
        card.dataset.field = field;
        
        card.addEventListener('dragstart', handleDragStartPivotDaLam);
        
        card.innerHTML = `
            <span>☰ ${field}</span>
            <div class="pivot-field-actions">
                <button class="btn-field-add" onclick="toggleFieldQuickPivotDaLam('${field.replace(/'/g, "\\'")}', 'row')">${isRow ? '✕ H' : '+H'}</button>
                <button class="btn-field-add" onclick="toggleFieldQuickPivotDaLam('${field.replace(/'/g, "\\'")}', 'col')">${isCol ? '✕ C' : '+C'}</button>
            </div>
        `;
        fieldsContainer.appendChild(card);
    });
}

function handleDragStartPivotDaLam(e) {
    dragSrcFieldPivotDaLam = e.target.dataset.field || e.target.closest('.pivot-field-card').dataset.field;
    e.dataTransfer.setData('text/plain', dragSrcFieldPivotDaLam);
    e.dataTransfer.effectAllowed = 'move';
}

function handleDropPivotDaLam(e, targetZone) {
    e.preventDefault();
    const zone = e.target.closest('.pivot-dropzone');
    if (zone) zone.classList.remove('drag-over');
    
    const field = e.dataTransfer.getData('text/plain') || dragSrcFieldPivotDaLam;
    if (!field) return;
    
    pivotDaLamRows = pivotDaLamRows.filter(f => f !== field);
    pivotDaLamCols = pivotDaLamCols.filter(f => f !== field);
    pivotDaLamVals = pivotDaLamVals.filter(f => f !== field);
    
    if (targetZone === 'row') {
        if (!pivotDaLamRows.includes(field)) pivotDaLamRows.push(field);
    } else if (targetZone === 'col') {
        if (!pivotDaLamCols.includes(field)) pivotDaLamCols.push(field);
    } else if (targetZone === 'val') {
        pivotDaLamVals = [field];
    }
    
    updateDropZonesUIPivotDaLam();
    calculatePivotDaLam();
}

function removeFieldFromPivotDaLamZone(field, zone) {
    if (zone === 'row') {
        pivotDaLamRows = pivotDaLamRows.filter(f => f !== field);
    } else if (zone === 'col') {
        pivotDaLamCols = pivotDaLamCols.filter(f => f !== field);
    } else if (zone === 'val') {
        pivotDaLamVals = [];
    }
    updateDropZonesUIPivotDaLam();
    calculatePivotDaLam();
}

function toggleFieldQuickPivotDaLam(field, targetZone) {
    if (targetZone === 'row') {
        const idx = pivotDaLamRows.indexOf(field);
        if (idx > -1) {
            pivotDaLamRows.splice(idx, 1);
        } else {
            pivotDaLamCols = pivotDaLamCols.filter(f => f !== field);
            pivotDaLamRows.push(field);
        }
    } else if (targetZone === 'col') {
        const idx = pivotDaLamCols.indexOf(field);
        if (idx > -1) {
            pivotDaLamCols.splice(idx, 1);
        } else {
            pivotDaLamRows = pivotDaLamRows.filter(f => f !== field);
            pivotDaLamCols.push(field);
        }
    }
    updateDropZonesUIPivotDaLam();
    calculatePivotDaLam();
}

function updateDropZonesUIPivotDaLam() {
    const rowZone = document.getElementById('rowDropZonePivotDaLam');
    if (rowZone) renderZoneItemsPivotDaLam(rowZone, pivotDaLamRows, 'row', 'Kéo trường làm hàng dọc ở đây');
    
    const colZone = document.getElementById('colDropZonePivotDaLam');
    if (colZone) renderZoneItemsPivotDaLam(colZone, pivotDaLamCols, 'col', 'Kéo trường làm cột ngang ở đây');
    
    const valZone = document.getElementById('valDropZonePivotDaLam');
    if (valZone) renderZoneItemsPivotDaLam(valZone, pivotDaLamVals, 'val', 'Kéo trường tính toán ở đây');
    
    renderPivotDaLamFields();
}

function renderZoneItemsPivotDaLam(zoneElement, itemsArray, zoneName, placeholder) {
    if (itemsArray.length === 0) {
        zoneElement.innerHTML = `<div class="placeholder-text">${placeholder}</div>`;
        return;
    }
    
    zoneElement.innerHTML = '';
    itemsArray.forEach(item => {
        const badge = document.createElement('div');
        badge.className = 'pivot-dropped-item';
        badge.innerHTML = `
            <span>${item}</span>
            <button class="remove-btn" onclick="removeFieldFromPivotDaLamZone('${item.replace(/'/g, "\\'")}', '${zoneName}')">×</button>
        `;
        zoneElement.appendChild(badge);
    });
}

// Helper to format ISO dates to YYYY-MM-DD
function formatDateToYYYYMMDD(dateStrOrObj) {
    if (!dateStrOrObj) return "";
    const d = new Date(dateStrOrObj);
    if (isNaN(d.getTime())) return "";
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

// Helper to format YYYY-MM-DD to DD/MM/YYYY
function formatYYYYMMDDtoDDMMYYYY(dateStr) {
    if (!dateStr) return "";
    const parts = dateStr.split('-');
    if (parts.length === 3) {
        return `${parts[2]}/${parts[1]}/${parts[0]}`;
    }
    return dateStr;
}

function setupFiltersPivotDaLam(data) {
    if (!data || data.length === 0) return;

    // 1. Nạp Nhan su checkboxes
    const staffs = [...new Set(data.map(item => item['Người xử lý']).filter(Boolean))].sort();
    const staffOptions = document.getElementById('staffFilterPivotDaLamOptions');
    if (staffOptions) {
        staffOptions.innerHTML = `
            <div class="multiselect-option select-all-option">
                <input type="checkbox" id="staff_opt_all" onchange="toggleSelectAll('staffFilterPivotDaLamContainer', 'staffFilterPivotDaLamOptions', this, '👨‍💼 Nhân sự')">
                <label for="staff_opt_all" style="font-weight: bold; color: #3b82f6;">Chọn tất cả</label>
            </div>
            <div style="border-bottom: 1px solid #e2e8f0; margin: 4px 0; opacity: 0.5;"></div>
        `;
        staffs.forEach((s, idx) => {
            staffOptions.innerHTML += `
                <div class="multiselect-option">
                    <input type="checkbox" id="staff_opt_${idx}" value="${s}" onchange="onMultiselectCheckboxChange('staffFilterPivotDaLamContainer', 'staffFilterPivotDaLamOptions', 'staff_opt_all', '👨‍💼 Nhân sự')">
                    <label for="staff_opt_${idx}">${s}</label>
                </div>
            `;
        });
    }

    // 1b. Nạp Người tạo checkboxes
    const creators = [...new Set(data.map(item => item['Người tạo']).filter(Boolean))].sort();
    const creatorOptions = document.getElementById('creatorFilterPivotDaLamOptions');
    if (creatorOptions) {
        creatorOptions.innerHTML = `
            <div class="multiselect-option select-all-option">
                <input type="checkbox" id="creator_opt_all" onchange="toggleSelectAll('creatorFilterPivotDaLamContainer', 'creatorFilterPivotDaLamOptions', this, '✍️ Người tạo')">
                <label for="creator_opt_all" style="font-weight: bold; color: #3b82f6;">Chọn tất cả</label>
            </div>
            <div style="border-bottom: 1px solid #e2e8f0; margin: 4px 0; opacity: 0.5;"></div>
        `;
        creators.forEach((c, idx) => {
            creatorOptions.innerHTML += `
                <div class="multiselect-option">
                    <input type="checkbox" id="creator_opt_${idx}" value="${c}" onchange="onMultiselectCheckboxChange('creatorFilterPivotDaLamContainer', 'creatorFilterPivotDaLamOptions', 'creator_opt_all', '✍️ Người tạo')">
                    <label for="creator_opt_${idx}">${c}</label>
                </div>
            `;
        });
    }
    
    // 2. Nạp Nguồn data checkboxes
    const sources = [...new Set(data.map(item => item['Nguồn data']).filter(Boolean))].sort();
    const sourceOptions = document.getElementById('sourceFilterPivotDaLamOptions');
    if (sourceOptions) {
        sourceOptions.innerHTML = `
            <div class="multiselect-option select-all-option">
                <input type="checkbox" id="source_opt_all" onchange="toggleSelectAll('sourceFilterPivotDaLamContainer', 'sourceFilterPivotDaLamOptions', this, '🏢 Nguồn data')">
                <label for="source_opt_all" style="font-weight: bold; color: #3b82f6;">Chọn tất cả</label>
            </div>
            <div style="border-bottom: 1px solid #e2e8f0; margin: 4px 0; opacity: 0.5;"></div>
        `;
        sources.forEach((s, idx) => {
            sourceOptions.innerHTML += `
                <div class="multiselect-option">
                    <input type="checkbox" id="source_opt_${idx}" value="${s}" onchange="onMultiselectCheckboxChange('sourceFilterPivotDaLamContainer', 'sourceFilterPivotDaLamOptions', 'source_opt_all', '🏢 Nguồn data')">
                    <label for="source_opt_${idx}">${s}</label>
                </div>
            `;
        });
    }
    
    // Reset triggers text
    updateMultiselectTriggerText('staffFilterPivotDaLamContainer', 'staffFilterPivotDaLamOptions', '👨‍💼 Nhân sự');
    updateMultiselectTriggerText('creatorFilterPivotDaLamContainer', 'creatorFilterPivotDaLamOptions', '✍️ Người tạo');
    updateMultiselectTriggerText('sourceFilterPivotDaLamContainer', 'sourceFilterPivotDaLamOptions', '🏢 Nguồn data');
    updateMultiselectTriggerText('impactFilterPivotDaLamContainer', 'impactFilterPivotDaLamOptions', '✨ Impact');

    // 3. Nạp khoảng ngày cho Flatpickr Date Range Picker
    const dates = data.map(item => {
        const timeIn = item['Thời gian checkin'] || item['Giờ Chekcin'];
        if (!timeIn) return null;
        const d = new Date(timeIn);
        return isNaN(d.getTime()) ? null : d;
    }).filter(Boolean);

    if (dates.length > 0) {
        dates.sort((a, b) => a - b);
        const minDate = dates[0];
        const maxDate = dates[dates.length - 1];
        
        if (window.fpPivotDaLam) {
            window.fpPivotDaLam.set('minDate', minDate);
            window.fpPivotDaLam.set('maxDate', maxDate);
            window.fpPivotDaLam.clear();
        } else if (typeof flatpickr === 'function') {
            window.fpPivotDaLam = flatpickr("#dateRangeFilterPivotDaLam", {
                mode: "range",
                dateFormat: "Y-m-d",
                minDate: minDate,
                maxDate: maxDate,
                locale: {
                    rangeSeparator: ' to '
                },
                onChange: function(selectedDates, dateStr, instance) {
                    if (selectedDates.length === 0 || selectedDates.length === 2) {
                        applyFiltersPivotDaLam();
                    }
                }
            });
        } else {
            console.warn("Flatpickr is not loaded. Falling back to native range text parsing.");
            const input = document.getElementById('dateRangeFilterPivotDaLam');
            if (input) {
                input.removeAttribute('readonly');
                input.placeholder = "YYYY-MM-DD to YYYY-MM-DD";
                input.addEventListener('change', () => {
                    applyFiltersPivotDaLam();
                });
            }
        }
    } else {
        if (window.fpPivotDaLam) {
            window.fpPivotDaLam.clear();
        }
    }
}

function getSelectedDateRange() {
    const dateRangeVal = document.getElementById('dateRangeFilterPivotDaLam') ? document.getElementById('dateRangeFilterPivotDaLam').value : "";
    let fromDayVal = "";
    let toDayVal = "";
    if (dateRangeVal) {
        const parts = dateRangeVal.split(' to ');
        if (parts.length === 2) {
            fromDayVal = parts[0];
            toDayVal = parts[1];
        } else if (parts.length === 1 && parts[0]) {
            fromDayVal = parts[0];
            toDayVal = parts[0];
        }
    }
    return { fromDayVal, toDayVal };
}

function applyFiltersPivotDaLam() {
    if (!pivotDaLamRawData || pivotDaLamRawData.length === 0) return;
    
    const selectedStaffs = getSelectedMultiselectValues('staffFilterPivotDaLamOptions');
    const selectedCreators = getSelectedMultiselectValues('creatorFilterPivotDaLamOptions');
    const selectedSources = getSelectedMultiselectValues('sourceFilterPivotDaLamOptions');
    const selectedImpacts = getSelectedMultiselectValues('impactFilterPivotDaLamOptions');
    
    const { fromDayVal, toDayVal } = getSelectedDateRange();
    
    pivotDaLamFilteredData = pivotDaLamRawData.filter(row => {
        const matchStaff = selectedStaffs.length === 0 || selectedStaffs.includes(row['Người xử lý']);
        const matchCreator = selectedCreators.length === 0 || selectedCreators.includes(row['Người tạo']);
        const matchSource = selectedSources.length === 0 || selectedSources.includes(row['Nguồn data']);
        
        let matchImpact = true;
        if (selectedImpacts.length > 0) {
            const imp = String(Number(row['Impact']) || Number(row['impact']) || 0);
            matchImpact = selectedImpacts.includes(imp);
        }
        
        const rowDateStr = formatDateToYYYYMMDD(row['Thời gian checkin'] || row['Giờ Chekcin']);
        let matchDay = true;
        if (rowDateStr) {
            if (fromDayVal && rowDateStr < fromDayVal) matchDay = false;
            if (toDayVal && rowDateStr > toDayVal) matchDay = false;
        } else {
            // Hậu bị nếu không có dữ liệu trường checkin đầy đủ
            const dayNum = Number(row['Ngày checkin']);
            if (fromDayVal) {
                const fromDayNum = Number(fromDayVal.split('-')[2]);
                if (dayNum < fromDayNum) matchDay = false;
            }
            if (toDayVal) {
                const toDayNum = Number(toDayVal.split('-')[2]);
                if (dayNum > toDayNum) matchDay = false;
            }
        }
        
        return matchStaff && matchCreator && matchSource && matchImpact && matchDay;
    });
    
    // Populate active days maps for scaling workday count
    staffTotalActiveDaysMap = {};
    if (pivotDaLamRawData) {
        pivotDaLamRawData.forEach(row => {
            const staff = row['Người xử lý'];
            const day = row['Ngày checkin'];
            if (staff && day) {
                staffTotalActiveDaysMap[staff] = staffTotalActiveDaysMap[staff] || new Set();
                staffTotalActiveDaysMap[staff].add(day);
            }
        });
    }

    staffFilteredActiveDaysMap = {};
    if (pivotDaLamFilteredData) {
        pivotDaLamFilteredData.forEach(row => {
            const staff = row['Người xử lý'];
            const day = row['Ngày checkin'];
            if (staff && day) {
                staffFilteredActiveDaysMap[staff] = staffFilteredActiveDaysMap[staff] || new Set();
                staffFilteredActiveDaysMap[staff].add(day);
            }
        });
    }
    
    calculateKPIsPivotDaLam(pivotDaLamFilteredData);
    calculatePivotDaLam();
    const summaryData = renderSummaryPerformanceTable(pivotDaLamFilteredData);
    renderPivotDaLamCharts(summaryData);
}

function getSummaryAttendanceRow(staff) {
    const list = (cacheData['ngaycong'] && Array.isArray(cacheData['ngaycong']) && cacheData['ngaycong'].length > 0)
        ? cacheData['ngaycong']
        : (typeof DEFAULT_ATTENDANCE_B502_O519 !== 'undefined' ? DEFAULT_ATTENDANCE_B502_O519 : []);
    if (!list || list.length === 0) return null;
    const staffLower = String(staff || '').trim().toLowerCase();
    return list.find(row => {
        let name = String(row['Tên NS'] || row['Họ và tên'] || row['staff'] || '');
        const parts = name.split('-');
        if (parts.length >= 2) name = parts[1].trim();
        const nameLower = name.toLowerCase();
        return name === staff || nameLower.includes(staffLower) || staffLower.includes(nameLower);
    }) || null;
}

function getExactDailyWorkdayInRange(staff, fromDayVal, toDayVal) {
    const dailyRecords = (typeof getDailyChamCongRecordsSync === 'function') ? getDailyChamCongRecordsSync() : null;
    if (!Array.isArray(dailyRecords) || dailyRecords.length === 0) return null;
    const targetLower = extractCleanStaffNamePivot(staff).toLowerCase();
    if (!targetLower) return null;

    let matchedRows = 0;
    let totalCong = 0;
    dailyRecords.forEach(r => {
        const rName = String(r.cleanStaff || '').toLowerCase();
        if (!(rName === targetLower || rName.includes(targetLower) || targetLower.includes(rName))) return;
        if (!r.dateStr) return;
        if (fromDayVal && r.dateStr < fromDayVal) return;
        if (toDayVal && r.dateStr > toDayVal) return;
        matchedRows++;
        const st = String(r.status || '').trim().toUpperCase();
        if (st === 'X') totalCong += 1.0;
        else if (st === 'X/2' || st === 'XP' || st === 'XU') totalCong += 0.5;
    });
    return matchedRows > 0 ? totalCong : null;
}

// --- HELPER FUNCTIONS FOR CUSTOM MULTISELECT ---
function getEstimatedWorkday(staff) {
    const list = (cacheData['ngaycong'] && Array.isArray(cacheData['ngaycong']) && cacheData['ngaycong'].length > 0)
        ? cacheData['ngaycong']
        : (typeof DEFAULT_ATTENDANCE_B502_O519 !== 'undefined' ? DEFAULT_ATTENDANCE_B502_O519 : []);
    if (!list || list.length === 0) {
        return (staffFilteredActiveDaysMap[staff] && staffFilteredActiveDaysMap[staff].size) || 1;
    }
    
    const firstRow = list[0];
    const isDailyDetailedFormat = ('Chấm công' in firstRow) && ('Ngày' in firstRow) && ('Họ và tên' in firstRow || 'Tên NS' in firstRow);
    
    const { fromDayVal, toDayVal } = getSelectedDateRange();
    const start = fromDayVal ? Number(fromDayVal.split('-')[2]) : null;
    const end = toDayVal ? Number(toDayVal.split('-')[2]) : null;
    
    if (isDailyDetailedFormat) {
        // --- DETAILED DAILY ATTENDANCE FORMAT ---
        const staffRecords = list.filter(row => {
            let name = String(row['Họ và tên'] || row['Tên NS'] || '');
            let parts = name.split('-');
            if (parts.length >= 2) name = parts[1].trim();
            return name === staff || name.toLowerCase().includes(staff.toLowerCase()) || staff.toLowerCase().includes(name.toLowerCase());
        });
        
        let totalCong = 0;
        staffRecords.forEach(row => {
            const dayNum = Number(row['Ngày']);
            if (isNaN(dayNum)) return;
            
            if ((start === null && end === null) || (dayNum >= start && dayNum <= end)) {
                const status = String(row['Chấm công'] || '').trim().toUpperCase();
                if (status === 'X') {
                    totalCong += 1.0;
                } else if (status === 'X/2' || status === 'XP' || status === 'XU') {
                    totalCong += 0.5;
                }
            }
        });
        return totalCong > 0 ? totalCong : ((staffFilteredActiveDaysMap[staff] && staffFilteredActiveDaysMap[staff].size) || 0);
    } else {
        // --- SUMMARY FORMAT (B524:H541 - Từ ngày 01) ---
        const ncRow = getSummaryAttendanceRow(staff);
        const tCongOriginal = ncRow ? (Number(ncRow['T công']) || 0) : 0;
        
        // Nhân sự mới chưa có tên hoặc T công = 0 trên bảng chấm công thì giữ nguyên 0 (không tự suy diễn ngày công)
        if (!ncRow || tCongOriginal === 0) {
            return 0;
        }
        if (start === null && end === null) {
            return tCongOriginal;
        }

        // Khi lọc khoảng ngày cụ thể (vd 1 tuần): ưu tiên đếm chính xác từng ngày X / X/2 từ A2:L nếu đã tải xong
        const exactRangeCong = getExactDailyWorkdayInRange(staff, fromDayVal, toDayVal);
        if (exactRangeCong !== null) {
            return exactRangeCong;
        }
        
        const totalActiveDays = (staffTotalActiveDaysMap[staff] && staffTotalActiveDaysMap[staff].size) || 1;
        const filteredActiveDays = (staffFilteredActiveDaysMap[staff] && staffFilteredActiveDaysMap[staff].size) || 0;
        
        let tCongEstimated = filteredActiveDays * (tCongOriginal / totalActiveDays);
        
        if (start !== null && end !== null) {
            const numFilterDays = end - start + 1;
            tCongEstimated = Math.min(numFilterDays, tCongEstimated);
        }
        
        return tCongEstimated;
    }
}

function toggleMultiselect(containerId) {
    if (window.event) window.event.stopPropagation();
    const container = document.getElementById(containerId);
    if (!container) return;
    const optionsPanel = container.querySelector('.multiselect-options');
    
    // Close other multiselect options
    document.querySelectorAll('.multiselect-options').forEach(opt => {
        if (opt !== optionsPanel) opt.classList.add('hidden');
    });
    
    optionsPanel.classList.toggle('hidden');
}

function onMultiselectChange(containerId, optionsId, defaultLabel) {
    updateMultiselectTriggerText(containerId, optionsId, defaultLabel);
    applyFiltersPivotDaLam();
}

function toggleSelectAll(containerId, optionsId, selectAllCheckbox, defaultLabel) {
    const optionsPanel = document.getElementById(optionsId);
    if (!optionsPanel) return;
    const isChecked = selectAllCheckbox.checked;
    
    // Find all checkboxes in the panel EXCEPT the select-all checkbox itself
    const checkboxes = optionsPanel.querySelectorAll('input[type="checkbox"]');
    checkboxes.forEach(cb => {
        if (cb !== selectAllCheckbox) {
            cb.checked = isChecked;
        }
    });
    
    updateMultiselectTriggerText(containerId, optionsId, defaultLabel);
    applyFiltersPivotDaLam();
}

function onMultiselectCheckboxChange(containerId, optionsId, selectAllId, defaultLabel) {
    const optionsPanel = document.getElementById(optionsId);
    if (!optionsPanel) return;
    
    const selectAllCheckbox = document.getElementById(selectAllId);
    if (selectAllCheckbox) {
        // Find all checkboxes in the panel EXCEPT the select-all checkbox itself
        const checkboxes = Array.from(optionsPanel.querySelectorAll('input[type="checkbox"]')).filter(cb => cb.id !== selectAllId);
        const checkedCount = checkboxes.filter(cb => cb.checked).length;
        
        if (checkedCount === checkboxes.length) {
            selectAllCheckbox.checked = true;
            selectAllCheckbox.indeterminate = false;
        } else if (checkedCount === 0) {
            selectAllCheckbox.checked = false;
            selectAllCheckbox.indeterminate = false;
        } else {
            selectAllCheckbox.checked = false;
            selectAllCheckbox.indeterminate = true;
        }
    }
    
    updateMultiselectTriggerText(containerId, optionsId, defaultLabel);
    applyFiltersPivotDaLam();
}

function updateMultiselectTriggerText(containerId, optionsId, defaultLabel) {
    const container = document.getElementById(containerId);
    const optionsPanel = document.getElementById(optionsId);
    if (!container || !optionsPanel) return;
    
    const selectAllCheckbox = optionsPanel.querySelector('.select-all-option input[type="checkbox"]');
    const selectAllId = selectAllCheckbox ? selectAllCheckbox.id : null;
    
    const checkboxes = Array.from(optionsPanel.querySelectorAll('input[type="checkbox"]:checked'))
                            .filter(cb => cb.id !== selectAllId);
    const totalCount = optionsPanel.querySelectorAll('input[type="checkbox"]').length - (selectAllCheckbox ? 1 : 0);
    const triggerText = container.querySelector('.trigger-text');
    
    if (checkboxes.length === 0) {
        triggerText.innerText = defaultLabel;
    } else if (checkboxes.length === totalCount) {
        triggerText.innerText = defaultLabel;
    } else if (checkboxes.length === 1) {
        const label = optionsPanel.querySelector(`label[for="${checkboxes[0].id}"]`);
        triggerText.innerText = label ? label.innerText : defaultLabel;
    } else {
        triggerText.innerText = `${defaultLabel} (${checkboxes.length})`;
    }
}

function getSelectedMultiselectValues(optionsId) {
    const optionsPanel = document.getElementById(optionsId);
    if (!optionsPanel) return [];
    
    const selectAllCheckbox = optionsPanel.querySelector('.select-all-option input[type="checkbox"]');
    const selectAllId = selectAllCheckbox ? selectAllCheckbox.id : null;
    
    const checked = Array.from(optionsPanel.querySelectorAll('input[type="checkbox"]:checked'))
                         .filter(cb => cb.id !== selectAllId);
    return checked.map(cb => cb.value);
}

// Close dropdowns when clicking outside
window.addEventListener('click', function(e) {
    if (!e.target.closest('.custom-multiselect')) {
        document.querySelectorAll('.multiselect-options').forEach(opt => opt.classList.add('hidden'));
    }
});

function calculateKPIsPivotDaLam(data) {
    let totalVisits = data.length;
    let totalKM = 0;
    let totalHours = 0;
    
    data.forEach(row => {
        totalKM += Number(row['KM']) || 0;
        totalHours += Number(row['HourSP']) || 0;
    });
    
    const kpiTotalVisitsEl = document.getElementById('kpiTotalVisits');
    if (kpiTotalVisitsEl) kpiTotalVisitsEl.innerText = totalVisits.toLocaleString('vi-VN');
    
    let totalWorkdays = 0;
    const selectedStaffs = getSelectedMultiselectValues('staffFilterPivotDaLamOptions');
    const activeStaffs = selectedStaffs.length > 0 ? selectedStaffs : [...new Set(data.map(row => row['Người xử lý']).filter(Boolean))];
    
    activeStaffs.forEach(staff => {
        totalWorkdays += getEstimatedWorkday(staff);
    });
    
    const avgVisits = totalWorkdays > 0 ? (totalVisits / totalWorkdays) : 0;
    const avgVisitsText = avgVisits > 0 ? avgVisits.toLocaleString('vi-VN', { minimumFractionDigits: 0, maximumFractionDigits: 2 }) + " ca/ngày" : "-";
    const kpiAvgVisitsEl = document.getElementById('kpiAverageVisits');
    if (kpiAvgVisitsEl) kpiAvgVisitsEl.innerText = avgVisitsText;

    const avgHours = totalWorkdays > 0 ? (totalHours / totalWorkdays) : 0;
    const avgHoursText = avgHours > 0 ? avgHours.toLocaleString('vi-VN', { minimumFractionDigits: 0, maximumFractionDigits: 1 }) + " giờ" : "-";
    const kpiAvgHoursEl = document.getElementById('kpiAverageHours');
    if (kpiAvgHoursEl) kpiAvgHoursEl.innerText = avgHoursText;

    const avgKM = totalWorkdays > 0 ? (totalKM / totalWorkdays) : 0;
    const avgKMText = avgKM > 0 ? avgKM.toLocaleString('vi-VN', { minimumFractionDigits: 0, maximumFractionDigits: 2 }) + " km" : "-";
    const kpiAvgKMEl = document.getElementById('kpiAverageKM');
    if (kpiAvgKMEl) kpiAvgKMEl.innerText = avgKMText;
}

function calculatePivotDaLam() {
    if (!pivotDaLamRawData || pivotDaLamRawData.length === 0) return;
    
    const thead = document.getElementById('pivotDaLamTableHead');
    const tbody = document.getElementById('pivotDaLamTableBody');
    thead.innerHTML = '';
    tbody.innerHTML = '';
    
    if (pivotDaLamRows.length === 0 && pivotDaLamCols.length === 0) {
        thead.innerHTML = '<tr><th>Bảng Pivot</th></tr>';
        tbody.innerHTML = '<tr><td style="text-align: center; color: #64748b; font-style: italic; padding: 30px;">Chưa cấu hình Pivot Table. Hãy kéo/bấm chọn các trường dữ liệu ở cột bên trái.</td></tr>';
        document.getElementById('pivotDaLamInfo').innerText = '';
        return;
    }
    
    const aggrType = document.getElementById('pivotDaLamAggrType').value;
    const valField = pivotDaLamVals.length > 0 ? pivotDaLamVals[0] : null;
    
    const dataset = pivotDaLamFilteredData || pivotDaLamRawData;
    
    const rowKeysSet = new Set();
    const colKeysSet = new Set();
    
    dataset.forEach(row => {
        if (pivotDaLamRows.length > 0) {
            rowKeysSet.add(pivotDaLamRows.map(f => String(row[f] || '-')).join('|||'));
        }
        if (pivotDaLamCols.length > 0) {
            colKeysSet.add(pivotDaLamCols.map(f => String(row[f] || '-')).join('|||'));
        }
    });
    
    let rowKeysList = Array.from(rowKeysSet).sort(smartSort);
    let colKeysList = Array.from(colKeysSet).sort(smartSort);
    
    let actualRowKeys = pivotDaLamRows.length > 0 ? rowKeysList : ['Tất cả'];
    let actualColKeys = pivotDaLamCols.length > 0 ? colKeysList : ['Tổng'];
    
    const pivotTable = {};
    const rowTotals = {};
    const colTotals = {};
    let grandTotalObj = { val: 0, hour: 0 };
    
    dataset.forEach(row => {
        const rKey = pivotDaLamRows.length > 0 ? pivotDaLamRows.map(f => String(row[f] || '-')).join('|||') : 'Tất cả';
        const cKey = pivotDaLamCols.length > 0 ? pivotDaLamCols.map(f => String(row[f] || '-')).join('|||') : 'Tổng';
        
        let val = 1;
        if (valField) {
            val = Number(row[valField]);
            if (isNaN(val)) val = 0;
        }
        
        if (aggrType === 'count') {
            val = (valField && (row[valField] === undefined || row[valField] === null || row[valField] === "")) ? 0 : 1;
        }
        
        let hrVal = parseFloat(row['HourSP']);
        if (isNaN(hrVal)) hrVal = 0;
        
        pivotTable[rKey] = pivotTable[rKey] || {};
        if (!pivotTable[rKey][cKey]) {
            pivotTable[rKey][cKey] = { val: 0, hour: 0 };
        }
        pivotTable[rKey][cKey].val += val;
        pivotTable[rKey][cKey].hour += hrVal;
        
        if (!rowTotals[rKey]) {
            rowTotals[rKey] = { val: 0, hour: 0 };
        }
        rowTotals[rKey].val += val;
        rowTotals[rKey].hour += hrVal;
        
        if (!colTotals[cKey]) {
            colTotals[cKey] = { val: 0, hour: 0 };
        }
        colTotals[cKey].val += val;
        colTotals[cKey].hour += hrVal;
        
        grandTotalObj.val += val;
        grandTotalObj.hour += hrVal;
    });
    
    let headHTML = '<tr>';
    if (pivotDaLamRows.length > 0) {
        pivotDaLamRows.forEach(field => {
            headHTML += `<th style="text-align: left;">${field}</th>`;
        });
    } else {
        headHTML += `<th style="text-align: left;">Dữ liệu</th>`;
    }
    
    actualColKeys.forEach(colKey => {
        const labelParts = colKey.split('|||').map(p => {
            return (pivotDaLamCols.length === 1 && pivotDaLamCols[0] === 'Ngày checkin' && !isNaN(p)) ? `Ngày ${p}` : p;
        });
        const colLabel = labelParts.join(' - ');
        headHTML += `<th>${colLabel}</th>`;
    });
    
    if (pivotDaLamCols.length > 0) {
        headHTML += `<th>Tổng cộng</th>`;
    }
    
    const hasStaffRow = pivotDaLamRows.includes('Người xử lý');
    if (hasStaffRow) {
        headHTML += `<th>TB ca/Ngày công</th>`;
    }
    
    headHTML += '</tr>';
    thead.innerHTML = headHTML;
    
    let bodyHTML = '';
    
    // Workdays loaded from getEstimatedWorkday
    
    actualRowKeys.forEach(rowKey => {
        bodyHTML += '<tr>';
        
        if (pivotDaLamRows.length > 0) {
            const rowVals = rowKey.split('|||');
            rowVals.forEach(val => {
                bodyHTML += `<td class="row-label">${val}</td>`;
            });
        } else {
            bodyHTML += `<td class="row-label">Tất cả dữ liệu</td>`;
        }
        
        actualColKeys.forEach(colKey => {
            const cell = pivotTable[rowKey] && pivotTable[rowKey][colKey];
            let cellText = '';
            if (cell && cell.val > 0) {
                const hrText = cell.hour % 1 === 0 ? cell.hour : cell.hour.toFixed(1);
                cellText = `${cell.val} / <span style="color:#10b981;font-weight:600;">${hrText}</span>`;
            }
            bodyHTML += `<td class="pivot-val-cell" data-row="${rowKey.replace(/"/g, '&quot;')}" data-col="${colKey.replace(/"/g, '&quot;')}" onclick="showPivotDaLamCellDetails(this)">${cellText}</td>`;
        });
        
        const rTotal = rowTotals[rowKey];
        if (pivotDaLamCols.length > 0) {
            let rTotalText = '';
            if (rTotal && rTotal.val > 0) {
                const hrText = rTotal.hour % 1 === 0 ? rTotal.hour : rTotal.hour.toFixed(1);
                rTotalText = `${rTotal.val} / <span style="color:#10b981;font-weight:600;">${hrText}</span>`;
            }
            bodyHTML += `<td class="pivot-val-cell pivot-row-total-cell" data-row="${rowKey.replace(/"/g, '&quot;')}" data-col="Tổng" onclick="showPivotDaLamCellDetails(this)">${rTotalText}</td>`;
        }
        
        if (hasStaffRow) {
            const staffIdx = pivotDaLamRows.indexOf('Người xử lý');
            const staffName = rowKey.split('|||')[staffIdx];
            const tCong = getEstimatedWorkday(staffName);
            const avg = tCong > 0 ? (rTotal.val / tCong) : 0;
            bodyHTML += `<td style="font-weight: bold; color: #2563eb; font-variant-numeric: tabular-nums; text-align: center;">${avg > 0 ? formatNumber(avg) : '-'}</td>`;
        }
        
        bodyHTML += '</tr>';
    });
    
    let footerHTML = '<tr class="total-row">';
    const rowSpanCount = pivotDaLamRows.length > 0 ? pivotDaLamRows.length : 1;
    footerHTML += `<td colspan="${rowSpanCount}" style="text-align: left; font-weight: bold;">Grand Total</td>`;
    
    actualColKeys.forEach(colKey => {
        const cTotal = colTotals[colKey];
        let cTotalText = '';
        if (cTotal && cTotal.val > 0) {
            const hrText = cTotal.hour % 1 === 0 ? cTotal.hour : cTotal.hour.toFixed(1);
            cTotalText = `${cTotal.val} / <span style="color:#10b981;font-weight:600;">${hrText}</span>`;
        }
        footerHTML += `<td class="pivot-val-cell" data-row="Tất cả" data-col="${colKey.replace(/"/g, '&quot;')}" onclick="showPivotDaLamCellDetails(this)">${cTotalText}</td>`;
    });
    
    if (pivotDaLamCols.length > 0) {
        const hrText = grandTotalObj.hour % 1 === 0 ? grandTotalObj.hour : grandTotalObj.hour.toFixed(1);
        const gtText = `${grandTotalObj.val} / <span style="color:#10b981;font-weight:600;">${hrText}</span>`;
        footerHTML += `<td class="grand-total-cell" data-row="Tất cả" data-col="Tổng" onclick="showPivotDaLamCellDetails(this)">${gtText}</td>`;
    }
    
    if (hasStaffRow) {
        let totalCong = 0;
        actualRowKeys.forEach(rowKey => {
            const staffIdx = pivotDaLamRows.indexOf('Người xử lý');
            const staffName = rowKey.split('|||')[staffIdx];
            totalCong += getEstimatedWorkday(staffName);
        });
        const overallAvg = totalCong > 0 ? (grandTotalObj.val / totalCong) : 0;
        footerHTML += `<td style="font-weight: bold; color: #ef4444; font-variant-numeric: tabular-nums; text-align: center;">${overallAvg > 0 ? formatNumber(overallAvg) : '-'}</td>`;
    }
    
    footerHTML += '</tr>';
    tbody.innerHTML = bodyHTML + footerHTML;
    
    let valLabel = valField ? ` [${valField}]` : '';
    let typeLabel = aggrType === 'sum' ? 'Tổng' : 'Đếm';
    document.getElementById('pivotDaLamInfo').innerHTML = `Kết quả (${typeLabel}${valLabel}): ${formatNumber(grandTotalObj.val)} / <span style="color:#10b981;font-weight:600;">${grandTotalObj.hour.toFixed(1)} giờ</span>`;
}

function clearPivotDaLamSettings() {
    pivotDaLamRows = [];
    pivotDaLamCols = [];
    pivotDaLamVals = [];
    updateDropZonesUIPivotDaLam();
    
    document.getElementById('pivotDaLamTableHead').innerHTML = '<tr><th>Bảng Pivot</th></tr>';
    document.getElementById('pivotDaLamTableBody').innerHTML = '<tr><td style="text-align: center; color: #64748b; font-style: italic; padding: 30px;">Chưa cấu hình Pivot Table. Hãy kéo/bấm chọn các trường dữ liệu ở cột bên trái.</td></tr>';
    document.getElementById('pivotDaLamInfo').innerText = '';
}

function exportPivotDaLamToCSV() {
    const table = document.getElementById('pivotDaLamResultTable');
    if (!table || table.rows.length <= 1) {
        alert('Không có dữ liệu để xuất!');
        return;
    }
    
    let csvContent = '';
    for (let i = 0; i < table.rows.length; i++) {
        const row = table.rows[i];
        const rowData = [];
        for (let j = 0; j < row.cells.length; j++) {
            const cell = row.cells[j];
            let text = cell.innerText.replace(/"/g, '""');
            const colspan = cell.colSpan || 1;
            rowData.push(`"${text}"`);
            for(let k = 1; k < colspan; k++) {
                rowData.push('""');
            }
        }
        csvContent += rowData.join('\t') + '\r\n';
    }
    
    const buffer = new ArrayBuffer(csvContent.length * 2 + 2);
    const view = new DataView(buffer);
    view.setUint16(0, 0xFEFF, true); // BOM UTF-16LE
    for (let i = 0; i < csvContent.length; i++) {
        view.setUint16((i + 1) * 2, csvContent.charCodeAt(i), true);
    }
    
    const blob = new Blob([buffer], { type: 'text/csv;charset=utf-16le;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", "report_pivot_dalam_" + new Date().toISOString().slice(0,10) + ".csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}

function renderPivotDaLamCharts(summaryData) {
    if (!summaryData || summaryData.length === 0) return;
    
    // Sort summaryData descending for each chart
    const totalATCData = [...summaryData].sort((a, b) => b.totalATC - a.totalATC);
    const labelsATC = totalATCData.map(item => item.cleanName);
    const valuesATC = totalATCData.map(item => item.totalATC);
    
    const avgATCData = [...summaryData].sort((a, b) => b.avgATC - a.avgATC);
    const labelsAvgATC = avgATCData.map(item => item.cleanName);
    const valuesAvgATC = avgATCData.map(item => item.avgATC);
    
    const avgTimeData = [...summaryData].sort((a, b) => b.avgHourSP - a.avgHourSP);
    const labelsAvgTime = avgTimeData.map(item => item.cleanName);
    const valuesAvgTime = avgTimeData.map(item => item.avgHourSP);
    
    const isDark = document.documentElement.classList.contains('dark-theme');
    const textColor = isDark ? '#cbd5e1' : '#475569';
    const gridColor = isDark ? '#334155' : '#e2e8f0';
    
    // Inline plugin to draw numbers on top of bars
    const topLabelsPlugin = {
        id: 'topLabelsPlugin',
        afterDatasetsDraw(chart) {
            const { ctx } = chart;
            ctx.save();
            chart.data.datasets.forEach((dataset, i) => {
                const meta = chart.getDatasetMeta(i);
                meta.data.forEach((bar, index) => {
                    const val = dataset.data[index];
                    if (val === 0) return; // don't draw 0
                    
                    let text = val;
                    if (typeof val === 'number') {
                        if (Number.isInteger(val)) {
                            text = val.toLocaleString('vi-VN');
                        } else {
                            text = val.toLocaleString('vi-VN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
                        }
                    }
                    
                    ctx.fillStyle = isDark ? '#cbd5e1' : '#475569';
                    ctx.font = '600 11px Segoe UI, sans-serif';
                    ctx.textAlign = 'center';
                    ctx.textBaseline = 'bottom';
                    
                    // Positions
                    const x = bar.x;
                    const y = bar.y;
                    ctx.fillText(text, x, y - 4);
                });
            });
            ctx.restore();
        }
    };
    
    // 1. Chart Total ATC
    if (chartPivotDaLamTotalATCInstance) {
        chartPivotDaLamTotalATCInstance.destroy();
    }
    const ctxTotalATC = document.getElementById('chartPivotDaLamTotalATC').getContext('2d');
    chartPivotDaLamTotalATCInstance = new Chart(ctxTotalATC, {
        type: 'bar',
        data: {
            labels: labelsATC,
            datasets: [{
                label: 'Tổng ATC',
                data: valuesATC,
                backgroundColor: 'rgba(59, 130, 246, 0.75)',
                borderColor: '#3b82f6',
                borderWidth: 1,
                borderRadius: 6
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false }
            },
            scales: {
                x: {
                    grid: { color: gridColor },
                    ticks: { color: textColor, font: { family: 'Segoe UI' } }
                },
                y: {
                    grace: '10%', // Adds padding at the top of Y axis to prevent label clipping
                    grid: { color: gridColor },
                    ticks: { color: textColor, font: { family: 'Segoe UI' } }
                }
            }
        },
        plugins: [topLabelsPlugin]
    });
    
    // 2. Chart Avg ATC / Day
    if (chartPivotDaLamAvgATCDayInstance) {
        chartPivotDaLamAvgATCDayInstance.destroy();
    }
    const ctxAvgATC = document.getElementById('chartPivotDaLamAvgATCDay').getContext('2d');
    chartPivotDaLamAvgATCDayInstance = new Chart(ctxAvgATC, {
        type: 'bar',
        data: {
            labels: labelsAvgATC,
            datasets: [{
                label: 'TB ATC / Ngày',
                data: valuesAvgATC,
                backgroundColor: 'rgba(22, 163, 74, 0.75)',
                borderColor: '#16a34a',
                borderWidth: 1,
                borderRadius: 6
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false }
            },
            scales: {
                x: {
                    grid: { color: gridColor },
                    ticks: { color: textColor, font: { family: 'Segoe UI' } }
                },
                y: {
                    grace: '10%', // Adds padding at the top of Y axis
                    grid: { color: gridColor },
                    ticks: { color: textColor, font: { family: 'Segoe UI' } }
                }
            }
        },
        plugins: [topLabelsPlugin]
    });
    
    // 3. Chart Avg Time / Day
    if (chartPivotDaLamAvgTimeDayInstance) {
        chartPivotDaLamAvgTimeDayInstance.destroy();
    }
    const ctxAvgTime = document.getElementById('chartPivotDaLamAvgTimeDay').getContext('2d');
    chartPivotDaLamAvgTimeDayInstance = new Chart(ctxAvgTime, {
        type: 'bar',
        data: {
            labels: labelsAvgTime,
            datasets: [{
                label: 'TB Time / Ngày (Giờ)',
                data: valuesAvgTime,
                backgroundColor: 'rgba(139, 92, 246, 0.75)',
                borderColor: '#8b5cf6',
                borderWidth: 1,
                borderRadius: 6
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false }
            },
            scales: {
                x: {
                    grid: { color: gridColor },
                    ticks: { color: textColor, font: { family: 'Segoe UI' } }
                },
                y: {
                    grace: '10%', // Adds padding at the top of Y axis
                    grid: { color: gridColor },
                    ticks: { color: textColor, font: { family: 'Segoe UI' } }
                }
            }
        },
        plugins: [topLabelsPlugin]
    });
}

function sortSummaryTable(columnKey) {
    if (summarySortColumn === columnKey) {
        summarySortDirection = summarySortDirection === 'asc' ? 'desc' : 'asc';
    } else {
        summarySortColumn = columnKey;
        if (columnKey === 'fullName' || columnKey === 'originalIndex') {
            summarySortDirection = 'asc';
        } else {
            summarySortDirection = 'desc';
        }
    }
    updateSortIndicators();
    const dataset = pivotDaLamFilteredData || pivotDaLamRawData || [];
    const summaryData = renderSummaryPerformanceTable(dataset);
    renderPivotDaLamCharts(summaryData);
}

function updateSortIndicators() {
    const columns = ['originalIndex', 'fullName', 'tCong', 'totalATC', 'totalImpact', 'totalKM', 'totalHourSP', 'avgATC', 'avgKM', 'avgHourSP'];
    columns.forEach(col => {
        const span = document.getElementById('sort_' + col);
        if (span) {
            if (summarySortColumn === col) {
                span.innerText = summarySortDirection === 'asc' ? ' ▲' : ' ▼';
                span.style.color = '#3b82f6';
            } else {
                span.innerText = '';
            }
        }
    });
}

function renderSummaryPerformanceTable(filteredData) {
    const tbody = document.getElementById('summaryPerformanceBody');
    if (!tbody) return;
    tbody.innerHTML = '';
    
    const selectedStaffs = getSelectedMultiselectValues('staffFilterPivotDaLamOptions');
    const staffMap = new Map();
    const ncList = (cacheData['ngaycong'] && Array.isArray(cacheData['ngaycong']) && cacheData['ngaycong'].length > 0)
        ? cacheData['ngaycong']
        : DEFAULT_ATTENDANCE_B502_O519;
    
    // 1. Thêm nhân sự từ danh sách ngày công (B524:H541 hoặc chấm công chi tiết)
    ncList.forEach((ncRow, idx) => {
        const rawName = String(ncRow['Tên NS'] || ncRow['Họ và tên'] || ncRow['staff'] || '').trim();
        if (!rawName || rawName === 'TỔNG CỘNG' || rawName === 'Tên NS') return;
        let clean = rawName;
        const parts = rawName.split('-');
        if (parts.length >= 2) clean = parts[1].trim();
        if (!staffMap.has(clean)) {
            if (selectedStaffs.length === 0 || selectedStaffs.includes(clean)) {
                staffMap.set(clean, {
                    fullName: rawName,
                    cleanName: clean,
                    ncRow: ncRow,
                    originalIndex: idx
                });
            }
        }
    });

    // 2. Bổ sung các nhân sự có phát sinh trong filteredData nếu chưa có trong danh sách ngày công
    (filteredData || []).forEach(row => {
        const rawName = String(row['Người xử lý'] || '').trim();
        if (!rawName) return;
        let clean = rawName;
        const parts = rawName.split('-');
        if (parts.length >= 2) clean = parts[1].trim();
        if (!staffMap.has(clean)) {
            if (selectedStaffs.length === 0 || selectedStaffs.includes(clean)) {
                staffMap.set(clean, {
                    fullName: rawName,
                    cleanName: clean,
                    ncRow: {},
                    originalIndex: staffMap.size
                });
            }
        }
    });

    const activeStaffList = Array.from(staffMap.values());
    if (activeStaffList.length === 0) {
        tbody.innerHTML = '<tr><td colspan="10" style="text-align:center; padding: 20px; font-style: italic; color: #64748b;">❌ Không tìm thấy nhân sự phù hợp</td></tr>';
        return [];
    }
    
    let rowsData = activeStaffList.map((item, idx) => {
        const ncRow = item.ncRow || {};
        const fullName = item.fullName || ncRow['Tên NS'] || '';
        let cleanName = item.cleanName || '';
        if (!cleanName && fullName) {
            let parts = fullName.split('-');
            cleanName = (parts.length >= 2) ? parts[1].trim() : fullName;
        }
        
        const tCong = getEstimatedWorkday(cleanName);
        const fullCycleCong = Number(ncRow['Công cả chu kỳ']) || 0;
        const prev26Cong = Number(ncRow['Công 26-31']) || 0;
        const staffRecords = filteredData.filter(row => row['Người xử lý'] === cleanName);
        
        const totalATC = staffRecords.length;
        let totalKM = 0;
        let totalHourSP = 0;
        let totalImpact = 0;
        
        staffRecords.forEach(row => {
            totalKM += Number(row['KM']) || 0;
            totalHourSP += Number(row['HourSP']) || 0;
            let imp = Number(row['Impact']) || Number(row['impact']) || 0;
            if (imp === 1) {
                totalImpact++;
            }
        });
        
        const avgATC = tCong > 0 ? (totalATC / tCong) : 0;
        const avgKM = tCong > 0 ? (totalKM / tCong) : 0;
        const avgHourSP = tCong > 0 ? (totalHourSP / tCong) : 0;
        
        return {
            fullName,
            cleanName,
            tCong,
            fullCycleCong,
            prev26Cong,
            totalATC,
            totalImpact,
            totalKM,
            totalHourSP,
            avgATC,
            avgKM,
            avgHourSP,
            originalIndex: idx
        };
    }).filter(r => r.tCong > 0 || r.totalATC > 0);
    
    // Đánh lại số thứ tự gốc sau khi loại bỏ nhân sự 0 công và 0 ca
    rowsData.forEach((r, i) => { r.originalIndex = i; });
    
    if (rowsData.length === 0) {
        tbody.innerHTML = '<tr><td colspan="10" style="text-align:center; padding: 20px; font-style: italic; color: #64748b;">❌ Không có nhân sự phát sinh dữ liệu trong khoảng thời gian này</td></tr>';
        return [];
    }
    
    if (summarySortColumn) {
        rowsData.sort((a, b) => {
            let valA = a[summarySortColumn];
            let valB = b[summarySortColumn];
            
            if (typeof valA === 'string') {
                valA = valA.toLowerCase();
                valB = valB.toLowerCase();
            }
            
            if (valA < valB) return summarySortDirection === 'asc' ? -1 : 1;
            if (valA > valB) return summarySortDirection === 'asc' ? 1 : -1;
            return a.originalIndex - b.originalIndex;
        });
    }
    
    // Helper to extract min2/max2 thresholds for cell-specific conditional formatting
    const getThresholds = (arr) => {
        if (arr.length === 0) return { min2: -999999, max2: 999999, minVal: 0, maxVal: 0 };
        const sorted = [...arr].sort((a, b) => a - b);
        const minVal = sorted[0];
        const maxVal = sorted[sorted.length - 1];
        if (maxVal === minVal) {
            return { min2: -999999, max2: 999999, minVal, maxVal };
        }
        const min2 = sorted.length >= 2 ? sorted[1] : sorted[0];
        const max2 = sorted.length >= 2 ? sorted[sorted.length - 2] : sorted[0];
        return { min2, max2, minVal, maxVal };
    };

    const validAvgRows = rowsData.filter(r => r.tCong > 0);
    const atcThresh = getThresholds(validAvgRows.map(r => r.avgATC));
    const kmThresh = getThresholds(validAvgRows.map(r => r.avgKM));
    const timeThresh = getThresholds(validAvgRows.map(r => r.avgHourSP));

    let html = '';
    let sumTotalATC = 0;
    let sumTotalImpact = 0;
    let sumTotalKM = 0;
    let sumTotalHourSP = 0;
    let sumAvgATC = 0;
    let sumAvgKM = 0;
    let sumAvgHourSP = 0;
    
    rowsData.forEach((row, idx) => {
        sumTotalATC += row.totalATC;
        sumTotalImpact += row.totalImpact;
        sumTotalKM += row.totalKM;
        sumTotalHourSP += row.totalHourSP;
        if (row.tCong > 0) {
            sumAvgATC += row.avgATC;
            sumAvgKM += row.avgKM;
            sumAvgHourSP += row.avgHourSP;
        }
        
        // Smart conditional formatting for each average column cell (chỉ tô ngưỡng cho NS đã có ngày công > 0)
        let atcClass = 'clickable-val-cell';
        if (row.tCong > 0 && atcThresh.maxVal > atcThresh.minVal) {
            if (row.avgATC >= atcThresh.max2) {
                atcClass += ' kpi-high-perf';
            } else if (row.avgATC <= atcThresh.min2) {
                atcClass += ' kpi-low-perf';
            }
        }

        let kmClass = 'clickable-val-cell';
        if (row.tCong > 0 && kmThresh.maxVal > kmThresh.minVal) {
            if (row.avgKM >= kmThresh.max2) {
                kmClass += ' kpi-fatigue-warn'; // Cảnh báo mệt mỏi khi đi chuyển nhiều
            } else if (row.avgKM <= kmThresh.min2) {
                kmClass += ' kpi-high-perf'; // Tiết kiệm di chuyển
            }
        }

        let timeClass = 'clickable-val-cell';
        if (row.tCong > 0 && timeThresh.maxVal > timeThresh.minVal) {
            if (row.avgHourSP >= timeThresh.max2) {
                timeClass += ' kpi-high-perf';
            } else if (row.avgHourSP <= timeThresh.min2) {
                timeClass += ' kpi-low-perf';
            }
        }

        const { fromDayVal, toDayVal } = (typeof getSelectedDateRange === 'function') ? getSelectedDateRange() : { fromDayVal: '', toDayVal: '' };
        const hasDateFilterActive = Boolean(fromDayVal || toDayVal);
        const tCongSubHtml = (!hasDateFilterActive && row.fullCycleCong > 0)
            ? `<div class="tcong-cycle-sub" title="Công cả chu kỳ lương (26→25): ${formatNumber(row.fullCycleCong)} công · Đã tách ${formatNumber(row.prev26Cong)} công (26–30 tháng trước)">Kỳ 26→25: ${formatNumber(row.fullCycleCong)}</div>`
            : '';

        html += '<tr>';
        html += `<td style="text-align: center; font-variant-numeric: tabular-nums;">${idx + 1}</td>`;
        html += `<td class="row-label clickable-cell" style="text-align: left; font-weight: 500; cursor: pointer;" onclick="showSummaryStaffDetails('${row.cleanName.replace(/'/g, "\\'")}', 'atc')">${row.cleanName}</td>`;
        html += `<td class="clickable-val-cell" style="text-align: center; font-variant-numeric: tabular-nums; cursor: pointer;" title="Bấm để xem chi tiết ngày công theo từng ngày" onclick="showSummaryStaffDetails('${row.cleanName.replace(/'/g, "\\'")}', 'atc')"><div>${formatNumber(row.tCong)}</div>${tCongSubHtml}</td>`;
        html += `<td class="clickable-val-cell" style="text-align: center; font-variant-numeric: tabular-nums; cursor: pointer;" onclick="showSummaryStaffDetails('${row.cleanName.replace(/'/g, "\\'")}', 'atc')">${formatNumber(row.totalATC)}</td>`;
        html += `<td class="clickable-val-cell" style="text-align: center; font-variant-numeric: tabular-nums; cursor: pointer;" onclick="showSummaryStaffDetails('${row.cleanName.replace(/'/g, "\\'")}', 'impact')">${formatNumber(row.totalImpact)}</td>`;
        html += `<td class="clickable-val-cell" style="text-align: center; font-variant-numeric: tabular-nums; cursor: pointer;" onclick="showSummaryStaffDetails('${row.cleanName.replace(/'/g, "\\'")}', 'km')">${formatNumber(row.totalKM)}</td>`;
        html += `<td class="clickable-val-cell" style="text-align: center; font-variant-numeric: tabular-nums; cursor: pointer;" onclick="showSummaryStaffDetails('${row.cleanName.replace(/'/g, "\\'")}', 'hours')">${formatNumber(row.totalHourSP)}</td>`;
        html += `<td class="${atcClass}" style="text-align: center; font-variant-numeric: tabular-nums; font-weight: 600; color: #2563eb; cursor: pointer;" onclick="showSummaryStaffDetails('${row.cleanName.replace(/'/g, "\\'")}', 'atc')">${row.avgATC.toLocaleString('vi-VN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>`;
        html += `<td class="${kmClass}" style="text-align: center; font-variant-numeric: tabular-nums; font-weight: 600; color: #16a34a; cursor: pointer;" onclick="showSummaryStaffDetails('${row.cleanName.replace(/'/g, "\\'")}', 'km')">${row.avgKM.toLocaleString('vi-VN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>`;
        html += `<td class="${timeClass}" style="text-align: center; font-variant-numeric: tabular-nums; font-weight: 600; color: #8b5cf6; cursor: pointer;" onclick="showSummaryStaffDetails('${row.cleanName.replace(/'/g, "\\'")}', 'hours')">${row.avgHourSP.toLocaleString('vi-VN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>`;
        html += '</tr>';
    });
    
    const N = rowsData.length;
    const validN = validAvgRows.length;
    const avgTotalATC = N > 0 ? (sumTotalATC / N) : 0;
    const avgTotalImpact = N > 0 ? (sumTotalImpact / N) : 0;
    const avgTotalKM = N > 0 ? (sumTotalKM / N) : 0;
    const avgTotalHourSP = N > 0 ? (sumTotalHourSP / N) : 0;
    const avgAvgATC = validN > 0 ? (sumAvgATC / validN) : 0;
    const avgAvgKM = validN > 0 ? (sumAvgKM / validN) : 0;
    const avgAvgHourSP = validN > 0 ? (sumAvgHourSP / validN) : 0;
    
    html += '<tr class="total-row">';
    html += '<td></td>';
    html += '<td style="text-align: left; font-weight: bold;">Trung bình</td>';
    html += '<td></td>';
    html += `<td style="text-align: center; font-variant-numeric: tabular-nums; font-weight: bold;">${avgTotalATC.toLocaleString('vi-VN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>`;
    html += `<td style="text-align: center; font-variant-numeric: tabular-nums; font-weight: bold;">${avgTotalImpact.toLocaleString('vi-VN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>`;
    html += `<td style="text-align: center; font-variant-numeric: tabular-nums; font-weight: bold;">${avgTotalKM.toLocaleString('vi-VN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>`;
    html += `<td style="text-align: center; font-variant-numeric: tabular-nums; font-weight: bold;">${avgTotalHourSP.toLocaleString('vi-VN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>`;
    html += `<td style="text-align: center; font-variant-numeric: tabular-nums; font-weight: bold; color: #ef4444;">${avgAvgATC.toLocaleString('vi-VN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>`;
    html += `<td style="text-align: center; font-variant-numeric: tabular-nums; font-weight: bold; color: #ef4444;">${avgAvgKM.toLocaleString('vi-VN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>`;
    html += `<td style="text-align: center; font-variant-numeric: tabular-nums; font-weight: bold; color: #ef4444;">${avgAvgHourSP.toLocaleString('vi-VN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>`;
    html += '</tr>';
    
    tbody.innerHTML = html;
    window.lastSummaryPerformanceData = rowsData;
    if (typeof updatePivotDaLamPeriodBadge === 'function') {
        updatePivotDaLamPeriodBadge();
    }
    return rowsData;
}

function formatShortVNDate(isoStr) {
    if (!isoStr || !isoStr.includes('-')) return isoStr || '';
    const p = isoStr.split('-');
    return `${p[2]}/${p[1]}`;
}

function updatePivotDaLamPeriodBadge() {
    const badge = document.getElementById('pivotDaLamPeriodBadge');
    if (!badge) return;
    const { fromDayVal, toDayVal } = (typeof getSelectedDateRange === 'function') ? getSelectedDateRange() : { fromDayVal: '', toDayVal: '' };
    const period = window.HIEUSUAT_ACTIVE_PERIOD;
    const cycleMeta = window.CHAMCONG_CYCLE_SUMMARY_META;

    if (fromDayVal || toDayVal) {
        const rangeLabel = (fromDayVal && toDayVal)
            ? `${formatShortVNDate(fromDayVal)} → ${formatShortVNDate(toDayVal)}`
            : formatShortVNDate(fromDayVal || toDayVal);
        const hasDaily = Boolean(getDailyChamCongRecordsSync());
        badge.innerText = hasDaily
            ? `📅 Đang lọc ${rangeLabel} · Đếm công thực tế từng ngày (X / X/2)`
            : `📅 Đang lọc ${rangeLabel} · Đang tải công chi tiết từng ngày...`;
        return;
    }

    if (period && period.month && period.year) {
        const mStr = `${String(period.month).padStart(2, '0')}/${period.year}`;
        const prevMonth = period.month === 1 ? 12 : period.month - 1;
        const spanText = (period.minDate && period.maxDate)
            ? ` (${formatShortVNDate(period.minDate)} → ${formatShortVNDate(period.maxDate)})`
            : '';
        const ncList = (typeof cacheData !== 'undefined' && Array.isArray(cacheData['ngaycong'])) ? cacheData['ngaycong'] : [];
        const dualSheetName = (cycleMeta && cycleMeta.dualCycleSheet) || (ncList[0] && ncList[0]._dualCycleSheet);
        if (dualSheetName) {
            badge.innerText = `📅 Năng suất T${period.month}${spanText} · Công từ ${dualSheetName} (≤25 từ sheet cũ + 26–31) · Đối chiếu Kỳ 26→25`;
        } else if (cycleMeta && cycleMeta.mergedWithArchive) {
            badge.innerText = `🔗 Tháng ${mStr}${spanText} · Đã tự ghép công 01→25 (${cycleMeta.mergedWithArchive}) + 26→cuối tháng`;
        } else {
            badge.innerText = `📅 Năng suất T${period.month}${spanText} · Bỏ công 26–30/T${prevMonth} · Kèm đối chiếu Kỳ 26→25`;
        }
        return;
    }

    badge.innerText = '📅 Tính từ ngày 01 (đã trừ công 26-31 tháng trước) · Kèm đối chiếu Kỳ 26→25';
}

function escapePivotHtml(value) {
    return String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function extractCleanStaffNamePivot(rawName) {
    const s = String(rawName || '').trim();
    if (!s) return '';
    const parts = s.split('-');
    if (parts.length >= 2) {
        return parts[1].trim().replace(/\s+/g, ' ');
    }
    return s.replace(/\s+/g, ' ');
}

function getDailyChamCongStatusMeta(rawStatus) {
    const code = String(rawStatus || '').trim();
    const upper = code.toUpperCase();
    if (!upper) {
        return { code: '', cong: 0, label: '⏳ Chưa chấm', badgeClass: 'cong-badge-pending', hasValue: false };
    }
    if (upper === 'X') {
        return { code: 'X', cong: 1, label: '✅ X · 1 công', badgeClass: 'cong-badge-full', hasValue: true };
    }
    if (upper === 'X/2') {
        return { code: 'X/2', cong: 0.5, label: '🌓 X/2 · 0,5 công', badgeClass: 'cong-badge-half', hasValue: true };
    }
    if (upper === 'XP') {
        return { code: 'XP', cong: 0.5, label: '🌗 XP · 0,5 công', badgeClass: 'cong-badge-xp', hasValue: true };
    }
    if (upper === 'XU') {
        return { code: 'XU', cong: 0.5, label: '🌗 XU · 0,5 công', badgeClass: 'cong-badge-half', hasValue: true };
    }
    if (upper === 'OFF') {
        return { code: 'OFF', cong: 0, label: '🛌 OFF · 0 công', badgeClass: 'cong-badge-off', hasValue: true };
    }
    if (upper === 'P' || upper === 'P/2') {
        return { code: upper, cong: 0, label: `📝 ${upper} · 0 công`, badgeClass: 'cong-badge-leave', hasValue: true };
    }
    if (upper === 'L') {
        return { code: 'L', cong: 0, label: '🎉 L · 0 công', badgeClass: 'cong-badge-holiday', hasValue: true };
    }
    if (upper === 'KP') {
        return { code: 'KP', cong: 0, label: '⛔ KP · 0 công', badgeClass: 'cong-badge-absent', hasValue: true };
    }
    if (upper === 'U' || upper === 'U/2') {
        return { code: upper, cong: 0, label: `📌 ${upper} · 0 công`, badgeClass: 'cong-badge-off', hasValue: true };
    }
    return { code: upper, cong: 0, label: `${code} · 0 công`, badgeClass: 'cong-badge-custom', hasValue: true };
}

function resolveRowCalendarYearMonth(dayNum, cycleMeta, sourceType = 'active') {
    if (!cycleMeta || !cycleMeta.targetYear || !cycleMeta.targetMonth) {
        return { year: null, month: null, dateStr: '' };
    }
    let y = cycleMeta.targetYear;
    let m = cycleMeta.targetMonth;
    if (sourceType === 'archive' || cycleMeta.mode === 'current_month_cycle') {
        // Chu kỳ (prevMonth/26 -> targetMonth/25)
        if (dayNum >= 26) {
            y = cycleMeta.prevYear;
            m = cycleMeta.prevMonth;
        } else {
            y = cycleMeta.targetYear;
            m = cycleMeta.targetMonth;
        }
    } else if (cycleMeta.mode === 'rolled_next_cycle') {
        // Chu kỳ mới (targetMonth/26 -> nextMonth/25)
        if (dayNum >= 26) {
            y = cycleMeta.targetYear;
            m = cycleMeta.targetMonth;
        } else {
            y = cycleMeta.nextYear;
            m = cycleMeta.nextMonth;
        }
    }
    const dateStr = `${y}-${String(m).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
    return { year: y, month: m, dateStr };
}

function normalizeDailyChamCongRows(rawRows, cycleMeta = null, sourceType = 'active') {
    if (!Array.isArray(rawRows)) return [];
    const normalized = [];

    // Hỗ trợ nhận diện cột 'Chấm công' và 'Ghi Chú' linh hoạt theo header (kể cả tab lưu T11, T12...)
    let statusColIdx = 10;
    let noteColIdx = 11;
    let startIdx = 0;
    if (Array.isArray(rawRows[0])) {
        const headerLower = rawRows[0].map(c => String(c || '').trim().toLowerCase());
        const looksLikeHeader = headerLower.includes('họ và tên') || headerLower.includes('ngày') || headerLower.includes('thứ');
        if (looksLikeHeader) {
            startIdx = 1;
            const foundStatus = headerLower.findIndex(h => h === 'chấm công' || h.includes('chấm công'));
            const foundNote = headerLower.findIndex(h => h === 'ghi chú' || h.startsWith('ghi chú'));
            if (foundStatus !== -1) statusColIdx = foundStatus;
            if (foundNote !== -1) noteColIdx = foundNote;
        }
    }

    for (let i = startIdx; i < rawRows.length; i++) {
        const r = rawRows[i];
        if (!r) continue;
        let staffFull = '';
        let thu = '';
        let dayNum = NaN;
        let inTime = '';
        let outTime = '';
        let totalTime = '';
        let actCount = '';
        let status = '';
        let note = '';

        let cal = null;
        if (Array.isArray(r)) {
            staffFull = String(r[1] || '').trim();
            if (staffFull === 'Tên NS' || String(r[6] || '').trim().toUpperCase() === 'TỔNG OFF') break;
            const rawDay = String(r[4] || '').trim();
            if (rawDay.includes('.')) continue;
            thu = String(r[3] || '').trim();
            const fullDateMatch = rawDay.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
            if (fullDateMatch) {
                dayNum = Number(fullDateMatch[1]);
                const fMonth = Number(fullDateMatch[2]);
                const fYear = Number(fullDateMatch[3]);
                cal = {
                    year: fYear,
                    month: fMonth,
                    dateStr: `${fYear}-${String(fMonth).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`
                };
            } else {
                dayNum = Number(rawDay);
            }
            inTime = String(r[5] || '').trim();
            outTime = String(r[6] || '').trim();
            totalTime = String(r[7] || '').trim();
            actCount = String(r[8] || '').trim();
            status = String(r[statusColIdx] || '').trim();
            note = String(r[noteColIdx] || '').trim();
        } else if (typeof r === 'object') {
            if (r.cleanStaff && Number.isInteger(Number(r.dayNum)) && r.dateStr) {
                normalized.push(r);
                continue;
            }
            staffFull = String(r.staff || r['Họ và tên'] || r['Tên NS'] || '').trim();
            thu = String(r.thu || r['Thứ'] || '').trim();
            dayNum = Number(r.ngay !== undefined ? r.ngay : (r.dayNum !== undefined ? r.dayNum : r['Ngày']));
            inTime = String(r.inTime || r.in_time || r['In sớm nhất'] || '').trim();
            outTime = String(r.outTime || r.out_time || r['Out trễ nhất'] || '').trim();
            totalTime = String(r.totalTime || r.total_time || r['Tổng thời gian làm việc'] || '').trim();
            actCount = String(r.actCount || r.act_count || r['Số act đã làm'] || '').trim();
            status = String(r.status !== undefined ? r.status : (r.cham_cong !== undefined ? r.cham_cong : (r['Chấm công'] || ''))).trim();
            note = String(r.note !== undefined ? r.note : (r.ghi_chu !== undefined ? r.ghi_chu : (r['Ghi Chú'] || ''))).trim();
        }

        if (!staffFull || ['Tên NS', 'TỔNG CỘNG', 'STT', 'Họ và tên'].includes(staffFull)) continue;
        if (!Number.isInteger(dayNum) || dayNum < 1 || dayNum > 31) continue;

        if (!cal) cal = resolveRowCalendarYearMonth(dayNum, cycleMeta, sourceType);

        normalized.push({
            cleanStaff: extractCleanStaffNamePivot(staffFull),
            staffFull,
            thu,
            dayNum,
            year: cal.year,
            month: cal.month,
            dateStr: cal.dateStr,
            inTime,
            outTime,
            totalTime,
            actCount,
            status,
            note
        });
    }
    return normalized;
}

function getCurrentActivePeriodFallback() {
    if (window.HIEUSUAT_ACTIVE_PERIOD && window.HIEUSUAT_ACTIVE_PERIOD.year && window.HIEUSUAT_ACTIVE_PERIOD.month) {
        return window.HIEUSUAT_ACTIVE_PERIOD;
    }
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() + 1 };
}

function getDailyChamCongRecordsSync() {
    if (Array.isArray(window._pivotDailyChamCongRecords) && window._pivotDailyChamCongRecords.length > 0) {
        return window._pivotDailyChamCongRecords;
    }
    if (typeof getFromSessionCache === 'function') {
        const cached = getFromSessionCache('chamcong_daily_v2');
        if (Array.isArray(cached) && cached.length > 0 && cached[0]?.dateStr) {
            const normalized = normalizeDailyChamCongRows(cached);
            window._pivotDailyChamCongRecords = normalized;
            return normalized;
        }
    }
    if (Array.isArray(window.chamCongAllData) && window.chamCongAllData.length > 0) {
        const period = getCurrentActivePeriodFallback();
        const cycleKey = `${period.year}-${period.month}`;
        const cycleMeta = (window._chamCongCycleContextCache && window._chamCongCycleContextCache[cycleKey])
            ? window._chamCongCycleContextCache[cycleKey]
            : {
                mode: 'current_month_cycle',
                targetYear: period.year,
                targetMonth: period.month,
                prevYear: period.month === 1 ? period.year - 1 : period.year,
                prevMonth: period.month === 1 ? 12 : period.month - 1,
                nextYear: period.month === 12 ? period.year + 1 : period.year,
                nextMonth: period.month === 12 ? 1 : period.month + 1
            };
        return normalizeDailyChamCongRows(window.chamCongAllData, cycleMeta, 'active');
    }
    return null;
}

async function ensureDailyChamCongRecords() {
    const syncRecords = getDailyChamCongRecordsSync();
    if (syncRecords) return syncRecords;
    if (window._dailyChamCongFetchPromise) {
        return window._dailyChamCongFetchPromise;
    }

    window._dailyChamCongFetchPromise = (async () => {
        try {
            if (typeof getDirectAccessToken !== 'function') return null;
            const sId = typeof SPREADSHEET_ID !== 'undefined'
                ? SPREADSHEET_ID
                : (typeof CHAMCONG_SPREADSHEET_ID !== 'undefined' ? CHAMCONG_SPREADSHEET_ID : '1mEuMm3Pntsn3HenWQ33aNlRG50W9daVM5HjrV9pmxY8');
            const tSheet = typeof TARGET_SHEET !== 'undefined' ? TARGET_SHEET : 'Chi tiết công MN (Tỉnh & HCM)';
            const dualSheet = typeof DUAL_CYCLE_SHEET !== 'undefined' ? DUAL_CYCLE_SHEET : 'ChamCong_2ChuKy';
            const period = getCurrentActivePeriodFallback();
            const tabs = (typeof getSpreadsheetTabs === 'function')
                ? await getSpreadsheetTabs(sId).catch(() => [])
                : [];

            // Ưu tiên đọc Bảng 3 từ sheet 'ChamCong_2ChuKy' (có sẵn cột ngày DD/MM/YYYY đầy đủ & tự đồng bộ <=25/12 từ sheet cũ)
            const hasDualSheet = Array.isArray(tabs) && tabs.some(t => String(t).trim().toLowerCase() === dualSheet.toLowerCase());
            if (hasDualSheet && typeof fetchGoogleSheetValues === 'function') {
                try {
                    const [dcConfig, dcRows] = await Promise.all([
                        fetchGoogleSheetValues(sId, `'${dualSheet}'!C3:E3`),
                        fetchGoogleSheetValues(sId, `'${dualSheet}'!A51:L720`)
                    ]);
                    const c3Str = String((dcConfig[0] && dcConfig[0][0]) || '').trim();
                    const mStart = c3Str.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
                    if (mStart && Number(mStart[2]) === period.month && Number(mStart[3]) === period.year) {
                        const dcParsed = normalizeDailyChamCongRows(dcRows);
                        if (dcParsed.length > 0) {
                            window._pivotDailyChamCongRecords = dcParsed;
                            if (typeof saveToSessionCache === 'function') {
                                saveToSessionCache('chamcong_daily_v2', dcParsed);
                            }
                            return dcParsed;
                        }
                    }
                } catch (dcDailyErr) {
                    console.warn(`Read ${dualSheet}!A51:L720 warning, falling back:`, dcDailyErr);
                }
            }

            const cycleCtx = (typeof detectChamCongSheetContext === 'function')
                ? await detectChamCongSheetContext(period.year, period.month).catch(() => null)
                : null;

            const activeRows = typeof fetchGoogleSheetValues === 'function'
                ? await fetchGoogleSheetValues(sId, `'${tSheet}'!A1:N`)
                : await (async () => {
                    const token = await getDirectAccessToken();
                    const url = `https://sheets.googleapis.com/v4/spreadsheets/${sId}/values/'${encodeURIComponent(tSheet)}'!A1:N`;
                    const res = await fetch(url, { headers: { 'Authorization': `Bearer ${token}` } });
                    if (!res.ok) throw new Error(`Sheets API ${res.status}`);
                    const json = await res.json();
                    return json.values || [];
                })();

            let parsed = normalizeDailyChamCongRows(activeRows, cycleCtx, 'active');

            // Nếu đã sang chu kỳ lương mới (>= ngày 26) và có tab lưu T{month}, ghép thêm 01->25 từ tab lưu T{month}
            if (cycleCtx && cycleCtx.mode === 'rolled_next_cycle' && cycleCtx.archiveSheet && typeof fetchGoogleSheetValues === 'function') {
                try {
                    const archRows = await fetchGoogleSheetValues(sId, `'${cycleCtx.archiveSheet}'!A1:N`);
                    const archParsed = normalizeDailyChamCongRows(archRows, cycleCtx, 'archive');
                    const activeTargetEndDays = parsed.filter(r => r.month === cycleCtx.targetMonth && r.year === cycleCtx.targetYear);
                    const archTargetStartDays = archParsed.filter(r => r.month === cycleCtx.targetMonth && r.year === cycleCtx.targetYear);
                    const otherActiveDays = parsed.filter(r => !(r.month === cycleCtx.targetMonth && r.year === cycleCtx.targetYear));
                    parsed = [...archTargetStartDays, ...activeTargetEndDays, ...otherActiveDays];
                } catch (archErr) {
                    console.warn('Merge archived daily rows warning:', archErr);
                }
            }

            if (parsed.length > 0) {
                window._pivotDailyChamCongRecords = parsed;
                if (typeof saveToSessionCache === 'function') {
                    saveToSessionCache('chamcong_daily_v2', parsed);
                }
            }
            return parsed;
        } catch (err) {
            console.warn('ensureDailyChamCongRecords warning:', err);
            return null;
        } finally {
            window._dailyChamCongFetchPromise = null;
        }
    })();

    return window._dailyChamCongFetchPromise;
}

function lookupStaffDayAttendance(records, cleanStaffName, dayNum, targetYear = null, targetMonth = null) {
    if (!Array.isArray(records) || records.length === 0) return null;
    const targetLower = extractCleanStaffNamePivot(cleanStaffName).toLowerCase();
    const targetDay = Number(dayNum);
    if (!targetLower || !targetDay) return null;

    const matchMonthYear = (r) => {
        if (targetYear && targetMonth && r.year && r.month) {
            return r.year === Number(targetYear) && r.month === Number(targetMonth);
        }
        return true;
    };

    let row = records.find(r => r.dayNum === targetDay && matchMonthYear(r) && r.cleanStaff.toLowerCase() === targetLower);
    if (!row) {
        row = records.find(r => r.dayNum === targetDay && matchMonthYear(r) && (
            r.cleanStaff.toLowerCase().includes(targetLower) ||
            targetLower.includes(r.cleanStaff.toLowerCase())
        ));
    }
    if (!row) return null;

    return {
        ...row,
        meta: getDailyChamCongStatusMeta(row.status)
    };
}

function buildDailyAttendanceTooltip(att) {
    if (!att) return '';
    const parts = [];
    if (att.thu) parts.push(`${att.thu}, Ngày ${att.dayNum}`);
    if (att.inTime && att.outTime && !(att.inTime === '0:00' && att.outTime === '0:00')) {
        let clockStr = `Vào ${att.inTime} - Ra ${att.outTime}`;
        if (att.totalTime && att.totalTime !== '0:00') {
            clockStr += ` (${att.totalTime})`;
        }
        parts.push(clockStr);
    } else if (att.totalTime && att.totalTime !== '0:00') {
        parts.push(`Thời gian làm: ${att.totalTime}`);
    }
    if (att.note) {
        const cleanNote = att.note.replace(/\s+/g, ' ').trim();
        parts.push(`Ghi chú: ${cleanNote}`);
    }
    return parts.join(' · ');
}

function staffHasAnyAttendanceRow(records, cleanStaffName) {
    if (!Array.isArray(records) || records.length === 0) return false;
    const targetLower = extractCleanStaffNamePivot(cleanStaffName).toLowerCase();
    return records.some(r => r.cleanStaff.toLowerCase() === targetLower ||
        r.cleanStaff.toLowerCase().includes(targetLower) ||
        targetLower.includes(r.cleanStaff.toLowerCase()));
}

function showSummaryStaffDetails(staffName, metricType, existingRenderToken = null, fetchSettled = false) {
    const dataset = pivotDaLamFilteredData || pivotDaLamRawData;
    if (!dataset) return;
    
    let staffRecords = dataset.filter(row => row['Người xử lý'] === staffName);
    if (staffRecords.length === 0) return;

    let renderToken = existingRenderToken;
    if (!renderToken) {
        window._summaryModalRenderId = (window._summaryModalRenderId || 0) + 1;
        renderToken = window._summaryModalRenderId;
    } else if (window._summaryModalRenderId !== renderToken) {
        return;
    }
    
    const dailyData = {};
    staffRecords.forEach(row => {
        const day = Number(row['Ngày checkin']) || 0;
        if (!day) return;
        
        let val = 0;
        if (metricType === 'atc') {
            val = 1;
        } else if (metricType === 'impact') {
            let imp = Number(row['Impact']) || Number(row['impact']) || 0;
            val = imp === 1 ? 1 : 0;
        } else if (metricType === 'km') {
            val = Number(row['KM']) || 0;
        } else if (metricType === 'hours') {
            val = Number(row['HourSP']) || 0;
        }
        
        dailyData[day] = (dailyData[day] || 0) + val;
    });
    
    const sortedDays = Object.keys(dailyData).map(Number).sort((a, b) => a - b);
    
    let titleText = '';
    let unit = '';
    if (metricType === 'atc') {
        titleText = `Chi tiết Số ca hỗ trợ (ATC) theo ngày - ${staffName}`;
        unit = ' ca';
    } else if (metricType === 'impact') {
        titleText = `Chi tiết Số ca Impact theo ngày - ${staffName}`;
        unit = ' impact';
    } else if (metricType === 'km') {
        titleText = `Chi tiết Quãng đường di chuyển (KM) theo ngày - ${staffName}`;
        unit = ' km';
    } else if (metricType === 'hours') {
        titleText = `Chi tiết Thời gian hỗ trợ (Giờ SP) theo ngày - ${staffName}`;
        unit = ' giờ';
    }
    
    const titleEl = document.getElementById('pivotListModalTitle');
    if (titleEl) titleEl.innerText = titleText;
    
    const bodyEl = document.getElementById('pivotListModalBody');
    if (!bodyEl) return;
    const prevScrollTop = existingRenderToken ? bodyEl.scrollTop : 0;
    const frag = document.createDocumentFragment();

    const activePeriod = getCurrentActivePeriodFallback();
    const dailyRecords = getDailyChamCongRecordsSync();
    const isLoadingDaily = !dailyRecords && !fetchSettled;
    const hasStaffDailyRows = dailyRecords ? staffHasAnyAttendanceRow(dailyRecords, staffName) : false;
    
    let grandTotal = 0;
    let sumDailyCong = 0;
    let pendingCount = 0;
    let matchedDayCount = 0;
    
    sortedDays.forEach(day => {
        const val = dailyData[day];
        grandTotal += val;

        const att = dailyRecords ? lookupStaffDayAttendance(dailyRecords, staffName, day, activePeriod.year, activePeriod.month) : null;
        if (att) {
            matchedDayCount++;
            sumDailyCong += att.meta.cong;
            if (!att.meta.hasValue) pendingCount++;
        }
        
        const card = document.createElement('div');
        card.className = 'pivot-detail-card summary-day-card';
        card.style.cursor = 'pointer';
        
        card.onclick = function() {
            showSummaryDayDetails(staffName, day);
        };
        
        const formattedVal = val.toLocaleString('vi-VN', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
        const thuHtml = (att && att.thu) ? `<span class="summary-day-thu">(${escapePivotHtml(att.thu)})</span>` : '';

        let badgeHtml = '';
        if (att) {
            const tooltip = escapePivotHtml(buildDailyAttendanceTooltip(att));
            const titleAttr = tooltip ? ` title="${tooltip}"` : '';
            badgeHtml = `<span class="summary-cong-badge ${att.meta.badgeClass}"${titleAttr}>${escapePivotHtml(att.meta.label)}</span>`;
        } else if (isLoadingDaily) {
            badgeHtml = `<span class="summary-cong-badge cong-badge-loading">⏳ Đang tải công...</span>`;
        } else if (!dailyRecords) {
            badgeHtml = `<span class="summary-cong-badge cong-badge-none">Chưa tải được công</span>`;
        } else if (!hasStaffDailyRows) {
            badgeHtml = `<span class="summary-cong-badge cong-badge-none">Không có lịch công</span>`;
        } else {
            badgeHtml = `<span class="summary-cong-badge cong-badge-none">Không có dòng ngày ${day}</span>`;
        }
        
        card.innerHTML = `
            <div class="summary-day-left">
                <span class="summary-day-label">Ngày ${day}</span>
                ${thuHtml}
            </div>
            <div class="summary-day-right">
                ${badgeHtml}
                <span class="summary-day-metric summary-metric-${metricType}">${formattedVal}${unit}<span class="summary-day-arrow">➔</span></span>
            </div>
        `;
        frag.appendChild(card);
    });
    
    if (sortedDays.length > 0) {
        const card = document.createElement('div');
        card.className = 'pivot-detail-card summary-total';
        
        const formattedTotal = grandTotal.toLocaleString('vi-VN', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
        const { fromDayVal, toDayVal } = (typeof getSelectedDateRange === 'function') ? getSelectedDateRange() : { fromDayVal: '', toDayVal: '' };
        const hasDateFilter = Boolean(fromDayVal || toDayVal);
        const estimatedTCong = (typeof getEstimatedWorkday === 'function') ? getEstimatedWorkday(staffName) : 0;

        let totalCongHtml = '';
        const subParts = [];
        if (matchedDayCount > 0) {
            const congFormatted = formatNumber(sumDailyCong);
            totalCongHtml = `<span class="summary-total-cong-pill" title="Tổng số công trên các ngày hiển thị ở trên">📅 ${congFormatted} công</span>`;

            const denom = (!hasDateFilter && estimatedTCong > 0) ? estimatedTCong : sumDailyCong;
            if (denom > 0) {
                const avgRatio = (grandTotal / denom).toLocaleString('vi-VN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
                subParts.push(`TB: ${avgRatio}${unit}/công`);
            }
            if (!hasDateFilter && hasStaffDailyRows && Math.abs(estimatedTCong - sumDailyCong) > 0.01) {
                subParts.push(`Bảng công: ${formatNumber(estimatedTCong)} công`);
            }
            if (pendingCount > 0) {
                subParts.push(`${pendingCount} ngày chưa chấm`);
            }
        } else if (isLoadingDaily) {
            totalCongHtml = `<span class="summary-cong-badge cong-badge-loading">⏳ Đang tính công...</span>`;
        } else if (estimatedTCong > 0) {
            totalCongHtml = `<span class="summary-total-cong-pill">📅 Bảng công: ${formatNumber(estimatedTCong)} công</span>`;
        }

        const subHtml = subParts.length > 0
            ? `<div class="summary-total-sub">${escapePivotHtml(subParts.join(' · '))}</div>`
            : '';
        
        card.innerHTML = `
            <div class="summary-total-left">
                <div class="summary-total-title">Tổng cộng</div>
                ${subHtml}
            </div>
            <div class="summary-day-right">
                ${totalCongHtml}
                <span class="summary-total-val">${formattedTotal}${unit}</span>
            </div>
        `;
        frag.appendChild(card);
    }

    bodyEl.replaceChildren(frag);
    if (existingRenderToken && prevScrollTop > 0) {
        bodyEl.scrollTop = prevScrollTop;
    }

    const modal = document.getElementById('pivotListModal');
    if (modal && modal.style.display !== 'flex') modal.style.display = 'flex';

    if (isLoadingDaily && typeof ensureDailyChamCongRecords === 'function') {
        ensureDailyChamCongRecords().then(() => {
            const currentModal = document.getElementById('pivotListModal');
            if (currentModal && currentModal.style.display === 'flex' && window._summaryModalRenderId === renderToken) {
                showSummaryStaffDetails(staffName, metricType, renderToken, true);
            }
        }).catch(() => {});
    }
}

function showSummaryDayDetails(staffName, dayNum) {
    window._summaryModalRenderId = (window._summaryModalRenderId || 0) + 1;

    const dataset = pivotDaLamFilteredData || pivotDaLamRawData;
    if (!dataset) return;
    
    let dayRecords = dataset.filter(row => row['Người xử lý'] === staffName && Number(row['Ngày checkin']) === dayNum);
    if (dayRecords.length === 0) return;
    
    const titleEl = document.getElementById('pivotListModalTitle');
    if (titleEl) titleEl.innerText = `Chi tiết công việc - ${staffName} (Ngày ${dayNum} - ${dayRecords.length} ca)`;
    
    const bodyEl = document.getElementById('pivotListModalBody');
    if (!bodyEl) return;
    const frag = document.createDocumentFragment();

    const activePeriod = getCurrentActivePeriodFallback();
    const dailyRecords = getDailyChamCongRecordsSync();
    const att = dailyRecords ? lookupStaffDayAttendance(dailyRecords, staffName, dayNum, activePeriod.year, activePeriod.month) : null;
    if (att) {
        const strip = document.createElement('div');
        strip.className = 'summary-day-attendance-strip';
        const clockText = (att.inTime && att.outTime && !(att.inTime === '0:00' && att.outTime === '0:00'))
            ? `Vào <b>${escapePivotHtml(att.inTime)}</b> - Ra <b>${escapePivotHtml(att.outTime)}</b>${att.totalTime && att.totalTime !== '0:00' ? ` (${escapePivotHtml(att.totalTime)})` : ''}`
            : 'Không có dữ liệu giờ In/Out';
        const tooltip = escapePivotHtml(buildDailyAttendanceTooltip(att));
        strip.innerHTML = `
            <span>🗓️ ${att.thu ? escapePivotHtml(att.thu) + ' · ' : ''}${clockText}</span>
            <span class="summary-cong-badge ${att.meta.badgeClass}"${tooltip ? ` title="${tooltip}"` : ''}>${escapePivotHtml(att.meta.label)}</span>
        `;
        frag.appendChild(strip);
    }
    
    window.pivotDetailList = dayRecords;
    
    dayRecords.forEach((row, idx) => {
        const card = document.createElement('div');
        card.className = 'pivot-detail-card';
        card.onclick = function() {
            openDetailFromPivot(idx);
        };
        
        const id = row['Retailer ID'] || '-';
        const km = row['KM'] !== undefined ? `${row['KM']} km` : '0 km';
        const hours = row['HourSP'] !== undefined ? `${Number(row['HourSP']).toFixed(2)} giờ` : '0 giờ';
        const checkinTime = formatTimeHelper(row['Thời gian checkin']);
        const checkoutTime = formatTimeHelper(row['Thời gian checkout']);
        const location = row['Địa điểm thực tế cửa hàng'] || row['Địa điểm'] || '-';
        
        card.innerHTML = `
            <div class="pivot-card-header">
                <span>Retailer ID: ${id}</span>
                <span style="font-size:12px; color:#3b82f6; font-weight: 600;">Xem chi tiết ➔</span>
            </div>
            <div class="pivot-card-body">
                <div><strong>Quãng đường:</strong> ${km}</div>
                <div><strong>Giờ hỗ trợ:</strong> ${hours}</div>
                <div><strong>Checkin:</strong> ${checkinTime}</div>
                <div><strong>Checkout:</strong> ${checkoutTime}</div>
                <div style="grid-column: span 2;"><strong>Địa điểm:</strong> ${location}</div>
            </div>
        `;
        frag.appendChild(card);
    });

    bodyEl.replaceChildren(frag);
    bodyEl.scrollTop = 0;

    const modal = document.getElementById('pivotListModal');
    if (modal && modal.style.display !== 'flex') modal.style.display = 'flex';
}

function showPivotDaLamCellDetails(el) {
    window._summaryModalRenderId = (window._summaryModalRenderId || 0) + 1;
    const valStr = el.innerText.trim();
    if (valStr === '0' || valStr === '-' || valStr === '') return;
    
    const rowKey = el.dataset.row;
    const colKey = el.dataset.col;
    
    const dataset = pivotDaLamFilteredData || pivotDaLamRawData;
    if (!dataset) return;
    
    let cellRecords = dataset.filter(row => {
        let matchRow = true;
        if (rowKey && rowKey !== 'Tất cả' && pivotDaLamRows.length > 0) {
            const rValues = rowKey.split('|||');
            matchRow = pivotDaLamRows.every((f, idx) => String(row[f] || '-') === rValues[idx]);
        }
        
        let matchCol = true;
        if (colKey && colKey !== 'Tổng' && pivotDaLamCols.length > 0) {
            const cValues = colKey.split('|||');
            matchCol = pivotDaLamCols.every((f, idx) => String(row[f] || '-') === cValues[idx]);
        }
        
        return matchRow && matchCol;
    });
    
    if (cellRecords.length === 0) return;
    
    const titleEl = document.getElementById('pivotListModalTitle');
    titleEl.innerText = `Danh sách chi tiết (${cellRecords.length} dòng)`;
    
    const bodyEl = document.getElementById('pivotListModalBody');
    bodyEl.innerHTML = '';
    
    window.pivotDetailList = cellRecords;
    
    cellRecords.forEach((row, idx) => {
        const card = document.createElement('div');
        card.className = 'pivot-detail-card';
        card.onclick = function() {
            openDetailFromPivot(idx);
        };
        
        const id = row['Retailer ID'] || '-';
        const staff = row['Người xử lý'] || '-';
        const km = row['KM'] !== undefined ? `${row['KM']} km` : '0 km';
        const hours = row['HourSP'] !== undefined ? `${Number(row['HourSP']).toFixed(2)} giờ` : '0 giờ';
        const checkinTime = formatTimeHelper(row['Thời gian checkin'] || row['Thời gian tạo']);
        const checkoutTime = formatTimeHelper(row['Thời gian checkout']);
        const location = row['Địa điểm thực tế cửa hàng'] || row['Địa điểm'] || '-';
        
        card.innerHTML = `
            <div class="pivot-card-header">
                <span>Retailer ID: ${id}</span>
                <span style="font-size:12px; color:#3b82f6; font-weight: 600;">Xem chi tiết ➔</span>
            </div>
            <div class="pivot-card-body">
                <div style="grid-column: span 2;"><strong>Nhân sự:</strong> ${staff}</div>
                <div><strong>Quãng đường:</strong> ${km}</div>
                <div><strong>Giờ hỗ trợ:</strong> ${hours}</div>
                <div><strong>Checkin:</strong> ${checkinTime}</div>
                <div><strong>Checkout:</strong> ${checkoutTime}</div>
                <div style="grid-column: span 2;"><strong>Địa điểm:</strong> ${location}</div>
            </div>
        `;
        bodyEl.appendChild(card);
    });
    
    document.getElementById('pivotListModal').style.display = 'flex';
}

function togglePivotDaLamWorkspace() {
    const builder = document.getElementById('pivotDaLamWorkspaceBuilder');
    const btn = document.getElementById('btnTogglePivotDaLamWorkspace');
    if (!builder || !btn) return;
    
    const isHidden = builder.classList.toggle('hidden');
    
    if (isHidden) {
        btn.innerHTML = '⚙️ Tùy biến Pivot Table (Hiện)';
        btn.classList.add('collapsed');
    } else {
        btn.innerHTML = '⚙️ Tùy biến Pivot Table (Ẩn)';
        btn.classList.remove('collapsed');
    }
}
