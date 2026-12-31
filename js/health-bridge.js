(function () {
  window.FitLog = window.FitLog || {};

  function todayStr() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function normalizeDateKey(raw) {
    if (!raw) return todayStr();
    const m = String(raw).match(/(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
    if (!m) return todayStr();
    return `${m[1]}-${String(m[2]).padStart(2, '0')}-${String(m[3]).padStart(2, '0')}`;
  }

  /**
   * Handle incoming iOS Shortcuts URL parameters on app open:
   * Example:
   *   index.html?action=health&date=2026-12-31&kcal=420&min=55&hr=138&activity=羽毛球
   */
  async function handleIncomingUrlParams() {
    const params = new URLSearchParams(window.location.search);
    const action = params.get('action');
    const kcal = parseInt(params.get('kcal') || params.get('calories') || '', 10) || null;
    const min = parseInt(params.get('min') || params.get('duration') || '', 10) || null;
    const hr = parseInt(params.get('hr') || params.get('heartRate') || '', 10) || null;
    const activity = (params.get('activity') || params.get('sport') || '').trim();

    if (action !== 'health' && !kcal && !min && !hr) return false;

    const date = normalizeDateKey(params.get('date'));
    await window.FitLog.Store.upsertDailyHealth(date, {
      ...(kcal ? { calories: kcal } : {}),
      ...(min ? { durationMinutes: min } : {}),
      ...(hr ? { avgHeartRate: hr } : {}),
      source: 'apple-shortcuts'
    });

    if (activity) {
      const classified = window.FitLog.Exercises.classifySession(activity, []);
      await window.FitLog.Store.upsertSession({
        id: `wk_${date}_aw_${Date.now().toString(36)}`,
        date,
        title: activity,
        type: classified.type,
        primaryCategory: classified.primaryCategory,
        categories: classified.categories,
        tags: classified.tags.length ? classified.tags : [activity],
        exercises: [],
        note: '通过 iOS 快捷指令同步自 Apple Watch',
        durationMinutes: min,
        calories: kcal,
        avgHeartRate: hr
      });
    }

    // Clean query string so refreshing won't duplicate
    try {
      const cleanUrl = window.location.pathname + window.location.hash;
      window.history.replaceState({}, '', cleanUrl);
    } catch (e) {}

    window.FitLog.Views.Calendar.setFocusDate(date);
    const parts = [];
    if (kcal) parts.push(`${kcal} kcal`);
    if (min) parts.push(`${min} min`);
    if (hr) parts.push(`${hr} bpm`);
    window.FitLog.App.toast(`已同步 Apple Watch 数据 (${date}：${parts.join(' · ')})`);
    return true;
  }

  /**
   * Import either our simple daily health JSON or Health Auto Export JSON format
   * Supported shapes:
   * 1) { "2026-12-31": { "calories": 420, "durationMinutes": 55, "avgHeartRate": 138 } }
   * 2) [ { "date": "2026-12-31", "calories": 420, "durationMinutes": 55, "avgHeartRate": 138 } ]
   * 3) Health Auto Export: { "data": { "workouts": [ { "name": "Badminton", "start": "...", "duration": 3300, "activeEnergyBurned": { "qty": 420 } } ] } }
   */
  async function importHealthJsonText(rawText, options = {}) {
    const parsed = JSON.parse(rawText);
    let count = 0;

    // Shape 3: Health Auto Export workouts
    if (parsed && parsed.data && Array.isArray(parsed.data.workouts)) {
      for (const w of parsed.data.workouts) {
        const date = normalizeDateKey(w.start || w.startDate || w.date);
        const kcal = Math.round(
          (w.activeEnergyBurned && w.activeEnergyBurned.qty) ||
          w.activeEnergy ||
          w.calories ||
          0
        ) || null;
        const min = w.duration ? Math.round(w.duration > 300 ? w.duration / 60 : w.duration) : null;
        const hr = Math.round((w.heartRateData && w.heartRateData.avg) || w.avgHeartRate || 0) || null;

        await window.FitLog.Store.upsertDailyHealth(date, {
          ...(kcal ? { calories: kcal } : {}),
          ...(min ? { durationMinutes: min } : {}),
          ...(hr ? { avgHeartRate: hr } : {}),
          source: 'health-auto-export'
        });
        count++;
      }
    } else if (Array.isArray(parsed)) {
      // Shape 2: Array of daily objects
      for (const item of parsed) {
        if (!item || !item.date) continue;
        const date = normalizeDateKey(item.date);
        await window.FitLog.Store.upsertDailyHealth(date, {
          ...(item.calories ? { calories: Math.round(item.calories) } : {}),
          ...(item.durationMinutes ? { durationMinutes: Math.round(item.durationMinutes) } : {}),
          ...(item.avgHeartRate ? { avgHeartRate: Math.round(item.avgHeartRate) } : {}),
          source: item.source || 'json-import'
        });
        count++;
      }
    } else if (parsed && typeof parsed === 'object') {
      // Shape 1: Date-keyed object
      for (const [k, v] of Object.entries(parsed)) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(k) || !v || typeof v !== 'object') continue;
        await window.FitLog.Store.upsertDailyHealth(k, {
          ...(v.calories ? { calories: Math.round(v.calories) } : {}),
          ...(v.durationMinutes ? { durationMinutes: Math.round(v.durationMinutes) } : {}),
          ...(v.avgHeartRate ? { avgHeartRate: Math.round(v.avgHeartRate) } : {}),
          source: v.source || 'json-import'
        });
        count++;
      }
    }

    if (!options.silent && count > 0) {
      window.FitLog.App.toast(`已导入 ${count} 天 Apple Watch 健康数据`);
    }
    return count;
  }

  function getShortcutTemplateUrl() {
    const base = window.location.protocol.startsWith('http')
      ? `${window.location.origin}${window.location.pathname}`
      : 'https://<你的用户名>.github.io/<仓库名>/';
    return `${base}?action=health&date=[当前日期YYYY-MM-DD]&kcal=[活动能量]&min=[锻炼分钟数]&hr=[心率]`;
  }

  window.FitLog.HealthBridge = {
    handleIncomingUrlParams,
    importHealthJsonText,
    getShortcutTemplateUrl
  };
})();
