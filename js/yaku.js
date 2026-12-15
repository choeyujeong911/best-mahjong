// 역 데이터와 판정 로직.
// 화면(app.js)과 분리해 두어, 나중에 손패 분석 엔진을 붙일 때도 그대로 재사용한다.
// 규칙 기준: 작혼(雀魂) 4인 리치 마작, 쿠이탕 있음.
(function (global) {
  'use strict';

  const SUIT_NAMES = { m: '만', p: '통', s: '삭', z: '자패' };
  const HONOR_NAMES = ['', '동', '남', '서', '북', '백', '발', '중'];
  const MELD_TYPES = { chi: '치', pon: '퐁', minkan: '명깡', ankan: '안깡' };
  const DRAGONS = [5, 6, 7];
  const WINDS = [1, 2, 3, 4];

  // ---- 패/면자 헬퍼 ----
  // 면자(meld): { type: 'chi'|'pon'|'minkan'|'ankan', suit: 'm'|'p'|'s'|'z', num }
  // 치는 num이 시작 숫자(1~7). 자패 num: 1동 2남 3서 4북 5백 6발 7중.
  const tileId = (suit, num) => suit + num; // 이미지 파일 이름과 같다 (예: m3, z5)
  const tileName = (suit, num) => (suit === 'z' ? HONOR_NAMES[num] : num + SUIT_NAMES[suit]);
  const meldTiles = (m) => (m.type === 'chi' ? [m.num, m.num + 1, m.num + 2] : [m.num]);
  const isTerminal = (suit, n) => suit !== 'z' && (n === 1 || n === 9);
  const isYaochu = (suit, n) => suit === 'z' || n === 1 || n === 9;
  const hasYaochu = (m) => meldTiles(m).some((n) => isYaochu(m.suit, n));
  const hasTerminal = (m) => meldTiles(m).some((n) => isTerminal(m.suit, n));
  const isTriplet = (m) => m.type !== 'chi';
  const isKan = (m) => m.type === 'minkan' || m.type === 'ankan';
  const isOpenMeld = (m) => m.type !== 'ankan';
  const isDragonTriplet = (m) => isTriplet(m) && m.suit === 'z' && DRAGONS.includes(m.num);
  const isWindTriplet = (m) => isTriplet(m) && m.suit === 'z' && WINDS.includes(m.num);

  function meldName(m) {
    if (m.type === 'chi') return `${MELD_TYPES.chi} ${m.num}${m.num + 1}${m.num + 2}${SUIT_NAMES[m.suit]}`;
    return `${MELD_TYPES[m.type]} ${tileName(m.suit, m.num)}`;
  }

  // 면자 목록에 쓰인 패 개수 (같은 패는 4장까지)
  function tileCounts(melds) {
    const counts = {};
    for (const m of melds) {
      const per = m.type === 'chi' ? 1 : isKan(m) ? 4 : 3;
      for (const n of meldTiles(m)) {
        const id = tileId(m.suit, n);
        counts[id] = (counts[id] || 0) + per;
      }
    }
    return counts;
  }

  // ---- 판정 결과 ----
  const YES = 'confirmed'; // 이대로 화료하면 반드시 붙음
  const OK = 'possible'; // 아직 노릴 수 있음
  const NO = 'impossible'; // 이미 불가능
  const yes = (reason) => ({ status: YES, reason });
  const ok = (reason) => ({ status: OK, reason });
  const no = (reason) => ({ status: NO, reason });

  function buildContext(state) {
    const melds = state.melds;
    const yakuhai = new Set([...DRAGONS, state.roundWind, state.seatWind]);
    return {
      melds,
      riichi: state.riichi,
      roundWind: state.roundWind,
      seatWind: state.seatWind,
      isOpen: melds.some(isOpenMeld),
      openCount: melds.filter(isOpenMeld).length,
      chiCount: melds.filter((m) => m.type === 'chi').length,
      kanCount: melds.filter(isKan).length,
      ankanCount: melds.filter((m) => m.type === 'ankan').length,
      numberSuits: new Set(melds.filter((m) => m.suit !== 'z').map((m) => m.suit)),
      hasHonor: melds.some((m) => m.suit === 'z'),
      yakuhai,
    };
  }

  const OPEN_REASON = '후로해서 멘젠이 아님';
  const find = (ctx, pred) => ctx.melds.find(pred);

  // 멘젠 한정 역 공통 판정
  function menzenOnly(ctx) {
    if (!ctx.isOpen) return null;
    return no(`${OPEN_REASON} (${meldName(find(ctx, isOpenMeld))})`);
  }

  // "특정 면자 3개 + 나머지 1면자" 형태(삼색, 일통 등)가 아직 가능한지.
  // candidates: 후보(숫자/종류)별로 이미 맞춘 면자 수. 맞지 않는 후로가 2개 이상이면 불가.
  function threeSetPattern(ctx, candidates, failReason) {
    const fits = (matched) => ctx.melds.length - matched <= 1;
    if (candidates.some((matched) => matched === 3 && fits(matched))) return yes('필요한 면자 3개를 모두 후로함');
    if (candidates.some(fits)) return ok();
    return no(failReason);
  }

  function sanshokuCandidates(ctx, wantChi, maxNum) {
    const result = [];
    for (let n = 1; n <= maxNum; n++) {
      const suits = new Set(
        ctx.melds
          .filter((m) => m.suit !== 'z' && m.num === n && (wantChi ? m.type === 'chi' : isTriplet(m)))
          .map((m) => m.suit)
      );
      result.push(suits.size);
    }
    return result;
  }

  // ---- 역 목록 ----
  // han: [멘젠 판수, 후로 판수(null = 멘젠 한정)], yakuman: 역만
  // situational: 패 모양이 아니라 화료 타이밍/상황으로 붙는 역
  const YAKU = [
    // 1판
    {
      id: 'riichi', name: '리치', han: [1, null],
      desc: '멘젠 텐파이에서 1000점을 걸고 리치를 선언.',
      check: (c) => menzenOnly(c) || (c.riichi ? yes('리치 선언함') : ok()),
    },
    {
      id: 'ippatsu', name: '일발', han: [1, null], situational: true,
      desc: '리치 후 한 바퀴 안에(누구의 울기도 없이) 화료.',
      check: (c) => menzenOnly(c) || (c.riichi ? ok('리치 후 한 바퀴 안에 화료해야 함') : ok('리치가 필요함')),
    },
    {
      id: 'tsumo', name: '멘젠쯔모', han: [1, null], situational: true,
      desc: '멘젠 상태에서 쯔모 화료.',
      check: (c) => menzenOnly(c) || ok('쯔모로 화료해야 함'),
    },
    {
      id: 'pinfu', name: '핑후', han: [1, null],
      desc: '4면자 모두 슌쯔, 머리는 역패가 아님, 대기는 양면.',
      check: (c) =>
        menzenOnly(c) ||
        (c.ankanCount > 0 ? no('안깡이 있음 (4면자 모두 슌쯔여야 함)') : ok()),
    },
    {
      id: 'tanyao', name: '탕야오', han: [1, 1],
      desc: '2~8 수패(중장패)로만 구성. 작혼은 쿠이탕(후로 탕야오) 있음.',
      check: (c) => {
        const bad = find(c, hasYaochu);
        return bad ? no(`요구패(1·9·자패)가 든 면자가 있음 (${meldName(bad)})`) : ok();
      },
    },
    {
      id: 'iipeikou', name: '이페코', han: [1, null],
      desc: '같은 슌쯔 2개 (예: 223344만).',
      check: (c) =>
        menzenOnly(c) || (c.ankanCount >= 3 ? no('안깡이 3개 이상이라 슌쯔 2개를 만들 자리가 없음') : ok()),
    },
    {
      id: 'yakuhai', name: '역패', han: [1, 1],
      desc: '삼원패(백·발·중), 자풍패, 장풍패의 커쯔/깡쯔. 연풍패는 2판.',
      check: (c) => {
        const got = c.melds.filter((m) => isTriplet(m) && m.suit === 'z' && c.yakuhai.has(m.num));
        if (got.length) {
          const extra = got.length > 1 || (c.roundWind === c.seatWind && got.some((m) => m.num === c.seatWind));
          return yes(got.map(meldName).join(', ') + (extra ? ' (판수 중복)' : ''));
        }
        if (c.melds.length >= 4) return no('면자 4개를 모두 후로했는데 역패 커쯔가 없음');
        const names = [...c.yakuhai].sort().map((n) => HONOR_NAMES[n]).join('·');
        return ok(`역패: ${names}`);
      },
    },
    {
      id: 'rinshan', name: '영상개화', han: [1, 1], situational: true,
      desc: '깡을 한 뒤 영상패를 뽑아 쯔모 화료.',
      check: () => ok('깡 직후 영상패로 쯔모해야 함'),
    },
    {
      id: 'chankan', name: '창깡', han: [1, 1], situational: true,
      desc: '다른 사람이 가깡한 패로 론 화료.',
      check: () => ok('상대의 가깡 패로 론해야 함'),
    },
    {
      id: 'haitei', name: '해저로월', han: [1, 1], situational: true,
      desc: '마지막 쯔모패로 쯔모 화료.',
      check: () => ok('마지막 패로 쯔모해야 함'),
    },
    {
      id: 'houtei', name: '하저로어', han: [1, 1], situational: true,
      desc: '마지막 버림패로 론 화료.',
      check: () => ok('마지막 버림패로 론해야 함'),
    },

    // 2판
    {
      id: 'double-riichi', name: '더블리치', han: [2, null], situational: true,
      desc: '첫 순에(그 전에 울기 없이) 리치 선언.',
      check: (c) => menzenOnly(c) || ok('첫 순에 리치해야 함'),
    },
    {
      id: 'chiitoitsu', name: '치또이쯔', han: [2, null],
      desc: '서로 다른 대자 7개. 부수는 25부 고정.',
      check: (c) => (c.melds.length ? no(`후로나 깡이 있음 (${meldName(c.melds[0])})`) : ok()),
    },
    {
      id: 'toitoi', name: '또이또이', han: [2, 2],
      desc: '4면자 모두 커쯔(깡쯔).',
      check: (c) => {
        const bad = find(c, (m) => m.type === 'chi');
        if (bad) return no(`치를 함 (${meldName(bad)})`);
        return c.melds.length === 4 ? yes('4면자 모두 커쯔로 후로함') : ok();
      },
    },
    {
      id: 'sanankou', name: '삼안커', han: [2, 2],
      desc: '직접 만든(울지 않은) 커쯔 3개. 안깡도 포함.',
      check: (c) => {
        if (c.openCount >= 2) return no('후로한 면자가 2개 이상이라 안커 3개를 만들 자리가 없음');
        if (c.ankanCount >= 3) return yes('안깡 3개');
        return ok();
      },
    },
    {
      id: 'sanshoku-doukou', name: '삼색동각', han: [2, 2],
      desc: '만·통·삭에서 같은 숫자의 커쯔 3개.',
      check: (c) => threeSetPattern(c, sanshokuCandidates(c, false, 9), '같은 숫자 커쯔 3개를 만들 자리가 없음'),
    },
    {
      id: 'sankantsu', name: '삼깡쯔', han: [2, 2],
      desc: '깡 3번 (안깡·명깡 무관).',
      check: (c) => {
        const notKan = c.melds.length - c.kanCount;
        if (notKan >= 2) return no('깡이 아닌 후로가 2개 이상이라 깡 3개를 만들 자리가 없음');
        if (c.kanCount >= 3) return yes(`깡 ${c.kanCount}개`);
        return ok();
      },
    },
    {
      id: 'shousangen', name: '소삼원', han: [2, 2],
      desc: '삼원패 커쯔 2개 + 삼원패 머리. 역패 2판이 따로 붙어 사실상 4판.',
      check: (c) => {
        const d = c.melds.filter(isDragonTriplet).length;
        if (d === 3) return no('삼원패 커쯔가 3개 (대삼원)');
        if (c.melds.length - d > 2) return no('삼원패 커쯔 2개를 만들 자리가 없음');
        return ok();
      },
    },
    {
      id: 'honroutou', name: '혼노두', han: [2, 2],
      desc: '1·9·자패로만 구성 (모두 커쯔 또는 치또이쯔).',
      check: (c) => {
        const bad = find(c, (m) => m.type === 'chi' || !hasYaochu(m));
        return bad ? no(`요구패 커쯔가 아닌 면자가 있음 (${meldName(bad)})`) : ok();
      },
    },
    {
      id: 'sanshoku', name: '삼색동순', han: [2, 1],
      desc: '만·통·삭에서 같은 숫자의 슌쯔 3개 (예: 345만 345통 345삭).',
      check: (c) => threeSetPattern(c, sanshokuCandidates(c, true, 7), '같은 숫자 슌쯔 3개를 만들 자리가 없음'),
    },
    {
      id: 'ittsu', name: '일기통관', han: [2, 1],
      desc: '한 종류 수패로 123·456·789 슌쯔.',
      check: (c) => {
        const candidates = ['m', 'p', 's'].map(
          (suit) =>
            new Set(c.melds.filter((m) => m.type === 'chi' && m.suit === suit && [1, 4, 7].includes(m.num)).map((m) => m.num)).size
        );
        return threeSetPattern(c, candidates, '123·456·789 슌쯔를 만들 자리가 없음');
      },
    },
    {
      id: 'chanta', name: '찬타', han: [2, 1],
      desc: '모든 면자와 머리에 요구패(1·9·자패)가 포함, 슌쯔가 있어야 함.',
      check: (c) => {
        const bad = find(c, (m) => !hasYaochu(m));
        return bad ? no(`요구패가 없는 면자가 있음 (${meldName(bad)})`) : ok();
      },
    },

    // 3판 이상
    {
      id: 'ryanpeikou', name: '량페코', han: [3, null],
      desc: '이페코 2개 (같은 슌쯔 쌍 두 벌).',
      check: (c) => menzenOnly(c) || (c.ankanCount ? no('안깡이 있음 (4면자 모두 슌쯔여야 함)') : ok()),
    },
    {
      id: 'honitsu', name: '혼일색', han: [3, 2],
      desc: '한 종류 수패 + 자패로만 구성.',
      check: (c) =>
        c.numberSuits.size >= 2 ? no(`수패 두 종류 이상을 후로함 (${[...c.numberSuits].map((s) => SUIT_NAMES[s]).join('·')})`) : ok(),
    },
    {
      id: 'junchan', name: '준찬타', han: [3, 2],
      desc: '모든 면자와 머리에 노두패(1·9) 포함, 자패 없음.',
      check: (c) => {
        const bad = find(c, (m) => m.suit === 'z' || !hasTerminal(m));
        return bad ? no(`1·9가 없는 면자가 있음 (${meldName(bad)})`) : ok();
      },
    },
    {
      id: 'chinitsu', name: '청일색', han: [6, 5],
      desc: '한 종류 수패로만 구성 (자패 없음).',
      check: (c) => {
        if (c.hasHonor) return no(`자패를 후로함 (${meldName(find(c, (m) => m.suit === 'z'))})`);
        if (c.numberSuits.size >= 2) return no('수패 두 종류 이상을 후로함');
        return ok();
      },
    },

    // 역만
    {
      id: 'kokushi', name: '국사무쌍', yakuman: true,
      desc: '1·9·자패 13종을 한 장씩 + 그중 하나 한 장 더.',
      check: (c) => (c.melds.length ? no('후로나 깡이 있음') : ok()),
    },
    {
      id: 'suuankou', name: '스안커', yakuman: true,
      desc: '안커 4개. 단기 대기면 작혼에서 더블 역만.',
      check: (c) => menzenOnly(c) || (c.ankanCount === 4 ? yes('안깡 4개') : ok('쯔모 화료 또는 단기 대기 론')),
    },
    {
      id: 'daisangen', name: '대삼원', yakuman: true,
      desc: '백·발·중 커쯔 3개.',
      check: (c) => {
        const d = c.melds.filter(isDragonTriplet).length;
        if (c.melds.length - d > 1) return no('삼원패 커쯔 3개를 만들 자리가 없음');
        return d === 3 ? yes('삼원패 커쯔 3개를 후로함') : ok();
      },
    },
    {
      id: 'shousuushii', name: '소사희', yakuman: true,
      desc: '바람패 커쯔 3개 + 바람패 머리.',
      check: (c) => {
        const w = c.melds.filter(isWindTriplet).length;
        if (w === 4) return no('바람패 커쯔가 4개 (대사희)');
        if (c.melds.length - w > 1) return no('바람패 커쯔 3개를 만들 자리가 없음');
        return ok();
      },
    },
    {
      id: 'daisuushii', name: '대사희', yakuman: true,
      desc: '바람패 커쯔 4개. 작혼에서 더블 역만.',
      check: (c) => {
        const bad = find(c, (m) => !isWindTriplet(m));
        if (bad) return no(`바람패 커쯔가 아닌 면자가 있음 (${meldName(bad)})`);
        return c.melds.length === 4 ? yes('바람패 커쯔 4개를 후로함') : ok();
      },
    },
    {
      id: 'tsuuiisou', name: '자일색', yakuman: true,
      desc: '자패로만 구성.',
      check: (c) => {
        const bad = find(c, (m) => m.suit !== 'z');
        return bad ? no(`수패를 후로함 (${meldName(bad)})`) : ok();
      },
    },
    {
      id: 'ryuuiisou', name: '녹일색', yakuman: true,
      desc: '2·3·4·6·8삭과 발로만 구성.',
      check: (c) => {
        const green = (m) =>
          (m.suit === 's' && (m.type === 'chi' ? m.num === 2 : [2, 3, 4, 6, 8].includes(m.num))) ||
          (m.suit === 'z' && m.num === 6);
        const bad = find(c, (m) => !green(m));
        return bad ? no(`녹색 패가 아닌 면자가 있음 (${meldName(bad)})`) : ok();
      },
    },
    {
      id: 'chinroutou', name: '청노두', yakuman: true,
      desc: '1·9 수패로만 구성.',
      check: (c) => {
        const bad = find(c, (m) => m.type === 'chi' || m.suit === 'z' || !hasTerminal(m));
        return bad ? no(`1·9 커쯔가 아닌 면자가 있음 (${meldName(bad)})`) : ok();
      },
    },
    {
      id: 'chuuren', name: '구련보등', yakuman: true,
      desc: '한 종류 수패로 1112345678999 + 같은 종류 한 장. 9면 대기는 작혼에서 더블 역만.',
      check: (c) => (c.melds.length ? no('후로나 깡이 있음') : ok()),
    },
    {
      id: 'suukantsu', name: '사깡쯔', yakuman: true,
      desc: '깡 4번.',
      check: (c) => {
        const bad = find(c, (m) => !isKan(m));
        if (bad) return no(`깡이 아닌 후로가 있음 (${meldName(bad)})`);
        return c.kanCount === 4 ? yes('깡 4개') : ok();
      },
    },
    {
      id: 'tenhou', name: '천화', yakuman: true, situational: true,
      desc: '친(동가)이 배패 14장으로 바로 화료.',
      check: (c) => {
        if (c.seatWind !== 1) return no('친(동가)만 가능');
        return c.melds.length ? no('후로나 깡이 있음') : ok('배패 그대로 화료해야 함');
      },
    },
    {
      id: 'chiihou', name: '지화', yakuman: true, situational: true,
      desc: '자(子)가 울기 없는 첫 쯔모로 화료.',
      check: (c) => {
        if (c.seatWind === 1) return no('자(子)만 가능');
        return c.melds.length ? no('후로나 깡이 있음') : ok('울기 없이 첫 쯔모로 화료해야 함');
      },
    },
  ];

  // 판수 표시 문자열
  function hanLabel(yaku, isOpen) {
    if (yaku.yakuman) return '역만';
    const [closed, open] = yaku.han;
    if (open === null) return `${closed}판 · 멘젠 한정`;
    if (open < closed) return isOpen ? `${open}판 (쿠이사가리)` : `${closed}판 (후로 시 ${open}판)`;
    return `${closed}판`;
  }

  function evaluate(state) {
    const ctx = buildContext(state);
    return {
      ctx,
      results: YAKU.map((y) => ({ yaku: y, hanLabel: hanLabel(y, ctx.isOpen), ...y.check(ctx) })),
    };
  }

  global.Yaku = {
    SUIT_NAMES, HONOR_NAMES, MELD_TYPES, YAKU,
    STATUS: { YES, OK, NO },
    tileId, tileName, meldName, meldTiles, tileCounts, isOpenMeld, evaluate,
  };
})(window);
