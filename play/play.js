(() => {
  const $ = id => document.getElementById(id);
  const params = new URLSearchParams(location.search);
  const langs = navigator.languages?.length ? navigator.languages : [navigator.language || ''];
  const ru = langs.some(l => /^(ru|be|kk)\b/i.test(l));
  let preference;
  try { preference = localStorage.getItem('nnb-archive-language'); } catch {}
  const lang = ['en','ru','zh-CN'].includes(preference) ? preference :
    ru ? 'ru' : /^zh\b/i.test(langs[0]) ? 'zh-CN' : 'en';
  const copy = {
    ru: { region: 'Российские витрины', ratings: ['оценка','оценки','оценок'] },
    en: {
      title: 'Download on iOS and Android', dungeons: 'dungeons', classes: 'subclasses', nodes: 'talents',
      skills: 'skills', items: 'items', affixes: 'affixes',
      league: 'League online', hour: 'past hour', get: 'Get it on', stores: 'Download for free', scan: 'QR code',
      gallery: 'Gameplay', fight: 'Combat', talents: 'Talent tree', inventory: 'Inventory', dungeon: 'Dungeon',
      chat: 'Player chat', news: 'News', pay: 'For purchases in Russia, visit',
      archive: 'Game archive', shop: 'Shop', close: 'Close', prev: 'Previous', next: 'Next',
      qr: 'Scan with your phone to open this page.', region: 'Russian storefronts', ratings: ['rating','ratings','ratings']
    },
    'zh-CN': {
      title: '下载 iOS 和安卓版本', dungeons: '个地下城', classes: '个进阶职业', nodes: '个天赋',
      skills: '个技能', items: '件装备', affixes: '个词缀',
      league: '联赛在线', hour: '近一小时', get: '免费下载', stores: '免费下载', scan: '二维码',
      gallery: '游戏截图', fight: '战斗', talents: '天赋树', inventory: '背包', dungeon: '地下城',
      chat: '玩家群', news: '新闻', pay: '在俄罗斯，请通过我们的网站购买游戏内商品',
      archive: '游戏图鉴', shop: '商店', close: '关闭', prev: '上一张', next: '下一张',
      qr: '用手机扫描二维码，在手机上打开此页。', region: '俄罗斯区商店', ratings: ['个评分','个评分','个评分']
    }
  }[lang];
  if (lang !== 'ru') {
    document.documentElement.lang = lang;
    document.title = 'No Name Below — ' + copy.title;
    document.querySelectorAll('[data-t]').forEach(el => el.textContent = copy[el.dataset.t]);
    document.querySelectorAll('[data-label]').forEach(el => el.setAttribute('aria-label', copy[el.dataset.label]));
  }
  $('pay-hint').hidden = !ru;
  const platform = document.documentElement.dataset.platform;
  $('scan').hidden = Boolean(platform);

  const api = 'https://api.nonamebelow.com/';
  // Last verified public data for the first paint and offline preview. Never keep an old version label.
  const snapshot = {
    ios: { rating: 4.96, count: 127, version: '1.0.10', checked: '2027-01-01T12:15:44Z' },
    play: { rating: 4.78, count: 482, version: '1.0.0', checked: '2027-01-01T12:15:45Z' }
  };
  const plurals = new Intl.PluralRules(lang);
  const format = n => n.toLocaleString(lang, {useGrouping: 'always'});
  function render(data) {
    const dates = [], versions = [];
    for (const store of platform ? [platform] : ['ios','play']) {
      const fresh = data?.[store];
      if (fresh && Date.parse(fresh.checked) >= Date.parse(snapshot[store].checked) &&
          Date.parse(fresh.checked) <= Date.now() + 3600000 &&
          Number.isInteger(fresh.count) && fresh.count > 0 && Number.isFinite(fresh.rating) &&
          fresh.rating >= 1 && fresh.rating <= 5 && /^\d+(\.\d+){1,3}$/.test(fresh.version)) snapshot[store] = fresh;
      const item = snapshot[store], date = new Date(item.checked);
      const score = $(store + '-score');
      score.style.setProperty('--rating', item.rating * 20 + '%');
      const plural = plurals.select(item.count);
      score.querySelector('strong').textContent = item.rating.toLocaleString(lang, {minimumFractionDigits: 2, maximumFractionDigits: 2});
      score.querySelector('small').textContent = format(item.count) + ' ' + copy.ratings[plural === 'one' ? 0 : plural === 'few' ? 1 : 2];
      dates.push(date.toLocaleDateString(lang));
      if (Date.now() - date < 48 * 3600000) versions.push((store === 'ios' ? 'iOS ' : 'Android ') + item.version);
    }
    const count = data?.league?.count;
    const age = Date.now() - Date.parse(data?.league?.checked);
    const current = Number.isSafeInteger(count) && count >= 0 && age >= -60000 && age < 300000;
    if (current) $('population').textContent = format(count);
    $('league').hidden = !current;
    $('versions').textContent = versions.join('  ·  ');
    $('asof').textContent = copy.region + ' · ' + (platform || dates[0] === dates[1] ? dates[0] :
      'App Store ' + dates[0] + ' · Google Play ' + dates[1]);
    document.querySelector('.stats').hidden = false;
  }
  render();
  const online = location.origin === 'https://nonamebelow.com';
  if (online) {
    let lastCheck = 0;
    async function update() {
      if (document.hidden || Date.now() - lastCheck < 55000) return;
      if (Date.now() - lastCheck > 180000) $('league').hidden = true;
      lastCheck = Date.now();
      const request = new AbortController();
      const timer = setTimeout(() => request.abort(), 9000);
      try {
        const response = await fetch(api + 'play-stores.json', {credentials:'omit', signal:request.signal});
        render(response.ok ? await response.json() : null);
      } catch { render(); }
      finally { clearTimeout(timer); }
    }
    update();
    setInterval(update, 60000);
    document.addEventListener('visibilitychange', update);
    window.addEventListener('pageshow', update);
  }

  const shots = Array.from(document.querySelectorAll('.shots a'));
  const strip = document.querySelector('.shots');
  function arrows() {
    $('back').disabled = strip.scrollLeft < 2;
    $('forward').disabled = strip.scrollLeft + strip.clientWidth >= strip.scrollWidth - 2;
  }
  $('forward').onclick = () => strip.scrollBy(strip.clientWidth, 0);
  $('back').onclick = () => strip.scrollBy(-strip.clientWidth, 0);
  strip.addEventListener('scroll', arrows, {passive:true});
  window.addEventListener('resize', arrows);
  arrows();
  const viewer = $('viewer');
  let current = 0, start;
  function show(index) {
    current = (index + shots.length) % shots.length;
    const link = shots[current];
    $('frame').src = link.href;
    $('caption').textContent = link.textContent + ' · ' + (current + 1) + ' / ' + shots.length;
  }
  shots.forEach((link, i) => link.addEventListener('click', e => {
    if (!viewer.showModal || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    show(i);
    viewer.showModal();
  }));
  $('prev').onclick = () => show(current - 1);
  $('next').onclick = () => show(current + 1);
  viewer.onkeydown = e => {
    if (e.key === 'ArrowLeft') show(current - 1);
    if (e.key === 'ArrowRight') show(current + 1);
  };
  $('frame').ontouchstart = e => { start = e.touches.length === 1 ? e.touches[0] : null; };
  $('frame').ontouchend = e => {
    if (!start || window.visualViewport?.scale > 1) return;
    const end = e.changedTouches[0], dx = end.clientX - start.clientX;
    if (Math.abs(dx) > Math.max(45, Math.abs(end.clientY - start.clientY))) show(current + (dx < 0 ? 1 : -1));
    start = null;
  };
  $('scan').onclick = () => $('qr').showModal();
  document.querySelectorAll('dialog').forEach(dialog => {
    dialog.querySelector('.close').onclick = () => dialog.close();
    // Chromium can suppress the first synthetic click immediately after a swipe.
    dialog.addEventListener('touchend', e => {
      const point = e.changedTouches[0];
      if (e.touches.length || !e.target.matches('button') ||
          document.elementFromPoint(point.clientX, point.clientY) !== e.target) return;
      e.preventDefault();
      e.target.click();
    }, {passive:false});
    dialog.onclick = e => { if (e.target === dialog) dialog.close(); };
  });

  function source() {
    const tag = [params.get('utm_source'), params.get('src')].find(v => /^[a-z0-9_-]{1,24}$/i.test(v || ''));
    if (tag) {
      const name = tag.toLowerCase();
      return new Map([['ig','instagram'],['yt','youtube'],['tt','tiktok'],['tg','telegram']]).get(name) || name;
    }
    let host = '';
    try { host = new URL(document.referrer).hostname.replace(/^www\./,''); } catch {}
    for (const [name, domains] of Object.entries({
      instagram:['instagram.com'], youtube:['youtube.com','youtu.be'], tiktok:['tiktok.com'],
      google:['google.com','google.ru','google.co.uk','google.de','google.fr','google.kz','google.by'],
      telegram:['t.me','telegram.me','telegram.org'], facebook:['facebook.com','fb.com'],
      yandex:['yandex.ru','ya.ru','yandex.com'], vk:['vk.com','vk.ru'], website:['nonamebelow.com']
    })) if (domains.some(d => host === d || host.endsWith('.' + d))) return name;
    if (host) return /^[a-z0-9.-]{1,64}$/.test(host) && !/^[\d.]+$/.test(host) ? host : 'other';
    if (/Instagram/i.test(navigator.userAgent)) return 'instagram';
    if (/TikTok|musical_ly|BytedanceWebview/i.test(navigator.userAgent)) return 'tiktok';
    return 'direct';
  }
  const src = source();
  $('store-play').href += '&referrer=' + encodeURIComponent('utm_source=' + src + '&utm_medium=link_page');
  if (!online) return;
  // Per tab and source, short-lived. No cookies, account IDs, raw URLs or advertising IDs.
  let visit;
  try { visit = JSON.parse(sessionStorage.getItem('nnb-play')); } catch {}
  function send(action) {
    if (!visit || visit.src !== src || !/^[a-f0-9]{24}$/.test(visit.id) || !(visit.until > Date.now())) {
      const id = Array.from(crypto.getRandomValues(new Uint8Array(12)), x => x.toString(16).padStart(2,'0')).join('');
      visit = {src, id, until:Date.now() + 1800000};
      try { sessionStorage.setItem('nnb-play', JSON.stringify(visit)); } catch {}
      if (action !== 'view') send('view');
    }
    fetch(api + 'play-event/' + action + '/' + src + '/' + visit.id,
      {method:'POST', credentials:'omit', referrerPolicy:'no-referrer', keepalive:true}).catch(() => {});
  }
  if (document.visibilityState === 'visible') send('view');
  else document.addEventListener('visibilitychange', function visible() {
    if (document.visibilityState === 'visible') {
      send('view');
      document.removeEventListener('visibilitychange', visible);
    }
  });
  document.querySelectorAll('[data-store]').forEach(link => {
    link.addEventListener('click', () => send(link.dataset.store));
    link.addEventListener('auxclick', e => { if (e.button === 1) send(link.dataset.store); });
  });
})();
