(function () {
  window.FitLog = window.FitLog || {};
  window.FitLog.Views = window.FitLog.Views || {};

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function downloadFile(filename, content, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function render(container, state) {
    const cfg = window.FitLog.Store.getGitHubConfig();
    const syncState = window.FitLog.GitHubSync.getStatus();
    const footprint = window.FitLog.Store.getStorageFootprint();
    const shortcutUrl = window.FitLog.HealthBridge.getShortcutTemplateUrl();

    container.innerHTML = `
      <div class="stack">
        <!-- 1. GitHub Private Repo Sync -->
        <section class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">GitHub 私有仓库云同步</h2>
              <span class="card-sub">零后端免费同步 · 数据纯文本归你自己 · 自带 Git 版本历史</span>
            </div>
            <span class="badge ${syncState.status === 'synced' ? 'badge-badminton' : (syncState.status === 'error' ? 'badge-warm' : 'badge-neutral')}">
              ${escapeHtml(syncState.text)}${syncState.lastSyncAt ? ` ${syncState.lastSyncAt}` : ''}
            </span>
          </div>

          <div class="field">
            <label class="field-label">GitHub 仓库（已自动识别，无需手填）</label>
            <input type="text" class="input" id="gh-repo" placeholder="例如 shyichen/fitlog" value="${escapeHtml(cfg.repo)}" />
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:10px;">
            <div class="field" style="margin:0;">
              <label class="field-label">分支名</label>
              <input type="text" class="input" id="gh-branch" value="${escapeHtml(cfg.branch || 'main')}" />
            </div>
            <div class="field" style="margin:0;">
              <label class="field-label">数据文件路径</label>
              <input type="text" class="input" id="gh-path" value="${escapeHtml(cfg.path || 'data/fitlog.json')}" />
            </div>
          </div>
          <div class="field" style="margin-top:10px;">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
              <label class="field-label">同步 Token（每台设备仅需粘贴一次）</label>
              <a class="btn btn-secondary btn-sm" style="text-decoration:none;" target="_blank" rel="noopener" href="https://github.com/settings/personal-access-tokens/new?name=FitLog-Sync&description=FitLog+Workout+Sync">一键去 GitHub 生成 →</a>
            </div>
            <input type="password" class="input" id="gh-token" placeholder="粘贴 github_pat_... 后点下方立即双向同步" value="${escapeHtml(cfg.token)}" autocomplete="off" />
            <span class="card-sub">生成时只需：选择本仓库 → Permissions 里的 Contents 改为 Read and write → Generate。Token 仅存本机浏览器，不进公开仓库以防被 GitHub 自动吊销。</span>
          </div>

          <div style="display:flex;flex-direction:column;gap:8px;margin-top:12px;font-size:13.5px;">
            <label style="display:flex;align-items:center;gap:8px;cursor:pointer;">
              <input type="checkbox" id="gh-auto" ${cfg.autoSync ? 'checked' : ''} />
              <span>每次保存训练后自动后台静默同步</span>
            </label>
            <label style="display:flex;align-items:center;gap:8px;cursor:pointer;">
              <input type="checkbox" id="gh-mirror" ${cfg.mirrorMarkdown ? 'checked' : ''} />
              <span>同步时顺便生成可读的 Markdown 备份（data/fitlog.md）</span>
            </label>
          </div>

          <div style="display:flex;gap:8px;margin-top:14px;">
            <button type="button" class="btn btn-secondary" id="btn-save-gh">保存配置</button>
            <button type="button" class="btn btn-primary" id="btn-sync-gh" style="flex:1;">立即双向同步</button>
          </div>
        </section>

        <!-- 2. Apple Watch / iOS Shortcuts Integration -->
        <section class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Apple Watch 热量与时长联动</h2>
              <span class="card-sub">通过 iOS 快捷指令或 Health Auto Export JSON 自动同步</span>
            </div>
            <span class="badge badge-warm">iOS Shortcuts</span>
          </div>

          <p class="secondary" style="font-size:13px;margin:0 0 8px;">
            在 iPhone「快捷指令」里读取今天的<strong>活动能量（kcal）</strong>和<strong>锻炼分钟数</strong>，然后添加「打开 URL」步骤指向下方链接，点一下即可把 Apple Watch 数据自动写入当天记录：
          </p>
          <div class="code-box" id="shortcut-url-box">${escapeHtml(shortcutUrl)}</div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px;">
            <button type="button" class="btn btn-secondary btn-sm" id="btn-copy-shortcut">复制快捷指令模板链接</button>
            <button type="button" class="btn btn-secondary btn-sm" id="btn-test-aw">模拟测试写入一条 Watch 数据</button>
            <label class="btn btn-secondary btn-sm" style="cursor:pointer;">
              导入健康 JSON
              <input type="file" accept=".json,application/json" id="file-health-json" class="hidden" />
            </label>
          </div>
        </section>

        <!-- 3. Storage Footprint & Data Export -->
        <section class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">数据导出与本地缓存占用</h2>
              <span class="card-sub">纯本地数据体积实时监控，数据永远归你自己</span>
            </div>
          </div>
          <div class="health-strip" style="margin-bottom:12px;">
            <span class="health-pill">当前记录体积 <strong>${footprint.kb} KB</strong></span>
            <span class="health-pill">训练场次 <strong>${(state.sessions || []).length} 场</strong></span>
            <span class="health-pill">主题模式 <strong>${state.theme === 'dark' ? '深色' : '极简浅色'}</strong></span>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" class="btn btn-secondary btn-sm" id="btn-export-json">导出 JSON 备份</button>
            <button type="button" class="btn btn-secondary btn-sm" id="btn-export-md">导出 Markdown 备份</button>
            <button type="button" class="btn btn-danger btn-sm" id="btn-clear-data">清空本地数据</button>
          </div>
        </section>
      </div>
    `;

    // Bind GitHub config events
    const readGhForm = () => ({
      repo: container.querySelector('#gh-repo').value.trim(),
      branch: container.querySelector('#gh-branch').value.trim() || 'main',
      path: container.querySelector('#gh-path').value.trim() || 'data/fitlog.json',
      healthPath: 'data/apple-health.json',
      token: container.querySelector('#gh-token').value.trim(),
      autoSync: container.querySelector('#gh-auto').checked,
      mirrorMarkdown: container.querySelector('#gh-mirror').checked
    });

    container.querySelector('#btn-save-gh').addEventListener('click', () => {
      window.FitLog.Store.saveGitHubConfig(readGhForm());
      window.FitLog.GitHubSync.initStatus();
      window.FitLog.App.toast('GitHub 同步配置已保存到本地');
      window.FitLog.App.render();
    });

    container.querySelector('#btn-sync-gh').addEventListener('click', async () => {
      window.FitLog.Store.saveGitHubConfig(readGhForm());
      await window.FitLog.GitHubSync.syncNow();
      window.FitLog.App.render();
    });

    // Bind Apple Watch Shortcuts helpers
    container.querySelector('#btn-copy-shortcut').addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(shortcutUrl);
        window.FitLog.App.toast('已复制快捷指令模板链接');
      } catch (e) {
        window.FitLog.App.toast('请手动长按上方代码框复制');
      }
    });

    container.querySelector('#btn-test-aw').addEventListener('click', async () => {
      const today = new Date().toISOString().slice(0, 10);
      await window.FitLog.Store.upsertDailyHealth(today, {
        calories: 435,
        durationMinutes: 58,
        avgHeartRate: 141,
        source: 'apple-shortcuts'
      });
      window.FitLog.Views.Calendar.setFocusDate(today);
      window.FitLog.App.toast('已写入今日测试数据：435 kcal · 58 min · 141 bpm');
      window.FitLog.App.switchTab('calendar');
    });

    container.querySelector('#file-health-json').addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = async () => {
        try {
          const n = await window.FitLog.HealthBridge.importHealthJsonText(String(reader.result || ''));
          if (n === 0) window.FitLog.App.toast('未在 JSON 中识别到日期/热量字段');
        } catch (err) {
          window.FitLog.App.toast(`JSON 解析失败：${err.message}`);
        }
      };
      reader.readAsText(file, 'utf-8');
    });

    // Export & Clear
    container.querySelector('#btn-export-json').addEventListener('click', () => {
      const dateTag = new Date().toISOString().slice(0, 10);
      downloadFile(`fitlog-backup-${dateTag}.json`, JSON.stringify(state, null, 2), 'application/json');
      window.FitLog.App.toast('已导出 JSON 备份');
    });

    container.querySelector('#btn-export-md').addEventListener('click', () => {
      const dateTag = new Date().toISOString().slice(0, 10);
      const md = window.FitLog.Store.exportToMarkdown(state);
      downloadFile(`N次启动-导出-${dateTag}.md`, md, 'text/markdown;charset=utf-8');
      window.FitLog.App.toast('已导出 Markdown 备份');
    });

    container.querySelector('#btn-clear-data').addEventListener('click', async () => {
      if (confirm('确定清空当前浏览器里的全部本地训练记录吗？（不会删除 GitHub 仓库里的数据）')) {
        await window.FitLog.Store.clearAllData();
        window.FitLog.App.toast('已清空本地数据');
      }
    });
  }

  window.FitLog.Views.Settings = { render };
})();
