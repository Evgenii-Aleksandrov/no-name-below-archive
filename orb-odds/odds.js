'use strict';
// Renders data/items.json, data/texts.json and data/t/<table>.json built by tools/orb_odds/build_page.py.
const ORBS = ['orb_of_transmutation', 'orb_of_alteration', 'orb_of_augmentation', 'regal_orb', 'orb_of_alchemy',
  'chaos_orb', 'exalted_orb', 'orb_of_annulment', 'divine_orb', 'orb_of_regret'];
const SLOTS = ['right_hand', 'two_handed', 'left_hand', 'helmet', 'chest', 'gloves', 'legs', 'boots', 'belt', 'necklace', 'ring'];
const L = {
  ru: {
    title: 'Шансы сфер', download: 'Скачать игру',
    lead1: 'Эта страница показывает, что и с какой вероятностью дают сферы в офлайн-режиме игры. Наборы сфер, которые продаются за Печати Имени, всегда содержат ровно то, что указано ниже, — случайности в самой покупке нет. Случайность есть, когда сферу применяют к предмету.',
    lead2: 'Все шансы рассчитаны точно по данным и правилам самой игры, а не по выборке бросков.',
    packs_h: 'Наборы сфер', packs_note: 'Состав каждого набора фиксирован. Сферы попадают только в общий тайник офлайн-героев и в лигу не переносятся.',
    orbs_h: 'Как работает каждая сфера', orbs_note: 'Распределение числа свойств указано для предмета, у которого есть место и для префиксов, и для суффиксов. Точные цифры для каждого предмета — в таблице ниже.',
    rules_h: 'Общие правила случайности',
    rule_weight: 'Каждое новое свойство выбирается с вероятностью, пропорциональной его весу, среди свойств, разрешённых для этой основы предмета и её уровня.',
    rule_group: 'Свойства одной группы взаимоисключающие: если одно из них уже выпало, остальные из этой группы в этот раз не выпадут. Поэтому шанс в таблице — это шанс появиться хотя бы одним из выборов.',
    rule_count: 'Число префиксов и число суффиксов выбираются равновероятно: у магического предмета от 0 до 1 каждого, но всего не меньше одного свойства; у редкого от 1 до 3 каждого, но всего не меньше трёх.',
    rule_values: 'Каждое числовое значение свойства равновероятно в пределах своего диапазона, указанного в таблице. Целые значения (уровни навыков, число снарядов) округляются вниз: каждое целое от нижней границы до значения на единицу меньше верхней выпадает с равным шансом, а верхняя граница — только при точном совпадении, то есть практически никогда.',
    rule_lock: 'Закреплённые перековкой свойства сферы не меняют и не убирают.',
    table_h: 'Свойства и их шансы по предметам',
    table_note: 'Выберите тип и основу предмета. Для основы T8 можно указать ранг предмета из Атласа от T9 до T24. Смотрите ранг в карточке вещи.',
    pick_slot: 'Тип', pick_item: 'Основа предмета', pick_source: 'Где добыт',
    tab_magic: 'Магический предмет', tab_rare: 'Редкий предмет',
    col_affix: 'Свойство', col_tier: 'Ранг', col_weight: 'Вес',
    reroll_m: 'Шанс в переброске: Тоска, Сомнение', reroll_r: 'Шанс в переброске: Желание, Тревога',
    add_m: 'Доля веса: Надежда', add_r: 'Доля веса: Гордость, Честолюбие',
    table_foot: '«Доля веса» — вес свойства, делённый на сумму весов всех свойств этой основы. Сфера надежды, гордости или честолюбия выбирает новое свойство с шансом «вес свойства / сумма весов свойств, которые ещё можно добавить»: свойства групп, уже стоящих на предмете, и свойства заполненной стороны исключаются, поэтому реальный шанс каждого оставшегося свойства выше доли в таблице в одно и то же число раз.',
    prefixes: 'Префиксы', suffixes: 'Суффиксы', campaign: 'Кампания', atlas: (s, t) => `Атлас · ранг T${t}`,
    count: 'Число свойств после переброски', uniques: (p) => `Сфера желания: с шансом ${p} предмет становится уникальным вместо редкого:`,
    none: 'Для этой основы нет свойств такого типа.', foot: (d, v) => `Данные игры: версия контента ${v}, страница собрана ${d}.`,
    seals: 'Печатей', respec: 'Сферы раскаяния',
    packs: { orbs_cache: 'Тайник пустоты', orbs_hoard: 'Запас собирателя', orbs_vault: 'Хранилище спуска', orbs_archive: 'Затонувший архив', orbs_trove: 'Сокровищница бездны' },
    slots: { right_hand: 'Одноручное оружие', two_handed: 'Двуручное оружие', left_hand: 'Щит и вторая рука', helmet: 'Шлем', chest: 'Доспех', gloves: 'Перчатки', legs: 'Поножи', boots: 'Сапоги', belt: 'Пояс', necklace: 'Амулет', ring: 'Кольцо' },
    orb: {
      orb_of_transmutation: ['Превращает обычный предмет в магический и даёт ему случайные свойства.', '1 свойство — 75%, 2 свойства — 25%.'],
      orb_of_alteration: ['Заново выбирает все незакреплённые свойства магического предмета.', '1 свойство — 75%, 2 свойства — 25%.'],
      orb_of_augmentation: ['Добавляет одно случайное свойство магическому предмету, у которого есть свободное место.', 'Одно свойство, по весу среди разрешённых.'],
      regal_orb: ['Делает магический предмет редким: сохраняет его свойства и добавляет одно случайное.', 'Одно свойство, по весу среди разрешённых.'],
      orb_of_alchemy: ['Превращает обычный предмет в редкий со случайными свойствами. С шансом {u} вместо этого делает его уникальным предметом той же основы.', '3 свойства — 33,3%, 4 — 33,3%, 5 — 22,2%, 6 — 11,1%.'],
      chaos_orb: ['Заново выбирает все незакреплённые свойства редкого предмета.', '3 свойства — 33,3%, 4 — 33,3%, 5 — 22,2%, 6 — 11,1%.'],
      exalted_orb: ['Добавляет одно случайное свойство редкому предмету, у которого есть свободное место.', 'Одно свойство, по весу среди разрешённых.'],
      orb_of_annulment: ['Убирает одно незакреплённое свойство.', 'Каждое незакреплённое свойство убирается с равным шансом: 1 из их числа.'],
      divine_orb: ['Заново выбирает числовые значения незакреплённых свойств, не меняя сами свойства.', 'Каждое значение равновероятно в своём диапазоне.'],
      orb_of_regret: ['Даёт одно очко сброса талантов, навыков или подкласса.', 'Без случайности.'],
    },
  },
  en: {
    title: 'Orb odds', download: 'Get the game',
    lead1: 'This page shows what orbs do in the offline game and with what probability. Orb packs sold for Name Seals always contain exactly what is listed below: the purchase itself has no randomness. Randomness happens when an orb is used on an item.',
    lead2: 'Every chance is computed exactly from the game’s own data and rules, not from sampled rolls.',
    packs_h: 'Orb packs', packs_note: 'Each pack has fixed contents. The orbs go only to the offline heroes’ shared stash and never reach the league.',
    orbs_h: 'What each orb does', orbs_note: 'Affix counts are given for an item with room for both prefixes and suffixes. Exact figures for every item are in the table below.',
    rules_h: 'General rules',
    rule_weight: 'Each new affix is chosen with probability proportional to its weight among the affixes allowed for that item base and its level.',
    rule_group: 'Affixes of one group exclude each other: once one is rolled, the rest of its group cannot roll on that item this time. The table therefore gives the chance to appear in any of the draws.',
    rule_count: 'The numbers of prefixes and suffixes are each chosen with equal probability: 0 to 1 of each on a magic item, at least one affix in total; 1 to 3 of each on a rare item, at least three in total.',
    rule_values: 'Every numeric value is equally likely anywhere in its range shown in the table. Whole-number values (skill levels, projectile count) are rounded down: each whole number from the lower bound to one below the upper bound is equally likely, and the upper bound itself only appears on an exact match, that is, practically never.',
    rule_lock: 'Affixes locked by reforging are never changed or removed by orbs.',
    table_h: 'Affixes and their chances by item',
    table_note: 'Choose an item type and base. For a T8 base, select the Atlas item rank shown on the item, from T9 to T24.',
    pick_slot: 'Type', pick_item: 'Item base', pick_source: 'Found in',
    tab_magic: 'Magic item', tab_rare: 'Rare item',
    col_affix: 'Affix', col_tier: 'Rank', col_weight: 'Weight',
    reroll_m: 'Chance on reroll: Longing, Doubt', reroll_r: 'Chance on reroll: Desire, Anxiety',
    add_m: 'Weight share: Hope', add_r: 'Weight share: Pride, Ambition',
    table_foot: '“Weight share” is the affix weight divided by the total weight of all affixes for this base. An Orb of Hope, Pride or Ambition picks the new affix with chance “affix weight / total weight of the affixes that can still be added”: affixes of groups already on the item and of a full side are excluded, so every remaining affix’s real chance is its table share multiplied by the same factor.',
    prefixes: 'Prefixes', suffixes: 'Suffixes', campaign: 'Campaign', atlas: (s, t) => `Atlas · rank T${t}`,
    count: 'Affix count after a reroll', uniques: (p) => `Orb of Desire: with a ${p} chance the item becomes unique instead of rare:`,
    none: 'No affixes of this kind for this base.', foot: (d, v) => `Game data: content version ${v}, page built ${d}.`,
    seals: 'Seals', respec: 'Orbs of Remorse',
    packs: { orbs_cache: 'Hollow Cache', orbs_hoard: 'Scavenger’s Hoard', orbs_vault: 'Descent Vault', orbs_archive: 'Sunken Archive', orbs_trove: 'The Abyss Trove' },
    slots: { right_hand: 'One-handed weapon', two_handed: 'Two-handed weapon', left_hand: 'Shield and off-hand', helmet: 'Helmet', chest: 'Body armour', gloves: 'Gloves', legs: 'Legs', boots: 'Boots', belt: 'Belt', necklace: 'Amulet', ring: 'Ring' },
    orb: {
      orb_of_transmutation: ['Turns a normal item into a magic item with random affixes.', '1 affix 75%, 2 affixes 25%.'],
      orb_of_alteration: ['Rerolls all unlocked affixes of a magic item.', '1 affix 75%, 2 affixes 25%.'],
      orb_of_augmentation: ['Adds one random affix to a magic item that has room.', 'One affix, by weight among those allowed.'],
      regal_orb: ['Turns a magic item rare: keeps its affixes and adds one random affix.', 'One affix, by weight among those allowed.'],
      orb_of_alchemy: ['Turns a normal item into a rare item with random affixes. With a {u} chance it becomes a unique item of the same base instead.', '3 affixes 33.3%, 4 33.3%, 5 22.2%, 6 11.1%.'],
      chaos_orb: ['Rerolls all unlocked affixes of a rare item.', '3 affixes 33.3%, 4 33.3%, 5 22.2%, 6 11.1%.'],
      exalted_orb: ['Adds one random affix to a rare item that has room.', 'One affix, by weight among those allowed.'],
      orb_of_annulment: ['Removes one unlocked affix.', 'Each unlocked affix is equally likely to be removed.'],
      divine_orb: ['Rerolls the values of unlocked affixes without changing the affixes.', 'Each value is equally likely anywhere in its range.'],
      orb_of_regret: ['Grants one refund point for talents, skills or a subclass.', 'No randomness.'],
    },
  },
  zh: {
    title: '宝珠概率', download: '下载游戏',
    lead1: '本页说明离线模式中各种宝珠的效果及其概率。用名之印购买的宝珠礼包内容固定，与下方列出的完全一致，购买本身没有随机性。随机性只在对物品使用宝珠时出现。',
    lead2: '所有概率均依据游戏本身的数据和规则精确计算，而非抽样统计。',
    packs_h: '宝珠礼包', packs_note: '每个礼包内容固定。宝珠仅存入离线英雄的共享仓库，不会进入联赛。',
    orbs_h: '各宝珠的效果', orbs_note: '词缀数量分布适用于前缀和后缀都有空位的物品。每件物品的精确数据见下表。',
    rules_h: '通用随机规则',
    rule_weight: '每个新词缀按权重比例，从该物品基底及其等级允许的词缀中抽取。',
    rule_group: '同组词缀互斥：一旦抽中其中一个，同组其余词缀本次不会再出现。因此表中给出的是在任一次抽取中出现的概率。',
    rule_count: '前缀和后缀的数量分别等概率决定：魔法物品各 0–1 个，合计至少 1 个；稀有物品各 1–3 个，合计至少 3 个。',
    rule_values: '每个数值在表中所示范围内等概率取值。整数值（技能等级、投射物数量）向下取整：从下限到上限减一的每个整数概率相同，上限本身只在恰好取到时出现，实际上几乎不会出现。',
    rule_lock: '经重铸锁定的词缀不会被宝珠改变或移除。',
    table_h: '各物品的词缀及概率',
    table_note: '选择物品类型和基底。对于 T8 基底，可按物品面板所示选择 T9 至 T24 的图鉴物品品阶。',
    pick_slot: '类型', pick_item: '物品基底', pick_source: '来源',
    tab_magic: '魔法物品', tab_rare: '稀有物品',
    col_affix: '词缀', col_tier: '等级', col_weight: '权重',
    reroll_m: '重随概率：思念、疑虑', reroll_r: '重随概率：欲望、焦虑',
    add_m: '权重占比：希望', add_r: '权重占比：骄傲、雄心',
    table_foot: '“权重占比”为该词缀权重除以该基底全部词缀的权重总和。希望、骄傲或雄心宝珠按“词缀权重 / 仍可添加词缀的权重总和”抽取新词缀：物品上已有词缀所在的组以及已满一侧的词缀会被排除，因此其余每个词缀的实际概率是表中占比乘以同一个倍数。',
    prefixes: '前缀', suffixes: '后缀', campaign: '战役', atlas: (s, t) => `图鉴 · 品阶 T${t}`,
    count: '重随后的词缀数量', uniques: (p) => `欲望宝珠：有 ${p} 的概率使物品变为传奇物品而非稀有物品：`,
    none: '该基底没有此类词缀。', foot: (d, v) => `游戏数据：内容版本 ${v}，页面生成于 ${d}。`,
    seals: '名之印', respec: '悔悟宝珠',
    packs: { orbs_cache: '空洞藏匣', orbs_hoard: '拾荒者的宝藏', orbs_vault: '下行宝库', orbs_archive: '沉没档案库', orbs_trove: '深渊宝藏' },
    slots: { right_hand: '单手武器', two_handed: '双手武器', left_hand: '盾牌与副手', helmet: '头盔', chest: '胸甲', gloves: '手套', legs: '腿甲', boots: '靴子', belt: '腰带', necklace: '项链', ring: '戒指' },
    orb: {
      orb_of_transmutation: ['将普通物品变为带随机词缀的魔法物品。', '1 个词缀 75%，2 个词缀 25%。'],
      orb_of_alteration: ['重随魔法物品所有未锁定的词缀。', '1 个词缀 75%，2 个词缀 25%。'],
      orb_of_augmentation: ['为有空位的魔法物品添加 1 个随机词缀。', '1 个词缀，按允许词缀的权重抽取。'],
      regal_orb: ['将魔法物品升为稀有：保留其词缀并添加 1 个随机词缀。', '1 个词缀，按允许词缀的权重抽取。'],
      orb_of_alchemy: ['将普通物品变为带随机词缀的稀有物品。有 {u} 的概率改为变成同基底的传奇物品。', '3 个词缀 33.3%，4 个 33.3%，5 个 22.2%，6 个 11.1%。'],
      chaos_orb: ['重随稀有物品所有未锁定的词缀。', '3 个词缀 33.3%，4 个 33.3%，5 个 22.2%，6 个 11.1%。'],
      exalted_orb: ['为有空位的稀有物品添加 1 个随机词缀。', '1 个词缀，按允许词缀的权重抽取。'],
      orb_of_annulment: ['移除 1 个未锁定的词缀。', '每个未锁定词缀被移除的概率相同。'],
      divine_orb: ['在不改变词缀的情况下重随未锁定词缀的数值。', '每个数值在其范围内等概率取值。'],
      orb_of_regret: ['获得 1 点天赋、技能或子职业重置点。', '无随机性。'],
    },
  },
};
const LOC = { ru: 'ru', en: 'en', zh: 'zh_CN' };
const state = { lang: 'ru', data: null, texts: null, tables: {}, slot: '', item: '', source: 0, tab: 'r' };
const $ = (s) => document.querySelector(s);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const t = (k) => L[state.lang][k];
const name = (n) => (n && (n[LOC[state.lang]] || n.en)) || '';
const pct = (p) => {
  if (p <= 0) return '0%';
  if (p < 0.0001) return state.lang === 'ru' ? '<0,01%' : '<0.01%';
  const v = p * 100;
  const text = String(Number(v.toFixed(v >= 10 ? 1 : v >= 1 ? 2 : 3)));
  return (state.lang === 'ru' ? text.replace('.', ',') : text) + '%';
};
const num = (v) => String(v).replace(/\B(?=(\d{3})+(?!\d))/g, state.lang === 'ru' ? ' ' : ',');

function pickLang() {
  const saved = localStorage.getItem('orb-odds-lang');
  if (saved && L[saved]) return saved;
  const nav = (navigator.language || 'en').toLowerCase();
  return nav.startsWith('ru') ? 'ru' : nav.startsWith('zh') ? 'zh' : 'en';
}

function renderStatic() {
  document.documentElement.lang = state.lang === 'zh' ? 'zh' : state.lang;
  document.title = 'No Name Below — ' + t('title');
  document.querySelectorAll('[data-t]').forEach((n) => { n.textContent = t(n.dataset.t); });
  document.querySelectorAll('[data-lang]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lang === state.lang)));
  const meta = state.data.meta;
  const packs = $('#packs'); packs.replaceChildren();
  for (const pack of meta.packs) {
    const card = el('article', 'pack');
    const art = el('img', 'art'); art.alt = ''; art.src = pack.id === 'orbs_respec' ? 'img/orb_of_regret.webp' : `img/${pack.id}.webp`;
    const head = el('div');
    head.append(el('h3', '', pack.id === 'orbs_respec' ? t('respec') : t('packs')[pack.id]));
    const price = el('p', 'price'); const seal = el('img'); seal.src = 'img/seal.webp'; seal.alt = '';
    price.append(seal, document.createTextNode(`${num(pack.price)} ${t('seals')}`)); head.append(price);
    const grants = el('div', 'grants');
    for (const orb of ORBS) {
      if (!pack.grants[orb]) continue;
      const g = el('div', 'grant'); g.title = name(meta.orbs[orb]);
      const icon = el('img'); icon.src = `img/${orb}.webp`; icon.alt = name(meta.orbs[orb]);
      g.append(icon, el('b', '', num(pack.grants[orb]))); grants.append(g);
    }
    card.append(art, head, grants); packs.append(card);
  }
  const orbs = $('#orbs'); orbs.replaceChildren();
  const unique = pct(meta.unique_chance);
  for (const orb of ORBS) {
    const card = el('article', 'orb');
    const icon = el('img'); icon.src = `img/${orb}.webp`; icon.alt = '';
    const body = el('div'); const [what, dist] = t('orb')[orb];
    body.append(el('h3', '', name(meta.orbs[orb])), el('p', '', what.replace('{u}', unique)), el('div', 'dist', dist));
    card.append(icon, body); orbs.append(card);
  }
  $('#foot').textContent = t('foot')(meta.date, meta.content);
  renderPickers();
}

function renderPickers() {
  const items = state.data.items;
  const slot = $('#slot'); slot.replaceChildren();
  for (const s of SLOTS) if (items.some((i) => i.slot === s)) slot.append(new Option(t('slots')[s] || s, s));
  if (!state.slot) state.slot = slot.options[0].value;
  slot.value = state.slot;
  const list = items.filter((i) => i.slot === state.slot).sort((a, b) => a.tier - b.tier || name(a.name).localeCompare(name(b.name)));
  const item = $('#item'); item.replaceChildren();
  for (const i of list) item.append(new Option(`T${i.tier} · ${name(i.name)}`, i.id));
  if (!list.some((i) => i.id === state.item)) state.item = list[0].id;
  item.value = state.item;
  const current = items.find((i) => i.id === state.item);
  const source = $('#source'); source.replaceChildren(); source.append(new Option(t('campaign'), 0));
  (current.a || []).forEach((stage, k) => { if (stage) source.append(new Option(t('atlas')(k + 1, 8 + k + 1), k + 1)); });
  if (![...source.options].some((o) => Number(o.value) === state.source)) state.source = 0;
  source.value = state.source;
  renderTable();
}

async function table(id) {
  if (!state.tables[id]) state.tables[id] = fetch(`data/t/${id}.json`).then((r) => r.json());
  return state.tables[id];
}

async function renderTable() {
  const item = state.data.items.find((i) => i.id === state.item);
  const pair = state.source ? item.a[state.source - 1] : [item.m, item.r];
  const id = state.tab === 'm' ? pair[0] : pair[1];
  $('#tab-m').setAttribute('aria-selected', String(state.tab === 'm'));
  $('#tab-r').setAttribute('aria-selected', String(state.tab === 'r'));
  $('#col-reroll').textContent = state.tab === 'm' ? t('reroll_m') : t('reroll_r');
  $('#col-add').textContent = state.tab === 'm' ? t('add_m') : t('add_r');
  $('#col-reroll').className = 'n'; $('#col-add').className = 'n';
  const body = $('#affixes tbody'); const summary = $('#summary');
  if (!id) { body.replaceChildren(); summary.textContent = t('none'); return; }
  const token = `${state.item}|${state.source}|${state.tab}`;
  const data = await table(id);
  if (token !== `${state.item}|${state.source}|${state.tab}`) return;
  summary.replaceChildren();
  const counts = el('div'); counts.append(el('b', '', t('count') + ': '));
  counts.append(document.createTextNode(data.c.map(([n, p]) => `${n} — ${pct(p)}`).join(' · ')));
  summary.append(counts);
  if (state.tab === 'r' && item.u.length && !state.source) {
    const u = el('div'); u.append(el('b', '', t('uniques')(pct(state.data.meta.unique_chance)) + ' '));
    u.append(document.createTextNode(item.u.map(([n, w]) => `${name(n)} — ${pct(w * state.data.meta.unique_chance)}`).join(' · ')));
    summary.append(u);
  }
  const rows = [];
  let side = -1;
  for (const [key, s, tier, weight, reroll, add] of data.r) {
    if (s !== side) { side = s; const tr = el('tr', 'side'); const td = el('td', '', s ? t('suffixes') : t('prefixes')); td.colSpan = 5; tr.append(td); rows.push(tr); }
    const tr = el('tr');
    const text = state.texts[key]; const label = (text && (text[LOC[state.lang]] || text.en)) || key;
    tr.append(el('td', '', label), el('td', 'n', `T${tier}`), el('td', 'n', String(weight)), el('td', 'n', pct(reroll)), el('td', 'n', pct(add)));
    rows.push(tr);
  }
  body.replaceChildren(...rows);
}

async function main() {
  state.lang = pickLang();
  const [data, texts] = await Promise.all([fetch('data/items.json', {cache: 'no-cache'}).then((r) => r.json()), fetch('data/texts.json', {cache: 'no-cache'}).then((r) => r.json())]);
  state.data = data; state.texts = texts;
  document.querySelectorAll('[data-lang]').forEach((b) => b.addEventListener('click', () => {
    state.lang = b.dataset.lang; localStorage.setItem('orb-odds-lang', state.lang); renderStatic();
  }));
  $('#slot').addEventListener('change', (e) => { state.slot = e.target.value; state.item = ''; state.source = 0; renderPickers(); });
  $('#item').addEventListener('change', (e) => { state.item = e.target.value; state.source = 0; renderPickers(); });
  $('#source').addEventListener('change', (e) => { state.source = Number(e.target.value); renderTable(); });
  $('#tab-m').addEventListener('click', () => { state.tab = 'm'; renderTable(); });
  $('#tab-r').addEventListener('click', () => { state.tab = 'r'; renderTable(); });
  renderStatic();
}
main();
