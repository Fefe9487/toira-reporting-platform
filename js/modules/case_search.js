/* =========================================================
 * case_search.js - 通報案件查詢、批次審核與改派管轄單位
 * ========================================================= */

    const caseCompanyKeyword = { inspection: '', filmInspection: '', admin: '' };
    const filmCaseWorkItems = {
      'filming-edge': '高處影視拍攝',
      'filming-explosives': '爆破影視拍攝',
      'filming-water': '開放水域影視拍攝'
    };
    const inspectionFilterFields = {
      type: 'caseTypeFilter',
      filmWorkItem: 'caseFilmWorkItemFilter',
      workStart: 'caseWorkStart',
      workEnd: 'caseWorkEnd',
      reportStart: 'caseRptStart',
      reportEnd: 'caseRptEnd',
      region: 'caseRegionFilter',
      workName: 'caseWorkNameFilter',
      contractor: 'caseContractorFilter',
      sort: 'caseSortFilter'
    };
    const caseSortFields = { '案件編號': 'id', '事業單位': 'company', '作業單位': 'unit' };
    const caseTypeNames = { hazard: '危險作業通報', scale: '一定規模以上工程通報' };
    const inspectionCaseFilters = { inspection: {}, filmInspection: {} };
    let caseFilingEnabled = false;

    var inspectionCaseCatalog = [
      { id: 'RW-115-09001', company: '大陸工程股份有限公司', unit: '大陸工程股份有限公司 (統包)', workName: '捷運環狀線地下段連續壁開挖作業', region: '新北市板橋區', workRange: '115/09/10 ~ 115/09/25', submitDate: '115/09/01', status: '待確認', scale: false },
      { id: 'RW-115-09002', company: '宏達工程帷幕實業股份有限公司', unit: '宏達工程帷幕實業股份有限公司', workName: '高鐵特區商辦外牆帷幕高空吊裝作業', region: '台中市西屯區', workRange: '115/09/15 ~ 115/09/18', submitDate: '115/09/02', status: '已備查', scale: false },
      { id: 'RW-115-09003', company: '台塑石化股份有限公司小港廠', unit: '信託機電工程股份有限公司', workName: '化學儲槽局限空間內部清掃作業', region: '高雄市小港區', workRange: '115/09/20 ~ 115/09/22', submitDate: '115/09/03', status: '待確認', scale: false },
      { id: 'RW-115-09004', company: '正隆營造事業有限公司', unit: '正隆營造事業有限公司', workName: '既有廠房鋼構屋頂太陽能板拆卸作業', region: '桃園市龜山區', workRange: '115/09/05 ~ 115/09/10', submitDate: '115/08/28', status: '取消', scale: false },
      { id: 'SC-115-09005', company: '大安建設股份有限公司', unit: '大安建設股份有限公司 (統包)', workName: '大安區復興段集合住宅新建工程', region: '台北市大安區', workRange: '115/09/25 ~ 116/03/31', submitDate: '115/09/05', status: '待確認', scale: true },
      { id: 'RW-115-09006', company: '台灣營造工程股份有限公司', unit: '日勝吊裝工程行', workName: '板橋文化路外牆吊掛塗裝作業', region: '新北市板橋區', workRange: '115/09/12 ~ 115/09/20', submitDate: '115/09/06', status: '待確認', scale: false },
      { id: 'RW-115-09007', company: '宏達重工實業股份有限公司', unit: '遠東基礎工程股份有限公司', workName: '西屯廠房鋼構吊裝作業', region: '台中市南屯區', workRange: '115/09/16 ~ 115/09/28', submitDate: '115/09/07', status: '待確認', scale: false }
    ];

    function escCaseText(value) {
      return String(value == null ? '' : value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
    }

    function canFilterInspectionCases(role) {
      return role === 'inspection' || role === 'filmInspection';
    }

    function getFilmCaseWorkIds(data) {
      if (!data || data.caseType === 'scale' || Array.isArray(data.scaleItems)) return [];
      const ids = Object.keys(filmCaseWorkItems);
      if (Array.isArray(data.workItemIds)) return ids.filter(id => data.workItemIds.includes(id));

      // 舊案只有通報項目文字，以原項目的完整名稱比對。
      if (!Array.isArray(data.subItems)) return [];
      const items = new Set(data.subItems.filter(label => typeof label === 'string').map(normalizeHhWorkItemLabel));
      return ids.filter(id => items.has(normalizeHhWorkItemLabel(HH_TOIRA_WORK_CATALOG.operations[id].label)));
    }

    function canConfirmCaseRead() {
      return window.currentRole === 'admin' && caseFilingEnabled;
    }

    function setCaseFilingEnabled(enabled) {
      if (window.currentRole !== 'admin') return;
      caseFilingEnabled = enabled === true;
      const results = document.getElementById('case-search-results');
      const batchActions = document.getElementById('caseFilingActions');
      const switchStatus = document.getElementById('caseFilingStatus');
      const filingHelp = document.getElementById('caseFilingHelp');
      if (batchActions) batchActions.hidden = !caseFilingEnabled;
      if (filingHelp) filingHelp.hidden = !caseFilingEnabled;
      if (switchStatus) switchStatus.textContent = caseFilingEnabled ? '開啟' : '關閉';
      if (results) {
        results.innerHTML = getCaseSearchResultsHtml('admin');
        updateSelectedCount();
      }
    }

    function markCaseRead(caseNo) {
      if (!canConfirmCaseRead()) return false;
      const row = inspectionCaseCatalog.find(item => item.id === caseNo);
      const detail = window.DEMO_HAZARD_CASES && window.DEMO_HAZARD_CASES[caseNo];
      const record = detail || row;
      if (!record || record.status === '已備查' || (record.status === '取消' && record.readAt)) return false;
      applyInspectionCaseStatus([caseNo], '已備查');
      return true;
    }

    function applyInspectionCaseStatus(ids, status) {
      if (window.currentRole === 'filmInspection') return;
      if (status === '已備查' && !canConfirmCaseRead()) return;
      ids.forEach(id => {
        const row = inspectionCaseCatalog.find(item => item.id === id);
        const detail = window.DEMO_HAZARD_CASES?.[id];
        const now = new Date().toISOString();
        const readAt = row?.readAt || detail?.readAt || now;
        const cancelledAt = row?.cancelledAt || detail?.cancelledAt || now;
        [row,detail].filter(Boolean).forEach(record=>{
          if (status === '已備查') {
            if (record.status !== '取消') record.status = status;
            record.readAt = readAt;
          } else if (status === '取消') {
            record.status = status;
            record.cancelledAt = cancelledAt;
            record.readAt = null;
          }
        });
      });
    }

    function cancelHazardCase(caseNo) {
      const role = window.currentRole;
      if (!['company','inspection'].includes(role)) return false;
      const row = inspectionCaseCatalog.find(item=>item.id===caseNo);
      const detail = window.DEMO_HAZARD_CASES?.[caseNo];
      const status = detail?.status || row?.status;
      if (!status || status === '取消') return false;
      if (role === 'inspection' && status !== '已備查') { alert('此案件目前無法取消，請聯絡管理者。'); return false; }
      if (!confirm('確認取消通報案件【'+caseNo+'】？')) return false;
      applyInspectionCaseStatus([caseNo],'取消');
      if (document.querySelector('.case-detail-container')) closeVDialog();
      if (typeof renderView === 'function') renderView('caseSearch');
      return true;
    }

    function getCaseSearchViewHtml() {
      const role = window.currentRole || 'admin';
      const isCompany = role === 'company';
      const isInspection = role === 'inspection';
      const isFilmInspection = role === 'filmInspection';
      const isAdmin = role === 'admin';
      const canFilter = canFilterInspectionCases(role);
      const showCompanyFields = canFilter || isAdmin;
      const pageTitle = isFilmInspection ? '影視作業通報查詢' : '通報案件查詢';
      const companyKeyword = caseCompanyKeyword[role] || '';
      const canFileCases = canConfirmCaseRead();
      const filters = inspectionCaseFilters[role] || {};
      const selected = (key, value) => filters[key] === value ? ' selected' : '';
      const batchCountHtml = `<span id="batchSelectCountInfo" style="font-size: 14.5px; color:#64748b; margin-left:6px;">(已勾選 <b id="batchSelectCount" style="color:#0288d1;">0</b> 筆)</span>`;

      // 各角色依權限顯示新增、批次取消與改派，或備查操作。
      let topButtonsHtml = '';
      if (isCompany) {
        topButtonsHtml = `
          <div class="button-group-row" style="margin-bottom:12px;">
            <div style="display:flex; gap:10px; flex-wrap:wrap;">
              <button class="btn-add" onclick="openHazardCaseDialog()">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
                新增危險作業通報
              </button>
              <button class="btn-add" style="background-color:#0288d1;" onclick="openScaleCaseDialog()">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
                新增一定規模以上工程開工或重大變更通報
              </button>
            </div>
          </div>
        `;
      } else if (isInspection) {
        topButtonsHtml = `
          <div class="button-group-row" style="margin-bottom:14px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px;">
            <div style="display:flex; gap:10px; align-items:center; flex-wrap:wrap;">
              <button class="btn-batch btn-batch-cancel" onclick="handleBatchAudit('取消')" style="background:#64748b; color:#fff; border:none; padding:7px 16px; border-radius:6px; font-weight:600; font-size: 14.5px; display:inline-flex; align-items:center; gap:6px; cursor:pointer; transition:background 0.2s;">
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="10"></circle><line x1="15" y1="9" x2="9" y2="15"></line><line x1="9" y1="9" x2="15" y2="15"></line></svg>
                批次取消
              </button>
              <button class="btn-batch btn-batch-reassign" onclick="openBatchReassignDialog()" style="background:#0288d1; color:#fff; border:none; padding:7px 16px; border-radius:6px; font-weight:600; font-size: 14.5px; display:inline-flex; align-items:center; gap:6px; cursor:pointer; transition:background 0.2s;">
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><polyline points="16 11 18 13 22 9"></polyline></svg>
                批次改派
              </button>
              ${batchCountHtml}
            </div>
          </div>
        `;
      } else if (isAdmin) {
        topButtonsHtml = `
          <div class="button-group-row" style="margin-bottom:14px; display:flex; align-items:center; flex-wrap:wrap; gap:12px;">
            <div id="caseFilingActions" ${canFileCases ? '' : 'hidden'} style="display:flex; gap:10px; align-items:center; flex-wrap:wrap;">
              <button type="button" class="btn-batch btn-batch-approve" onclick="handleBatchAudit('備查')">
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"></polyline></svg>
                批次標記已閱讀
              </button>
              ${batchCountHtml}
            </div>
            <label class="case-filing-switch">
              <input type="checkbox" autocomplete="off" role="switch" aria-label="備查功能" ${canFileCases ? 'checked' : ''}
                onchange="setCaseFilingEnabled(this.checked)">
              <span>備查功能</span>
              <span id="caseFilingStatus" class="case-filing-switch-status" aria-hidden="true">${canFileCases ? '開啟' : '關閉'}</span>
            </label>
          </div>
        `;
      }

      return `
        <div class="page-title-row">
          <div class="page-title-left">
            <span class="page-title-icon">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>
            </span>
            <span class="page-title-text">${pageTitle}</span>
          </div>
          <span class="page-breadcrumb">首頁 > 通報管理 > ${pageTitle}</span>
        </div>

        ${topButtonsHtml}
        ${isFilmInspection ? '<p class="case-search-summary" style="margin-bottom:12px;">可查閱全國的高處、爆破及開放水域影視拍攝通報。</p>' : ''}
        ${isAdmin ? `
          <p id="caseFilingHelp" style="margin:0 0 12px; color:#475569; font-size:14px;"
            ${canFileCases ? '' : 'hidden'}>在案件詳情按「確認已讀」即可備查。</p>
        ` : ''}

        <!-- 查詢條件區塊: [作業日起迄, 通報日起迄, 所在地區 (縣市), 作業名稱] -->
        <div class="search-filter-card">
          ${showCompanyFields ? `
            <form class="case-company-search" onsubmit="event.preventDefault(); searchCasesByCompany(this.elements.company.value)">
              <div class="search-filter-item">
                <label for="caseCompanyFilter">公司或單位</label>
                <input type="search" class="v-input" id="caseCompanyFilter" name="company"
                  placeholder="輸入公司或單位名稱關鍵字" value="${escCaseText(companyKeyword)}">
              </div>
              <button type="submit" class="btn-search">查詢相關案件</button>
            </form>
          ` : ''}
          <form onsubmit="event.preventDefault(); applyInspectionCaseFilters()">
            <div class="search-filter-fields">
              ${isInspection ? `
              <div class="search-filter-item">
                <label for="caseTypeFilter">通報類型：</label>
                <select class="v-select" id="caseTypeFilter" style="padding:7px 12px; font-size:15px;">
                  <option value="">全部通報類型</option>
                  ${Object.entries(caseTypeNames).map(([value, label]) => `<option value="${value}"${selected('type', value)}>${label}</option>`).join('')}
                </select>
              </div>
              ` : ''}
              ${isFilmInspection ? `
              <div class="search-filter-item">
                <label for="caseFilmWorkItemFilter">影視作業項目：</label>
                <select class="v-select" id="caseFilmWorkItemFilter" style="padding:7px 12px; font-size:15px;">
                  <option value="">全部影視作業</option>
                  ${Object.entries(filmCaseWorkItems).map(([id, label]) => `<option value="${id}"${selected('filmWorkItem', id)}>${label}</option>`).join('')}
                </select>
              </div>
              ` : ''}
              <!-- 作業日起迄 (套用 hhCalendarPopup) -->
              <div class="search-filter-item">
                <span class="label">作業日起迄：</span>
                <div onclick="openHhCalendarPopup(this, { startId: 'caseWorkStart', endId: 'caseWorkEnd', displayId: 'caseWorkDateVal', placeholder: '全部作業期間' })"
                     style="display:flex; align-items:center; gap:8px; background:#ffffff; border:1px solid #cbd5e1; border-radius:6px; padding:7px 12px; cursor:pointer; font-size: 15px; color:#1e293b; min-width:220px; user-select:none; transition:border-color 0.2s;">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#2563eb" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>
                  <span id="caseWorkDateVal" style="color:#64748b;">${filters.workStart && filters.workEnd ? escCaseText(filters.workStart + ' ～ ' + filters.workEnd) : '全部作業期間'}</span>
                </div>
                <input type="hidden" id="caseWorkStart" value="${escCaseText(filters.workStart)}">
                <input type="hidden" id="caseWorkEnd" value="${escCaseText(filters.workEnd)}">
              </div>

              <!-- 通報日起迄 (套用 hhCalendarPopup) -->
              <div class="search-filter-item">
                <span class="label">通報日起迄：</span>
                <div onclick="openHhCalendarPopup(this, { startId: 'caseRptStart', endId: 'caseRptEnd', displayId: 'caseRptDateVal', placeholder: '全部通報期間' })"
                     style="display:flex; align-items:center; gap:8px; background:#ffffff; border:1px solid #cbd5e1; border-radius:6px; padding:7px 12px; cursor:pointer; font-size: 15px; color:#1e293b; min-width:220px; user-select:none; transition:border-color 0.2s;">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#2563eb" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>
                  <span id="caseRptDateVal" style="color:#64748b;">${filters.reportStart && filters.reportEnd ? escCaseText(filters.reportStart + ' ～ ' + filters.reportEnd) : '全部通報期間'}</span>
                </div>
                <input type="hidden" id="caseRptStart" value="${escCaseText(filters.reportStart)}">
                <input type="hidden" id="caseRptEnd" value="${escCaseText(filters.reportEnd)}">
              </div>

              <!-- 所在地區 (縣市) -->
              <div class="search-filter-item">
                <label for="caseRegionFilter">所在地區(縣市)：</label>
                <select class="v-select" id="caseRegionFilter" style="min-width:140px; padding:7px 12px; font-size: 15px;">
                  <option value="">全部縣市</option>
                  ${[
                    '台北市', '新北市', '桃園市', '台中市', '台南市', '高雄市', '基隆市',
                    '新竹市', '新竹縣', '苗栗縣', '彰化縣', '南投縣', '雲林縣', '嘉義市',
                    '嘉義縣', '屏東縣', '宜蘭縣', '花蓮縣', '台東縣', '澎湖縣', '金門縣',
                    '連江縣'
                  ].map(city => `<option value="${city}"${selected('region', city)}>${city}</option>`).join('')}
                </select>
              </div>

              <!-- 作業名稱 -->
              <div class="search-filter-item">
                <label for="caseWorkNameFilter">作業名稱：</label>
                <input type="text" class="v-input" id="caseWorkNameFilter" value="${escCaseText(filters.workName)}" placeholder="請輸入作業名稱關鍵字" style="width:210px; padding:7px 12px; font-size: 15px;">
              </div>
              ${showCompanyFields ? `
              <!-- 作業單位 -->
              <div class="search-filter-item">
                <label for="caseContractorFilter">作業單位：</label>
                <input type="text" class="v-input" id="caseContractorFilter" value="${escCaseText(filters.contractor)}" placeholder="請輸入作業單位" style="width:210px; padding:7px 12px; font-size: 15px;">
              </div>

              <!-- 排序 [案件編號, 事業單位, 作業單位] -->
              <div class="search-filter-item">
                <label for="caseSortFilter">排序：</label>
                <select class="v-select" id="caseSortFilter" style="min-width:140px; padding:7px 12px; font-size: 15px;">
                  ${Object.keys(caseSortFields).map(label => `<option value="${label}"${selected('sort', label)}>${label}</option>`).join('')}
                </select>
              </div>
              ` : ''}
            </div>

            <!-- 查詢與重設按鈕：固定在區塊下方置中 -->
            <div class="search-filter-actions">
              <button type="submit" class="btn-search">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
                搜尋
              </button>
              <button type="button" class="btn-reset" onclick="resetCaseSearch()">重設</button>
            </div>
          </form>
        </div>

        <div id="case-search-results">${getCaseSearchResultsHtml(role)}</div>
      `;
    }

    function getCaseCompanyNames(row) {
      return [(row.company || '').trim(), (row.unit || '').trim()];
    }

    function searchCasesByCompany(keyword) {
      const role = window.currentRole || 'admin';
      const results = document.getElementById('case-search-results');
      const input = document.getElementById('caseCompanyFilter');
      if (!results || !input || (!canFilterInspectionCases(role) && role !== 'admin')) return;

      caseCompanyKeyword[role] = keyword.trim();
      if (canFilterInspectionCases(role)) {
        inspectionCaseFilters[role] = Object.fromEntries(Object.entries(inspectionFilterFields).map(([key, id]) => [
          key, document.getElementById(id)?.value.trim() || ''
        ]));
      }
      input.value = caseCompanyKeyword[role];
      results.innerHTML = getCaseSearchResultsHtml(role);
      updateSelectedCount();
      document.getElementById('case-search-summary')?.focus();
    }

    function applyInspectionCaseFilters() {
      if (!canFilterInspectionCases(window.currentRole)) return;
      const input = document.getElementById('caseCompanyFilter');
      if (input) searchCasesByCompany(input.value);
    }

    function resetCaseSearch() {
      const role = window.currentRole || 'admin';
      if (canFilterInspectionCases(role) || role === 'admin') caseCompanyKeyword[role] = '';
      if (canFilterInspectionCases(role)) inspectionCaseFilters[role] = {};
      renderView('caseSearch');
      document.getElementById('caseCompanyFilter')?.focus();
    }

    function caseDateKey(value) {
      const match = /^(\d{1,4})[/-](\d{1,2})[/-](\d{1,2})$/.exec(value ?? '');
      if (!match) return '';
      const [, year, month, day] = match;
      const gregorianYear = year.length < 4 ? Number(year) + 1911 : Number(year);
      return `${String(gregorianYear).padStart(4, '0')}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
    }

    function getInspectionFilteredCases(filters, sourceRows) {
      const { type, workStart, workEnd, reportStart, reportEnd, region, workName, contractor, sort } = filters;
      const rows = sourceRows.filter(row => {
        if (type && type !== (row.scale ? 'scale' : 'hazard')) return false;
        if (region && !row.region?.replace(/臺/g, '台').startsWith(region)) return false;
        if (workName && !row.workName?.toLowerCase().includes(workName.toLowerCase())) return false;
        if (contractor && !row.unit?.toLowerCase().includes(contractor.toLowerCase())) return false;
        if (workStart || workEnd) {
          const [start, end = start] = (row.workRange || '').split(/\s*~\s*/).map(caseDateKey);
          if (!start || (workStart && (end || start) < workStart) || (workEnd && start > workEnd)) return false;
        }
        if (reportStart || reportEnd) {
          const submitted = caseDateKey(row.submitDate);
          if (!submitted || (reportStart && submitted < reportStart) || (reportEnd && submitted > reportEnd)) return false;
        }
        return true;
      });
      const sortField = caseSortFields[sort];
      if (sortField) rows.sort((a, b) => String(a[sortField] ?? '').localeCompare(String(b[sortField] ?? ''), 'zh-TW', { numeric: true }));
      return rows;
    }

    function getCaseSearchResult(role) {
      const filters = inspectionCaseFilters[role];
      let scopeRows = inspectionCaseCatalog;
      if (role === 'filmInspection') {
        scopeRows = inspectionCaseCatalog.filter(row => {
          if (row.scale) return false;
          const ids = getFilmCaseWorkIds(DEMO_HAZARD_CASES[row.id]);
          return filters.filmWorkItem ? ids.includes(filters.filmWorkItem) : ids.length > 0;
        });
      }
      const rows = filters ? getInspectionFilteredCases(filters, scopeRows) : scopeRows;
      const keyword = caseCompanyKeyword[role] || '';
      if (!keyword) return { keyword, matchingCompanies: [], selectedCompany: '', rows };
      const searchText = keyword.toLowerCase();
      const matchingCompanies = [...new Set(rows.flatMap(getCaseCompanyNames))]
        .filter(name => name.toLowerCase().includes(searchText));
      const exactCompany = scopeRows.some(row => getCaseCompanyNames(row).includes(keyword));
      const selectedCompany = exactCompany ? keyword : matchingCompanies.length === 1 ? matchingCompanies[0] : '';
      return {
        keyword, matchingCompanies, selectedCompany,
        rows: selectedCompany ? rows.filter(row => getCaseCompanyNames(row).includes(selectedCompany)) : []
      };
    }

    function getCaseSearchSummaryHtml(role, message, hasRows = false) {
      return `
        <div class="case-results-header">
          <p id="case-search-summary" class="case-search-summary" tabindex="-1">${message}</p>
          ${role === 'inspection' ? `
            <button type="button" class="btn-reset case-download-csv" ${hasRows ? '' : 'disabled'}
              onclick="downloadInspectionCasesCsv()">下載 CSV</button>
          ` : ''}
        </div>`;
    }

    function getCaseSearchResultsHtml(role) {
      const isInspection = role === 'inspection';
      const isFilmInspection = role === 'filmInspection';
      const showCompanyFields = canFilterInspectionCases(role) || role === 'admin';
      const { keyword, matchingCompanies, selectedCompany, rows } = getCaseSearchResult(role);
      if (keyword && !selectedCompany) {
        const message = matchingCompanies.length
          ? `找到 ${matchingCompanies.length} 家符合「${escCaseText(keyword)}」的公司或單位，請選擇一家查看案件。`
          : `找不到符合「${escCaseText(keyword)}」的公司或單位。`;
        return `
          ${getCaseSearchSummaryHtml(role, message)}
          ${matchingCompanies.length ? `
            <ul class="case-company-matches">
              ${matchingCompanies.sort((a, b) => a.localeCompare(b, 'zh-TW')).map(name => `
                <li><button type="button" class="btn-reset" value="${escCaseText(name)}"
                  onclick="searchCasesByCompany(this.value)">${escCaseText(name)}</button></li>
              `).join('')}
            </ul>` : ''}
        `;
      }

      // 操作欄位按鈕：
      // - 勞檢機構: [審核, 檢視]
      // - 管理者:   [檢視]
      // - 事業單位: [編輯, 刪除, 檢視]
      const actionButtons = (caseNo, explicitStatus) => {
        let st = explicitStatus;
        if (!st) {
          const caseData = getHazardCaseData(caseNo);
          st = (caseData && caseData.caseNo === caseNo) ? caseData.status : null;
        }
        if (!st) {
          if (caseNo.includes('004')) st = '取消';
          else if (caseNo.includes('003')) st = '待確認';
          else if (caseNo.includes('002')) st = '已備查';
          else st = '待確認';
        }
        const isViewOnly = (st === '取消');

        if (isInspection) {
          // 勞檢機構：取消的案件只能檢視
          if (isViewOnly) {
            return `
              <button class="action-btn view" title="檢視" onclick="openHazardCaseDetail('${caseNo}')"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg></button>
            `;
          }
          return `
            <button class="action-btn view" title="閱讀通報資料" onclick="openHazardCaseDetail('${caseNo}')"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg></button>
          `;
        } else if (role === 'admin' || isFilmInspection) {
          return `
            <button class="action-btn view" title="檢視" onclick="openHazardCaseDetail('${caseNo}')"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg></button>
          `;
        } else {
          // 事業單位：取消的案件只能檢視
          if (isViewOnly) {
            return `
              <button class="action-btn view" title="檢視" onclick="openHazardCaseDetail('${caseNo}')"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg></button>
            `;
          }
          return `
            <button class="action-btn edit" title="編輯" onclick="openCaseEditDialog('${caseNo}', '高架橋梁外牆防蝕吊掛塗裝作業')"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg></button>
            <button class="action-btn delete" title="取消" data-case-no="${portalEscape(caseNo)}" onclick="cancelHazardCase(this.dataset.caseNo)" style="color:#dc2626;"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><line x1="15" y1="9" x2="9" y2="15"></line><line x1="9" y1="9" x2="15" y2="15"></line></svg></button>
            <button class="action-btn view" title="檢視" onclick="openHazardCaseDetail('${caseNo}')"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg></button>
          `;
        }
      };

      const hasCaseSelection = isInspection || canConfirmCaseRead();
      const checkColTh = hasCaseSelection ? '<th style="width:40px; text-align:center;"><input type="checkbox" id="checkAllCases" onchange="toggleAllCases(this)" title="全選/取消全選" style="cursor:pointer; width:16px; height:16px;"></th>' : '';
      const checkColTd = (caseNo, explicitStatus) => {
        if (!hasCaseSelection) return '';
        let st = explicitStatus;
        if (!st) {
          const caseData = getHazardCaseData(caseNo);
          st = (caseData && caseData.caseNo === caseNo) ? caseData.status : null;
        }
        if (!st) {
          if (caseNo.includes('004')) st = '取消';
          else if (caseNo.includes('003')) st = '待確認';
          else if (caseNo.includes('002')) st = '已備查';
          else st = '待確認';
        }
        if (st === '取消') {
          return `<td style="text-align:center; color:#94a3b8;"><input type="checkbox" disabled title="已${st}案件不可再執行批次操作" style="cursor:not-allowed; opacity:0.35;"></td>`;
        }
        return `<td style="text-align:center;"><input type="checkbox" class="case-checkbox" value="${caseNo}" onchange="updateSelectedCount()" style="cursor:pointer; width:16px; height:16px;"></td>`;
      };

      const hasFilters = canFilterInspectionCases(role) && Object.entries(inspectionCaseFilters[role]).some(([key, value]) => key !== 'sort' && value);
      const resultLabel = selectedCompany
        ? `「${escCaseText(selectedCompany)}」的相關案件`
        : hasFilters ? '篩選結果' : isFilmInspection ? '全部影視作業通報' : '全部案件';
      return `
        ${showCompanyFields ? getCaseSearchSummaryHtml(role, `${resultLabel}，共 ${rows.length} 筆`, rows.length > 0) : ''}
        <!-- 案件列表: [勾選, 案件編號, (事業單位, 作業單位), 作業名稱, 所在地區, 作業日起迄, 通報日, 操作] -->
        <div class="v-table-wrap" id="case-list-wrap">
          <table class="v-table">
            <thead>
              <tr>
                ${checkColTh}
                <th>案件編號</th>
                ${showCompanyFields ? '<th>事業單位</th><th>作業單位</th>' : ''}
                <th>作業名稱</th>
                <th>所在地區</th>
                <th>作業日起迄</th>
                <th>通報日</th>
                <th class="v-table-center">操作</th>
              </tr>
            </thead>
            <tbody>
              ${rows.map(row => {
                const scaleBadge = row.scale
                  ? ' <span style="display:inline-block; white-space:nowrap; background:#e0f2fe; color:#0369a1; font-size: 13.5px; padding:2px 8px; border-radius:4px; font-weight:600; margin-left:6px;">一定規模</span>'
                  : '';
                const orgCols = showCompanyFields
                  ? `<td><strong>${escCaseText(row.company)}</strong></td><td>${escCaseText(row.unit)}</td>`
                  : '';
                const filmItems = isFilmInspection
                  ? getFilmCaseWorkIds(DEMO_HAZARD_CASES[row.id]).map(id => filmCaseWorkItems[id]).join('、')
                  : '';
                return `<tr>
                  ${checkColTd(row.id, row.status)}
                  <td><code>${escCaseText(row.id)}</code></td>
                  ${orgCols}
                  <td><strong>${escCaseText(row.workName)}</strong>${scaleBadge}${filmItems ? `<br><small>${escCaseText(filmItems)}</small>` : ''}</td>
                  <td>${escCaseText(row.region)}</td>
                  <td>${escCaseText(row.workRange)}</td>
                  <td>${escCaseText(row.submitDate)}</td>
                  <td class="v-table-center" style="white-space:nowrap;">
                    ${actionButtons(row.id, row.status)}
                  </td>
                </tr>`;
              }).join('') || `<tr><td class="v-table-center" colspan="${(showCompanyFields ? 8 : 6) + Number(hasCaseSelection)}">查無符合條件的通報案件。</td></tr>`}
            </tbody>
          </table>
          ${!showCompanyFields && rows.length ? `
            <div class="table-footer">
              <span>顯示第 1 至 ${rows.length} 筆，共 ${rows.length} 筆</span>
              <div class="pagination-btns">
                <button class="page-btn active">1</button>
              </div>
            </div>
          ` : ''}
        </div>
      `;
    }


    function createInspectionCasesCsv(rows) {
      const content = [
        ['案件編號', '通報類型', '事業單位', '作業單位', '作業名稱', '所在地區', '作業日起迄', '通報日'],
        ...rows.map(row => [
          row.id, caseTypeNames[row.scale ? 'scale' : 'hazard'], row.company, row.unit,
          row.workName, row.region, row.workRange, row.submitDate
        ])
      ];
      const csvCell = value => {
        const text = String(value ?? '');
        const safeText = /^[\t\r\n]|^\s*[=+\-@＝＋－＠]/.test(text) ? "'" + text : text;
        return '"' + safeText.replace(/"/g, '""') + '"';
      };
      return '\uFEFF' + content.map(row => row.map(csvCell).join(',')).join('\r\n') + '\r\n';
    }

    function downloadInspectionCasesCsv() {
      if (window.currentRole !== 'inspection') return;
      const { rows } = getCaseSearchResult('inspection');
      if (!rows.length) return;

      const blob = new Blob([createInspectionCasesCsv(rows)], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Taipei' });
      link.href = url;
      link.download = `通報案件查詢-${today}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }

    function toggleAllCases(masterCheckbox) {
      const checkboxes = document.querySelectorAll('.case-checkbox');
      checkboxes.forEach(cb => {
        cb.checked = masterCheckbox.checked;
      });
      updateSelectedCount();
    }

    function updateSelectedCount() {
      const checkboxes = document.querySelectorAll('.case-checkbox');
      const checked = document.querySelectorAll('.case-checkbox:checked');
      const countEl = document.getElementById('batchSelectCount');
      const allCb = document.getElementById('checkAllCases');
      if (countEl) {
        countEl.textContent = checked.length;
      }
      if (allCb) {
        allCb.checked = checkboxes.length > 0 && checkboxes.length === checked.length;
      }
    }

    function handleBatchAudit(actionType) {
      const canRunAction = actionType === '備查'
        ? canConfirmCaseRead()
        : actionType === '取消' && window.currentRole === 'inspection';
      if (!canRunAction) return;
      const checked = document.querySelectorAll('.case-checkbox:checked');
      if (checked.length === 0) {
        alert('請先勾選欲批次【' + actionType + '】的通報案件！');
        return;
      }
      const caseIds = Array.from(checked).map(cb => cb.value);

      // 批次取消：需檢查勾選案件狀態是否都是「已備查」
      if (actionType === '取消') {
        const notRecorded = [];
        caseIds.forEach(id => {
          const caseData = getHazardCaseData(id);
          let st = (caseData && caseData.caseNo === id) ? caseData.status : null;
          if (!st) {
            if (id.includes('004')) st = '取消';
            else if (id.includes('003')) st = '待確認';
            else if (id.includes('002')) st = '已備查';
            else st = '待確認';
          }
          if (st !== '已備查') {
            notRecorded.push(id);
          }
        });

        if (notRecorded.length > 0) {
          alert('下列案件目前無法批次取消，請聯絡管理者。\n\n' + notRecorded.join('\n'));
          return;
        }
      }

      const confirmMsg = '確定要將以下 ' + caseIds.length + ' 筆案件進行批次【' + actionType + '】作業嗎？\n\n案件清單：\n' + caseIds.join(', ');
      if (confirm(confirmMsg)) {
        const nextStatus = actionType === '備查' ? '已備查' : actionType;
        applyInspectionCaseStatus(caseIds, nextStatus);
        alert('已成功完成 ' + caseIds.length + ' 筆案件之【' + actionType + '】作業！');
        if (typeof renderView === 'function') renderView('caseSearch');
      }
    }

    /* =============================================================
     * 勞檢機構案件列表：批次改派管轄單位功能
     * ============================================================= */
    function openBatchReassignDialog() {
      if (window.currentRole === 'filmInspection') return;
      const checked = document.querySelectorAll('.case-checkbox:checked');
      if (checked.length === 0) {
        alert('請先勾選欲進行【批次改派】的通報案件！');
        return;
      }
      const caseIds = Array.from(checked).map(cb => cb.value);

      const bodyHtml = `
        <div style="display:flex; flex-direction:column; gap:16px;">
          <!-- 勾選案件摘要清單 -->
          <div style="background:#f0f9ff; border:1px solid #bae6fd; border-radius:8px; padding:12px 14px;">
            <div style="font-size: 13px; color:#0369a1; font-weight:bold; margin-bottom:6px; display:flex; align-items:center; gap:6px;">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg>
              已選取 ${caseIds.length} 筆通報案件準備改派：
            </div>
            <div style="display:flex; flex-wrap:wrap; gap:6px;">
              ${caseIds.map(id => `<span style="background:#ffffff; border:1px solid #7dd3fc; color:#0284c7; padding:2px 8px; border-radius:4px; font-size: 12.5px; font-family:monospace; font-weight:600;">${id}</span>`).join('')}
            </div>
          </div>

          <!-- 選擇管轄勞動檢查單位 -->
          <div class="form-field-group">
            <label style="font-size: 13.5px; font-weight:600; color:#334155; margin-bottom:6px; display:block;">
              新管轄勞動檢查單位 <span class="form-req" style="color:#ef4444;">*</span>
            </label>
            <select class="v-select" id="reassignTargetUnit" style="width:100%; padding:9px 12px; font-size: 13.5px; border:1px solid #cbd5e1; border-radius:6px; background:#fff;" required>
              <option value="">-- 請選擇管轄勞動檢查單位 --</option>
              ${ALL_ADMIN_UNITS_LIST.map(u => `<option value="${u}">${u}</option>`).join('')}
            </select>
          </div>

          <!-- 改派原因與備註說明 -->
          <div class="form-field-group">
            <label style="font-size: 13.5px; font-weight:600; color:#334155; margin-bottom:6px; display:block;">
              改派原因／備註說明 <span style="font-size: 12px; font-weight:normal; color:#64748b;">(選填)</span>
            </label>
            <textarea class="v-textarea" id="reassignReason" rows="3" placeholder="例如：依工程跨區實際作業地調整、轄區管轄權移交更正、廠商申報資料修正等" style="width:100%; padding:8px 12px; font-size: 13.5px; border:1px solid #cbd5e1; border-radius:6px; font-family:inherit; resize:vertical; box-sizing:border-box;"></textarea>
          </div>

          <!-- 操作按鈕列 (與案件通報完全一致) -->
          <div style="display:flex; justify-content:flex-end; align-items:center; gap:12px; margin-top:14px; padding-top:16px; border-top:1px solid #e2e8f0;">
            <button type="button" class="v-btn v-btn-cancel" onclick="closeVDialog()" style="padding:9px 22px; font-size: 14px; font-weight:600; border-radius:6px; cursor:pointer; background:#fff; border:1px solid #cbd5e1; color:#475569;">取消</button>
            <button type="button" class="btn-add" onclick="submitBatchReassign()" style="background:#16a34a; padding:9px 24px; font-size: 14px; font-weight:700; border-radius:6px; border:none; color:#fff; cursor:pointer; display:inline-flex; align-items:center; gap:6px; box-shadow:0 1px 2px rgba(0,0,0,0.08);">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"></polyline></svg>
              確認改派
            </button>
          </div>
        </div>
      `;

      openVDialog({
        title: '批次改派管轄勞動檢查單位',
        titleMsg: '※ 將勾選案件重新指派至指定勞動檢查機構審查列管',
        maxWidth: '650px',
        hideFooter: true,
        bodyHtml: bodyHtml
      });
    }

    function submitBatchReassign() {
      if (window.currentRole === 'filmInspection') return;
      const checked = document.querySelectorAll('.case-checkbox:checked');
      if (checked.length === 0) {
        alert('請先勾選欲進行【批次改派】的通報案件！');
        return;
      }
      const caseIds = Array.from(checked).map(cb => cb.value);

      const targetUnit = document.getElementById('reassignTargetUnit')?.value;
      const reason = document.getElementById('reassignReason')?.value.trim();

      if (!targetUnit) {
        alert('請選擇欲改派的新管轄勞動檢查單位！');
        return;
      }

      const confirmText = '確定要將以下 ' + caseIds.length + ' 筆案件改派至【' + targetUnit + '】嗎？\n\n案件清單：\n' + caseIds.join(', ') + (reason ? ('\n\n改派原因：' + reason) : '');
      if (confirm(confirmText)) {
        alert('改派流程展示完成。此功能尚未接入案件儲存及機構收案服務，尚未變更管轄單位；所填內容保留於本畫面。');
      }
    }

    window.openBatchReassignDialog = openBatchReassignDialog;
    window.submitBatchReassign = submitBatchReassign;


// 全域導出
window.getCaseSearchViewHtml = getCaseSearchViewHtml;
window.toggleAllCases = toggleAllCases;
window.updateSelectedCount = updateSelectedCount;
window.handleBatchAudit = handleBatchAudit;
window.setCaseFilingEnabled = setCaseFilingEnabled;
window.cancelHazardCase = cancelHazardCase;
window.openBatchReassignDialog = openBatchReassignDialog;
window.submitBatchReassign = submitBatchReassign;
window.searchCasesByCompany = searchCasesByCompany;
window.applyInspectionCaseFilters = applyInspectionCaseFilters;
window.downloadInspectionCasesCsv = downloadInspectionCasesCsv;
window.resetCaseSearch = resetCaseSearch;
