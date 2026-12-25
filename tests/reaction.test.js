// 로컬 AI 반응 테스트 (가짜 AI 사용): node --test
const test = require('node:test');
const assert = require('node:assert');
const Game = require('../js/game.js');
const Faust = require('../ai/faust.js');
const Reaction = require('../ai/reaction.js');
const state = Game.create();
const happen = chat => chat.event('파우스트가 두개골을 관찰했다.', state, '고정 대사입니다.');
const FALLBACK = { text: '고정 대사입니다.', source: 'fallback' };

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
  assert.equal((await happen(Reaction.create(async () => answers.shift()))).text, '파우스트의 예상대로입니다.');
  assert.deepEqual(await happen(Reaction.create(async () => 'Hello!')), FALLBACK);
});

test('AI 가 실패하거나 멈추면 고정 대사를 쓰고 생성을 중단시킨다', async () => {
  assert.deepEqual(await happen(Reaction.create(async () => { throw new Error('고장'); })), FALLBACK);
  let signal;
  const hang = Reaction.create((_, s) => { signal = s; return new Promise(() => {}); }, { timeoutMs: 10 });
  assert.deepEqual(await happen(hang), FALLBACK);
  assert.ok(signal.aborted);
});

test('앞선 실험과 대화를 기억한다', async () => {
  let seen;
  const chat = Reaction.create(async m => { seen = m; return '파우스트는 알고 있습니다.'; });
  await happen(chat);
  await chat.say('방금 뭐 했어?');
  assert.ok(seen.at(-3).content.includes('두개골을 관찰'));
  assert.equal(seen.at(-1).content, '방금 뭐 했어?');
  chat.forget();
  await chat.say('기억나?');
  assert.ok(!seen.some(m => m.content.includes('두개골을 관찰')));
});

test("가리키는 '저'는 받아들이고 자신을 낮춘 '저'는 거른다", () => {
  assert.equal(Reaction.clean('저 구조물은 흥미롭군요.'), '저 구조물은 흥미롭군요.');
  assert.equal(Reaction.clean('예상 범위 내의 현상입니다.'), '예상 범위 내의 현상입니다.');
  assert.equal(Reaction.clean('저는 괜찮습니다.'), null);
  assert.equal(Reaction.clean('제 몸은 멀쩡합니다.'), null);
});

test('메시지 앞쪽의 배역 설정은 대화가 쌓여도 그대로다', async () => {
  const seen = [];
  const chat = Reaction.create(async m => { seen.push(m); return '흥미롭군요.'; });
  await chat.say('안녕?');
  await chat.say('뭐 해?');
  assert.deepEqual(seen[0].slice(0, Reaction.FIXED), seen[1].slice(0, Reaction.FIXED));
  assert.equal(seen[0].length, Reaction.FIXED + 1);
});
