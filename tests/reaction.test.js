// 로컬 AI 반응 테스트 (가짜 AI 사용): node --test
const test = require('node:test');
const assert = require('node:assert');
const Game = require('../js/game.js');
const Character = require('../js/character.js');
const Faust = require('../ai/faust.js');
const Reaction = require('../ai/reaction.js');
const state = Game.inject(Game.create(), 'giggle', 1);
const FALLBACK = { text: Character.lines.giggle, source: 'fallback' };

test('AI 답에서 대사만 뽑는다', () => {
  assert.equal(Reaction.clean('<think>음</think>\n파우스트: "맥박이 빨라졌네요. 파우스트는 침착합니다. 셋째 문장입니다."\n설명'),
    '맥박이 빨라졌네요. 파우스트는 침착합니다.');
});

test('배역에서 벗어난 답은 거른다', () => {
  const bad = ['Hello!', '몸이 变했습니다.', '', '간지러워!', '저는 괜찮습니다.', '나는 천재입니다.', '가'.repeat(100) + '요.', Faust.examples[0][1]];
  for (const text of bad) assert.equal(Reaction.clean(text), null, text);
  assert.ok(Reaction.clean('이 정도는 나쁘지 않습니다.'));
});

test('거른 답은 다시 만들고, 그래도 안 되면 고정 대사를 쓴다', async () => {
  const answers = ['Hello!', '파우스트의 예상대로입니다.'];
  assert.equal((await Reaction.create(async () => answers.shift()).inject(state)).text, '파우스트의 예상대로입니다.');
  assert.deepEqual(await Reaction.create(async () => 'Hello!').inject(state), FALLBACK);
});

test('AI 가 실패하거나 멈추면 고정 대사를 쓰고 생성을 중단시킨다', async () => {
  assert.deepEqual(await Reaction.create(async () => { throw new Error('고장'); }).inject(state), FALLBACK);
  let signal;
  const hang = Reaction.create((_, s) => { signal = s; return new Promise(() => {}); }, { timeoutMs: 10 });
  assert.deepEqual(await hang.inject(state), FALLBACK);
  assert.ok(signal.aborted);
});

test('앞선 주입과 대화를 기억한다', async () => {
  let seen;
  const chat = Reaction.create(async m => { seen = m; return '파우스트는 알고 있습니다.'; });
  await chat.inject(state);
  await chat.say('방금 뭐 맞았어?');
  assert.ok(seen.at(-3).content.includes('깔깔 시럽'));
  assert.equal(seen.at(-1).content, '방금 뭐 맞았어?');
});

test('상태에 맞는 스탠딩을 고르고 그림 파일이 모두 있다', () => {
  const after = (...plan) => plan.reduce((s, [id, dose]) => Game.inject(s, id, dose), Game.create());
  assert.equal(Character.stand(Game.create()), 'calm');
  assert.equal(Character.stand(Game.create(), true), 'explain');
  assert.equal(Character.stand(after(['giggle', 1])), 'smile');
  assert.equal(Character.stand(after(['giggle', 2])), 'laugh');
  assert.equal(Character.stand(after(['rest', 1])), 'smirk');
  assert.equal(Character.stand(after(['grow', 3], ['grow', 3], ['grow', 2])), 'pain');
  assert.equal(Character.stand(after(['glitch', 2])), 'worn');
  for (const name in Character.stands) assert.ok(require('node:fs').existsSync(`${__dirname}/../img/${name}.webp`));
});
