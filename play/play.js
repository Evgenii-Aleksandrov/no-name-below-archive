(() => {
  const params = new URLSearchParams(location.search);
  // Only a short slug reaches the store referrer, so a crafted link cannot inject other referrer fields.
  const src = /^[a-z0-9_-]{1,24}$/i.test(params.get('src') || '') ? params.get('src').toLowerCase() : 'direct';
  const ua = navigator.userAgent || '';
  // iPadOS reports a desktop Mac user agent; touch support tells them apart.
  const ios = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const android = !ios && /Android/i.test(ua);
  const langs = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || ''];
  let preference;
  try { preference = localStorage.getItem('nnb-archive-language'); } catch {}
  const ru = langs.some((l) => /^(ru|be|kk)\b/i.test(l));
  const language = ['ru', 'en', 'zh-CN'].includes(preference) ? preference :
    ru ? 'ru' : /^zh\b/i.test(langs[0]) ? 'zh-CN' : 'en';
  const $ = (id) => document.getElementById(id);

  const en = {
    eyebrow: 'The Long Night', title: 'Get the game',
    communityTitle: 'Community on Telegram', group: 'Player chat', channel: 'News',
    qr: 'Point your phone camera here to open this page on it.', archive: 'Game archive', shop: 'Shop', stores: 'Stores'
  };
  const zh = {
    eyebrow: '长夜', title: '下载游戏', communityTitle: 'Telegram 社区', group: '玩家群', channel: '新闻',
    qr: '用手机相机扫描二维码，在手机上打开此页。', archive: '游戏图鉴', shop: '商店', stores: '应用商店'
  };
  if (language !== 'ru') {
    const copy = language === 'zh-CN' ? zh : en;
    document.documentElement.lang = language;
    document.title = 'No Name Below — ' + copy.title;
    document.querySelectorAll('[data-i18n]').forEach((el) => { const t = copy[el.dataset.i18n]; if (t) el.textContent = t; });
    document.querySelectorAll('[data-i18n-label]').forEach((el) => el.setAttribute('aria-label', copy[el.dataset.i18nLabel]));
  }

  $('store-play').href += '&referrer=' + encodeURIComponent('utm_source=' + src + '&utm_medium=link_page');

  $('store-ios').hidden = android;
  $('store-play').hidden = ios;
  if (ios) $('store-ios').classList.add('primary');
  if (android) $('store-play').classList.add('primary');
  if (ru && language !== 'ru') $('pay-hint').querySelector('span').textContent =
    language === 'zh-CN' ? '在俄罗斯，请通过我们的网站购买游戏内商品' : 'In Russia, make in-game purchases on our website';
  $('pay-hint').hidden = !ru;
  if (!ios && !android) $('qr').hidden = false;

  // Outside Russia an iPhone has one choice, so go straight to the App Store; Russian visitors stay
  // to read how to pay through the site. ?stay=1 keeps the page for sharing and checks.
  if (ios && !ru && language !== 'ru' && params.get('stay') !== '1') location.replace($('store-ios').href);
})();
