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
      doze: 0, // 공허한 꿈이 모은 빛
      sleep: 0, // 잠든 뒤 영혼을 빼앗기기까지 남은 시간(초)
      shakes: 0, // 깨어나려면 더 깨워야 하는 횟수
      tale: 0, // 늙은 여인의 이야기를 들은 시간(초). 방을 나가면 0으로 돌아간다
      wounds: 0, // 야수가 입은 상처. 남아 있을 때 또 찌르면 저주가 옮겨 온다
      loose: 0, // 살인마의 구속구가 느슨해진 정도
      rage: 0, // 살인마가 날뛰는 중이면 1
      beat: abnormality('killer').frenzy.calm[0], // 살인마의 상태가 바뀌기까지 남은 시간(초)
      care: 0, // 요정의 보살핌이 남은 시간(초)
      baptisms: 0, // 역병의사에게 받은 세례 횟수
      end: null, // 'faint' 쓰러짐 | 'gone' 파도에 휩쓸림 | 'eaten' 요정에게 먹힘 | 'cocoon' 고치가 됨 | 'swallowed' 통째로 먹힘 | 'dreaming' 영혼을 빼앗김 | 'audience' 영원한 청중이 됨 | 'cursed' 새로운 야수가 됨 | 'crushed' 들이받혀 쓰러짐 | 'clear' 연구 완료 | 'whitenight' 백야 강림 (두개골만이 되돌릴 수 있다)
    };
  }

  // id 가 null 이면 돌려보낸다. 백야가 강림했을 때 두개골을 부르면 백야가 처치되고 파우스트가 돌아온다
  function meet(state, id) {
    if (id !== null && !abnormality(id)) throw new Error('알 수 없는 환상체: ' + id);
    if (state.sleep) return state;
    if (state.end === 'whitenight' && id === 'skull') return { ...state, partner: id, baptisms: 0, tale: 0, end: null };
    // 보살핌을 받는 중에 요정 곁을 떠나면 먹이를 뺏기지 않으려는 요정들에게 먹힌다
    if (!state.end && state.care > 0 && id !== null && id !== 'fairy') return { ...state, care: 0, stats: { ...state.stats, hp: 0 }, end: 'eaten' };
    return state.end ? state : { ...state, partner: id, tale: 0 };
  }

  const tells = state => (state.partner ? abnormality(state.partner).tale : undefined);
  // 시간이 흐르면 상태가 변하는 중인지
  const isTicking = state => !state.end && Boolean(state.care || state.sleep || tells(state) || state.partner === 'killer');

  // 1초가 지났을 때. 보살핌을 받으면 조금씩 회복하고, 잠들어 있으면 영혼을 빼앗길 때가 다가오고,
  // 이야기를 듣고 있으면 저주가 정신을 물들이고, 살인마는 잠잠함과 날뜀을 되풀이한다
  function tick(state) {
    if (!isTicking(state)) return state;
    const stats = { ...state.stats };
    let { care, sleep, tale } = state;
    if (care) {
      const { every, effects } = abnormality('fairy').care;
      care -= 1;
      if (care % every === 0) for (const key in effects) stats[key] = clamp(stats[key] + effects[key]);
    }
    if (sleep) {
      sleep -= 1;
      stats.mood = clamp(stats.mood + 1); // 행복한 꿈을 꾼다
      if (!sleep) return { ...state, care, sleep, stats: { ...stats, hp: 0 }, end: 'dreaming' };
    }
    const story = tells(state);
    if (story) {
      tale += 1;
      if (tale % story.every === 0) stats.sanity = clamp(stats.sanity + story.sanity);
      if (tale % story.every === 0 && !stats.sanity) return { ...state, care, sleep, tale, stats, end: 'audience' };
    }
    let { rage, beat } = state;
    if (state.partner === 'killer') {
      const { calm, rage: seconds } = abnormality('killer').frenzy;
      beat -= 1;
      if (beat <= 0) { rage = 1 - rage; beat = rage ? seconds : calm[state.loose]; }
    }
    return { ...state, care, sleep, tale, rage, beat, stats };
  }

  const isClear = research => Object.values(research).every(v => v >= 100);

  // 잠든 대상을 한 번 깨운다. 꿈에서 나오지 않으려 하므로 여러 번 깨워야 한다
  function wake(state) {
    if (state.end || !state.sleep) return state;
    if (state.shakes > 1) return { ...state, shakes: state.shakes - 1 };
    const { mood, research: found } = abnormality('dream').sleep;
    const stats = { ...state.stats, mood: clamp(state.stats.mood + mood) };
    const research = { ...state.research, dream: clamp(state.research.dream + found) };
    return { ...state, sleep: 0, shakes: 0, stats, research, end: isClear(research) ? 'clear' : null };
  }

  function findExperiment(partner, id) {
    return id === data.rest.id ? data.rest : abnormality(partner).experiments.find(e => e.id === id);
  }

  // 지금 이 실험을 하면 들이받히는지
  const isStruck = (state, plan) => Boolean(state.partner === 'killer' && state.rage && plan.reach);

  function experiment(state, id) {
    if (state.end || state.sleep || !state.partner) return state;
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
    // 상처 입은 야수를 또 찌르면 야수가 죽고, 찌른 쪽이 새로운 야수가 된다
    if (plan.stab && state.wounds) return { ...state, wounds: 0, end: 'cursed' };
    const wounds = partner === 'beast' ? Number(Boolean(plan.stab)) : state.wounds;
    const broken = state.stats.sanity <= 0; // 정신력이 바닥나면 체력 피해가 두 배
    if (isStruck(state, plan)) {
      const hp = clamp(state.stats.hp + abnormality('killer').frenzy.hit * (broken ? 2 : 1));
      const deeds = { ...state.deeds, lowestHp: Math.min(state.deeds.lowestHp, hp) };
      return { ...state, stats: { ...state.stats, hp }, deeds, end: hp ? null : 'crushed' };
    }
    const loose = partner !== 'killer' || plan === data.rest ? state.loose
      : plan.tightens ? 0 : Math.min(abnormality('killer').frenzy.calm.length - 1, state.loose + 1);
    const brood = !nest ? state.brood : plan.clears ? 0 : Math.min(nest, state.brood + 1);
    const stats = { ...state.stats };
    for (const key in plan.effects) {
      if (key === 'sanity' && plan === data.rest && tells(state)) continue; // 이야기 속에서는 쉬어도 정신이 쉬지 못한다
      let change = plan.effects[key];
      if (broken && key === 'hp' && change < 0) change *= 2;
      stats[key] = clamp(stats[key] + change);
    }
    const research = { ...state.research, [partner]: clamp(state.research[partner] + plan.research) };
    const care = partner === 'fairy' && plan !== data.rest ? abnormality('fairy').care.seconds : state.care;
    const end = stats.hp <= 0 ? 'faint' : isClear(research) ? 'clear' : null;
    const nap = abnormality(partner).sleep;
    const doze = nap && plan !== data.rest ? state.doze + 1 : state.doze;
    const hit = !end && nap && doze >= nap.charge; // 모인 빛에 맞아 잠든다
    return {
      ...state,
      stats,
      research,
      care,
      brood,
      wounds,
      loose,
      doze: hit ? 0 : doze,
      sleep: hit ? nap.seconds : 0,
      shakes: hit ? nap.shakes : 0,
      log: [...state.log, { partner, id }],
      deeds: {
        done: [...new Set([...state.deeds.done, `${partner}/${id}`])],
        lowestHp: Math.min(state.deeds.lowestHp, stats.hp),
      },
      end,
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
      loose: Math.min(abnormality('killer').frenzy.calm.length - 1, Math.max(0, Math.trunc(saved.loose) || 0)),
      ...numbers({ rage: 0, beat: fresh.beat, baptisms: 0, brood: 0, doze: 0, sleep: 0, shakes: 0, tale: 0, wounds: 0, care: 0 }, saved),
      stats: numbers(fresh.stats, saved.stats),
      research: numbers(fresh.research, saved.research),
      partner: abnormality(saved.partner) ? saved.partner : null,
      log: list(saved.log).filter(e => e && abnormality(e.partner) && findExperiment(e.partner, e.id)),
      deeds: { done: list(deeds.done), ...numbers({ lowestHp: 100 }, deeds) },
      confessed: list(saved.confessed),
      end: typeof saved.end === 'string' ? saved.end : null,
    };
  }

  return { create, restore, meet, isTicking, isStruck, tick, wake, experiment, findExperiment, confess, takeCan, baptize };
})();
if (typeof module !== 'undefined') module.exports = Game;
