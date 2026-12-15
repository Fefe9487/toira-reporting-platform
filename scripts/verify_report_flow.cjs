/* Run with: node scripts/verify_report_flow.cjs. No packages or network required. */
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname,'..');
const plain = value => JSON.parse(JSON.stringify(value));
const results = [];
function test(name, body) {body();results.push(name);console.log('PASS:',name);}
function session() {
  const elements = new Map(), selectors = new Map(), alerts = [], dialogs = [];
  const element = id => {
    if (!elements.has(id)) elements.set(id,{id,value:'',checked:false,hidden:false,innerHTML:'',textContent:'',dataset:{},isConnected:true,validity:{valid:true},classList:{add(){},remove(){},toggle(){}},focus(){},scrollIntoView(){},setAttribute(){},getAttribute(){return '';},querySelector(){return null;},querySelectorAll(){return []},appendChild(){}});
    return elements.get(id);
  };
  const document = {getElementById:element,querySelector(){return null;},querySelectorAll:selector=>selectors.get(selector)||[]};
  const ctx = vm.createContext({window:{currentRole:'company'},document,console,Blob,TextEncoder,Uint8Array,atob,
    alert:message=>alerts.push(message),confirm:()=>true,setTimeout(){},openHhCalendarPopup(){},clearHhDateRange(){},closeHhDateRangePicker(){},
    closeVDialog(){},renderView(){},openVDialog:options=>dialogs.push(options),renderPortalOfficeLinks(){},getPortalLinks:()=>({toiraUrl:'https://example.test/toira'}),
    HH_ATTACHMENT_MAX_MB:15,HH_ATTACHMENT_MAX_BYTES:15*1048576,hhInclusiveDayCount:()=>5,
    roleMenuData:{},portalEscape:value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))});
  for (const file of ['js/data/toira_work_catalog.js','js/modules/report_document.js','js/modules/case_search.js','js/modules/dangerous_report.js','js/modules/risk_assessment.js','js/modules/case_completion.js','js/modules/construction_report.js']) vm.runInContext(fs.readFileSync(path.join(root,file),'utf8'),ctx);
  Object.assign(ctx,ctx.window);
  const run = code=>vm.runInContext(code,ctx);
  return {ctx,run,element,selectors,alerts,dialogs};
}
const known = 'RW-115-09001';

test('每個鄉鎮市區都有可選勞檢單位，園區規則指向存在的行政區', () => {
  const routing = JSON.parse(fs.readFileSync(path.join(root, 'js/data/labor-inspection-routing.json'), 'utf8'));
  assert.equal(routing.schemaVersion, 1);
  const cities = Object.values(routing.cities);
  assert.equal(cities.length, 22);
  assert.equal(cities.flatMap(city => Object.keys(city.districts)).length, 368);
  assert.equal(cities.flatMap(city => Object.keys(city.parks)).length, 80);
  for (const city of cities) {
    for (const rule of Object.values(city.districts)) {
      assert.ok(rule.options.length > 0);
      assert.equal(new Set(rule.options).size, rule.options.length);
      assert.ok(rule.defaultOffice === null || rule.options.includes(rule.defaultOffice));
    }
    for (const rule of Object.values(city.parks)) {
      if (rule.options) {
        assert.ok(Object.hasOwn(city.districts, rule.district));
        assert.ok(rule.options.includes(rule.defaultOffice));
      } else if (rule.additionalOptions) {
        assert.ok(rule.additionalOptions.length > 0);
        assert.equal(rule.defaultOffice, null);
      } else {
        assert.ok(rule.managementOffice);
      }
    }
  }
});

test('表單讀取行政區的選項，授權園區覆蓋且擴區保留人工確認', () => {
  const routing = JSON.parse(fs.readFileSync(path.join(root, 'js/data/labor-inspection-routing.json'), 'utf8'));
  const context = vm.createContext({window: {}, routing});
  const source = fs.readFileSync(path.join(root, 'js/data/geo_data.js'), 'utf8');
  vm.runInContext(source + '\nhhInspectionRouting = routing;', context);
  const selection = (city, district, park) => plain(context.getHhInspectionSelection(city, district, park));
  const bip = '經濟部產業園區管理局';
  const kaoping = `${bip}高屏分局`;
  const taichung = `${bip}臺中分局`;
  for (const [park, expected] of [['高雄軟體園區', bip], ['前鎮科技產業園區', kaoping], ['成功物流園區', kaoping]]) {
    assert.equal(selection('高雄市', '前鎮區', park).defaultOffice, expected);
    assert.deepEqual(selection('高雄市', '前鎮區', park).options, [expected]);
  }
  assert.deepEqual(selection('高雄市', '楠梓區', '高雄軟體園區').options, []);
  assert.deepEqual(selection('台中市', '梧棲區', '臺中港科技產業園區').options, [taichung]);
  assert.equal(context.getHhParkJurisdiction('台中市', '臺中港關連產業園區').managementOffice, taichung);
  assert.deepEqual(selection('台中市', '梧棲區', '臺中港關連產業園區'), routing.cities['台中市'].districts['梧棲區']);
  assert.equal(context.getHhParkJurisdiction('高雄市', '屏東科技產業園區'), undefined);
  assert.deepEqual(selection('高雄市', '前鎮區', '高雄軟體園區(二期)'), {
    defaultOffice: null, options: [...routing.cities['高雄市'].districts['前鎮區'].options, bip]
  });

  const changedRule = {defaultOffice: null, options: ['南區職業安全衛生中心']};
  routing.cities['高雄市'].districts['前鎮區'] = changedRule;
  assert.deepEqual(selection('高雄市', '前鎮區'), changedRule);
  assert.notDeepEqual(selection('高雄市', '苓雅區'), changedRule);
});

test('單筆取消同步更新清單與詳情，並停用重寄',()=>{
  const s=session(), data=s.ctx.DEMO_HAZARD_CASES[known];
  s.ctx.confirm=()=>false;
  assert.equal(s.ctx.cancelHazardCase(known),false);
  assert.equal(data.status,'待確認');
  s.ctx.confirm=()=>true;
  assert.equal(s.ctx.cancelHazardCase(known),true);
  assert.equal(data.status,'取消');
  assert.equal(s.ctx.inspectionCaseCatalog.find(row=>row.id===known).status,'取消');
  assert.ok(data.cancelledAt);
  assert.match(s.ctx.getHazardCompletionActionsHtml(data),/disabled/);
  s.ctx.openHazardCaseDialog('edit',known);
  assert.equal(s.dialogs.length,0);
  assert.match(s.alerts.at(-1),/已取消/);
});

test('備查預設關閉，僅管理者可以看到及使用單筆與批次備查',()=>{
  const {ctx, selectors, dialogs}=session();
  const record=ctx.DEMO_HAZARD_CASES[known];
  const batchChecks='.case-checkbox:checked';
  selectors.set(batchChecks,[{value:known}]);

  ctx.window.currentRole='admin';
  const initialView=ctx.getCaseSearchViewHtml();
  assert.match(initialView,/role="switch" aria-label="備查功能"\s+onchange/);
  assert.match(initialView,/id="caseFilingActions"\s+hidden/);
  assert.doesNotMatch(initialView,/id="checkAllCases"/);
  ctx.openHazardCaseDetail(known);
  assert.doesNotMatch(dialogs.at(-1).bodyHtml,/確認已讀/);
  assert.equal(ctx.markCaseRead(known),false);
  ctx.handleBatchAudit('備查');
  assert.equal(record.status,'待確認');

  ctx.setCaseFilingEnabled(true);
  assert.match(ctx.getCaseSearchViewHtml(),/id="checkAllCases"/);
  for (const role of ['inspection','company']) {
    ctx.window.currentRole=role;
    ctx.setCaseFilingEnabled(false);
    assert.doesNotMatch(ctx.getCaseSearchViewHtml(),/role="switch"|批次標記已閱讀|確認已讀/);
    ctx.openHazardCaseDetail(known);
    assert.doesNotMatch(dialogs.at(-1).bodyHtml,/確認已讀/);
    assert.equal(ctx.markCaseRead(known),false);
    ctx.handleBatchAudit('備查');
    ctx.applyInspectionCaseStatus([known],'已備查');
    assert.equal(record.status,'待確認');
  }

  ctx.window.currentRole='admin';
  ctx.openHazardCaseDetail(known);
  assert.match(dialogs.at(-1).bodyHtml,/確認已讀/);
  ctx.handleBatchAudit('備查');
  assert.equal(record.status,'已備查');
  const readAt=record.readAt;
  assert.ok(readAt);
  ctx.setCaseFilingEnabled(false);
  assert.equal(record.status,'已備查');
  assert.equal(record.readAt,readAt);
});

test('管理者備查、勞檢取消；重複標讀保留首次閱讀時間',()=>{
  const s=session();
  const record=s.ctx.DEMO_HAZARD_CASES[known];
  s.ctx.window.currentRole='inspection';
  assert.equal(s.ctx.cancelHazardCase(known),false);
  assert.match(s.alerts.at(-1),/請聯絡管理者/);
  s.ctx.window.currentRole='admin';
  assert.equal(s.ctx.cancelHazardCase(known),false);
  s.ctx.setCaseFilingEnabled(true);
  s.ctx.openHazardCaseDetail(known);
  assert.doesNotMatch(s.dialogs.at(-1).bodyHtml,/已備查|未備查/);
  assert.match(s.dialogs.at(-1).bodyHtml,/確認已讀/);
  assert.equal(record.status,'待確認');
  assert.equal(record.readAt,undefined);
  assert.equal(s.ctx.markCaseRead(known),true);
  const readAt=record.readAt;
  s.ctx.applyInspectionCaseStatus([known],'已備查');
  assert.equal(record.readAt,readAt);
  assert.equal(s.ctx.inspectionCaseCatalog.find(row=>row.id===known).readAt,readAt);
  s.ctx.window.currentRole='inspection';
  assert.equal(s.ctx.cancelHazardCase(known),true);
  assert.equal(record.status,'取消');
  assert.equal(record.readAt,null);
  s.ctx.window.currentRole='admin';
  s.ctx.openHazardCaseDetail(known);
  assert.match(s.dialogs.at(-1).bodyHtml,/report-case-status cancelled">取消<\/span>/);
  assert.doesNotMatch(s.dialogs.at(-1).bodyHtml,/已備查|未備查/);
  assert.equal(s.ctx.markCaseRead(known),true);
  assert.equal(record.status,'取消');
  assert.ok(record.readAt);
  assert.equal(s.ctx.markCaseRead(known),false);
  assert.match(s.ctx.getHazardCompletionActionsHtml(record),/disabled/);
});

test('派案與轉送後事業單位只看見已送報，退回與取消分開顯示',()=>{
  const {ctx,dialogs,element,selectors}=session();
  ctx.window.currentRole='inspection';
  ctx.ALL_ADMIN_UNITS_LIST=['測試接收機構'];
  selectors.set('.case-checkbox:checked',[{value:known},{value:'RW-115-09002'}]);
  for (const [action,target] of [['派案','測試檢查員'],['轉送','測試接收機構']]) {
    ctx.openInspectionRoute(action);
    element('inspectionTarget').value=target;
    dialogs.at(-1).onSubmit();
    assert.ok(ctx.getCaseSearchViewHtml().includes(target));
    ctx.window.currentRole='company';
    const view=ctx.getCaseSearchViewHtml();
    assert.match(view,/通報狀態/);
    assert.match(view,/已送報/);
    assert.match(view,/>取消<\/span>/);
    ctx.openHazardCaseDetail(known);
    assert.match(dialogs.at(-1).bodyHtml,/已送報/);
    assert.doesNotMatch(view+dialogs.at(-1).bodyHtml,/已派員|已轉送|測試檢查員|測試接收機構/);
    ctx.window.currentRole='inspection';
  }
  assert.match(ctx.companyReportStatusHtml('退回'),/>退回</);
});

test('各角色的案件清單與詳情都不顯示備查狀態',()=>{
  const {ctx, dialogs}=session();
  for (const role of ['admin','inspection','company']) {
    ctx.window.currentRole=role;
    const view=ctx.getCaseSearchViewHtml();
    assert.doesNotMatch(view,/caseStatusFilter|案件狀態|>狀態<|badge-status|已備查|未備查/);
    ctx.openHazardCaseDetail(known);
    assert.doesNotMatch(dialogs.at(-1).bodyHtml,/已備查|未備查/);
  }
});

test('按單位查詢涵蓋事業與作業單位，保留單筆案件且可重設',()=>{
  const s=session();
  const {ctx, element} = s;
  ctx.window.currentRole='inspection';
  const catalog=ctx.inspectionCaseCatalog;
  const searchResult=()=>element('case-search-results').innerHTML;
  const rowIds=html=>Array.from(html.matchAll(/<code>([^<]+)<\/code>/g), match=>match[1]);
  for (const row of catalog) {
    const detail=ctx.DEMO_HAZARD_CASES[row.id];
    assert.equal(row.company,detail.notifierCompany);
    assert.equal(row.unit,detail.contractorUnit);
  }
  const selected=catalog[5].company;
  catalog.push({id:'DEMO-UNIT-ONLY',company:'另一個通報單位',unit:selected,status:'待確認'});
  catalog.push({id:'DEMO-BOTH-ROLES',company:selected,unit:selected,status:'取消'});
  catalog.push({id:'DEMO-DIFFERENT-NAME',company:selected+'測試分公司',unit:'其他作業者',status:'待確認'});
  assert.match(ctx.getCaseSearchViewHtml(),/<input type="search"[^>]+id="caseCompanyFilter"/);
  ctx.searchCasesByCompany('台灣營造');
  assert.match(searchResult(),/找到 2 家符合「台灣營造」/);
  assert.deepEqual(rowIds(searchResult()),[]);
  assert.equal(searchResult().split('value="'+selected+'"').length,2);
  ctx.searchCasesByCompany(selected);
  assert.deepEqual(rowIds(searchResult()),['RW-115-09006','DEMO-UNIT-ONLY','DEMO-BOTH-ROLES']);
  assert.match(searchResult(),/共 3 筆/);
  assert.match(searchResult(),/已取消案件不可再執行批次操作/);
  assert.doesNotMatch(searchResult(),/badge-status|已備查|未備查/);
  ctx.searchCasesByCompany('台塑石化');
  assert.deepEqual(rowIds(searchResult()),['RW-115-09003']);
  ctx.searchCasesByCompany('沒有案件的公司');
  assert.match(searchResult(),/找不到符合「沒有案件的公司」的公司或單位/);
  ctx.resetCaseSearch();
  assert.deepEqual(rowIds(ctx.getCaseSearchViewHtml()),Array.from(catalog,row=>row.id));
});

test('勞檢可組合通報類型、公司和作業日期，並匯出相同的案件',()=>{
  const {ctx, element}=session();
  ctx.window.currentRole='inspection';
  const result=()=>ctx.getCaseSearchResult('inspection');
  const ids=()=>Array.from(result().rows,row=>row.id);
  element('caseTypeFilter').value='scale';
  element('caseCompanyFilter').value='大安建設股份有限公司';
  element('caseWorkStart').value='2026-12-01';
  element('caseWorkEnd').value='2026-12-02';
  element('caseRptStart').value='2026-09-05';
  element('caseRptEnd').value='2026-09-05';
  element('caseRegionFilter').value='台北市';
  ctx.applyInspectionCaseFilters();
  assert.deepEqual(ids(),['SC-115-09005']);
  const csv=ctx.createInspectionCasesCsv(result().rows);
  assert.equal(csv.charCodeAt(0),0xfeff);
  assert.equal(csv.trimEnd().split('\r\n').length,2);
  assert.match(csv,/"SC-115-09005","一定規模以上工程通報"/);
  assert.doesNotMatch(csv,/未備查|已備查|RW-115/);

  element('caseRegionFilter').value='新北市';
  assert.deepEqual(ids(),['SC-115-09005']);
  ctx.applyInspectionCaseFilters();
  assert.deepEqual(ids(),[]);
  assert.match(element('case-search-results').innerHTML,/case-download-csv" disabled/);
  ctx.resetCaseSearch();
  assert.equal(ids().length,ctx.inspectionCaseCatalog.length);

  element('caseCompanyFilter').value='';
  element('caseRegionFilter').value='';
  element('caseWorkStart').value='';
  element('caseWorkEnd').value='';
  element('caseRptStart').value='';
  element('caseRptEnd').value='';
  element('caseTypeFilter').value='hazard';
  element('caseWorkNameFilter').value='吊裝';
  element('caseContractorFilter').value='遠東';
  ctx.applyInspectionCaseFilters();
  assert.deepEqual(ids(),['RW-115-09007']);
  const quotedCsv=ctx.createInspectionCasesCsv([{company:'含"引號",公司',workName:' =內容'}]);
  assert.ok(quotedCsv.includes('"含""引號"",公司"'));
  assert.ok(quotedCsv.includes('"\x27 =內容"'));
});

test('影視業查閱跨轄區且只顯示符合的危險作業案件', () => {
  const {ctx, element, dialogs, alerts} = session();
  const role = 'filmInspection';
  const ids = () => Array.from(ctx.getCaseSearchResult(role).rows, row => row.id);
  ctx.window.currentRole = role;
  const [edge, effects, water] = ids();
  const records = ctx.DEMO_HAZARD_CASES;
  const scale = 'SC-115-09005';
  assert.deepEqual(ids(), ['RW-115-09008', 'RW-115-09009', 'RW-115-09010']);
  assert.equal(new Set(ids().map(id => records[id].adminOffice)).size, 3);

  delete records[water].workItemIds;
  records[water].subItems[0] = `（一） ${records[water].subItems[0].replace(/。$/, '')}`;
  records[edge].workItemIds.push('filming-water', 'roof');
  records[known].workName = '開放水域影視拍攝';
  records[scale].workItemIds = ['filming-water'];
  assert.deepEqual(ids(), [edge, effects, water]);

  const view = ctx.getCaseSearchViewHtml();
  assert.match(view, /全部影視作業通報，共 3 筆/);
  assert.doesNotMatch(view, /批次取消|批次改派|備查功能|title="編輯"|case-download-csv/);
  element('caseFilmWorkItemFilter').value = 'filming-water';
  element('caseWorkStart').value = '2026-12-08';
  element('caseWorkEnd').value = '2026-12-08';
  ctx.applyInspectionCaseFilters();
  assert.deepEqual(ids(), [edge, water]);
  assert.equal(ctx.getCaseSearchResult('inspection').rows.length, ctx.inspectionCaseCatalog.length);
  ctx.searchCasesByCompany(records[known].notifierCompany);
  assert.deepEqual(ids(), []);
  assert.match(element('case-search-results').innerHTML, /找不到符合/);
  ctx.resetCaseSearch();
  assert.deepEqual(ids(), [edge, effects, water]);

  ctx.openHazardCaseDetail(water);
  assert.match(dialogs.at(-1).bodyHtml, /海上場景拍攝/);
  assert.doesNotMatch(dialogs.at(-1).bodyHtml, /確認已讀|再次寄送|下載通報完成檔案/);
  assert.equal(records[water].completionNotice, undefined);
  for (const id of [known, scale]) ctx.openHazardCaseDetail(id);
  assert.equal(dialogs.length, 1);
  assert.match(alerts.at(-1), /僅可查閱影視作業通報/);
  assert.equal(ctx.cancelHazardCase(edge), false);
  ctx.applyInspectionCaseStatus([edge], '取消');
  assert.equal(records[edge].status, '待確認');
});

test('危險作業送出或修正後，影視查閱依當次勾選更新', () => {
  const {ctx, run, selectors} = session();
  const role = 'filmInspection';
  const ids = () => Array.from(ctx.getCaseSearchResult(role).rows, row => row.id);
  for (const name of ['validateHhWorkInfo', 'validateHhWorkSelection', 'validateHhRiskAssessment', 'validateHhNotificationEmail']) ctx[name] = () => true;
  const select = (...workIds) => selectors.set('#hhItemsGroup .sub-items-container input:checked', workIds.map(workId => ({
    dataset: {workId}, closest: () => ({textContent: run(`HH_TOIRA_WORK_CATALOG.operations['${workId}'].label`)})
  })));
  select('roof', 'filming-water');
  run("currentHazardMode='add';currentHazardCaseNo='';currentHhStep=4;");
  ctx.submitHazardFlow();
  const {id} = ctx.inspectionCaseCatalog[0];
  assert.deepEqual(plain(ctx.DEMO_HAZARD_CASES[id].workItemIds), ['roof', 'filming-water']);
  assert.ok(ids().includes(id));
  select('roof');
  run(`currentHazardMode='edit';currentHazardCaseNo='${id}';currentHhStep=4;`);
  ctx.submitHazardFlow();
  assert.deepEqual(plain(ctx.DEMO_HAZARD_CASES[id].workItemIds), ['roof']);
  assert.ok(!ids().includes(id));
});

test('編輯保留各次通知快照，且快照不遞迴夾帶歷史紀錄',()=>{
  const s=session();
  for (const name of ['validateHhWorkInfo','validateHhWorkSelection','validateHhRiskAssessment','validateHhNotificationEmail']) s.ctx[name]=()=>true;
  const first=s.ctx.ensureHazardCompletionNotice(s.ctx.DEMO_HAZARD_CASES[known]);
  s.ctx.window.currentRole='admin';
  s.ctx.setCaseFilingEnabled(true);
  assert.equal(s.ctx.markCaseRead(known),true);
  s.ctx.window.currentRole='company';
  const originalName=first.document.title;
  let name='第二版作業';
  s.ctx.collectHhReportData=()=>({...plain(s.ctx.DEMO_HAZARD_CASES[known]),workName:name});
  s.run(`currentHazardMode='edit';currentHazardCaseNo='${known}';currentHhStep=4;`);
  s.ctx.submitHazardFlow();
  name='第三版作業';
  s.ctx.submitHazardFlow();
  const saved=s.ctx.DEMO_HAZARD_CASES[known];
  assert.equal(saved.status,'待確認');
  assert.equal(saved.readAt,null);
  const row=s.ctx.inspectionCaseCatalog.find(item=>item.id===known);
  assert.equal(row.status,'待確認');
  assert.equal(row.readAt,null);
  assert.equal(saved.completionNotice.version,3);
  assert.deepEqual(plain(saved.completionNoticeHistory.map(notice=>notice.version)),[1,2]);
  assert.equal(saved.completionNoticeHistory[0].document.title,originalName);
  assert.equal(saved.completionNoticeHistory[1].document.title,'第二版作業');
  assert.equal(saved.completionNotice.document.title,'第三版作業');
  assert.equal('completionNoticeHistory' in saved.completionNotice.report,false);
  assert.equal('completionNotice' in saved.completionNotice.report,false);
});

test('編輯期間若案件取消，舊表單不能覆寫案件或建立新通知',()=>{
  const s=session(), data=s.ctx.DEMO_HAZARD_CASES[known];
  s.run(`currentHazardMode='edit';currentHazardCaseNo='${known}';currentHhStep=4;`);
  data.status='取消';
  const before=JSON.stringify(data);
  s.ctx.submitHazardFlow();
  assert.equal(JSON.stringify(data),before);
  assert.match(s.alerts.at(-1),/已取消/);
});

test('不存在的案件編號不能誤開第一筆示範案件',()=>{
  const s=session();
  s.ctx.openHazardCaseDialog('edit','DOES-NOT-EXIST');
  assert.equal(s.dialogs.length,0);
  assert.match(s.alerts.at(-1),/找不到/);
});

test('同一毫秒建立一千個案件編號仍不重複',()=>{
  const s=session();
  s.run('Date.now=()=>1793950000000;');
  const ids=Array.from({length:1000},()=>s.ctx.createHazardCaseNumber());
  assert.equal(new Set(ids).size,1000);
  assert.ok(ids.every(id=>/^RW-\d+-D\d+$/.test(id)));
});

test('取消交付承攬不覆寫通報者名稱，亦不送出隱藏承攬商',()=>{
  const s=session();
  s.element('hhNotifierCompany').value='通報單位甲';
  s.element('hhPrimaryUnit').value='施作單位乙';
  s.element('hhRelation').checked=false;
  s.selectors.set('#hhContractorRows .contractor-input',[{value:'舊承攬商'}]);
  s.ctx.onHhRelationChange();
  assert.equal(s.element('hhNotifierCompany').value,'通報單位甲');
  assert.equal(s.element('hhContractorRows').hidden,true);
  assert.deepEqual(plain(s.ctx.collectHhReportData().contractors),[]);
  const doc=s.ctx.buildHazardReportDocument({relation:'自行作業',contractors:['過時承攬商']});
  assert.deepEqual(plain(doc.sections.find(section=>section.id==='operator').fields.find(field=>field.key==='contractors').values),[]);
});

test('修改附加點位地址仍保留舊有聯絡人、備註與副知資料',()=>{
  const s=session();
  const saved={address:'原地址',gps:'25,121',contact:'王主任',phone:'0900-000-000',workers:'3',note:'第二工區',isCross:true,crossAdmins:['其他機關']};
  s.selectors.set('#hhExtraPointsContainer .extra-point-row',[{dataset:{savedLocation:JSON.stringify(saved)},querySelector:selector=>({value:selector==='.extra-point-desc'?'新地址':'25,121'})}]);
  const actual=s.ctx.collectHhReportData().locations[1];
  assert.deepEqual(plain(actual),{...saved,address:'新地址'});
});

test('人數、承攬商及附加點位改變須重新確認評估，但編輯仍免重勾說明',()=>{
  const s=session();
  s.ctx.restoreHhRiskAssessment({riskAssessment:{mode:'toira',files:['評估.pdf'],toiraAcknowledged:true,toiraReviewed:true}});
  s.ctx.syncHhRiskContext();
  const change=mutate=>{
    s.element('hhRiskContentConfirmed').checked=true;
    s.element('hhToiraReviewed').checked=true;
    mutate();s.ctx.syncHhRiskContext();
    assert.equal(s.element('hhRiskContentConfirmed').checked,false);
    assert.equal(s.element('hhToiraReviewed').checked,false);
    assert.equal(s.element('hhToiraNotice').hidden,true);
    assert.equal(s.element('hhRiskToiraPanel').hidden,false);
  };
  change(()=>s.element('hhWorkerCount').value='20');
  change(()=>{s.element('hhRelation').checked=true;s.selectors.set('#hhContractorRows .contractor-input',[{value:'新增承攬商'}]);});
  change(()=>s.selectors.set('#hhExtraPointsContainer .extra-point-row',[{querySelector:()=>({value:'新增工區'})}]));
  change(()=>s.element('hhNote').value='改變防護條件');
});

test('更換 T-OiRA 評估檔案時撤回舊結果檢視確認',()=>{
  const s=session();
  s.ctx.restoreHhRiskAssessment({riskAssessment:{mode:'toira',files:['原評估.pdf'],toiraReviewed:true}});
  s.element('hhRiskContentConfirmed').checked=true;
  s.ctx.handleHhRiskAssessmentUpload({files:[{name:'新評估.pdf',size:30,lastModified:1}],value:''},'toira');
  assert.equal(s.element('hhToiraReviewed').checked,false);
  assert.equal(s.element('hhRiskContentConfirmed').checked,false);
});

test('三項受限作業各自或混合勾選時，一律改用自行上傳',()=>{
  const s=session();
  const work=id=>({dataset:{workId:id},closest:()=>({textContent:id})});
  const select=(...ids)=>s.selectors.set('#hhItemsGroup .sub-items-container input:checked',ids.map(work));
  select('roof');
  s.ctx.setHhRiskMode('toira');
  for (const [id,label] of [['petrochemical','石化業廠場歲修'],['deep-excavation','開挖擋土支撐'],['formwork','灌漿模板支撐']]) {
    for (const ids of [[id],[id,'roof']]) {
      select(...ids);
      s.ctx.syncHhRiskContext();
      s.ctx.setHhRiskMode('toira');
      assert.equal(s.ctx.getHhRiskAssessmentData().mode,'upload');
      assert.equal(s.element('hhRiskMethodToira').disabled,true);
      assert.equal(s.element('hhToiraNotice').hidden,true);
      assert.equal(s.element('hhToiraRecommendations').hidden,true);
      assert.equal(s.element('hhRiskToiraPanel').hidden,true);
      assert.equal(s.element('hhRiskUploadPanel').hidden,false);
      assert.ok(s.element('hhToiraUnavailable').textContent.includes(label));
    }
  }
  select('roof');
  s.ctx.syncHhRiskContext();
  assert.equal(s.element('hhRiskMethodToira').disabled,false);
  assert.equal(s.element('hhToiraUnavailable').textContent,'');
  s.ctx.setHhRiskMode('toira');
  assert.equal(s.ctx.getHhRiskAssessmentData().mode,'toira');
  assert.equal(s.element('hhToiraNotice').hidden,false);
});

test('受限作業拒絕殘留的 T-OiRA 模式與附件，舊案須改用自行上傳',()=>{
  const s=session();
  const saved={riskAssessment:{mode:'toira',files:['舊評估.pdf'],toiraReviewed:true}};
  s.ctx.restoreHhRiskAssessment(saved);
  s.element('hhRiskContentConfirmed').checked=true;
  s.selectors.set('#hhItemsGroup .sub-items-container input:checked',[{dataset:{workId:'petrochemical'}}]);
  assert.equal(s.ctx.validateHhRiskAssessment(),false);
  assert.match(s.element('hhRiskError').textContent,/自行上傳/);
  s.ctx.handleHhRiskAssessmentUpload({files:[{name:'新評估.pdf',size:30}],value:''},'toira');
  assert.deepEqual(plain(s.ctx.getHhRiskAssessmentData().files),['舊評估.pdf']);

  s.ctx.restoreHhRiskAssessment(saved);
  assert.equal(s.ctx.getHhRiskAssessmentData().mode,'upload');
  assert.deepEqual(plain(s.ctx.getHhRiskAssessmentData().files),[]);
  s.ctx.handleHhRiskAssessmentUpload({files:[{name:'自行評估.pdf',size:30}],value:''},'upload');
  s.element('hhRiskContentConfirmed').checked=true;
  assert.equal(s.ctx.validateHhRiskAssessment(),true);
});

test('日期、期間及危險作業必須有效，且最終送出會重新驗證',()=>{
  const s=session();
  s.element('hhWorkName').value='測試作業';
  s.element('hhStartDate').value='2026-02-30';s.element('hhEndDate').value='2026-03-05';
  s.selectors.set('#hhItemsGroup .sub-items-container input[type="checkbox"]:checked',[{}]);
  assert.equal(s.ctx.validateHhWorkSelection(),false);
  s.element('hhStartDate').value='2026-03-06';assert.equal(s.ctx.validateHhWorkSelection(),false);
  s.element('hhStartDate').value='2026-03-01';assert.equal(s.ctx.validateHhWorkSelection(),true);
  s.selectors.set('#hhItemsGroup .sub-items-container input[type="checkbox"]:checked',[]);
  const count=Object.keys(s.ctx.DEMO_HAZARD_CASES).length;
  s.ctx.validateHhWorkInfo=()=>true;
  let redirected;s.ctx.switchHazardStep=step=>redirected=step;
  s.run("currentHhStep=4;currentHazardMode='add';currentHazardCaseNo='';");
  s.ctx.submitHazardFlow();
  assert.equal(redirected,2);
  assert.equal(Object.keys(s.ctx.DEMO_HAZARD_CASES).length,count);
});

test('作業概況的修改按鈕分別連到名稱期間與地區管轄正確步驟',()=>{
  const s=session(), doc=s.ctx.buildHazardReportDocument({});
  const actions=plain(doc.sections[0].editActions);
  assert.deepEqual(actions,[{step:2,label:'修改名稱／期間'},{step:1,label:'修改地區／管轄'}]);
  const html=s.ctx.renderHazardReportDocument(doc,{review:true});
  assert.match(html,/onclick="switchHazardStep\(1\)" aria-label="修改地區／管轄"/);
});

test('重大變更依基地地號與發生日計次，同日依儲存順序，編輯時不重複計次', () => {
  const {ctx} = session();
  const opening = ctx.DEMO_HAZARD_CASES['SC-115-09005'];
  const address = opening.siteAddress;
  const major = (caseNo, majorDate, siteAddress = address) => ({
    caseNo, caseType:'scale', reportKind:'major', siteAddress, majorDate, status:'待確認'
  });
  const later = major('SC-later', '2026-11-18');
  const earlier = major('SC-earlier', '2026-11-03');
  const sameDay = major('SC-same-day', '2026-11-03');
  const undated = major('SC-undated', '');
  const otherSite = major('SC-other-site', '2026-11-01', '不同基地');
  const cancelled = {...major('SC-cancelled', '2026-11-01'), status:'取消'};
  for (const report of [later, earlier, sameDay, undated, otherSite, cancelled]) {
    ctx.DEMO_HAZARD_CASES[report.caseNo] = report;
  }
  const addressWithSpacing = address.replace('120', ' １２０ ');
  const rank = history => plain(history.map(({report, number}) => [report.caseNo, number]));
  assert.deepEqual(rank(ctx.getScaleSiteHistory(addressWithSpacing)), [
    [opening.caseNo, null], [earlier.caseNo, 1], [sameDay.caseNo, 2], [later.caseNo, 3], [undated.caseNo, null]
  ]);
  assert.equal(ctx.getScaleChangeNumber({...later, majorDate:'2026-11-01'}), 1);
  assert.equal(ctx.getScaleChangeNumber({...earlier, majorDate:'2026-11-29'}), 3);
  assert.equal(ctx.getScaleChangeNumber({...undated}), null);
});

test('工程通報要求聯絡方式，並接受一般文字', () => {
  const {ctx, element, alerts} = session();
  for (const id of ['scaleCitySelect','scaleEngineeringAddress','scalePrimaryUnit','scaleContact','scalePhone','scaleNotifierCompany']) {
    element(id).value = '測試';
  }
  element('scaleNotifierPhone').value = '   ';
  assert.equal(ctx.validateScalePeople(), false);
  assert.match(alerts.at(-1), /請輸入聯絡方式/);
  element('scaleNotifierPhone').value = 'notice@example.test';
  assert.equal(ctx.validateScalePeople(), true);
});

test('工程通報更新後回到未備查', () => {
  const s = session();
  const {ctx} = s;
  const caseNo = 'SC-115-09005';
  const original = ctx.DEMO_HAZARD_CASES[caseNo];
  ctx.window.currentRole = 'admin';
  ctx.setCaseFilingEnabled(true);
  assert.equal(ctx.markCaseRead(caseNo), true);
  ctx.window.currentRole = 'company';
  ctx.validateScalePeople = () => true;
  ctx.validateScaleProject = () => true;
  ctx.collectScaleReportData = () => ({
    ...plain(original),
    startDate: '2026-11-30',
  });
  s.run("currentScaleMode = 'edit'; currentScaleCaseNo = 'SC-115-09005'; currentScaleStep = 3;");
  ctx.submitScaleFlow();
  const updated = ctx.DEMO_HAZARD_CASES[caseNo];
  const row = ctx.inspectionCaseCatalog.find(item => item.id === caseNo);
  assert.equal(updated.startDate, '2026-11-30');
  assert.equal(updated.status, '待確認');
  assert.equal(updated.readAt, null);
  assert.equal(row.status, '待確認');
  assert.equal(row.readAt, null);
});

test('工程通報詳情顯示聯絡方式、承攬商及補登後的重大變更次數', () => {
  const {ctx} = session();
  const later = {
    caseNo:'SC-later', caseType:'scale', reportKind:'major', siteAddress:'測試基地', majorDate:'2026-11-18',
    isAtLeast200Million:true, notifierPhone:'notice@example.test', contractorUnit:'施工公司', contractorTaxId:'12345678', contractors:['甲承攬商', '乙承攬商'],
    scaleChangeDetails:[{id:'scale-change-amount',label:'工程金額',unit:'新臺幣元',before:'200000000',after:'300000000',percent:'50'}]
  };
  ctx.DEMO_HAZARD_CASES[later.caseNo] = later;
  const notice = () => ctx.ensureHazardCompletionNotice(later);
  const construction = () => notice().document.sections.find(section => section.id === 'construction').fields;
  assert.equal(construction().find(field => field.key === 'majorNumber').value, '第 1 次');
  ctx.DEMO_HAZARD_CASES['SC-earlier'] = {...later, caseNo:'SC-earlier', majorDate:'2026-11-03'};
  assert.equal(construction().find(field => field.key === 'majorNumber').value, '第 2 次');
  const snapshot = notice();
  assert.match(snapshot.filename, /工程通報資料/);
  const html = ctx.renderHazardReportDocument(snapshot.document);
  for (const text of ['聯絡方式','notice@example.test','甲承攬商','乙承攬商','施工者統一編號','300000000','50 %']) assert.ok(html.includes(text), text);
  assert.doesNotMatch(html, /兩億以上規模工程/);
});

console.log(`TOTAL: ${results.length} passed checks`);
