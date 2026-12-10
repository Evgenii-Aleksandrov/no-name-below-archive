(() => {
  const params = new URLSearchParams(location.search);
  // Only a short slug reaches the store referrer, so a crafted link cannot inject other referrer fields.
  const src = /^[a-z0-9_-]{1,24}$/i.test(params.get('src') || '') ? params.get('src').toLowerCase() : 'direct';
  const ua = navigator.userAgent || '';
  // iPadOS reports a desktop Mac user agent; touch support tells them apart.
  const ios = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const android = !ios && /Android/i.test(ua);
  const langs = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || ''];
  const ru = langs.some((l) => /^(ru|be|kk)\b/i.test(l));

  const en = {
    eyebrow: 'Open beta', title: 'Descend into the depths', lede: 'Pick the store for your phone. The game is free.',
    iosSmall: 'iPhone & iPad', androidSmall: 'Android', androidHint: 'In Russia, in-game payments work best through RuStore.',
    communityTitle: 'Community', communityText: 'Bugs, ideas, builds and help for newcomers live in the beta group. News and patches go to the channel.',
    group: 'Beta group', channel: 'News channel', qr: 'Point your phone camera here to open this page on it.',
    archive: 'Game archive', shop: 'Shop', stores: 'Stores'
  };
  if (!ru) {
    document.documentElement.lang = 'en';
    document.title = 'No Name Below — download the game';
    document.querySelectorAll('[data-i18n]').forEach((el) => { const t = en[el.dataset.i18n]; if (t) el.textContent = t; });
    document.querySelectorAll('[data-i18n-label]').forEach((el) => el.setAttribute('aria-label', en[el.dataset.i18nLabel]));
  }

  const store = (id) => document.getElementById(id);
  const play = store('store-play');
  play.href += '&referrer=' + encodeURIComponent('utm_source=' + src + '&utm_medium=link_page');

  let order;
  if (ios) order = ['store-ios'];
  else if (android) order = ru ? ['store-rustore', 'store-play'] : ['store-play', 'store-rustore'];
  else order = ru ? ['store-ios', 'store-rustore', 'store-play'] : ['store-ios', 'store-play', 'store-rustore'];
  ['store-ios', 'store-rustore', 'store-play'].forEach((id) => { store(id).hidden = !order.includes(id); });
  // Moving the nodes (not CSS order) keeps keyboard and screen-reader order equal to what is shown.
  const list = document.querySelector('.stores');
  order.forEach((id) => list.appendChild(store(id)));
  if (ios || android) store(order[0]).classList.add('primary');
  if (android && ru) store('android-hint').hidden = false;
  if (!ios && !android) store('qr').hidden = false;

  // iPhone has one store, so go straight there; ?stay=1 keeps the page for sharing and checks.
  if (ios && params.get('stay') !== '1') location.replace(store('store-ios').href);
})();
