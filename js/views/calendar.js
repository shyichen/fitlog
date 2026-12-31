(function () {
  window.FitLog = window.FitLog || {};
  window.FitLog.Views = window.FitLog.Views || {};

  function todayStr() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function formatWeekday(dateStr) {
    const names = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
    const [y, m, d] = dateStr.split('-').map(Number);
    return names[new Date(y, m - 1, d).getDay()];
  }

  let viewYear = new Date().getFullYear();
  let viewMonth = new Date().getMonth(); // 0-indexed
  let selectedDate = todayStr();

  function setFocusDate(dateStr) {
    if (!dateStr) return;
    selectedDate = dateStr;
    const [y, m] = dateStr.split('-').map(Number);
    viewYear = y;
    viewMonth = m - 1;
  }

  function buildDateIndex(state) {
    const map = {};
    for (const s of (state.sessions || [])) {
      if (!map[s.date]) map[s.date] = { sessions: [], rest: null };
      map[s.date].sessions.push(s);
    }
    for (const r of (state.restDays || [])) {
      if (!map[r.date]) map[r.date] = { sessions: [], rest: null };
      map[r.date].rest = r;
    }
    return map;
  }

  function computeHeatmapCells(dateIndex, state) {
    // Cover from earliest workout (or 52 weeks ago) up to today
    const now = new Date();
    const end = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    let start = new Date(end);
    start.setDate(start.getDate() - 364);

    if (state.sessions && state.sessions.length > 0) {
      const firstDateStr = state.sessions[0].date;
      const [fy, fm, fd] = firstDateStr.split('-').map(Number);
      const firstD = new Date(fy, fm - 1, fd);
      if (firstD < start) start = firstD;
    }

    // Align start to Monday
    const dayOfWeek = (start.getDay() + 6) % 7; // Mon=0..Sun=6
    start.setDate(start.getDate() - dayOfWeek);

    const cells = [];
    const cur = new Date(start);
    while (cur <= end) {
      const y = cur.getFullYear();
      const m = String(cur.getMonth() + 1).padStart(2, '0');
      const d = String(cur.getDate()).padStart(2, '0');
      const key = `${y}-${m}-${d}`;
      const entry = dateIndex[key];
      let level = 0;
      let count = 0;
      if (entry && entry.sessions.length > 0) {
        count = entry.sessions.length;
        const totalSets = entry.sessions.reduce((acc, s) =>
          acc + (s.exercises || []).reduce((a, e) => a + (e.isWarmup ? 0 : (e.sets || 1)), 0), 0
        );
        if (count >= 2 || totalSets >= 18) level = 4;
        else if (totalSets >= 12) level = 3;
        else if (totalSets >= 4) level = 2;
        else level = 1;
      }
      cells.push({ date: key, level, count });
      cur.setDate(cur.getDate() + 1);
    }
    return cells;
  }

  function renderSessionCard(s, tipsMap, tipStyle) {
    const cats = window.FitLog.Exercises.getSessionCategories(s);
    const catDefs = window.FitLog.Exercises.CATEGORIES;
    const badgesHtml = cats.map((key) => {
      const meta = catDefs[key] || catDefs.fitness;
      return `<span class="badge ${meta.badgeClass}"><span class="dot ${meta.dotClass}" style="width:5px;height:5px;"></span>${meta.label}</span>`;
    }).join('');

    const metaParts = [];
    if (s.durationMinutes) metaParts.push(`${s.durationMinutes} min`);
    if (s.distanceKm) metaParts.push(`${s.distanceKm} km`);
    if (s.calories) metaParts.push(`${s.calories} kcal`);
    if (s.avgHeartRate) metaParts.push(`${s.avgHeartRate} bpm`);

    const exHtml = (s.exercises || []).map((ex) => {
      if (ex.isWarmup) {
        return `<li class="exercise-row"><span class="muted">${escapeHtml(ex.rawName)}</span><span class="badge badge-neutral">热身</span></li>`;
      }
      const metrics = [];
      if (ex.sets && ex.group !== '有氧') metrics.push(`${ex.sets}组`);
      if (ex.reps) metrics.push(ex.reps);
      if (ex.weight) metrics.push(ex.weight);
      if (ex.durationMinutes) metrics.push(`${ex.durationMinutes}min`);
      if (ex.distanceKm) metrics.push(`${ex.distanceKm}km`);
      if (ex.skipped) metrics.push('未完成');

      const styleTip = window.FitLog.Exercises.getTipByStyle(ex.canonicalName, tipStyle || 'science', tipsMap);
      const savedTip = (tipStyle === 'xie' ? styleTip : (ex.tip || styleTip)) || '';
      const tipHtml = savedTip
        ? `<span class="exercise-tip ${tipStyle === 'xie' ? 'tip-xie' : (ex.tip ? '' : 'muted')}">${tipStyle === 'xie' ? '邪修：' : '要领：'}${escapeHtml(savedTip)}</span>`
        : '';

      return `
        <li class="exercise-row">
          <div>
            <span class="exercise-name">${escapeHtml(ex.rawName || ex.canonicalName)}</span>
            ${tipHtml}
          </div>
          <span class="exercise-meta">${escapeHtml(metrics.join(' · ') || '已完成')}</span>
        </li>
      `;
    }).join('');

    return `
      <div class="session-card" data-session-id="${escapeHtml(s.id)}">
        <div class="session-head">
          <div class="session-title-group">
            <span class="session-title">${escapeHtml(s.title)}</span>
            ${badgesHtml}
            ${metaParts.length ? `<span class="card-sub">${escapeHtml(metaParts.join(' · '))}</span>` : ''}
          </div>
          <div style="display:flex;gap:4px;">
            <button type="button" class="btn btn-ghost btn-sm" data-edit-session="${escapeHtml(s.id)}">编辑</button>
            <button type="button" class="btn btn-ghost btn-sm" data-delete-session="${escapeHtml(s.id)}" style="color:var(--c-danger);">删</button>
          </div>
        </div>
        ${exHtml ? `<ul class="exercise-list">${exHtml}</ul>` : `<div class="card-sub">已打卡记录</div>`}
        ${s.note ? `<div class="session-note">${escapeHtml(s.note).replace(/\n/g, '<br/>')}</div>` : ''}
      </div>
    `;
  }

  function render(container, state) {
    const dateIndex = buildDateIndex(state);
    const sessions = state.sessions || [];
    const uniqueDays = new Set(sessions.map((s) => s.date)).size;

    const monthPrefix = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}`;
    const monthDays = new Set(sessions.filter((s) => s.date.startsWith(monthPrefix)).map((s) => s.date)).size;

    let swimCount = 0;
    let badmintonCount = 0;
    let fitnessCount = 0;
    for (const s of sessions) {
      const cats = window.FitLog.Exercises.getSessionCategories(s);
      if (cats.includes('fitness')) fitnessCount++;
      if (cats.includes('swim')) swimCount++;
      if (cats.includes('badminton')) badmintonCount++;
    }

    // Build calendar cells for viewYear / viewMonth
    const firstDay = new Date(viewYear, viewMonth, 1);
    const lastDay = new Date(viewYear, viewMonth + 1, 0);
    const startOffset = (firstDay.getDay() + 6) % 7; // Mon = 0
    const daysInMonth = lastDay.getDate();
    const today = todayStr();

    const calCells = [];
    // Leading empty/prev-month days
    const prevMonthLast = new Date(viewYear, viewMonth, 0).getDate();
    for (let i = startOffset - 1; i >= 0; i--) {
      const d = prevMonthLast - i;
      const pm = viewMonth === 0 ? 12 : viewMonth;
      const py = viewMonth === 0 ? viewYear - 1 : viewYear;
      calCells.push({
        date: `${py}-${String(pm).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
        day: d,
        other: true
      });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      calCells.push({
        date: `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
        day: d,
        other: false
      });
    }
    const rem = calCells.length % 7;
    if (rem > 0) {
      const nm = viewMonth === 11 ? 1 : viewMonth + 2;
      const ny = viewMonth === 11 ? viewYear + 1 : viewYear;
      for (let d = 1; d <= 7 - rem; d++) {
        calCells.push({
          date: `${ny}-${String(nm).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
          day: d,
          other: true
        });
      }
    }

    const catDefs = window.FitLog.Exercises.CATEGORIES;
    const catOrder = window.FitLog.Exercises.CATEGORY_ORDER;

    const calHtml = calCells.map((cell) => {
      const entry = dateIndex[cell.date];
      const list = entry ? entry.sessions : [];
      const dayCatSet = new Set();
      for (const s of list) {
        window.FitLog.Exercises.getSessionCategories(s).forEach((c) => dayCatSet.add(c));
      }
      const orderedCats = catOrder.filter((c) => dayCatSet.has(c));
      const hasRest = !list.length && entry && entry.rest;

      const dots = orderedCats.map((c) => `<span class="dot ${catDefs[c].dotClass}" title="${catDefs[c].label}"></span>`);
      if (hasRest) dots.push('<span class="dot dot-rest" title="休息"></span>');

      const cls = [
        'cal-cell',
        cell.other ? 'other-month' : '',
        cell.date === today ? 'today' : '',
        cell.date === selectedDate ? 'selected' : '',
        list.length > 0 ? 'has-workout' : ''
      ].filter(Boolean).join(' ');

      return `
        <button type="button" class="${cls}" data-cal-date="${cell.date}">
          <span>${cell.day}</span>
          <span class="cal-dots">${dots.join('')}</span>
        </button>
      `;
    }).join('');

    // Selected day details
    const selEntry = dateIndex[selectedDate];
    const selSessions = selEntry ? selEntry.sessions : [];
    const selHealth = (state.dailyHealth || {})[selectedDate];

    const healthStrip = selHealth && (selHealth.calories || selHealth.durationMinutes || selHealth.avgHeartRate)
      ? `
        <div class="health-strip">
          ${selHealth.calories ? `<span class="health-pill">动态热量 <strong>${selHealth.calories} kcal</strong></span>` : ''}
          ${selHealth.durationMinutes ? `<span class="health-pill">锻炼时长 <strong>${selHealth.durationMinutes} min</strong></span>` : ''}
          ${selHealth.avgHeartRate ? `<span class="health-pill">平均心率 <strong>${selHealth.avgHeartRate} bpm</strong></span>` : ''}
        </div>
      ` : '';

    // Annual heatmap
    const hmCells = computeHeatmapCells(dateIndex, state);
    const hmHtml = hmCells.map((c) => {
      const cls = c.level > 0 ? `hm-cell hm-l${c.level}` : 'hm-cell';
      return `<button type="button" class="${cls}" data-hm-date="${c.date}" title="${c.date} · ${c.count} 场训练"></button>`;
    }).join('');

    container.innerHTML = `
      <div class="kpi-strip" style="margin-bottom:12px;">
        <div class="kpi-box">
          <div class="kpi-value">${uniqueDays}</div>
          <div class="kpi-label">累计训练天数</div>
        </div>
        <div class="kpi-box">
          <div class="kpi-value">${monthDays}</div>
          <div class="kpi-label">${viewMonth + 1}月打卡天数</div>
        </div>
        <div class="kpi-box">
          <div class="kpi-value">${fitnessCount}<span class="muted" style="font-size:13px;font-weight:500;"> · ${badmintonCount} · ${swimCount}</span></div>
          <div class="kpi-label">健身 · 羽球 · 游泳</div>
        </div>
      </div>

      <div class="desktop-grid">
        <section class="card">
          <div class="cal-nav">
            <button type="button" class="icon-btn" id="cal-prev" aria-label="上个月">‹</button>
            <div style="display:flex;align-items:center;gap:8px;">
              <span class="cal-month-label">${viewYear} 年 ${viewMonth + 1} 月</span>
              <button type="button" class="btn btn-ghost btn-sm" id="cal-today">今天</button>
            </div>
            <button type="button" class="icon-btn" id="cal-next" aria-label="下个月">›</button>
          </div>
          <div class="cal-weekdays">
            <span>一</span><span>二</span><span>三</span><span>四</span><span>五</span><span>六</span><span>日</span>
          </div>
          <div class="cal-grid">${calHtml}</div>
          <div class="legend-row">
            <span class="legend-item"><span class="dot dot-fitness"></span>健身</span>
            <span class="legend-item"><span class="dot dot-badminton"></span>羽毛球</span>
            <span class="legend-item"><span class="dot dot-swim"></span>游泳</span>
            <span class="legend-item"><span class="dot dot-run"></span>跑步</span>
            <span class="legend-item"><span class="dot dot-other-cardio"></span>其他有氧</span>
            <span class="legend-item"><span class="dot dot-rest"></span>休息</span>
          </div>
        </section>

        <section class="card" style="margin-top:0;">
          <div class="card-header">
            <div>
              <h2 class="card-title">${selectedDate} · ${formatWeekday(selectedDate)}</h2>
              <span class="card-sub">${selSessions.length ? `${selSessions.length} 场运动记录` : (selEntry && selEntry.rest ? selEntry.rest.label : '暂无记录')}</span>
            </div>
            <div style="display:flex;gap:6px;">
              <button type="button" class="btn btn-secondary btn-sm" id="btn-edit-day-health">热量/时长</button>
              <button type="button" class="btn btn-primary btn-sm" id="btn-log-selected-day">+ 记这天</button>
            </div>
          </div>

          ${healthStrip}

          ${selSessions.length
            ? selSessions.map((s) => renderSessionCard(s, state.exerciseTips, state.tipStyle)).join('')
            : `<div class="empty-state">这一天还没有运动记录<br/><span style="font-size:12.5px;">点击右上角「+ 记这天」快速补录，或使用模板开练</span></div>`
          }
        </section>
      </div>

      <section class="card" style="margin-top:12px;">
        <div class="card-header">
          <h2 class="card-title">年度运动热力图</h2>
          <span class="card-sub">共 ${sessions.length} 场记录</span>
        </div>
        <div class="heatmap-scroll" id="heatmap-scroll">
          <div class="heatmap-grid">${hmHtml}</div>
        </div>
        <div class="hm-footer">
          <span>点击任意方块跳转查看当日记录</span>
          <span class="hm-scale">
            少
            <span class="hm-cell"></span>
            <span class="hm-cell hm-l1"></span>
            <span class="hm-cell hm-l2"></span>
            <span class="hm-cell hm-l3"></span>
            <span class="hm-cell hm-l4"></span>
            多
          </span>
        </div>
      </section>
    `;

    // Auto-scroll heatmap to the right (most recent weeks)
    const hmScroll = container.querySelector('#heatmap-scroll');
    if (hmScroll) hmScroll.scrollLeft = hmScroll.scrollWidth;

    // Bind events

    container.querySelector('#cal-prev').addEventListener('click', () => {
      viewMonth--;
      if (viewMonth < 0) { viewMonth = 11; viewYear--; }
      window.FitLog.App.render();
    });

    container.querySelector('#cal-next').addEventListener('click', () => {
      viewMonth++;
      if (viewMonth > 11) { viewMonth = 0; viewYear++; }
      window.FitLog.App.render();
    });

    container.querySelector('#cal-today').addEventListener('click', () => {
      setFocusDate(todayStr());
      window.FitLog.App.render();
    });

    container.querySelectorAll('[data-cal-date]').forEach((btn) => {
      btn.addEventListener('click', () => {
        setFocusDate(btn.getAttribute('data-cal-date'));
        window.FitLog.App.render();
      });
    });

    container.querySelectorAll('[data-hm-date]').forEach((btn) => {
      btn.addEventListener('click', () => {
        setFocusDate(btn.getAttribute('data-hm-date'));
        window.FitLog.App.render();
      });
    });

    container.querySelector('#btn-log-selected-day').addEventListener('click', () => {
      window.FitLog.Views.Logger.prepareNew(selectedDate);
      window.FitLog.App.switchTab('logger');
    });

    container.querySelector('#btn-edit-day-health').addEventListener('click', () => {
      openHealthModal(selectedDate, selHealth || {});
    });

    container.querySelectorAll('[data-edit-session]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-edit-session');
        const target = sessions.find((s) => s.id === id);
        if (target) {
          window.FitLog.Views.Logger.prepareEdit(target);
          window.FitLog.App.switchTab('logger');
        }
      });
    });

    container.querySelectorAll('[data-delete-session]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = btn.getAttribute('data-delete-session');
        if (confirm('确定删除这条训练记录吗？')) {
          await window.FitLog.Store.deleteSession(id);
          window.FitLog.App.toast('已删除记录');
        }
      });
    });
  }

  function openHealthModal(date, current) {
    window.FitLog.App.openModal(`
      <div class="modal-header">
        <h3 class="modal-title">${date} · 热量与时长</h3>
        <button type="button" class="btn btn-ghost btn-sm" data-close-modal>关闭</button>
      </div>
      <p class="card-sub" style="margin-top:0;margin-bottom:12px;">可手动填入 Apple Watch 运动数据，也可在「同步」页配置 iOS 快捷指令自动带入。</p>
      <div class="field">
        <label class="field-label">活动能量 / 动态热量 (kcal)</label>
        <input type="number" class="input" id="hm-kcal" placeholder="例如 420" value="${current.calories || ''}" />
      </div>
      <div class="field">
        <label class="field-label">锻炼总时长 (分钟)</label>
        <input type="number" class="input" id="hm-min" placeholder="例如 55" value="${current.durationMinutes || ''}" />
      </div>
      <div class="field">
        <label class="field-label">平均心率 (bpm，可选)</label>
        <input type="number" class="input" id="hm-hr" placeholder="例如 138" value="${current.avgHeartRate || ''}" />
      </div>
      <div style="display:flex;gap:8px;margin-top:16px;">
        <button type="button" class="btn btn-primary btn-block" id="btn-save-day-health">保存当日健康数据</button>
      </div>
    `, (modalEl) => {
      modalEl.querySelector('#btn-save-day-health').addEventListener('click', async () => {
        const calories = parseInt(modalEl.querySelector('#hm-kcal').value, 10) || null;
        const durationMinutes = parseInt(modalEl.querySelector('#hm-min').value, 10) || null;
        const avgHeartRate = parseInt(modalEl.querySelector('#hm-hr').value, 10) || null;
        await window.FitLog.Store.upsertDailyHealth(date, {
          calories,
          durationMinutes,
          avgHeartRate,
          source: 'manual'
        });
        window.FitLog.App.closeModal();
        window.FitLog.App.toast('已更新当日热量与时长');
      });
    });
  }

  window.FitLog.Views.Calendar = {
    render,
    setFocusDate
  };
})();
