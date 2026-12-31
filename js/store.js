(function () {
  window.FitLog = window.FitLog || {};

  const DB_NAME = 'fitlog_local_db';
  const DB_VERSION = 1;
  const STORE_NAME = 'kv';
  const STATE_KEY = 'fitlog_state_v1';
  const LS_BACKUP_KEY = 'fitlog_state_v1_ls';
  const SYNC_CFG_KEY = 'fitlog_github_cfg_v1';

  function defaultState() {
    return {
      version: 3,
      sessions: [],
      restDays: [],
      milestones: [],
      exerciseTips: {},
      dailyHealth: {}, // { 'YYYY-MM-DD': { calories, durationMinutes, avgHeartRate, source, updatedAt } }
      templates: JSON.parse(JSON.stringify(window.FitLog.Exercises.DEFAULT_TEMPLATES)),
      theme: 'light',
      tipStyle: 'science', // 'science' | 'xie'
      seeded: false,
      userCleared: false,
      updatedAt: new Date().toISOString()
    };
  }

  let _state = defaultState();
  let _dbPromise = null;
  const _listeners = new Set();

  function openDB() {
    if (_dbPromise) return _dbPromise;
    _dbPromise = new Promise((resolve) => {
      if (!window.indexedDB || window.location.protocol === 'file:') {
        resolve(null);
        return;
      }
      let settled = false;
      const done = (val) => {
        if (!settled) {
          settled = true;
          resolve(val);
        }
      };
      const timer = setTimeout(() => done(null), 1200);
      try {
        const req = indexedDB.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(STORE_NAME)) {
            db.createObjectStore(STORE_NAME);
          }
        };
        req.onsuccess = () => { clearTimeout(timer); done(req.result); };
        req.onerror = () => { clearTimeout(timer); done(null); };
        req.onblocked = () => { clearTimeout(timer); done(null); };
      } catch (e) {
        clearTimeout(timer);
        done(null);
      }
    });
    return _dbPromise;
  }

  async function idbGet(key) {
    const db = await openDB();
    if (!db) return null;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).get(key);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => resolve(null);
      } catch (e) {
        resolve(null);
      }
    });
  }

  async function idbSet(key, val) {
    const db = await openDB();
    if (!db) return false;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).put(val, key);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      } catch (e) {
        resolve(false);
      }
    });
  }

  function migrateSessions(sessions) {
    return (sessions || []).map((s) => {
      const info = window.FitLog.Exercises.classifySession(s.title, s.exercises);
      return {
        ...s,
        type: info.type,
        primaryCategory: info.primaryCategory,
        categories: info.categories,
        tags: (s.tags && s.tags.length) ? s.tags : info.tags
      };
    });
  }

  function upgradeExerciseTips(existingTips) {
    const auth = window.FitLog.Exercises.AUTHORITATIVE_TIPS || {};
    const next = { ...auth, ...(existingTips || {}) };
    // Upgrade legacy raw note fragments from v1/v2 with scientifically refined cues
    const legacyNoise = [
      '哑铃单侧朝前提起', '蝴蝶机夹胸', '高位下拉', '倒蹬机', '俯卧腿弯举',
      '坐姿髋外展', '划船', '坐姿划船', '深蹲', '绳索面拉', '小腿训练',
      '反手高位下拉', '蝴蝶机反向飞鸟'
    ];
    for (const k of legacyNoise) {
      if (auth[k]) next[k] = auth[k];
      else delete next[k];
    }
    return next;
  }

  async function load() {
    let loaded = await idbGet(STATE_KEY);
    if (!loaded) {
      try {
        const raw = localStorage.getItem(LS_BACKUP_KEY);
        if (raw) loaded = JSON.parse(raw);
      } catch (e) {
        loaded = null;
      }
    }

    const base = defaultState();
    let needsSave = false;

    if (loaded && typeof loaded === 'object') {
      _state = {
        ...base,
        ...loaded,
        exerciseTips: { ...base.exerciseTips, ...(loaded.exerciseTips || {}) },
        dailyHealth: { ...(loaded.dailyHealth || {}) },
        templates: (loaded.templates && loaded.templates.length) ? loaded.templates : base.templates
      };
      if ((_state.version || 1) < 2) {
        _state.sessions = migrateSessions(_state.sessions);
        needsSave = true;
      }
      if ((_state.version || 1) < 3) {
        _state.exerciseTips = upgradeExerciseTips(_state.exerciseTips);
        _state.version = 3;
        needsSave = true;
      }
    } else {
      _state = base;
    }

    // Initialize from pre-compiled repository JSON only once on a brand-new browser (zero runtime parsing)
    if (_state.sessions.length === 0 && !_state.userCleared) {
      let seed = window.FitLog.INITIAL_DATA || null;
      if (!seed && window.location.protocol !== 'file:') {
        try {
          const resp = await fetch('./data/fitlog.json');
          if (resp.ok) seed = await resp.json();
        } catch (e) {}
      }
      if (seed && Array.isArray(seed.sessions)) {
        _state.sessions = migrateSessions(seed.sessions);
        _state.restDays = seed.restDays || [];
        _state.milestones = seed.milestones || [];
        _state.exerciseTips = upgradeExerciseTips(seed.exerciseTips);
        if (seed.dailyHealth) _state.dailyHealth = { ...seed.dailyHealth };
        if (seed.templates && seed.templates.length) _state.templates = seed.templates;
        _state.seeded = true;
        _state.version = 3;
        needsSave = true;
      }
    }

    if (needsSave) {
      await save({ skipCloudSync: true });
    } else {
      notify();
    }
    return _state;
  }

  async function save(options = {}) {
    _state.updatedAt = new Date().toISOString();
    try {
      localStorage.setItem(LS_BACKUP_KEY, JSON.stringify(_state));
    } catch (e) {
      // Ignore quota errors on localStorage fallback
    }
    await idbSet(STATE_KEY, _state);
    notify();

    if (!options.skipCloudSync && window.FitLog.GitHubSync) {
      window.FitLog.GitHubSync.scheduleAutoPush();
    }
  }

  function getState() {
    return _state;
  }

  function subscribe(fn) {
    _listeners.add(fn);
    return () => _listeners.delete(fn);
  }

  function notify() {
    _listeners.forEach((fn) => fn(_state));
  }

  // CRUD helpers
  async function upsertSession(session) {
    const idx = _state.sessions.findIndex((s) => s.id === session.id);
    const next = { ...session, updatedAt: new Date().toISOString() };
    if (idx >= 0) {
      _state.sessions[idx] = next;
    } else {
      _state.sessions.push(next);
    }
    // Automatically capture new exercise tips into library
    for (const ex of (next.exercises || [])) {
      if (ex.tip && ex.canonicalName) {
        _state.exerciseTips[ex.canonicalName] = ex.tip;
      }
    }
    _state.sessions.sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
    await save();
    return next;
  }

  async function deleteSession(id) {
    _state.sessions = _state.sessions.filter((s) => s.id !== id);
    await save();
  }

  async function upsertDailyHealth(date, metrics) {
    const prev = _state.dailyHealth[date] || {};
    _state.dailyHealth[date] = {
      ...prev,
      ...metrics,
      updatedAt: new Date().toISOString()
    };
    await save();
  }

  async function setExerciseTip(canonicalName, tip) {
    if (!canonicalName) return;
    if (tip && tip.trim()) {
      _state.exerciseTips[canonicalName] = tip.trim();
    } else {
      delete _state.exerciseTips[canonicalName];
    }
    await save();
  }

  async function setTheme(theme) {
    _state.theme = theme;
    await save({ skipCloudSync: true });
  }

  async function setTipStyle(style) {
    _state.tipStyle = style === 'xie' ? 'xie' : 'science';
    await save({ skipCloudSync: true });
  }

  async function importParsed(parsed, mode = 'merge') {
    if (mode === 'replace') {
      _state.sessions = parsed.sessions || [];
      _state.restDays = parsed.restDays || [];
      _state.milestones = parsed.milestones || [];
      _state.exerciseTips = { ...(parsed.exerciseTips || {}) };
    } else {
      // Smart merge by id / date+title signature
      const existingSig = new Map();
      for (const s of _state.sessions) {
        existingSig.set(`${s.date}|${s.title}`, s.id);
      }
      for (const s of (parsed.sessions || [])) {
        const sig = `${s.date}|${s.title}`;
        if (existingSig.has(sig)) {
          const oldId = existingSig.get(sig);
          const idx = _state.sessions.findIndex((x) => x.id === oldId);
          if (idx >= 0) _state.sessions[idx] = { ...s, id: oldId };
        } else {
          _state.sessions.push(s);
          existingSig.set(sig, s.id);
        }
      }

      const restMap = new Map(_state.restDays.map((r) => [`${r.date}|${r.endDate}`, r]));
      for (const r of (parsed.restDays || [])) {
        restMap.set(`${r.date}|${r.endDate}`, r);
      }
      _state.restDays = Array.from(restMap.values());

      const msMap = new Map(_state.milestones.map((m) => [`${m.date}|${m.title}|${m.content}`, m]));
      for (const m of (parsed.milestones || [])) {
        msMap.set(`${m.date}|${m.title}|${m.content}`, m);
      }
      _state.milestones = Array.from(msMap.values());

      _state.exerciseTips = {
        ...(parsed.exerciseTips || {}),
        ..._state.exerciseTips
      };
    }

    _state.sessions.sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
    await save();
  }

  // Merge remote cloud payload with local state without losing records
  async function mergeRemoteState(remote) {
    if (!remote || typeof remote !== 'object') return;

    const sessionMap = new Map(_state.sessions.map((s) => [s.id, s]));
    for (const rs of (remote.sessions || [])) {
      const local = sessionMap.get(rs.id);
      if (!local || (rs.updatedAt && (!local.updatedAt || rs.updatedAt > local.updatedAt))) {
        sessionMap.set(rs.id, rs);
      }
    }
    _state.sessions = Array.from(sessionMap.values()).sort(
      (a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id)
    );

    const restMap = new Map(_state.restDays.map((r) => [r.id, r]));
    for (const rr of (remote.restDays || [])) restMap.set(rr.id, rr);
    _state.restDays = Array.from(restMap.values());

    const msMap = new Map(_state.milestones.map((m) => [m.id, m]));
    for (const rm of (remote.milestones || [])) msMap.set(rm.id, rm);
    _state.milestones = Array.from(msMap.values());

    _state.exerciseTips = { ...(remote.exerciseTips || {}), ..._state.exerciseTips };
    _state.dailyHealth = { ...(remote.dailyHealth || {}), ..._state.dailyHealth };

    if (remote.templates && remote.templates.length) {
      _state.templates = remote.templates;
    }

    await save({ skipCloudSync: true });
  }

  async function clearAllData() {
    const keepTheme = _state.theme;
    _state = defaultState();
    _state.theme = keepTheme;
    _state.userCleared = true;
    await save({ skipCloudSync: true });
  }

  function getNextSwimCount() {
    let maxNum = 0;
    let swimSessions = 0;
    for (const s of _state.sessions) {
      if (s.swimNumber && s.swimNumber > maxNum) maxNum = s.swimNumber;
      const isSwim = /游泳/.test(s.title) || (s.tags || []).includes('游泳') ||
        (s.exercises || []).some((e) => /游泳/.test(e.rawName || ''));
      if (isSwim) swimSessions += 1;
    }
    return Math.max(maxNum, swimSessions) + 1;
  }

  function getStorageFootprint() {
    const jsonStr = JSON.stringify(_state);
    const bytes = new Blob([jsonStr]).size;
    return {
      bytes,
      kb: (bytes / 1024).toFixed(1)
    };
  }

  function detectDefaultRepo() {
    try {
      const host = window.location.hostname || '';
      const pathParts = (window.location.pathname || '').split('/').filter(Boolean);
      if (host.endsWith('.github.io')) {
        const owner = host.replace(/\.github\.io$/i, '');
        const repo = pathParts[0] || `${owner}.github.io`;
        if (owner && repo) return `${owner}/${repo}`;
      }
    } catch (e) {}
    return 'shyichen/fitlog';
  }

  function getGitHubConfig() {
    const defaults = {
      repo: detectDefaultRepo(),
      branch: 'main',
      path: 'data/fitlog.json',
      healthPath: 'data/apple-health.json',
      token: '',
      autoSync: true,
      mirrorMarkdown: true
    };
    try {
      const raw = localStorage.getItem(SYNC_CFG_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          ...defaults,
          ...parsed,
          repo: (parsed.repo && parsed.repo.trim()) ? parsed.repo.trim() : defaults.repo
        };
      }
    } catch (e) {}
    return defaults;
  }

  function saveGitHubConfig(cfg) {
    localStorage.setItem(SYNC_CFG_KEY, JSON.stringify(cfg));
  }

  function exportToMarkdown(state) {
    const sObj = state || _state;
    const sessions = [...(sObj.sessions || [])].sort((a, b) => a.date.localeCompare(b.date));
    const lines = ['# N次启动 · 运动日志导出', ''];
    let lastYear = '';

    for (const s of sessions) {
      const yr = s.date.slice(0, 4);
      if (yr !== lastYear) {
        lines.push(`# ==${yr}==`);
        lastYear = yr;
      }
      const mdDate = `${parseInt(s.date.slice(5, 7), 10)}.${parseInt(s.date.slice(8, 10), 10)}`;
      const extraMeta = [];
      if (s.durationMinutes) extraMeta.push(`${s.durationMinutes}min`);
      if (s.calories) extraMeta.push(`${s.calories}kcal`);
      if (s.avgHeartRate) extraMeta.push(`HR ${s.avgHeartRate}`);
      const metaSuffix = extraMeta.length ? ` （${extraMeta.join(' / ')}）` : '';

      lines.push(`### ==${mdDate}-${s.title}==${metaSuffix}`);
      for (const ex of (s.exercises || [])) {
        if (ex.isWarmup) {
          lines.push(ex.rawName);
          continue;
        }
        let row = ex.rawName || ex.canonicalName;
        if (ex.sets && ex.group !== '有氧') row += `${ex.sets}`;
        if (ex.reps) row += `（${ex.reps}）`;
        if (ex.weight) row += ` ${ex.weight}`;
        if (ex.tip) row += `（tip: ${ex.tip}）`;
        if (ex.skipped) row += ' ❌';
        lines.push(row);
      }
      if (s.note) lines.push(`感受：${s.note}`);
      lines.push('');
    }
    return lines.join('\n');
  }

  window.FitLog.Store = {
    load,
    save,
    getState,
    subscribe,
    upsertSession,
    deleteSession,
    upsertDailyHealth,
    setExerciseTip,
    setTheme,
    setTipStyle,
    importParsed,
    mergeRemoteState,
    clearAllData,
    getNextSwimCount,
    getStorageFootprint,
    getGitHubConfig,
    saveGitHubConfig,
    exportToMarkdown
  };
})();
