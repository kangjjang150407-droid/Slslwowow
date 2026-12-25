// 게임 규칙 테스트: node --test
const test = require('node:test');
const assert = require('node:assert');
const Data = require('../js/data.js');
const Game = require('../js/game.js');

test('용량에 비례해 수치가 변하고 원래 상태는 그대로다', () => {
  const before = Game.create();
  const after = Game.inject(before, 'grow', 2);
  assert.deepEqual(after.stats, { hp: 84, mood: 50, mutation: 16 });
  assert.equal(before.stats.hp, 100);
  assert.deepEqual(after.log, [{ drugId: 'grow', dose: 2 }]);
});

test('어떤 약품이든 수치와 크기가 범위를 벗어나지 않는다', () => {
  for (const drug of Data.drugs) {
    let s = Game.create();
    for (let i = 0; i < 50; i++) s = Game.inject(s, drug.id, 3);
    for (const v of Object.values(s.stats)) assert.ok(v >= 0 && v <= 100);
    assert.ok(s.size >= Data.sizeRange[0] && s.size <= Data.sizeRange[1]);
  }
});

test('체력이 0이 되면 끝나고 더 주입되지 않는다', () => {
  let s = Game.create();
  while (!s.over) s = Game.inject(s, 'glitch', 3);
  assert.equal(s.stats.hp, 0);
  assert.equal(Game.inject(s, 'rest', 1), s);
});

test('잘못된 약품과 용량은 거부한다', () => {
  assert.throws(() => Game.inject(Game.create(), '없음', 1));
  assert.throws(() => Game.inject(Game.create(), 'rest', 99));
});
