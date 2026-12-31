(function () {
  window.FitLog = window.FitLog || {};
  window.FitLog.Views = window.FitLog.Views || {};

  function todayStr() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  let draft = createEmptyDraft(todayStr());
  let editingId = null;
  let expandedIdx = null;
  let timerRemaining = 0;
  let timerInterval = null;

  function createEmptyDraft(date) {
    return {
      date: date || todayStr(),
      title: '',
      exercises: [],
      note: '',
      durationMinutes: '',
      calories: '',
      avgHeartRate: '',
      distanceKm: '',
      swimNumber: null
    };
  }

  function prepareNew(date, preset) {
    editingId = null;
    expandedIdx = null;
    const d = date || todayStr();
    draft = createEmptyDraft(d);
    // Auto-prefill synced Apple Watch daily metrics if available for this date
    const st = window.FitLog.Store && window.FitLog.Store.getState ? window.FitLog.Store.getState() : null;
    const dayHealth = st && st.dailyHealth && st.dailyHealth[d];
    if (dayHealth) {
      if (dayHealth.durationMinutes) draft.durationMinutes = String(dayHealth.durationMinutes);
      if (dayHealth.calories) draft.calories = String(dayHealth.calories);
      if (dayHealth.avgHeartRate) draft.avgHeartRate = String(dayHealth.avgHeartRate);
    }
    if (preset) {
      Object.assign(draft, preset);
    }
  }

  function prepareEdit(session) {
    editingId = session.id;
    expandedIdx = null;
    draft = {
      date: session.date,
      title: session.title || '',
      exercises: JSON.parse(JSON.stringify(session.exercises || [])),
      note: session.note || '',
      durationMinutes: session.durationMinutes || '',
      calories: session.calories || '',
      avgHeartRate: session.avgHeartRate || '',
      distanceKm: session.distanceKm || '',
      swimNumber: session.swimNumber || null
    };
  }

  function startRestTimer(seconds) {
    stopRestTimer();
    timerRemaining = seconds;
    updateTimerDisplay();
    timerInterval = setInterval(() => {
      timerRemaining -= 1;
      if (timerRemaining <= 0) {
        stopRestTimer();
        if (navigator.vibrate) navigator.vibrate([120, 80, 120]);
        window.FitLog.App.toast('组间休息结束，开始下一组！');
      }
      updateTimerDisplay();
    }, 1000);
  }

  function stopRestTimer() {
    if (timerInterval) {
      clearInterval(timerInterval);
      timerInterval = null;
    }
    timerRemaining = 0;
  }

  function formatTimer(sec) {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  function updateTimerDisplay() {
    const el = document.getElementById('rest-timer-digits');
    if (el) el.textContent = timerRemaining > 0 ? formatTimer(timerRemaining) : '00:00';
  }

  function getFrequentExercises(state) {
    const counts = {};
    for (const s of (state.sessions || [])) {
      for (const ex of (s.exercises || [])) {
        if (ex.isWarmup || !ex.canonicalName || ex.group === '有氧') continue;
        counts[ex.canonicalName] = (counts[ex.canonicalName] || 0) + 1;
      }
    }
    const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]).map(([k]) => k);
    if (sorted.length >= 6) return sorted;
    return [
      '高位下拉', '蝴蝶机反向飞鸟', '蝴蝶机夹胸', '深蹲',
      '坐姿划船', '绳索侧平举', '辅助引体向上', '上斜杠铃卧推',
      '罗马尼亚硬拉', '器械坐姿推肩'
    ];
  }

  function applyTemplate(tpl, state) {
    const tips = state.exerciseTips || {};
    draft.title = tpl.code;
    draft.exercises = [];
    for (const w of (tpl.warmups || [])) {
      draft.exercises.push({
        id: 'ex_' + Math.random().toString(36).slice(2, 8),
        rawName: w,
        canonicalName: w,
        group: '热身',
        sets: 1,
        reps: '',
        weight: '',
        tip: '',
        isWarmup: true
      });
    }
    for (const ex of (tpl.exercises || [])) {
      const norm = window.FitLog.Exercises.normalizeExercise(ex.name, tpl.name);
      draft.exercises.push({
        id: 'ex_' + Math.random().toString(36).slice(2, 8),
        rawName: ex.name,
        canonicalName: norm.canonical,
        group: norm.group,
        sets: ex.sets || 3,
        reps: ex.target || '',
        weight: '',
        tip: tips[norm.canonical] || window.FitLog.Exercises.getAuthoritativeTip(norm.canonical) || '',
        isWarmup: false
      });
    }
    window.FitLog.App.toast(`已载入模板 ${tpl.code}｜${tpl.name}`);
    window.FitLog.App.render();
  }

  function copyLastByTag(tag, state) {
    const list = [...(state.sessions || [])].reverse();
    const match = list.find((s) =>
      (s.tags || []).includes(tag) || (s.title || '').includes(tag)
    );
    if (!match) {
      window.FitLog.App.toast(`还没有「${tag}」的历史记录`);
      return;
    }
    const tips = state.exerciseTips || {};
    draft.title = match.title;
    draft.exercises = (match.exercises || []).map((ex) => ({
      ...ex,
      id: 'ex_' + Math.random().toString(36).slice(2, 8),
      tip: ex.tip || tips[ex.canonicalName] || window.FitLog.Exercises.getAuthoritativeTip(ex.canonicalName) || ''
    }));
    window.FitLog.App.toast(`已复用 ${match.date} 的「${match.title}」`);
    window.FitLog.App.render();
  }

  function addExerciseByName(name, state) {
    const clean = (name || '').trim();
    if (!clean) return;
    const norm = window.FitLog.Exercises.normalizeExercise(clean, draft.title);
    const savedTip = (state.exerciseTips || {})[norm.canonical] || window.FitLog.Exercises.getAuthoritativeTip(norm.canonical) || '';
    draft.exercises.push({
      id: 'ex_' + Math.random().toString(36).slice(2, 8),
      rawName: clean,
      canonicalName: norm.canonical,
      group: norm.group,
      sets: norm.group === '有氧' ? 1 : 4,
      reps: '',
      weight: '',
      tip: savedTip,
      isWarmup: false
    });
    if (!draft.title && norm.group !== '其他') {
      draft.title = norm.group;
    }
    window.FitLog.App.render();
  }

  async function quickSportCheckIn(sportKey) {
    const isSwim = sportKey === '游泳';
    const nextSwim = isSwim ? window.FitLog.Store.getNextSwimCount() : null;
    const title = isSwim ? `游泳${nextSwim}` : sportKey;
    const classified = window.FitLog.Exercises.classifySession(title, []);

    const session = {
      id: `wk_${draft.date}_${Date.now().toString(36)}`,
      date: draft.date,
      title,
      type: classified.type,
      primaryCategory: classified.primaryCategory,
      categories: classified.categories,
      tags: classified.tags.length ? classified.tags : [sportKey],
      swimNumber: nextSwim,
      exercises: [],
      note: '',
      durationMinutes: draft.durationMinutes ? parseInt(draft.durationMinutes, 10) : null,
      calories: draft.calories ? parseInt(draft.calories, 10) : null,
      avgHeartRate: draft.avgHeartRate ? parseInt(draft.avgHeartRate, 10) : null,
      distanceKm: draft.distanceKm ? parseFloat(draft.distanceKm) : null
    };

    await window.FitLog.Store.upsertSession(session);
    window.FitLog.Views.Calendar.setFocusDate(draft.date);
    window.FitLog.App.toast(`已一键打卡：${title}`);
    prepareNew(draft.date);
    window.FitLog.App.switchTab('calendar');
  }

  async function saveDraft() {
    const title = (draft.title || '').trim();
    if (!title && draft.exercises.length === 0) {
      window.FitLog.App.toast('请先输入训练名称或添加至少一个动作');
      return;
    }

    const finalTitle = title || '健身';
    const classified = window.FitLog.Exercises.classifySession(finalTitle, draft.exercises);
    const swimMatch = finalTitle.match(/^游泳\s*(\d+)$/);

    const session = {
      id: editingId || `wk_${draft.date}_${Date.now().toString(36)}`,
      date: draft.date,
      title: finalTitle,
      type: classified.type,
      primaryCategory: classified.primaryCategory,
      categories: classified.categories,
      tags: classified.tags,
      swimNumber: swimMatch ? parseInt(swimMatch[1], 10) : draft.swimNumber,
      exercises: draft.exercises,
      note: (draft.note || '').trim(),
      durationMinutes: draft.durationMinutes ? parseInt(draft.durationMinutes, 10) : null,
      calories: draft.calories ? parseInt(draft.calories, 10) : null,
      avgHeartRate: draft.avgHeartRate ? parseInt(draft.avgHeartRate, 10) : null,
      distanceKm: draft.distanceKm ? parseFloat(draft.distanceKm) : null
    };

    await window.FitLog.Store.upsertSession(session);

    // Also sync daily health summary if user filled calories/duration/HR
    if (session.calories || session.durationMinutes || session.avgHeartRate) {
      await window.FitLog.Store.upsertDailyHealth(session.date, {
        ...(session.calories ? { calories: session.calories } : {}),
        ...(session.durationMinutes ? { durationMinutes: session.durationMinutes } : {}),
        ...(session.avgHeartRate ? { avgHeartRate: session.avgHeartRate } : {}),
        source: 'workout'
      });
    }

    window.FitLog.Views.Calendar.setFocusDate(session.date);
    window.FitLog.App.toast(editingId ? '已更新训练记录' : `已保存：${session.title}`);
    prepareNew(todayStr());
    window.FitLog.App.switchTab('calendar');
  }

  function render(container, state) {
    const nextSwim = window.FitLog.Store.getNextSwimCount();
    const freqExercises = getFrequentExercises(state);
    const allKnown = Array.from(new Set([
      ...freqExercises,
      ...(window.FitLog.Exercises.RECOMMENDED_EXERCISES || []).map((r) => r.name),
      ...window.FitLog.Exercises.CANONICAL_RULES.map((r) => r.canonical)
    ]));
    const tipsMap = state.exerciseTips || {};
    const tipStyle = state.tipStyle || 'science';

    const templatesHtml = (state.templates || []).map((tpl) => `
      <button type="button" class="template-card" data-tpl-id="${escapeHtml(tpl.id)}">
        <div class="template-code">计划 ${escapeHtml(tpl.code)}</div>
        <div class="template-name">${escapeHtml(tpl.name)}</div>
        <div class="template-meta">${tpl.exercises.length} 个动作${tpl.warmups.length ? ' + 热身' : ''}</div>
      </button>
    `).join('');

    const catDefs = window.FitLog.Exercises.CATEGORIES;
    const sportChipsHtml = window.FitLog.Exercises.SPORTS.map((sp) => {
      const label = sp.key === '游泳' ? `游泳 #${nextSwim}` : sp.label;
      const meta = catDefs[sp.category] || catDefs.other_cardio;
      return `<button type="button" class="chip" data-quick-sport="${escapeHtml(sp.key)}"><span class="dot ${meta.dotClass}"></span>${escapeHtml(label)}</button>`;
    }).join('');

    const exListHtml = draft.exercises.length ? draft.exercises.map((ex, idx) => {
      const isExp = expandedIdx === idx;
      const libTip = tipStyle === 'xie'
        ? (window.FitLog.Exercises.getXieTip(ex.canonicalName) || ex.tip || tipsMap[ex.canonicalName] || '')
        : (ex.tip || tipsMap[ex.canonicalName] || window.FitLog.Exercises.getAuthoritativeTip(ex.canonicalName) || '');
      return `
        <div class="log-ex-item" data-ex-idx="${idx}">
          <div class="log-ex-top">
            <div class="log-ex-info">
              <div class="log-ex-title">
                <span>${escapeHtml(ex.rawName)}</span>
                ${ex.isWarmup ? '<span class="badge badge-neutral">热身</span>' : ''}
              </div>
              ${libTip ? `<span class="exercise-tip ${tipStyle === 'xie' ? 'tip-xie' : ''}">${tipStyle === 'xie' ? '邪修：' : '要领：'}${escapeHtml(libTip)}</span>` : ''}
              ${(ex.reps || ex.weight) ? `<div class="card-sub" style="margin-top:2px;">${escapeHtml([ex.reps, ex.weight].filter(Boolean).join(' · '))}</div>` : ''}
            </div>
            <div style="display:flex;align-items:center;gap:6px;">
              ${!ex.isWarmup ? `
                <div class="stepper">
                  <button type="button" class="stepper-btn" data-step-dec="${idx}" aria-label="减一组">−</button>
                  <span class="stepper-val">${ex.sets || 0} 组</span>
                  <button type="button" class="stepper-btn" data-step-inc="${idx}" aria-label="加一组">+</button>
                </div>
              ` : ''}
              <button type="button" class="btn btn-ghost btn-sm" data-expand-ex="${idx}">${isExp ? '收起' : '明细'}</button>
            </div>
          </div>

          ${isExp ? `
            <div class="log-ex-detail">
              <div class="field" style="margin:0;">
                <label class="field-label">每组次数（可选）</label>
                <input type="text" class="input" data-ex-field="reps" data-idx="${idx}" placeholder="如 10-10-8-8" value="${escapeHtml(ex.reps || '')}" />
              </div>
              <div class="field" style="margin:0;">
                <label class="field-label">重量 / PR（可选）</label>
                <input type="text" class="input" data-ex-field="weight" data-idx="${idx}" placeholder="如 40kg 或 max 60kg" value="${escapeHtml(ex.weight || '')}" />
              </div>
              <div class="field full" style="margin:0;">
                <label class="field-label">发力要领 Tip（保存后将永久绑定该动作）</label>
                <input type="text" class="input" data-ex-field="tip" data-idx="${idx}" placeholder="例如：回收不耸肩 / 脚踝放松不勾绷" value="${escapeHtml(ex.tip || '')}" />
              </div>
              <div class="full" style="display:flex;justify-content:space-between;align-items:center;">
                <span class="card-sub">归类：${escapeHtml(ex.canonicalName || ex.rawName)} (${escapeHtml(ex.group || '其他')})</span>
                <button type="button" class="btn btn-danger btn-sm" data-remove-ex="${idx}">移除动作</button>
              </div>
            </div>
          ` : ''}
        </div>
      `;
    }).join('') : '';

    container.innerHTML = `
      <div class="stack">
        <!-- Rest Timer Bar -->
        <div class="timer-bar">
          <div style="display:flex;align-items:center;gap:8px;">
            <span class="card-sub">组间计时</span>
            <span class="timer-digits mono" id="rest-timer-digits">${timerRemaining > 0 ? formatTimer(timerRemaining) : '00:00'}</span>
          </div>
          <div style="display:flex;gap:5px;">
            <button type="button" class="btn btn-secondary btn-sm" data-timer="60">60s</button>
            <button type="button" class="btn btn-secondary btn-sm" data-timer="90">90s</button>
            <button type="button" class="btn btn-secondary btn-sm" data-timer="120">120s</button>
            <button type="button" class="btn btn-ghost btn-sm" id="btn-timer-stop">停</button>
          </div>
        </div>

        ${!editingId ? `
          <!-- Quick Sports Check-in -->
          <section class="card">
            <div class="card-header" style="margin-bottom:8px;">
              <h2 class="card-title">有氧 / 球类一键打卡</h2>
              <span class="card-sub">按子类别自动上色标记</span>
            </div>
            <div class="chip-row">${sportChipsHtml}</div>
          </section>

          <!-- Templates & Copy Last -->
          <section class="card">
            <div class="card-header" style="margin-bottom:8px;">
              <h2 class="card-title">阶段计划模板（一键开练）</h2>
              <span class="card-sub">自动带出动作要领</span>
            </div>
            <div class="template-grid">${templatesHtml}</div>
            <div class="divider"></div>
            <div class="card-sub" style="margin-bottom:8px;">或者复用最近一次同部位训练：</div>
            <div class="chip-row">
              <button type="button" class="chip" data-copy-tag="背">复用上次「背」</button>
              <button type="button" class="chip" data-copy-tag="胸">复用上次「胸」</button>
              <button type="button" class="chip" data-copy-tag="肩">复用上次「肩」</button>
              <button type="button" class="chip" data-copy-tag="腿">复用上次「腿」</button>
              <button type="button" class="chip" data-copy-tag="全身">复用上次「全身」</button>
            </div>
          </section>
        ` : ''}

        <!-- Main Workout Editor -->
        <section class="card">
          <div class="card-header">
            <h2 class="card-title">${editingId ? '编辑训练记录' : '训练明细'}</h2>
            <div style="display:flex;align-items:center;gap:6px;">
              <div class="cue-pill">
                <button type="button" class="cue-pill-btn ${tipStyle === 'science' ? 'active' : ''}" data-log-tip-style="science">科学</button>
                <button type="button" class="cue-pill-btn ${tipStyle === 'xie' ? 'active' : ''}" data-log-tip-style="xie">邪修</button>
              </div>
              ${(draft.exercises.length || editingId) ? '<button type="button" class="btn btn-ghost btn-sm" id="btn-reset-draft">清空</button>' : ''}
            </div>
          </div>

          <div style="display:grid;grid-template-columns:145px 1fr;gap:8px;margin-bottom:12px;">
            <input type="date" class="input" id="log-date" value="${escapeHtml(draft.date)}" />
            <input type="text" class="input" id="log-title" placeholder="训练主题（如 肩背 / 胸 / A）" value="${escapeHtml(draft.title)}" />
          </div>

          <div id="log-exercises-wrap">${exListHtml}</div>

          <div class="divider"></div>

          <!-- Add Exercise Bar -->
          <div style="display:flex;gap:8px;margin-bottom:10px;">
            <input type="text" class="input" id="add-ex-input" list="exercise-datalist" placeholder="输入或选择动作名（默认 4 组）..." />
            <datalist id="exercise-datalist">
              ${allKnown.map((n) => `<option value="${escapeHtml(n)}"></option>`).join('')}
            </datalist>
            <button type="button" class="btn btn-secondary" id="btn-add-ex" style="white-space:nowrap;">+ 添加</button>
          </div>

          <div class="card-sub" style="margin-bottom:6px;">高频常用动作（点击即加）：</div>
          <div class="chip-row" style="margin-bottom:14px;">
            ${freqExercises.slice(0, 8).map((n) => `<button type="button" class="chip" data-quick-ex="${escapeHtml(n)}">+ ${escapeHtml(n)}</button>`).join('')}
          </div>

          <!-- Apple Watch / Optional Metrics & Note -->
          <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:10px;">
            <div class="field" style="margin:0;">
              <label class="field-label">时长 (min)</label>
              <input type="number" class="input" id="log-min" placeholder="可选" value="${escapeHtml(draft.durationMinutes)}" />
            </div>
            <div class="field" style="margin:0;">
              <label class="field-label">热量 (kcal)</label>
              <input type="number" class="input" id="log-kcal" placeholder="可选" value="${escapeHtml(draft.calories)}" />
            </div>
            <div class="field" style="margin:0;">
              <label class="field-label">心率 (bpm)</label>
              <input type="number" class="input" id="log-hr" placeholder="可选" value="${escapeHtml(draft.avgHeartRate)}" />
            </div>
          </div>

          <div class="field" style="margin-bottom:14px;">
            <label class="field-label">训练感受 / 备注（可选）</label>
            <textarea class="textarea" style="min-height:66px;" id="log-note" placeholder="例如：今天状态不错 / 右肩胛控制比上周更稳">${escapeHtml(draft.note)}</textarea>
          </div>

          <button type="button" class="btn btn-primary btn-block" id="btn-save-workout" style="height:44px;font-size:15px;">
            ${editingId ? '更新这条训练记录' : '保存本次训练'}
          </button>
        </section>
      </div>
    `;

    // Bind timer buttons
    container.querySelectorAll('[data-timer]').forEach((btn) => {
      btn.addEventListener('click', () => startRestTimer(parseInt(btn.getAttribute('data-timer'), 10)));
    });
    container.querySelector('#btn-timer-stop').addEventListener('click', () => {
      stopRestTimer();
      updateTimerDisplay();
    });

    // Bind quick sports
    container.querySelectorAll('[data-quick-sport]').forEach((btn) => {
      btn.addEventListener('click', () => quickSportCheckIn(btn.getAttribute('data-quick-sport')));
    });

    // Bind templates
    container.querySelectorAll('[data-tpl-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tpl = (state.templates || []).find((t) => t.id === btn.getAttribute('data-tpl-id'));
        if (tpl) applyTemplate(tpl, state);
      });
    });

    // Bind copy last
    container.querySelectorAll('[data-copy-tag]').forEach((btn) => {
      btn.addEventListener('click', () => copyLastByTag(btn.getAttribute('data-copy-tag'), state));
    });

    // Bind draft inputs
    container.querySelector('#log-date').addEventListener('change', (e) => { draft.date = e.target.value; });
    container.querySelector('#log-title').addEventListener('input', (e) => { draft.title = e.target.value; });
    container.querySelector('#log-min').addEventListener('input', (e) => { draft.durationMinutes = e.target.value; });
    container.querySelector('#log-kcal').addEventListener('input', (e) => { draft.calories = e.target.value; });
    container.querySelector('#log-hr').addEventListener('input', (e) => { draft.avgHeartRate = e.target.value; });
    container.querySelector('#log-note').addEventListener('input', (e) => { draft.note = e.target.value; });

    container.querySelectorAll('[data-log-tip-style]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        await window.FitLog.Store.setTipStyle(btn.getAttribute('data-log-tip-style'));
      });
    });

    const resetBtn = container.querySelector('#btn-reset-draft');
    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        prepareNew(todayStr());
        window.FitLog.App.render();
      });
    }

    // Exercise steppers & expanders
    container.querySelectorAll('[data-step-dec]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = parseInt(btn.getAttribute('data-step-dec'), 10);
        draft.exercises[idx].sets = Math.max(1, (draft.exercises[idx].sets || 1) - 1);
        window.FitLog.App.render();
      });
    });
    container.querySelectorAll('[data-step-inc]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = parseInt(btn.getAttribute('data-step-inc'), 10);
        draft.exercises[idx].sets = Math.min(20, (draft.exercises[idx].sets || 0) + 1);
        window.FitLog.App.render();
      });
    });
    container.querySelectorAll('[data-expand-ex]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = parseInt(btn.getAttribute('data-expand-ex'), 10);
        expandedIdx = expandedIdx === idx ? null : idx;
        window.FitLog.App.render();
      });
    });
    container.querySelectorAll('[data-ex-field]').forEach((input) => {
      input.addEventListener('input', (e) => {
        const idx = parseInt(input.getAttribute('data-idx'), 10);
        const field = input.getAttribute('data-ex-field');
        if (draft.exercises[idx]) draft.exercises[idx][field] = e.target.value;
      });
    });
    container.querySelectorAll('[data-remove-ex]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = parseInt(btn.getAttribute('data-remove-ex'), 10);
        draft.exercises.splice(idx, 1);
        expandedIdx = null;
        window.FitLog.App.render();
      });
    });

    // Add exercise
    const addInput = container.querySelector('#add-ex-input');
    const doAdd = () => {
      if (addInput.value.trim()) {
        addExerciseByName(addInput.value, state);
      }
    };
    container.querySelector('#btn-add-ex').addEventListener('click', doAdd);
    addInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); doAdd(); }
    });

    container.querySelectorAll('[data-quick-ex]').forEach((btn) => {
      btn.addEventListener('click', () => addExerciseByName(btn.getAttribute('data-quick-ex'), state));
    });

    container.querySelector('#btn-save-workout').addEventListener('click', saveDraft);
  }

  window.FitLog.Views.Logger = {
    render,
    prepareNew,
    prepareEdit,
    addExerciseByName
  };
})();
