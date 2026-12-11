import { authService, dataService } from './services.js';
import { DEFAULT_COOLDOWN_DAYS, FAVORITE_LEVELS, MEAL_TIMES } from './data.js';

const root = document.querySelector('#app');
const toastEl = document.querySelector('#toast');
const defaultPreferences = () => ({
  // Keep legacy fields so existing Firestore documents remain readable during migration.
  radiusKm: 2,
  budgetMaxTwd: null,
  minRating: null,
  openNowOnly: false,
  savedManualOrigin: null,
  cooldownDays: { ...DEFAULT_COOLDOWN_DAYS },
});
const state = {
  user: null,
  page: 'home',
  historyMonth: null,
  selectedHistoryDate: null,
  preferences: defaultPreferences(),
  restaurants: [],
  records: [],
  candidates: [],
  shownIds: [],
  result: null,
  activeMealTime: 'lunch',
  hasSearched: false,
  loading: false,
  sync: '已儲存',
  modal: null,
  editing: null,
  restaurantDraftId: null,
  saving: false,
  notice: '',
  pendingRestaurantName: '',
};

const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[char]));
const money = amount => amount == null ? '未填預算' : `NT$ ${Number(amount).toLocaleString('zh-TW')}`;
const normalizeRestaurantName = name => String(name ?? '').normalize('NFKC').trim().replace(/\s+/g, ' ').toLocaleLowerCase('zh-TW');
const mealTimeLabel = value => MEAL_TIMES.find(item => item.value === value)?.label || '午餐';
const favoriteLevel = restaurant => Math.max(1, Math.min(3, Number(restaurant.favoriteLevel) || 1));
const restaurantMealTimes = restaurant => Array.isArray(restaurant.mealTimes) && restaurant.mealTimes.length
  ? restaurant.mealTimes
  : MEAL_TIMES.map(item => item.value);

function toast(message) {
  toastEl.textContent = message;
  toastEl.classList.add('show');
  setTimeout(() => toastEl.classList.remove('show'), 3200);
}

async function sync(operation) {
  state.sync = '儲存中';
  updateSyncPill();
  try {
    const result = await operation();
    state.sync = '已儲存';
    updateSyncPill();
    return result;
  } catch (error) {
    state.sync = '儲存失敗';
    updateSyncPill();
    toast(error.message || '資料儲存失敗，請稍後再試。');
    throw error;
  }
}

function updateSyncPill() {
  const pill = document.querySelector('.sync-pill');
  if (pill) pill.innerHTML = `<i></i>${state.sync}`;
}

async function loadData() {
  const data = await dataService.read();
  state.preferences = {
    ...defaultPreferences(),
    ...data.preferences,
    cooldownDays: { ...DEFAULT_COOLDOWN_DAYS, ...(data.preferences.cooldownDays || {}) },
  };
  for (const level of FAVORITE_LEVELS) {
    const days = Number(state.preferences.cooldownDays[level.value]);
    state.preferences.cooldownDays[level.value] = Number.isInteger(days) ? Math.max(0, Math.min(7, days)) : DEFAULT_COOLDOWN_DAYS[level.value];
  }
  state.restaurants = data.restaurants;
  state.records = data.records;
}

function setPage(page) {
  state.page = page;
  state.notice = '';
  render(true);
}

function navItem(id, label, icon) {
  return `<button class="nav-item ${state.page === id ? 'active' : ''}" data-page="${id}"><span class="nav-icon">${icon}</span>${label}</button>`;
}

function header() {
  return `<header class="topbar"><a class="brand" href="#" data-page="home"><span class="brand-mark">🍜</span><span>Jia Sa<small>今天吃什麼</small></span></a><div class="topbar-right"><span class="sync-pill"><i></i>${state.sync}</span><button class="avatar" aria-label="使用者選單" data-action="profile">${avatarContent(state.user)}</button></div></header>`;
}

function avatarContent(user) {
  return user?.photoURL
    ? `<img src="${esc(user.photoURL)}" alt="" referrerpolicy="no-referrer">`
    : esc([...(user?.displayName?.trim() || user?.email?.trim() || '使用者')][0] || '使');
}

function shell(body, animatePage = false) {
  return `${header()}<div class="layout"><aside class="sidebar"><div class="side-label">MENU</div>${navItem('home', '餐廳挑選', '✳')}${navItem('history', '用餐紀錄', '▤')}${navItem('restaurants', '我的餐廳', '⌂')}${navItem('settings', '設定', '⚙')}<div class="sidebar-bottom"><div class="tip-card"><span class="tip-spark">✦</span><p>把選擇交給一點點<br><b>好運氣。</b></p><span class="tip-doodle">〰</span></div><div class="user-row"><div class="user-avatar">${avatarContent(state.user)}</div><div><b>${esc(state.user?.displayName || '使用者')}</b><small>${esc(state.user?.email || '')}</small></div><button class="more-btn" data-action="profile">···</button></div></div></aside><main class="main"><div class="page-view${animatePage ? ' page-view-enter' : ''}">${body}</div></main></div>${state.modal ? modal() : ''}<div class="mobile-nav">${navItem('home', '挑選', '✳')}${navItem('history', '紀錄', '▤')}${navItem('restaurants', '餐廳', '⌂')}${navItem('settings', '設定', '⚙')}</div>`;
}

function login() {
  return `<main class="login-page"><section class="login-art"><div class="art-top"><span class="brand-mark">🍜</span><span>Jia Sa</span></div><div class="art-copy"><span class="eyebrow">A LITTLE LESS DECISION</span><h1>今天想吃什麼？<br/><em>交給 Jia Sa。</em></h1><p>把你的口袋名單交給 Jia Sa，<br/>替今天選出一間剛剛好的餐廳。</p></div><div class="food-orbit"><span class="orbit-label">YOUR NEXT<br/>FAVORITE</span><span class="orbit-food">🍜</span><span class="orbit-star">✳</span><span class="orbit-dot"></span></div><div class="art-footer">讓每一餐，都有一點期待。</div></section><section class="login-side"><div class="login-content"><span class="eyebrow green">WELCOME TO Jia Sa</span><h2>每一餐的選擇，<br/>可以更簡單。</h2><p>加入自己的餐廳清單，記錄每一次用餐，讓 Jia Sa 幫你決定下一餐。</p><button class="google-btn" data-action="login"><span class="google-g">G</span>以 Google 帳號登入 <span class="arrow">→</span></button><div class="privacy-note"><span>⌑</span><div><b>你的資料只屬於你</b><small>個人餐廳、用餐紀錄和偏好會依帳號保存在 Firestore，支援跨裝置同步。</small></div></div><div class="demo-label">使用 Google 帳號安全登入</div></div><div class="login-bottom">© 2026 Jia Sa · 找到今天的好選擇</div></section></main>`;
}

function pageHeading(section, title, subtitle, action = '') {
  return `<div class="page-heading"><div><div class="breadcrumb">Jia Sa <span>/</span> ${section}</div><p class="eyebrow green">LET'S FIND SOMETHING GOOD</p><h1>${title}</h1><p class="subheading">${subtitle}</p></div>${action}</div>`;
}

function home() {
  const mealButtons = MEAL_TIMES.map(item => `<button type="button" class="meal-time-chip${state.activeMealTime === item.value ? ' chosen' : ''}" data-action="select-meal-time" data-meal-time="${item.value}" aria-pressed="${state.activeMealTime === item.value}">${item.label}</button>`).join('');
  const canStart = !state.loading && !state.hasSearched;
  const canReroll = !state.loading && state.hasSearched && Boolean(state.result) && hasRemainingCandidates();
  const drawStatus = state.hasSearched && state.candidates.length
    ? `本輪已看 ${state.shownIds.length}/${state.candidates.length} 間餐廳`
    : '候選餐廳只來自「我的餐廳」';
  return `${pageHeading('餐廳挑選', '今天，想吃點什麼？', '從你新增的餐廳中，依照時段和最近用餐紀錄抽選。')}<div class="home-grid"><section class="search-panel"><div class="panel-heading"><div class="step-number">🍽️</div><div><h2>選擇用餐時段</h2><p>只從適合這個時段的餐廳抽選</p></div><span class="panel-spark">✳</span></div><div class="meal-time-options" role="group" aria-label="用餐時段">${mealButtons}</div><label class="field-label" for="budget">每人預算上限</label><div class="money-input"><span>NT$</span><input id="budget" type="number" min="0" step="1" value="${state.preferences.budgetMaxTwd ?? ''}" placeholder="不限"><span class="unit">TWD</span></div><small class="field-hint">未填價格的餐廳仍會列入抽選</small><div class="form-error" id="form-error"></div><div class="draw-actions"><button id="draw-button" class="primary-btn draw-btn" data-action="draw" ${canStart ? '' : 'disabled'}><span>${state.loading && !state.hasSearched ? '抽選中…' : '✳　開始抽選'}</span><span class="btn-arrow">→</span></button><button id="reroll-button" class="primary-btn draw-btn reroll-control" data-action="reroll" ${canReroll ? '' : 'disabled'}><span>⟳　再抽一次</span><span class="btn-arrow">→</span></button></div><div class="secure-note">${drawStatus}</div></section><aside class="right-rail"><div class="result-panel">${resultView()}</div><div class="quick-stats"><div class="stats-metric"><span class="stats-icon">⌂</span><span><b>${state.restaurants.length}</b><small>我的餐廳</small></span></div><div class="stats-metric"><span class="stats-icon history-icon">▤</span><span><b>${state.records.length}</b><small>用餐紀錄</small></span></div><button data-page="restaurants">管理清單 <span>↗</span></button></div><div class="mini-note"><span>✦</span><p><b>Jia Sa 小提醒</b><br/>餐廳依個人喜好分級；用餐紀錄會依各級冷卻天數暫時排除。</p></div></aside></div>`;
}

function resultView() {
  if (state.loading) return `<div class="result-empty"><div class="loader"></div><span class="eyebrow">PICKING FOR YOU</span><h3>正在替你做決定</h3><p>查看時段、預算和最近用餐紀錄…</p></div>`;
  if (state.result) {
    const restaurant = state.result;
    const roundComplete = state.candidates.length > 0 && !hasRemainingCandidates();
    const mapAction = restaurant.googleMapsUrl
      ? `<a class="map-btn" href="${esc(googleMapsUrl(restaurant))}" target="_blank" rel="noopener noreferrer">⌖　開啟地圖</a>`
      : '';
    const completedRoundNotice = roundComplete
      ? `<div class="round-complete"><p>本輪候選已抽完，請重設本輪或更改篩選條件後再抽選。</p><button type="button" class="outline-btn" data-action="restart">重設本輪</button></div>`
      : '';
    return `<div class="result-top"><span class="result-tag"><i></i>為你抽出</span><button class="icon-btn" data-action="candidate-list" aria-label="查看候選清單">☷</button></div><div class="winner-art"><span class="confetti c1">✳</span><span class="confetti c2">✦</span><span class="winner-emoji">${foodEmoji(restaurant.name)}</span></div><p class="winner-kicker">${mealTimeLabel(state.activeMealTime)} · TODAY'S PICK</p><h3 class="winner-name">${esc(restaurant.name)}</h3><p class="winner-address">${esc(restaurant.address || '尚未填寫地址')}</p><div class="winner-meta">${favoriteBadge(restaurant)}${priceBadge(restaurant)}</div><div class="winner-meal-times">適用時段：${mealTimeBadges(restaurant.mealTimes)}</div><div class="result-actions">${mapAction}<button class="ghost-btn" data-action="record" data-id="${esc(restaurant.id)}">＋ 記錄用餐</button></div>${completedRoundNotice}`;
  }
  if (state.notice) {
    return `<div class="result-empty"><span class="empty-icon">✳</span><span class="eyebrow">ROUND COMPLETE</span><h3>${esc(state.notice)}</h3><p>本輪候選餐廳已全部抽過。你可以調整條件，或重設本輪後重新抽選。</p><button class="primary-btn compact" data-action="adjust-conditions">調整條件</button><button class="text-btn" data-action="restart">重設本輪，回到尚未抽選狀態 →</button></div>`;
  }
  if (state.hasSearched) {
    return `<div class="result-empty"><span class="empty-icon">⌕</span><span class="eyebrow">NO MATCHES</span><h3>目前沒有符合條件的餐廳</h3><p>可能是尚未新增餐廳、時段不符、超出預算，或最近抽選／用餐後仍在冷卻期間。</p><button class="text-btn" data-page="restaurants">新增或調整餐廳 →</button></div>`;
  }
  return `<div class="result-empty"><div class="empty-illustration"><span>✳</span><b>?</b><i>✦</i></div><span class="eyebrow">YOUR NEXT GOOD THING</span><h3>好選擇，正在路上</h3><p>選擇用餐時段，再讓 Jia Sa<br/>從你的餐廳清單中抽一間。</p><div class="empty-hint"><span>↖</span>設定完成後，點擊開始抽選</div></div>`;
}

function foodEmoji(name = '') {
  return /麵|拉麵/.test(name) ? '🍜' : /鍋/.test(name) ? '🍲' : /咖啡|鬆餅/.test(name) ? '☕' : /Thai/.test(name) ? '🍛' : '🍚';
}

function favoriteBadge(restaurant) {
  const level = favoriteLevel(restaurant);
  return `<span class="favorite-badge level-${level}">第 ${level} 級・${FAVORITE_LEVELS[level - 1].label}</span>`;
}

function priceBadge(restaurant) {
  return `<span class="meta-badge${restaurant.estimatedSpendTwd == null ? ' muted' : ''}">${restaurant.estimatedSpendTwd == null ? '價格未填' : `約 ${money(restaurant.estimatedSpendTwd)}`}</span>`;
}

function mealTimeBadges(times) {
  const values = Array.isArray(times) && times.length ? times : MEAL_TIMES.map(item => item.value);
  return values.map(value => `<span class="meal-time-badge">${mealTimeLabel(value)}</span>`).join('');
}

function googleMapsUrl(restaurant) {
  const stored = String(restaurant.googleMapsUrl || '').trim();
  if (stored) return stored;
  const query = [restaurant.name, restaurant.address].filter(Boolean).join(' ');
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

function candidatesPage() {
  const list = state.candidates;
  const budget = state.preferences.budgetMaxTwd == null ? '不限預算' : `NT$ ${state.preferences.budgetMaxTwd} 以內`;
  return `${pageHeading('候選清單', '這些餐廳都符合條件。', `${list.length} 間可抽選餐廳`, '<button class="outline-btn" data-page="home">← 返回挑選</button>')}<div class="filters-summary">目前條件：${mealTimeLabel(state.activeMealTime)}　·　${budget}　·　依個人評價套用冷卻天數</div>${list.length ? `<div class="restaurant-grid">${list.map((restaurant, index) => restaurantCard(restaurant, index)).join('')}</div>` : `<div class="empty-card"><span class="empty-icon">⌕</span><h2>目前沒有符合條件的餐廳</h2><p>新增餐廳，或調整餐廳適用時段與預算後再試一次。</p><button class="primary-btn compact" data-page="restaurants">管理我的餐廳 →</button></div>`}`;
}

function restaurantCard(restaurant, index, showDelete = false) {
  const mapLink = googleMapsUrl(restaurant);
  return `<article class="restaurant-card"><div class="restaurant-card-top"><span class="card-index">${String(index + 1).padStart(2, '0')}</span><span class="source-pill">我的餐廳</span><button class="icon-btn" data-action="edit-restaurant" data-id="${esc(restaurant.id)}" aria-label="編輯餐廳">✎</button>${showDelete ? `<button class="icon-btn delete-card-btn" data-action="delete-restaurant" data-id="${esc(restaurant.id)}" aria-label="刪除餐廳"></button>` : ''}</div><h3>${esc(restaurant.name)}</h3><p class="card-address">${esc(restaurant.address || '尚未填寫地址')}</p><div class="card-meta">${favoriteBadge(restaurant)}${priceBadge(restaurant)}</div><div class="card-meal-times">${mealTimeBadges(restaurant.mealTimes)}</div><div class="card-bottom"><span>用餐紀錄後冷卻 ${getCooldownDays(restaurant)} 天　·　${restaurant.googleMapsUrl ? '已附地圖連結' : '未附地圖連結'}</span><a href="${esc(mapLink)}" target="_blank" rel="noopener noreferrer" aria-label="在 Google 地圖查看">↗</a></div></article>`;
}

function restaurantsPage() {
  const action = '<button class="primary-btn compact" data-action="add-restaurant">＋ 新增餐廳</button>';
  const content = state.restaurants.length
    ? `<div class="restaurant-grid">${state.restaurants.map((restaurant, index) => restaurantCard(restaurant, index, true)).join('')}</div>`
    : `<div class="empty-card"><span class="empty-icon">⌂</span><h2>建立你的口袋名單</h2><p>新增幾間常吃或想吃的餐廳，Jia Sa 就能依照時段與個人喜好幫你抽選。</p><button class="primary-btn compact" data-action="add-restaurant">＋ 新增第一間餐廳</button></div>`;
  return `${pageHeading('我的餐廳', '我的餐廳', '餐廳由你新增與管理，地圖連結可選填。', action)}<div class="notice"><span>✦</span>喜好分級會決定用餐後的預設冷卻時間：第 1 級 7 天、第 2 級 5 天、第 3 級 3 天；可在設定中修改。</div>${content}`;
}

function historyDateKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function shiftCalendarMonth(amount) {
  const [year, month, day] = state.selectedHistoryDate.split('-').map(Number);
  const next = new Date(year, month - 1 + amount, 1);
  const lastDay = new Date(next.getFullYear(), next.getMonth() + 1, 0).getDate();
  const selected = new Date(next.getFullYear(), next.getMonth(), Math.min(day, lastDay));
  state.historyMonth = historyDateKey(next).slice(0, 7);
  state.selectedHistoryDate = historyDateKey(selected);
  render();
}

function calendarDayButton(date, monthKey, selectedKey, count) {
  const key = historyDateKey(date);
  const current = key.slice(0, 7) === monthKey;
  const isToday = key === historyDateKey(new Date());
  const records = count.get(key) || 0;
  const label = new Intl.DateTimeFormat('zh-TW', { year: 'numeric', month: 'long', day: 'numeric' }).format(date);
  return `<button type="button" class="calendar-day${key === selectedKey ? ' selected' : ''}${current ? '' : ' outside-month'}${isToday ? ' today' : ''}${records ? ' has-records' : ''}" data-action="calendar-date" data-date="${key}" aria-pressed="${key === selectedKey}" aria-label="${label}，${records} 筆用餐紀錄"><span class="calendar-day-number">${date.getDate()}</span>${records ? `<span class="calendar-day-count">${records}</span>` : ''}</button>`;
}

function historyRecordRow(record) {
  const date = new Date(record.eatenAt);
  const name = record.restaurantSnapshot?.name || '餐廳';
  const spend = record.actualSpendTwd == null ? '<span class="unknown-text">未記金額</span>' : `NT$ ${Number(record.actualSpendTwd).toLocaleString('zh-TW')}`;
  return `<div class="record-row"><div class="record-date"><b>${new Intl.DateTimeFormat('zh-TW', { month: 'short', day: 'numeric' }).format(date)}</b><small>${new Intl.DateTimeFormat('zh-TW', { weekday: 'short', hour: '2-digit', minute: '2-digit' }).format(date)}</small></div><div class="record-food">${foodEmoji(name)}<div><b>${esc(name)}</b><small>${mealTimeLabel(record.mealTime)}${record.restaurantSnapshot?.address ? ` · ${esc(record.restaurantSnapshot.address)}` : ''}</small></div></div><div class="record-spend">${spend}</div><div class="record-actions"><button class="icon-btn" data-action="edit-record" data-id="${esc(record.id)}" aria-label="編輯紀錄">✎</button><button class="icon-btn danger-text" data-action="delete-record" data-id="${esc(record.id)}" aria-label="刪除紀錄">×</button></div></div>`;
}

function historyPage() {
  const records = [...state.records].sort((a, b) => new Date(b.eatenAt) - new Date(a.eatenAt));
  const today = historyDateKey(new Date());
  if (!state.selectedHistoryDate) state.selectedHistoryDate = today;
  if (!state.historyMonth) state.historyMonth = today.slice(0, 7);
  const [year, month] = state.historyMonth.split('-').map(Number);
  const first = new Date(year, month - 1, 1);
  const counts = new Map();
  records.forEach(record => {
    const key = historyDateKey(new Date(record.eatenAt));
    counts.set(key, (counts.get(key) || 0) + 1);
  });
  const cells = Array.from({ length: 42 }, (_, index) => calendarDayButton(
    new Date(year, month - 1, index - first.getDay() + 1),
    state.historyMonth,
    state.selectedHistoryDate,
    counts,
  )).join('');
  const selectedParts = state.selectedHistoryDate.split('-').map(Number);
  const selectedDate = new Date(selectedParts[0], selectedParts[1] - 1, selectedParts[2]);
  const selectedRecords = records.filter(record => historyDateKey(new Date(record.eatenAt)) === state.selectedHistoryDate);
  const monthLabel = new Intl.DateTimeFormat('zh-TW', { year: 'numeric', month: 'long' }).format(first);
  const selectedLabel = new Intl.DateTimeFormat('zh-TW', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' }).format(selectedDate);
  const weekdays = ['日', '一', '二', '三', '四', '五', '六'];
  const action = '<button class="primary-btn compact" data-action="record">＋ 記錄用餐</button>';
  return `${pageHeading('個人資料', '用餐紀錄', '點選日曆日期，查看當天的用餐紀錄。', action)}<div class="calendar-layout"><section class="calendar-card"><div class="calendar-toolbar"><button class="calendar-nav" data-action="calendar-prev" aria-label="上個月">‹</button><h2>${monthLabel}</h2><button class="calendar-nav" data-action="calendar-next" aria-label="下個月">›</button><button class="calendar-today" data-action="calendar-today">今天</button></div><div class="calendar-weekdays">${weekdays.map(day => `<span>${day}</span>`).join('')}</div><div class="calendar-grid">${cells}</div><p class="calendar-hint">數字顯示當天的紀錄筆數</p></section><section class="selected-day-card"><div class="selected-day-heading"><div><p class="eyebrow green">選取日期</p><h2>${selectedLabel}</h2></div><span class="selected-day-count">${selectedRecords.length} 筆</span></div>${selectedRecords.length ? `<div class="record-list">${selectedRecords.map(historyRecordRow).join('')}</div>` : '<div class="calendar-empty">這天尚無用餐紀錄</div>'}</section></div>`;
}

function settingsPage() {
  const days = state.preferences.cooldownDays || DEFAULT_COOLDOWN_DAYS;
  return `${pageHeading('個人資料', '設定', '調整預算與不同喜好等級的冷卻時間。')}<div class="settings-grid"><section class="setting-card"><div class="setting-icon">♙</div><div><p class="eyebrow green">ACCOUNT</p><h2>登入帳號</h2><p class="setting-copy">${esc(state.user?.displayName)}<br/>${esc(state.user?.email)}</p><span class="demo-status">已使用 Google 帳號登入</span></div></section><section class="setting-card"><div class="setting-icon">✳</div><div class="setting-content"><p class="eyebrow green">DRAW PREFERENCES</p><h2>抽選偏好</h2><label class="setting-field">每人預算上限 <span>NT$ <input id="setting-budget" type="number" min="0" step="1" value="${state.preferences.budgetMaxTwd ?? ''}" placeholder="不限"></span></label><p class="setting-copy cooldown-intro">各級從用餐紀錄起算，可設 0 至 7 天。恢復預設會填入 7、5、3 天；按「儲存設定」後套用。</p>${FAVORITE_LEVELS.map(level => `<label class="setting-field cooldown-setting"><span><b>第 ${level.value} 級</b><small>${level.label}</small></span><span><input id="cooldown-${level.value}" type="number" min="0" max="7" step="1" value="${Number(days[level.value] ?? DEFAULT_COOLDOWN_DAYS[level.value])}"> 天</span></label>`).join('')}<div class="setting-actions"><button type="button" class="outline-btn" data-action="reset-cooldown-defaults">恢復預設</button><button type="button" class="primary-btn compact" data-action="save-settings">儲存設定</button></div></div></section><section class="setting-card"><div class="setting-icon">↻</div><div><p class="eyebrow green">DATA SYNC</p><h2>資料同步</h2><p class="setting-copy">Firestore 雲端同步：<b>${state.sync}</b><br/>個人餐廳、用餐紀錄和偏好會依帳號同步。</p></div></section><section class="setting-card"><div class="setting-icon">⌖</div><div><p class="eyebrow green">LOCATION & PRIVACY</p><h2>資料說明</h2><p class="setting-copy">Jia Sa 不會讀取目前位置，也不會自動搜尋餐廳。你新增的餐廳、用餐紀錄和偏好會依帳號保存在 Firestore；Google 地圖按鈕只會開啟地圖頁面。</p></div></section><div class="logout-row"><div><b>登出 Jia Sa</b><small>登出後會清除畫面中的個人資料。</small></div><button class="outline-btn" data-action="logout">登出帳號 →</button></div></div>`;
}

function modal() {
  if (state.modal === 'restaurant') return restaurantModal(state.editing || {});
  if (state.modal === 'record') return recordModal(state.editing || {});
  if (state.modal === 'add-after-record') {
    return `<div class="modal-backdrop"><section class="modal prompt-modal" role="dialog" aria-modal="true" aria-labelledby="modal-title"><span class="empty-icon">⌂</span><p class="eyebrow green">YOUR PLACES</p><h2 id="modal-title">將這間餐廳加入清單嗎？</h2><p class="modal-sub">「${esc(state.pendingRestaurantName)}」尚未新增到我的餐廳。加入後，下次也能直接從清單抽選。</p><div class="modal-actions"><button type="button" class="outline-btn" data-action="skip-add-after-record">稍後再說</button><button type="button" class="primary-btn compact" data-action="add-pending-restaurant">新增餐廳</button></div></section></div>`;
  }
  return '';
}

function mealTimeCheckboxes(selected = []) {
  return MEAL_TIMES.map(item => `<label class="meal-checkbox"><input type="checkbox" name="mealTimes" value="${item.value}" ${selected.includes(item.value) ? 'checked' : ''}><span>${item.label}</span></label>`).join('');
}

function restaurantModal(restaurant) {
  const selectedTimes = Array.isArray(restaurant.mealTimes) && restaurant.mealTimes.length
    ? restaurant.mealTimes
    : restaurant.id ? MEAL_TIMES.map(item => item.value) : [];
  const currentLevel = favoriteLevel(restaurant);
  const googleLink = '<a class="outline-btn google-lookup-btn" href="https://www.google.com/maps" target="_blank" rel="noopener noreferrer">⌖ 開啟 Google 地圖</a>';
  return `<div class="modal-backdrop" data-action="close-modal"><section class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title"><button class="modal-close" data-action="close-modal" aria-label="關閉">×</button><p class="eyebrow green">YOUR PLACES</p><h2 id="modal-title">${restaurant.id ? '編輯餐廳' : '新增餐廳'}</h2><p class="modal-sub">餐廳名稱必填；地址和 Google 地圖網址可選填。</p><form id="restaurant-form"><input type="hidden" name="id" value="${esc(restaurant.id || '')}"><label>餐廳名稱 <em>*</em><input name="name" required maxlength="80" value="${esc(restaurant.name || '')}" placeholder="例如：巷口那間咖哩"></label><label>地址<input name="address" maxlength="300" value="${esc(restaurant.address || '')}" placeholder="選填"></label><div class="map-link-field"><label for="restaurant-map-url">Google 地圖網址（選填）</label><input id="restaurant-map-url" name="googleMapsUrl" type="url" maxlength="2000" value="${esc(restaurant.googleMapsUrl || '')}" placeholder="貼上 Google 地圖分享連結"><div class="map-link-help">${googleLink}<small>忘記餐廳名稱或想確認地點？開啟 Google 地圖查詢後，回到這裡填寫餐廳名稱；也可以貼上分享連結。</small></div></div><fieldset class="preference-fieldset"><legend>我的喜好等級</legend><p class="field-hint">未選擇時預設為第 1 級。等級會影響用餐後的冷卻時間，可在設定中修改天數。</p><div class="favorite-level-options">${FAVORITE_LEVELS.map(level => `<label class="favorite-level-option level-${level.value}"><input type="radio" name="favoriteLevel" value="${level.value}" ${currentLevel === level.value ? 'checked' : ''}><span><b>第 ${level.value} 級</b><strong>${level.label}</strong><small>${level.description}</small></span></label>`).join('')}</div></fieldset><fieldset class="preference-fieldset"><legend>適合的用餐時段</legend><p class="field-hint">可複選；抽選時只會列入符合所選時段的餐廳。</p><div class="meal-checkboxes">${mealTimeCheckboxes(selectedTimes)}</div><small class="field-error" id="meal-time-error"></small></fieldset><label>每人預估花費（新臺幣）<input name="estimatedSpendTwd" type="number" min="0" max="1000000" step="1" value="${restaurant.estimatedSpendTwd ?? ''}" placeholder="選填"></label><div class="modal-error" id="modal-error"></div><div class="modal-actions">${restaurant.id ? `<button type="button" class="text-btn danger-text delete-action-btn" data-action="delete-restaurant" data-id="${esc(restaurant.id)}">刪除餐廳</button>` : ''}<button type="button" class="outline-btn" data-action="close-modal">取消</button><button class="primary-btn compact" type="button" data-action="save-restaurant" ${state.saving ? 'disabled' : ''}>${state.saving ? '儲存中…' : '儲存餐廳'}</button></div></form></section></div>`;
}

function toLocalInput(value) {
  const date = new Date(value);
  const offset = date.getTimezoneOffset();
  return new Date(date.getTime() - offset * 60000).toISOString().slice(0, 16);
}

function inferMealTime(value) {
  const hour = new Date(value).getHours();
  return hour < 11 ? 'breakfast' : hour < 16 ? 'lunch' : 'dinner';
}

function recordRestaurantChoices() {
  const choices = [];
  const add = (id, name, address = '') => {
    const normalized = normalizeRestaurantName(name);
    if (!normalized || choices.some(choice => normalizeRestaurantName(choice.name) === normalized)) return;
    choices.push({ id: String(id || `name:${normalized}`), name: String(name).trim(), address: String(address || '').trim() });
  };
  state.restaurants.forEach(restaurant => add(restaurant.id, restaurant.name, restaurant.address));
  state.records.forEach(record => add(record.restaurantId, record.restaurantSnapshot?.name, record.restaurantSnapshot?.address));
  return choices;
}

function findRecordRestaurantChoice(value, choices = recordRestaurantChoices()) {
  const normalized = normalizeRestaurantName(value);
  return choices.find(choice => normalizeRestaurantName(choice.name) === normalized);
}

function recordModal(record) {
  const choices = recordRestaurantChoices();
  const restaurantName = record.restaurantSnapshot?.name || choices.find(choice => choice.id === record.restaurantId)?.name || '';
  const selected = findRecordRestaurantChoice(restaurantName, choices);
  const googleLink = '<a class="outline-btn google-lookup-btn" href="https://www.google.com/maps" target="_blank" rel="noopener noreferrer">⌖ 開啟 Google 地圖</a>';
  const mealTime = record.mealTime || inferMealTime(record.eatenAt || new Date());
  return `<div class="modal-backdrop" data-action="close-modal"><section class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title"><button class="modal-close" data-action="close-modal" aria-label="關閉">×</button><p class="eyebrow green">DINING LOG</p><h2 id="modal-title">${record.id ? '編輯用餐紀錄' : '記錄已用餐'}</h2><p class="modal-sub">記下餐廳與用餐時間，Jia Sa 會依該餐廳的喜好等級套用冷卻天數。</p><form id="record-form"><input type="hidden" name="id" value="${esc(record.id || '')}"><input type="hidden" id="record-restaurant-id" name="restaurantId" value="${esc(selected?.id || record.restaurantId || '')}"><label class="record-restaurant-field">餐廳 <em>*</em><input id="record-restaurant-search" name="restaurantSearch" list="record-restaurant-options" autocomplete="off" required maxlength="80" value="${esc(restaurantName)}" placeholder="選擇已新增餐廳，或輸入餐廳名稱"><datalist id="record-restaurant-options">${choices.map(choice => `<option value="${esc(choice.name)}" label="${esc(choice.address || '我的餐廳／過往紀錄')}"></option>`).join('')}</datalist></label><small class="record-restaurant-address" id="record-restaurant-address">${selected ? `地址：${esc(selected.address || '尚未記錄地址')}` : '若餐廳尚未加入清單，完成紀錄後可選擇立即新增。'}</small><div class="record-map-search-field">${googleLink}<small>想不起餐廳名稱？可先開啟 Google 地圖查詢，確認店名後回到這裡填寫。</small></div><div class="field-row record-field-row"><label>用餐日期與時間 <em>*</em><input name="eatenAt" type="datetime-local" required value="${record.eatenAt ? toLocalInput(record.eatenAt) : toLocalInput(new Date())}"></label><label>用餐時段 <select name="mealTime">${MEAL_TIMES.map(item => `<option value="${item.value}" ${mealTime === item.value ? 'selected' : ''}>${item.label}</option>`).join('')}</select></label></div><label>實際花費（新臺幣）<input name="actualSpendTwd" type="number" min="0" max="1000000" step="1" value="${record.actualSpendTwd ?? ''}" placeholder="選填"></label><div class="modal-error" id="modal-error"></div><div class="modal-actions">${record.id ? `<button type="button" class="text-btn danger-text delete-action-btn" data-action="delete-record" data-id="${esc(record.id)}">刪除此紀錄</button>` : ''}<button type="button" class="outline-btn" data-action="close-modal">取消</button><button class="primary-btn compact" type="button" data-action="save-record" ${state.saving ? 'disabled' : ''}>${state.saving ? '儲存中…' : '儲存紀錄'}</button></div></form></section></div>`;
}

function render(animatePage = false) {
  if (!state.user) {
    root.innerHTML = login();
    return;
  }
  const body = state.page === 'home' ? home()
    : state.page === 'candidates' ? candidatesPage()
      : state.page === 'restaurants' ? restaurantsPage()
        : state.page === 'history' ? historyPage() : settingsPage();
  root.innerHTML = shell(body, animatePage);
}

function openModal(type, editing = null) {
  state.modal = type;
  state.editing = editing;
  state.restaurantDraftId = type === 'restaurant' && !editing?.id ? `m-${crypto.randomUUID()}` : null;
  state.saving = false;
  render();
  const backdrop = document.querySelector('.modal-backdrop');
  const panel = backdrop?.querySelector('.modal');
  if (!backdrop || !panel) return;
  backdrop.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 190, easing: 'ease-out' });
  panel.animate([{ opacity: 0, transform: 'translateY(18px) scale(.95)' }, { opacity: 1, transform: 'translateY(0) scale(1)' }], { duration: 300, easing: 'cubic-bezier(.2,.8,.25,1)' });
}

function animateCardOut(card) {
  if (!card?.animate) return Promise.resolve();
  return card.animate([
    { opacity: 1, transform: 'translateY(0) scale(1)', maxHeight: getComputedStyle(card).height, marginBottom: '0' },
    { opacity: 0, transform: 'translateY(8px) scale(.96)', maxHeight: '0px', marginBottom: '-12px' },
  ], { duration: 260, easing: 'ease-in', fill: 'forwards' }).finished.catch(() => {});
}

function animateModalOut() {
  const backdrop = document.querySelector('.modal-backdrop');
  const panel = backdrop?.querySelector('.modal');
  if (!backdrop || !panel) return Promise.resolve();
  return Promise.all([
    backdrop.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, easing: 'ease-in', fill: 'forwards' }).finished.catch(() => {}),
    panel.animate([{ opacity: 1, transform: 'translateY(0) scale(1)' }, { opacity: 0, transform: 'translateY(8px) scale(.97)' }], { duration: 200, easing: 'ease-in', fill: 'forwards' }).finished.catch(() => {}),
  ]);
}

function getCooldownDays(restaurant) {
  const level = favoriteLevel(restaurant);
  return Math.max(0, Number(state.preferences.cooldownDays?.[level] ?? DEFAULT_COOLDOWN_DAYS[level]) || 0);
}

function lastMealTimestamp(restaurant) {
  const normalizedName = normalizeRestaurantName(restaurant.name);
  const matches = state.records.filter(record => {
    const sameId = String(record.restaurantId || '') === String(restaurant.id || '');
    const sameName = normalizeRestaurantName(record.restaurantSnapshot?.name) === normalizedName;
    return sameId || sameName;
  });
  return matches.reduce((latest, record) => Math.max(latest, new Date(record.eatenAt).getTime() || 0), 0);
}

function isInCooldown(restaurant) {
  const days = getCooldownDays(restaurant);
  if (!days) return false;
  const lastMeal = lastMealTimestamp(restaurant);
  return lastMeal > 0 && Date.now() - lastMeal < days * 24 * 60 * 60 * 1000;
}

function isWithinBudget(restaurant, budget) {
  if (budget == null || restaurant.estimatedSpendTwd == null || restaurant.estimatedSpendTwd === '') return true;
  const budgetAmount = Number(budget);
  const estimatedAmount = Number(restaurant.estimatedSpendTwd);
  if (!Number.isFinite(budgetAmount) || !Number.isFinite(estimatedAmount)) return true;
  return estimatedAmount <= budgetAmount;
}

function availableRestaurants() {
  const budget = state.preferences.budgetMaxTwd;
  return state.restaurants.filter(restaurant => {
    if (!restaurantMealTimes(restaurant).includes(state.activeMealTime)) return false;
    if (!isWithinBudget(restaurant, budget)) return false;
    return !isInCooldown(restaurant);
  });
}

function hasRemainingCandidates() {
  const shown = new Set(state.shownIds.map(id => String(id)));
  return state.candidates.some(restaurant => !shown.has(String(restaurant.id)));
}

function updateDrawControls() {
  const drawButton = root.querySelector('#draw-button');
  const rerollButton = root.querySelector('#reroll-button');
  const status = root.querySelector('.secure-note');
  if (drawButton) drawButton.disabled = state.loading || state.hasSearched;
  if (rerollButton) {
    rerollButton.disabled = state.loading || !state.hasSearched || !state.result || !hasRemainingCandidates();
  }
  if (status) {
    status.textContent = state.hasSearched && state.candidates.length
      ? `本輪已看 ${state.shownIds.length}/${state.candidates.length} 間餐廳`
      : '候選餐廳只來自「我的餐廳」';
  }
}

async function draw(reroll = false) {
  if (state.loading) return;
  if (reroll && (!state.hasSearched || !state.result || !hasRemainingCandidates())) return;
  if (!reroll && state.hasSearched) return;
  saveSearchInputs();
  const budget = state.preferences.budgetMaxTwd;
  const error = document.querySelector('#form-error');
  if (budget != null && (!Number.isInteger(Number(budget)) || Number(budget) < 0)) {
    if (error) error.textContent = '預算請輸入非負整數。';
    return;
  }
  if (!reroll) {
    state.shownIds = [];
    state.notice = '';
    state.result = null;
  }
  state.loading = true;
  state.hasSearched = false;
  render();
  const candidates = availableRestaurants();
  state.candidates = candidates;
  if (reroll) {
    const shown = new Set(state.shownIds.map(id => String(id)));
    const remaining = candidates.filter(restaurant => !shown.has(String(restaurant.id)));
    if (!remaining.length) {
      state.result = null;
      state.notice = '本輪候選餐廳已全部看過';
    } else {
      state.result = remaining[Math.floor(Math.random() * remaining.length)];
    }
  } else if (candidates.length) {
    state.result = candidates[Math.floor(Math.random() * candidates.length)];
  } else {
    state.result = null;
  }
  if (state.result) state.shownIds.push(state.result.id);
  state.loading = false;
  state.hasSearched = true;
  render();
  try {
    await sync(() => dataService.savePreferences(state.preferences));
  } catch {
    // Drawing remains available if the preference sync is temporarily unavailable.
  }
  render();
  if (!state.result && !state.notice) toast('沒有符合條件的餐廳，試著調整時段或預算。');
}

function saveSearchInputs() {
  const budget = document.querySelector('#budget');
  if (!budget) return;
  const nextBudget = budget.value === '' ? null : Number(budget.value);
  const currentBudget = state.preferences.budgetMaxTwd == null ? null : Number(state.preferences.budgetMaxTwd);
  if (nextBudget === currentBudget) {
    state.preferences.budgetMaxTwd = nextBudget;
    return false;
  }
  state.preferences.budgetMaxTwd = nextBudget;
  clearDrawState();
  return true;
}

function clearDrawState() {
  state.candidates = [];
  state.shownIds = [];
  state.result = null;
  state.hasSearched = false;
  state.notice = '';
}

function saveSettings() {
  const budgetInput = document.querySelector('#setting-budget');
  const budget = budgetInput.value.trim();
  if (budget !== '' && (!Number.isInteger(Number(budget)) || Number(budget) < 0 || Number(budget) > 1000000)) {
    toast('預算請輸入 0 至 1,000,000 的整數。');
    return;
  }
  const cooldownDays = {};
  for (const level of FAVORITE_LEVELS) {
    const value = Number(document.querySelector(`#cooldown-${level.value}`).value);
    if (!Number.isInteger(value) || value < 0 || value > 7) {
      toast('冷卻天數請輸入 0 至 7 的整數。');
      return;
    }
    cooldownDays[level.value] = value;
  }
  const budgetMaxTwd = budget === '' ? null : Number(budget);
  const currentBudget = state.preferences.budgetMaxTwd == null ? null : Number(state.preferences.budgetMaxTwd);
  const cooldownChanged = FAVORITE_LEVELS.some(level =>
    Number(state.preferences.cooldownDays?.[level.value] ?? DEFAULT_COOLDOWN_DAYS[level.value]) !== cooldownDays[level.value]
  );
  if (budgetMaxTwd !== currentBudget || cooldownChanged) clearDrawState();
  state.preferences = {
    ...state.preferences,
    budgetMaxTwd,
    cooldownDays,
  };
  sync(() => dataService.savePreferences(state.preferences)).then(() => {
    render();
    toast('設定已儲存。');
  }).catch(() => {});
}

function restoreCooldownDefaults() {
  for (const level of FAVORITE_LEVELS) {
    const input = document.querySelector(`#cooldown-${level.value}`);
    if (input) input.value = DEFAULT_COOLDOWN_DAYS[level.value];
  }
  toast('已恢復預設冷卻天數（7、5、3 天）；按「儲存設定」後套用。');
}

function isGoogleMapsUrl(value) {
  if (!value) return true;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && (
      url.hostname === 'maps.app.goo.gl'
      || url.hostname === 'goo.gl'
      || /^([a-z0-9-]+\.)*google\.[a-z.]+$/i.test(url.hostname)
    );
  } catch {
    return false;
  }
}

async function saveRestaurantForm() {
  if (state.saving) return;
  const form = document.querySelector('#restaurant-form');
  if (!form?.reportValidity()) return;
  const formData = new FormData(form);
  const name = String(formData.get('name') || '').trim();
  const address = String(formData.get('address') || '').trim();
  const mapUrl = String(formData.get('googleMapsUrl') || '').trim();
  const spendValue = String(formData.get('estimatedSpendTwd') || '').trim();
  const mealTimes = formData.getAll('mealTimes').map(String);
  const level = Number(formData.get('favoriteLevel') || 1);
  const editId = String(formData.get('id') || '');
  const modalError = document.querySelector('#modal-error');
  const mealTimeError = document.querySelector('#meal-time-error');
  if (!mealTimes.length) {
    if (mealTimeError) mealTimeError.textContent = '請至少選擇一個用餐時段。';
    return;
  }
  if (!isGoogleMapsUrl(mapUrl)) {
    if (modalError) modalError.textContent = '請輸入有效的 Google 地圖網址，或清除此欄位。';
    return;
  }
  const spend = spendValue === '' ? null : Number(spendValue);
  if (spend != null && (!Number.isInteger(spend) || spend < 0 || spend > 1000000)) {
    if (modalError) modalError.textContent = '預估花費請輸入 0 至 1,000,000 的整數。';
    return;
  }
  const normalizedName = normalizeRestaurantName(name);
  const duplicate = state.restaurants.some(restaurant => {
    if (restaurant.id === editId || normalizeRestaurantName(restaurant.name) !== normalizedName) return false;
    const existingAddress = normalizeRestaurantName(restaurant.address || '');
    return !address || !existingAddress || existingAddress === normalizeRestaurantName(address);
  });
  if (duplicate) {
    if (modalError) modalError.textContent = '相同名稱與地址的餐廳已存在，請重新確認。';
    form.querySelector('[name="name"]')?.focus();
    return;
  }
  state.saving = true;
  const button = form.querySelector('[data-action="save-restaurant"]');
  if (button) { button.disabled = true; button.textContent = '儲存中…'; }
  try {
    await sync(() => dataService.saveRestaurant({
      id: editId || state.restaurantDraftId || undefined,
      source: 'manual',
      name,
      address: address || undefined,
      googleMapsUrl: mapUrl || undefined,
      favoriteLevel: level,
      mealTimes,
      estimatedSpendTwd: spend,
    }));
    await loadData();
    clearDrawState();
    await animateModalOut();
    state.modal = null;
    state.editing = null;
    state.restaurantDraftId = null;
    state.saving = false;
    render();
    toast('餐廳已儲存。');
  } catch (error) {
    state.saving = false;
    const currentError = document.querySelector('#modal-error');
    if (currentError) currentError.textContent = error.message || '餐廳儲存失敗。';
    const currentButton = document.querySelector('#restaurant-form [data-action="save-restaurant"]');
    if (currentButton) { currentButton.disabled = false; currentButton.textContent = '儲存餐廳'; }
  }
}

async function saveRecordForm() {
  if (state.saving) return;
  const form = document.querySelector('#record-form');
  if (!form?.reportValidity()) return;
  const formData = new FormData(form);
  const inputName = String(formData.get('restaurantSearch') || '').trim();
  const selected = findRecordRestaurantChoice(inputName);
  const name = selected?.name || inputName;
  const restaurant = state.restaurants.find(item => normalizeRestaurantName(item.name) === normalizeRestaurantName(name));
  const restaurantId = restaurant?.id || selected?.id || `name:${normalizeRestaurantName(name)}`;
  const address = restaurant?.address || selected?.address || '';
  const amountValue = String(formData.get('actualSpendTwd') || '').trim();
  const amount = amountValue === '' ? null : Number(amountValue);
  const eatenAt = new Date(String(formData.get('eatenAt') || ''));
  const isNewRecord = !String(formData.get('id') || '');
  const wasAdded = state.restaurants.some(item => normalizeRestaurantName(item.name) === normalizeRestaurantName(name));
  const error = document.querySelector('#modal-error');
  if (!name) {
    if (error) error.textContent = '請輸入餐廳名稱。';
    return;
  }
  if (name.length > 80) {
    if (error) error.textContent = '餐廳名稱最多 80 個字元。';
    return;
  }
  if (amount != null && (!Number.isInteger(amount) || amount < 0 || amount > 1000000)) {
    if (error) error.textContent = '實際花費請輸入 0 至 1,000,000 的整數。';
    return;
  }
  if (Number.isNaN(eatenAt.getTime())) {
    if (error) error.textContent = '請選擇有效的用餐日期與時間。';
    return;
  }
  state.saving = true;
  try {
    await sync(() => dataService.saveRecord({
      id: formData.get('id') || undefined,
      restaurantId,
      placeId: null,
      restaurantSnapshot: { name, address },
      eatenAt: eatenAt.toISOString(),
      mealTime: String(formData.get('mealTime') || inferMealTime(eatenAt)),
      actualSpendTwd: amount,
    }));
    await loadData();
    clearDrawState();
    await animateModalOut();
    state.modal = null;
    state.editing = null;
    state.saving = false;
    if (isNewRecord && !wasAdded) {
      state.pendingRestaurantName = name;
      state.modal = 'add-after-record';
    }
    render();
    toast('用餐紀錄已同步。');
  } catch (saveError) {
    state.saving = false;
    const currentError = document.querySelector('#modal-error');
    if (currentError) currentError.textContent = saveError.message || '用餐紀錄儲存失敗。';
  }
}

root.addEventListener('click', async event => {
  const button = event.target.closest('[data-action],[data-page]');
  if (!button || button.disabled) return;
  const action = button.dataset.action;
  const page = button.dataset.page;
  if (page) { setPage(page); return; }
  try {
    if (action === 'login') {
      state.user = await authService.signIn();
      await loadData();
      toast('歡迎回到 Jia Sa！');
      setPage('home');
    } else if (action === 'logout') {
      await authService.signOut();
      state.user = null;
      state.restaurants = [];
      state.records = [];
      state.preferences = defaultPreferences();
      clearDrawState();
      render();
    } else if (action === 'select-meal-time') {
      state.activeMealTime = button.dataset.mealTime;
      clearDrawState();
      render();
    } else if (action === 'draw') {
      await draw(false);
    } else if (action === 'reroll') {
      await draw(true);
    } else if (action === 'restart') {
      clearDrawState();
      render();
    } else if (action === 'adjust-conditions') {
      state.page = 'home';
      clearDrawState();
      render(true);
    } else if (action === 'calendar-prev') {
      shiftCalendarMonth(-1);
    } else if (action === 'calendar-next') {
      shiftCalendarMonth(1);
    } else if (action === 'calendar-today') {
      state.selectedHistoryDate = historyDateKey(new Date());
      state.historyMonth = state.selectedHistoryDate.slice(0, 7);
      render();
    } else if (action === 'calendar-date') {
      state.selectedHistoryDate = button.dataset.date;
      state.historyMonth = state.selectedHistoryDate.slice(0, 7);
      render();
    } else if (action === 'candidate-list') {
      setPage('candidates');
    } else if (action === 'add-restaurant') {
      openModal('restaurant');
    } else if (action === 'edit-restaurant') {
      const restaurant = state.restaurants.find(item => item.id === button.dataset.id);
      if (restaurant) openModal('restaurant', { ...restaurant });
    } else if (action === 'delete-restaurant') {
      if (!confirm('確定刪除此餐廳？用餐紀錄會保留。')) return;
      const card = button.closest('.restaurant-card');
      if (card) await animateCardOut(card); else await animateModalOut();
      await sync(() => dataService.deleteRestaurant(button.dataset.id));
      await loadData();
      state.modal = null;
      state.editing = null;
      clearDrawState();
      render();
      toast('餐廳已刪除。');
    } else if (action === 'record') {
      const restaurant = state.restaurants.find(item => item.id === button.dataset.id);
      openModal('record', restaurant ? { restaurantId: restaurant.id, restaurantSnapshot: { name: restaurant.name, address: restaurant.address || '' } } : null);
    } else if (action === 'edit-record') {
      const record = state.records.find(item => item.id === button.dataset.id);
      if (record) openModal('record', record);
    } else if (action === 'delete-record') {
      if (!confirm('確定刪除此用餐紀錄？此操作會更新餐廳冷卻狀態。')) return;
      await sync(() => dataService.deleteRecord(button.dataset.id));
      await loadData();
      await animateModalOut();
      state.modal = null;
      state.editing = null;
      clearDrawState();
      render();
      toast('用餐紀錄已刪除。');
    } else if (action === 'save-restaurant') {
      await saveRestaurantForm();
    } else if (action === 'save-record') {
      await saveRecordForm();
    } else if (action === 'reset-cooldown-defaults') {
      restoreCooldownDefaults();
    } else if (action === 'save-settings') {
      saveSettings();
    } else if (action === 'close-modal') {
      if (!state.saving && (event.target === button || button.classList.contains('modal-close'))) {
        await animateModalOut();
        state.modal = null;
        state.editing = null;
        state.restaurantDraftId = null;
        render();
      }
    } else if (action === 'add-pending-restaurant') {
      const name = state.pendingRestaurantName;
      state.pendingRestaurantName = '';
      openModal('restaurant', { name });
    } else if (action === 'skip-add-after-record') {
      await animateModalOut();
      state.modal = null;
      state.pendingRestaurantName = '';
      render();
    } else if (action === 'profile') {
      setPage('settings');
    }
  } catch (error) {
    toast(error.message || '操作失敗，請稍後再試。');
  }
});

root.addEventListener('input', event => {
  if (event.target.id === 'budget') {
    const filterChanged = saveSearchInputs();
    if (filterChanged) {
      const panel = document.querySelector('.result-panel');
      if (panel) panel.innerHTML = resultView();
      updateDrawControls();
    }
    if (event.target.value === '' || Number(event.target.value) >= 0) {
      const error = document.querySelector('#form-error');
      if (error) error.textContent = '';
    }
  }
  if (event.target.id === 'record-restaurant-search') {
    const choice = findRecordRestaurantChoice(event.target.value);
    const idInput = document.querySelector('#record-restaurant-id');
    const address = document.querySelector('#record-restaurant-address');
    if (idInput) idInput.value = choice?.id || '';
    if (address) address.textContent = choice ? `地址：${choice.address || '尚未記錄地址'}` : '若餐廳尚未加入清單，完成紀錄後可選擇立即新增。';
  }
});

root.addEventListener('submit', event => {
  event.preventDefault();
  if (event.target.id === 'restaurant-form') saveRestaurantForm();
  if (event.target.id === 'record-form') saveRecordForm();
});

root.addEventListener('keydown', event => {
  if (event.key !== 'Enter' || event.isComposing) return;
  const form = event.target.closest('#restaurant-form, #record-form');
  if (!form || event.target.matches('textarea,button,select,input[type="checkbox"],input[type="radio"]')) return;
  event.preventDefault();
  if (form.id === 'restaurant-form') saveRestaurantForm();
  if (form.id === 'record-form') saveRecordForm();
});

render();
authService.onChange(async user => {
  state.user = user;
  if (user) {
    try {
      await loadData();
    } catch (error) {
      toast(error.message || '載入資料失敗。');
    }
  } else {
    state.restaurants = [];
    state.records = [];
    state.preferences = defaultPreferences();
    state.candidates = [];
    state.shownIds = [];
    state.result = null;
  }
  render();
});
