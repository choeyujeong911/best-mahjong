// 역별 예시 패. 표기법:
//   그룹은 공백으로 구분, "123m" = 1만 2만 3만 (m 만, p 통, s 삭, z 자패 1동 2남 3서 4북 5백 6발 7중)
//   "+" 로 시작하면 후로한 면자, "#" 로 시작하면 안깡
//   win: 화료패 (없으면 표시 안 함)
// good: 성립 예시, bad: 헷갈리기 쉬운 불성립 예시
(function (global) {
  'use strict';

  const BASIC = '234m 567p 345s 678s 99m';
  const generic = (note) => ({ good: { hand: BASIC, note } });

  const EXAMPLES = {
    riichi: generic('멘젠으로 텐파이한 뒤 리치를 선언하고 화료하면 성립. 패 모양은 상관없음.'),
    ippatsu: generic('리치 선언 후, 자기 다음 쯔모까지 아무도 울지 않은 상태에서 화료.'),
    tsumo: generic('후로 없이 이 모양을 직접 쯔모해서 화료.'),
    pinfu: {
      good: { hand: '234m 567p 345s 67s 99m', win: '8s', note: '4면자 모두 슌쯔, 머리 9만(역패 아님), 67삭 양면 대기에서 8삭 화료.' },
      bad: { hand: '234m 567p 345s 89s 99m', win: '7s', note: '89삭에서 7삭을 기다리는 변짱 대기라서 핑후 아님.' },
    },
    tanyao: {
      good: { hand: '234m 567p 345s 678s 22p', note: '1·9·자패 없이 2~8로만 구성.' },
      bad: { hand: '123m 567p 345s 678s 22p', note: '1만이 있어서 탕야오 아님.' },
    },
    iipeikou: {
      good: { hand: '234m 234m 567p 345s 99m', note: '234만 슌쯔가 2개.' },
      bad: { hand: '234m 345m 567p 345s 99m', note: '234만과 345만은 같은 슌쯔가 아님.' },
    },
    yakuhai: {
      good: { hand: '234m 567p 345s 555z 99m', note: '백 커쯔 = 역패 1판. 자풍·장풍 커쯔도 같음.' },
      bad: { hand: '234m 567p 345s 678s 55z', note: '백이 머리(2장)뿐이면 역패 아님 (부수만 붙음).' },
    },
    rinshan: generic('깡을 한 뒤 영상패를 뽑아 그 패로 쯔모 화료.'),
    chankan: generic('상대가 퐁한 면자에 4번째 패를 붙여 가깡할 때, 그 패로 론.'),
    haitei: generic('패산의 마지막 패를 쯔모해서 화료.'),
    houtei: generic('마지막 쯔모 뒤 버려진 마지막 패로 론.'),
    'double-riichi': generic('첫 순(울기 없이) 첫 타패에서 리치 선언. 일반 리치 대신 2판.'),
    chiitoitsu: {
      good: { hand: '11m 33m 77p 99p 22s 55s 11z', note: '서로 다른 대자 7개.' },
      bad: { hand: '11m 11m 77p 99p 22s 55s 11z', note: '같은 패 4장은 대자 2개로 치지 않음.' },
    },
    toitoi: {
      good: { hand: '+222m +555p 999s 777z 11z', note: '모두 커쯔. 후로해도 성립.' },
      bad: { hand: '+234m 555p 999s 777z 11z', note: '슌쯔(234만)가 하나라도 있으면 아님.' },
    },
    sanankou: {
      good: { hand: '222m 555p 999s +345s 11z', note: '직접 만든 커쯔 3개. 다른 면자는 울어도 됨.' },
      bad: { hand: '222m 555p +999s 345s 11z', note: '퐁한 999삭은 안커가 아님. 론으로 커쯔를 완성해도 안커로 치지 않음.' },
    },
    'sanshoku-doukou': {
      good: { hand: '333m 333p 333s 789m 11p', note: '만·통·삭에서 3 커쯔.' },
    },
    sankantsu: {
      good: { hand: '#2222m +5555p +9999s 345s 11z', note: '깡 3개. 안깡·명깡 섞여도 됨.' },
    },
    shousangen: {
      good: { hand: '555z 666z 77z 234m 789m', note: '백·발 커쯔 + 중 머리. 역패 2판이 따로 붙음.' },
    },
    honroutou: {
      good: { hand: '111m 999p 111s 777z 22z', note: '1·9·자패로만 구성.' },
    },
    sanshoku: {
      good: { hand: '345m 345p 345s 789m 22p', note: '만·통·삭에서 345 슌쯔.' },
      bad: { hand: '345m 345p 456s 789m 22p', note: '삭만 456이라서 아님.' },
    },
    ittsu: {
      good: { hand: '123p 456p 789p 345m 11z', note: '통수로 123·456·789.' },
      bad: { hand: '123p 456p 789s 345m 11z', note: '789가 삭이라서 아님 (한 종류여야 함).' },
    },
    chanta: {
      good: { hand: '123m 789p 999s 111z 99m', note: '모든 면자와 머리에 1·9·자패 포함.' },
      bad: { hand: '123m 789p 456s 111z 99m', note: '456삭에 요구패가 없어서 아님.' },
    },
    ryanpeikou: {
      good: { hand: '234m 234m 567p 567p 99s', note: '이페코가 2벌. 치또이쯔 모양이어도 량페코로 계산.' },
    },
    honitsu: {
      good: { hand: '123m 345m 777m 111z 55z', note: '만수 + 자패만.' },
      bad: { hand: '123m 345m 777p 111z 55z', note: '통수(777통)가 섞여서 아님.' },
    },
    junchan: {
      good: { hand: '123m 789p 123s 999s 11p', note: '모든 면자와 머리에 1·9 포함, 자패 없음.' },
      bad: { hand: '123m 789p 123s 999s 11z', note: '자패(동)가 있으면 찬타.' },
    },
    chinitsu: {
      good: { hand: '123m 345m 567m 999m 22m', note: '만수로만 구성.' },
      bad: { hand: '123m 345m 567m 999m 22z', note: '자패가 있으면 혼일색.' },
    },
    kokushi: {
      good: { hand: '19m 19p 19s 1234567z', win: '7z', note: '1·9·자패 13종 + 그중 하나 1장 더.' },
    },
    suuankou: {
      good: { hand: '222m 555p 999s 777z 1z', win: '1z', note: '안커 4개. 단기 대기라서 더블 역만.' },
    },
    daisangen: {
      good: { hand: '555z 666z 777z 234m 99p', note: '백·발·중 모두 커쯔.' },
    },
    shousuushii: {
      good: { hand: '111z 222z 333z 44z 234m', note: '바람패 커쯔 3개 + 바람패 머리.' },
    },
    daisuushii: {
      good: { hand: '111z 222z 333z 444z 99m', note: '바람패 4종 모두 커쯔.' },
    },
    tsuuiisou: {
      good: { hand: '111z 222z 555z 777z 33z', note: '자패로만 구성.' },
    },
    ryuuiisou: {
      good: { hand: '234s 234s 666s 888s 66z', note: '2·3·4·6·8삭과 발로만 구성.' },
    },
    chinroutou: {
      good: { hand: '111m 999m 111p 999s 11s', note: '1·9 수패로만 구성.' },
    },
    chuuren: {
      good: { hand: '1112345678999m', win: '5m', note: '1112345678999 + 같은 종류 1장. 이 모양(9면 대기)은 더블 역만.' },
    },
    suukantsu: {
      good: { hand: '#1111m +5555p +9999s +2222z 33z', note: '깡 4개.' },
    },
    tenhou: generic('친이 배패 14장으로 처음부터 화료 모양.'),
    chiihou: generic('자가 울기 없는 첫 쯔모에서 화료.'),
  };

  // "+123m" → { kind: 'called', tiles: [['m',1],['m',2],['m',3]] }
  function parseGroup(g) {
    let kind = 'hand';
    if (g[0] === '+') kind = 'called';
    else if (g[0] === '#') kind = 'ankan';
    if (kind !== 'hand') g = g.slice(1);
    const suit = g.slice(-1);
    return { kind, tiles: [...g.slice(0, -1)].map((n) => [suit, +n]) };
  }

  const parse = (text) => text.split(/\s+/).filter(Boolean).map(parseGroup);

  global.Examples = { EXAMPLES, parse };
})(window);
