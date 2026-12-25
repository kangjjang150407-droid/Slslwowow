// 로컬 AI 반응 테스트 (가짜 AI 사용): node --test
const test = require('node:test');
const assert = require('node:assert');
const Game = require('../js/game.js');
const Reaction = require('../ai/reaction.js');
const state = Game.inject(Game.create(), 'giggle', 1);
const FALLBACK = { text: '말랑이가 킥킥 웃는다!', source: 'fallback' };

test('AI 답에서 대사 한 문장만 뽑는다', async () => {
  const r = await Reaction.react(state, async () => '<think>음</think>\n말랑이: "으헤헤 간지러워! 😂 또 줘!"\n설명…');
  assert.deepEqual(r, { text: '으헤헤 간지러워!', source: 'ai' });
});

test('한국어가 아니거나 너무 길거나 비면 고정 문구를 쓴다', async () => {
  for (const bad of ['Hello!', '몸이 变해!', '', '가'.repeat(80)]) {
    assert.deepEqual(await Reaction.react(state, async () => bad), FALLBACK);
  }
});

test('AI 가 실패하거나 멈추면 고정 문구를 쓰고 생성을 중단시킨다', async () => {
  assert.deepEqual(await Reaction.react(state, async () => { throw new Error('고장'); }), FALLBACK);
  let signal;
  const r = await Reaction.react(state, (_, s) => { signal = s; return new Promise(() => {}); }, 10);
  assert.deepEqual(r, FALLBACK);
  assert.ok(signal.aborted);
});
