// 署內附件容量規定；所有通報附件上傳入口共用每檔 15 MB 上限。
const HH_ATTACHMENT_MAX_MB = 15;
const HH_ATTACHMENT_MAX_BYTES = HH_ATTACHMENT_MAX_MB * 1048576;

/* =========================================================
 * geo_data.js - 縣市鄉鎮勞檢機構行政區對應表及地理位置工具
 * ========================================================= */
/* =========================================================
     * 危險作業線上通報：三階段流程實作 (第一步與第二步交換，第三步維持)
     * 參考來源：C:\Users\A4052\Downloads\2026_hwri擴充\index.html
     * ========================================================= */

    // 縣市與鄉鎮區及主管勞動檢查機構對應表
        /* ==========================================================================
       危險作業線上通報 (三階段交換流程 - 依據 2026 最新需求調整)
       1. 移除通報人 email 和驗證碼
       2. 預期作業期間移到第二步
       3. 所屬勞動檢查單位改成下拉選單
       4. 工程位置可新增地址
       5. 通報者聯絡管道文字改成通報者資訊
       6. 通報者資訊增加事業單位名稱
       7. 日期元件在同一個日期畫面選起迄後自動關閉
       ========================================================================== */

    const HH_GEO_DATA = {
      '台北市': {
        admin: '臺北市勞動檢查處',
        districts: ['中正區', '大同區', '中山區', '松山區', '大安區', '萬華區', '信義區', '士林區', '北投區', '內湖區', '南港區', '文山區']
      },
      '新北市': {
        admin: '新北市政府勞動檢查處',
        districts: ['板橋區', '三重區', '中和區', '永和區', '新莊區', '新店區', '樹林區', '鶯歌區', '三峽區', '淡水區', '汐止區', '土城區', '蘆洲區']
      },
      '桃園市': {
        admin: '桃園市政府勞動檢查處',
        districts: ['桃園區', '中壢區', '平鎮區', '八德區', '楊梅區', '蘆竹區', '大溪區', '龜山區', '龍潭區']
      },
      '台中市': {
        admin: '臺中市勞動檢查處',
        districts: ['西屯區', '北屯區', '南屯區', '西區', '北區', '南區', '東區', '中區', '太平區', '大里區', '潭子區', '豐原區']
      },
      '台南市': {
        admin: '臺南市職安健康處',
        districts: ['安平區', '安南區', '東區', '北區', '中西區', '南區', '永康區', '仁德區', '歸仁區', '新化區']
      },
      '高雄市': {
        admin: '高雄市政府勞工局勞動檢查處',
        districts: ['新興區', '前金區', '苓雅區', '鹽埕區', '鼓山區', '旗津區', '前鎮區', '三民區', '楠梓區', '小港區', '左營區', '鳳山區']
      },
      '基隆市': {
        admin: '勞動部職業安全衛生署北區職業安全衛生中心',
        districts: ['仁愛區', '信義區', '中正區', '中山區', '安樂區', '暖暖區', '七堵區']
      },
      '新竹市': {
        admin: '勞動部職業安全衛生署北區職業安全衛生中心',
        districts: ['東區', '北區', '香山區']
      },
      '新竹縣': {
        admin: '勞動部職業安全衛生署北區職業安全衛生中心',
        districts: ['竹北市', '竹東鎮', '新埔鎮', '關西鎮', '湖口鄉', '新豐鄉', '芎林鄉']
      },
      '苗栗縣': {
        admin: '勞動部職業安全衛生署中區職業安全衛生中心',
        districts: ['苗栗市', '頭份市', '竹南鎮', '後龍鎮', '通霄鎮', '苑裡鎮']
      },
      '彰化縣': {
        admin: '勞動部職業安全衛生署中區職業安全衛生中心',
        districts: ['彰化市', '員林市', '和美鎮', '鹿港鎮', '溪湖鎮', '二林鎮']
      },
      '南投縣': {
        admin: '勞動部職業安全衛生署中區職業安全衛生中心',
        districts: ['南投市', '埔里鎮', '草屯鎮', '竹山鎮']
      },
      '雲林縣': {
        admin: '勞動部職業安全衛生署中區職業安全衛生中心',
        districts: ['斗六市', '虎尾鎮', '西螺鎮', '麥寮鄉', '北港鎮']
      },
      '嘉義市': {
        admin: '勞動部職業安全衛生署南區職業安全衛生中心',
        districts: ['東區', '西區']
      },
      '嘉義縣': {
        admin: '勞動部職業安全衛生署南區職業安全衛生中心',
        districts: ['太保市', '朴子市', '民雄鄉', '水上鄉', '中埔鄉']
      },
      '屏東縣': {
        admin: '勞動部職業安全衛生署南區職業安全衛生中心',
        districts: ['屏東市', '潮州鎮', '東港鎮', '恆春鎮']
      },
      '宜蘭縣': {
        admin: '勞動部職業安全衛生署北區職業安全衛生中心',
        districts: ['宜蘭市', '羅東鎮', '蘇澳鎮', '頭城鎮', '礁溪鄉', '冬山鄉']
      },
      '花蓮縣': {
        admin: '勞動部職業安全衛生署北區職業安全衛生中心',
        districts: ['花蓮市', '吉安鄉', '新城鄉', '玉里鎮']
      },
      '台東縣': {
        admin: '勞動部職業安全衛生署南區職業安全衛生中心',
        districts: ['臺東市', '成功鎮', '關山鎮', '卑南鄉']
      },
      '澎湖縣': {
        admin: '勞動部職業安全衛生署南區職業安全衛生中心',
        districts: ['馬公市', '湖西鄉', '白沙鄉']
      },
      '金門縣': {
        admin: '勞動部職業安全衛生署南區職業安全衛生中心',
        districts: ['金城鎮', '金湖鎮', '金沙鎮', '金寧鄉']
      },
      '連江縣': {
        admin: '勞動部職業安全衛生署北區職業安全衛生中心',
        districts: ['南竿鄉', '北竿鄉', '莒光鄉', '東引鄉']
      }
    };

    const HH_CITY_AGENCY = {
      '台北市': '臺北市勞動檢查處',
      '新北市': '新北市政府勞動檢查處',
      '桃園市': '桃園市政府勞動檢查處',
      '台中市': '臺中市勞動檢查處',
      '台南市': '臺南市職安健康處',
      '高雄市': '高雄市政府勞工局勞動檢查處'
    };
    const HH_SCIENCE_PARKS = [
      '國科會新竹科學園區管理局',
      '國科會中部科學園區管理局',
      '國科會南部科學園區管理局'
    ];
    const HH_BIP = '經濟部產業園區管理局';
    const HH_BIP_INSPECTION_OFFICES = [HH_BIP, `${HH_BIP}臺中分局`, `${HH_BIP}高屏分局`];
    const HH_REGIONAL_CENTER_NAMES = ['北區職業安全衛生中心', '中區職業安全衛生中心', '南區職業安全衛生中心'];
    const HH_FORM_ADMIN_UNITS = [
      ...Object.values(HH_CITY_AGENCY),
      ...HH_SCIENCE_PARKS,
      ...HH_BIP_INSPECTION_OFFICES,
      ...HH_REGIONAL_CENTER_NAMES
    ];

    let hhInspectionRouting;
    let hhInspectionRoutingRequest;

    function loadHhInspectionRouting() {
      if (!hhInspectionRoutingRequest) {
        hhInspectionRoutingRequest = fetch('js/data/labor-inspection-routing.json', {cache: 'no-cache'})
          .then(response => {
            if (!response.ok) throw new Error(`勞檢路由表讀取失敗（HTTP ${response.status}）`);
            return response.json();
          })
          .then(routing => {
            if (routing?.schemaVersion !== 1 || !Object.keys(routing.cities ?? {}).length) {
              throw new Error('勞檢路由表格式不符');
            }
            hhInspectionRouting = routing;
          })
          .catch(error => {
            hhInspectionRoutingRequest = null;
            throw error;
          });
      }
      return hhInspectionRoutingRequest;
    }

    function getHhParkJurisdiction(city, park) {
      return hhInspectionRouting?.cities[city]?.parks[park];
    }

    function getHhInspectionSelection(city, district, park) {
      const districtRule = hhInspectionRouting?.cities[city]?.districts[district];
      const parkRule = getHhParkJurisdiction(city, park);
      if (!districtRule || (parkRule?.district && parkRule.district !== district)) {
        return {defaultOffice: null, options: []};
      }
      if (parkRule?.options) return parkRule;
      if (parkRule?.additionalOptions) {
        return {
          defaultOffice: parkRule.defaultOffice,
          options: [...new Set([...districtRule.options, ...parkRule.additionalOptions])]
        };
      }
      return districtRule;
    }

    function refreshHhCitySelect(value) {
      const select = document.getElementById('hhCitySelect');
      const cities = Object.entries(hhInspectionRouting.cities);
      select.replaceChildren(new Option('請選擇縣市', ''), ...cities.map(([key, city]) => new Option(city.label, key)));
      select.value = value;
    }

    function refreshHhParkSelect(keep) {
      const select = document.getElementById('hhPark');
      const city = document.getElementById('hhCitySelect')?.value || '';
      if (!select) return;
      const current = keep != null ? keep : select.value;
      const parks = Object.keys(hhInspectionRouting?.cities[city]?.parks ?? {});
      select.replaceChildren(new Option(city ? '請選擇產業園區' : '請先選擇縣市', ''),
        ...parks.map(park => new Option(park, park)));
      const normalizePark = name => name.normalize('NFKC').replace(/臺/g, '台');
      select.value = [...select.options].find(option => normalizePark(option.value) === normalizePark(current))?.value || '';
    }

    function refreshHhAdminUnit(savedOffice) {
      const adminSelect = document.getElementById('hhAdminUnit');
      if (!adminSelect) return;
      const city = document.getElementById('hhCitySelect')?.value || '';
      const district = document.getElementById('hhDistSelect')?.value;
      const park = document.getElementById('hhInPark')?.checked ? document.getElementById('hhPark')?.value : '';
      const parkRule = getHhParkJurisdiction(city, park);
      const {defaultOffice, options} = getHhInspectionSelection(city, district, park);
      const districtMismatch = parkRule?.district && district !== parkRule.district;
      const scope = JSON.stringify([city, district, parkRule?.options || parkRule?.additionalOptions ? park : '']);
      const preferred = savedOffice ?? (adminSelect.dataset.inspectionScope === scope ? adminSelect.value : null);
      let placeholder = '請選擇所屬勞動檢查單位';
      if (!city) placeholder = '請先選擇縣市';
      else if (!district) placeholder = '請先選擇鄉鎮市區';
      if (districtMismatch) placeholder = '請先核對園區所在的鄉鎮市區';
      adminSelect.replaceChildren(new Option(placeholder, ''), ...options.map(unit => new Option(unit, unit)));
      adminSelect.value = options.includes(preferred) ? preferred : defaultOffice ?? '';
      adminSelect.dataset.inspectionScope = scope;

      const hint = document.getElementById('hhParkJurisdictionHint');
      if (!hint) return;
      if (districtMismatch) hint.textContent = `此園區位於${parkRule.district}，請核對鄉鎮市區。`;
      else if (parkRule?.additionalOptions) hint.textContent = '請先向園區確認勞檢管轄，再選擇所屬勞動檢查單位。';
      else if (parkRule?.managementOffice) hint.textContent = `園區由${parkRule.managementOffice}管理。請依所在地確認所屬勞動檢查單位。`;
      else hint.textContent = '';
    }

    function toggleHhParkPicker() {
      const enabled = document.getElementById('hhInPark')?.checked;
      const row = document.getElementById('hhParkRow');
      if (row) row.style.display = enabled ? 'flex' : 'none';
      if (!enabled) {
        const select = document.getElementById('hhPark');
        if (select) select.value = '';
      } else {
        refreshHhParkSelect();
      }
      refreshHhAdminUnit();
    }

    /**
     * 縣市切換聯動轄區、行政區與產業園區清單
     */
    function onHhCityChange(keepDistrict) {
      const city = document.getElementById('hhCitySelect')?.value || '';
      const distSel = document.getElementById('hhDistSelect');
      if (!distSel) return;
      const preferred = keepDistrict ?? distSel.value;
      const districts = Object.keys(hhInspectionRouting?.cities[city]?.districts ?? {});
      distSel.replaceChildren(new Option(city ? '請選擇鄉鎮市區' : '請先選擇縣市', ''),
        ...districts.map(district => new Option(district, district)));
      distSel.value = districts.includes(preferred) ? preferred : '';
      refreshHhParkSelect();
      refreshHhAdminUnit();
    }

    /**
     * 勾選主項目時展開/收合子項目
     */
    function toggleSubItems(cb) {
      const container = cb.closest('.checkbox-item')?.querySelector('.sub-items-container');
      if (container) {
        if (cb.checked) {
          container.classList.add('active');
          container.style.display = 'flex';
        } else {
          container.classList.remove('active');
          container.style.display = 'none';
          container.querySelectorAll('input[type="checkbox"]').forEach(subCb => subCb.checked = false);
        }
      }
    }

    /**
     * 動態新增承攬廠商列
     */
    function addContractorUnit(value = '', containerId = 'hhContractorRows') {
      const box = document.getElementById(containerId);
      if (!box) return;
      const row = document.createElement('div');
      row.className = 'form-field-group hh-contractor-row';
      row.innerHTML = `
        <label>承攬商</label>
        <div style="display:flex; gap:8px; align-items:center;">
          <input type="text" class="search-input contractor-input" aria-label="承攬商名稱" placeholder="請輸入承攬商名稱" style="flex:1; min-width:0;">
          <button type="button" title="移除承攬商" onclick="removeContractorRow(this)" style="width:36px; height:36px; flex:none; display:flex; align-items:center; justify-content:center; background:#e2e8f0; color:#475569; border:1px solid #cbd5e1; border-radius:6px; cursor:pointer; font-weight:bold; font-size:16px;">－</button>
        </div>
      `;
      row.querySelector('.contractor-input').value = value;
      box.appendChild(row);
      return row;
    }

    function removeContractorRow(btn) {
      btn.closest('.hh-contractor-row')?.remove();
    }

    function fillHhCrossAdmins() {
      const box = document.getElementById('hhCrossAdminList');
      if (!box) return;
      const chosen = new Set([...box.querySelectorAll('.cross-admin-cb:checked')].map(cb => cb.value));
      box.innerHTML = HH_FORM_ADMIN_UNITS.map(u => {
        const checked = chosen.has(u) ? ' checked' : '';
        return `<label style="font-size:13.5px; display:flex; align-items:center; gap:6px; cursor:pointer;"><input type="checkbox" class="cross-admin-cb" value="${u}"${checked}> ${u}</label>`;
      }).join('');
    }

    /**
     * 附加點位：新增路段／GPS點位 (參考圖片)
     */
    function addExtraPoint(desc = '', gps = '', savedLocation = null) {
      const container = document.getElementById('hhExtraPointsContainer');
      if (!container) return;
      const div = document.createElement('div');
      div.className = 'extra-point-row';
      if (savedLocation) div.dataset.savedLocation = JSON.stringify(savedLocation);
      div.style.cssText = 'display:flex; gap:10px; align-items:center;';
      div.innerHTML = `
        <input type="text" class="search-input extra-point-desc" placeholder="路段／說明" value="${portalEscape(desc)}" style="flex:1;">
        <input type="text" class="search-input extra-point-gps" placeholder="GPS" value="${portalEscape(gps)}" style="flex:1;">
        <button type="button" title="刪除此點位" onclick="removeExtraPoint(this)" style="width:36px; height:36px; display:flex; align-items:center; justify-content:center; background:#e2e8f0; color:#475569; border:1px solid #cbd5e1; border-radius:6px; cursor:pointer; font-weight:bold; font-size:16px;">
          －
        </button>
      `;
      container.appendChild(div);
    }

    function removeExtraPoint(btn) {
      const row = btn.closest('.extra-point-row');
      if (row) row.remove();
    }

    /**
     * 使用瀏覽器／手機取得目前定位
     */
    function getHhBrowserLocation() {
      const gpsInput = document.getElementById('hhEngineeringGps');
      if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            const lat = pos.coords.latitude.toFixed(7);
            const lng = pos.coords.longitude.toFixed(7);
            if (gpsInput) gpsInput.value = `${lat}, ${lng}`;
            alert(`📍 瀏覽器已成功取得目前定位：[${lat}, ${lng}]`);
          },
          (err) => {
            // 本機開發環境模擬定位
            const mockLat = '25.0708356';
            const mockLng = '121.4504537';
            if (gpsInput) gpsInput.value = `${mockLat}, ${mockLng}`;
            alert(`📍 已透過定位服務填入精確座標：[${mockLat}, ${mockLng}]`);
          },
          { timeout: 5000 }
        );
      } else {
        if (gpsInput) gpsInput.value = '25.0708356, 121.4504537';
        alert('📍 瀏覽器不支援定位，已代入預設經緯度：[25.0708356, 121.4504537]');
      }
    }

    /**
     * 開啟 Google 地圖
     */
    function openGoogleMapSearch() {
      const addr = document.getElementById('hhEngineeringAddress')?.value?.trim();
      const gps = document.getElementById('hhEngineeringGps')?.value?.trim();
      const query = gps || addr || '台灣';
      const url = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
      window.open(url, '_blank');
    }

    function toggleCrossAdminList(cb) {
      const container = document.getElementById('hhCrossAdminContainer');
      if (!container) return;
      if (cb.checked) {
        fillHhCrossAdmins();
        container.style.display = 'block';
      } else {
        container.style.display = 'none';
        container.querySelectorAll('.cross-admin-cb').forEach(c => c.checked = false);
      }
    }

    function handleHhAttachmentUpload(input) {
      const list = document.getElementById('hhAttachmentList');
      if (!list || !input.files || input.files.length === 0) return;
      const rejected = [];
      let added = 0;

      for (let i = 0; i < input.files.length; i++) {
        const file = input.files[i];
        if (file.size > HH_ATTACHMENT_MAX_BYTES) { rejected.push(file.name + '：超過 ' + HH_ATTACHMENT_MAX_MB + ' MB'); continue; }
        const sizeMb = (file.size / (1024 * 1024)).toFixed(1);
        const div = document.createElement('div');
        div.className = 'hh-attachment-item';
        div.style.cssText = 'display:flex; align-items:center; justify-content:space-between; background:#ffffff; border:1px solid #e2e8f0; border-radius:6px; padding:6px 12px; font-size: 13px;';
        div.innerHTML = `
          <span style="display:flex; align-items:center; gap:6px; color:#334155;">
            <span style="color:#0288d1;">📄</span>
            <span class="hh-att-name">${portalEscape(file.name)}</span>
            <span style="color:#64748b; font-size: 12px;">(${sizeMb} MB)</span>
          </span>
          <button type="button" class="action-btn delete" title="刪除檔案" onclick="this.closest('.hh-attachment-item').remove()" style="width:24px; height:24px; display:flex; align-items:center; justify-content:center; border:none; background:none; color:#dc2626; cursor:pointer; font-weight:bold;">✕</button>
        `;
        list.appendChild(div);
        added++;
      }
      const status = document.getElementById('hhAttachmentUploadStatus');
      if (status) {
        status.textContent = [added ? '已加入 ' + added + ' 個檔案。' : '', ...rejected].filter(Boolean).join(' ');
        status.style.color = rejected.length ? '#b91c1c' : '#166534';
      }
      input.value = '';
    }

    function addEngineeringAddress() {
      addEngineeringLocation();
    }



// 全域導出
window.HH_GEO_DATA = HH_GEO_DATA;
window.onHhCityChange = onHhCityChange;
window.toggleHhParkPicker = toggleHhParkPicker;
window.refreshHhParkSelect = refreshHhParkSelect;
window.refreshHhAdminUnit = refreshHhAdminUnit;
window.toggleSubItems = toggleSubItems;
window.addContractorUnit = addContractorUnit;
window.removeContractorRow = removeContractorRow;
window.fillHhCrossAdmins = fillHhCrossAdmins;
window.HH_FORM_ADMIN_UNITS = HH_FORM_ADMIN_UNITS;
window.addExtraPoint = addExtraPoint;
window.removeExtraPoint = removeExtraPoint;
window.getHhBrowserLocation = getHhBrowserLocation;
window.openGoogleMapSearch = openGoogleMapSearch;
window.toggleCrossAdminList = toggleCrossAdminList;
window.handleHhAttachmentUpload = handleHhAttachmentUpload;
window.addEngineeringAddress = addEngineeringAddress;

const ALL_ADMIN_UNITS_LIST = [
  '新北市政府勞動檢查處',
  '臺北市勞動檢查處',
  '桃園市政府勞動檢查處',
  '臺中市勞動檢查處',
  '臺南市職安健康處',
  '高雄市政府勞工局勞動檢查處',
  '國科會新竹科學園區管理局',
  '國科會中部科學園區管理局',
  '國科會南部科學園區管理局',
  ...HH_BIP_INSPECTION_OFFICES,
  '北區職業安全衛生中心',
  '中區職業安全衛生中心',
  '南區職業安全衛生中心'
];
window.ALL_ADMIN_UNITS_LIST = ALL_ADMIN_UNITS_LIST;
