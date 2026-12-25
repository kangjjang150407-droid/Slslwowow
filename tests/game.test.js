// 게임 규칙 테스트: node --test
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const Data = require('../js/data.js');
const Game = require('../js/game.js');
const Character = require('../js/character.js');

const start = partner => Game.meet(Game.create(), partner);
const run = (state, ...ids) => ids.reduce(Game.experiment, state);
const wait = (state, seconds) => Array.from({ length: seconds }).reduce(Game.tick, state);
const rouse = state => (state.sleep ? rouse(Game.wake(state)) : state);
const withStats = (state, stats) => ({ ...state, stats: { ...state.stats, ...stats } });

test('실험하면 수치와 그 환상체의 연구도가 변하고 원래 상태는 그대로다', () => {
  const before = start('skull');
  const after = run(before, 'touch');
  assert.deepEqual(after.stats, { hp: 80, sanity: 76, mood: 50 });
  assert.deepEqual(after.research, { skull: 25, shrimp: 0, doctor: 0, fairy: 0, spider: 0, lantern: 0, dream: 0, crone: 0, beast: 0, killer: 0 });
  assert.deepEqual(after.log, [{ partner: 'skull', id: 'touch' }]);
  assert.equal(before.stats.hp, 100);
});

test('환상체가 없으면 실험하지 않고, 없는 실험은 거부한다', () => {
  const alone = Game.create();
  assert.equal(run(alone, 'observe'), alone);
  assert.throws(() => run(start('skull'), 'boots'));
  assert.throws(() => start('없음'));
});

test('모든 실험을 반복해도 수치가 범위를 벗어나지 않는다', () => {
  for (const a of Data.abnormalities) for (const e of [...a.experiments, Data.rest]) {
    let s = start(a.id);
    for (let i = 0; i < 50; i++) s = rouse(run(s, e.id));
    for (const v of [...Object.values(s.stats), ...Object.values(s.research)]) assert.ok(v >= 0 && v <= 100);
  }
});

test('체력이 0이 되면 쓰러지고 더 실험하지 않는다', () => {
  const s = run(withStats(start('skull'), { hp: 10 }), 'touch');
  assert.equal(s.end, 'faint');
  assert.equal(run(s, 'rest'), s);
  assert.equal(Game.meet(s, 'shrimp'), s);
});

test('정신력이 0이면 체력 피해가 두 배다', () => {
  assert.equal(run(withStats(start('skull'), { sanity: 0 }), 'touch').stats.hp, 60);
  assert.equal(run(withStats(start('skull'), { sanity: 0, hp: 50 }), 'rest').stats.hp, 56);
});

test('모든 환상체의 연구도를 채우면 완료다', () => {
  const s = { ...start('skull'), research: { skull: 90, shrimp: 100, doctor: 100, fairy: 100, spider: 100, lantern: 100, dream: 100, crone: 100, beast: 100, killer: 100 } };
  assert.equal(run(s, 'observe').end, 'clear');
  assert.equal(run({ ...s, research: { skull: 90, shrimp: 99, doctor: 100, fairy: 100, spider: 100, lantern: 100, dream: 100, crone: 100, beast: 100, killer: 100 } }, 'observe').end, null);
});

test('환상체의 도움을 받으면 완료할 수 있다', () => {
  let s = start('skull');
  s = run(s, 'touch', 'touch', 'record');
  for (const sin of ['thorn', 'noise']) s = Game.confess(s, sin).state;
  s = run(s, 'touch', 'observe');
  s = Game.meet(s, 'shrimp');
  for (let i = 0; i < 4; i++) s = run(Game.takeCan(s).state, 'analyze');
  s = Game.meet(s, 'doctor');
  for (let i = 0; i < 4; i++) s = run(Game.baptize(s), 'feather');
  s = Game.meet(s, 'fairy');
  for (let i = 0; i < 4; i++) s = run(wait(s, 60), 'dust', 'rest');
  s = Game.meet(wait(s, 60), 'spider');
  for (let i = 0; i < 4; i++) s = run(s, 'senses', 'look');
  s = withStats(Game.meet(s, 'lantern'), { mood: 50 });
  s = run(s, 'smell', 'smell', 'feed', 'smell', 'feed', 'observe', 'feed', 'feed');
  s = Game.meet(s, 'dream');
  for (let i = 0; i < 6; i++) s = rouse(run(s, 'rest', 'rest', 'whisper'));
  s = Game.meet(s, 'beast');
  s = run(s, 'stab', 'rest', 'rest', 'stab', 'rest', 'rest', 'stab', 'rest', 'rest', 'comfort');
  s = Game.meet(s, 'killer');
  s = run(s, 'ring', 'rest', 'rest', 'ring', 'rest', 'rest', 'ring', 'rest', 'rest', 'ring', 'rest', 'rest', 'ring', 'rest', 'rest');
  s = Game.meet(s, 'crone');
  s = run(s, 'creak', 'creak', 'creak', 'creak', 'creak', 'creak', 'creak', 'creak', 'creak');
  assert.equal(s.end, 'clear');
});

test('참된 고해는 죄가 무거울수록 정신력을 많이 돌려준다', () => {
  const s = withStats(run(start('skull'), 'observe', 'touch'), { sanity: 30 });
  const light = Game.confess(s, 'watch');
  assert.equal(light.result, 'true');
  assert.equal(light.state.stats.sanity, 40);
  assert.equal(Game.confess(s, 'thorn').state.stats.sanity, 55);
  assert.equal(Game.confess(light.state, 'watch').result, null);
});

test('거짓 고해는 기록을 지우지만 실제로 한 일은 남는다', () => {
  const s = run(start('skull'), 'observe');
  const lie = Game.confess(s, 'cruel');
  assert.equal(lie.result, 'false');
  assert.deepEqual(lie.state.log, []);
  assert.deepEqual(lie.state.stats, s.stats);
  assert.equal(Game.confess(lie.state, 'watch').result, 'true');
  assert.equal(Game.confess(Game.meet(s, 'shrimp'), 'watch').result, null);
});

test('새우는 모자란 수치에 따라 캔을 준다', () => {
  const at = (hp, sanity) => {
    const { state, cans } = Game.takeCan(withStats(start('shrimp'), { hp, sanity }));
    return [cans, state.stats.hp, state.stats.sanity];
  };
  assert.deepEqual(at(50, 100), [['red'], 50, 100]);
  assert.deepEqual(at(100, 50), [['purple'], 100, 50]);
  assert.deepEqual(at(50, 50), [['red', 'purple'], 70, 70]);
});

test('체력과 정신력이 모두 가득하면 파도에 휩쓸려 끝난다', () => {
  const { state, cans } = Game.takeCan(withStats(start('shrimp'), { hp: 100, sanity: 100 }));
  assert.deepEqual(cans, []);
  assert.equal(state.end, 'gone');
  assert.equal(Game.takeCan(start('skull')).cans, null);
});

test('상태에 맞는 스탠딩을 고르고 그림 파일이 모두 있다', () => {
  assert.equal(Character.stand(Game.create()), 'calm');
  assert.equal(Character.stand(Game.create(), true), 'explain');
  assert.equal(Character.stand(run(start('skull'), 'observe')), 'explain');
  assert.equal(Character.stand(run(start('skull'), 'rest')), 'smirk');
  assert.equal(Character.stand(withStats(start('skull'), { mood: 70 })), 'smile');
  assert.equal(Character.stand(withStats(start('skull'), { hp: 30 })), 'pain');
  assert.equal(Character.stand(withStats(start('skull'), { sanity: 10 })), 'worn');
  assert.equal(Character.stand({ ...start('skull'), end: 'clear' }), 'laugh');
  for (const name of [...Object.keys(Character.stands), ...Data.abnormalities.map(a => a.id), 'whitenight', 'spiderling']) {
    assert.ok(fs.existsSync(`${__dirname}/../img/${name}.webp`), name);
  }
});

test('세례는 회복시키지만 열두 번째에 백야가 나타나 끝난다', () => {
  let s = withStats(start('doctor'), { hp: 30, sanity: 30 });
  s = Game.baptize(s);
  assert.deepEqual([s.stats.hp, s.stats.sanity, s.baptisms], [55, 45, 1]);
  for (let i = 0; i < 10; i++) s = Game.baptize(s);
  assert.deepEqual([s.baptisms, s.end], [11, null]);
  // 다른 환상체를 만나고 와도 횟수는 이어진다
  s = Game.baptize(Game.meet(Game.meet(s, 'skull'), 'doctor'));
  assert.deepEqual([s.end, s.stats.sanity, Character.stand(s)], ['whitenight', 0, 'apostle']);
  assert.equal(Game.baptize(s), s);
  assert.equal(Game.meet(s, 'shrimp'), s);
  // 두개골에게 가면 백야가 처치되고 이어서 실험할 수 있다
  const back = Game.meet(s, 'skull');
  assert.deepEqual([back.end, back.partner, back.baptisms, back.stats.hp], [null, 'skull', 0, s.stats.hp]);
  assert.notEqual(Character.stand(back), 'apostle');
  assert.deepEqual(back.research, s.research);
  assert.equal(run(back, 'observe').research.skull, 10);
  assert.equal(Game.baptize(start('skull')).baptisms, 0);
});

test('요정과 실험하면 1분 동안 보살핌을 받아 회복한다', () => {
  assert.equal(run(start('fairy'), 'rest').care, 0);
  let s = run(withStats(start('fairy'), { hp: 50 }), 'observe');
  assert.equal(s.care, 60);
  s = wait(s, 30);
  assert.deepEqual([s.care, s.stats.hp, s.stats.mood], [30, 70, 60]);
  assert.equal(run(s, 'observe').care, 60);
  s = wait(s, 100);
  assert.deepEqual([s.care, s.stats.hp], [0, 90]);
});

test('보살핌을 받는 중에 다른 환상체에게 가면 먹힌다', () => {
  const s = run(start('fairy'), 'observe');
  assert.equal(Game.meet(s, 'fairy').end, null);
  const eaten = Game.meet(s, 'skull');
  assert.deepEqual([eaten.end, eaten.care, eaten.stats.hp], ['eaten', 0, 0]);
  assert.equal(Game.tick(eaten), eaten);
  assert.equal(Game.meet(eaten, 'skull').end, 'eaten');
  assert.equal(Game.meet(wait(s, 60), 'skull').end, null);
});

test('새끼 거미가 가득 모인 채 다가가면 고치가 된다', () => {
  let s = run(start('spider'), 'observe', 'silk', 'rest');
  assert.deepEqual([s.brood, s.end], [3, null]);
  assert.equal(run(s, 'observe').end, null); // 제자리에 있으면 밟지 않는다
  assert.equal(run(s, 'observe').brood, 3);
  const cocoon = run(s, 'silk');
  assert.deepEqual([cocoon.end, cocoon.stats.hp, cocoon.research.spider], ['cocoon', 0, s.research.spider]);
  s = run(s, 'look');
  assert.deepEqual([s.brood, run(s, 'silk').end], [0, null]);
  assert.equal(run(Game.meet(s, 'skull'), 'touch').brood, 0); // 다른 환상체와 있을 때는 모이지 않는다
});

test('저장한 상태를 그대로 되살린다', () => {
  let s = run(start('spider'), 'observe', 'silk');
  s = Game.confess(run(Game.meet(s, 'skull'), 'touch'), 'thorn').state;
  s = run(Game.meet(s, 'fairy'), 'dust');
  assert.deepEqual(Game.restore(JSON.parse(JSON.stringify(s))), s);
  assert.deepEqual(Game.restore(Game.create()), Game.create());
});

test('망가지거나 옛 저장은 걸러 내고 빠진 값은 채운다', () => {
  for (const bad of [null, 1, 'x', {}, { stats: {} }]) assert.equal(Game.restore(bad), null);
  const s = Game.restore({
    stats: { hp: 40, sanity: 'x', mood: 999 }, research: { skull: 30, 사라진환상체: 5 }, partner: '없음',
    log: [{ partner: 'skull', id: 'touch' }, { partner: '없음', id: 'x' }, { partner: 'skull', id: '없음' }, null],
  });
  assert.deepEqual(s.stats, { hp: 40, sanity: 80, mood: 100 });
  assert.deepEqual([s.research.skull, s.research.spider, s.partner, s.log.length, s.care], [30, 0, null, 1, 0]);
  assert.equal('사라진환상체' in s.research, false);
});

test('꽃에 홀려 방심한 채 다가가거나 쉬면 먹힌다', () => {
  const s = run(start('lantern'), 'smell', 'smell'); // 기분 82
  assert.equal(s.end, null);
  for (const id of ['smell', 'poke', 'rest']) {
    const { end, stats } = run(s, id);
    assert.deepEqual([end, stats.hp], ['swallowed', 0]);
  }
  assert.equal(run(s, 'observe').end, null); // 멀리서 보는 것은 안전하다
  assert.equal(run(s, 'feed', 'smell').end, null); // 정신이 들면 다시 다가갈 수 있다
  assert.equal(run(Game.meet(s, 'skull'), 'touch', 'rest').end, null); // 다른 환상체 앞에서는 상관없다
});

test('세 번째 실험에서 빛에 맞아 잠들고, 깨우지 않으면 영혼을 빼앗긴다', () => {
  let s = run(start('dream'), 'observe', 'rest', 'observe');
  assert.deepEqual([s.doze, s.sleep], [2, 0]); // 쉬는 동안에는 빛이 모이지 않는다
  s = run(s, 'observe');
  assert.deepEqual([s.doze, s.sleep, s.shakes], [0, 15, 5]);
  assert.equal(run(s, 'rest'), s); // 잠든 동안에는 아무것도 할 수 없다
  assert.equal(Game.meet(s, 'skull'), s);
  assert.deepEqual([wait(s, 14).end, wait(s, 14).stats.mood], [null, s.stats.mood + 14]);
  assert.deepEqual([wait(s, 15).end, wait(s, 15).stats.hp], ['dreaming', 0]);
});

test('여러 번 깨우면 꿈의 기록을 가지고 일어난다', () => {
  const s = run(start('dream'), 'observe', 'observe', 'observe');
  assert.equal(Game.wake(s).shakes, 4);
  const up = rouse(s);
  assert.deepEqual([up.sleep, up.stats.mood, up.research.dream], [0, 35, 42]);
  assert.equal(Game.wake(up), up);
});

test('방에 있는 동안 이야기가 정신력을 깎고, 방을 나가면 멈춘다', () => {
  const s = start('crone');
  assert.equal(wait(s, 4).stats.sanity, 80);
  const heard = wait(s, 10);
  assert.deepEqual([heard.tale, heard.stats.sanity], [10, 74]);
  assert.deepEqual(run(withStats(heard, { hp: 50 }), 'rest').stats, { hp: 56, sanity: 74, mood: 55 }); // 쉬어도 정신력은 그대로다
  const out = Game.meet(heard, null);
  assert.deepEqual([out.partner, out.tale, Game.isTicking(out)], [null, 0, false]);
  assert.equal(wait(out, 60), out);
  assert.equal(wait(Game.meet(heard, 'skull'), 60).stats.sanity, 74);
});

test('이야기를 듣다 정신력이 바닥나면 영원한 청중이 된다', () => {
  const s = wait(withStats(start('crone'), { sanity: 5 }), 9);
  assert.deepEqual([s.end, s.stats.sanity], [null, 2]);
  const last = wait(s, 1);
  assert.deepEqual([last.end, last.stats.sanity], ['audience', 0]);
  assert.equal(Game.meet(last, null), last);
  assert.equal(wait(last, 10), last);
});

test('상처 입은 야수를 연달아 찌르면 저주가 옮겨 오고, 다른 행동을 하면 아문다', () => {
  const s = run(start('beast'), 'stab');
  assert.deepEqual([s.wounds, s.stats.hp, s.research.beast, s.end], [1, 88, 28, null]);
  assert.equal(run(s, 'stab').end, 'cursed');
  for (const id of ['rest', 'observe', 'comfort']) assert.equal(run(s, id, 'stab').end, null);
  // 방을 나갔다 와도 상처는 그대로다
  assert.equal(run(Game.meet(run(Game.meet(s, 'skull'), 'observe'), 'beast'), 'stab').end, 'cursed');
});

test('살인마는 잠잠함과 날뜀을 되풀이하고, 구속구가 느슨할수록 잠잠한 시간이 짧다', () => {
  const rages = (s, n) => Array.from({ length: n }, () => (s = wait(s, 1)).rage).join('');
  assert.equal(rages(start('killer'), 20), '00000001111000000001');
  const loose = run(start('killer'), 'observe', 'observe', 'observe', 'observe');
  assert.equal(loose.loose, 3);
  assert.equal(rages(wait(loose, 12), 8), '01111001'); // 다음 주기부터 2초만 잠잠하다
  assert.equal(run(loose, 'rest').loose, 3);
  assert.equal(run(loose, 'strap').loose, 0);
  assert.equal(Game.restore({ ...loose, loose: 99 }).loose, 3);
});

test('날뛸 때 다가가면 들이받히고, 멀리서 지켜보는 것은 안전하다', () => {
  const s = wait(start('killer'), 8);
  assert.equal(s.rage, 1);
  assert.equal(run(s, 'observe').stats.hp, 100);
  const hit = run(s, 'ring');
  assert.deepEqual([hit.stats.hp, hit.research.killer, hit.deeds.lowestHp, hit.end], [55, 0, 55, null]);
  assert.deepEqual([run(hit, 'ring', 'ring').end, run(hit, 'ring', 'ring').stats.hp], ['crushed', 0]);
  assert.equal(run(withStats(s, { sanity: 0 }), 'ring').stats.hp, 10); // 정신력이 바닥나면 두 배
});
