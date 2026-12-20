// --- DATA ĐỔ THEO NGÀY (THỐNG KÊ TAB) ---

function setupFiltersThongKe(data) {
    if (!data || data.length === 0) return;
    
    // 1. Nạp Tỉnh/Thành
    const provinces = [...new Set(data.map(item => item['Tỉnh/Thành phố']).filter(p => p && p !== "Grand Total"))].sort();
    const provSelect = document.getElementById('provinceFilterThongKe');
    provSelect.innerHTML = '<option value="">🗺️ Tất cả Tỉnh/Thành</option>';
    provinces.forEach(p => {
        provSelect.innerHTML += `<option value="${p}">${p}</option>`;
    });
    
    // 2. Nạp khoảng ngày (Cột là số)
    const keys = Object.keys(data[0]);
    const dayCols = keys.filter(k => k !== "Tỉnh/Thành phố" && k !== "Grand Total" && !isNaN(k))
                        .map(Number)
                        .sort((a, b) => a - b);
                        
    const fromSelect = document.getElementById('fromDayFilter');
    const toSelect = document.getElementById('toDayFilter');
    
    fromSelect.innerHTML = '<option value="">📅 Từ ngày</option>';
    toSelect.innerHTML = '<option value="">📅 Đến ngày</option>';
    
    dayCols.forEach(d => {
        fromSelect.innerHTML += `<option value="${d}">Ngày ${d}</option>`;
        toSelect.innerHTML += `<option value="${d}">Ngày ${d}</option>`;
    });
}

function applyFiltersThongKe() {
    if (!cacheData['thongke'] || cacheData['thongke'].length === 0) return;
    
    const selectedProv = document.getElementById('provinceFilterThongKe').value;
    const fromDayVal = document.getElementById('fromDayFilter').value;
    const toDayVal = document.getElementById('toDayFilter').value;
    
    const fromDay = fromDayVal ? Number(fromDayVal) : null;
    const toDay = toDayVal ? Number(toDayVal) : null;
    
    // Nếu có nhập khoảng ngày và Ngày bắt đầu lớn hơn Ngày kết thúc, tự điều chỉnh
    if (fromDay !== null && toDay !== null && fromDay > toDay) {
        document.getElementById('toDayFilter').value = fromDay;
        applyFiltersThongKe();
        return;
    }
    
    // Lọc các hàng tỉnh thành (loại bỏ Grand Total gốc)
    const activeRows = cacheData['thongke'].filter(row => {
        const prov = row['Tỉnh/Thành phố'];
        if (!prov || prov === "Grand Total") return false;
        if (selectedProv && prov !== selectedProv) return false;
        return true;
    });
    
    // Lọc các cột ngày
    const keys = Object.keys(cacheData['thongke'][0] || {});
    const dayCols = keys.filter(k => k !== "Tỉnh/Thành phố" && k !== "Grand Total" && !isNaN(k))
                        .map(Number)
                        .sort((a, b) => a - b);
                        
    const activeDayCols = dayCols.filter(day => {
        if (fromDay !== null && day < fromDay) return false;
        if (toDay !== null && day > toDay) return false;
        return true;
    });
    
    if (viewModeThongKe === 'chart') {
        document.getElementById('dataTable').style.display = 'none';
        document.getElementById('chartsThongKe').classList.remove('hidden');
        renderThongKeCharts(activeRows, activeDayCols);
    } else {
        document.getElementById('chartsThongKe').classList.add('hidden');
        document.getElementById('dataTable').style.display = 'table';
        document.getElementById('dataTable').classList.add('pivot-style');
        renderThongKeTable(activeRows, activeDayCols);
    }

    if (tkPivotRawData && tkPivotRawData.length > 0) {
        calculateThongKePivot();
    }
}

function renderThongKeTable(activeRows, activeDayCols) {
    const thead = document.getElementById('tableHead');
    const tbody = document.getElementById('tableBody');
    thead.innerHTML = '';
    tbody.innerHTML = '';
    
    document.getElementById('recordCount').innerText = activeRows.length;

    if (activeRows.length === 0) {
        tbody.innerHTML = '<tr><td colspan="100%" style="text-align:center; padding: 30px; font-style: italic; color: #64748b;">Không tìm thấy dữ liệu phù hợp</td></tr>';
        return;
    }

    // 1. Tiêu đề
    const headers = ['Tỉnh/Thành phố', ...activeDayCols, 'Trung bình', 'Grand Total'];
    let trHead = '<tr>';
    headers.forEach(h => {
        trHead += `<th>${h}</th>`;
    });
    trHead += '</tr>';
    thead.innerHTML = trHead;

    // 2. Nội dung bảng
    let trBody = '';
    const colSums = {};
    activeDayCols.forEach(day => { colSums[day] = 0; });
    let overallGrandTotal = 0;
    const activeDaysCount = activeDayCols.length;

    activeRows.forEach(row => {
        trBody += '<tr class="no-click">';
        trBody += `<td data-label="Tỉnh/Thành phố">${row['Tỉnh/Thành phố'] || '-'}</td>`;
        
        let rowSum = 0;
        activeDayCols.forEach(day => {
            let val = Number(row[day]);
            if (isNaN(val) || row[day] === "") val = 0;
            
            rowSum += val;
            colSums[day] += val;
            
            trBody += `<td data-label="${day}">${val > 0 ? val.toLocaleString('vi-VN') : ''}</td>`;
        });
        
        overallGrandTotal += rowSum;
        const rowAvg = activeDaysCount > 0 ? (rowSum / activeDaysCount) : 0;
        trBody += `<td data-label="Trung bình" style="font-weight: bold; color: #2563eb; text-align: center;">${rowAvg > 0 ? rowAvg.toLocaleString('vi-VN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : ''}</td>`;
        trBody += `<td data-label="Grand Total" style="font-weight: bold; text-align: center;">${rowSum > 0 ? rowSum.toLocaleString('vi-VN') : ''}</td>`;
        trBody += '</tr>';
    });

    // 3. Dòng tổng cộng ở cuối
    if (activeRows.length > 0) {
        trBody += '<tr class="total-row">';
        trBody += '<td data-label="Tỉnh/Thành phố">Grand Total</td>';
        
        activeDayCols.forEach(day => {
            const sumVal = colSums[day];
            trBody += `<td data-label="${day}">${sumVal > 0 ? sumVal.toLocaleString('vi-VN') : ''}</td>`;
        });
        
        const overallAvg = activeDaysCount > 0 ? (overallGrandTotal / activeDaysCount) : 0;
        trBody += `<td data-label="Trung bình" style="font-weight: bold; color: #ef4444; text-align: center;">${overallAvg > 0 ? overallAvg.toLocaleString('vi-VN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : ''}</td>`;
        trBody += `<td data-label="Grand Total" style="text-align: center;">${overallGrandTotal > 0 ? overallGrandTotal.toLocaleString('vi-VN') : ''}</td>`;
        trBody += '</tr>';
    }

    tbody.innerHTML = trBody;
}

// --- Toggle View Mode (List/Chart) ---
function toggleViewMode(tab, mode) {
    if (tab === 'thongke') {
        viewModeThongKe = mode;
        
        document.getElementById('btnViewListThongKe').classList.toggle('active', mode === 'list');
        document.getElementById('btnViewChartThongKe').classList.toggle('active', mode === 'chart');
        
        applyFiltersThongKe();
    }
}

// --- Render Charts for Thong Ke Tab ---
function renderThongKeCharts(activeRows, activeDayCols) {
    if (!activeRows || activeRows.length === 0 || !activeDayCols || activeDayCols.length === 0) return;
    
    // 1. Calculate sum for each Province (Bar Chart)
    const provLabels = activeRows.map(row => row['Tỉnh/Thành phố'] || '-');
    const provValues = activeRows.map(row => {
        let sum = 0;
        activeDayCols.forEach(day => {
            let val = Number(row[day]);
            if (!isNaN(val)) sum += val;
        });
        return sum;
    });
    
    // 2. Calculate sum for each Day (Line Chart)
    const dayLabels = activeDayCols.map(day => `Ngày ${day}`);
    const dayValues = activeDayCols.map(day => {
        let sum = 0;
        activeRows.forEach(row => {
            let val = Number(row[day]);
            if (!isNaN(val)) sum += val;
        });
        return sum;
    });
    
    const isDark = document.documentElement.classList.contains('dark-theme');
    const textColor = isDark ? '#cbd5e1' : '#475569';
    const gridColor = isDark ? '#334155' : '#e2e8f0';
    
    // Render Province Chart (Bar Chart)
    if (chartThongKeProvInstance) {
        chartThongKeProvInstance.destroy();
    }
    const ctxProv = document.getElementById('chartThongKeProv').getContext('2d');
    chartThongKeProvInstance = new Chart(ctxProv, {
        type: 'bar',
        data: {
            labels: provLabels,
            datasets: [{
                label: 'Số lượng data',
                data: provValues,
                backgroundColor: 'rgba(59, 130, 246, 0.75)',
                borderColor: '#3b82f6',
                borderWidth: 1,
                borderRadius: 6
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            onClick: (e, activeEls) => {
                if (activeEls.length > 0) {
                    const index = activeEls[0].index;
                    const provName = provLabels[index];
                    const filterSelect = document.getElementById('provinceFilterThongKe');
                    if ([...filterSelect.options].some(o => o.value === provName)) {
                        filterSelect.value = provName;
                        applyFiltersThongKe();
                    }
                }
            },
            plugins: {
                legend: { display: false }
            },
            scales: {
                x: {
                    grid: { color: gridColor },
                    ticks: { color: textColor, font: { family: 'Segoe UI' } }
                },
                y: {
                    grid: { color: gridColor },
                    ticks: { color: textColor, font: { family: 'Segoe UI' } }
                }
            }
        }
    });
    
    // Render Trend Chart (Line Chart)
    if (chartThongKeTrendInstance) {
        chartThongKeTrendInstance.destroy();
    }
    const ctxTrend = document.getElementById('chartThongKeTrend').getContext('2d');
    chartThongKeTrendInstance = new Chart(ctxTrend, {
        type: 'line',
        data: {
            labels: dayLabels,
            datasets: [{
                label: 'Số lượng data đổ',
                data: dayValues,
                backgroundColor: 'rgba(16, 185, 129, 0.15)',
                borderColor: '#10b981',
                borderWidth: 3,
                pointBackgroundColor: '#10b981',
                pointBorderColor: isDark ? '#1e293b' : '#fff',
                pointBorderWidth: 2,
                pointRadius: 5,
                pointHoverRadius: 7,
                tension: 0.3,
                fill: true
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false },
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            return `Số lượng: ${context.parsed.y.toLocaleString('vi-VN')}`;
                        }
                    }
                }
            },
            scales: {
                x: {
                    grid: { color: gridColor },
                    ticks: { color: textColor, font: { family: 'Segoe UI' } }
                },
                y: {
                    grid: { color: gridColor },
                    ticks: { color: textColor, font: { family: 'Segoe UI' } }
                }
            }
        }
    });
}

function prefetchTabsBackground() {
    const tabsToPrefetch = ['data', 'atcdalam', 'thongke', 'datadaily', 'phancung', 'hieusuat', 'kpi'];
    tabsToPrefetch.forEach(tabName => {
        if (cacheData[tabName] || getFromSessionCache(tabName)) return;
        if (typeof fetchSheetDataDirect !== 'function') return;

        fetchSheetDataDirect(tabName)
            .then(data => {
                if (Array.isArray(data) && data.length > 0) {
                    cacheData[tabName] = data;
                    saveToSessionCache(tabName, data);
                    if (tabName === 'data' && window.lastUpdateTimestamp) {
                        const el = document.getElementById('lastUpdated');
                        if (el && !el.innerText) el.innerText = '🕒 ' + window.lastUpdateTimestamp;
                    }
                    console.log(`[Prefetch] Đã tải xong dữ liệu tab từ Google Sheets API: ${tabName}`);
                }
            })
            .catch(error => {
                console.warn(`[Prefetch] Lỗi khi tải dữ liệu tab ${tabName}:`, error);
            });
    });
}

// --- PIVOT TABLE CHI TIẾT (DATADAILY) TRONG TAB DATA ĐỔ THEO NGÀY ---
var tkPivotRows = ['Khu vực'];
var tkPivotCols = ['Ngay'];
var tkPivotVals = ['Retailer ID'];
var tkPivotRawData = [];
var tkPivotFilteredData = [];
var tkPivotDragField = null;
var tkPivotFetchPromise = null;

function tkEscapeHtml(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

async function ensureThongKePivotLoaded(forceReload = false) {
    const infoEl = document.getElementById('tkPivotCountInfo');
    const tbody = document.getElementById('tkPivotTableBody');

    if (!forceReload && Array.isArray(cacheData['datadaily']) && cacheData['datadaily'].length > 0) {
        initThongKePivotWorkspace(cacheData['datadaily']);
        return;
    }

    if (!forceReload && typeof getFromSessionCache === 'function') {
        const cached = getFromSessionCache('datadaily');
        if (Array.isArray(cached) && cached.length > 0) {
            cacheData['datadaily'] = cached;
            initThongKePivotWorkspace(cached);
            return;
        }
    }

    if (infoEl) infoEl.innerText = '⏳ Đang tải dữ liệu chi tiết từ sheet datadaily...';
    if (tbody) tbody.innerHTML = '<tr><td colspan="100%" style="text-align:center; padding:24px; color:#64748b; font-style:italic;">⏳ Đang tải dữ liệu datadaily từ Google Sheets...</td></tr>';

    if (!tkPivotFetchPromise) {
        tkPivotFetchPromise = fetchSheetDataDirect('datadaily').finally(() => {
            tkPivotFetchPromise = null;
        });
    }

    try {
        const data = await tkPivotFetchPromise;
        cacheData['datadaily'] = Array.isArray(data) ? data : [];
        if (typeof saveToSessionCache === 'function' && cacheData['datadaily'].length > 0) {
            saveToSessionCache('datadaily', cacheData['datadaily']);
        }
        initThongKePivotWorkspace(cacheData['datadaily']);
    } catch (error) {
        console.error('ensureThongKePivotLoaded error:', error);
        if (infoEl) infoEl.innerText = '❌ Lỗi tải sheet datadaily';
        if (tbody) tbody.innerHTML = `<tr><td colspan="100%" style="text-align:center; padding:24px; color:#ef4444;">❌ Không thể tải dữ liệu datadaily: ${tkEscapeHtml(error.message || error)}</td></tr>`;
    }
}

function isValidDataDailyRow(row) {
    if (!row) return false;
    if (!String(row['Retailer ID'] || '').trim()) return false;
    const handler = String(row['Người xử lý'] || '').trim();
    if (!handler) return false;
    const region = String(row['Khu vực'] || '').trim().toLowerCase();
    if (!region || region === 'khác') return false;
    return true;
}

function initThongKePivotWorkspace(data) {
    tkPivotRawData = (Array.isArray(data) ? data : []).filter(isValidDataDailyRow);

    if (tkPivotRows.length === 0 && tkPivotCols.length === 0 && tkPivotVals.length === 0) {
        tkPivotRows = ['Khu vực'];
        tkPivotCols = ['Ngay'];
        tkPivotVals = ['Retailer ID'];
    }

    setupThongKePivotFilters(tkPivotRawData);
    updateTKPivotDropZonesUI();
    calculateThongKePivot();
}

function populateThongKeMultiselect(containerId, optionsId, selectAllId, optPrefix, defaultLabel, values) {
    const optionsEl = document.getElementById(optionsId);
    if (!optionsEl) return;

    let html = `
        <div class="multiselect-option select-all-option">
            <input type="checkbox" id="${selectAllId}" onchange="toggleSelectAllTK('${containerId}', '${optionsId}', this, '${defaultLabel}')">
            <label for="${selectAllId}" style="font-weight: bold; color: #3b82f6;">Chọn tất cả</label>
        </div>
        <div style="border-bottom: 1px solid #e2e8f0; margin: 4px 0; opacity: 0.5;"></div>
    `;
    values.forEach((val, idx) => {
        html += `
            <div class="multiselect-option">
                <input type="checkbox" id="${optPrefix}_${idx}" value="${tkEscapeHtml(val)}" onchange="onMultiselectCheckboxChangeTK('${containerId}', '${optionsId}', '${selectAllId}', '${defaultLabel}')">
                <label for="${optPrefix}_${idx}">${tkEscapeHtml(val)}</label>
            </div>
        `;
    });
    optionsEl.innerHTML = html;

    if (typeof updateMultiselectTriggerText === 'function') {
        updateMultiselectTriggerText(containerId, optionsId, defaultLabel);
    }
}

function setupThongKePivotFilters(data) {
    const sources = [...new Set((data || []).map(row => String(row['Nguồn data'] || '').trim() || '(Trống)'))]
        .sort((a, b) => a.localeCompare(b, 'vi'));
    populateThongKeMultiselect('sourceFilterTKContainer', 'sourceFilterTKOptions', 'tk_src_opt_all', 'tk_src_opt', '🏢 Nguồn data', sources);

    const products = [...new Set((data || []).map(row => String(row['Product'] || '').trim() || '(Trống)'))]
        .sort((a, b) => a.localeCompare(b, 'vi'));
    populateThongKeMultiselect('productFilterTKContainer', 'productFilterTKOptions', 'tk_prod_opt_all', 'tk_prod_opt', '📦 Product', products);
}

function toggleSelectAllTK(containerId, optionsId, selectAllCheckbox, defaultLabel) {
    const optionsPanel = document.getElementById(optionsId);
    if (!optionsPanel) return;
    const isChecked = selectAllCheckbox.checked;
    optionsPanel.querySelectorAll('input[type="checkbox"]').forEach(cb => {
        if (cb !== selectAllCheckbox) cb.checked = isChecked;
    });
    if (typeof updateMultiselectTriggerText === 'function') {
        updateMultiselectTriggerText(containerId, optionsId, defaultLabel);
    }
    calculateThongKePivot();
}

function onMultiselectCheckboxChangeTK(containerId, optionsId, selectAllId, defaultLabel) {
    const optionsPanel = document.getElementById(optionsId);
    if (!optionsPanel) return;

    const selectAllCheckbox = document.getElementById(selectAllId);
    if (selectAllCheckbox) {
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

    if (typeof updateMultiselectTriggerText === 'function') {
        updateMultiselectTriggerText(containerId, optionsId, defaultLabel);
    }
    calculateThongKePivot();
}

function getFilteredThongKePivotData() {
    const selectedSources = typeof getSelectedMultiselectValues === 'function'
        ? getSelectedMultiselectValues('sourceFilterTKOptions')
        : [];
    const selectedProducts = typeof getSelectedMultiselectValues === 'function'
        ? getSelectedMultiselectValues('productFilterTKOptions')
        : [];
    const selectedProv = document.getElementById('provinceFilterThongKe') ? document.getElementById('provinceFilterThongKe').value : '';
    const fromDayVal = document.getElementById('fromDayFilter') ? document.getElementById('fromDayFilter').value : '';
    const toDayVal = document.getElementById('toDayFilter') ? document.getElementById('toDayFilter').value : '';
    const fromDay = fromDayVal ? Number(fromDayVal) : null;
    const toDay = toDayVal ? Number(toDayVal) : null;

    return (tkPivotRawData || []).filter(row => {
        if (!isValidDataDailyRow(row)) return false;
        if (selectedSources.length > 0) {
            const rowSource = String(row['Nguồn data'] || '').trim() || '(Trống)';
            if (!selectedSources.includes(rowSource)) return false;
        }
        if (selectedProducts.length > 0) {
            const rowProduct = String(row['Product'] || '').trim() || '(Trống)';
            if (!selectedProducts.includes(rowProduct)) return false;
        }
        if (selectedProv) {
            const rowRegion = String(row['Khu vực'] || row['Tỉnh/Thành phố'] || '').trim();
            if (rowRegion !== selectedProv) return false;
        }
        if (fromDay !== null || toDay !== null) {
            const dayNum = Number(row['Ngay']);
            if (isNaN(dayNum)) return false;
            if (fromDay !== null && dayNum < fromDay) return false;
            if (toDay !== null && dayNum > toDay) return false;
        }
        return true;
    });
}

function renderTKPivotFields() {
    const fieldsContainer = document.getElementById('tkPivotFieldsList');
    if (!fieldsContainer || !tkPivotRawData || tkPivotRawData.length === 0) return;

    fieldsContainer.innerHTML = '';
    const allFields = Object.keys(tkPivotRawData[0]);

    allFields.forEach(field => {
        const isRow = tkPivotRows.includes(field);
        const isCol = tkPivotCols.includes(field);

        const card = document.createElement('div');
        card.className = 'pivot-field-card';
        card.setAttribute('draggable', 'true');
        card.dataset.field = field;
        card.addEventListener('dragstart', e => {
            tkPivotDragField = field;
            e.dataTransfer.setData('text/plain', field);
            e.dataTransfer.effectAllowed = 'move';
        });

        card.innerHTML = `
            <span>☰ ${tkEscapeHtml(field)}</span>
            <div class="pivot-field-actions">
                <button type="button" class="btn-field-add" onclick="toggleTKPivotFieldQuick('${field.replace(/'/g, "\\'")}', 'row')">${isRow ? '✕ H' : '+H'}</button>
                <button type="button" class="btn-field-add" onclick="toggleTKPivotFieldQuick('${field.replace(/'/g, "\\'")}', 'col')">${isCol ? '✕ C' : '+C'}</button>
            </div>
        `;
        fieldsContainer.appendChild(card);
    });
}

function toggleTKPivotFieldQuick(field, targetZone) {
    if (targetZone === 'row') {
        const idx = tkPivotRows.indexOf(field);
        if (idx > -1) tkPivotRows.splice(idx, 1);
        else {
            tkPivotCols = tkPivotCols.filter(f => f !== field);
            tkPivotRows.push(field);
        }
    } else if (targetZone === 'col') {
        const idx = tkPivotCols.indexOf(field);
        if (idx > -1) tkPivotCols.splice(idx, 1);
        else {
            tkPivotRows = tkPivotRows.filter(f => f !== field);
            tkPivotCols.push(field);
        }
    }
    updateTKPivotDropZonesUI();
    calculateThongKePivot();
}

function handleTKPivotDrop(e, targetZone) {
    e.preventDefault();
    const zone = e.target.closest('.pivot-dropzone');
    if (zone) zone.classList.remove('drag-over');

    const field = e.dataTransfer.getData('text/plain') || tkPivotDragField;
    if (!field) return;

    tkPivotRows = tkPivotRows.filter(f => f !== field);
    tkPivotCols = tkPivotCols.filter(f => f !== field);
    tkPivotVals = tkPivotVals.filter(f => f !== field);

    if (targetZone === 'row') {
        if (!tkPivotRows.includes(field)) tkPivotRows.push(field);
    } else if (targetZone === 'col') {
        if (!tkPivotCols.includes(field)) tkPivotCols.push(field);
    } else if (targetZone === 'val') {
        tkPivotVals = [field];
    }

    updateTKPivotDropZonesUI();
    calculateThongKePivot();
}

function removeTKPivotField(field, zone) {
    if (zone === 'row') tkPivotRows = tkPivotRows.filter(f => f !== field);
    else if (zone === 'col') tkPivotCols = tkPivotCols.filter(f => f !== field);
    else if (zone === 'val') tkPivotVals = [];
    updateTKPivotDropZonesUI();
    calculateThongKePivot();
}

function renderTKPivotZoneItems(zoneEl, itemsArray, zoneName, placeholder) {
    if (!zoneEl) return;
    if (itemsArray.length === 0) {
        zoneEl.innerHTML = `<div class="placeholder-text">${placeholder}</div>`;
        return;
    }
    zoneEl.innerHTML = '';
    itemsArray.forEach(item => {
        const badge = document.createElement('div');
        badge.className = 'pivot-dropped-item';
        badge.innerHTML = `
            <span>${tkEscapeHtml(item)}</span>
            <button type="button" class="remove-btn" onclick="removeTKPivotField('${item.replace(/'/g, "\\'")}', '${zoneName}')">×</button>
        `;
        zoneEl.appendChild(badge);
    });
}

function updateTKPivotDropZonesUI() {
    renderTKPivotZoneItems(document.getElementById('tkRowDropZone'), tkPivotRows, 'row', 'Kéo trường làm hàng dọc ở đây');
    renderTKPivotZoneItems(document.getElementById('tkColDropZone'), tkPivotCols, 'col', 'Kéo trường làm cột ngang ở đây');
    renderTKPivotZoneItems(document.getElementById('tkValDropZone'), tkPivotVals, 'val', 'Kéo trường tính toán ở đây');
    renderTKPivotFields();
}

function calculateThongKePivot() {
    const thead = document.getElementById('tkPivotTableHead');
    const tbody = document.getElementById('tkPivotTableBody');
    const infoEl = document.getElementById('tkPivotCountInfo');
    if (!thead || !tbody) return;

    if (!tkPivotRawData || tkPivotRawData.length === 0) {
        thead.innerHTML = '<tr><th>Pivot Table (datadaily)</th></tr>';
        tbody.innerHTML = '<tr><td style="text-align:center; padding:24px; color:#64748b; font-style:italic;">Không có dữ liệu datadaily</td></tr>';
        if (infoEl) infoEl.innerText = '0 dòng dữ liệu';
        return;
    }

    if (tkPivotRows.length === 0 && tkPivotCols.length === 0) {
        thead.innerHTML = '<tr><th>Bảng Pivot</th></tr>';
        tbody.innerHTML = '<tr><td style="text-align: center; color: #64748b; font-style: italic; padding: 30px;">Chưa cấu hình Pivot Table. Hãy bấm "⚙️ Tùy biến Pivot" hoặc "↺ Mặc định".</td></tr>';
        if (infoEl) infoEl.innerText = '';
        return;
    }

    tkPivotFilteredData = getFilteredThongKePivotData();
    const dataset = tkPivotFilteredData;
    const aggrEl = document.getElementById('tkPivotAggrType');
    const aggrType = aggrEl ? aggrEl.value : 'count';
    const valField = tkPivotVals.length > 0 ? tkPivotVals[0] : 'Retailer ID';

    const rowKeysSet = new Set();
    const colKeysSet = new Set();
    dataset.forEach(row => {
        if (tkPivotRows.length > 0) {
            rowKeysSet.add(tkPivotRows.map(f => String(row[f] || '-')).join('|||'));
        }
        if (tkPivotCols.length > 0) {
            colKeysSet.add(tkPivotCols.map(f => String(row[f] || '-')).join('|||'));
        }
    });

    const sorter = typeof smartSort === 'function' ? smartSort : undefined;
    const actualRowKeys = tkPivotRows.length > 0 ? Array.from(rowKeysSet).sort(sorter) : ['Tất cả'];
    const actualColKeys = tkPivotCols.length > 0 ? Array.from(colKeysSet).sort(sorter) : ['Tổng'];

    const pivotCells = {};
    const rowTotals = {};
    const colTotals = {};
    const distinctGrand = new Set();
    let sumGrandTotal = 0;

    dataset.forEach(row => {
        const rKey = tkPivotRows.length > 0 ? tkPivotRows.map(f => String(row[f] || '-')).join('|||') : 'Tất cả';
        const cKey = tkPivotCols.length > 0 ? tkPivotCols.map(f => String(row[f] || '-')).join('|||') : 'Tổng';
        const rawVal = valField ? String(row[valField] ?? '').trim() : '';

        if (aggrType === 'count_distinct') {
            if (!rawVal) return;
            pivotCells[rKey] = pivotCells[rKey] || {};
            pivotCells[rKey][cKey] = pivotCells[rKey][cKey] || new Set();
            pivotCells[rKey][cKey].add(rawVal);

            rowTotals[rKey] = rowTotals[rKey] || new Set();
            rowTotals[rKey].add(rawVal);

            colTotals[cKey] = colTotals[cKey] || new Set();
            colTotals[cKey].add(rawVal);

            distinctGrand.add(rawVal);
        } else {
            let val = 1;
            if (aggrType === 'sum') {
                const n = Number(rawVal.replace(/,/g, '.'));
                val = isNaN(n) ? 0 : n;
            } else {
                val = (valField && !rawVal) ? 0 : 1;
            }
            pivotCells[rKey] = pivotCells[rKey] || {};
            pivotCells[rKey][cKey] = (pivotCells[rKey][cKey] || 0) + val;
            rowTotals[rKey] = (rowTotals[rKey] || 0) + val;
            colTotals[cKey] = (colTotals[cKey] || 0) + val;
            sumGrandTotal += val;
        }
    });

    const getCellCount = (bucket) => {
        if (!bucket) return 0;
        return bucket instanceof Set ? bucket.size : bucket;
    };
    const grandTotal = aggrType === 'count_distinct' ? distinctGrand.size : sumGrandTotal;

    let headHTML = '<tr>';
    if (tkPivotRows.length > 0) {
        tkPivotRows.forEach(field => {
            headHTML += `<th style="text-align: left;">${tkEscapeHtml(field)}</th>`;
        });
    } else {
        headHTML += '<th style="text-align: left;">Dữ liệu</th>';
    }
    actualColKeys.forEach(colKey => {
        const colLabel = colKey.split('|||').join(' - ');
        headHTML += `<th>${tkEscapeHtml(colLabel)}</th>`;
    });
    if (tkPivotCols.length > 0) {
        headHTML += '<th>Tổng cộng</th>';
    }
    headHTML += '</tr>';
    thead.innerHTML = headHTML;

    if (dataset.length === 0) {
        tbody.innerHTML = '<tr><td colspan="100%" style="text-align:center; padding:24px; color:#64748b; font-style:italic;">Không có dữ liệu phù hợp với bộ lọc hiện tại</td></tr>';
        if (infoEl) infoEl.innerText = '0 dòng phù hợp';
        return;
    }

    let bodyHTML = '';
    actualRowKeys.forEach(rowKey => {
        bodyHTML += '<tr>';
        if (tkPivotRows.length > 0) {
            rowKey.split('|||').forEach(val => {
                bodyHTML += `<td class="row-label">${tkEscapeHtml(val)}</td>`;
            });
        } else {
            bodyHTML += '<td class="row-label">Tất cả dữ liệu</td>';
        }

        actualColKeys.forEach(colKey => {
            const cellVal = getCellCount(pivotCells[rowKey] && pivotCells[rowKey][colKey]);
            bodyHTML += `<td class="pivot-val-cell" data-row="${tkEscapeHtml(rowKey)}" data-col="${tkEscapeHtml(colKey)}" onclick="showThongKePivotCellDetails(this)">${cellVal > 0 ? formatNumber(cellVal) : ''}</td>`;
        });

        if (tkPivotCols.length > 0) {
            const rTotal = getCellCount(rowTotals[rowKey]);
            bodyHTML += `<td class="pivot-val-cell pivot-row-total-cell" data-row="${tkEscapeHtml(rowKey)}" data-col="Tổng" onclick="showThongKePivotCellDetails(this)">${formatNumber(rTotal)}</td>`;
        }
        bodyHTML += '</tr>';
    });

    let footerHTML = '<tr class="total-row">';
    const rowSpanCount = tkPivotRows.length > 0 ? tkPivotRows.length : 1;
    footerHTML += `<td colspan="${rowSpanCount}" style="text-align: left; font-weight: bold;">Tổng cộng</td>`;
    actualColKeys.forEach(colKey => {
        const cTotal = getCellCount(colTotals[colKey]);
        footerHTML += `<td class="pivot-val-cell" data-row="Tất cả" data-col="${tkEscapeHtml(colKey)}" onclick="showThongKePivotCellDetails(this)">${formatNumber(cTotal)}</td>`;
    });
    if (tkPivotCols.length > 0) {
        footerHTML += `<td class="grand-total-cell" data-row="Tất cả" data-col="Tổng" onclick="showThongKePivotCellDetails(this)">${formatNumber(grandTotal)}</td>`;
    }
    footerHTML += '</tr>';
    tbody.innerHTML = bodyHTML + footerHTML;

    const aggrLabel = aggrType === 'sum' ? 'Tổng' : (aggrType === 'count_distinct' ? 'Đếm duy nhất' : 'Đếm');
    if (infoEl) {
        infoEl.innerText = `Tổng số dòng phân tích: ${formatNumber(dataset.length)} dòng | Kết quả (${aggrLabel} ${valField}): ${formatNumber(grandTotal)}`;
    }

    renderThongKeAvgMatrix(dataset);
}

function getThongKeActiveDayInfo() {
    const fromDayVal = document.getElementById('fromDayFilter') ? document.getElementById('fromDayFilter').value : '';
    const toDayVal = document.getElementById('toDayFilter') ? document.getElementById('toDayFilter').value : '';
    const fromDay = fromDayVal ? Number(fromDayVal) : null;
    const toDay = toDayVal ? Number(toDayVal) : null;

    const allDayNums = [...new Set((tkPivotRawData || [])
        .map(r => Number(r['Ngay']))
        .filter(n => Number.isFinite(n) && n > 0))].sort((a, b) => a - b);

    const activeDays = allDayNums.filter(d => {
        if (fromDay !== null && d < fromDay) return false;
        if (toDay !== null && d > toDay) return false;
        return true;
    });

    if (activeDays.length > 0) {
        return { dayCount: activeDays.length, minDay: activeDays[0], maxDay: activeDays[activeDays.length - 1] };
    }
    if (fromDay !== null && toDay !== null && toDay >= fromDay) {
        return { dayCount: toDay - fromDay + 1, minDay: fromDay, maxDay: toDay };
    }
    return { dayCount: 1, minDay: null, maxDay: null };
}

function formatAvgRate(val) {
    return val.toLocaleString('vi-VN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function renderThongKeAvgMatrix(dataset) {
    const thead = document.getElementById('tkAvgMatrixHead');
    const tbody = document.getElementById('tkAvgMatrixBody');
    const infoEl = document.getElementById('tkAvgMatrixInfo');
    if (!thead || !tbody) return;

    const rows = Array.isArray(dataset) ? dataset : [];
    const { dayCount, minDay, maxDay } = getThongKeActiveDayInfo();

    const regionsSet = new Set();
    const sourceCountTotals = {};
    const counts = {};
    const rowTotals = {};
    let grandTotal = 0;

    rows.forEach(row => {
        const region = String(row['Khu vực'] || '').trim();
        const source = String(row['Nguồn data'] || '').trim() || '(Trống)';
        if (!region) return;

        regionsSet.add(region);
        sourceCountTotals[source] = (sourceCountTotals[source] || 0) + 1;
        counts[region] = counts[region] || {};
        counts[region][source] = (counts[region][source] || 0) + 1;
        rowTotals[region] = (rowTotals[region] || 0) + 1;
        grandTotal += 1;
    });

    const regions = Array.from(regionsSet).sort((a, b) => a.localeCompare(b, 'vi'));
    const sources = Object.keys(sourceCountTotals).sort((a, b) => {
        const diff = (sourceCountTotals[b] || 0) - (sourceCountTotals[a] || 0);
        return diff !== 0 ? diff : a.localeCompare(b, 'vi');
    });

    let headHTML = '<tr><th style="text-align: left;">Khu vực (Tỉnh)</th>';
    sources.forEach(src => {
        headHTML += `<th>${tkEscapeHtml(src)}</th>`;
    });
    headHTML += '<th>TB Tổng / Ngày</th></tr>';
    thead.innerHTML = headHTML;

    if (regions.length === 0 || sources.length === 0) {
        tbody.innerHTML = '<tr><td colspan="100%" style="text-align:center; padding:24px; color:#64748b; font-style:italic;">Không có dữ liệu phù hợp</td></tr>';
        if (infoEl) infoEl.innerText = '0 dòng dữ liệu';
        return;
    }

    let bodyHTML = '';
    regions.forEach(region => {
        bodyHTML += '<tr>';
        bodyHTML += `<td class="row-label">${tkEscapeHtml(region)}</td>`;
        sources.forEach(src => {
            const cnt = (counts[region] && counts[region][src]) || 0;
            const avg = dayCount > 0 ? cnt / dayCount : 0;
            const avgText = cnt > 0 ? formatAvgRate(avg) : '';
            const titleText = cnt > 0 ? `Tổng: ${formatNumber(cnt)} ca ÷ ${dayCount} ngày = ${avgText} ca/ngày` : '0 ca';
            bodyHTML += `<td class="pivot-val-cell" title="${tkEscapeHtml(titleText)}" data-region="${tkEscapeHtml(region)}" data-source="${tkEscapeHtml(src)}" onclick="showThongKeAvgCellDetails(this)">${avgText}</td>`;
        });
        const rCnt = rowTotals[region] || 0;
        const rAvg = dayCount > 0 ? rCnt / dayCount : 0;
        const rAvgText = formatAvgRate(rAvg);
        const rTitle = `Tổng ${region}: ${formatNumber(rCnt)} ca ÷ ${dayCount} ngày = ${rAvgText} ca/ngày`;
        bodyHTML += `<td class="pivot-val-cell tk-avg-total-col" title="${tkEscapeHtml(rTitle)}" data-region="${tkEscapeHtml(region)}" data-source="__ALL__" onclick="showThongKeAvgCellDetails(this)">${rAvgText}</td>`;
        bodyHTML += '</tr>';
    });

    let footerHTML = '<tr class="total-row"><td style="text-align: left; font-weight: bold;">Tổng TB / Ngày</td>';
    sources.forEach(src => {
        const sCnt = sourceCountTotals[src] || 0;
        const sAvg = dayCount > 0 ? sCnt / dayCount : 0;
        const sAvgText = formatAvgRate(sAvg);
        const sTitle = `Tổng nguồn ${src}: ${formatNumber(sCnt)} ca ÷ ${dayCount} ngày = ${sAvgText} ca/ngày`;
        footerHTML += `<td class="pivot-val-cell" title="${tkEscapeHtml(sTitle)}" data-region="__ALL__" data-source="${tkEscapeHtml(src)}" onclick="showThongKeAvgCellDetails(this)">${sAvgText}</td>`;
    });
    const gAvg = dayCount > 0 ? grandTotal / dayCount : 0;
    const gAvgText = formatAvgRate(gAvg);
    const gTitle = `Tổng toàn vùng: ${formatNumber(grandTotal)} ca ÷ ${dayCount} ngày = ${gAvgText} ca/ngày`;
    footerHTML += `<td class="grand-total-cell" title="${tkEscapeHtml(gTitle)}" data-region="__ALL__" data-source="__ALL__" onclick="showThongKeAvgCellDetails(this)">${gAvgText}</td></tr>`;

    tbody.innerHTML = bodyHTML + footerHTML;

    const spanText = (minDay !== null && maxDay !== null) ? ` (Ngày ${minDay} → ${maxDay})` : '';
    if (infoEl) {
        infoEl.innerText = `Công thức: Số ca ÷ ${dayCount} ngày${spanText} · Tổng: ${formatNumber(grandTotal)} ca (${gAvgText} ca/ngày) · Bấm vào ô để xem chi tiết`;
    }
}

function getThongKeAvgRecords(targetRegion, targetSource) {
    const dataset = tkPivotFilteredData || tkPivotRawData;
    if (!dataset || dataset.length === 0) return [];
    return dataset.filter(row => {
        const matchRegion = !targetRegion || targetRegion === '__ALL__' || String(row['Khu vực'] || '').trim() === targetRegion;
        const rowSource = String(row['Nguồn data'] || '').trim() || '(Trống)';
        const matchSource = !targetSource || targetSource === '__ALL__' || rowSource === targetSource;
        return matchRegion && matchSource;
    });
}

function showThongKeAvgCellDetails(el) {
    const valStr = el.innerText.trim();
    if (!valStr || valStr === '0' || valStr === '-') return;

    const targetRegion = el.dataset.region;
    const targetSource = el.dataset.source;
    renderThongKeAvgDayBreakdown(targetRegion, targetSource);
}

function renderThongKeAvgDayBreakdown(targetRegion, targetSource) {
    const cellRecords = getThongKeAvgRecords(targetRegion, targetSource);
    if (cellRecords.length === 0) return;

    const dailyMap = {};
    cellRecords.forEach(row => {
        const dayNum = Number(row['Ngay']) || 0;
        dailyMap[dayNum] = (dailyMap[dayNum] || 0) + 1;
    });

    const sortedDays = Object.keys(dailyMap).map(Number).sort((a, b) => a - b);
    const { dayCount, minDay, maxDay } = getThongKeActiveDayInfo();

    const regLabel = targetRegion === '__ALL__' ? 'Tất cả khu vực' : targetRegion;
    const srcLabel = targetSource === '__ALL__' ? 'Tất cả nguồn' : targetSource;

    const titleEl = document.getElementById('pivotListModalTitle');
    if (titleEl) titleEl.innerText = `${regLabel} · ${srcLabel} — Theo ngày (${cellRecords.length} ca)`;

    const bodyEl = document.getElementById('pivotListModalBody');
    if (!bodyEl) return;
    const frag = document.createDocumentFragment();

    sortedDays.forEach(dayNum => {
        const cnt = dailyMap[dayNum];
        const card = document.createElement('div');
        card.className = 'pivot-detail-card summary-day-card';
        card.style.cursor = 'pointer';
        card.onclick = function() {
            showThongKeAvgDayDetails(targetRegion, targetSource, dayNum);
        };

        const dayLabel = dayNum > 0 ? `Ngày ${dayNum}` : 'Không rõ ngày';
        card.innerHTML = `
            <div class="summary-day-left">
                <span class="summary-day-label">${dayLabel}</span>
            </div>
            <div class="summary-day-right">
                <span class="summary-day-metric summary-metric-atc">${formatNumber(cnt)} ca<span class="summary-day-arrow">➔</span></span>
            </div>
        `;
        frag.appendChild(card);
    });

    const avg = dayCount > 0 ? cellRecords.length / dayCount : 0;
    const spanText = (minDay !== null && maxDay !== null) ? `Ngày ${minDay}→${maxDay} (${dayCount} ngày)` : `${dayCount} ngày`;
    const totalCard = document.createElement('div');
    totalCard.className = 'pivot-detail-card summary-total';
    totalCard.style.cursor = 'pointer';
    totalCard.title = 'Bấm để xem toàn bộ danh sách chi tiết';
    totalCard.onclick = function() {
        openDataDailyDetailModal(
            cellRecords,
            `${regLabel} · ${srcLabel} — Tất cả (${cellRecords.length} ca)`,
            () => renderThongKeAvgDayBreakdown(targetRegion, targetSource)
        );
    };
    totalCard.innerHTML = `
        <div class="summary-total-left">
            <div class="summary-total-title">Tổng cộng (Xem tất cả ➔)</div>
            <div class="summary-total-sub">${tkEscapeHtml(spanText)} · TB: ${formatAvgRate(avg)} ca/ngày</div>
        </div>
        <div class="summary-day-right">
            <span class="summary-total-val">${formatNumber(cellRecords.length)} ca</span>
        </div>
    `;
    frag.appendChild(totalCard);

    bodyEl.replaceChildren(frag);
    const modal = document.getElementById('pivotListModal');
    if (modal) modal.style.display = 'flex';
}

function showThongKeAvgDayDetails(targetRegion, targetSource, dayNum) {
    const cellRecords = getThongKeAvgRecords(targetRegion, targetSource);
    const dayRecords = cellRecords.filter(row => (Number(row['Ngay']) || 0) === dayNum);
    if (dayRecords.length === 0) return;

    const regLabel = targetRegion === '__ALL__' ? 'Tất cả khu vực' : targetRegion;
    const srcLabel = targetSource === '__ALL__' ? 'Tất cả nguồn' : targetSource;
    const dayLabel = dayNum > 0 ? `Ngày ${dayNum}` : 'Không rõ ngày';

    openDataDailyDetailModal(
        dayRecords,
        `${regLabel} · ${srcLabel} · ${dayLabel} (${dayRecords.length} ca)`,
        () => renderThongKeAvgDayBreakdown(targetRegion, targetSource)
    );
}

function exportThongKeAvgMatrixToCSV() {
    exportTKTableToCSV('tkAvgMatrixTable', 'tb_tinh_nguon_datadaily_');
}

function toggleThongKePivotBuilder() {
    const builder = document.getElementById('tkPivotBuilder');
    const btn = document.getElementById('btnToggleTKPivotBuilder');
    if (!builder || !btn) return;
    const isHidden = builder.classList.toggle('hidden');
    if (isHidden) {
        btn.innerHTML = '⚙️ Tùy biến Pivot (Hiện)';
        btn.classList.add('collapsed');
    } else {
        btn.innerHTML = '⚙️ Tùy biến Pivot (Ẩn)';
        btn.classList.remove('collapsed');
        renderTKPivotFields();
    }
}

function resetThongKePivotDefaults() {
    tkPivotRows = ['Khu vực'];
    tkPivotCols = ['Ngay'];
    tkPivotVals = ['Retailer ID'];
    const aggrEl = document.getElementById('tkPivotAggrType');
    if (aggrEl) aggrEl.value = 'count';
    updateTKPivotDropZonesUI();
    calculateThongKePivot();
}

function clearThongKePivotSettings() {
    tkPivotRows = [];
    tkPivotCols = [];
    tkPivotVals = [];
    updateTKPivotDropZonesUI();
    calculateThongKePivot();
}

function exportTKTableToCSV(tableId, filePrefix) {
    const table = document.getElementById(tableId);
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
            const text = cell.innerText.replace(/"/g, '""');
            const colspan = cell.colSpan || 1;
            rowData.push(`"${text}"`);
            for (let k = 1; k < colspan; k++) {
                rowData.push('""');
            }
        }
        csvContent += rowData.join('\t') + '\r\n';
    }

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
    link.setAttribute('download', filePrefix + new Date().toISOString().slice(0, 10) + '.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
}

function exportThongKePivotToCSV() {
    exportTKTableToCSV('tkPivotResultTable', 'pivot_datadaily_');
}

function openDataDailyDetailModal(cellRecords, titleText, onBack = null) {
    if (!cellRecords || cellRecords.length === 0) return;

    const titleEl = document.getElementById('pivotListModalTitle');
    if (titleEl) titleEl.innerText = titleText;

    const bodyEl = document.getElementById('pivotListModalBody');
    if (!bodyEl) return;
    bodyEl.innerHTML = '';

    if (typeof onBack === 'function') {
        const backBtn = document.createElement('button');
        backBtn.type = 'button';
        backBtn.className = 'tk-modal-back-btn';
        backBtn.innerText = '⬅️ Quay lại theo ngày';
        backBtn.onclick = onBack;
        bodyEl.appendChild(backBtn);
    }

    window.pivotDetailList = cellRecords;

    cellRecords.forEach((row, idx) => {
        const card = document.createElement('div');
        card.className = 'pivot-detail-card';
        card.onclick = function() {
            openDetailFromPivot(idx);
        };

        const id = tkEscapeHtml(row['Retailer ID'] || '-');
        const region = tkEscapeHtml(row['Khu vực'] || '-');
        const source = tkEscapeHtml(row['Nguồn data'] || '-');
        const product = tkEscapeHtml(row['Product'] || '-');
        const staff = tkEscapeHtml(row['Người xử lý'] || '-');
        const status = tkEscapeHtml(row['Tình trạng xử lý'] || '-');
        const createdTime = tkEscapeHtml(row['Thời gian tạo'] || '-');

        card.innerHTML = `
            <div class="pivot-card-header">
                <span>Retailer ID: ${id}</span>
                <span style="font-size:12px; color:#3b82f6; font-weight: 600;">Xem chi tiết ➔</span>
            </div>
            <div class="pivot-card-body">
                <div><strong>Khu vực:</strong> ${region}</div>
                <div><strong>Nguồn / Product:</strong> ${source} · ${product}</div>
                <div><strong>Nhân sự:</strong> ${staff}</div>
                <div><strong>Trạng thái:</strong> ${status} · ${createdTime}</div>
            </div>
        `;
        bodyEl.appendChild(card);
    });

    const modal = document.getElementById('pivotListModal');
    if (modal) modal.style.display = 'flex';
}

function showThongKePivotCellDetails(el) {
    const valStr = el.innerText.trim();
    if (!valStr || valStr === '0' || valStr === '-') return;

    const rowKey = el.dataset.row;
    const colKey = el.dataset.col;
    const dataset = tkPivotFilteredData || tkPivotRawData;
    if (!dataset || dataset.length === 0) return;

    const cellRecords = dataset.filter(row => {
        let matchRow = true;
        if (rowKey && rowKey !== 'Tất cả' && tkPivotRows.length > 0) {
            const rValues = rowKey.split('|||');
            matchRow = tkPivotRows.every((f, idx) => String(row[f] || '-') === rValues[idx]);
        }
        let matchCol = true;
        if (colKey && colKey !== 'Tổng' && tkPivotCols.length > 0) {
            const cValues = colKey.split('|||');
            matchCol = tkPivotCols.every((f, idx) => String(row[f] || '-') === cValues[idx]);
        }
        return matchRow && matchCol;
    });

    openDataDailyDetailModal(cellRecords, `Danh sách chi tiết datadaily (${cellRecords.length} dòng)`);
}
