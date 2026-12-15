// 화면 처리. 판정 로직은 yaku.js에 있다.
(function () {
  'use strict';

  const Y = window.Yaku;

  // 마작패 이미지를 tiles/ 폴더에 넣은 뒤 true로 바꾸면 글자 대신 이미지로 표시한다.
  // 파일 이름: m1~m9(만), p1~p9(통), s1~s9(삭), z1~z7(동남서북백발중) .svg
  const USE_TILE_IMAGES = true;

  const STORAGE_KEY = 'best-mahjong:state';
  const MAX_MELDS = 4;
  const MAX_HAND = 14;
  const SUIT_ORDER = 'mpsz';
  const DEFAULT_STATE = { roundWind: 1, seatWind: 1, riichi: false, melds: [], hand: [], pickType: 'pon', pickSuit: 'm', pickFrom: 'left', showNumbers: true };

  const state = Object.assign({}, DEFAULT_STATE, load());

  function load() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
    } catch {
      return {};
    }
  }
  function save() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }

  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => document.querySelectorAll(sel);

  function tileHTML(suit, num) {
    const name = Y.tileName(suit, num);
    if (USE_TILE_IMAGES) {
      // 수패는 오른쪽 위에 숫자 배지 (헤더의 "숫자" 토글로 켜고 끔)
      const badge = suit === 'z' ? '' : `<i class="tile-num">${num}</i>`;
      return `<span class="tile-wrap"><img class="tile" src="tiles/${Y.tileId(suit, num)}.svg" alt="${name}">${badge}</span>`;
    }
    return `<span class="tile tile-${suit}">${name}</span>`;
  }

  const backHTML = () => '<span class="tile tile-back"></span>';

  // 작탁에 놓인 후로 패. 울어 온 패는 가로로 눕히고(상가 왼쪽, 대면 가운데, 하가 오른쪽), 안깡은 양 끝을 뒤집는다.
  function tableMeldHTML(m, i) {
    const nums = m.type === 'chi' ? Y.meldTiles(m) : Array(m.type === 'pon' ? 3 : 4).fill(m.num);
    const from = m.type === 'chi' ? 'left' : m.from || 'left';
    const rotIndex = from === 'left' ? 0 : from === 'across' ? 1 : nums.length - 1;
    const tiles = nums
      .map((n, k) => {
        if (m.type === 'ankan') return k === 0 || k === 3 ? backHTML() : tileHTML(m.suit, n);
        return k === rotIndex ? `<span class="rot">${tileHTML(m.suit, n)}</span>` : tileHTML(m.suit, n);
      })
      .join('');
    return `<button type="button" class="t-meld" data-remove="${i}" title="${Y.meldName(m)} · 눌러서 삭제">${tiles}</button>`;
  }

  // ---- 작탁 ----
  const W = Y.HONOR_NAMES; // 1동 2남 3서 4북
  const relWind = (offset) => ((state.seatWind - 1 + offset) % 4) + 1; // 0 나, 1 하가, 2 대면, 3 상가

  function renderTable() {
    const seat = (offset, pos) => {
      const w = relWind(offset);
      const cls = `seat seat-${pos} ${w === 1 ? 'dealer' : ''}`;
      const label = `${W[w]}${w === 1 ? '<small>친</small>' : ''}`;
      return offset === 0
        ? `<button type="button" class="${cls} mine" data-act="seat" title="자풍 바꾸기">${label}</button>`
        : `<span class="${cls}">${label}</span>`;
    };
    $('#center').innerHTML = `
      <button type="button" class="round" data-act="round" title="장풍 바꾸기">${W[state.roundWind]}<small>장</small></button>
      ${seat(0, 'bottom')}${seat(1, 'right')}${seat(2, 'top')}${seat(3, 'left')}`;

    $('#stick').classList.toggle('on', state.riichi);

    const hand = state.hand
      .map((id, i) => `<button type="button" class="hand-tile" data-hand-index="${i}" aria-label="빼기">${tileHTML(id[0], +id.slice(1))}</button>`)
      .join('');
    const melds = state.melds.map(tableMeldHTML).join('');
    $('#me').innerHTML =
      hand || melds
        ? `<div class="t-hand">${hand}</div><div class="t-melds">${melds}</div>`
        : '<span class="empty">아래에서 손패와 후로를 넣으면 여기에 놓입니다.</span>';
  }

  // 상대 손패 (장식)
  function renderOpponents() {
    const backs = '<span class="mini"></span>'.repeat(13);
    $$('.opp').forEach((el) => (el.innerHTML = backs));
  }

  // ---- 손패 ----
  // 손패는 'm3' 같은 패 id 배열. 후로 1개당 손패 최대치가 3장 줄어든다 (깡도 3장으로 계산).
  const handMax = (meldCount = state.melds.length) => MAX_HAND - 3 * meldCount;
  const tileKey = (id) => SUIT_ORDER.indexOf(id[0]) * 10 + +id.slice(1);
  const sortHand = () => state.hand.sort((a, b) => tileKey(a) - tileKey(b));

  // 후로 + 손패에 쓰인 패 개수
  function usedCounts(melds = state.melds, hand = state.hand) {
    const counts = Y.tileCounts(melds);
    for (const id of hand) counts[id] = (counts[id] || 0) + 1;
    return counts;
  }
  const withinFour = (counts) => Object.values(counts).every((c) => c <= 4);

  function canAddTile(id) {
    return state.hand.length < handMax() && (usedCounts()[id] || 0) < 4;
  }

  function canAdd(meld) {
    if (state.melds.length >= MAX_MELDS) return false;
    if (state.hand.length > handMax(state.melds.length + 1)) return false; // 손패를 먼저 줄여야 함
    return withinFour(usedCounts([...state.melds, meld]));
  }

  function renderHand() {
    const max = handMax();
    $('#hand-count').textContent = `${state.hand.length}/${max}장`;

    let html = '';
    for (const suit of SUIT_ORDER) {
      html += '<div class="palette-row">';
      for (let n = 1; n <= (suit === 'z' ? 7 : 9); n++) {
        const id = Y.tileId(suit, n);
        html += `<button type="button" class="palette-tile" data-tile="${id}" ${canAddTile(id) ? '' : 'disabled'}>${tileHTML(suit, n)}</button>`;
      }
      html += '</div>';
    }
    $('#palette').innerHTML = html;
  }

  // ---- 예시 ----
  function groupHTML(g, caption) {
    const tiles = g.tiles.map(([s, n]) => tileHTML(s, n)).join('');
    return `<span class="ex-group ex-${g.kind}"><span class="ex-row">${tiles}</span>${caption ? `<small>${caption}</small>` : ''}</span>`;
  }

  function exampleHTML(ex, good) {
    const captions = { hand: '', called: '후로', ankan: '안깡' };
    const groups = window.Examples.parse(ex.hand).map((g) => groupHTML(g, captions[g.kind])).join('');
    const win = ex.win ? groupHTML(window.Examples.parse(ex.win)[0], '화료패') : '';
    return `<div class="example ${good ? 'ex-good' : 'ex-bad'}">
      <div class="ex-label">${good ? '○ 성립 예' : '✕ 불성립 예'}</div>
      <div class="ex-tiles">${groups}${win ? `<span class="ex-plus">+</span>${win}` : ''}</div>
      <p class="ex-note">${ex.note}</p>
    </div>`;
  }

  // ---- 입력 영역 ----
  function renderControls() {
    const isOpen = state.melds.some(Y.isOpenMeld);

    const riichi = $('#riichi');
    riichi.checked = state.riichi;
    riichi.disabled = isOpen;

    // 리치 후에는 안깡만 가능, 치는 자패 불가
    if (state.riichi) state.pickType = 'ankan';
    if (state.pickType === 'chi' && state.pickSuit === 'z') state.pickSuit = 'm';

    $$('[data-type]').forEach((el) => {
      el.classList.toggle('active', el.dataset.type === state.pickType);
      el.disabled = state.riichi && el.dataset.type !== 'ankan';
    });
    $$('[data-suit]').forEach((el) => {
      el.classList.toggle('active', el.dataset.suit === state.pickSuit);
      el.disabled = state.pickType === 'chi' && el.dataset.suit === 'z';
    });
    // 치는 항상 상가에서, 안깡은 울어 온 패가 없음
    $$('[data-from]').forEach((el) => {
      const fixed = state.pickType === 'chi' ? 'left' : null;
      el.classList.toggle('active', state.pickType !== 'ankan' && el.dataset.from === (fixed || state.pickFrom));
      el.disabled = state.pickType === 'ankan' || (fixed && el.dataset.from !== fixed);
    });

    // 숫자 패드
    const suit = state.pickSuit;
    const max = state.pickType === 'chi' ? 7 : suit === 'z' ? 7 : 9;
    let html = '';
    for (let n = 1; n <= max; n++) {
      const meld = { type: state.pickType, suit, num: n };
      const nums = state.pickType === 'chi' ? [n, n + 1, n + 2] : [n];
      const label = USE_TILE_IMAGES
        ? `<span class="num-tiles">${nums.map((k) => tileHTML(suit, k)).join('')}</span>`
        : state.pickType === 'chi'
          ? nums.join('')
          : suit === 'z'
            ? Y.HONOR_NAMES[n]
            : String(n);
      html += `<button type="button" class="num" data-num="${n}" ${canAdd(meld) ? '' : 'disabled'}>${label}</button>`;
    }
    $('#numpad').innerHTML = html;
    $('#numpad').classList.toggle('numpad-chi', state.pickType === 'chi');
    const blocked = state.melds.length < MAX_MELDS && state.hand.length > handMax(state.melds.length + 1);
    $('#meld-hint').textContent = blocked
      ? `후로를 추가하면 손패는 최대 ${handMax(state.melds.length + 1)}장이에요. 울어서 빠진 패를 손패에서 먼저 빼 주세요.`
      : '';

    // 후로 목록
    $('#meld-count').textContent = `${state.melds.length}/${MAX_MELDS}`;
    $('#hand-state').textContent = isOpen ? '후로' : state.melds.length ? '멘젠 (안깡)' : '멘젠';
    $('#hand-state').className = 'chip ' + (isOpen ? 'chip-open' : 'chip-closed');
  }

  // ---- 결과 영역 ----
  const GROUPS = [
    { status: Y.STATUS.YES, title: '화료하면 확정', open: true },
    { status: Y.STATUS.OK, title: '화료 가능', open: true },
    { status: Y.STATUS.NO, title: '화료 불가', open: false },
  ];

  function renderResults() {
    const { results } = Y.evaluate(state);
    // 다시 그려도 펼쳐 둔 역은 펼친 채로 유지
    const openYaku = new Set([...document.querySelectorAll('#results .yaku details[open]')].map((d) => d.dataset.id));
    $('#results').innerHTML = GROUPS.map((g) => {
      const items = results.filter((r) => r.status === g.status);
      if (!items.length) return '';
      const prevOpen = document.querySelector(`#results details[data-group="${g.status}"]`);
      const isOpen = prevOpen ? prevOpen.open : g.open;
      return `<details class="group group-${g.status}" data-group="${g.status}" ${isOpen ? 'open' : ''}>
        <summary><h2>${g.title} <span class="count">${items.length}</span></h2></summary>
        <ul class="yaku-list">${items.map((r) => yakuHTML(r, openYaku.has(r.yaku.id))).join('')}</ul>
      </details>`;
    }).join('');
  }

  function yakuHTML(r, isOpen) {
    const y = r.yaku;
    const ex = window.Examples.EXAMPLES[y.id] || {};
    return `<li class="yaku ${y.yakuman ? 'yakuman' : ''}">
      <details data-id="${y.id}" ${isOpen ? 'open' : ''}>
        <summary>
          <span class="yaku-name">${y.name}</span>
          ${y.situational ? '<span class="badge">상황역</span>' : ''}
          <span class="han">${r.hanLabel}</span>
        </summary>
        ${r.reason ? `<p class="reason">${r.reason}</p>` : ''}
        <p class="desc">${y.desc}</p>
        ${ex.good ? exampleHTML(ex.good, true) : ''}
        ${ex.bad ? exampleHTML(ex.bad, false) : ''}
      </details>
    </li>`;
  }

  function render() {
    document.body.classList.toggle('show-num', state.showNumbers);
    $('#show-num').checked = state.showNumbers;
    renderControls();
    renderTable();
    renderHand();
    renderResults();
    save();
  }

  // ---- 이벤트 ----
  document.addEventListener('change', (e) => {
    const t = e.target;
    if (t.id === 'show-num') state.showNumbers = t.checked;
    else if (t.id === 'riichi') {
      state.riichi = t.checked;
      if (!state.riichi && state.pickType === 'ankan') state.pickType = 'pon';
    } else return;
    render();
  });

  document.addEventListener('click', (e) => {
    const t = e.target.closest('button');
    if (!t || t.disabled) return;
    if (t.dataset.act === 'round') state.roundWind = state.roundWind === 1 ? 2 : 1;
    else if (t.dataset.act === 'seat') state.seatWind = (state.seatWind % 4) + 1;
    else if (t.dataset.from) state.pickFrom = t.dataset.from;
    else if (t.dataset.type) state.pickType = t.dataset.type;
    else if (t.dataset.suit) state.pickSuit = t.dataset.suit;
    else if (t.dataset.num) {
      const meld = { type: state.pickType, suit: state.pickSuit, num: +t.dataset.num };
      if (meld.type === 'pon' || meld.type === 'minkan') meld.from = state.pickFrom;
      if (canAdd(meld)) state.melds.push(meld);
    } else if (t.dataset.remove !== undefined) state.melds.splice(+t.dataset.remove, 1);
    else if (t.dataset.tile) {
      if (canAddTile(t.dataset.tile)) state.hand.push(t.dataset.tile);
      sortHand();
    } else if (t.dataset.handIndex !== undefined) state.hand.splice(+t.dataset.handIndex, 1);
    else if (t.id === 'hand-clear') state.hand = [];
    else if (t.id === 'reset') Object.assign(state, { riichi: false, melds: [], pickType: 'pon' }); // 장풍·자풍·손패는 유지
    else return;
    render();
  });

  renderOpponents();
  render();

  // PWA: 오프라인 동작과 홈 화면 설치 (http(s)로 열었을 때만)
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
})();
