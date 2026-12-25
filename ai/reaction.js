// 로컬 AI 반응 (안드로이드 앱과 AI 시험 페이지에서 쓴다)
// 수치와 승패는 js/game.js 가 정하고, AI 는 대사만 만든다.
// AI 가 느리거나 배역에서 벗어나면 고정 대사로 대신한다.
var Reaction = (function () {
  const node = typeof module !== 'undefined';
  const persona = node ? require('./faust.js') : Faust;
  const { lines } = node ? require('../js/character.js') : Character;
  const MAX_LENGTH = 90;
  const MAX_TURNS = 2; // 기억하는 최근 대화 수. 길면 느려지고 작은 모델은 산만해진다

  // 작은 모델은 숫자보다 말로 된 상태를 훨씬 잘 이해한다
  function describe({ hp, sanity, mood }) {
    return [
      hp <= 0 ? '의식을 잃기 직전이다' : hp < 40 ? '몹시 지쳤다' : hp < 75 ? '조금 지쳤다' : '몸은 멀쩡하다',
      sanity < 25 ? '정신이 무너지기 직전이다' : sanity < 50 ? '정신이 흐릿하다' : '',
      mood < 25 ? '기분이 나쁘다' : mood > 60 ? '기분이 좋다' : '',
    ].filter(Boolean).join(', ');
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
    // '저 구조물', '범위 내의'처럼 자신을 뜻하지 않는 말은 받아들인다
    if (/(^|\s)((나|저|내|제)(는|가|를|도|에게)|(나|저)의|나|내|제)(?=[\s,.])/.test(result)) return null;
    if (persona.examples.some(([, said]) => said === result)) return null;
    return result;
  }

  const pairs = list => list.flatMap(([u, a]) => [{ role: 'user', content: u }, { role: 'assistant', content: a }]);
  const FIXED = 1 + persona.examples.length * 2; // 메시지 앞쪽에서 늘 같은 배역 설정의 개수

  // generate(messages, signal) => Promise<string> : 어떤 로컬 AI 엔진이든 이 모양으로 끼운다
  function create(generate, { timeoutMs = 15000, tries = 2 } = {}) {
    let turns = [];

    async function reply(user, fallback) {
      const messages = [
        { role: 'system', content: persona.system }, ...pairs(persona.examples), ...pairs(turns),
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
      // 무슨 일이 일어났을 때. fallback: AI 가 답하지 못하면 쓸 고정 대사
      event(what, state, fallback) {
        return reply(`(${what} 파우스트의 상태: ${describe(state.stats)})`, fallback);
      },
      forget() { turns = []; },
      say(text) {
        return reply(String(text).trim().slice(0, 200), lines.say);
      },
    };
  }

  return { create, clean, FIXED };
})();
if (typeof module !== 'undefined') module.exports = Reaction;
