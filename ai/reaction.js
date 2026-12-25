// 로컬 AI 반응 (아직 게임에 연결하지 않음)
// 수치와 승패는 js/game.js 가 정하고, AI 는 대사만 만든다.
// AI 가 느리거나 배역에서 벗어나면 js/character.js 의 고정 대사로 대신한다.
var Reaction = (function () {
  const node = typeof module !== 'undefined';
  const data = node ? require('../js/data.js') : GameData;
  const persona = node ? require('./faust.js') : Faust;
  const { lines } = node ? require('../js/character.js') : Character;
  const MAX_LENGTH = 90;
  const MAX_TURNS = 4; // 기억하는 최근 대화 수. 길면 느려지고 작은 모델은 산만해진다

  // 작은 모델은 숫자보다 말로 된 상태를 훨씬 잘 이해한다
  function describe({ stats, size }) {
    return [
      stats.hp <= 0 ? '의식을 잃기 직전이다' : stats.hp < 40 ? '몹시 지쳤다' : stats.hp < 75 ? '조금 지쳤다' : '몸은 멀쩡하다',
      stats.mood < 35 ? '기분이 나쁘다' : stats.mood > 65 ? '아주 들떴다' : '',
      stats.mutation > 60 ? '온몸이 이상한 무늬로 덮였다' : stats.mutation > 25 ? '피부에 무늬가 생겼다' : '',
      size > 1.05 ? '몸이 커졌다' : size < 0.95 ? '몸이 작아졌다' : '',
    ].filter(Boolean).join(', ');
  }

  // state: 주입이 끝난 뒤의 게임 상태
  function situation(state) {
    const { drugId, dose } = state.log[state.log.length - 1];
    const drug = data.drugs.find(d => d.id === drugId);
    const amount = ['', '조금', '적당히', '아주 많이'][dose];
    return `(${drug.name}: ${amount} 주사했다. 효과: ${drug.hint}. 파우스트의 상태: ${describe(state)})`;
  }

  // 배역에 맞는 대사면 다듬어 돌려주고, 아니면 null
  function clean(text) {
    const line = String(text)
      .replace(/<think>[\s\S]*?(<\/think>|$)/g, '')
      .trim().split('\n')[0]
      .replace(/^파우스트\s*[::]\s*/, '')
      .replace(/["“”「」*]|\p{Extended_Pictographic}|\uFE0F/gu, '')
      .replace(/\([^)]*\)/g, '')
      .trim();
    const sentences = (line.match(/[^.!?…]+[.!?…]+/g) || []).slice(0, 2).map(s => s.trim());
    const result = sentences.join(' ');
    if (!result || result.length > MAX_LENGTH) return null;
    // 작은 모델이 가끔 섞는 한자·영어를 거른다
    if (!/^[가-힣0-9\s.,!?…~%'‘’·-]+$/.test(result)) return null;
    // 존댓말이 아니거나 자신을 나/저로 부르면 파우스트가 아니다
    if (!sentences.every(s => /(요|다|까|죠|오)[.!?…]+$/.test(s))) return null;
    if (/(^|\s)(나|저|내|제)(는|가|를|의|도|에게)?(?=[\s,.])/.test(result)) return null;
    if (persona.examples.some(([, said]) => said === result)) return null;
    return result;
  }

  // generate(messages, signal) => Promise<string> : 어떤 로컬 AI 엔진이든 이 모양으로 끼운다
  function create(generate, { timeoutMs = 15000, tries = 2 } = {}) {
    let turns = [];

    async function reply(user, fallback) {
      const messages = [
        { role: 'system', content: persona.system },
        ...[...persona.examples, ...turns].flatMap(([u, a]) => [
          { role: 'user', content: u }, { role: 'assistant', content: a }]),
        { role: 'user', content: user },
      ];
      const stop = new AbortController();
      let timer;
      const timeout = new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error('시간 초과')), timeoutMs);
      });
      let text = null;
      try {
        for (let i = 0; i < tries && !text; i++) {
          text = clean(await Promise.race([generate(messages, stop.signal), timeout]));
        }
      } catch (e) {
        stop.abort();
      } finally {
        clearTimeout(timer);
      }
      const result = text ? { text, source: 'ai' } : { text: fallback, source: 'fallback' };
      turns = [...turns, [user, result.text]].slice(-MAX_TURNS);
      return result;
    }

    return {
      inject(state) {
        const last = state.log[state.log.length - 1];
        return reply(situation(state), lines[state.over ? 'faint' : last.drugId]);
      },
      say(text) {
        return reply(String(text).trim().slice(0, 200), lines.say);
      },
    };
  }

  return { create, clean };
})();
if (typeof module !== 'undefined') module.exports = Reaction;
