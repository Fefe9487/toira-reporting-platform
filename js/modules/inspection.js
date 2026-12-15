// 勞檢角色專用介面。展示異動留在本機，不連線至外部通報系統。
const inspectionUI = (() => {
  const esc = portalEscape;
  const office = roleMenuData.inspection.userName;
  const paths = {
    file:'M6 2h8l5 5v15H5V2h1 M14 2v6h5 M9 12h6 M9 17h4',
    search:'M16 16l5 5 M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0',
    reset:'M20 11a8 8 0 1 0-2 6 M20 4v7h-7',
    date:'M3 5h18v16H3z M3 10h18 M7 3v4 M17 3v4',
    back:'M9 4L3 10l6 6 M4 10h10a5 5 0 0 1 0 10h-2',
    send:'M3 19Q5 8 14 8V4l7 7-7 7v-4Q7 13 3 19Z',
    check:'M3 12l6 6L21 5', edit:'M4 15L17 2l5 5L9 20l-6 1z M15 4l5 5',
    trash:'M3 6h18 M9 3h6 M6 6l1 15h10l1-15 M10 10v7 M14 10v7',
    list:'M2 4h5v5H2z M11 6h10 M2 16l2 2 4-5 M11 16h10'
  };
  const icon = key => `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${paths[key]}"/></svg>`;
  const options = items => items.map(v=>`<option>${esc(v)}</option>`).join('');
  const date = value => caseDateKey(value).replaceAll('-','/');
  const range = row => row.workRange.split('~').map(v=>date(v.trim())).join(' ~ ');
  const type = row => row.scale ? '一定規模' : '危險作業';
  const statuses = ['已通報','已派員','退回','已取消'];
  const demoStates = {'RW-115-09002':'已派員','RW-115-09003':'退回'};
  const changes = new Map();
  const status = row => row.status === '取消' ? '已取消' :
    changes.get(row.id)?.status || demoStates[row.id] || '已通報';
  let root, card, filters, page, size, timer, deadline;
  const find = s => card.querySelector(s);
  const selected = new Set();
  const large = matchMedia('(min-width: 1264px)');
  function toggle(open) {
    root.classList.toggle('drawer-open',open);
    root.querySelector('.btn-toggle-menu').setAttribute('aria-expanded',root.classList.contains('drawer-open'));
  }
  large.addEventListener('change',()=>{if(root?.classList.contains('inspection-ui')) toggle(large.matches)});
  function renew(){ deadline = Date.now()+900000; }
  function activate(enabled) {
    root = document.getElementById('dashboardView') || document.body;
    root.classList.toggle('inspection-ui',enabled);
    clearInterval(timer);
    root.classList.remove('drawer-open');
    root.querySelector('.btn-toggle-menu').removeAttribute('aria-expanded');
    if(!enabled || !root.getClientRects().length) return;
    root.querySelector('.btn-logout').addEventListener('click',()=>{clearInterval(timer);changes.clear()},{once:true});
    root.querySelector('.sidebar').classList.remove('collapsed');
    if(!root.querySelector('.ins-shade')){
      const shade = document.createElement('div');
      shade.className='ins-shade';
      shade.onclick=()=>toggle(false);
      root.append(shade);
      root.addEventListener('keydown',e=>{
        if(e.key==='Escape' && !root.querySelector('dialog[open]') && !large.matches) toggle(false);
      });
    }
    toggle(large.matches);
    renew();
    function tick(){
      const seconds = Math.max(0,Math.ceil((deadline-Date.now())/1000));
      const clock = root.querySelector('#clockCountdown');
      if(clock) clock.textContent=[Math.floor(seconds/60),seconds%60].map(v=>String(v).padStart(2,'0')).join(' : ');
      if(!seconds && root.getClientRects().length) {
        clearInterval(timer);
        root.querySelector('.btn-logout').click();
      }
    }
    tick();
    timer=setInterval(tick,1000);
  }
  function render(container,key){
    card=container;
    renew();
    if(!large.matches && root.classList.contains('inspection-ui')) toggle(false);
    card.parentElement.scrollTop=0;
    const title=roleMenuData.inspection.menus.find(m=>m.key===key)?.title || '通報案件查詢';
    card.innerHTML=`<h1 class="ins-title">${icon(key==='caseSearch'?'file':'list')}${title}</h1><section id="ins-view"></section><dialog class="ins-modal"></dialog>`;
    if(key==='inspectionProfile') return profile();
    if(key==='localMaintain') return sites();
    search();
  }
  function modal(title,html){
    const d=find('dialog');
    d.setAttribute('aria-label',title);
    d.innerHTML=`<header><button type="button" class="x" aria-label="關閉視窗">×</button>${icon('file')} ${esc(title)}</header><section>${html}</section>`;
    d.querySelectorAll('.x,.close').forEach(b=>b.onclick=()=>d.close());
    if(!d.open) d.showModal();
    d.querySelector('section').scrollTop=0;
    return d;
  }
  function search(){
    filters={}; page=1; size=10; selected.clear();
    const field=(label,control)=>`<label>${label}：${control}</label>`;
    const text=(name,label,hint=label)=>field(label,`<input name="${name}" placeholder="請輸入${hint}">`);
    const select=(name,label,list,all)=>field(label,`<select name="${name}">${all?`<option value="">全部${all}</option>`:''}${options(list)}</select>`);
    const period=(name,label)=>field(label+'日起迄',`<button type="button" class="period" data-period="${name}">${icon('date')}<span id="${name}Display">全部${label}期間</span></button>`);
    const cities='台北市 新北市 桃園市 台中市 台南市 高雄市 基隆市 新竹市 嘉義市 新竹縣 苗栗縣 彰化縣 南投縣 雲林縣 嘉義縣 屏東縣 宜蘭縣 花蓮縣 台東縣 澎湖縣 金門縣 連江縣'.split(' ');
    find('#ins-view').innerHTML=`<form class="ins-search">
      ${select('kind','通報類型',['危險作業','一定規模'],'類型')}
      ${text('id','案件編號')}
      ${period('work','作業')}${period('report','通報')}
      ${select('status','案件狀態',statuses,'狀態')}
      ${select('region','所在地區(縣市)',cities,'縣市')}
      ${text('workName','作業名稱','作業名稱關鍵字')}${text('company','事業單位')}${text('contractor','作業單位')}
      ${select('sort','排序',Object.keys(caseSortFields))}
      ${['workStart','workEnd','reportStart','reportEnd'].map(k=>`<input type="hidden" name="${k}" id="${k}">`).join('')}
      <footer><button>${icon('search')}查詢</button><button class="gray" type="reset">${icon('reset')}重設</button></footer>
    </form>
    <div class="ins-tools"><button class="red">${icon('back')}批次退回</button><button class="indigo">${icon('send')}批次改派</button><button class="teal">${icon('file')}匯出 CSV</button></div>
    <div id="ins-results"></div>`;
    const form=find('form');
    form.querySelectorAll('.period').forEach(b=>b.onclick=()=>{
      const k=b.dataset.period;
      openHhCalendarPopup(b,{startId:k+'Start',endId:k+'End',displayId:k+'Display',placeholder:k==='work'?'全部作業期間':'全部通報期間'});
    });
    form.onsubmit=e=>{
      e.preventDefault(); renew();
      filters=Object.fromEntries([...new FormData(form)].map(([k,v])=>[k,v.trim()]));
      page=1; selected.clear(); results();
    };
    form.onreset=e=>{e.preventDefault();search()};
    find('.ins-tools .red').onclick=()=>action('退回',[...selected],true);
    find('.ins-tools .indigo').onclick=()=>action('改派',[...selected],true);
    find('.ins-tools .teal').onclick=()=>downloadInspectionCasesCsv(rows().map(r=>({...r,workRange:range(r),submitDate:date(r.submitDate),displayStatus:status(r)})));
    results();
  }
  function rows(){
    const f=filters;
    return getInspectionFilteredCases(f).filter(r=>
      (!f.id||r.id.toLowerCase().includes(f.id.toLowerCase())) &&
      (!f.company||r.company.toLowerCase().includes(f.company.toLowerCase())) &&
      (!f.status||f.status===status(r)) && (!f.kind||f.kind===type(r)));
  }
  const actions = [['派案','check','green'],['退回','back','red'],['改派','send','indigo']];
  function buttons(r){
    return actions.map(([name,i,color])=>`<button class="${color}" title="${name}" aria-label="${name}" data-action="${name}" data-id="${esc(r.id)}" ${status(r)==='已取消'?'disabled':''}>${icon(i)}</button>`).join('');
  }
  function bindActions(el){
    el.querySelectorAll('[data-action]').forEach(b=>b.onclick=()=>action(b.dataset.action,[b.dataset.id]));
  }
  function results(){
    const all=rows(), count=all.length, pages=Math.max(1,Math.ceil(count/size));
    page=Math.min(pages,Math.max(1,page));
    const start=(page-1)*size, list=all.slice(start,start+size);
    const box=find('#ins-results');
    box.innerHTML=`<div class="ins-scroll"><table><colgroup>${[64,150,120,90,160,160,110,180,104,100,140].map(w=>`<col style="width:${w}px">`).join('')}</colgroup>
    <thead><tr><th><input type="checkbox" aria-label="本頁全選"></th>${['案件編號','案件類別','作業名稱','事業單位','作業單位','所在地區','作業日起迄','通報日期','通報狀態','操作'].map(h=>`<th>${h}</th>`).join('')}</tr></thead>
    <tbody>${list.map(r=>`<tr><td><input type="checkbox" aria-label="勾選 ${esc(r.id)}" value="${esc(r.id)}" ${selected.has(r.id)?'checked':''} ${status(r)==='已取消'?'disabled':''}></td>
    <td><button class="link" data-detail="${esc(r.id)}">${esc(r.id)}</button></td><td><span class="kind ${r.scale?'scale':''}">${type(r)}</span></td>
    ${[r.workName,r.company,r.unit,r.region,range(r),date(r.submitDate)].map(v=>`<td>${esc(v)}</td>`).join('')}
    <td><span title="${esc([changes.get(r.id)?.office,changes.get(r.id)?.reason].filter(Boolean).join(' · '))}" class="state s${statuses.indexOf(status(r))}">${status(r)}</span></td><td><div class="ins-actions">${buttons(r)}</div></td></tr>`).join('')||'<tr><td colspan="11">查無資料</td></tr>'}</tbody></table></div>
    <div class="ins-pages">每頁筆數：<select aria-label="每頁筆數">${options([10,20,50])}</select><span>${count?start+1:0}-${start+list.length} 共 ${count} 筆</span>
    ${['第一頁','上一頁','下一頁','最後一頁'].map((v,i)=>`<button aria-label="${v}" ${(i<2?page===1:page===pages)?'disabled':''}>${['|‹','‹','›','›|'][i]}</button>`).join('')}</div>`;
    const check=box.querySelector('th input'), checks=[...box.querySelectorAll('td input:enabled')];
    function sync(){
      check.disabled=!checks.length;
      check.checked=checks.length>0&&checks.every(b=>b.checked);
      check.indeterminate=!check.checked&&checks.some(b=>b.checked);
    }
    checks.forEach(b=>b.onchange=()=>{if(b.checked)selected.add(b.value);else selected.delete(b.value);sync()});
    check.onchange=()=>{const on=check.checked;checks.forEach(b=>{b.checked=on;b.onchange()})};
    sync();
    box.querySelectorAll('[data-detail]').forEach(b=>b.onclick=()=>openHazardCaseDetail(b.dataset.detail));
    bindActions(box);
    const limit=box.querySelector('select');
    limit.value=size;
    limit.onchange=()=>{size=Number(limit.value);page=1;results()};
    box.querySelectorAll('.ins-pages button').forEach((b,i)=>b.onclick=()=>{page=[1,page-1,page+1,pages][i];results()});
    find('.ins-tools .teal').disabled=!count;
  }
  function action(name,ids,batch=false){
    if(!ids.length) return alert('請先勾選欲'+name+'的案件。');
    const fields={派案:'',退回:'<label>退回原因<textarea name="reason" required maxlength="500"></textarea></label>',
      改派:`<label>管轄勞動檢查單位<select required name="office"><option value="">請選擇</option>${options(ALL_ADMIN_UNITS_LIST)}</select></label>`};
    const d=modal((batch?'批次':'')+name,`<form>案件編號：${ids.map(esc).join('、')}<p>${fields[name]}</p>
      <footer><button type="button" class="close gray">取消</button><button>確定${name}</button></footer></form>`);
    d.querySelector('form').onsubmit=e=>{
      e.preventDefault();
      const values=Object.fromEntries(new FormData(e.target));
      if(name==='退回'&&!values.reason.trim()) return alert('請填寫退回原因');
      for(const id of ids) changes.set(id,{office:values.office||changes.get(id)?.office,
        reason:values.reason,status:name==='退回'?'退回':name==='派案'?'已派員':'已通報'});
      selected.clear(); renew(); d.close(); results();
      if(values.office) alert('展示案件已改派至'+values.office+'，原通報文件維持送件時的內容。');
    };
  }
  let personal={name:'新北市政府勞動檢查處',phone:'',address:''};
  function profile(){
    const input=(label,name,placeholder,value,disabled=false)=>`<label>${label}<input name="${name}" placeholder="${placeholder}" value="${esc(value)}" ${disabled?'disabled':'required'}></label>`;
    const password=(label,name,placeholder)=>`<label>${label}<span><input autocomplete="off" type="password" name="${name}" placeholder="${placeholder}"><button type="button" aria-label="顯示或隱藏${label}">◉</button></span></label>`;
    find('#ins-view').innerHTML=`<form class="ins-profile" autocomplete="off">
      ${input('登入帳號 (不可修改)','login','','inspection1',true)}
      ${input('電子信箱 (不可修改)','email','',roleMenuData.inspection.email,true)}
      ${input('所屬群組','group','',office,true)}
      <div>授權角色 <span class="state">一般使用者</span></div>
      ${input('使用者姓名*','name','請輸入真實姓名',personal.name)}
      ${input('聯絡電話 / 手機*','phone','例如：0912-345678 或 02-23456789',personal.phone)}
      ${input('通訊地址*','address','請輸入通訊或營業聯絡地址',personal.address)}
      ${password('目前舊密碼','old','若不修改密碼請留空；若要修改請輸入舊密碼')}
      ${password('新密碼','next','若不修改密碼請留空；若要修改至少 8 碼英數組合')}
      <footer><button>儲存修改</button></footer><output></output></form>`;
    find('form').querySelectorAll('label button').forEach(b=>b.onclick=()=>{
      const i=b.previousElementSibling;
      i.type=i.type==='text'?'password':'text';
    });
    find('form').onsubmit=e=>{
      e.preventDefault();
      const f=e.target.elements;
      if(f.old.value||f.next.value){
        f.old.value=f.next.value='';
        return alert('展示版未連接帳號服務，無法變更密碼。');
      }
      for(const k of Object.keys(personal))personal[k]=f.namedItem(k).value.trim();
      find('output').textContent='已更新本次展示資料。';renew();
    };
  }
  function saveConfig(config){
    try{localStorage.setItem(PORTAL_CONFIG_KEY,JSON.stringify(config))}
    catch{alert('瀏覽器無法儲存設定。');return false}
    renew();sites();return true;
  }
  function sites(){
    const config=getPortalLinks(),item=config.offices[office];
    const links=item?[item,...(item.additionalLinks||[])]:[];
    find('#ins-view').innerHTML=`<article class="ins-sites"><h3>勞檢機構申報網站</h3>
      <p>只保留有特殊申報作業的機構。設定的連結會顯示於通報第二步的特殊通報提醒下方。</p>
      <div>目前保留 ${item?1:0} 個機構<button class="green" aria-label="新增機構">＋　新增機構</button></div>
      <table><thead><tr><th>勞動檢查機構</th><th>申報網站</th><th>操作</th></tr></thead><tbody>
      ${item?`<tr><td>${office}<br><span class="state">共 ${links.length} 筆網站</span></td>
      <td>${links.map((l,i)=>`${i+1}. <a target="_blank" rel="noopener noreferrer" href="${esc(portalSafeUrl(l.url))}">${esc(l.label)}</a>`).join('<br>')}</td>
      <td><button aria-label="編輯">${icon('edit')}</button> <button class="red" aria-label="移除">${icon('trash')}</button></td></tr>`:'<tr><td colspan="3">查無資料</td></tr>'}</tbody></table></article>`;
    find('.ins-sites .green').onclick=()=>editSites(links);
    if(item){
      find('[aria-label="編輯"]').onclick=()=>editSites(links);
      find('[aria-label="移除"]').onclick=()=>{
        if(!confirm('確定移除「'+office+'」的申報網站？')) return;
        delete config.offices[office];saveConfig(config);
      };
    }
  }
  function editSites(links){
    const d=modal((links.length?'編輯申報網站':'新增申報網站')+'（'+office+'）',`<form>
      <label>勞動檢查機構 *<input value="${office}" disabled></label><h4>申報網站 *</h4>
      <table><thead><tr><th>#</th><th>網站名稱 *</th><th>網址 (URL) *</th><th>操作</th></tr></thead><tbody></tbody></table>
      <button type="button" class="more" aria-label="新增網站連結">＋ 新增網站連結</button>
      <p>💡 同一勞動檢查機構若有多個特殊申報入口，可點擊「新增網站連結」輸入多筆［網站名稱、網址］。</p>
      <footer><button type="button" class="close gray">取消</button><button>儲存網站設定</button></footer></form>`);
    const list=d.querySelector('tbody');
    function add(l={}){
      const tr=list.insertRow();
      tr.innerHTML=`<td></td><td><input aria-label="網站名稱" required value="${esc(l.label)}"></td><td><input type="url" aria-label="網址" required value="${esc(l.url)}"></td><td><button type="button" class="red">×</button></td>`;
      tr.querySelector('button').onclick=()=>{if(list.rows.length>1)tr.remove()};
    }
    (links.length?links:[{}]).forEach(add);
    d.querySelector('.more').onclick=()=>add();
    d.querySelector('form').onsubmit=e=>{
      e.preventDefault();
      const items=Array.from(list.rows,tr=>({label:tr.cells[1].firstChild.value.trim(),url:portalSafeUrl(tr.cells[2].firstChild.value)}));
      if(items.some(l=>!l.label||!l.url)||new Set(items.map(l=>l.url)).size!==items.length) return alert('請填寫完整名稱及不重複的有效網址。');
      const config=getPortalLinks();
      config.offices[office]={...items[0],enabled:true,additionalLinks:items.slice(1)};
      if(saveConfig(config))d.close();
    };
  }
  return {activate,toggle,render};
})();
