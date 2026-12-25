// 로컬 AI 반응 (아직 게임에 연결하지 않음)
// 수치와 승패는 js/game.js 가 정하고, AI 는 말랑이의 대사 한 줄만 만든다.
// AI 가 느리거나 엉뚱하게 답하면 js/data.js 의 고정 문구로 대신한다.
var Reaction = (function () {
  const data = typeof module !== 'undefined' ? require('../js/data.js') : GameData;
  const MAX_LENGTH = 40;

  const SYSTEM = [
    '너는 게임 속 젤리 캐릭터 "말랑이"다. 방금 가상의 약품을 맞았다.',
    '말랑이가 지금 하는 말 한 문장만 한국어 반말로 쓴다.',
    '30자 이내로 짧고 익살스럽게 쓴다. 숫자, 설명, 따옴표, 이모지는 쓰지 않는다.',
  ].join('\n');

  // 작은 모델은 숫자보다 말로 된 상태를 훨씬 잘 이해한다
  function describe(state) {
    const { hp, mood, mutation } = state.stats;
    return [
      hp <= 0 ? '기절하기 직전이다' : hp < 40 ? '몹시 지쳤다' : hp < 75 ? '조금 지쳤다' : '몸이 튼튼하다',
      mood < 35 ? '기분이 나쁘다' : mood > 65 ? '아주 신났다' : '기분은 보통이다',
      mutation > 60 ? '온몸에 이상한 무늬가 가득하다' : mutation > 25 ? '몸에 무늬가 조금 생겼다' : '',
      state.size > 1.05 ? '몸이 커졌다' : state.size < 0.95 ? '몸이 작아졌다' : '',
    ].filter(Boolean).join(', ');
  }

  // state: 주입이 끝난 뒤의 게임 상태
  function buildMessages(state) {
    const last = state.log[state.log.length - 1];
    const drug = data.drugs.find(d => d.id === last.drugId);
    const amount = ['', '조금', '적당히', '아주 많이'][last.dose];
    return [
      { role: 'system', content: SYSTEM },
      { role: 'user', content: `약품: ${drug.name} (${drug.hint})\n양: ${amount}\n지금 상태: ${describe(state)}\n말랑이의 말:` },
    ];
  }

  // 화면에 보여도 되는 한 문장이면 다듬어 돌려주고, 아니면 null
  function clean(text) {
    const line = String(text)
      .replace(/<think>[\s\S]*?<\/think>/g, '')
      .trim().split('\n')[0]
      .replace(/^말랑이\s*[::]\s*/, '')
      .replace(/["'“”‘’*]/g, '')
      .replace(/\p{Extended_Pictographic}|\uFE0F/gu, '')
      .trim();
    const first = (line.match(/^.*?[.!?~…]+(?=\s|$)/) || [line])[0];
    // 한글과 문장 부호만 허용: 작은 모델이 가끔 섞는 한자·영어를 거른다
    if (!/^[가-힣ㄱ-ㅎㅏ-ㅣ0-9\s.,!?~…]+$/.test(first) || !/[가-힣]/.test(first)) return null;
    return first.length <= MAX_LENGTH ? first : null;
  }

  // generate(messages, signal) => Promise<string> : 어떤 로컬 AI 엔진이든 이 모양으로 끼운다
  async function react(state, generate, timeoutMs = 5000) {
    const last = state.log[state.log.length - 1];
    const fallback = data.drugs.find(d => d.id === last.drugId).reaction;
    const stop = new AbortController();
    let timer;
    try {
      const text = await Promise.race([
        generate(buildMessages(state), stop.signal),
        new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('시간 초과')), timeoutMs); }),
      ]);
      const line = clean(text);
      return line ? { text: line, source: 'ai' } : { text: fallback, source: 'fallback' };
    } catch (e) {
      stop.abort();
      return { text: fallback, source: 'fallback' };
    } finally {
      clearTimeout(timer);
    }
  }

  return { buildMessages, clean, react };
})();
if (typeof module !== 'undefined') module.exports = Reaction;
