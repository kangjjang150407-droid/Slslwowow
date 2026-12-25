// 화면: 상태를 그리고 입력을 게임 규칙에 전달한다.
{
  const $ = id => document.getElementById(id);
  const WORK_MS = 700; // 실험 연출 시간 (css 의 approach 애니메이션과 동일)
  const { abnormalities } = GameData;
  const { sins } = abnormalities.find(a => a.id === 'skull');
  let state = Game.create();
  let timer = 0;
  let line = Character.lines.start; // 지금 화면에 보이는 대사
  let talking = false;              // 대화에 답하는 중이면 설명하는 자세를 쓴다
  let turn = 0;                     // 늦게 도착한 옛 AI 대사를 버리기 위한 번호

  $('stats').innerHTML = GameData.stats.map(s =>
    `<div class="stat"><span>${s.name}</span><div class="bar"><i id="bar-${s.id}"></i></div><b id="val-${s.id}"></b></div>`).join('');
  $('partners').innerHTML = abnormalities.map(a =>
    `<button type="button" id="partner-${a.id}" data-id="${a.id}"><img src="img/${a.id}.webp" alt=""><span>${a.name}<small id="research-${a.id}"></small><span class="bar"><i id="progress-${a.id}"></i></span></span></button>`).join('');
  $('sins').innerHTML = sins.map(s => `<button type="button" id="sin-${s.id}" value="${s.id}">${s.text}</button>`).join('');

  // AI 가 켜져 있으면 AI 대사를, 아니면 고정 대사를 보여 준다
  async function speak(fixed, ask, isTalk = false) {
    const mine = ++turn;
    talking = isTalk;
    const chat = App.chat();
    line = chat ? '…' : fixed;
    render();
    if (!chat) return;
    App.cancel();
    const { text } = await ask(chat);
    if (mine !== turn) return;
    line = text;
    render();
  }

  // 표정이 바뀔 때 깜빡이지 않도록 미리 받아 둔다
  for (const name in Character.stands) new Image().src = `img/${name}.webp`;

  function render() {
    const { stats, research, partner, log, end } = state;
    const locked = Boolean(end) || timer !== 0;
    GameData.stats.forEach(s => {
      $('bar-' + s.id).style.width = stats[s.id] + '%';
      $('val-' + s.id).textContent = stats[s.id];
    });
    const stand = Character.stand(state, talking);
    $('stand').src = `img/${stand}.webp`;
    $('stand').alt = `${Character.name}, ${Character.stands[stand]}`;
    $('stage').classList.toggle('over', end === 'faint');
    $('stage').classList.toggle('gone', end === 'gone');
    $('message').textContent = line;

    const abno = abnormalities.find(a => a.id === partner);
    $('abno').hidden = $('lab').hidden = !abno;
    $('abno').dataset.id = partner || '';
    if (abno) {
      $('abno').firstElementChild.src = `img/${abno.id}.webp`;
      $('abno').firstElementChild.alt = abno.name;
      $('experiments').innerHTML = [...abno.experiments, GameData.rest].map(e =>
        `<button type="button" id="do-${e.id}" data-id="${e.id}"${locked ? ' disabled' : ''}>${e.name}<small>${e.hint}${e.research ? `, 연구도 +${e.research}` : ''}</small></button>`).join('');
    }
    abnormalities.forEach(a => {
      $('partner-' + a.id).setAttribute('aria-pressed', a === abno);
      $('partner-' + a.id).disabled = locked;
      $('research-' + a.id).textContent = research[a.id] >= 100 ? '연구 완료' : `연구도 ${research[a.id]}%`;
      $('progress-' + a.id).style.width = research[a.id] + '%';
    });
    $('confession').hidden = partner !== 'skull';
    $('vending').hidden = partner !== 'shrimp';
    $('take-can').disabled = locked;
    sins.forEach(s => {
      const done = state.confessed.includes(s.id);
      $('sin-' + s.id).disabled = done || locked;
      $('sin-' + s.id).textContent = done ? `${s.text} (용서받음)` : s.text;
    });
    $('talk').hidden = !App.chat() || Boolean(end);
    $('log').innerHTML = log.length
      ? log.map((e, i) => `<li value="${i + 1}">${Game.findExperiment(e.partner, e.id).name}</li>`).reverse().join('')
      : '<li class="empty">아직 기록이 없습니다.</li>';
  }

  // 말없이 문구만 바꾼다. 만들던 AI 대사는 버린다
  function announce(text) {
    App.cancel();
    turn++;
    talking = false;
    line = text;
    render();
  }

  $('partners').addEventListener('click', e => {
    const button = e.target.closest('button');
    if (!button || button.dataset.id === state.partner) return;
    const abno = abnormalities.find(a => a.id === button.dataset.id);
    $('abno').classList.remove('true', 'false');
    state = Game.meet(state, abno.id);
    speak(abno.line, chat => chat.event(abno.arrival, state, abno.line));
  });
  $('experiments').addEventListener('click', e => {
    const button = e.target.closest('button');
    if (!button || timer || state.end) return;
    const plan = Game.findExperiment(state.partner, button.dataset.id);
    $('stage').classList.add('working');
    timer = setTimeout(() => {
      timer = 0;
      $('stage').classList.remove('working');
      state = Game.experiment(state, plan.id);
      if (state.end) announce(Character.lines[state.end]);
      else speak(plan.line, chat => chat.event(plan.scene || '파우스트가 실험을 멈추고 잠시 쉬었다.', state, plan.line));
    }, WORK_MS);
    render();
  });
  $('reset').addEventListener('click', () => {
    clearTimeout(timer);
    timer = 0;
    $('stage').classList.remove('working');
    state = Game.create();
    const chat = App.chat();
    if (chat) chat.forget();
    announce(Character.lines.start);
  });

  $('take-can').addEventListener('click', () => {
    const { state: next, cans } = Game.takeCan(state);
    if (!cans) return;
    state = next;
    if (state.end) {
      announce(Character.lines.gone);
      return;
    }
    $('cans').innerHTML = cans.map(c => `<i class="can ${c}"></i>`).join('');
    const effects = cans.map(c => (c === 'red' ? '붉은 캔을 마시고 정신이 맑아졌다.' : '보라색 캔을 마시고 몸이 회복됐다.')).join(' ');
    speak(Character.lines.can, chat => chat.event(`새우 인간이 건넨 ${effects}`, state, Character.lines.can));
  });
  $('sins').addEventListener('click', e => {
    const sin = sins.find(s => s.id === e.target.value);
    if (!sin) return;
    const { state: next, result } = Game.confess(state, sin.id);
    if (!result) return;
    state = next;
    $('abno').classList.remove('true', 'false');
    void $('abno').offsetWidth; // 같은 연출을 처음부터 다시 재생
    $('abno').classList.add(result);
    if (result === 'false') {
      const chat = App.chat();
      if (chat) chat.forget();
      speak(Character.lines.confessFalse, chat => chat.event('방금 모든 기억을 잃었다. 무슨 일이 있었는지 떠오르지 않는다.', state, Character.lines.confessFalse));
    } else {
      speak(Character.lines.confessTrue, chat => chat.event(`관리자가 두개골에게 이렇게 고해했다: ${sin.text}. 정신이 맑아졌다.`, state, Character.lines.confessTrue));
    }
  });
  $('talk-form').addEventListener('submit', e => {
    e.preventDefault();
    const text = $('talk-text').value.trim();
    if (!text || !App.chat()) return;
    $('talk-text').value = '';
    speak('', chat => chat.say(text), true);
  });

  // 게시 페이지가 새 버전으로 바뀔 때 진행 상태를 이어 간다
  const hot = window.claude && window.claude.hot;
  const start = saved => {
    if (saved && saved.state && saved.state.research) ({ state, line } = saved);
    render();
  };
  if (hot && hot.snapshot) hot.snapshot(() => ({ state, line }));
  if (hot && hot.ready) hot.ready(start); else start(hot && hot.data);
  App.start(render);
}
