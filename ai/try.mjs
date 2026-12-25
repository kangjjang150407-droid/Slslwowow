// 로컬 모델로 반응을 시험한다: node ai/try.mjs <모델.gguf 경로>
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const Game = require('../js/game.js');
const Reaction = require('./reaction.js');

if (!process.argv[2]) {
  console.error('사용법: node ai/try.mjs <모델.gguf 경로>');
  process.exit(1);
}
const { getLlama, LlamaChatSession } = await import('node-llama-cpp');
const llama = await getLlama({ gpu: false, build: 'never' });
const model = await llama.loadModel({ modelPath: process.argv[2] });
const context = await model.createContext({ contextSize: 1024 });
const sequence = context.getSequence();

async function generate([system, user], signal) {
  await sequence.clearHistory();
  const session = new LlamaChatSession({ contextSequence: sequence, systemPrompt: system.content });
  try {
    return await session.prompt(user.content, { maxTokens: 48, temperature: 0.8, topP: 0.9, signal });
  } finally {
    session.dispose({ disposeSequence: false });
  }
}

const plans = [
  [['giggle', 1]], [['giggle', 3]], [['grow', 3]], [['shrink', 3]], [['glitch', 1]],
  [['glitch', 3]], [['glitch', 2], ['rest', 2]], [['glitch', 3], ['glitch', 3], ['glitch', 3]],
];
for (const plan of plans) {
  const state = plan.reduce((s, [id, dose]) => Game.inject(s, id, dose), Game.create());
  const start = Date.now();
  const raw = [];
  const result = await Reaction.react(state, async (...args) => {
    const text = await generate(...args);
    raw.push(text);
    return text;
  }, 30000);
  const note = result.source === 'ai' ? '' : `  ← 거른 원문: ${raw[0]}`;
  console.log(`${plan.map(p => p.join('x')).join('+')} [${result.source}, ${((Date.now() - start) / 1000).toFixed(1)}초] ${result.text}${note}`);
}
await llama.dispose();
