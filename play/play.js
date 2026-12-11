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
  const $ = (id) => document.getElementById(id);

  const en = {
    eyebrow: 'Open beta', title: 'Get the game', iosSmall: 'iPhone & iPad', androidSmall: 'Android',
    communityTitle: 'Community on Telegram', group: 'Beta group', channel: 'News',
    qr: 'Point your phone camera here to open this page on it.', archive: 'Game archive', shop: 'Shop', stores: 'Stores',
    apkOr: 'or directly', apkSmall: 'Android file · 1.0.0 · 1.3 GB', apkTitle: 'Download APK', apkHow: 'How to install',
    apkStep1: 'Download the file, preferably over Wi-Fi; about 4 GB of free space is needed.',
    apkStep2: 'Open it from the notification or the Downloads folder and tap Install.',
    apkStep3: 'If Android asks, allow installs from this browser.',
    apkNote: 'If the game is installed from Google Play, uninstall it first, then sign in to the same account to get your account progress back. Purchases are made in the game. New versions appear here.'
  };
  if (!ru) {
    document.documentElement.lang = 'en';
    document.title = 'No Name Below — download the game';
    document.querySelectorAll('[data-i18n]').forEach((el) => { const t = en[el.dataset.i18n]; if (t) el.textContent = t; });
    document.querySelectorAll('[data-i18n-label]').forEach((el) => el.setAttribute('aria-label', en[el.dataset.i18nLabel]));
  }

  $('store-play').href += '&referrer=' + encodeURIComponent('utm_source=' + src + '&utm_medium=link_page');

  let order;
  if (ios) order = ['store-ios'];
  else if (android) order = ru ? ['store-rustore', 'store-play'] : ['store-play', 'store-rustore'];
  else order = ru ? ['store-ios', 'store-rustore', 'store-play'] : ['store-ios', 'store-play', 'store-rustore'];
  ['store-ios', 'store-rustore', 'store-play'].forEach((id) => { $(id).hidden = !order.includes(id); });
  // Moving the nodes (not CSS order) keeps keyboard and screen-reader order equal to what is shown.
  const list = document.querySelector('.stores');
  order.forEach((id) => list.appendChild($(id)));
  if (ios || android) $(order[0]).classList.add('primary');
  if (ru) {
    const platform = ios ? 'ios' : android ? 'android' : 'desktop';
    document.querySelectorAll('[data-pay]').forEach((el) => { el.hidden = el.dataset.pay !== platform; });
    $('pay-hint').hidden = false;
  }
  if (!ios && !android) $('qr').hidden = false;
  $('apk').hidden = !android;

  // Outside Russia an iPhone has one choice, so go straight to the App Store; Russian visitors stay
  // to read how to pay through the site. ?stay=1 keeps the page for sharing and checks.
  if (ios && !ru && params.get('stay') !== '1') location.replace($('store-ios').href);
})();
