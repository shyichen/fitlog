(function () {
  window.FitLog = window.FitLog || {};
  window.FitLog.Views = window.FitLog.Views || {};

  let activeSubTab = 'overview'; // overview | library | milestones
  let searchQuery = '';
  let libFilter = 'all'; // all | new | tips
  let expandedExercise = null;
  let anatomyRegion = 'chest';
  let selectedMuscle = null;
  let showAnatomyPanel = true;

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function getMondayKey(dateStr) {
    const [y, m, d] = dateStr.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    const offset = (dt.getDay() + 6) % 7;
    dt.setDate(dt.getDate() - offset);
    return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
  }

  function buildWeeklyChart(sessions) {
    if (!sessions.length) return '<div class="empty-state">暂无训练数据</div>';

    const weekDaysMap = {};
    for (const s of sessions) {
      const wk = getMondayKey(s.date);
      if (!weekDaysMap[wk]) weekDaysMap[wk] = new Set();
      weekDaysMap[wk].add(s.date);
    }

    // Build continuous sequence of weeks (last 26 weeks or all weeks)
    const keys = Object.keys(weekDaysMap).sort();
    const firstParts = keys[0].split('-').map(Number);
    const lastParts = keys[keys.length - 1].split('-').map(Number);
    const cur = new Date(firstParts[0], firstParts[1] - 1, firstParts[2]);
    const end = new Date(lastParts[0], lastParts[1] - 1, lastParts[2]);

    const weeks = [];
    while (cur <= end) {
      const k = `${cur.getFullYear()}-${String(cur.getMonth() + 1).padStart(2, '0')}-${String(cur.getDate()).padStart(2, '0')}`;
      weeks.push({ week: k, label: `${cur.getMonth() + 1}/${cur.getDate()}`, count: weekDaysMap[k] ? weekDaysMap[k].size : 0 });
      cur.setDate(cur.getDate() + 7);
    }

    const barW = 14;
    const gap = 6;
    const height = 110;
    const padTop = 14;
    const padBottom = 22;
    const plotH = height - padTop - padBottom;
    const maxVal = Math.max(5, ...weeks.map((w) => w.count));
    const width = Math.max(300, weeks.length * (barW + gap) + 16);

    const targetY = padTop + plotH * (1 - 4 / maxVal);

    const bars = weeks.map((w, idx) => {
      const x = 8 + idx * (barW + gap);
      const bh = w.count > 0 ? Math.max(4, (w.count / maxVal) * plotH) : 2;
      const y = padTop + plotH - bh;
      const fill = w.count >= 4 ? 'var(--c-cardio)' : (w.count > 0 ? 'var(--c-strength)' : 'var(--border)');
      const showLabel = idx % 4 === 0 || idx === weeks.length - 1;
      return `
        <g>
          <rect x="${x}" y="${y}" width="${barW}" height="${bh}" rx="3" fill="${fill}">
            <title>${w.week} 周：练了 ${w.count} 天</title>
          </rect>
          ${showLabel ? `<text x="${x + barW / 2}" y="${height - 5}" text-anchor="middle" font-size="9.5" fill="var(--text-muted)">${w.label}</text>` : ''}
        </g>
      `;
    }).join('');

    return `
      <div class="chart-scroll" id="weekly-chart-scroll">
        <svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
          <line x1="4" y1="${targetY}" x2="${width - 4}" y2="${targetY}" stroke="var(--c-cardio)" stroke-dasharray="3 3" stroke-opacity="0.45" />
          ${bars}
        </svg>
      </div>
      <div class="card-sub" style="margin-top:4px;">虚线为「一周四练」目标线，绿色柱表示达成 ≥4 天/周</div>
    `;
  }

  function renderOverview(state) {
    const sessions = state.sessions || [];
    const uniqueDays = new Set(sessions.map((s) => s.date)).size;

    const catDefs = window.FitLog.Exercises.CATEGORIES;
    const catCounts = { fitness: 0, badminton: 0, swim: 0, run: 0, other_cardio: 0 };
    const tagCounts = {};

    for (const s of sessions) {
      const cats = window.FitLog.Exercises.getSessionCategories(s);
      cats.forEach((c) => { catCounts[c] = (catCounts[c] || 0) + 1; });

      const seen = new Set(s.tags || []);
      if (seen.size === 0) seen.add('其他');
      seen.forEach((t) => { tagCounts[t] = (tagCounts[t] || 0) + 1; });
    }

    const fitnessParts = ['背', '肩', '胸', '腿', '全身', '上肢', '核心']
      .map((k) => ({ label: k, count: tagCounts[k] || 0 }))
      .filter((x) => x.count > 0)
      .sort((a, b) => b.count - a.count);

    const cardioSubs = [
      { key: 'badminton', label: '羽毛球', count: catCounts.badminton },
      { key: 'swim', label: '游泳', count: catCounts.swim },
      { key: 'run', label: '跑步', count: catCounts.run },
      { key: 'other_cardio', label: '其他有氧', count: catCounts.other_cardio }
    ].filter((x) => x.count > 0).sort((a, b) => b.count - a.count);

    const maxFitnessPart = Math.max(1, ...fitnessParts.map((x) => x.count));
    const maxCardioSub = Math.max(1, ...cardioSubs.map((x) => x.count));

    // Total Apple Watch / logged calories & minutes
    let totalKcal = 0;
    let totalMin = 0;
    Object.values(state.dailyHealth || {}).forEach((h) => {
      if (h.calories) totalKcal += h.calories;
      if (h.durationMinutes) totalMin += h.durationMinutes;
    });

    const totalCardioCount = catCounts.badminton + catCounts.swim + catCounts.run + catCounts.other_cardio;

    return `
      <div class="kpi-strip-4" style="margin-bottom:12px;">
        <div class="kpi-box">
          <div class="kpi-value">${uniqueDays}</div>
          <div class="kpi-label">总训练天数</div>
        </div>
        <div class="kpi-box">
          <div class="kpi-value">${catCounts.fitness}</div>
          <div class="kpi-label">健身场次</div>
        </div>
        <div class="kpi-box">
          <div class="kpi-value">${catCounts.badminton}<span class="muted" style="font-size:13px;font-weight:500;"> / ${catCounts.swim}</span></div>
          <div class="kpi-label">羽毛球 / 游泳</div>
        </div>
        <div class="kpi-box">
          <div class="kpi-value">${catCounts.run}<span class="muted" style="font-size:13px;font-weight:500;"> / ${catCounts.other_cardio}</span></div>
          <div class="kpi-label">跑步 / 其他有氧</div>
        </div>
      </div>

      ${(totalKcal > 0 || totalMin > 0) ? `
        <section class="card" style="margin-bottom:12px;">
          <div class="card-header" style="margin-bottom:4px;">
            <h2 class="card-title">Apple Watch / 时长热量累计</h2>
            <span class="badge badge-warm">健康同步</span>
          </div>
          <div class="health-strip" style="margin-bottom:0;">
            ${totalKcal ? `<span class="health-pill">累计动态热量 <strong>${totalKcal} kcal</strong></span>` : ''}
            ${totalMin ? `<span class="health-pill">累计锻炼时长 <strong>${totalMin} min</strong></span>` : ''}
          </div>
        </section>
      ` : ''}

      <section class="card">
        <div class="card-header">
          <h2 class="card-title">每周训练频次趋势</h2>
          <span class="card-sub">共 ${sessions.length} 场（健身 ${catCounts.fitness} · 有氧 ${totalCardioCount}）</span>
        </div>
        ${buildWeeklyChart(sessions)}
      </section>

      <div class="desktop-grid" style="margin-top:12px;">
        <section class="card">
          <div class="card-header">
            <h2 class="card-title">健身部位分布</h2>
            <span class="card-sub">按出现场次</span>
          </div>
          ${fitnessParts.length ? fitnessParts.map((x) => `
            <div class="bar-row">
              <span>${escapeHtml(x.label)}</span>
              <div class="bar-track"><div class="bar-fill fitness" style="width:${(x.count / maxFitnessPart * 100).toFixed(1)}%"></div></div>
              <span style="text-align:right;" class="secondary">${x.count}次</span>
            </div>
          `).join('') : '<div class="empty-state">暂无健身记录</div>'}
        </section>

        <section class="card">
          <div class="card-header">
            <h2 class="card-title">有氧细分类别统计</h2>
            <span class="card-sub">下次游泳自动编号 #${window.FitLog.Store.getNextSwimCount()}</span>
          </div>
          ${cardioSubs.length ? cardioSubs.map((x) => {
            const meta = catDefs[x.key];
            return `
              <div class="bar-row">
                <span style="display:inline-flex;align-items:center;gap:5px;"><span class="dot ${meta.dotClass}"></span>${escapeHtml(x.label)}</span>
                <div class="bar-track"><div class="bar-fill ${meta.barClass}" style="width:${(x.count / maxCardioSub * 100).toFixed(1)}%"></div></div>
                <span style="text-align:right;" class="secondary">${x.count}次</span>
              </div>
            `;
          }).join('') : '<div class="empty-state">暂无有氧记录</div>'}
        </section>
      </div>
    `;
  }

  function renderLibrary(state) {
    const agg = {};
    for (const s of (state.sessions || [])) {
      for (const ex of (s.exercises || [])) {
        if (ex.isWarmup || !ex.canonicalName || ex.group === '有氧') continue;
        const key = ex.canonicalName;
        if (!agg[key]) {
          agg[key] = {
            name: key,
            group: ex.group || '其他',
            count: 0,
            totalSets: 0,
            lastDate: s.date,
            isRecommended: false,
            reason: '',
            history: []
          };
        }
        agg[key].count += 1;
        agg[key].totalSets += (ex.sets || 1);
        if (s.date > agg[key].lastDate) agg[key].lastDate = s.date;
        agg[key].history.push({
          date: s.date,
          rawName: ex.rawName,
          sets: ex.sets,
          reps: ex.reps,
          weight: ex.weight,
          tip: ex.tip
        });
      }
    }

    // Merge curated recommended exercises (marked "new" when count === 0)
    const recommended = window.FitLog.Exercises.RECOMMENDED_EXERCISES || [];
    for (const rec of recommended) {
      if (!agg[rec.name]) {
        agg[rec.name] = {
          name: rec.name,
          group: rec.group,
          count: 0,
          totalSets: 0,
          lastDate: '',
          isRecommended: true,
          reason: rec.reason,
          history: []
        };
      } else {
        agg[rec.name].isRecommended = true;
        agg[rec.name].reason = rec.reason;
      }
    }

    const tipsMap = state.exerciseTips || {};
    const tipStyle = state.tipStyle || 'science';
    const getTip = (name) => window.FitLog.Exercises.getTipByStyle(name, tipStyle, tipsMap);
    const anat = window.FitLog.Anatomy;

    let list = Object.values(agg).sort((a, b) => {
      if (libFilter === 'new') return 0;
      if (a.count > 0 && b.count === 0) return -1;
      if (a.count === 0 && b.count > 0) return 1;
      return b.count - a.count;
    });

    if (selectedMuscle && anat) {
      list = list.filter((item) => {
        const m = anat.getExerciseMuscles(item.name, item.group);
        return m.primary.includes(selectedMuscle) || m.secondary.includes(selectedMuscle);
      });
    }

    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      list = list.filter((item) =>
        item.name.toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q) ||
        (item.reason || '').toLowerCase().includes(q) ||
        getTip(item.name).toLowerCase().includes(q)
      );
    }
    if (libFilter === 'new') {
      list = list.filter((item) => item.count === 0);
    } else if (libFilter === 'tips') {
      list = list.filter((item) => Boolean(getTip(item.name)));
    }

    const newCount = Object.values(agg).filter((x) => x.count === 0).length;
    const selectedMuscleLabel = (selectedMuscle && anat && anat.MUSCLE_META[selectedMuscle])
      ? anat.MUSCLE_META[selectedMuscle].label
      : '';

    const anatomyHtml = anat ? `
      <section class="card" style="margin-bottom:12px;">
        <div class="card-header" style="margin-bottom:${showAnatomyPanel ? '10px' : '0'};">
          <div>
            <h2 class="card-title">精细肌肉解剖图</h2>
            <span class="card-sub">${selectedMuscleLabel ? `已选肌群：${selectedMuscleLabel}（点击同块或点清除取消）` : '点击图上任意肌群，直接筛选对应训练动作'}</span>
          </div>
          <div style="display:flex;gap:6px;">
            ${selectedMuscle ? '<button type="button" class="btn btn-ghost btn-sm" id="btn-clear-muscle">清除筛选</button>' : ''}
            <button type="button" class="btn btn-secondary btn-sm" id="btn-toggle-anat">${showAnatomyPanel ? '收起' : '展开'}</button>
          </div>
        </div>
        ${showAnatomyPanel ? `
          <div class="seg-tabs" style="margin-bottom:10px;">
            ${anat.REGIONS.map((r) => `
              <button type="button" class="seg-tab ${anatomyRegion === r.key ? 'active' : ''}" data-anat-region="${r.key}">${r.label}</button>
            `).join('')}
          </div>
          <div class="anat-box">
            ${anat.renderRegionSVG(anatomyRegion, { selectedMuscle, interactive: true })}
            <div class="anat-legend">
              <span>提示：轻点任意肌肉区域即可精准筛选动作</span>
              <span>矢量局部放大 · 零图片缓存负担</span>
            </div>
          </div>
        ` : ''}
      </section>
    ` : '';

    const itemsHtml = list.length ? list.map((item) => {
      const tip = getTip(item.name);
      const isExp = expandedExercise === item.name;
      const isNew = item.count === 0;
      const recent = [...item.history].reverse().slice(0, 10);
      const muscleInfo = anat ? anat.getExerciseMuscles(item.name, item.group) : null;
      const primaryLabels = muscleInfo
        ? muscleInfo.primary.map((id) => (anat.MUSCLE_META[id] && anat.MUSCLE_META[id].label) || '').filter(Boolean)
        : [];

      return `
        <div class="tip-card">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
            <button type="button" style="text-align:left;flex:1;" data-toggle-ex="${escapeHtml(item.name)}">
              <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                <span style="font-weight:650;font-size:14px;">${escapeHtml(item.name)}</span>
                ${isNew ? '<span class="badge badge-new">new</span>' : ''}
                <span class="badge badge-neutral">${escapeHtml(item.group)}</span>
              </div>
              <div class="card-sub" style="margin-top:2px;">
                ${isNew ? '推荐尝试 · 尚未记录过' : `练过 ${item.count} 次 · 共 ${item.totalSets} 组 · 最近 ${item.lastDate}`}
                ${primaryLabels.length ? ` · 主练：${escapeHtml(primaryLabels.join(' / '))}` : ''}
              </div>
            </button>
            <div style="display:flex;gap:5px;flex-shrink:0;">
              ${isNew ? `<button type="button" class="btn btn-primary btn-sm" data-try-ex="${escapeHtml(item.name)}">+ 记入</button>` : ''}
              <button type="button" class="btn btn-secondary btn-sm" data-show-anat="${escapeHtml(item.name)}" data-ex-group="${escapeHtml(item.group)}">肌群图</button>
              <button type="button" class="btn btn-ghost btn-sm" data-edit-tip="${escapeHtml(item.name)}">改</button>
            </div>
          </div>
          ${item.reason ? `<div class="card-sub" style="margin-top:5px;color:var(--text-secondary);">推荐理由：${escapeHtml(item.reason)}</div>` : ''}
          ${tip ? `<div class="exercise-tip ${tipStyle === 'xie' ? 'tip-xie' : ''}" style="margin-top:5px;">${tipStyle === 'xie' ? '邪修口诀：' : '科学要领：'}${escapeHtml(tip)}</div>` : ''}
          ${(isExp && recent.length) ? `
            <div class="divider" style="margin:10px 0 8px;"></div>
            <div style="font-size:12.5px;">
              ${recent.map((h) => {
                const bits = [];
                if (h.sets) bits.push(`${h.sets}组`);
                if (h.reps) bits.push(h.reps);
                if (h.weight) bits.push(h.weight);
                return `<div style="display:flex;justify-content:space-between;padding:3px 0;color:var(--text-secondary);">
                  <span>${h.date} · ${escapeHtml(h.rawName)}</span>
                  <span style="font-weight:550;color:var(--text);">${escapeHtml(bits.join(' · ') || '已完成')}</span>
                </div>`;
              }).join('')}
            </div>
          ` : ''}
        </div>
      `;
    }).join('') : '<div class="empty-state">没有匹配的动作记录</div>';

    return `
      ${anatomyHtml}
      <section class="card">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:10px;flex-wrap:wrap;">
          <div class="chip-row">
            <button type="button" class="chip ${libFilter === 'all' ? 'active' : ''}" data-lib-filter="all">全部动作</button>
            <button type="button" class="chip ${libFilter === 'new' ? 'active' : ''}" data-lib-filter="new">推荐${newCount ? ` (${newCount})` : ''}</button>
          </div>
          <div class="cue-pill" role="group" aria-label="发力要领版本">
            <button type="button" class="cue-pill-btn ${tipStyle === 'science' ? 'active' : ''}" data-tip-style="science">科学版</button>
            <button type="button" class="cue-pill-btn ${tipStyle === 'xie' ? 'active' : ''}" data-tip-style="xie">邪修版</button>
          </div>
        </div>
        <div style="margin-bottom:10px;">
          <input type="search" class="input" id="lib-search" placeholder="搜索动作名、肌群或口诀..." value="${escapeHtml(searchQuery)}" />
        </div>
        <div class="card-sub" style="margin-bottom:10px;">共 ${list.length} 个动作 · 当前显示「${tipStyle === 'xie' ? '邪修口诀版' : '科学教程版'}」</div>
        ${itemsHtml}
      </section>
    `;
  }

  function renderMilestones(state) {
    const list = [...(state.milestones || [])].sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    return `
      <section class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">周记与里程碑</h2>
            <span class="card-sub">保留你备忘录里的阶段规划、饮食公式与碎碎念</span>
          </div>
          <button type="button" class="btn btn-primary btn-sm" id="btn-add-milestone">+ 新增</button>
        </div>
        ${list.length ? list.map((m) => `
          <div class="milestone-item">
            <div class="card-sub">${escapeHtml(m.date || '')} ${m.week && m.week !== m.title ? `· ${escapeHtml(m.week)}` : ''}</div>
            <div style="font-weight:600;font-size:14px;margin-top:2px;">${escapeHtml(m.title)}</div>
            ${m.content ? `<div class="secondary" style="font-size:13px;margin-top:3px;white-space:pre-line;">${escapeHtml(m.content)}</div>` : ''}
          </div>
        `).join('') : '<div class="empty-state">暂无阶段记录</div>'}
      </section>
    `;
  }

  function render(container, state) {
    container.innerHTML = `
      <div class="seg-tabs">
        <button type="button" class="seg-tab ${activeSubTab === 'overview' ? 'active' : ''}" data-subtab="overview">数据概览</button>
        <button type="button" class="seg-tab ${activeSubTab === 'library' ? 'active' : ''}" data-subtab="library">动作与要领</button>
        <button type="button" class="seg-tab ${activeSubTab === 'milestones' ? 'active' : ''}" data-subtab="milestones">周记里程碑</button>
      </div>
      <div id="stats-body">
        ${activeSubTab === 'overview' ? renderOverview(state) : activeSubTab === 'library' ? renderLibrary(state) : renderMilestones(state)}
      </div>
    `;

    const chartScroll = container.querySelector('#weekly-chart-scroll');
    if (chartScroll) chartScroll.scrollLeft = chartScroll.scrollWidth;

    container.querySelectorAll('[data-subtab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeSubTab = btn.getAttribute('data-subtab');
        window.FitLog.App.render();
      });
    });

    const searchInput = container.querySelector('#lib-search');
    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        searchQuery = e.target.value;
        render(container, window.FitLog.Store.getState());
        const nextInput = container.querySelector('#lib-search');
        if (nextInput) {
          nextInput.focus();
          nextInput.setSelectionRange(searchQuery.length, searchQuery.length);
        }
      });
    }

    // Anatomy panel bindings
    const toggleAnatBtn = container.querySelector('#btn-toggle-anat');
    if (toggleAnatBtn) {
      toggleAnatBtn.addEventListener('click', () => {
        showAnatomyPanel = !showAnatomyPanel;
        window.FitLog.App.render();
      });
    }

    const clearMuscleBtn = container.querySelector('#btn-clear-muscle');
    if (clearMuscleBtn) {
      clearMuscleBtn.addEventListener('click', () => {
        selectedMuscle = null;
        window.FitLog.App.render();
      });
    }

    container.querySelectorAll('[data-anat-region]').forEach((btn) => {
      btn.addEventListener('click', () => {
        anatomyRegion = btn.getAttribute('data-anat-region');
        selectedMuscle = null;
        window.FitLog.App.render();
      });
    });

    container.querySelectorAll('[data-muscle-pick]').forEach((el) => {
      el.addEventListener('click', () => {
        const m = el.getAttribute('data-muscle-pick');
        selectedMuscle = selectedMuscle === m ? null : m;
        window.FitLog.App.render();
      });
    });

    container.querySelectorAll('[data-tip-style]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const nextStyle = btn.getAttribute('data-tip-style');
        await window.FitLog.Store.setTipStyle(nextStyle);
      });
    });

    container.querySelectorAll('[data-show-anat]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const name = btn.getAttribute('data-show-anat');
        const group = btn.getAttribute('data-ex-group');
        openExerciseAnatomyModal(name, group, state);
      });
    });

    container.querySelectorAll('[data-lib-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        libFilter = btn.getAttribute('data-lib-filter');
        window.FitLog.App.render();
      });
    });

    container.querySelectorAll('[data-try-ex]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const name = btn.getAttribute('data-try-ex');
        window.FitLog.Views.Logger.addExerciseByName(name, window.FitLog.Store.getState());
        window.FitLog.App.switchTab('logger');
        window.FitLog.App.toast(`已加入「${name}」到今日记录`);
      });
    });

    container.querySelectorAll('[data-toggle-ex]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const name = btn.getAttribute('data-toggle-ex');
        expandedExercise = expandedExercise === name ? null : name;
        window.FitLog.App.render();
      });
    });

    container.querySelectorAll('[data-edit-tip]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const name = btn.getAttribute('data-edit-tip');
        const currentTip = (state.exerciseTips || {})[name] || window.FitLog.Exercises.getAuthoritativeTip(name) || '';
        window.FitLog.App.openModal(`
          <div class="modal-header">
            <h3 class="modal-title">${escapeHtml(name)} · 动作要领</h3>
            <button type="button" class="btn btn-ghost btn-sm" data-close-modal>关闭</button>
          </div>
          <div class="field">
            <label class="field-label">下次记录该动作时会自动提醒你</label>
            <textarea class="textarea" id="tip-input" placeholder="例如：回收不耸肩，下拉时大腿向上对抗">${escapeHtml(currentTip)}</textarea>
          </div>
          <button type="button" class="btn btn-primary btn-block" style="margin-top:12px;" id="btn-save-tip">保存要领</button>
        `, (modalEl) => {
          modalEl.querySelector('#btn-save-tip').addEventListener('click', async () => {
            await window.FitLog.Store.setExerciseTip(name, modalEl.querySelector('#tip-input').value);
            window.FitLog.App.closeModal();
            window.FitLog.App.toast('已更新动作要领');
          });
        });
      });
    });

    const addMsBtn = container.querySelector('#btn-add-milestone');
    if (addMsBtn) {
      addMsBtn.addEventListener('click', () => {
        const today = new Date().toISOString().slice(0, 10);
        window.FitLog.App.openModal(`
          <div class="modal-header">
            <h3 class="modal-title">新增阶段周记 / 里程碑</h3>
            <button type="button" class="btn btn-ghost btn-sm" data-close-modal>关闭</button>
          </div>
          <div class="field">
            <label class="field-label">日期</label>
            <input type="date" class="input" id="ms-date" value="${today}" />
          </div>
          <div class="field">
            <label class="field-label">标题</label>
            <input type="text" class="input" id="ms-title" placeholder="例如：开启第三阶段计划 / 减脂饮食调整" />
          </div>
          <div class="field">
            <label class="field-label">内容</label>
            <textarea class="textarea" id="ms-content" placeholder="记录心得、体重变化、热量目标或阶段总结..."></textarea>
          </div>
          <button type="button" class="btn btn-primary btn-block" style="margin-top:12px;" id="btn-save-ms">保存</button>
        `, (modalEl) => {
          modalEl.querySelector('#btn-save-ms').addEventListener('click', async () => {
            const title = modalEl.querySelector('#ms-title').value.trim();
            if (!title) return;
            const st = window.FitLog.Store.getState();
            st.milestones.push({
              id: 'ms_' + Date.now(),
              date: modalEl.querySelector('#ms-date').value || today,
              week: '',
              title,
              content: modalEl.querySelector('#ms-content').value.trim()
            });
            await window.FitLog.Store.save();
            window.FitLog.App.closeModal();
            window.FitLog.App.toast('已记录里程碑');
          });
        });
      });
    }
  }

  function openExerciseAnatomyModal(name, group, state) {
    const anat = window.FitLog.Anatomy;
    if (!anat) return;
    const info = anat.getExerciseMuscles(name, group);
    const primaryNames = info.primary.map((id) => (anat.MUSCLE_META[id] && anat.MUSCLE_META[id].label) || id);
    const secondaryNames = info.secondary.map((id) => (anat.MUSCLE_META[id] && anat.MUSCLE_META[id].label) || id);
    const sciTip = (state.exerciseTips && state.exerciseTips[name]) || window.FitLog.Exercises.getAuthoritativeTip(name) || '';
    const xieTip = window.FitLog.Exercises.getXieTip(name) || '';

    window.FitLog.App.openModal(`
      <div class="modal-header">
        <div>
          <h3 class="modal-title">${escapeHtml(name)}</h3>
          <span class="card-sub">目标肌群局部解剖与双版本要领</span>
        </div>
        <button type="button" class="btn btn-ghost btn-sm" data-close-modal>关闭</button>
      </div>
      <div class="anat-box">
        ${anat.renderRegionSVG(info.region, { primary: info.primary, secondary: info.secondary, interactive: false })}
        <div class="anat-legend">
          <span><span class="dot" style="display:inline-block;background:#DC2626;margin-right:4px;"></span>主练：${escapeHtml(primaryNames.join(' / ') || '综合')}</span>
          ${secondaryNames.length ? `<span><span class="dot" style="display:inline-block;background:#D97706;margin-right:4px;"></span>协同：${escapeHtml(secondaryNames.join(' / '))}</span>` : ''}
        </div>
      </div>
      ${sciTip ? `
        <div class="tip-card" style="margin-bottom:8px;">
          <div style="font-size:12px;font-weight:650;color:var(--c-warm);margin-bottom:3px;">科学版要领</div>
          <div style="font-size:13px;">${escapeHtml(sciTip)}</div>
        </div>
      ` : ''}
      ${xieTip ? `
        <div class="tip-card">
          <div style="font-size:12px;font-weight:650;color:var(--c-other-cardio);margin-bottom:3px;">邪修版口诀</div>
          <div style="font-size:13px;">${escapeHtml(xieTip)}</div>
        </div>
      ` : ''}
    `);
  }

  window.FitLog.Views.Stats = { render };
})();
