/* =========================================================
 * calendar_picker.js - 全域通用日期起訖選擇器 (hhCalendarPopup)
 * ========================================================= */
    /* ==========================================================================
       全域通用日期起訖選擇器 (hhCalendarPopup) - 支援所有日期元件
       在同一個月曆畫面中依序點選起日與迄日，選定後自動儲存並關閉
       ========================================================================== */
    let hhCloseTimer;
    let hhActiveCalConfig = null;
    let hhCalYear = 2026;
    let hhCalMonth = 8; // 0-indexed (8 = 9月)
    let hhPickState = 'START'; // 'START' 或 'END'
    let hhTempStart = '';
    let hhTempEnd = '';

    function openHhCalendarPopup(triggerEl, config = {}) {
      if (window.event) window.event.stopPropagation();

      clearTimeout(hhCloseTimer);
      hhCloseTimer = null;
      hhActiveCalConfig = {
        triggerEl: triggerEl,
        startId: config.startId || 'hhStartDate',
        endId: config.endId || 'hhEndDate',
        displayId: config.displayId || 'hhDateRangeVal',
        placeholder: config.placeholder || '請選擇起訖期間',
        defaultStart: config.defaultStart || '',
        defaultEnd: config.defaultEnd || '',
        maxDays: config.maxDays || 0,
        onSelect: config.onSelect || null
      };

      let popup = document.getElementById('hhCalendarPopup');
      if (!popup) {
        popup = document.createElement('div');
        popup.id = 'hhCalendarPopup';
        popup.setAttribute('role','dialog');
        popup.setAttribute('aria-label','選擇作業起迄日');
        popup.addEventListener('keydown', event => {
          if (event.key === 'Escape') {
            event.stopPropagation();
            closeHhDateRangePicker();
          }
        });
        document.body.appendChild(popup);
      }

      // 讀取當前起訖值
      const startEl = document.getElementById(hhActiveCalConfig.startId);
      const endEl = document.getElementById(hhActiveCalConfig.endId);
      hhTempStart = startEl ? startEl.value : hhActiveCalConfig.defaultStart;
      hhTempEnd = endEl ? endEl.value : hhActiveCalConfig.defaultEnd;
      const ymd = /^\d{4}-\d{2}-\d{2}$/;
      if (!ymd.test(hhTempStart)) hhTempStart = '';
      if (!ymd.test(hhTempEnd)) hhTempEnd = '';
      hhPickState = 'START';

      if (hhTempStart) {
        const parts = hhTempStart.split('-');
        if (parts.length === 3) {
          hhCalYear = parseInt(parts[0], 10);
          hhCalMonth = parseInt(parts[1], 10) - 1;
        }
      } else {
        const now = new Date();
        hhCalYear = now.getFullYear();
        hhCalMonth = now.getMonth();
      }

      popup.style.display = 'block';
      renderHhCalendar();

      setTimeout(() => {
        document.removeEventListener('click', handleHhCalOutsideClick);
        document.addEventListener('click', handleHhCalOutsideClick);
      }, 10);
    }

    function toggleHhDateRangePicker(e) {
      const display = document.getElementById('hhDateRangeDisplay');
      if (display) {
        openHhCalendarPopup(display, {
          startId: 'hhStartDate',
          endId: 'hhEndDate',
          displayId: 'hhDateRangeVal',
          defaultStart: '2026-09-10',
          defaultEnd: '2026-09-15',
          onSelect: updateHhPeriodReminder
        });
      }
    }

    function handleHhCalOutsideClick(e) {
      const popup = document.getElementById('hhCalendarPopup');
      if (!popup || popup.style.display === 'none') return;
      if (popup.contains(e.target)) return;
      if (hhActiveCalConfig && hhActiveCalConfig.triggerEl && hhActiveCalConfig.triggerEl.contains(e.target)) return;
      closeHhDateRangePicker();
    }

    function closeHhDateRangePicker(e) {
      if (e && e.stopPropagation) e.stopPropagation();
      const popup = document.getElementById('hhCalendarPopup');
      if (popup && popup.style.display !== 'none') {
        popup.style.display = 'none';
        hhActiveCalConfig?.triggerEl?.focus({preventScroll:true});
      }
      document.removeEventListener('click', handleHhCalOutsideClick);
    }

    function changeHhCalMonth(delta, e) {
      if (e && e.stopPropagation) e.stopPropagation();
      hhCalMonth += delta;
      if (hhCalMonth < 0) {
        hhCalMonth = 11;
        hhCalYear--;
      } else if (hhCalMonth > 11) {
        hhCalMonth = 0;
        hhCalYear++;
      }
      renderHhCalendar();
    }

    function clearHhDateRange(e) {
      if (e && e.stopPropagation) e.stopPropagation();
      if (hhActiveCalConfig) {
        const startEl = document.getElementById(hhActiveCalConfig.startId);
        const endEl = document.getElementById(hhActiveCalConfig.endId);
        const displayEl = document.getElementById(hhActiveCalConfig.displayId);

        if (startEl) startEl.value = '';
        if (endEl) endEl.value = '';
        if (typeof hhActiveCalConfig.onSelect === 'function') hhActiveCalConfig.onSelect('', '');
        if (displayEl) {
          displayEl.textContent = hhActiveCalConfig.placeholder || '請選擇起訖期間';
          displayEl.style.color = '#64748b';
          displayEl.style.fontWeight = 'normal';
        }
      }
      closeHhDateRangePicker();
    }

    function hhParseYmdUtc(ymd) {
      const parts = String(ymd || '').split('-').map(Number);
      if (parts.length !== 3 || parts.some(n => !n && n !== 0)) return NaN;
      return Date.UTC(parts[0], parts[1] - 1, parts[2]);
    }

    function hhInclusiveDayCount(start, end) {
      const a = hhParseYmdUtc(start);
      const b = hhParseYmdUtc(end);
      if (!Number.isFinite(a) || !Number.isFinite(b)) return 0;
      return Math.round((b - a) / 86400000) + 1;
    }

    function hhShiftYmd(ymd, days) {
      const dt = new Date(hhParseYmdUtc(ymd));
      dt.setUTCDate(dt.getUTCDate() + days);
      const y = dt.getUTCFullYear();
      const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
      const d = String(dt.getUTCDate()).padStart(2, '0');
      return `${y}-${m}-${d}`;
    }

    function hhRangeExceedsMax(start, end) {
      const maxDays = hhActiveCalConfig && hhActiveCalConfig.maxDays;
      if (!maxDays || !start || !end) return false;
      return hhInclusiveDayCount(start, end) > maxDays;
    }

    function renderHhCalendar() {
      const popup = document.getElementById('hhCalendarPopup');
      if (!popup) return;

      const monthNames = ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月'];

      const now = new Date();
      const today = [now.getFullYear(), String(now.getMonth()+1).padStart(2,'0'), String(now.getDate()).padStart(2,'0')].join('-');
      const first = today.slice(0,8) + '01';
      const last = today.slice(0,8) + new Date(now.getFullYear(), now.getMonth()+1, 0).getDate();
      const presets = [
        ['今天', today, today], ['近7天', hhShiftYmd(today,-6), today],
        ['近30天', hhShiftYmd(today,-29), today], ['本月', first, last]
      ];
      const limit = hhPickState === 'END' && hhActiveCalConfig.maxDays
        ? hhShiftYmd(hhTempStart, hhActiveCalConfig.maxDays-1) : '';

      const firstDayIndex = new Date(hhCalYear, hhCalMonth, 1).getDay();
      const totalDays = new Date(hhCalYear, hhCalMonth + 1, 0).getDate();

      let cellsHtml = '';
      for (let i = 0; i < firstDayIndex; i++) {
        cellsHtml += '<span></span>';
      }

      for (let day = 1; day <= totalDays; day++) {
        const dayStr = String(day).padStart(2, '0');
        const monthStr = String(hhCalMonth + 1).padStart(2, '0');
        const dateStr = `${hhCalYear}-${monthStr}-${dayStr}`;

        const isStart = (dateStr === hhTempStart);
        const isEnd = (dateStr === hhTempEnd);
        const beyondMax = hhPickState === 'END' && hhTempStart && dateStr > hhTempStart && hhRangeExceedsMax(hhTempStart, dateStr);

        const inRange = hhTempStart && hhTempEnd && dateStr > hhTempStart && dateStr < hhTempEnd;
        const state = isStart || isEnd ? 'endpoint' : inRange ? 'between' : '';
        cellsHtml += `<button type="button" class="cal-day ${state}" aria-label="${dateStr}"
          aria-pressed="${Boolean(state)}" ${dateStr === today ? 'aria-current="date"' : ''}
          ${beyondMax ? 'disabled title="超過可選期間"' : ''}
          onclick="selectHhDateCell('${dateStr}', event)">${day}日</button>`;
      }

      popup.innerHTML = `
        <div class="cal-summary">
          <span id="hhCalTip" aria-live="polite"><b>起：</b>${hhTempStart || '未選擇'} ～ <b>迄：</b>${hhTempEnd || '未選擇'}</span>
          <button type="button" aria-label="關閉日曆" onclick="closeHhDateRangePicker(event)">×</button>
        </div>
        <div class="cal-presets">${presets.map(([label,start,end]) =>
          `<button type="button" ${hhRangeExceedsMax(start,end) ? 'disabled' : ''}
            onclick="applyHhRange('${start}','${end}', event)">${label}</button>`).join('')}</div>
        <div class="cal-month">
          <button type="button" aria-label="上一個月" onclick="changeHhCalMonth(-1,event)">‹</button>
          <strong>${hhCalYear}年${monthNames[hhCalMonth]}</strong>
          <button type="button" aria-label="下一個月" onclick="changeHhCalMonth(1,event)">›</button>
        </div>
        <div class="cal-grid">
          ${[...'日一二三四五六'].map(day=>`<span>${day}</span>`).join('')}
          ${cellsHtml}
        </div>
        ${limit ? `<small>最晚可選至 ${limit}</small>` : ''}
        <div class="cal-controls">
          <button type="button" onclick="clearHhDateRange(event)">清除</button>
          <button type="button" onclick="closeHhDateRangePicker(event)">取消</button>
          <button type="button" class="cal-confirm" ${!hhTempStart ? 'disabled' : ''}
            onclick="applyHhRange(hhTempStart,hhTempEnd || hhTempStart,event)">確定</button>
        </div>`;

      // 月份可能有四至六列，依實際高度決定向上或向下展開。
      const rect = hhActiveCalConfig.triggerEl.getBoundingClientRect();
      const top = rect.bottom + 6;
      const bottomLimit = innerHeight - popup.offsetHeight - 12;
      popup.style.top = Math.max(12, top <= bottomLimit ? top :
        rect.top >= popup.offsetHeight + 18 ? rect.top - popup.offsetHeight - 6 : bottomLimit) + 'px';
      popup.style.left = Math.max(12, Math.min(rect.left, innerWidth - popup.offsetWidth - 12)) + 'px';
      const focusDate = popup.querySelector('[aria-label="' + hhTempStart + '"]') || popup.querySelector('.cal-day:not(:disabled)') || popup.querySelector('[aria-label="上一個月"]');
      focusDate?.focus({preventScroll:true});
    }

    function selectHhDateCell(dateStr, e) {
      if (e && e.stopPropagation) e.stopPropagation();
      if (hhCloseTimer) return;

      if (hhPickState === 'START') {
        hhTempStart = dateStr;
        hhTempEnd = '';
        hhPickState = 'END';
        renderHhCalendar();
      } else {
        if (dateStr < hhTempStart) {
          hhTempStart = dateStr;
          hhTempEnd = '';
          hhPickState = 'END';
          renderHhCalendar();
        } else if (hhRangeExceedsMax(hhTempStart, dateStr)) {
          const maxDays = hhActiveCalConfig.maxDays;
          const lastDay = hhShiftYmd(hhTempStart, maxDays - 1);
          alert(`作業期間不得超過兩週（${maxDays}日）。請改選 ${lastDay} 或更早的迄日。`);
        } else {
          hhTempEnd = dateStr;
          if (hhActiveCalConfig) {
            const startEl = document.getElementById(hhActiveCalConfig.startId);
            const endEl = document.getElementById(hhActiveCalConfig.endId);
            const displayEl = document.getElementById(hhActiveCalConfig.displayId);

            if (startEl) startEl.value = hhTempStart;
            if (endEl) endEl.value = hhTempEnd;

            const combinedInp = document.getElementById('editDateRange');
            if (combinedInp && (hhActiveCalConfig.startId === 'editDateStart' || hhActiveCalConfig.displayId === 'editDateRangeVal')) {
              combinedInp.value = `${hhTempStart} ~ ${hhTempEnd}`;
            }

            if (displayEl) {
              displayEl.textContent = `${hhTempStart} ～ ${hhTempEnd}`;
              displayEl.style.color = '#1e293b';
              displayEl.style.fontWeight = '600';
            }

            if (typeof hhActiveCalConfig.onSelect === 'function') {
              hhActiveCalConfig.onSelect(hhTempStart, hhTempEnd);
            }
          }

          renderHhCalendar();

          hhCloseTimer = setTimeout(closeHhDateRangePicker, 260);
        }
      }
    }


    // 快捷鍵與單日確認共用手動選取的檢核、欄位回寫及回呼。
    function applyHhRange(start, end, event) {
      if (!start || !end || hhRangeExceedsMax(start,end)) return;
      hhCalYear = Number(start.slice(0,4));
      hhCalMonth = Number(start.slice(5,7)) - 1;
      hhTempStart = start;
      hhPickState = 'END';
      selectHhDateCell(end, event);
    }

// 全域導出
window.openHhCalendarPopup = openHhCalendarPopup;
window.toggleHhDateRangePicker = toggleHhDateRangePicker;
window.closeHhDateRangePicker = closeHhDateRangePicker;
window.changeHhCalMonth = changeHhCalMonth;
window.clearHhDateRange = clearHhDateRange;
window.renderHhCalendar = renderHhCalendar;
window.selectHhDateCell = selectHhDateCell;
window.hhInclusiveDayCount = hhInclusiveDayCount;
