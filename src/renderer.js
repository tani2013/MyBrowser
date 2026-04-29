'use strict';

/* ===== Settings ===== */
let settings = {
  homepage: 'https://www.google.com',
  searchEngine: 'https://www.google.com/search?q=',
  theme: 'dark',
};

async function loadSettings() {
  settings = await window.electronAPI.getSettings();
  applyTheme(settings.theme);
  document.getElementById('setting-homepage').value = settings.homepage;
  document.getElementById('setting-search').value = settings.searchEngine;
  document.querySelectorAll('input[name="theme"]').forEach(r => {
    r.checked = r.value === settings.theme;
  });
}

function applyTheme(theme) {
  if (theme === 'system') {
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    document.documentElement.setAttribute('data-theme', prefersDark ? 'dark' : 'light');
  } else {
    document.documentElement.setAttribute('data-theme', theme);
  }
}

/* ===== Tab Manager ===== */
const tabsContainer = document.getElementById('tabs-container');
const browserContent = document.getElementById('browser-content');
let tabs = [];
let activeTabId = null;
let tabCounter = 0;

function normalizeUrl(input) {
  input = input.trim();
  if (!input) return settings.homepage;
  if (/^(https?|file|ftp):\/\//i.test(input)) return input;
  if (/^localhost(:\d+)?(\/|$)/.test(input)) return 'http://' + input;
  if (/^(\d{1,3}\.){3}\d{1,3}(:\d+)?(\/|$)/.test(input)) return 'http://' + input;
  if (/^[a-zA-Z0-9-]+\.[a-zA-Z]{2,}(\/|$|:)/.test(input)) return 'https://' + input;
  return settings.searchEngine + encodeURIComponent(input);
}

function createNewTab(url) {
  const id = ++tabCounter;
  const isNewTab = !url;
  const resolvedUrl = url ? normalizeUrl(url) : null;

  // Tab button
  const tabEl = document.createElement('div');
  tabEl.className = 'tab';
  tabEl.dataset.tabId = id;
  tabEl.innerHTML = `
    <span class="tab-favicon-placeholder">
      <svg viewBox="0 0 24 24"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 17.93c-3.95-.49-7-3.85-7-7.93 0-.62.08-1.21.21-1.79L9 15v1c0 1.1.9 2 2 2v1.93zm6.9-2.54c-.26-.81-1-1.39-1.9-1.39h-1v-3c0-.55-.45-1-1-1H8v-2h2c.55 0 1-.45 1-1V7h2c1.1 0 2-.9 2-2v-.41c2.93 1.19 5 4.06 5 7.41 0 2.08-.8 3.97-2.1 5.39z"/></svg>
    </span>
    <span class="tab-title">${isNewTab ? 'New Tab' : 'Loading...'}</span>
    <button class="tab-close" title="Close tab">&#10005;</button>
  `;
  tabEl.addEventListener('click', (e) => {
    if (e.target.closest('.tab-close')) return;
    switchToTab(id);
  });
  tabEl.querySelector('.tab-close').addEventListener('click', (e) => {
    e.stopPropagation();
    closeTab(id);
  });
  tabsContainer.appendChild(tabEl);

  let webviewEl = null;
  let newtabEl = null;

  if (isNewTab) {
    newtabEl = document.createElement('div');
    newtabEl.className = 'newtab-container';
    newtabEl.dataset.tabId = id;
    const tmpl = document.getElementById('newtab-template').content.cloneNode(true);
    newtabEl.appendChild(tmpl);
    browserContent.appendChild(newtabEl);

    // New tab search
    const searchInput = newtabEl.querySelector('.newtab-search');
    searchInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        const q = searchInput.value.trim();
        if (q) navigateTab(id, normalizeUrl(q));
      }
    });

    // Shortcut clicks
    newtabEl.querySelectorAll('.shortcut-item').forEach(item => {
      item.addEventListener('click', () => navigateTab(id, item.dataset.url));
    });
  } else {
    webviewEl = document.createElement('webview');
    webviewEl.setAttribute('src', resolvedUrl);
    webviewEl.setAttribute('allowpopups', '');
    webviewEl.setAttribute('webpreferences', 'contextIsolation=yes,nodeIntegration=no');
    webviewEl.dataset.tabId = id;
    browserContent.appendChild(webviewEl);
    setupWebviewListeners(webviewEl, id);
  }

  const tab = { id, tabEl, webviewEl, newtabEl, url: resolvedUrl || 'newtab', title: isNewTab ? 'New Tab' : 'Loading...', favicon: null, isLoading: false, canGoBack: false, canGoForward: false };
  tabs.push(tab);
  switchToTab(id);
  return tab;
}

function setupWebviewListeners(webview, tabId) {
  webview.addEventListener('did-start-loading', () => {
    const tab = getTab(tabId);
    if (!tab) return;
    tab.isLoading = true;
    updateTabUI(tab);
    if (tabId === activeTabId) updateNavbar(tab);
  });

  webview.addEventListener('did-stop-loading', () => {
    const tab = getTab(tabId);
    if (!tab) return;
    tab.isLoading = false;
    tab.canGoBack = webview.canGoBack();
    tab.canGoForward = webview.canGoForward();
    updateTabUI(tab);
    if (tabId === activeTabId) updateNavbar(tab);
  });

  webview.addEventListener('page-title-updated', (e) => {
    const tab = getTab(tabId);
    if (!tab) return;
    tab.title = e.title;
    updateTabUI(tab);
    if (tabId === activeTabId) document.title = e.title + ' - MyBrowser';
  });

  webview.addEventListener('page-favicon-updated', (e) => {
    const tab = getTab(tabId);
    if (!tab) return;
    tab.favicon = e.favicons[0] || null;
    updateTabFavicon(tab);
  });

  webview.addEventListener('did-navigate', (e) => {
    const tab = getTab(tabId);
    if (!tab) return;
    tab.url = e.url;
    tab.canGoBack = webview.canGoBack();
    tab.canGoForward = webview.canGoForward();
    if (tabId === activeTabId) {
      updateAddressBar(tab);
      updateNavButtons(tab);
      updateSecurityIcon(e.url);
      updateBookmarkIcon(e.url);
    }
    if (e.url && e.url !== 'about:blank') {
      window.electronAPI.addHistory({ url: e.url, title: tab.title || e.url });
    }
  });

  webview.addEventListener('did-navigate-in-page', (e) => {
    const tab = getTab(tabId);
    if (!tab) return;
    tab.url = e.url;
    tab.canGoBack = webview.canGoBack();
    tab.canGoForward = webview.canGoForward();
    if (tabId === activeTabId) {
      updateAddressBar(tab);
      updateNavButtons(tab);
      updateBookmarkIcon(e.url);
    }
  });

  webview.addEventListener('new-window', (e) => {
    createNewTab(e.url);
  });

  webview.addEventListener('did-fail-load', (e) => {
    if (e.errorCode === -3) return; // aborted
    const tab = getTab(tabId);
    if (!tab) return;
    tab.isLoading = false;
    updateTabUI(tab);
  });
}

function navigateTab(tabId, url) {
  const tab = getTab(tabId);
  if (!tab) return;
  const resolved = normalizeUrl(url);

  if (tab.newtabEl) {
    // Replace new tab with webview
    tab.newtabEl.remove();
    tab.newtabEl = null;
    const webview = document.createElement('webview');
    webview.setAttribute('src', resolved);
    webview.setAttribute('allowpopups', '');
    webview.setAttribute('webpreferences', 'contextIsolation=yes,nodeIntegration=no');
    webview.dataset.tabId = tabId;
    if (tabId === activeTabId) webview.classList.add('active');
    browserContent.appendChild(webview);
    tab.webviewEl = webview;
    setupWebviewListeners(webview, tabId);
  } else if (tab.webviewEl) {
    tab.webviewEl.setAttribute('src', resolved);
  }
  tab.url = resolved;
  if (tabId === activeTabId) {
    updateAddressBar(tab);
    updateSecurityIcon(resolved);
  }
}

function switchToTab(id) {
  tabs.forEach(t => {
    if (t.webviewEl) t.webviewEl.classList.remove('active');
    if (t.newtabEl) t.newtabEl.classList.remove('active');
    t.tabEl.classList.remove('active');
  });

  const tab = getTab(id);
  if (!tab) return;
  activeTabId = id;
  tab.tabEl.classList.add('active');
  if (tab.webviewEl) tab.webviewEl.classList.add('active');
  if (tab.newtabEl) {
    tab.newtabEl.classList.add('active');
    setTimeout(() => tab.newtabEl?.querySelector('.newtab-search')?.focus(), 50);
  }

  updateNavbar(tab);
  updateSecurityIcon(tab.url);
  updateBookmarkIcon(tab.url);
  document.title = tab.title + ' - MyBrowser';

  if (tab.webviewEl) {
    tab.canGoBack = tab.webviewEl.canGoBack();
    tab.canGoForward = tab.webviewEl.canGoForward();
    updateNavButtons(tab);
  }
}

function closeTab(id) {
  if (tabs.length === 1) {
    // Open a new tab before closing last one
    createNewTab();
  }
  const idx = tabs.findIndex(t => t.id === id);
  const tab = tabs[idx];
  if (!tab) return;

  tab.tabEl.remove();
  tab.webviewEl?.remove();
  tab.newtabEl?.remove();
  tabs.splice(idx, 1);

  if (activeTabId === id) {
    const next = tabs[Math.min(idx, tabs.length - 1)];
    if (next) switchToTab(next.id);
  }
}

function getTab(id) { return tabs.find(t => t.id === id) || null; }
function getActiveTab() { return getTab(activeTabId); }

function updateTabUI(tab) {
  const titleEl = tab.tabEl.querySelector('.tab-title');
  if (titleEl) titleEl.textContent = tab.title;

  const faviconPlaceholder = tab.tabEl.querySelector('.tab-favicon-placeholder');
  const faviconImg = tab.tabEl.querySelector('.tab-favicon');

  if (tab.isLoading) {
    if (faviconImg) faviconImg.remove();
    if (faviconPlaceholder) {
      faviconPlaceholder.innerHTML = '<div class="tab-loading"></div>';
    }
  } else {
    updateTabFavicon(tab);
  }
}

function updateTabFavicon(tab) {
  const faviconPlaceholder = tab.tabEl.querySelector('.tab-favicon-placeholder');
  if (tab.favicon) {
    if (faviconPlaceholder) {
      faviconPlaceholder.outerHTML = `<img class="tab-favicon" src="${tab.favicon}" alt="" />`;
    } else {
      const img = tab.tabEl.querySelector('.tab-favicon');
      if (img) img.src = tab.favicon;
    }
  } else {
    const img = tab.tabEl.querySelector('.tab-favicon');
    if (img) {
      img.outerHTML = `<span class="tab-favicon-placeholder">
        <svg viewBox="0 0 24 24"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 17.93c-3.95-.49-7-3.85-7-7.93 0-.62.08-1.21.21-1.79L9 15v1c0 1.1.9 2 2 2v1.93zm6.9-2.54c-.26-.81-1-1.39-1.9-1.39h-1v-3c0-.55-.45-1-1-1H8v-2h2c.55 0 1-.45 1-1V7h2c1.1 0 2-.9 2-2v-.41c2.93 1.19 5 4.06 5 7.41 0 2.08-.8 3.97-2.1 5.39z"/></svg>
      </span>`;
    }
    // If already placeholder, reset it
    const ph = tab.tabEl.querySelector('.tab-favicon-placeholder');
    if (ph && !tab.isLoading) {
      ph.innerHTML = `<svg viewBox="0 0 24 24"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 17.93c-3.95-.49-7-3.85-7-7.93 0-.62.08-1.21.21-1.79L9 15v1c0 1.1.9 2 2 2v1.93zm6.9-2.54c-.26-.81-1-1.39-1.9-1.39h-1v-3c0-.55-.45-1-1-1H8v-2h2c.55 0 1-.45 1-1V7h2c1.1 0 2-.9 2-2v-.41c2.93 1.19 5 4.06 5 7.41 0 2.08-.8 3.97-2.1 5.39z"/></svg>`;
    }
  }
}

/* ===== Navbar ===== */
const addressBar = document.getElementById('address-bar');
const btnBack = document.getElementById('btn-back');
const btnForward = document.getElementById('btn-forward');
const btnRefresh = document.getElementById('btn-refresh');
const btnHome = document.getElementById('btn-home');
const btnBookmarkPage = document.getElementById('btn-bookmark-page');

function updateNavbar(tab) {
  updateAddressBar(tab);
  updateNavButtons(tab);
}

function updateAddressBar(tab) {
  if (tab.url === 'newtab' || !tab.url) {
    addressBar.value = '';
  } else {
    addressBar.value = tab.url;
  }
}

function updateNavButtons(tab) {
  btnBack.disabled = !tab.canGoBack;
  btnForward.disabled = !tab.canGoForward;
}

function updateSecurityIcon(url) {
  const secure = document.getElementById('icon-secure');
  const insecure = document.getElementById('icon-insecure');
  if (!url || url === 'newtab' || url.startsWith('about:')) {
    secure.style.display = 'none';
    insecure.style.display = 'none';
  } else if (url.startsWith('https://')) {
    secure.style.display = '';
    insecure.style.display = 'none';
  } else {
    secure.style.display = 'none';
    insecure.style.display = '';
  }
}

async function updateBookmarkIcon(url) {
  if (!url || url === 'newtab') {
    btnBookmarkPage.classList.remove('bookmarked');
    document.getElementById('bookmark-icon-empty').style.display = '';
    document.getElementById('bookmark-icon-filled').style.display = 'none';
    return;
  }
  const bookmarks = await window.electronAPI.getBookmarks();
  const isBookmarked = bookmarks.some(b => b.url === url);
  btnBookmarkPage.classList.toggle('bookmarked', isBookmarked);
  document.getElementById('bookmark-icon-empty').style.display = isBookmarked ? 'none' : '';
  document.getElementById('bookmark-icon-filled').style.display = isBookmarked ? '' : 'none';
}

// Address bar interactions
addressBar.addEventListener('keydown', async (e) => {
  if (e.key === 'Enter') {
    const tab = getActiveTab();
    if (tab) navigateTab(tab.id, addressBar.value);
    addressBar.blur();
  } else if (e.key === 'Escape') {
    const tab = getActiveTab();
    if (tab) updateAddressBar(tab);
    addressBar.blur();
  }
});

addressBar.addEventListener('focus', () => addressBar.select());
addressBar.addEventListener('click', () => addressBar.select());

btnBack.addEventListener('click', () => {
  const tab = getActiveTab();
  if (tab?.webviewEl?.canGoBack()) tab.webviewEl.goBack();
});

btnForward.addEventListener('click', () => {
  const tab = getActiveTab();
  if (tab?.webviewEl?.canGoForward()) tab.webviewEl.goForward();
});

let refreshMode = 'refresh';
btnRefresh.addEventListener('click', () => {
  const tab = getActiveTab();
  if (!tab) return;
  if (tab.isLoading) {
    tab.webviewEl?.stop();
  } else {
    tab.webviewEl?.reload();
  }
});

btnHome.addEventListener('click', () => {
  const tab = getActiveTab();
  if (tab) navigateTab(tab.id, settings.homepage);
});

btnBookmarkPage.addEventListener('click', async () => {
  const tab = getActiveTab();
  if (!tab || tab.url === 'newtab') return;
  const bookmarks = await window.electronAPI.getBookmarks();
  const existing = bookmarks.find(b => b.url === tab.url);
  if (existing) {
    await window.electronAPI.deleteBookmark(existing.id);
  } else {
    await window.electronAPI.saveBookmark({ url: tab.url, title: tab.title || tab.url, favicon: tab.favicon });
  }
  updateBookmarkIcon(tab.url);
  renderBookmarks();
});

// New tab button
document.getElementById('btn-new-tab').addEventListener('click', () => createNewTab());

// Window controls
document.getElementById('btn-minimize').addEventListener('click', () => window.electronAPI.windowMinimize());
document.getElementById('btn-maximize').addEventListener('click', () => window.electronAPI.windowMaximize());
document.getElementById('btn-close').addEventListener('click', () => window.electronAPI.windowClose());

/* ===== History Sidebar ===== */
const sidebarHistory = document.getElementById('sidebar-history');
let historyData = [];

document.getElementById('btn-history').addEventListener('click', () => toggleSidebar('history'));
document.getElementById('close-history').addEventListener('click', () => closeSidebar('history'));
document.getElementById('btn-clear-history').addEventListener('click', async () => {
  await window.electronAPI.clearHistory();
  historyData = [];
  renderHistory();
});

document.getElementById('history-search').addEventListener('input', (e) => {
  renderHistory(e.target.value);
});

async function openHistorySidebar() {
  historyData = await window.electronAPI.getHistory();
  renderHistory();
}

function renderHistory(filter = '') {
  const list = document.getElementById('history-list');
  const filtered = filter
    ? historyData.filter(h => h.title?.toLowerCase().includes(filter.toLowerCase()) || h.url?.toLowerCase().includes(filter.toLowerCase()))
    : historyData;

  if (filtered.length === 0) {
    list.innerHTML = '<div class="list-empty"><svg viewBox="0 0 24 24"><path d="M13 3a9 9 0 0 0-9 9H1l3.89 3.89.07.14L9 12H6c0-3.87 3.13-7 7-7s7 3.13 7 7-3.13 7-7 7c-1.93 0-3.68-.79-4.94-2.06l-1.42 1.42A8.954 8.954 0 0 0 13 21a9 9 0 0 0 0-18zm-1 5v5l4.28 2.54.72-1.21-3.5-2.08V8H12z"/></svg><span>No history</span></div>';
    return;
  }

  // Group by date
  const groups = {};
  filtered.forEach(h => {
    const d = new Date(h.timestamp);
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(today.getDate() - 1);
    let label;
    if (d.toDateString() === today.toDateString()) label = 'Today';
    else if (d.toDateString() === yesterday.toDateString()) label = 'Yesterday';
    else label = d.toLocaleDateString();
    if (!groups[label]) groups[label] = [];
    groups[label].push(h);
  });

  list.innerHTML = Object.entries(groups).map(([date, items]) => `
    <div class="list-group-header">${date}</div>
    ${items.map(h => `
      <div class="list-item" data-url="${escapeAttr(h.url)}">
        <span class="list-item-icon-placeholder"><svg viewBox="0 0 24 24"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 17.93c-3.95-.49-7-3.85-7-7.93 0-.62.08-1.21.21-1.79L9 15v1c0 1.1.9 2 2 2v1.93zm6.9-2.54c-.26-.81-1-1.39-1.9-1.39h-1v-3c0-.55-.45-1-1-1H8v-2h2c.55 0 1-.45 1-1V7h2c1.1 0 2-.9 2-2v-.41c2.93 1.19 5 4.06 5 7.41 0 2.08-.8 3.97-2.1 5.39z"/></svg></span>
        <div class="list-item-info">
          <div class="list-item-title">${escapeHtml(h.title || h.url)}</div>
          <div class="list-item-url">${escapeHtml(h.url)}</div>
        </div>
        <span class="list-item-date">${new Date(h.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
      </div>
    `).join('')}
  `).join('');

  list.querySelectorAll('.list-item').forEach(item => {
    item.addEventListener('click', () => {
      const url = item.dataset.url;
      if (url) {
        createNewTab(url);
        closeSidebar('history');
      }
    });
  });
}

/* ===== Bookmarks Sidebar ===== */
document.getElementById('btn-bookmarks').addEventListener('click', () => toggleSidebar('bookmarks'));
document.getElementById('close-bookmarks').addEventListener('click', () => closeSidebar('bookmarks'));
document.getElementById('bookmarks-search').addEventListener('input', (e) => renderBookmarks(e.target.value));

async function renderBookmarks(filter = '') {
  const bookmarks = await window.electronAPI.getBookmarks();
  const filtered = filter
    ? bookmarks.filter(b => b.title?.toLowerCase().includes(filter.toLowerCase()) || b.url?.toLowerCase().includes(filter.toLowerCase()))
    : bookmarks;
  const list = document.getElementById('bookmarks-list');

  if (filtered.length === 0) {
    list.innerHTML = '<div class="list-empty"><svg viewBox="0 0 24 24"><path d="M17 3H7c-1.1 0-1.99.9-1.99 2L5 21l7-3 7 3V5c0-1.1-.9-2-2-2z"/></svg><span>No bookmarks yet</span></div>';
    return;
  }

  list.innerHTML = filtered.map(b => `
    <div class="list-item" data-id="${b.id}" data-url="${escapeAttr(b.url)}">
      ${b.favicon
        ? `<img class="list-item-icon" src="${escapeAttr(b.favicon)}" alt="" onerror="this.style.display='none'" />`
        : `<span class="list-item-icon-placeholder"><svg viewBox="0 0 24 24"><path d="M17 3H7c-1.1 0-1.99.9-1.99 2L5 21l7-3 7 3V5c0-1.1-.9-2-2-2zm0 15l-5-2.18L7 18V5h10v13z"/></svg></span>`}
      <div class="list-item-info">
        <div class="list-item-title">${escapeHtml(b.title || b.url)}</div>
        <div class="list-item-url">${escapeHtml(b.url)}</div>
      </div>
      <button class="list-item-delete" data-id="${b.id}" title="Delete">&#10005;</button>
    </div>
  `).join('');

  list.querySelectorAll('.list-item').forEach(item => {
    item.addEventListener('click', (e) => {
      if (e.target.closest('.list-item-delete')) return;
      createNewTab(item.dataset.url);
      closeSidebar('bookmarks');
    });
  });

  list.querySelectorAll('.list-item-delete').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      await window.electronAPI.deleteBookmark(Number(btn.dataset.id));
      await renderBookmarks(document.getElementById('bookmarks-search').value);
      const tab = getActiveTab();
      if (tab) updateBookmarkIcon(tab.url);
    });
  });
}

/* ===== Sidebar helpers ===== */
function toggleSidebar(name) {
  const el = name === 'history' ? sidebarHistory : document.getElementById('sidebar-bookmarks');
  const isOpen = el.classList.contains('open');
  closeSidebar('history');
  closeSidebar('bookmarks');
  if (!isOpen) {
    el.classList.add('open');
    document.body.classList.add('sidebar-open');
    if (name === 'history') openHistorySidebar();
    else renderBookmarks();
  }
}

function closeSidebar(name) {
  const el = name === 'history' ? sidebarHistory : document.getElementById('sidebar-bookmarks');
  el.classList.remove('open');
  const anyOpen = document.querySelector('.sidebar.open');
  if (!anyOpen) document.body.classList.remove('sidebar-open');
}

/* ===== Settings Panel ===== */
document.getElementById('btn-settings').addEventListener('click', () => {
  document.getElementById('settings-overlay').classList.remove('hidden');
});
document.getElementById('close-settings').addEventListener('click', () => {
  document.getElementById('settings-overlay').classList.add('hidden');
});
document.getElementById('settings-overlay').addEventListener('click', (e) => {
  if (e.target === document.getElementById('settings-overlay'))
    document.getElementById('settings-overlay').classList.add('hidden');
});

document.getElementById('btn-save-settings').addEventListener('click', async () => {
  const theme = document.querySelector('input[name="theme"]:checked')?.value || 'dark';
  const homepage = document.getElementById('setting-homepage').value.trim() || 'https://www.google.com';
  const searchEngine = document.getElementById('setting-search').value;
  settings = await window.electronAPI.saveSettings({ theme, homepage, searchEngine });
  applyTheme(theme);
  document.getElementById('settings-overlay').classList.add('hidden');
});

/* ===== Downloads ===== */
const toastsContainer = document.getElementById('download-toasts');
const activeDownloads = new Map();

window.electronAPI.onDownloadProgress((data) => {
  let toast = activeDownloads.get(data.filename);
  if (!toast) {
    toast = document.createElement('div');
    toast.className = 'download-toast';
    toast.innerHTML = `
      <span class="toast-filename">${escapeHtml(data.filename)}</span>
      <span class="toast-progress">0%</span>
      <button class="toast-close">&#10005;</button>
    `;
    toast.querySelector('.toast-close').addEventListener('click', () => {
      toast.remove();
      activeDownloads.delete(data.filename);
    });
    toastsContainer.appendChild(toast);
    activeDownloads.set(data.filename, toast);
  }
  const pct = data.total > 0 ? Math.round((data.received / data.total) * 100) : '...';
  toast.querySelector('.toast-progress').textContent = `${pct}%`;
});

window.electronAPI.onDownloadDone((data) => {
  const toast = activeDownloads.get(data.filename);
  if (toast) {
    toast.querySelector('.toast-progress').textContent = data.state === 'completed' ? '✓' : '✗';
    toast.style.borderColor = data.state === 'completed' ? 'var(--success)' : 'var(--danger)';
    setTimeout(() => {
      toast.remove();
      activeDownloads.delete(data.filename);
    }, 4000);
  }
});

/* ===== Keyboard Shortcuts ===== */
document.addEventListener('keydown', (e) => {
  if (e.ctrlKey && e.key === 't') { e.preventDefault(); createNewTab(); }
  else if (e.ctrlKey && e.key === 'w') { e.preventDefault(); if (activeTabId) closeTab(activeTabId); }
  else if (e.ctrlKey && e.key === 'l') { e.preventDefault(); addressBar.focus(); addressBar.select(); }
  else if (e.ctrlKey && e.key === 'h') { e.preventDefault(); toggleSidebar('history'); }
  else if (e.ctrlKey && e.key === 'b') { e.preventDefault(); toggleSidebar('bookmarks'); }
  else if (e.ctrlKey && e.key === 'd') { e.preventDefault(); btnBookmarkPage.click(); }
  else if (e.key === 'F5') { e.preventDefault(); getActiveTab()?.webviewEl?.reload(); }
  else if (e.altKey && e.key === 'ArrowLeft') { e.preventDefault(); const t = getActiveTab(); if (t?.webviewEl?.canGoBack()) t.webviewEl.goBack(); }
  else if (e.altKey && e.key === 'ArrowRight') { e.preventDefault(); const t = getActiveTab(); if (t?.webviewEl?.canGoForward()) t.webviewEl.goForward(); }
  else if (e.ctrlKey && e.key === '=') { e.preventDefault(); const t = getActiveTab(); if (t?.webviewEl) t.webviewEl.setZoomLevel(t.webviewEl.getZoomLevel() + 0.5); }
  else if (e.ctrlKey && e.key === '-') { e.preventDefault(); const t = getActiveTab(); if (t?.webviewEl) t.webviewEl.setZoomLevel(t.webviewEl.getZoomLevel() - 0.5); }
  else if (e.ctrlKey && e.key === '0') { e.preventDefault(); const t = getActiveTab(); if (t?.webviewEl) t.webviewEl.setZoomLevel(0); }
  // Tab switching
  else if (e.ctrlKey && e.key >= '1' && e.key <= '9') {
    e.preventDefault();
    const idx = parseInt(e.key) - 1;
    if (tabs[idx]) switchToTab(tabs[idx].id);
  }
});

/* ===== Menu IPC Events ===== */
window.electronAPI.onMenuNewTab(() => createNewTab());
window.electronAPI.onMenuCloseTab(() => { if (activeTabId) closeTab(activeTabId); });
window.electronAPI.onMenuReload(() => getActiveTab()?.webviewEl?.reload());
window.electronAPI.onMenuForceReload(() => getActiveTab()?.webviewEl?.reloadIgnoringCache());
window.electronAPI.onMenuBack(() => { const t = getActiveTab(); if (t?.webviewEl?.canGoBack()) t.webviewEl.goBack(); });
window.electronAPI.onMenuForward(() => { const t = getActiveTab(); if (t?.webviewEl?.canGoForward()) t.webviewEl.goForward(); });
window.electronAPI.onMenuShowHistory(() => toggleSidebar('history'));
window.electronAPI.onMenuShowBookmarks(() => toggleSidebar('bookmarks'));
window.electronAPI.onMenuBookmark(() => btnBookmarkPage.click());
window.electronAPI.onMenuFocusAddress(() => { addressBar.focus(); addressBar.select(); });
window.electronAPI.onMenuZoomIn(() => { const t = getActiveTab(); if (t?.webviewEl) t.webviewEl.setZoomLevel(t.webviewEl.getZoomLevel() + 0.5); });
window.electronAPI.onMenuZoomOut(() => { const t = getActiveTab(); if (t?.webviewEl) t.webviewEl.setZoomLevel(t.webviewEl.getZoomLevel() - 0.5); });
window.electronAPI.onMenuZoomReset(() => { const t = getActiveTab(); if (t?.webviewEl) t.webviewEl.setZoomLevel(0); });
window.electronAPI.onHistoryCleared(() => { historyData = []; renderHistory(); });

/* ===== Helpers ===== */
function escapeHtml(str) {
  return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
function escapeAttr(str) {
  return String(str).replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

/* ===== Init ===== */
async function init() {
  await loadSettings();
  createNewTab();
}

init();
