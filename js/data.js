// 게임 데이터: 수치, 환상체, 실험. 환상체나 실험을 추가하면 화면에 자동으로 나타난다.
var GameData = {
  // 파우스트의 수치 (0~100)
  stats: [
    { id: 'hp', name: '체력', start: 100 },
    { id: 'sanity', name: '정신력', start: 80 },
    { id: 'mood', name: '기분', start: 50 },
  ],
  // 어느 환상체와 있든 할 수 있는 일
  rest: { id: 'rest', name: '잠시 쉬기', hint: '조금 회복한다', effects: { hp: 6, sanity: 6, mood: 5 }, research: 0, line: '휴식도 실험 계획의 일부입니다. 파우스트가 그렇게 정했으니까요.' },
  // 환상체: 한 번에 하나와 실험한다. 그림은 img/<id>.webp
  // arrival: 나타날 때, scene: 실험할 때 AI 에게 알려 주는 상황 / line: AI 가 없을 때의 대사
  abnormalities: [
    // 저지른 잘못을 고해하면 정신력을 돌려주고, 거짓이면 기억을 지운다
    {
      id: 'skull',
      name: '단 한번의 악과 수백 가지의 선행',
      arrival: '가시관을 쓴 거대한 두개골이 십자가에 묶인 채 공중에 나타났다. 공격하지는 않는다.',
      line: '떠 있는 두개골이군요. 먼저 공격하지는 않을 테니 파우스트는 관찰하겠습니다.',
      experiments: [
        { id: 'observe', name: '떨어져서 관찰하기', hint: '안전하지만 느리다', effects: { sanity: -6 }, research: 10,
          scene: '파우스트가 떠 있는 두개골을 멀리서 관찰했다.', line: '부유 높이는 약 2미터로 일정하네요. 파우스트의 눈금은 정확합니다.' },
        { id: 'record', name: '이빨 소리 녹음하기', hint: '정신력이 많이 깎인다', effects: { sanity: -14, mood: -5 }, research: 16,
          scene: '파우스트가 두개골이 이빨을 딱딱거리는 소리를 가까이서 오래 녹음했다.', line: '불규칙해 보이지만 규칙이 있습니다. 파우스트만 알아들은 모양이군요.' },
        { id: 'touch', name: '가시관 만져 보기', hint: '체력이 많이 깎인다', effects: { hp: -20, sanity: -4 }, research: 25,
          scene: '파우스트가 두개골의 가시관을 맨손으로 만지다가 손을 찔렸다.', line: '가시의 경도는 확인했습니다. 피가 나는 것은 예상한 비용이에요.' },
      ],
      // happened: 지금까지 한 일(deeds)로 참인지 가린다 / heal: 회복되는 정신력. 무거운 죄일수록 크다
      sins: [
        { id: 'watch', text: '지켜보기만 하고 돕지 않았다', heal: 10, happened: d => d.done.includes('skull/observe') },
        { id: 'noise', text: '신경을 긁는 소리를 억지로 듣게 했다', heal: 15, happened: d => d.done.includes('skull/record') },
        { id: 'thorn', text: '가시관을 맨손으로 만지게 했다', heal: 25, happened: d => d.done.includes('skull/touch') },
        { id: 'tired', text: '지친 것을 보고도 실험을 계속했다', heal: 30, happened: d => d.lowestHp < 60 },
        { id: 'cruel', text: '쓰러지기 직전까지 몰아붙였다', heal: 45, happened: d => d.lowestHp < 30 },
      ],
    },
    // 체력이나 정신력이 모자라면 캔을 주고, 둘 다 가득하면 파도로 쓸어 버린다
    {
      id: 'shrimp',
      name: '뚜껑 따인 웰치어스',
      arrival: '멜빵바지에 노란 장화를 신은 새우 인간이 나타나 캔 음료를 내밀 준비를 한다.',
      line: '새우군요. 캔 음료를 권하는 새우. 파우스트도 처음 보는 표본입니다.',
      canHeal: 20,
      experiments: [
        { id: 'observe', name: '떨어져서 관찰하기', hint: '안전하지만 느리다', effects: { sanity: -4 }, research: 10,
          scene: '파우스트가 가만히 서 있는 새우 인간을 멀리서 관찰했다.', line: '눈을 깜빡이지 않네요. 파우스트와의 눈싸움은 무의미합니다.' },
        { id: 'boots', name: '장화 벗겨 보기', hint: '걷어차일 수 있다', effects: { hp: -12, mood: 5 }, research: 16,
          scene: '파우스트가 새우 인간의 노란 장화를 벗기려다 걷어차였다.', line: '발차기의 위력도 기록하겠습니다. 장화 속은… 다음 기회에 확인하죠.' },
        { id: 'analyze', name: '음료 성분 분석하기', hint: '체력과 정신력이 깎인다', effects: { hp: -12, sanity: -14 }, research: 25,
          scene: '파우스트가 정체 모를 음료를 직접 맛보며 성분을 분석했다.', line: '알려지지 않은 성분이 셋 있군요. 혀가 저린 것은 넷째 단서입니다.' },
      ],
    },
    // 세례로 몸과 마음을 치료해 준다. 세례가 정해진 횟수에 이르면 백야와 사도로 변한다
    {
      id: 'doctor',
      name: '역병의사',
      arrival: '검은 날개에 새 부리 가면을 쓴 의사가 정중히 인사하며, 세상의 병을 고치러 왔다고 말한다.',
      line: '예의를 아는 환상체군요. 진단이 맞는지는 파우스트가 판단하겠습니다.',
      baptism: { hp: 25, sanity: 15, limit: 12 },
      experiments: [
        { id: 'observe', name: '진료 지켜보기', hint: '안전하지만 느리다', effects: { sanity: -5 }, research: 10,
          scene: '파우스트가 역병의사의 진료 모습을 조용히 지켜보았다.', line: '손놀림은 훌륭합니다. 병명을 끝내 말하지 않는 점만 빼면요.' },
        { id: 'debate', name: '전염병에 대해 논쟁하기', hint: '정신력이 많이 깎인다', effects: { sanity: -16, mood: 5 }, research: 18,
          scene: '파우스트가 역병의사와 세상을 덮은 전염병이 정말 있는지 오래 논쟁했다.', line: '논리는 빈약한데 확신은 완벽하군요. 파우스트와는 정반대입니다.' },
        { id: 'feather', name: '날개 깃털 뽑기', hint: '체력과 기분이 깎인다', effects: { hp: -18, mood: -8 }, research: 25,
          scene: '파우스트가 역병의사의 검은 깃털을 뽑다가 날개에 부딪혀 넘어졌다.', line: '깃털 하나를 확보했습니다. 사과는 의사 쪽에서 먼저 하더군요.' },
      ],
      // 백야가 나타났을 때 차례로 나오는 말 (모두 새로 쓴 대사)
      sermon: [
        '열두 번 고개를 숙인 자여, 이제 눈을 들어 새벽을 보라.',
        '너희가 병이라 부르던 것은, 나를 기다리던 긴 밤이었노라.',
        '두려워 말라. 내 날개 아래에서는 누구도 앓지 않으리니.',
        '일어나라, 나의 첫 번째 사도여. 아침이 왔음을 온 땅에 알리라.',
      ],
    },
    // 실험한 대상을 작은 요정들이 한동안 따라다니며 치유한다. 그동안 다른 환상체에게 가면 먹힌다
    {
      id: 'fairy',
      name: '요정의 보살핌',
      arrival: '날개 두 쌍을 단 요정이 작은 요정 무리를 거느리고 내려와, 알아들을 수 없는 말로 속삭인다.',
      line: '처음 듣는 언어군요. 파우스트가 모르는 말이라면 기록할 가치가 있습니다.',
      care: { seconds: 60, every: 3, effects: { hp: 2, mood: 1 } }, // every 초마다 effects 만큼 회복
      experiments: [
        { id: 'observe', name: '날갯짓 관찰하기', hint: '안전하지만 느리다', effects: { sanity: -4 }, research: 10,
          scene: '파우스트가 요정의 날갯짓을 관찰하자 작은 요정들이 파우스트 곁을 맴돌기 시작했다.', line: '날갯짓은 초당 스물네 번. 작은 개체들이 파우스트를 따라오는군요.' },
        { id: 'speech', name: '요정의 말 받아 적기', hint: '정신력이 많이 깎인다', effects: { sanity: -15 }, research: 18,
          scene: '파우스트가 알아들을 수 없는 요정의 말을 오래 받아 적었고, 작은 요정들이 곁을 맴돈다.', line: '같은 단어가 자꾸 나옵니다. 파우스트의 추측으로는… 식사와 관련된 말이군요.' },
        { id: 'dust', name: '날개 가루 채취하기', hint: '체력과 정신력이 깎인다', effects: { hp: -14, sanity: -8 }, research: 25,
          scene: '파우스트가 요정의 날개 가루를 채취하다 손을 베였고, 작은 요정들이 상처에 모여들었다.', line: '상처에 유난히 빨리 모여드네요. 치료라기에는 관심이 지나칩니다.' },
      ],
    },
    // 행동할 때마다 새끼 거미가 발밑에 모인다. 가득 모인 채 다가가면(near) 새끼를 밟아 고치가 된다
    {
      id: 'spider',
      name: '거미봉오리',
      arrival: '천장의 어둠 속에서 거대한 거미의 붉은 눈 수십 개가 파우스트를 조용히 지켜본다. 바닥에는 새끼 거미들이 기어 다닌다.',
      line: '수십 개의 눈이 파우스트를 주시하는군요. 관찰하는 쪽은 파우스트여야 합니다만.',
      brood: 3, // 이만큼 모이면 발 디딜 틈이 없다
      experiments: [
        { id: 'observe', name: '붉은 눈 세어 보기', hint: '안전하지만 느리다', effects: { sanity: -6 }, research: 10,
          scene: '파우스트가 제자리에서 어둠 속 거미의 붉은 눈을 세었다.', line: '보이는 눈은 여덟. 나머지는 파우스트가 셀 때마다 자리를 바꾸는군요.' },
        { id: 'silk', name: '거미줄 채취하기', hint: '가까이 다가간다, 체력이 깎인다', effects: { hp: -12 }, research: 18, near: true,
          scene: '파우스트가 거미에게 다가가 거미줄을 잘라 내다가 손이 베였다.', line: '강철보다 질긴 실입니다. 손끝의 상처가 그 증거이고요.' },
        { id: 'senses', name: '감각 반응 시험하기', hint: '가까이 다가간다, 정신력이 많이 깎인다', effects: { hp: -6, sanity: -16 }, research: 25, near: true,
          scene: '파우스트가 거미 바로 앞에서 소리와 냄새와 진동에 어떻게 반응하는지 시험했다.', line: '소리, 냄새, 진동에 모두 반응합니다. 파우스트의 맛까지 알아낼 기세군요.' },
        { id: 'look', name: '발밑 살피기', hint: '새끼 거미들이 비켜 간다', effects: { sanity: -2 }, research: 2, clears: true,
          scene: '파우스트가 발밑의 새끼 거미들을 밟지 않도록 조심스럽게 비켜 주었다.', line: '지나가세요. 파우스트는 불필요한 원한을 사지 않습니다.' },
      ],
    },
    // 꽃으로 유인한다. 기분이 luredAt 이상이면 방심한 것이라, 다가가거나(near) 쉬면 통째로 먹힌다
    {
      id: 'lantern',
      name: '고기 초롱',
      arrival: '격리실 바닥에 박힌 허연 덩어리가 눈만 내놓은 채, 연둣빛으로 빛나는 꽃 한 송이를 흔든다.',
      line: '꽃이 한 송이 피어 있군요. 그 아래의 눈은 못 본 척해 드리겠습니다.',
      luredAt: 80,
      experiments: [
        { id: 'observe', name: '꽃빛 바라보기', hint: '기분이 좋아진다', effects: { sanity: -3, mood: 10 }, research: 10,
          scene: '파우스트가 연둣빛으로 빛나는 꽃을 멀리서 바라보았다.', line: '발광 성분은 알 수 없지만 보기에 나쁘지 않네요. 그게 목적이겠지요.' },
        { id: 'smell', name: '꽃향기 맡아 보기', hint: '가까이 다가간다, 정신력과 기분이 오른다', effects: { sanity: 8, mood: 16 }, research: 14, near: true,
          scene: '파우스트가 가까이 다가가 빛나는 꽃의 향기를 맡았다.', line: '달콤한 향이군요. 경계심이 옅어지는 것까지 기록해 두겠습니다.' },
        { id: 'feed', name: '멀리서 먹이 던지기', hint: '정신이 번쩍 든다, 정신력과 기분이 깎인다', effects: { sanity: -10, mood: -18 }, research: 16,
          scene: '파우스트가 멀리서 던진 고기를 땅속의 거대한 입이 순식간에 통째로 삼켰다.', line: '삼키는 데 1초도 걸리지 않는군요. 파우스트는 한 걸음 물러나겠습니다.' },
        { id: 'poke', name: '몸통 찔러 보기', hint: '가까이 다가간다, 체력이 깎인다', effects: { hp: -18, mood: -6 }, research: 25, near: true,
          scene: '파우스트가 바닥에 박힌 허연 몸통을 찔렀다가 몸부림에 부딪혀 다쳤다.', line: '바위처럼 보여도 고기였습니다. 땅 위로 나온 부분은 일부에 불과해요.' },
      ],
    },
    // 실험할 때마다 빛을 모아 charge 번째에 잠재운다. seconds 안에 깨우지 않으면 영혼을 빼앗긴다
    {
      id: 'dream',
      name: '공허한 꿈',
      arrival: '양의 털과 뿔을 가진 환상체가 웅크린 채 자고 있다. 몸에 박힌 색색의 눈알만 이따금 굴러간다.',
      line: '자고 있군요. 특징이 없다는 것이 특징일 리는 없습니다. 파우스트가 찾아내죠.',
      // shakes: 깨워야 하는 횟수, mood 와 research: 깨어났을 때의 변화
      sleep: { charge: 3, seconds: 15, shakes: 5, mood: -15, research: 12 },
      experiments: [
        { id: 'observe', name: '구르는 눈 관찰하기', hint: '안전하지만 느리다', effects: { sanity: -4 }, research: 10,
          scene: '파우스트가 잠든 양 환상체의 몸에서 굴러다니는 색색의 눈을 관찰했다.', line: '초록 눈은 왼쪽, 자주 눈은 위쪽. 서로 다른 꿈을 보는 모양입니다.' },
        { id: 'wool', name: '양털 깎아 보기', hint: '체력이 깎인다', effects: { hp: -12 }, research: 16,
          scene: '파우스트가 잠든 양 환상체의 털을 깎다가 뿔에 받혔다.', line: '자면서도 뿔은 정확히 쓰는군요. 털은 한 줌 확보했습니다.' },
        { id: 'whisper', name: '귓가에 말 걸기', hint: '정신력이 많이 깎인다', effects: { sanity: -16 }, research: 24,
          scene: '파우스트가 잠든 양 환상체의 귓가에 말을 걸자 알 수 없는 잠꼬대가 돌아왔다.', line: '잠꼬대로 파우스트의 이름을 부르네요. 알려 준 적은 없습니다.' },
      ],
    },
  ],
};
if (typeof module !== 'undefined') module.exports = GameData;
