// --- CORE GLOBAL STATE, GOOGLE SHEETS DIRECT SERVICE & SWITCHERS ---
var CRM_SPREADSHEET_ID = '1j7zhKDWEty1tAqDy6mX6-zxkjp_TVnAE7RPqXKDsvnM';
var SPREADSHEET_ID = '1mEuMm3Pntsn3HenWQ33aNlRG50W9daVM5HjrV9pmxY8';
var TARGET_SHEET = 'Chi tiết công MN (Tỉnh & HCM)';
var DUAL_CYCLE_SHEET = 'ChamCong_2ChuKy';
var KPI_ALL_SHEET = 'KPI all team offline';
var HIEUSUAT_SHEET = 'dataCongMNTinh';
var BOT_CREDENTIALS_URL = "https://script.google.com/macros/s/AKfycbwHmR0xSG4uZrBdyPrv-lypX5qjP1bOC2Ca1_8vY1oRfIAe_LeFnJa7wAWrGzCmPrU/exec?action=getBotCredentials&apiKey=my_secret_token_2026";

window.CRM_SPREADSHEET_ID = CRM_SPREADSHEET_ID;
window.SPREADSHEET_ID = SPREADSHEET_ID;
window.TARGET_SHEET = TARGET_SHEET;
window.DUAL_CYCLE_SHEET = DUAL_CYCLE_SHEET;
window.BOT_CREDENTIALS_URL = BOT_CREDENTIALS_URL;

var SA_CONFIG = null;
var botAuthPromise = null;
var directTokenCache = { token: null, expiresAt: 0 };
var directTokenPromise = null;
var _inflightSheetRequests = {};

async function getBotAuthData(forceRefresh = false) {
    if (!forceRefresh && SA_CONFIG && SA_CONFIG.client_email && SA_CONFIG.private_key) {
        return SA_CONFIG;
    }
    if (!forceRefresh) {
        try {
            const cached = sessionStorage.getItem('crm_bot_auth_v1');
            if (cached) {
                const parsed = JSON.parse(cached);
                if (parsed && (parsed.access_token || (parsed.client_email && parsed.private_key))) {
                    if (parsed.client_email) {
                        SA_CONFIG = parsed;
                        window.SA_CONFIG = SA_CONFIG;
                    }
                    return parsed;
                }
            }
        } catch (e) {}
    }

    if (!botAuthPromise) {
        botAuthPromise = (async () => {
            try {
                const res = await fetch(BOT_CREDENTIALS_URL);
                if (!res.ok) throw new Error(`Lỗi tải Bot Auth: HTTP ${res.status}`);
                const json = await res.json();
                if (json && json.status === 'success') {
                    let result = null;
                    if (json.access_token) {
                        result = { access_token: json.access_token, expires_in: json.expires_in || 3300 };
                    } else if (json.credentials) {
                        result = {
                            client_email: json.credentials.client_email,
                            private_key: json.credentials.private_key
                        };
                        SA_CONFIG = result;
                        window.SA_CONFIG = SA_CONFIG;
                    }
                    if (result) {
                        try {
                            sessionStorage.setItem('crm_bot_auth_v1', JSON.stringify(result));
                        } catch (e) {}
                        return result;
                    }
                }
                throw new Error((json && json.message) || 'Phản hồi không hợp lệ từ Bot API');
            } finally {
                botAuthPromise = null;
            }
        })();
    }
    return await botAuthPromise;
}

async function getBotCredentials() {
    return await getBotAuthData();
}

async function getDirectAccessToken(forceRefresh = false) {
    const now = Math.floor(Date.now() / 1000);
    if (!forceRefresh && directTokenCache.token && directTokenCache.expiresAt > now + 300) {
        return directTokenCache.token;
    }
    if (forceRefresh) {
        directTokenCache = { token: null, expiresAt: 0 };
    }
    if (directTokenPromise) {
        return await directTokenPromise;
    }

    directTokenPromise = (async () => {
        try {
            const saConfig = await getBotAuthData(forceRefresh);
            if (saConfig && saConfig.access_token) {
                directTokenCache.token = saConfig.access_token;
                directTokenCache.expiresAt = now + (saConfig.expires_in || 3300);
                return saConfig.access_token;
            }

            function base64UrlEncode(str) {
                return btoa(unescape(encodeURIComponent(str))).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
            }

            function base64UrlEncodeBuffer(buffer) {
                let binary = '';
                const bytes = new Uint8Array(buffer);
                for (let i = 0; i < bytes.byteLength; i++) {
                    binary += String.fromCharCode(bytes[i]);
                }
                return btoa(binary).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
            }

            const header = { alg: 'RS256', typ: 'JWT' };
            const payload = {
                iss: saConfig.client_email,
                scope: 'https://www.googleapis.com/auth/spreadsheets',
                aud: 'https://oauth2.googleapis.com/token',
                exp: now + 3600,
                iat: now
            };

            const unsignedToken = `${base64UrlEncode(JSON.stringify(header))}.${base64UrlEncode(JSON.stringify(payload))}`;
            const pemContents = saConfig.private_key
                .replace(/-----BEGIN PRIVATE KEY-----/g, '')
                .replace(/-----END PRIVATE KEY-----/g, '')
                .replace(/\s+/g, '');

            const binaryDerString = atob(pemContents);
            const binaryDer = new Uint8Array(binaryDerString.length);
            for (let i = 0; i < binaryDerString.length; i++) {
                binaryDer[i] = binaryDerString.charCodeAt(i);
            }

            const cryptoKey = await window.crypto.subtle.importKey(
                'pkcs8',
                binaryDer.buffer,
                { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
                false,
                ['sign']
            );

            const signature = await window.crypto.subtle.sign(
                'RSASSA-PKCS1-v1_5',
                cryptoKey,
                new TextEncoder().encode(unsignedToken)
            );

            const jwt = `${unsignedToken}.${base64UrlEncodeBuffer(signature)}`;
            const response = await fetch('https://oauth2.googleapis.com/token', {
                method: 'POST',
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                body: `grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Ajwt-bearer&assertion=${jwt}`
            });

            if (!response.ok) {
                const errText = await response.text();
                throw new Error(`OAuth2 Token Error (${response.status}): ${errText}`);
            }

            const tokenData = await response.json();
            directTokenCache.token = tokenData.access_token;
            directTokenCache.expiresAt = now + (tokenData.expires_in || 3600);
            return tokenData.access_token;
        } finally {
            directTokenPromise = null;
        }
    })();

    return await directTokenPromise;
}

window.getBotAuthData = getBotAuthData;
window.getBotCredentials = getBotCredentials;
window.getDirectAccessToken = getDirectAccessToken;

// Khởi động lấy token sớm trong nền ngay khi load core.js
try {
    getDirectAccessToken().catch(err => console.warn('Token prefetch warning:', err));
} catch (e) {}

async function fetchGoogleSheetValues(spreadsheetId, range, valueRenderOption = 'FORMATTED_VALUE') {
    let token = await getDirectAccessToken(false);
    const encodedRange = encodeURIComponent(range);
    const url = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodedRange}?valueRenderOption=${valueRenderOption}`;
    let res = await fetch(url, { headers: { 'Authorization': `Bearer ${token}` } });
    if (res.status === 401) {
        try { sessionStorage.removeItem('crm_bot_auth_v1'); } catch (e) {}
        token = await getDirectAccessToken(true);
        res = await fetch(url, { headers: { 'Authorization': `Bearer ${token}` } });
    }
    if (!res.ok) {
        const errBody = await res.text().catch(() => '');
        throw new Error(`Google Sheets API Error (${res.status}): ${errBody.slice(0, 180)}`);
    }
    const json = await res.json();
    return json.values || [];
}

async function batchFetchGoogleSheetValues(spreadsheetId, ranges, valueRenderOption = 'FORMATTED_VALUE') {
    let token = await getDirectAccessToken(false);
    const queryRanges = ranges.map(r => `ranges=${encodeURIComponent(r)}`).join('&');
    const url = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values:batchGet?${queryRanges}&valueRenderOption=${valueRenderOption}`;
    let res = await fetch(url, { headers: { 'Authorization': `Bearer ${token}` } });
    if (res.status === 401) {
        try { sessionStorage.removeItem('crm_bot_auth_v1'); } catch (e) {}
        token = await getDirectAccessToken(true);
        res = await fetch(url, { headers: { 'Authorization': `Bearer ${token}` } });
    }
    if (!res.ok) {
        const errBody = await res.text().catch(() => '');
        throw new Error(`Google Sheets batchGet Error (${res.status}): ${errBody.slice(0, 180)}`);
    }
    const json = await res.json();
    return (json.valueRanges || []).map(vr => vr.values || []);
}

window.fetchGoogleSheetValues = fetchGoogleSheetValues;
window.batchFetchGoogleSheetValues = batchFetchGoogleSheetValues;

window._spreadsheetTabsCache = window._spreadsheetTabsCache || {};
window._chamCongCycleContextCache = window._chamCongCycleContextCache || {};

async function getSpreadsheetTabs(spreadsheetId, forceRefresh = false) {
    if (!forceRefresh && Array.isArray(window._spreadsheetTabsCache[spreadsheetId])) {
        return window._spreadsheetTabsCache[spreadsheetId];
    }
    let token = await getDirectAccessToken(false);
    const url = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}?fields=sheets.properties.title`;
    let res = await fetch(url, { headers: { 'Authorization': `Bearer ${token}` } });
    if (res.status === 401) {
        try { sessionStorage.removeItem('crm_bot_auth_v1'); } catch (e) {}
        token = await getDirectAccessToken(true);
        res = await fetch(url, { headers: { 'Authorization': `Bearer ${token}` } });
    }
    if (!res.ok) return [];
    const json = await res.json();
    const titles = (json.sheets || []).map(s => s?.properties?.title).filter(Boolean);
    window._spreadsheetTabsCache[spreadsheetId] = titles;
    return titles;
}

function getVnWeekdayLabel(year, month1Based, day) {
    const labels = ['CN', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];
    return labels[new Date(year, month1Based - 1, day).getDay()];
}

function shiftYearMonth(year, month1Based, deltaMonths) {
    const d = new Date(year, month1Based - 1 + deltaMonths, 1);
    return { year: d.getFullYear(), month: d.getMonth() + 1 };
}

async function detectChamCongSheetContext(targetYear, targetMonth, forceRefresh = false) {
    const y = Number(targetYear) || new Date().getFullYear();
    const m = Number(targetMonth) || (new Date().getMonth() + 1);
    const cacheKey = `${y}-${m}`;
    if (!forceRefresh && window._chamCongCycleContextCache[cacheKey]) {
        return window._chamCongCycleContextCache[cacheKey];
    }

    const prev = shiftYearMonth(y, m, -1);
    const next = shiftYearMonth(y, m, 1);
    const [tabTitles, probeRows] = await Promise.all([
        getSpreadsheetTabs(SPREADSHEET_ID, forceRefresh).catch(() => []),
        fetchGoogleSheetValues(SPREADSHEET_ID, `'${TARGET_SHEET}'!D2:E2`).catch(() => [])
    ]);

    const firstRow = (probeRows && probeRows[0]) || [];
    const d2Thu = String(firstRow[0] || '').trim().toLowerCase();
    const e2Day = parseInt(firstRow[1], 10);

    const expectedPrev26Thu = getVnWeekdayLabel(prev.year, prev.month, 26).toLowerCase();
    const expectedCurr26Thu = getVnWeekdayLabel(y, m, 26).toLowerCase();

    let mode = 'current_month_cycle';
    if (e2Day === 26 || !Number.isFinite(e2Day)) {
        if (d2Thu && d2Thu === expectedCurr26Thu && d2Thu !== expectedPrev26Thu) {
            mode = 'rolled_next_cycle';
        }
    }

    const archivedCandidates = [
        `${TARGET_SHEET} T${m}`,
        `${TARGET_SHEET} T${String(m).padStart(2, '0')}`
    ];
    const archiveSheet = tabTitles.find(t =>
        archivedCandidates.some(cand => t.trim().toLowerCase() === cand.toLowerCase())
    ) || null;

    const ctx = {
        mode,
        archiveSheet,
        targetYear: y,
        targetMonth: m,
        prevYear: prev.year,
        prevMonth: prev.month,
        nextYear: next.year,
        nextMonth: next.month
    };
    window._chamCongCycleContextCache[cacheKey] = ctx;
    return ctx;
}

window.getSpreadsheetTabs = getSpreadsheetTabs;
window.detectChamCongSheetContext = detectChamCongSheetContext;

function parseSheetNumber(val, fallback = 0) {
    if (val === null || val === undefined || val === '') return fallback;
    if (typeof isSheetFormulaError === 'function' && isSheetFormulaError(val)) return fallback;
    const cleaned = String(val).replace(/%/g, '').replace(/,/g, '.').trim();
    if (!cleaned) return fallback;
    const num = Number(cleaned);
    return Number.isFinite(num) ? num : fallback;
}

function isExcludedCoacher8201(staffVal) {
    const s = String(staffVal || '').trim().toLowerCase();
    return s.includes('8201') || s.includes('nguyễn ái quốc');
}

function extractSheetUpdateBanner(metaRows) {
    if (!Array.isArray(metaRows)) return '';
    for (let i = 0; i < metaRows.length; i++) {
        const row = metaRows[i] || [];
        for (let j = 0; j < row.length; j++) {
            const cell = String(row[j] || '').trim();
            if (cell && (typeof isUpdateKey === 'function' ? isUpdateKey(cell) : /UPDATE|CẬP NHẬT/i.test(cell))) {
                return cell;
            }
        }
    }
    return '';
}

function extractAttendanceSummaryTables(rows) {
    let monthlyTable = [];
    let fromDay01List = [];
    if (!Array.isArray(rows) || rows.length === 0) {
        return { monthlyTable, fromDay01List };
    }

    // 1. Tìm bảng tổng hợp chu kỳ lương (26 -> 25): có cột 'Tên NS' và 'OFF CÒN LẠI'
    let monthlyStart = -1;
    for (let i = 0; i < rows.length; i++) {
        const r = rows[i] || [];
        if (String(r[0] || '').trim() === 'Tên NS' && r.some(c => String(c || '').toUpperCase().includes('OFF CÒN LẠI'))) {
            monthlyStart = i;
            break;
        }
    }
    if (monthlyStart !== -1) {
        const headerLen = Math.min(14, (rows[monthlyStart] || []).length || 14);
        for (let i = monthlyStart; i < rows.length; i++) {
            const r = rows[i] || [];
            const name = String(r[0] || '').trim();
            if (i > monthlyStart && !name) break;
            monthlyTable.push(r.slice(0, headerLen));
            if (i > monthlyStart && name.toUpperCase() === 'TỔNG CỘNG') break;
        }
    }

    // 2. Tìm bảng ngày công tính từ ngày 01 (B524:H541): có cột 'Tên NS' và 'Công 26-31'
    let day01Start = -1;
    for (let i = (monthlyStart !== -1 ? monthlyStart + 1 : 0); i < rows.length; i++) {
        const r = rows[i] || [];
        if (String(r[0] || '').trim() === 'Tên NS' && r.some(c => String(c || '').includes('26-31') || String(c || '').includes('cả chu kỳ'))) {
            day01Start = i;
            break;
        }
    }
    if (day01Start !== -1) {
        for (let i = day01Start + 1; i < rows.length; i++) {
            const r = rows[i] || [];
            const staffName = String(r[0] || '').trim();
            if (!staffName) break;
            if (staffName.toUpperCase() === 'TỔNG CỘNG' || staffName === 'Tên NS') break;
            fromDay01List.push({
                'Tên NS': staffName,
                'Họ và tên': staffName,
                'Mã NV': String(r[1] || '').trim(),
                'T công': parseSheetNumber(r[2], 0),
                'Công 26-31': parseSheetNumber(r[3], 0),
                'Công cả chu kỳ': parseSheetNumber(r[4], 0),
                'T phép': parseSheetNumber(r[5], 0),
                'T OFF': parseSheetNumber(r[6], 0),
                _sourceRange: 'B524:H541'
            });
        }
    }

    return { monthlyTable, fromDay01List };
}

window.extractAttendanceSummaryTables = extractAttendanceSummaryTables;

async function fetchSheetDataDirect(tabName) {
    if (_inflightSheetRequests[tabName]) {
        return await _inflightSheetRequests[tabName];
    }

    _inflightSheetRequests[tabName] = (async () => {
        try {
            if (tabName === 'data') {
                const [dataValues, metaValues] = await batchFetchGoogleSheetValues(
                    CRM_SPREADSHEET_ID,
                    ["'data'!A1:M", "'Thống Kê'!A1:A25"]
                );
                if (!dataValues || dataValues.length < 2) return [];
                const headers = dataValues[0].map(h => String(h || '').trim());
                const updateBanner = extractSheetUpdateBanner(metaValues);
                if (updateBanner) window.lastUpdateTimestamp = updateBanner;

                const out = [];
                for (let i = 1; i < dataValues.length; i++) {
                    const r = dataValues[i];
                    if (!r || !r.some(c => String(c || '').trim() !== '')) continue;
                    const obj = {};
                    headers.forEach((h, idx) => {
                        if (!h) return;
                        obj[h] = typeof sanitizeSheetCell === 'function' ? sanitizeSheetCell(r[idx]) : (r[idx] ?? '');
                    });
                    const handler = String(obj['Người xử lý'] || '').trim();
                    if (!handler) continue;
                    if (updateBanner && out.length === 0) {
                        obj[updateBanner] = '';
                    }
                    out.push(obj);
                }
                return out;
            }

            if (tabName === 'atcdalam') {
                const [atcValues, metaValues] = await batchFetchGoogleSheetValues(
                    CRM_SPREADSHEET_ID,
                    ["'atcdalam'!A1:P", "'Thống Kê'!A1:A25"]
                );
                if (!atcValues || atcValues.length < 2) return [];
                const headers = atcValues[0].map(h => String(h || '').trim());
                const updateBanner = extractSheetUpdateBanner(metaValues);
                if (updateBanner) window.lastUpdateTimestamp = updateBanner;

                const out = [];
                for (let i = 1; i < atcValues.length; i++) {
                    const r = atcValues[i];
                    if (!r || !String(r[0] || '').trim()) continue;
                    const obj = {};
                    headers.forEach((h, idx) => {
                        if (!h) return;
                        obj[h] = typeof sanitizeSheetCell === 'function' ? sanitizeSheetCell(r[idx]) : (r[idx] ?? '');
                    });
                    if (isExcludedCoacher8201(obj['Người xử lý'])) continue;
                    if (updateBanner && out.length === 0) {
                        obj[updateBanner] = '';
                    }
                    out.push(obj);
                }
                return out;
            }

            if (tabName === 'thongke') {
                const tkValues = await fetchGoogleSheetValues(CRM_SPREADSHEET_ID, "'Thống Kê'!K3:AQ25");
                const out = [];
                if (tkValues && tkValues.length >= 2) {
                    const headers = tkValues[0].map(h => String(h || '').trim());
                    const hasDayCols = headers.some((h, idx) => idx > 0 && /^\d+$/.test(h));
                    if (hasDayCols) {
                        for (let i = 1; i < tkValues.length; i++) {
                            const r = tkValues[i];
                            const prov = r && r[0] ? String(r[0]).trim() : '';
                            if (!prov) break;
                            const obj = {};
                            headers.forEach((h, idx) => {
                                if (!h) return;
                                const rawVal = r[idx];
                                if (idx === 0 || h === 'Tỉnh/Thành phố' || h === 'Khu vực') {
                                    obj['Tỉnh/Thành phố'] = prov;
                                } else if (rawVal === undefined || rawVal === null || String(rawVal).trim() === '') {
                                    obj[h] = '';
                                } else {
                                    const n = parseSheetNumber(rawVal, NaN);
                                    obj[h] = Number.isFinite(n) ? n : String(rawVal).trim();
                                }
                            });
                            out.push(obj);
                            if (prov === 'Grand Total') break;
                        }
                    }
                }
                const hasRegionRows = out.some(r => r['Tỉnh/Thành phố'] && r['Tỉnh/Thành phố'] !== 'Grand Total');
                if (hasRegionRows) {
                    return out;
                }

                // Fallback tự tổng hợp từ datadaily nếu bảng Pivot trong sheet 'Thống Kê' bị lỗi/chưa có cột ngày
                const dailyRows = await fetchSheetDataDirect('datadaily');
                if (!dailyRows || dailyRows.length === 0) return [];
                const daySet = new Set();
                const regionMap = {};
                dailyRows.forEach(row => {
                    const region = String(row['Khu vực'] || '').trim();
                    const dayNum = Number(row['Ngay']);
                    if (!region || !Number.isFinite(dayNum) || dayNum <= 0) return;
                    daySet.add(dayNum);
                    regionMap[region] = regionMap[region] || {};
                    regionMap[region][dayNum] = (regionMap[region][dayNum] || 0) + 1;
                });
                const days = Array.from(daySet).sort((a, b) => a - b);
                const regions = Object.keys(regionMap).sort((a, b) => a.localeCompare(b, 'vi'));
                const built = [];
                const colTotals = {};
                let grandTotal = 0;
                regions.forEach(reg => {
                    const item = { 'Tỉnh/Thành phố': reg };
                    let rowTotal = 0;
                    days.forEach(d => {
                        const c = regionMap[reg][d] || 0;
                        item[String(d)] = c > 0 ? c : '';
                        rowTotal += c;
                        colTotals[d] = (colTotals[d] || 0) + c;
                    });
                    item['Grand Total'] = rowTotal;
                    grandTotal += rowTotal;
                    built.push(item);
                });
                if (built.length > 0) {
                    const gtRow = { 'Tỉnh/Thành phố': 'Grand Total' };
                    days.forEach(d => { gtRow[String(d)] = colTotals[d] || 0; });
                    gtRow['Grand Total'] = grandTotal;
                    built.push(gtRow);
                }
                return built;
            }

            if (tabName === 'datadaily') {
                const ddValues = await fetchGoogleSheetValues(CRM_SPREADSHEET_ID, "'datadaily'!A1:Z");
                if (!ddValues || ddValues.length < 2) return [];
                const headers = ddValues[0].map((h, idx) => {
                    const rawH = String(h || '').trim();
                    if (rawH === ')' || rawH.toLowerCase() === 'ngày' || rawH.toLowerCase() === 'ngay') {
                        return 'Ngay';
                    }
                    if (!rawH && idx === 16) return 'Ngay';
                    return rawH;
                });
                const out = [];
                for (let i = 1; i < ddValues.length; i++) {
                    const r = ddValues[i];
                    if (!r || !r.some(c => String(c || '').trim() !== '')) continue;
                    const obj = {};
                    headers.forEach((h, idx) => {
                        if (!h) return;
                        const val = typeof sanitizeSheetCell === 'function' ? sanitizeSheetCell(r[idx]) : (r[idx] ?? '');
                        obj[h] = typeof val === 'string' ? val.trim() : val;
                    });
                    if (!String(obj['Retailer ID'] || '').trim()) continue;
                    const handler = String(obj['Người xử lý'] || '').trim();
                    if (!handler) continue;
                    const region = String(obj['Khu vực'] || '').trim().toLowerCase();
                    if (!region || region === 'khác') continue;
                    out.push(obj);
                }
                return out;
            }

            if (tabName === 'hieusuat') {
                const hsValues = await fetchGoogleSheetValues(SPREADSHEET_ID, `'${HIEUSUAT_SHEET}'!A1:AB`);
                if (!hsValues || hsValues.length < 2) return [];
                const headers = hsValues[0].map(h => String(h || '').trim());

                // Bước 1: Parse các dòng hợp lệ (có Retailer ID, bỏ Coacher 8201) và tìm tháng mới nhất trong sheet
                const candidates = [];
                let latestYM = 0; // YYYYMM, ví dụ 202612
                let rawMinIso = '';
                let rawMaxIso = '';
                const maxReasonableYear = new Date().getFullYear() + 1;

                for (let i = 1; i < hsValues.length; i++) {
                    const r = hsValues[i];
                    if (!r || !String(r[0] || '').trim()) continue;
                    const obj = {};
                    headers.forEach((h, idx) => {
                        if (!h) return;
                        obj[h] = typeof sanitizeSheetCell === 'function' ? sanitizeSheetCell(r[idx]) : (r[idx] ?? '');
                    });
                    if (isExcludedCoacher8201(obj['Người xử lý'])) continue;

                    const parsedCI = typeof parseSheetDateTime === 'function'
                        ? (parseSheetDateTime(obj['Thời gian checkin']) || parseSheetDateTime(obj['Thời gian tạo']))
                        : null;

                    if (parsedCI && parsedCI.year >= 2020 && parsedCI.year <= maxReasonableYear) {
                        const ym = parsedCI.year * 100 + parsedCI.month;
                        if (ym > latestYM) latestYM = ym;
                        const ymd = `${parsedCI.year}-${String(parsedCI.month).padStart(2, '0')}-${String(parsedCI.day).padStart(2, '0')}`;
                        if (!rawMinIso || ymd < rawMinIso) rawMinIso = ymd;
                        if (!rawMaxIso || ymd > rawMaxIso) rawMaxIso = ymd;
                    }
                    candidates.push({ obj, parsedCI });
                }

                // Bước 2: Lọc tất cả các ca từ ngày 01 của tháng hiện tại (bao gồm Đã làm / Đang làm / Chưa làm)
                const numericCols = ['Tổng điểm', 'Addon', 'Impact', 'KM', 'HourSP', 'Ngày checkin'];
                const out = [];
                let activeMinIso = '';
                let activeMaxIso = '';
                for (let i = 0; i < candidates.length; i++) {
                    const { obj, parsedCI } = candidates[i];
                    if (latestYM > 0) {
                        if (!parsedCI) continue;
                        const rowYM = parsedCI.year * 100 + parsedCI.month;
                        if (rowYM !== latestYM) continue;
                    }

                    // Chuẩn hóa ngày giờ sang ISO local (YYYY-MM-DDTHH:mm:ss) để mọi hàm new Date(...) đều chạy chuẩn
                    ['Thời gian checkin', 'Thời gian checkout', 'Thời gian chỉnh sửa'].forEach(col => {
                        if (obj[col]) {
                            const dt = typeof parseSheetDateTime === 'function' ? parseSheetDateTime(obj[col]) : null;
                            if (dt) {
                                obj[col] = dt.isoLocal;
                            }
                        }
                    });

                    if ((!obj['Ngày checkin'] || String(obj['Ngày checkin']).trim() === '') && parsedCI) {
                        obj['Ngày checkin'] = parsedCI.day;
                    }

                    if (parsedCI) {
                        const ymd = `${parsedCI.year}-${String(parsedCI.month).padStart(2, '0')}-${String(parsedCI.day).padStart(2, '0')}`;
                        if (!activeMinIso || ymd < activeMinIso) activeMinIso = ymd;
                        if (!activeMaxIso || ymd > activeMaxIso) activeMaxIso = ymd;
                    }

                    numericCols.forEach(col => {
                        if (col in obj) {
                            obj[col] = parseSheetNumber(obj[col], 0);
                        }
                    });

                    out.push(obj);
                }
                if (latestYM > 0) {
                    window.HIEUSUAT_ACTIVE_PERIOD = {
                        ym: latestYM,
                        year: Math.floor(latestYM / 100),
                        month: latestYM % 100,
                        minDate: activeMinIso,
                        maxDate: activeMaxIso,
                        rawMinDate: rawMinIso,
                        rawMaxDate: rawMaxIso
                    };
                }
                return out;
            }

            if (tabName === 'kpi') {
                const availableTabs = await getSpreadsheetTabs(SPREADSHEET_ID).catch(() => []);
                let kpiSheetName = KPI_ALL_SHEET;
                if (Array.isArray(availableTabs) && availableTabs.length > 0 && !availableTabs.includes(KPI_ALL_SHEET)) {
                    if (availableTabs.includes('KPI')) {
                        console.warn(`Không tìm thấy tab '${KPI_ALL_SHEET}', tạm đọc dự phòng từ tab 'KPI'.`);
                        kpiSheetName = 'KPI';
                    } else {
                        return [];
                    }
                }
                const kpiValues = await fetchGoogleSheetValues(SPREADSHEET_ID, `'${kpiSheetName}'!A1:Q100`);
                if (!kpiValues || kpiValues.length < 2) return [];
                const rawHeaders = kpiValues[0].map(h => String(h || '').trim());
                const colIdx = {};
                let pbiUpdateBanner = '';
                rawHeaders.forEach((h, idx) => {
                    colIdx[h.toLowerCase()] = idx;
                    if ((typeof isUpdateKey === 'function' && isUpdateKey(h)) || /cập nhật/i.test(h)) {
                        pbiUpdateBanner = h;
                    }
                });
                if (pbiUpdateBanner) {
                    window.lastKpiUpdateTimestamp = pbiUpdateBanner;
                }

                const getCol = (r, name) => {
                    const i = colIdx[name.toLowerCase()];
                    return (i !== undefined && i < r.length) ? sanitizeSheetCell(r[i]) : '';
                };

                const out = [];
                for (let i = 1; i < kpiValues.length; i++) {
                    const r = kpiValues[i];
                    if (!r) continue;
                    const tenSC = String(getCol(r, 'Tên SC') || '').trim();
                    if (!tenSC || /tổng cộng|trung bình/i.test(tenSC)) continue;

                    const coacher = String(getCol(r, 'Coacher') || '').trim();
                    if (!coacher.toLowerCase().includes('nguyễn ái quốc')) continue;

                    const level = String(getCol(r, 'Level') || '').trim();
                    const daLam = parseSheetNumber(getCol(r, 'Đã làm'), 0);
                    const actImpact = parseSheetNumber(getCol(r, 'Act impact'), 0);
                    const kpiActive = parseSheetNumber(getCol(r, 'KPI active'), 0);
                    const activeVal = parseSheetNumber(getCol(r, 'active'), 0);
                    const kpiTongTarget = parseSheetNumber(getCol(r, 'KPI tổng'), 0);
                    const tongDiem = parseSheetNumber(getCol(r, 'Tổng điểm'), 0);
                    const kpiAddonTarget = parseSheetNumber(getCol(r, 'KPI addon'), 0);
                    const diemAddon = parseSheetNumber(getCol(r, 'Điểm addon'), 0);

                    const pctImpactNum = daLam > 0 ? (actImpact / daLam) * 100 : 0;
                    const pctKpiActiveNum = kpiActive > 0
                        ? (activeVal / kpiActive) * 100
                        : parseSheetNumber(getCol(r, '% KPI active'), 0);
                    const pctDiemTongNum = kpiTongTarget > 0
                        ? (tongDiem / kpiTongTarget) * 100
                        : parseSheetNumber(getCol(r, '% Điểm tổng'), 0);
                    const pctDiemAddonNum = kpiAddonTarget > 0
                        ? (diemAddon / kpiAddonTarget) * 100
                        : parseSheetNumber(getCol(r, '% Điểm addon'), 0);
                    const kpiTongOverallNum = (pctDiemTongNum * 0.7) + (pctDiemAddonNum * 0.3);

                    out.push({
                        'Tên SC': tenSC,
                        'Level': level,
                        'Đã làm': daLam,
                        'Act impact': actImpact,
                        '% impact': pctImpactNum.toFixed(2) + '%',
                        'KPI active': kpiActive,
                        'active': activeVal,
                        '% KPI active': pctKpiActiveNum.toFixed(2) + '%',
                        'KPI tổng': kpiTongTarget,
                        'Tổng điểm': tongDiem,
                        '% Điểm tổng': pctDiemTongNum.toFixed(2) + '%',
                        'KPI addon': kpiAddonTarget,
                        'Điểm addon': diemAddon,
                        '% Điểm addon': pctDiemAddonNum.toFixed(2) + '%',
                        'KPI Tổng': kpiTongOverallNum.toFixed(2) + '%'
                    });
                }
                return out;
            }

            if (tabName === 'ngaycong') {
                const now = new Date();
                const period = window.HIEUSUAT_ACTIVE_PERIOD || {
                    year: now.getFullYear(),
                    month: now.getMonth() + 1
                };
                const [rows, cycleCtx, tabs] = await Promise.all([
                    fetchGoogleSheetValues(SPREADSHEET_ID, `'${TARGET_SHEET}'!B495:O650`),
                    detectChamCongSheetContext(period.year, period.month).catch(() => null),
                    getSpreadsheetTabs(SPREADSHEET_ID).catch(() => [])
                ]);
                const { monthlyTable, fromDay01List } = extractAttendanceSummaryTables(rows);
                if (monthlyTable.length > 0) {
                    window.chamCongMonthlyData = monthlyTable;
                }

                // Ưu tiên đọc Bảng 2 (01 -> cuối tháng) từ sheet 2 chu kỳ 'ChamCong_2ChuKy' nếu có và khớp tháng KPI
                const hasDualCycleSheet = Array.isArray(tabs) && tabs.some(t => String(t).trim().toLowerCase() === DUAL_CYCLE_SHEET.toLowerCase());
                if (hasDualCycleSheet) {
                    try {
                        const dcRows = await fetchGoogleSheetValues(SPREADSHEET_ID, `'${DUAL_CYCLE_SHEET}'!B2:O46`);
                        // Kiểm tra C3 (dcRows[1][1]) có đúng tháng/năm của period hay không (vd '01/12/2026')
                        const kpiStartStr = String((dcRows[1] && dcRows[1][1]) || '').trim();
                        const kpiEndStr = String((dcRows[1] && dcRows[1][3]) || '').trim();
                        const mStart = kpiStartStr.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
                        const matchesPeriod = mStart && Number(mStart[2]) === period.month && Number(mStart[3]) === period.year;

                        if (matchesPeriod) {
                            // Bảng 1 (chu kỳ lương) nằm quanh index 5..23, cột B=Tên NS (col 0), D=T công (col 2)
                            const b1WorkdayMap = new Map();
                            for (let i = 6; i < Math.min(dcRows.length, 24); i++) {
                                const r = dcRows[i] || [];
                                const name = String(r[0] || '').trim();
                                if (!name || /tổng cộng|tên ns/i.test(name)) break;
                                b1WorkdayMap.set(name.toLowerCase(), parseSheetNumber(r[2], 0));
                            }

                            // Tìm dòng header Bảng 2 ('Tên NS' & 'T công (Từ 01)')
                            let b2Start = -1;
                            for (let i = 20; i < dcRows.length; i++) {
                                const r = dcRows[i] || [];
                                if (String(r[0] || '').trim() === 'Tên NS' && r.some(c => String(c || '').includes('Từ 01'))) {
                                    b2Start = i;
                                    break;
                                }
                            }
                            if (b2Start !== -1) {
                                const dualList = [];
                                for (let i = b2Start + 1; i < dcRows.length; i++) {
                                    const r = dcRows[i] || [];
                                    const staffName = String(r[0] || '').trim();
                                    if (!staffName || /tổng cộng|tên ns/i.test(staffName)) break;
                                    const tCong01 = parseSheetNumber(r[2], 0);
                                    const cong26Prev = parseSheetNumber(r[5], 0);
                                    const fullCycle = b1WorkdayMap.has(staffName.toLowerCase())
                                        ? b1WorkdayMap.get(staffName.toLowerCase())
                                        : (tCong01 + cong26Prev);
                                    dualList.push({
                                        'Tên NS': staffName,
                                        'Họ và tên': staffName,
                                        'Mã NV': String(r[1] || '').trim(),
                                        'T công': tCong01,
                                        'Công 26-31': cong26Prev,
                                        'Công cả chu kỳ': fullCycle,
                                        'T phép': parseSheetNumber(r[3], 0),
                                        'T OFF': parseSheetNumber(r[4], 0),
                                        _sourceRange: 'B524:H541',
                                        _dualCycleSheet: DUAL_CYCLE_SHEET,
                                        _dualCycleRange: `${kpiStartStr} → ${kpiEndStr}`
                                    });
                                }
                                if (dualList.length > 0) {
                                    window.CHAMCONG_CYCLE_SUMMARY_META = {
                                        mode: 'dual_cycle_sheet',
                                        dualCycleSheet: DUAL_CYCLE_SHEET,
                                        kpiRange: `${kpiStartStr} → ${kpiEndStr}`,
                                        mergedWithArchive: null,
                                        targetMonth: period.month,
                                        targetYear: period.year
                                    };
                                    return dualList;
                                }
                            }
                        }
                    } catch (dcErr) {
                        console.warn(`Read ${DUAL_CYCLE_SHEET} summary warning, falling back:`, dcErr);
                    }
                }

                // Nếu cuối tháng (26->31) tab chính đã chuyển sang chu kỳ mới (26/M -> 25/M+1) và có tab lưu T{M}
                if (cycleCtx && cycleCtx.mode === 'rolled_next_cycle' && cycleCtx.archiveSheet) {
                    try {
                        const archRows = await fetchGoogleSheetValues(SPREADSHEET_ID, `'${cycleCtx.archiveSheet}'!B495:O650`);
                        const archParsed = extractAttendanceSummaryTables(archRows);
                        const activeMap = new Map();
                        fromDay01List.forEach(item => {
                            const code = String(item['Mã NV'] || '').trim().toUpperCase();
                            const name = String(item['Tên NS'] || '').trim().toLowerCase();
                            if (code) activeMap.set(code, item);
                            if (name) activeMap.set(name, item);
                        });

                        let baseList = archParsed.fromDay01List;
                        if ((!baseList || baseList.length === 0) && archParsed.monthlyTable.length > 2) {
                            // Fallback cho tab lưu trữ dạng cũ chưa có bảng B556:H574
                            baseList = archParsed.monthlyTable.slice(1, -1).map(r => ({
                                'Tên NS': String(r[0] || '').trim(),
                                'Họ và tên': String(r[0] || '').trim(),
                                'Mã NV': String(r[1] || '').trim(),
                                'T công': parseSheetNumber(r[2], 0),
                                'Công 26-31': 0,
                                'Công cả chu kỳ': parseSheetNumber(r[2], 0),
                                'T phép': parseSheetNumber(r[3], 0),
                                'T OFF': parseSheetNumber(r[4], 0),
                                _sourceRange: 'B524:H541'
                            }));
                        }

                        if (Array.isArray(baseList) && baseList.length > 0) {
                            const mergedList = baseList.map(item => {
                                const code = String(item['Mã NV'] || '').trim().toUpperCase();
                                const name = String(item['Tên NS'] || '').trim().toLowerCase();
                                const cur = (code && activeMap.get(code)) || (name && activeMap.get(name)) || {};
                                const tCong01To25 = Number(item['T công']) || 0;
                                const tCong26To31Curr = Number(cur['Công 26-31']) || 0;
                                return {
                                    ...item,
                                    'T công': tCong01To25 + tCong26To31Curr,
                                    'Công 01-25': tCong01To25,
                                    'Công 26-31 cuối tháng': tCong26To31Curr,
                                    _cycleMerged: true,
                                    _cycleMode: cycleCtx.mode,
                                    _archiveSheet: cycleCtx.archiveSheet
                                };
                            });
                            window.CHAMCONG_CYCLE_SUMMARY_META = {
                                mode: 'rolled_next_cycle',
                                mergedWithArchive: cycleCtx.archiveSheet,
                                targetMonth: cycleCtx.targetMonth,
                                targetYear: cycleCtx.targetYear
                            };
                            return mergedList;
                        }
                    } catch (archErr) {
                        console.warn('Merge archived T{month} B495:O650 warning:', archErr);
                    }
                }

                window.CHAMCONG_CYCLE_SUMMARY_META = {
                    mode: cycleCtx ? cycleCtx.mode : 'current_month_cycle',
                    mergedWithArchive: null,
                    targetMonth: cycleCtx ? cycleCtx.targetMonth : period.month,
                    targetYear: cycleCtx ? cycleCtx.targetYear : period.year
                };
                return fromDay01List.map(item => ({
                    ...item,
                    _cycleMode: cycleCtx ? cycleCtx.mode : 'current_month_cycle'
                }));
            }

            if (tabName === 'phancung') {
                const pcValues = await fetchGoogleSheetValues(CRM_SPREADSHEET_ID, "'OTP_Phancung'!A1:Z");
                if (!pcValues || pcValues.length < 2) return [];
                const headers = pcValues[0].map(h => String(h || '').trim());
                const out = [];
                for (let i = 1; i < pcValues.length; i++) {
                    const r = pcValues[i];
                    if (!r || !r.some(c => String(c || '').trim() !== '')) continue;
                    const obj = {};
                    headers.forEach((h, idx) => {
                        if (!h) return;
                        const val = typeof sanitizeSheetCell === 'function' ? sanitizeSheetCell(r[idx]) : (r[idx] ?? '');
                        obj[h] = typeof val === 'string' ? val.trim() : val;
                    });
                    const calcFlag = String(obj['Tính hay không'] || '').trim().toLowerCase();
                    if (calcFlag !== 'tính') continue;

                    const rawAmount = String(obj['Thành tiền'] || '0').replace(/,/g, '').trim();
                    const numAmount = Number(rawAmount);
                    obj['_amount'] = Number.isFinite(numAmount) ? numAmount : 0;

                    const rawStaff = String(obj['Người xử lý'] || '').trim();
                    const staffParts = rawStaff.split('-');
                    obj['_staff'] = staffParts.length >= 2 ? staffParts[1].trim() : rawStaff;

                    out.push(obj);
                }
                return out;
            }

            throw new Error(`Sheet không xác định: ${tabName}`);
        } finally {
            delete _inflightSheetRequests[tabName];
        }
    })();

    return await _inflightSheetRequests[tabName];
}

window.fetchSheetDataDirect = fetchSheetDataDirect;

let currentTab = 'data';
let cacheData = { 'data': null, 'atcdalam': null, 'thongke': null, 'datadaily': null, 'phancung': null, 'hieusuat': null, 'ngaycong': null, 'kpi': null };
let allData = [];

// Global Chart instances to avoid chart canvas reuse error
let chartThongKeProvInstance = null;
let chartThongKeTrendInstance = null;
let chartPivotDaLamTotalATCInstance = null;
let chartPivotDaLamAvgATCDayInstance = null;
let chartPivotDaLamAvgTimeDayInstance = null;

// Active view modes ('list' or 'chart')
let viewModeThongKe = 'list';

// Pivot Workspace Treo State
var pivotRows = [];
var pivotCols = [];
var pivotVals = [];
var pivotRawData = [];
var pivotFilteredData = [];
var dragSrcField = null;
var isPivotTreoVisible = false;

// Pivot Workspace Đã làm State
var pivotDaLamRawData = [];
var pivotDaLamFilteredData = [];
var pivotDaLamRows = [];
var pivotDaLamCols = [];
var pivotDaLamVals = [];
var dragSrcFieldPivotDaLam = null;

// Workday Summary Sorting State
var summarySortColumn = null;
var summarySortDirection = 'asc';

var VALID_DASHBOARD_TABS = ['pivotdalam', 'data', 'atcdalam', 'thongke', 'phancung', 'kpi', 'leader', 'baocao', 'chamcong'];
var ACTIVE_TAB_STORAGE_KEY = 'crm_active_tab_v1';

function getInitialDashboardTab() {
    try {
        const hashTab = String(window.location.hash || '').replace(/^#/, '').trim();
        if (VALID_DASHBOARD_TABS.includes(hashTab) && document.getElementById('tab-' + hashTab)) {
            return hashTab;
        }
        const savedTab = localStorage.getItem(ACTIVE_TAB_STORAGE_KEY);
        if (savedTab && VALID_DASHBOARD_TABS.includes(savedTab) && document.getElementById('tab-' + savedTab)) {
            return savedTab;
        }
    } catch (e) {}
    return 'pivotdalam';
}

window.onload = function() {
    // Tự động dọn sạch cache cũ khi chuyển sang nguồn Google Sheets API v4 trực tiếp
    try {
        if (sessionStorage.getItem('crm_data_source_v') !== 'gsheets_direct_v7') {
            for (let i = sessionStorage.length - 1; i >= 0; i--) {
                const k = sessionStorage.key(i);
                if (k && k.startsWith(API_CACHE_KEY_PREFIX)) {
                    sessionStorage.removeItem(k);
                }
            }
            sessionStorage.setItem('crm_data_source_v', 'gsheets_direct_v7');
        }
        const rawNC = sessionStorage.getItem('crm_dashboard_cache_v2_ngaycong');
        if (rawNC && (rawNC.includes('"data":[]') || rawNC.includes('"data": []') || !rawNC.includes('B524:H541'))) {
            sessionStorage.removeItem('crm_dashboard_cache_v2_ngaycong');
        }
        if (sessionStorage.getItem('crm_kpi_range_v') !== 'KPI_ALL_OFFLINE_NAQ_V1') {
            sessionStorage.removeItem('crm_dashboard_cache_v2_kpi');
            sessionStorage.setItem('crm_kpi_range_v', 'KPI_ALL_OFFLINE_NAQ_V1');
        }
    } catch(e) {}
    const collapseBtn = document.getElementById('sidebarCollapseBtn');
    if (collapseBtn && document.documentElement.classList.contains('sidebar-collapsed')) {
        collapseBtn.innerText = '▶';
    }
    switchTab(getInitialDashboardTab());
    // Chạy ngầm tải trước các tab khác sau 1.5 giây để tránh làm chậm lần đầu load trang
    if (typeof prefetchTabsBackground === 'function') {
        setTimeout(prefetchTabsBackground, 1500);
    }
};

window.addEventListener('hashchange', function() {
    const hashTab = String(window.location.hash || '').replace(/^#/, '').trim();
    if (VALID_DASHBOARD_TABS.includes(hashTab) && hashTab !== currentTab) {
        switchTab(hashTab);
    }
});

function toggleSidebarCollapse() {
    const htmlEl = document.documentElement;
    const isCollapsed = htmlEl.classList.toggle('sidebar-collapsed');
    try { localStorage.setItem('sidebarCollapsed', isCollapsed ? '1' : '0'); } catch (e) {}
    const btn = document.getElementById('sidebarCollapseBtn');
    if (btn) btn.innerText = isCollapsed ? '▶' : '◀';
}

function openMobileSidebar() {
    const sidebar = document.getElementById('appSidebar');
    const backdrop = document.getElementById('sidebarBackdrop');
    if (sidebar) sidebar.classList.add('mobile-open');
    if (backdrop) backdrop.classList.remove('hidden');
}

function closeMobileSidebar() {
    const sidebar = document.getElementById('appSidebar');
    const backdrop = document.getElementById('sidebarBackdrop');
    if (sidebar) sidebar.classList.remove('mobile-open');
    if (backdrop) backdrop.classList.add('hidden');
}

window.toggleSidebarCollapse = toggleSidebarCollapse;
window.openMobileSidebar = openMobileSidebar;
window.closeMobileSidebar = closeMobileSidebar;

function switchTab(tabName) {
    if (!VALID_DASHBOARD_TABS.includes(tabName) || !document.getElementById('tab-' + tabName)) {
        tabName = 'pivotdalam';
    }
    currentTab = tabName;
    try {
        localStorage.setItem(ACTIVE_TAB_STORAGE_KEY, tabName);
        if (window.history && typeof window.history.replaceState === 'function') {
            window.history.replaceState(null, '', '#' + tabName);
        }
    } catch (e) {}
    closeMobileSidebar();
    
    document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.remove('active'));
    document.getElementById('tab-' + tabName).classList.add('active');

    document.getElementById('dashboardData').classList.add('hidden');
    document.getElementById('dashboardATC').classList.add('hidden');
    document.getElementById('filtersData').classList.add('hidden');
    document.getElementById('filtersATC').classList.add('hidden');
    document.getElementById('pivotWorkspace').classList.add('hidden');
    document.getElementById('btnCopyReport').classList.add('hidden');
    document.getElementById('filtersThongKe').classList.add('hidden');
    if (document.getElementById('viewModeThongKe')) document.getElementById('viewModeThongKe').classList.add('hidden');
    if (document.getElementById('chartsThongKe')) document.getElementById('chartsThongKe').classList.add('hidden');
    if (document.getElementById('thongKePivotSection')) document.getElementById('thongKePivotSection').classList.add('hidden');
    if (document.getElementById('pivotDaLamWorkspace')) document.getElementById('pivotDaLamWorkspace').classList.add('hidden');
    if (document.getElementById('filtersPivotDaLam')) document.getElementById('filtersPivotDaLam').classList.add('hidden');
    if (document.getElementById('filtersKPI')) document.getElementById('filtersKPI').classList.add('hidden');
    if (document.getElementById('togglePivotWorkspaceContainer')) document.getElementById('togglePivotWorkspaceContainer').classList.add('hidden');
    if (document.getElementById('leaderTabContent')) document.getElementById('leaderTabContent').classList.add('hidden');
    if (document.getElementById('weeklyReportContent')) document.getElementById('weeklyReportContent').classList.add('hidden');
    if (document.getElementById('dashboardChamCong')) document.getElementById('dashboardChamCong').classList.add('hidden');
    if (document.getElementById('dashboardPhanCung')) document.getElementById('dashboardPhanCung').classList.add('hidden');
    
    document.querySelector('.search-section').classList.remove('hidden');
    document.querySelector('.status-text').classList.remove('hidden');
    document.getElementById('searchInput').classList.remove('hidden');
    document.getElementById('searchBtn').classList.remove('hidden');
    
    document.getElementById('tableHead').innerHTML = '';
    document.getElementById('tableBody').innerHTML = '';
    document.getElementById('recordCount').innerText = '0';
    document.getElementById('activeFilters').innerHTML = '';
    if (window.lastUpdateTimestamp) {
        document.getElementById('lastUpdated').innerText = '🕒 ' + window.lastUpdateTimestamp;
    } else {
        document.getElementById('lastUpdated').innerText = '';
    }
    document.getElementById('dataTable').style.display = 'none';
    document.getElementById('dataTable').classList.remove('pivot-style');
    document.getElementById('dataTable').classList.remove('kpi-style');

    if (tabName === 'pivotdalam') {
        if (document.getElementById('filtersPivotDaLam')) document.getElementById('filtersPivotDaLam').classList.remove('hidden');
        document.getElementById('searchInput').classList.add('hidden');
        document.getElementById('searchBtn').classList.add('hidden');
        document.querySelector('.status-text').classList.add('hidden');
        if (document.getElementById('pivotDaLamWorkspace')) document.getElementById('pivotDaLamWorkspace').classList.remove('hidden');
        
        const hasValidNovNC = typeof isValidNovNgayCongList === 'function'
            ? isValidNovNgayCongList(cacheData['ngaycong'])
            : (cacheData['ngaycong'] && Array.isArray(cacheData['ngaycong']) && cacheData['ngaycong'].length > 0 && !cacheData['ngaycong'][0]?._isFallback);

        if (!hasValidNovNC) {
            const cachedNC = getFromSessionCache('ngaycong');
            const normNC = (cachedNC && Array.isArray(cachedNC) && cachedNC.length > 0)
                ? (typeof normalizeNgayCongData === 'function' ? normalizeNgayCongData(cachedNC) : cachedNC)
                : null;
            cacheData['ngaycong'] = (normNC && (typeof isValidNovNgayCongList !== 'function' || isValidNovNgayCongList(normNC))) ? normNC : null;
        }
        
        if (cacheData['hieusuat'] && cacheData['ngaycong'] && Array.isArray(cacheData['ngaycong']) && cacheData['ngaycong'].length > 0 && !cacheData['ngaycong'][0]?._isFallback) {
            if (typeof onPivotDaLamDataLoaded === 'function') onPivotDaLamDataLoaded(cacheData['hieusuat']);
        } else {
            const cachedHieuSuat = getFromSessionCache('hieusuat');
            const cachedNgayCong = cacheData['ngaycong'] || getFromSessionCache('ngaycong');
            if (cachedHieuSuat && cachedNgayCong && Array.isArray(cachedNgayCong) && cachedNgayCong.length > 0 && (typeof isValidNovNgayCongList !== 'function' || isValidNovNgayCongList(cachedNgayCong))) {
                cacheData['hieusuat'] = cachedHieuSuat;
                cacheData['ngaycong'] = typeof normalizeNgayCongData === 'function' ? normalizeNgayCongData(cachedNgayCong) : cachedNgayCong;
                if (typeof onPivotDaLamDataLoaded === 'function') onPivotDaLamDataLoaded(cachedHieuSuat);
            } else {
                if (typeof fetchPivotDaLamData === 'function') fetchPivotDaLamData();
            }
        }
    } else if (tabName === 'leader') {
        document.getElementById('searchInput').classList.add('hidden');
        document.getElementById('searchBtn').classList.add('hidden');
        document.querySelector('.search-section').classList.add('hidden');
        document.querySelector('.status-text').classList.add('hidden');
        if (document.getElementById('leaderTabContent')) document.getElementById('leaderTabContent').classList.remove('hidden');
        
        if (cacheData['hieusuat'] && cacheData['hieusuat'].length > 0) {
            if (typeof initLeaderTab === 'function') initLeaderTab();
        } else {
            const cachedHieuSuat = getFromSessionCache('hieusuat');
            const cachedNgayCong = getFromSessionCache('ngaycong');
            if (cachedHieuSuat && cachedNgayCong) {
                cacheData['hieusuat'] = cachedHieuSuat;
                cacheData['ngaycong'] = typeof normalizeNgayCongData === 'function' ? normalizeNgayCongData(cachedNgayCong) : cachedNgayCong;
                if (typeof initLeaderTab === 'function') initLeaderTab();
            } else {
                if (typeof initLeaderTab === 'function') initLeaderTab();
                if (typeof fetchPivotDaLamData === 'function') fetchPivotDaLamData();
            }
        }
    } else if (tabName === 'baocao') {
        document.getElementById('searchInput').classList.add('hidden');
        document.getElementById('searchBtn').classList.add('hidden');
        document.querySelector('.search-section').classList.add('hidden');
        document.querySelector('.status-text').classList.add('hidden');
        if (document.getElementById('weeklyReportContent')) document.getElementById('weeklyReportContent').classList.remove('hidden');
        if (typeof initWeeklyReportTab === 'function') initWeeklyReportTab();
    } else if (tabName === 'chamcong') {
        document.getElementById('searchInput').classList.add('hidden');
        document.getElementById('searchBtn').classList.add('hidden');
        document.querySelector('.search-section').classList.add('hidden');
        document.querySelector('.status-text').classList.add('hidden');
        if (document.getElementById('dashboardChamCong')) document.getElementById('dashboardChamCong').classList.remove('hidden');
        if (typeof initChamCongTab === 'function') initChamCongTab();
    } else if (tabName === 'phancung') {
        document.getElementById('searchInput').classList.add('hidden');
        document.getElementById('searchBtn').classList.add('hidden');
        document.querySelector('.search-section').classList.add('hidden');
        document.querySelector('.status-text').classList.add('hidden');
        if (document.getElementById('dashboardPhanCung')) document.getElementById('dashboardPhanCung').classList.remove('hidden');
        if (typeof initPhanCungTab === 'function') initPhanCungTab();
    } else {
        if (cacheData[tabName]) {
            onDataLoaded(cacheData[tabName]);
        } else {
            const cached = getFromSessionCache(tabName);
            if (cached) {
                cacheData[tabName] = cached;
                onDataLoaded(cached);
            } else {
                fetchData(tabName);
            }
        }
    }
}

function fetchData(tabName) {
    document.getElementById('loading').style.display = 'block';
    document.getElementById('loading').innerText = "⏳ Đang đọc dữ liệu trực tiếp từ Google Sheets (" + tabName + ")...";

    fetchSheetDataDirect(tabName)
        .then(data => {
            if (Array.isArray(data) && data.length === 0 && tabName === 'ngaycong') {
                // Bỏ qua nếu ngaycong trả về mảng rỗng
            } else {
                cacheData[tabName] = data;
                saveToSessionCache(tabName, data);
            }
            onDataLoaded(data);
        })
        .catch(error => {
            console.error(`fetchData(${tabName}) error:`, error);
            document.getElementById('loading').innerText = "❌ Không thể đọc Google Sheets: " + (error.message || error);
        });
}

function cleanCorruptedKeys(records) {
    if (!Array.isArray(records) || records.length === 0) return records;
    const standardHeaders = [
        'Retailer ID', 'Người tạo', 'Tỉnh/Thành phố', 'Xã/Phường/Thị trấn',
        'Nguồn data', 'Mô tả', 'Ngành hàng', 'Địa điểm', 'Loại công việc',
        'Người xử lý', 'Thời gian tạo', 'SLA', 'Thuộc KV QUỐC'
    ];
    return records.map(row => {
        const cleanedRow = {};
        Object.keys(row).forEach(key => {
            let matchedHeader = standardHeaders.find(h => key.startsWith(h));
            if (matchedHeader) {
                cleanedRow[matchedHeader] = row[key];
            } else {
                cleanedRow[key] = row[key];
            }
        });
        return cleanedRow;
    });
}

function onDataLoaded(data) {
    if (Array.isArray(data)) {
        data = cleanCorruptedKeys(data);
    }
    if (currentTab === 'thongke') {
        allData = data;
        document.getElementById('loading').style.display = 'none';
        document.getElementById('filtersThongKe').classList.remove('hidden');
        document.getElementById('searchInput').classList.add('hidden');
        if (document.getElementById('viewModeThongKe')) document.getElementById('viewModeThongKe').classList.remove('hidden');
        
        if (typeof setupFiltersThongKe === 'function') setupFiltersThongKe(allData);
        if (typeof applyFiltersThongKe === 'function') applyFiltersThongKe();
        if (document.getElementById('thongKePivotSection')) document.getElementById('thongKePivotSection').classList.remove('hidden');
        if (typeof ensureThongKePivotLoaded === 'function') ensureThongKePivotLoaded();
        return;
    }
    
    allData = data.map(row => {
        if (row['Người xử lý']) {
            let parts = String(row['Người xử lý']).split('-');
            if (parts.length >= 2) {
                row['Người xử lý'] = parts[1].trim();
            }
        }
        
        ['Thời gian checkin', 'Thời gian checkout', 'Thời gian tạo'].forEach(col => {
            if (row[col]) {
                let t = String(row[col]).trim();
                if (t.includes('T') && t.endsWith('Z')) {
                    let d = new Date(t);
                    if (!isNaN(d)) {
                        let dd = String(d.getDate()).padStart(2, '0');
                        let mm = String(d.getMonth() + 1).padStart(2, '0');
                        let yyyy = d.getFullYear();
                        row[col] = `${dd}/${mm}/${yyyy}`;
                    }
                } else if (t.includes(' ') && t.includes('/')) {
                    row[col] = t.split(' ')[0];
                }
            }
        });
        
        return row;
    });
    document.getElementById('loading').style.display = 'none';
    
    if (allData.length > 0) {
        const updateKey = (currentTab === 'kpi' && window.lastKpiUpdateTimestamp)
            ? window.lastKpiUpdateTimestamp
            : (typeof getUpdateTimestamp === 'function' ? getUpdateTimestamp(allData) : Object.keys(allData[0]).find(k => k.toUpperCase().includes("UPDATE")));
        if (updateKey) {
            if (currentTab !== 'kpi') window.lastUpdateTimestamp = updateKey;
            document.getElementById('lastUpdated').innerText = '🕒 ' + updateKey;
        } else if (window.lastUpdateTimestamp) {
            document.getElementById('lastUpdated').innerText = '🕒 ' + window.lastUpdateTimestamp;
        } else {
            document.getElementById('lastUpdated').innerText = '';
        }
    }
    
    if (currentTab === 'data') {
        document.getElementById('dashboardData').classList.remove('hidden');
        document.getElementById('filtersData').classList.remove('hidden');
        document.getElementById('searchInput').classList.remove('hidden');
        
        if (document.getElementById('togglePivotWorkspaceContainer')) document.getElementById('togglePivotWorkspaceContainer').classList.remove('hidden');
        
        if (typeof initPivotWorkspace === 'function') {
            initPivotWorkspace(allData);
        }
        
        const builder = document.getElementById('pivotWorkspace');
        const btn = document.getElementById('btnTogglePivotWorkspace');
        if (builder && btn) {
            if (window.isPivotTreoVisible) {
                builder.classList.remove('hidden');
                btn.innerHTML = '⚙️ Tùy biến Pivot Table (Ẩn)';
                btn.classList.remove('collapsed');
            } else {
                builder.classList.add('hidden');
                btn.innerHTML = '⚙️ Tùy biến Pivot Table (Hiện)';
                btn.classList.add('collapsed');
            }
        }
    } else if (currentTab === 'atcdalam') {
        document.getElementById('dashboardATC').classList.remove('hidden');
        document.getElementById('filtersATC').classList.remove('hidden');
        document.getElementById('searchInput').classList.add('hidden');
        document.getElementById('btnCopyReport').classList.remove('hidden');
    } else if (currentTab === 'kpi') {
        if (document.getElementById('filtersKPI')) document.getElementById('filtersKPI').classList.remove('hidden');
    }
    
    document.getElementById('dataTable').style.display = 'table';
    document.getElementById('dataTable').classList.remove('pivot-style');
    
    if (typeof setupFilters === 'function') setupFilters(allData);
    if (typeof renderDashboard === 'function') renderDashboard(allData);
    if (typeof applyFilters === 'function') applyFilters();
}

// --- Theme Toggle Logic ---
function toggleTheme() {
    const isDark = document.documentElement.classList.contains('dark-theme');
    const themeIcon = document.querySelector('.theme-icon');
    if (isDark) {
        document.documentElement.classList.remove('dark-theme');
        localStorage.setItem('theme', 'light');
        if (themeIcon) themeIcon.innerText = '🌙';
    } else {
        document.documentElement.classList.add('dark-theme');
        localStorage.setItem('theme', 'dark');
        if (themeIcon) themeIcon.innerText = '☀️';
    }
    
    // Redraw charts if view mode is chart
    if (currentTab === 'thongke' && viewModeThongKe === 'chart' && cacheData['thongke']) {
        if (typeof applyFiltersThongKe === 'function') applyFiltersThongKe();
    } else if (currentTab === 'pivotdalam' && cacheData['hieusuat']) {
        if (typeof applyFiltersPivotDaLam === 'function') applyFiltersPivotDaLam();
    } else if (currentTab === 'leader' && cacheData['hieusuat']) {
        if (typeof initLeaderTab === 'function') initLeaderTab();
    }
}

// Sync theme icon on load
(function() {
    const savedTheme = localStorage.getItem('theme');
    const icon = document.querySelector('.theme-icon');
    if (icon) {
        if (savedTheme === 'dark') {
            icon.innerText = '☀️';
        } else {
            icon.innerText = '🌙';
        }
    }
})();

function closeModal() {
    document.getElementById('detailModal').style.display = 'none';
}

function closePivotListModal() {
    window._summaryModalRenderId = (window._summaryModalRenderId || 0) + 1;
    document.getElementById('pivotListModal').style.display = 'none';
}

window.onclick = function(event) {
    const modal = document.getElementById('detailModal');
    const listModal = document.getElementById('pivotListModal');
    if (event.target == modal) {
        modal.style.display = "none";
    }
    if (event.target == listModal) {
        window._summaryModalRenderId = (window._summaryModalRenderId || 0) + 1;
        listModal.style.display = "none";
    }
}

function escapeDetailModalHtml(val) {
    return String(val ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function renderDetailModalEntries(entries) {
    const wideKeys = ['mô tả', 'địa điểm', 'địa điểm thực tế cửa hàng', 'công việc hỗ trợ', 'công việc hỗ trợ kh', 'người xử lý'];
    let detailHtml = '';
    entries.forEach(([key, value]) => {
        const strVal = (value !== undefined && value !== null) ? String(value) : '';
        const isWide = wideKeys.includes(String(key || '').trim().toLowerCase()) || strVal.length > 52;
        const itemCls = isWide ? 'detail-item detail-item-wide' : 'detail-item';
        const valueHtml = strVal !== ''
            ? escapeDetailModalHtml(strVal)
            : "<em style='color:#9ca3af; font-weight:400;'>Chưa cập nhật</em>";
        detailHtml += `
            <div class="${itemCls}">
                <span class="detail-label">${escapeDetailModalHtml(key)}</span>
                <span class="detail-value">${valueHtml}</span>
            </div>
        `;
    });

    document.getElementById('modalBody').innerHTML = detailHtml;
    document.getElementById('detailModal').style.display = 'flex';
}
window.renderDetailModalEntries = renderDetailModalEntries;

function openDetailFromPivot(idx) {
    const detailData = window.pivotDetailList[idx];
    if (!detailData) return;

    const entries = Object.entries(detailData).filter(([key]) =>
        !(typeof isUpdateKey === 'function' ? isUpdateKey(key) : key.toUpperCase().includes("UPDATE"))
    );
    renderDetailModalEntries(entries);
}

function forceRefreshData() {
    const btn = document.getElementById('refreshBtn');
    if (btn) {
        btn.classList.add('rotating');
        btn.disabled = true;
    }
    
    // Xóa toàn bộ cache trong sessionStorage liên quan đến dashboard
    for (let i = 0; i < sessionStorage.length; i++) {
        const key = sessionStorage.key(i);
        if (key && key.startsWith(API_CACHE_KEY_PREFIX)) {
            sessionStorage.removeItem(key);
            i--; // Giảm chỉ số vì length giảm sau khi xóa
        }
    }
    
    // Reset bộ nhớ cache trong biến js
    cacheData = { 'data': null, 'atcdalam': null, 'thongke': null, 'datadaily': null, 'phancung': null, 'hieusuat': null, 'ngaycong': null, 'kpi': null };
    window._pivotDailyChamCongRecords = null;
    window._dailyChamCongFetchPromise = null;
    window._spreadsheetTabsCache = {};
    window._chamCongCycleContextCache = {};
    window.CHAMCONG_CYCLE_SUMMARY_META = null;
    
    // Tải lại dữ liệu cho tab hiện tại
    let tabName = currentTab;
    
    // Định nghĩa hàm hoàn thành load để khôi phục trạng thái nút
    const restoreBtn = () => {
        setTimeout(() => {
            if (btn) {
                btn.classList.remove('rotating');
                btn.disabled = false;
            }
        }, 800);
    };

    if (tabName === 'pivotdalam' || tabName === 'leader') {
        if (typeof fetchPivotDaLamData === 'function') {
            fetchPivotDaLamData();
        }
        restoreBtn();
    } else if (tabName === 'baocao') {
        if (typeof generateWeeklyReport === 'function') {
            generateWeeklyReport();
        }
        restoreBtn();
    } else if (tabName === 'chamcong') {
        if (typeof fetchChamCongData === 'function') {
            fetchChamCongData();
        }
        restoreBtn();
    } else if (tabName === 'phancung') {
        if (typeof initPhanCungTab === 'function') {
            initPhanCungTab(true);
        }
        restoreBtn();
    } else {
        document.getElementById('loading').style.display = 'block';
        document.getElementById('loading').innerText = "⏳ ĐANG LÀM MỚI DỮ LIỆU TRỰC TIẾP TỪ GOOGLE SHEETS...";

        fetchSheetDataDirect(tabName)
            .then(data => {
                cacheData[tabName] = data;
                saveToSessionCache(tabName, data);
                onDataLoaded(data);
                restoreBtn();
            })
            .catch(error => {
                console.error(`forceRefreshData(${tabName}) error:`, error);
                document.getElementById('loading').innerText = "❌ Không thể đọc Google Sheets: " + (error.message || error);
                restoreBtn();
            });
    }

    // Chạy ngầm tải trước các tab khác sau khi xóa cache
    if (typeof prefetchTabsBackground === 'function') {
        setTimeout(prefetchTabsBackground, 2000);
    }
}

function prefetchTabsBackground() {
    if (!cacheData['data']) {
        const cached = getFromSessionCache('data');
        if (cached) {
            cacheData['data'] = cached;
            if (typeof getUpdateTimestamp === 'function') {
                const updateKey = getUpdateTimestamp(cached);
                if (updateKey) {
                    window.lastUpdateTimestamp = updateKey;
                    const el = document.getElementById('lastUpdated');
                    if (el && !el.innerText) el.innerText = '🕒 ' + updateKey;
                }
            }
        } else {
            fetchSheetDataDirect('data')
                .then(data => {
                    if (Array.isArray(data) && data.length > 0) {
                        cacheData['data'] = data;
                        saveToSessionCache('data', data);
                        if (typeof getUpdateTimestamp === 'function') {
                            const updateKey = getUpdateTimestamp(data);
                            if (updateKey) {
                                window.lastUpdateTimestamp = updateKey;
                                const el = document.getElementById('lastUpdated');
                                if (el && !el.innerText) el.innerText = '🕒 ' + updateKey;
                            }
                        }
                    }
                })
                .catch(() => {});
        }
    }
}

