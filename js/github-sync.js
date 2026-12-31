(function () {
  window.FitLog = window.FitLog || {};

  let _status = 'local'; // local | syncing | synced | error
  let _statusText = '本地';
  let _lastSyncAt = '';
  let _autoPushTimer = null;

  function setStatus(status, text) {
    _status = status;
    _statusText = text;
    if (window.FitLog.App && window.FitLog.App.updateSyncPill) {
      window.FitLog.App.updateSyncPill(status, text);
    }
  }

  function getStatus() {
    return { status: _status, text: _statusText, lastSyncAt: _lastSyncAt };
  }

  // UTF-8 safe Base64 helpers for GitHub Contents API
  function encodeBase64(str) {
    const bytes = new TextEncoder().encode(str);
    let binary = '';
    const chunkSize = 0x8000;
    for (let i = 0; i < bytes.length; i += chunkSize) {
      binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunkSize));
    }
    return btoa(binary);
  }

  function decodeBase64(b64) {
    const clean = (b64 || '').replace(/\s+/g, '');
    const binary = atob(clean);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder('utf-8').decode(bytes);
  }

  function isConfigured(cfg) {
    return Boolean(cfg && cfg.repo && cfg.repo.includes('/') && cfg.token && cfg.path);
  }

  async function githubRequest(url, token, options = {}) {
    const resp = await fetch(url, {
      ...options,
      headers: {
        'Accept': 'application/vnd.github+json',
        'Authorization': `Bearer ${token}`,
        'X-GitHub-Api-Version': '2022-11-28',
        ...(options.headers || {})
      }
    });
    return resp;
  }

  async function fetchFile(cfg, filePath) {
    const url = `https://api.github.com/repos/${cfg.repo}/contents/${encodeURIComponent(filePath).replace(/%2F/g, '/')}?ref=${encodeURIComponent(cfg.branch || 'main')}`;
    const resp = await githubRequest(url, cfg.token, { method: 'GET' });
    if (resp.status === 404) return { exists: false, sha: null, content: null };
    if (!resp.ok) {
      const errData = await resp.json().catch(() => ({}));
      throw new Error(errData.message || `GitHub HTTP ${resp.status}`);
    }
    const data = await resp.json();
    return {
      exists: true,
      sha: data.sha,
      content: decodeBase64(data.content)
    };
  }

  async function putFile(cfg, filePath, contentText, sha, message) {
    const url = `https://api.github.com/repos/${cfg.repo}/contents/${encodeURIComponent(filePath).replace(/%2F/g, '/')}`;
    const body = {
      message,
      content: encodeBase64(contentText),
      branch: cfg.branch || 'main'
    };
    if (sha) body.sha = sha;

    const resp = await githubRequest(url, cfg.token, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    if (!resp.ok) {
      const errData = await resp.json().catch(() => ({}));
      throw new Error(errData.message || `GitHub PUT HTTP ${resp.status}`);
    }
    return resp.json();
  }

  async function syncNow(options = {}) {
    const cfg = window.FitLog.Store.getGitHubConfig();
    if (!isConfigured(cfg)) {
      setStatus('local', '本地');
      if (!options.silent) {
        window.FitLog.App.toast('请先在「同步」页填写 GitHub 仓库与 Token');
      }
      return { ok: false, reason: 'unconfigured' };
    }

    setStatus('syncing', '同步中');
    try {
      // 1. Fetch remote state JSON if it exists, merge with local so neither side loses entries
      const remoteFile = await fetchFile(cfg, cfg.path);
      if (remoteFile.exists && remoteFile.content) {
        try {
          const remoteJson = JSON.parse(remoteFile.content);
          await window.FitLog.Store.mergeRemoteState(remoteJson);
        } catch (parseErr) {
          console.warn('Remote JSON parse warning:', parseErr);
        }
      }

      // 2. Optionally pull Apple Watch health JSON from the same repo (e.g. written by iOS Shortcuts)
      if (cfg.healthPath) {
        try {
          const healthFile = await fetchFile(cfg, cfg.healthPath);
          if (healthFile.exists && healthFile.content && window.FitLog.HealthBridge) {
            await window.FitLog.HealthBridge.importHealthJsonText(healthFile.content, { silent: true });
          }
        } catch (e) {
          // Optional file; ignore missing/network hiccups
        }
      }

      // 3. Push merged state back to GitHub private repo
      const mergedState = window.FitLog.Store.getState();
      const jsonOut = JSON.stringify(mergedState, null, 2);
      const stamp = new Date().toISOString().slice(0, 16).replace('T', ' ');
      await putFile(cfg, cfg.path, jsonOut, remoteFile.sha, `fitlog sync ${stamp}`);

      // 4. Optional human-readable Markdown mirror backup in repo
      if (cfg.mirrorMarkdown && window.FitLog.Store && window.FitLog.Store.exportToMarkdown) {
        try {
          const mdPath = cfg.path.replace(/\.json$/i, '.md');
          const finalMdPath = mdPath === cfg.path ? 'data/workout-backup.md' : mdPath;
          const existingMd = await fetchFile(cfg, finalMdPath);
          const mdText = window.FitLog.Store.exportToMarkdown(mergedState);
          await putFile(cfg, finalMdPath, mdText, existingMd.sha, `fitlog markdown backup ${stamp}`);
        } catch (e) {
          console.warn('Markdown mirror skipped:', e);
        }
      }

      _lastSyncAt = new Date().toLocaleTimeString('zh-CN', { hour12: false });
      setStatus('synced', '已同步');
      if (!options.silent) {
        window.FitLog.App.toast('已与 GitHub 私有仓库完成双向同步');
      }
      return { ok: true };
    } catch (err) {
      console.error('GitHub sync error:', err);
      setStatus('error', '同步失败');
      if (!options.silent) {
        window.FitLog.App.toast(`同步失败：${err.message}`);
      }
      return { ok: false, error: err.message };
    }
  }

  function scheduleAutoPush() {
    const cfg = window.FitLog.Store.getGitHubConfig();
    if (!isConfigured(cfg) || !cfg.autoSync) return;
    if (_autoPushTimer) clearTimeout(_autoPushTimer);
    _autoPushTimer = setTimeout(() => {
      syncNow({ silent: true });
    }, 1800);
  }

  function initStatus() {
    const cfg = window.FitLog.Store.getGitHubConfig();
    if (isConfigured(cfg)) {
      setStatus('synced', 'GitHub');
    } else {
      setStatus('local', '本地');
    }
  }

  window.FitLog.GitHubSync = {
    syncNow,
    scheduleAutoPush,
    getStatus,
    initStatus,
    isConfigured
  };
})();
