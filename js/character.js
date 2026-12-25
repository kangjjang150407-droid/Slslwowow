// 파우스트: 게임과 AI 시험 페이지가 함께 쓴다. (림버스 컴퍼니 파우스트의 비공식 2차 창작, 대사는 모두 새로 씀)
var Character = {
  name: '파우스트',
  // 상태에 맞는 스탠딩 이름 (img/이름.webp). talking: 대화에 답하는 중인지
  stands: { calm: '평온', smile: '미소', explain: '설명', laugh: '폭소', smirk: '여유', pain: '고통', worn: '지침', apostle: '사도로 변한 모습' },
  stand({ stats, log, end, sleep }, talking = false) {
    const last = log.length ? log[log.length - 1].id : null;
    if (end === 'whitenight') return 'apostle';
    if (end === 'clear') return 'laugh';
    if (sleep || stats.hp <= 0) return 'worn';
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
    asleep: '빛이 번쩍였고, 파우스트는 그대로 잠들었다. 꿈속에서 아주 행복해 보인다.',
    wake: '…꿈이었군요. 꽤 정교한 환상이었습니다만, 파우스트를 속이기에는 부족했습니다.',
    dreaming: '파우스트는 끝내 눈을 뜨지 않았다. 영혼은 행복한 꿈속에 남겨졌다.',
    leave: '문을 닫았습니다. 이야기는 아직 들리는 것 같지만… 파우스트의 착각이겠죠.',
    audience: '흔들의자가 다시 삐걱인다. 파우스트는 더 이상 문을 보지 않는다. 이야기는 끝나지 않을 것이다.',
    cursed: '야수가 웃었다. 왜 웃는지 묻기도 전에 파우스트의 몸에 수백 개의 눈이 뜨였다. 이제 이 성은 파우스트의 것이다.',
    struck: '…윽. 박자를 잘못 읽었군요. 다음에는 파우스트가 먼저 멈추겠습니다.',
    crushed: '금속이 부딪치는 듯한 소리가 났다. 끝나, 시작해, 끝나, 시작해. 파우스트는 일어나지 않는다. 끝났다.',
    swallowed: '꽃이 고개를 숙였다. 다음 순간 바닥이 통째로 입을 벌렸고, 파우스트는 보이지 않았다.',
    cocoon: '발밑에서 작은 것이 바스러졌다. 어둠 속의 눈이 일제히 뜨이고, 파우스트는 고치가 되었다.',
    eaten: '요정들이 한꺼번에 몰려들었다. 보살핌은 먹이를 신선하게 지키는 일이었다.',
    can: '탄산의 자극이 회복을 돕는군요. 성분은 파우스트가 나중에 분석하겠습니다.',
    baptize: '통증이 사라졌군요. 의술인지 다른 무엇인지, 파우스트는 의심을 거두지 않겠습니다.',
    slain: '…파우스트가 돌아왔습니다. 두개골이 백야를 단숨에 끝냈군요. 이건 계산에 없던 일입니다.',
    confessTrue: '정직한 고해였네요. 파우스트의 정신도 한결 맑아졌습니다.',
    confessFalse: '…방금까지 무슨 이야기를 하고 있었죠? 파우스트가 잊을 리 없는데요.',
    say: '그 질문에 파우스트는 답하지 않겠습니다.',
  },
};
if (typeof module !== 'undefined') module.exports = Character;
