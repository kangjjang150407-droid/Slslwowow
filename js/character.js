// 파우스트: 게임과 AI 시험 페이지가 함께 쓴다. (림버스 컴퍼니 파우스트의 비공식 2차 창작, 대사는 모두 새로 씀)
var Character = {
  name: '파우스트',
  // 상태에 맞는 스탠딩 이름 (img/이름.webp). talking: 대화에 답하는 중인지
  stands: { calm: '평온', smile: '미소', explain: '설명', laugh: '폭소', smirk: '여유', pain: '고통', worn: '지침' },
  stand({ stats, log, end }, talking = false) {
    const last = log.length ? log[log.length - 1].id : null;
    if (end === 'clear') return 'laugh';
    if (stats.hp <= 0) return 'worn';
    if (stats.hp < 40) return 'pain';
    if (stats.sanity < 25 || stats.mood < 25) return 'worn';
    if (talking || last === 'observe') return 'explain';
    if (last === 'rest') return 'smirk';
    return stats.mood > 60 ? 'smile' : 'calm';
  },
  // 환상체와 실험에 딸리지 않은 고정 대사
  lines: {
    start: '어떤 환상체와 실험할지 고르세요. 파우스트는 준비됐습니다.',
    faint: '파우스트는… 잠시 관찰을 중단하겠습니다.',
    clear: '모든 연구가 끝났습니다. 물론 파우스트는 처음부터 결과를 알고 있었어요.',
    gone: '보라색 파도가 지나간 자리에는 아무것도 남지 않았다.',
    can: '탄산의 자극이 회복을 돕는군요. 성분은 파우스트가 나중에 분석하겠습니다.',
    confessTrue: '정직한 고해였네요. 파우스트의 정신도 한결 맑아졌습니다.',
    confessFalse: '…방금까지 무슨 이야기를 하고 있었죠? 파우스트가 잊을 리 없는데요.',
    say: '그 질문에 파우스트는 답하지 않겠습니다.',
  },
};
if (typeof module !== 'undefined') module.exports = Character;
