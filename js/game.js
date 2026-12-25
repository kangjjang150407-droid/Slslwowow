// 게임 규칙: 화면과 무관한 순수 함수만 둔다. 상태는 항상 새 객체로 돌려준다.
var Game = (function () {
  const data = typeof module !== 'undefined' ? require('./data.js') : GameData;
  const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

  function create() {
    const stats = {};
    data.stats.forEach(s => { stats[s.id] = s.start; });
    return { stats, size: 1, color: data.baseColor, log: [], over: false };
  }

  function inject(state, drugId, dose) {
    const drug = data.drugs.find(d => d.id === drugId);
    if (!drug) throw new Error('알 수 없는 약품: ' + drugId);
    if (!data.doses.includes(dose)) throw new Error('잘못된 용량: ' + dose);
    if (state.over) return state;

    const stats = { ...state.stats };
    for (const id in drug.effects) stats[id] = clamp(stats[id] + drug.effects[id] * dose, 0, 100);
    // TODO: 약품 조합 반응, 시간에 따른 약효 감소를 여기에 추가
    return {
      stats,
      size: clamp(state.size + (drug.look.size || 0) * dose, ...data.sizeRange),
      color: drug.color,
      log: [...state.log, { drugId, dose }],
      over: stats.hp <= 0,
    };
  }

  return { create, inject };
})();
if (typeof module !== 'undefined') module.exports = Game;
