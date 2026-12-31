(function () {
  window.FitLog = window.FitLog || {};

  let currentTab = 'calendar';
  const tabTitles = {
    calendar: 'N次启动',
    logger: '快速记录',
    stats: '训练统计',
    settings: '云同步与设置'
  };

  function applyTheme(theme) {
    const isDark = theme === 'dark';
    document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
    const meta = document.getElementById('meta-theme-color');
    if (meta) meta.setAttribute('content', isDark ? '#0B0D10' : '#FAFAFA');
  }

  function updateSyncPill(status, text) {
    const dot = document.getElementById('sync-dot');
    const label = document.getElementById('sync-label');
    if (dot) {
      dot.className = 'sync-dot';
      if (status === 'synced') dot.classList.add('synced');
      else if (status === 'syncing') dot.classList.add('syncing');
      else if (status === 'error') dot.classList.add('error');
    }
    if (label) label.textContent = text || '本地';
  }

  function toast(message) {
    const root = document.getElementById('toast-root');
    if (!root) return;
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = message;
    root.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transition = 'opacity 0.2s ease';
      setTimeout(() => el.remove(), 220);
    }, 2400);
  }

  function openModal(innerHtml, onMount) {
    const root = document.getElementById('modal-root');
    if (!root) return;
    root.innerHTML = `<div class="modal-sheet" role="dialog" aria-modal="true">${innerHtml}</div>`;
    root.classList.remove('hidden');
    root.setAttribute('aria-hidden', 'false');

    const close = () => closeModal();
    root.onclick = (e) => {
      if (e.target === root) close();
    };
    root.querySelectorAll('[data-close-modal]').forEach((btn) => btn.addEventListener('click', close));
    if (onMount) onMount(root.querySelector('.modal-sheet'));
  }

  function closeModal() {
    const root = document.getElementById('modal-root');
    if (!root) return;
    root.classList.add('hidden');
    root.setAttribute('aria-hidden', 'true');
    root.innerHTML = '';
  }

  function switchTab(tab) {
    currentTab = tab;
    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-tab') === tab);
    });
    const titleEl = document.getElementById('header-title');
    if (titleEl) titleEl.textContent = tabTitles[tab] || 'N次启动';
    render();
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  function render() {
    const main = document.getElementById('main-content');
    if (!main) return;
    const state = window.FitLog.Store.getState();
    applyTheme(state.theme);

    if (currentTab === 'calendar') {
      window.FitLog.Views.Calendar.render(main, state);
    } else if (currentTab === 'logger') {
      window.FitLog.Views.Logger.render(main, state);
    } else if (currentTab === 'stats') {
      window.FitLog.Views.Stats.render(main, state);
    } else if (currentTab === 'settings') {
      window.FitLog.Views.Settings.render(main, state);
    }
  }

  function registerServiceWorker() {
    if ('serviceWorker' in navigator && (window.location.protocol === 'https:' || window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
  }

  async function init() {
    const state = await window.FitLog.Store.load();
    applyTheme(state.theme);
    window.FitLog.GitHubSync.initStatus();

    // Auto-focus latest workout date if user already has data
    if (state.sessions && state.sessions.length > 0) {
      window.FitLog.Views.Calendar.setFocusDate(state.sessions[state.sessions.length - 1].date);
    }

    // Subscribe to store updates
    window.FitLog.Store.subscribe(() => render());

    // Bind navigation
    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.getAttribute('data-tab')));
    });

    // Theme toggle
    document.getElementById('btn-theme-toggle').addEventListener('click', async () => {
      const next = window.FitLog.Store.getState().theme === 'dark' ? 'light' : 'dark';
      await window.FitLog.Store.setTheme(next);
      toast(next === 'dark' ? '已切换深色模式' : '已切换极简浅色');
    });

    // Topbar sync pill
    document.getElementById('btn-sync-pill').addEventListener('click', async () => {
      const cfg = window.FitLog.Store.getGitHubConfig();
      if (window.FitLog.GitHubSync.isConfigured(cfg)) {
        await window.FitLog.GitHubSync.syncNow();
      } else {
        switchTab('settings');
      }
    });

    // Handle incoming Apple Watch Shortcuts URL params
    await window.FitLog.HealthBridge.handleIncomingUrlParams();

    // Background pull if GitHub sync is configured
    const cfg = window.FitLog.Store.getGitHubConfig();
    if (window.FitLog.GitHubSync.isConfigured(cfg) && cfg.autoSync) {
      window.FitLog.GitHubSync.syncNow({ silent: true });
    }

    registerServiceWorker();
    render();
  }

  window.FitLog.App = {
    init,
    render,
    switchTab,
    toast,
    openModal,
    closeModal,
    updateSyncPill
  };

  document.addEventListener('DOMContentLoaded', init);
})();
