// 실험체: 게임과 AI 시험 페이지가 함께 쓴다. (림버스 컴퍼니 파우스트의 비공식 2차 창작, 대사는 모두 새로 씀)
var Character = {
  name: '파우스트',
  // 상태에 맞는 스탠딩 이름 (img/이름.webp). talking: 대화에 답하는 중인지
  stands: { calm: '평온', smile: '미소', explain: '설명', laugh: '폭소', smirk: '여유', pain: '고통', worn: '지침' },
  stand(state, talking = false) {
    const { hp, mood, mutation } = state.stats;
    const last = state.log[state.log.length - 1];
    if (hp <= 0) return 'worn';
    if (hp < 40 || mutation > 80) return 'pain';
    if (mood < 35) return 'worn';
    if (talking) return 'explain';
    if (mood > 75) return 'laugh';
    if (mood > 55) return 'smile';
    return last && last.drugId === 'rest' ? 'smirk' : 'calm';
  },
  // 고정 대사: 약품별 반응, 기절(faint), 시작(start), 대화에 답하지 못할 때(say)
  lines: {
    giggle: '웃음이 나오는군요. 파우스트는 원인을 이미 알고 있습니다.',
    grow: '부피가 늘었습니다. 파우스트의 지성에 몸이 맞춰진 셈이죠.',
    shrink: '몸이 줄었네요. 파우스트의 지성은 그대로입니다.',
    glitch: '흥미로운 변이입니다. 파우스트의 예측과 일치하네요.',
    rest: '회복되고 있습니다. 이번 선택은 나쁘지 않았어요.',
    faint: '파우스트는… 잠시 관찰을 중단하겠습니다.',
    start: '준비는 끝났습니다. 파우스트를 실망시키지 마세요.',
    say: '그 질문에 파우스트는 답하지 않겠습니다.',
  },
};
if (typeof module !== 'undefined') module.exports = Character;
