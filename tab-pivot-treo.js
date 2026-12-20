// --- TAB PIVOT DATA TREO ---

function fetchPivotData() {
    document.getElementById('loading').style.display = 'block';
    document.getElementById('loading').innerText = "⏳ Đang đọc Dữ liệu Retailer trực tiếp từ Google Sheets...";

    fetchSheetDataDirect('data')
        .then(data => {
            cacheData['data'] = data;
            saveToSessionCache('data', data);
            document.getElementById('loading').style.display = 'none';
            initPivotWorkspace(data);
        })
        .catch(error => {
            console.error("fetchPivotData error:", error);
            document.getElementById('loading').innerText = "❌ Không thể kết nối tới Google Sheets!";
        });
}

function initPivotWorkspace(data) {
    let cleanedData = data.map(row => {
        let newRow = {...row};
        if (newRow['Người xử lý']) {
            let parts = String(newRow['Người xử lý']).split('-');
            if (parts.length >= 2) {
                newRow['Người xử lý'] = parts[1].trim();
            }
        }
        
        ['Thời gian checkin', 'Thời gian checkout', 'Thời gian tạo'].forEach(col => {
            if (newRow[col]) {
                let t = String(newRow[col]).trim();
                if (t.includes('T') && t.endsWith('Z')) {
                    let d = new Date(t);
                    if (!isNaN(d)) {
                        let dd = String(d.getDate()).padStart(2, '0');
                        let mm = String(d.getMonth() + 1).padStart(2, '0');
                        let yyyy = d.getFullYear();
                        newRow[col] = `${dd}/${mm}/${yyyy}`;
                    }
                } else if (t.includes(' ') && t.includes('/')) {
                    newRow[col] = t.split(' ')[0];
                }
            }
        });
        
        return newRow;
    });
    
    pivotRawData = cleanedData;
    
    if (cleanedData.length > 0) {
        const updateKey = typeof getUpdateTimestamp === 'function' ? getUpdateTimestamp(cleanedData) : Object.keys(cleanedData[0]).find(k => k.toUpperCase().includes("UPDATE"));
        if (updateKey) {
            window.lastUpdateTimestamp = updateKey;
            document.getElementById('lastUpdated').innerText = '🕒 ' + updateKey;
        } else if (window.lastUpdateTimestamp) {
            document.getElementById('lastUpdated').innerText = '🕒 ' + window.lastUpdateTimestamp;
        }
    }
    
    setupFilters(pivotRawData);
    
    if (pivotRows.length === 0 && pivotCols.length === 0 && pivotVals.length === 0) {
        pivotRows = ['Người xử lý'];
        pivotCols = ['Tỉnh/Thành phố'];
    }
    
    updateDropZonesUI();
    applyFilters();
}

function renderPivotFields() {
    if (!pivotRawData || pivotRawData.length === 0) return;
    
    const fieldsContainer = document.getElementById('pivotFieldsList');
    fieldsContainer.innerHTML = '';
    
    const allFields = Object.keys(pivotRawData[0]).filter(f => typeof isUpdateKey === 'function' ? !isUpdateKey(f) : !f.toUpperCase().includes('UPDATE'));
    
    allFields.forEach(field => {
        const isRow = pivotRows.includes(field);
        const isCol = pivotCols.includes(field);
        
        const card = document.createElement('div');
        card.className = 'pivot-field-card';
        card.setAttribute('draggable', 'true');
        card.dataset.field = field;
        
        card.addEventListener('dragstart', handleDragStart);
        
        card.innerHTML = `
            <span>☰ ${field}</span>
            <div class="pivot-field-actions">
                <button class="btn-field-add" onclick="toggleFieldQuick('${field.replace(/'/g, "\\'")}', 'row')">${isRow ? '✕ H' : '+H'}</button>
                <button class="btn-field-add" onclick="toggleFieldQuick('${field.replace(/'/g, "\\'")}', 'col')">${isCol ? '✕ C' : '+C'}</button>
            </div>
        `;
        fieldsContainer.appendChild(card);
    });
}

function toggleFieldQuick(field, targetZone) {
    if (targetZone === 'row') {
        const idx = pivotRows.indexOf(field);
        if (idx > -1) {
            pivotRows.splice(idx, 1);
        } else {
            pivotCols = pivotCols.filter(f => f !== field);
            pivotRows.push(field);
        }
    } else if (targetZone === 'col') {
        const idx = pivotCols.indexOf(field);
        if (idx > -1) {
            pivotCols.splice(idx, 1);
        } else {
            pivotRows = pivotRows.filter(f => f !== field);
            pivotCols.push(field);
        }
    }
    updateDropZonesUI();
    calculatePivot();
}

function handleDragStart(e) {
    dragSrcField = e.target.dataset.field || e.target.closest('.pivot-field-card').dataset.field;
    e.dataTransfer.setData('text/plain', dragSrcField);
    e.dataTransfer.effectAllowed = 'move';
}

function allowDrop(e) {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
}

function dragEnter(e) {
    e.preventDefault();
    const zone = e.target.closest('.pivot-dropzone');
    if (zone) zone.classList.add('drag-over');
}

function dragLeave(e) {
    const zone = e.target.closest('.pivot-dropzone');
    if (zone) zone.classList.remove('drag-over');
}

function handleDrop(e, targetZone) {
    e.preventDefault();
    const zone = e.target.closest('.pivot-dropzone');
    if (zone) zone.classList.remove('drag-over');
    
    const field = e.dataTransfer.getData('text/plain') || dragSrcField;
    if (!field) return;
    
    pivotRows = pivotRows.filter(f => f !== field);
    pivotCols = pivotCols.filter(f => f !== field);
    pivotVals = pivotVals.filter(f => f !== field);
    
    if (targetZone === 'row') {
        if (!pivotRows.includes(field)) pivotRows.push(field);
    } else if (targetZone === 'col') {
        if (!pivotCols.includes(field)) pivotCols.push(field);
    } else if (targetZone === 'val') {
        pivotVals = [field];
    }
    
    updateDropZonesUI();
    calculatePivot();
}

function removeFieldFromZone(field, zone) {
    if (zone === 'row') {
        pivotRows = pivotRows.filter(f => f !== field);
    } else if (zone === 'col') {
        pivotCols = pivotCols.filter(f => f !== field);
    } else if (zone === 'val') {
        pivotVals = [];
    }
    updateDropZonesUI();
    calculatePivot();
}

function updateDropZonesUI() {
    const rowZone = document.getElementById('rowDropZone');
    renderZoneItems(rowZone, pivotRows, 'row', 'Kéo trường làm hàng dọc ở đây');
    
    const colZone = document.getElementById('colDropZone');
    renderZoneItems(colZone, pivotCols, 'col', 'Kéo trường làm cột ngang ở đây');
    
    const valZone = document.getElementById('valDropZone');
    renderZoneItems(valZone, pivotVals, 'val', 'Kéo trường tính toán ở đây');
    
    renderPivotFields();
}

function renderZoneItems(zoneElement, itemsArray, zoneName, placeholder) {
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
            <button class="remove-btn" onclick="removeFieldFromZone('${item.replace(/'/g, "\\'")}', '${zoneName}')">×</button>
        `;
        zoneElement.appendChild(badge);
    });
}

function calculatePivot() {
    if (!pivotRawData || pivotRawData.length === 0) return;
    
    const thead = document.getElementById('pivotTableHead');
    const tbody = document.getElementById('pivotTableBody');
    thead.innerHTML = '';
    tbody.innerHTML = '';
    
    if (pivotRows.length === 0 && pivotCols.length === 0) {
        thead.innerHTML = '<tr><th>Bảng Pivot</th></tr>';
        tbody.innerHTML = '<tr><td style="text-align: center; color: #64748b; font-style: italic; padding: 30px;">Chưa cấu hình Pivot Table. Hãy kéo/bấm chọn các trường dữ liệu ở cột bên trái.</td></tr>';
        document.getElementById('pivotCountInfo').innerText = '';
        return;
    }
    
    const aggrType = document.getElementById('pivotAggrType').value;
    const valField = pivotVals.length > 0 ? pivotVals[0] : null;
    
    const dataset = pivotFilteredData || pivotRawData;
    
    const rowKeysSet = new Set();
    const colKeysSet = new Set();
    
    dataset.forEach(row => {
        if (pivotRows.length > 0) {
            rowKeysSet.add(pivotRows.map(f => String(row[f] || '-')).join('|||'));
        }
        if (pivotCols.length > 0) {
            colKeysSet.add(pivotCols.map(f => String(row[f] || '-')).join('|||'));
        }
    });
    
    let rowKeysList = Array.from(rowKeysSet).sort(smartSort);
    let colKeysList = Array.from(colKeysSet).sort(smartSort);
    
    let actualRowKeys = pivotRows.length > 0 ? rowKeysList : ['Tất cả'];
    let actualColKeys = pivotCols.length > 0 ? colKeysList : ['Tổng'];
    
    const pivotTable = {};
    const rowTotals = {};
    const colTotals = {};
    let grandTotal = 0;
    
    dataset.forEach(row => {
        const rKey = pivotRows.length > 0 ? pivotRows.map(f => String(row[f] || '-')).join('|||') : 'Tất cả';
        const cKey = pivotCols.length > 0 ? pivotCols.map(f => String(row[f] || '-')).join('|||') : 'Tổng';
        
        let val = 1;
        if (valField) {
            val = Number(row[valField]);
            if (isNaN(val)) val = 0;
        }
        
        if (aggrType === 'count') {
            val = (valField && (row[valField] === undefined || row[valField] === null || row[valField] === "")) ? 0 : 1;
        }
        
        pivotTable[rKey] = pivotTable[rKey] || {};
        pivotTable[rKey][cKey] = (pivotTable[rKey][cKey] || 0) + val;
        
        rowTotals[rKey] = (rowTotals[rKey] || 0) + val;
        colTotals[cKey] = (colTotals[cKey] || 0) + val;
        grandTotal += val;
    });
    
    let headHTML = '<tr>';
    if (pivotRows.length > 0) {
        pivotRows.forEach(field => {
            headHTML += `<th style="text-align: left;">${field}</th>`;
        });
    } else {
        headHTML += `<th style="text-align: left;">Dữ liệu</th>`;
    }
    
    actualColKeys.forEach(colKey => {
        const colLabel = colKey.split('|||').join(' - ');
        headHTML += `<th>${colLabel}</th>`;
    });
    
    if (pivotCols.length > 0) {
        headHTML += `<th>Tổng cộng</th>`;
    }
    headHTML += '</tr>';
    thead.innerHTML = headHTML;
    
    let bodyHTML = '';
    actualRowKeys.forEach(rowKey => {
        bodyHTML += '<tr>';
        
        if (pivotRows.length > 0) {
            const rowVals = rowKey.split('|||');
            rowVals.forEach(val => {
                bodyHTML += `<td class="row-label">${val}</td>`;
            });
        } else {
            bodyHTML += `<td class="row-label">Tất cả dữ liệu</td>`;
        }
        
        actualColKeys.forEach(colKey => {
            const cellVal = (pivotTable[rowKey] && pivotTable[rowKey][colKey]) || 0;
            bodyHTML += `<td class="pivot-val-cell" data-row="${rowKey.replace(/"/g, '&quot;')}" data-col="${colKey.replace(/"/g, '&quot;')}" onclick="showPivotCellDetails(this)">${formatNumber(cellVal)}</td>`;
        });
        
        if (pivotCols.length > 0) {
            const rTotal = rowTotals[rowKey] || 0;
            bodyHTML += `<td class="pivot-val-cell pivot-row-total-cell" data-row="${rowKey.replace(/"/g, '&quot;')}" data-col="Tổng" onclick="showPivotCellDetails(this)">${formatNumber(rTotal)}</td>`;
        }
        
        bodyHTML += '</tr>';
    });
    
    let footerHTML = '<tr class="total-row">';
    const rowSpanCount = pivotRows.length > 0 ? pivotRows.length : 1;
    footerHTML += `<td colspan="${rowSpanCount}" style="text-align: left; font-weight: bold;">Tổng cộng</td>`;
    
    actualColKeys.forEach(colKey => {
        const cTotal = colTotals[colKey] || 0;
        footerHTML += `<td class="pivot-val-cell" data-row="Tất cả" data-col="${colKey.replace(/"/g, '&quot;')}" onclick="showPivotCellDetails(this)">${formatNumber(cTotal)}</td>`;
    });
    
    if (pivotCols.length > 0) {
        footerHTML += `<td class="grand-total-cell" data-row="Tất cả" data-col="Tổng" onclick="showPivotCellDetails(this)">${formatNumber(grandTotal)}</td>`;
    }
    footerHTML += '</tr>';
    tbody.innerHTML = bodyHTML + footerHTML;
    
    let valLabel = valField ? ` [${valField}]` : '';
    let typeLabel = aggrType === 'sum' ? 'Tổng' : 'Đếm';
    document.getElementById('pivotCountInfo').innerText = `Tổng số dòng phân tích: ${dataset.length} dòng | Kết quả (${typeLabel}${valLabel}): ${formatNumber(grandTotal)}`;
}

function clearPivotSettings() {
    pivotRows = [];
    pivotCols = [];
    pivotVals = [];
    updateDropZonesUI();
    
    document.getElementById('pivotTableHead').innerHTML = '<tr><th>Bảng Pivot</th></tr>';
    document.getElementById('pivotTableBody').innerHTML = '<tr><td style="text-align: center; color: #64748b; font-style: italic; padding: 30px;">Chưa cấu hình Pivot Table. Hãy kéo/bấm chọn các trường dữ liệu ở cột bên trái.</td></tr>';
    document.getElementById('pivotCountInfo').innerText = '';
}

function exportPivotToCSV() {
    const table = document.getElementById('pivotResultTable');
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
    link.setAttribute("download", "report_pivot_" + new Date().toISOString().slice(0,10) + ".csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}

function showPivotCellDetails(el) {
    const valStr = el.innerText.trim();
    if (valStr === '0' || valStr === '-' || valStr === '') return;
    
    const rowKey = el.dataset.row;
    const colKey = el.dataset.col;
    
    const dataset = pivotFilteredData || pivotRawData;
    if (!dataset) return;
    
    let cellRecords = dataset.filter(row => {
        let matchRow = true;
        if (rowKey && rowKey !== 'Tất cả' && pivotRows.length > 0) {
            const rValues = rowKey.split('|||');
            matchRow = pivotRows.every((f, idx) => String(row[f] || '-') === rValues[idx]);
        }
        
        let matchCol = true;
        if (colKey && colKey !== 'Tổng' && pivotCols.length > 0) {
            const cValues = colKey.split('|||');
            matchCol = pivotCols.every((f, idx) => String(row[f] || '-') === cValues[idx]);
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
        const source = row['Nguồn data'] || '-';
        const location = row['Địa điểm'] || '-';
        const createdTime = row['Thời gian tạo'] || '-';
        
        card.innerHTML = `
            <div class="pivot-card-header">
                <span>Retailer ID: ${id}</span>
                <span style="font-size:12px; color:#3b82f6; font-weight: 600;">Xem chi tiết ➔</span>
            </div>
            <div class="pivot-card-body">
                <div><strong>Nhân sự:</strong> ${staff}</div>
                <div><strong>Nguồn:</strong> ${source}</div>
                <div><strong>Địa điểm:</strong> ${location}</div>
                <div><strong>Thời Gian Tạo:</strong> ${createdTime}</div>
            </div>
        `;
        bodyEl.appendChild(card);
    });
    
    document.getElementById('pivotListModal').style.display = 'flex';
}

function togglePivotWorkspace() {
    const builder = document.getElementById('pivotWorkspace');
    const btn = document.getElementById('btnTogglePivotWorkspace');
    if (!builder || !btn) return;
    
    const isHidden = builder.classList.toggle('hidden');
    window.isPivotTreoVisible = !isHidden;
    
    if (isHidden) {
        btn.innerHTML = '⚙️ Tùy biến Pivot Table (Hiện)';
        btn.classList.add('collapsed');
    } else {
        btn.innerHTML = '⚙️ Tùy biến Pivot Table (Ẩn)';
        btn.classList.remove('collapsed');
        if (typeof renderPivotFields === 'function') renderPivotFields();
        if (typeof calculatePivot === 'function') calculatePivot();
    }
}
