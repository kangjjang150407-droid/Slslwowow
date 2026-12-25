// 게임 규칙: 화면과 무관한 순수 함수만 둔다. 상태는 항상 새 객체로 돌려준다.
var Game = (function () {
  const data = typeof module !== 'undefined' ? require('./data.js') : GameData;
  const clamp = v => Math.min(100, Math.max(0, v));
  const abnormality = id => data.abnormalities.find(a => a.id === id);

  function create() {
    return {
      stats: Object.fromEntries(data.stats.map(s => [s.id, s.start])),
      research: Object.fromEntries(data.abnormalities.map(a => [a.id, 0])),
      partner: null, // 함께 있는 환상체
      log: [],
      // 실제로 한 일. 기억(log)을 잃어도 남아서 고해의 참거짓을 가린다
      deeds: { done: [], lowestHp: 100 },
      confessed: [],
      brood: 0, // 발밑에 모인 새끼 거미 수
      care: 0, // 요정의 보살핌이 남은 시간(초)
      baptisms: 0, // 역병의사에게 받은 세례 횟수
      end: null, // 'faint' 쓰러짐 | 'gone' 파도에 휩쓸림 | 'eaten' 요정에게 먹힘 | 'cocoon' 고치가 됨 | 'swallowed' 통째로 먹힘 | 'clear' 연구 완료 | 'whitenight' 백야 강림 (두개골만이 되돌릴 수 있다)
    };
  }

  // id 가 null 이면 돌려보낸다. 백야가 강림했을 때 두개골을 부르면 백야가 처치되고 파우스트가 돌아온다
  function meet(state, id) {
    if (id !== null && !abnormality(id)) throw new Error('알 수 없는 환상체: ' + id);
    if (state.end === 'whitenight' && id === 'skull') return { ...state, partner: id, baptisms: 0, end: null };
    // 보살핌을 받는 중에 요정 곁을 떠나면 먹이를 뺏기지 않으려는 요정들에게 먹힌다
    if (!state.end && state.care > 0 && id !== null && id !== 'fairy') return { ...state, care: 0, stats: { ...state.stats, hp: 0 }, end: 'eaten' };
    return state.end ? state : { ...state, partner: id };
  }

  // 1초가 지났을 때. 보살핌을 받는 동안 조금씩 회복한다
  function tick(state) {
    if (state.end || !state.care) return state;
    const { every, effects } = abnormality('fairy').care;
    const care = state.care - 1;
    const stats = { ...state.stats };
    if (care % every === 0) for (const key in effects) stats[key] = clamp(stats[key] + effects[key]);
    return { ...state, care, stats };
  }

  function findExperiment(partner, id) {
    return id === data.rest.id ? data.rest : abnormality(partner).experiments.find(e => e.id === id);
  }

  function experiment(state, id) {
    if (state.end || !state.partner) return state;
    const { partner } = state;
    const { brood: nest, luredAt } = abnormality(partner);
    const plan = findExperiment(partner, id);
    if (!plan) throw new Error('알 수 없는 실험: ' + id);
    // 새끼를 밟으면 어미가 대상을 고치로 만든다
    if (plan.near && state.brood >= nest) return { ...state, brood: 0, stats: { ...state.stats, hp: 0 }, end: 'cocoon' };
    // 꽃에 홀려 방심한 채 다가가거나 쉬면 먹힌다
    if (luredAt && state.stats.mood >= luredAt && (plan.near || plan === data.rest)) {
      return { ...state, stats: { ...state.stats, hp: 0 }, end: 'swallowed' };
    }
    const brood = !nest ? state.brood : plan.clears ? 0 : Math.min(nest, state.brood + 1);
    const broken = state.stats.sanity <= 0; // 정신력이 바닥나면 체력 피해가 두 배
    const stats = { ...state.stats };
    for (const key in plan.effects) {
      let change = plan.effects[key];
      if (broken && key === 'hp' && change < 0) change *= 2;
      stats[key] = clamp(stats[key] + change);
    }
    const research = { ...state.research, [partner]: clamp(state.research[partner] + plan.research) };
    const care = partner === 'fairy' && plan !== data.rest ? abnormality('fairy').care.seconds : state.care;
    const clear = Object.values(research).every(v => v >= 100);
    return {
      ...state,
      stats,
      research,
      care,
      brood,
      log: [...state.log, { partner, id }],
      deeds: {
        done: [...new Set([...state.deeds.done, `${partner}/${id}`])],
        lowestHp: Math.min(state.deeds.lowestHp, stats.hp),
      },
      end: stats.hp <= 0 ? 'faint' : clear ? 'clear' : null,
    };
  }

  // 같은 죄는 한 번만 고해할 수 있다. result: 'true' | 'false' | null(받아 주지 않음)
  function confess(state, sinId) {
    const sin = abnormality('skull').sins.find(s => s.id === sinId);
    if (!sin) throw new Error('알 수 없는 죄: ' + sinId);
    if (state.end || state.partner !== 'skull' || state.confessed.includes(sinId)) return { state, result: null };
    if (!sin.happened(state.deeds)) return { state: { ...state, log: [] }, result: 'false' };
    const stats = { ...state.stats, sanity: clamp(state.stats.sanity + sin.heal) };
    return { state: { ...state, stats, confessed: [...state.confessed, sinId] }, result: 'true' };
  }

  // 캔 받기. cans: 받은 캔 ('red' 는 정신력, 'purple' 은 체력). 비어 있으면 파도에 휩쓸린 것이다
  function takeCan(state) {
    if (state.end || state.partner !== 'shrimp') return { state, cans: null };
    const { hp, sanity } = state.stats;
    const { canHeal } = abnormality('shrimp');
    const cans = [];
    const stats = { ...state.stats };
    if (hp < 100) { cans.push('red'); stats.sanity = clamp(sanity + canHeal); }
    if (sanity < 100) { cans.push('purple'); stats.hp = clamp(hp + canHeal); }
    if (!cans.length) return { state: { ...state, end: 'gone' }, cans };
    return { state: { ...state, stats }, cans };
  }

  // 세례 받기. 정해진 횟수에 이르면 백야가 나타나고, 마주한 정신은 무너진다
  function baptize(state) {
    if (state.end || state.partner !== 'doctor') return state;
    const { hp, sanity, limit } = abnormality('doctor').baptism;
    const baptisms = state.baptisms + 1;
    if (baptisms >= limit) return { ...state, baptisms, stats: { ...state.stats, sanity: 0 }, end: 'whitenight' };
    const stats = { ...state.stats, hp: clamp(state.stats.hp + hp), sanity: clamp(state.stats.sanity + sanity) };
    return { ...state, baptisms, stats };
  }

  // 저장해 둔 상태를 되살린다. 저장한 뒤 새로 생긴 값은 처음 값으로 채우고, 없어진 환상체와 실험은 뺀다
  function restore(saved) {
    if (!saved || typeof saved !== 'object' || !saved.stats || !saved.research) return null;
    const fresh = create();
    const numbers = (base, from) => Object.fromEntries(Object.keys(base).map(k =>
      [k, Number.isFinite(from[k]) ? clamp(from[k]) : base[k]]));
    const deeds = saved.deeds || fresh.deeds;
    const list = value => (Array.isArray(value) ? value : []);
    return {
      ...fresh,
      ...numbers({ baptisms: 0, brood: 0, care: 0 }, saved),
      stats: numbers(fresh.stats, saved.stats),
      research: numbers(fresh.research, saved.research),
      partner: abnormality(saved.partner) ? saved.partner : null,
      log: list(saved.log).filter(e => e && abnormality(e.partner) && findExperiment(e.partner, e.id)),
      deeds: { done: list(deeds.done), ...numbers({ lowestHp: 100 }, deeds) },
      confessed: list(saved.confessed),
      end: typeof saved.end === 'string' ? saved.end : null,
    };
  }

  return { create, restore, meet, tick, experiment, findExperiment, confess, takeCan, baptize };
})();
if (typeof module !== 'undefined') module.exports = Game;
