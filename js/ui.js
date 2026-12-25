// 화면: 상태를 그리고 입력을 게임 규칙에 전달한다.
{
  const $ = id => document.getElementById(id);
  const WORK_MS = 700; // 실험 연출 시간 (css 의 approach 애니메이션과 동일)
  const SLAY_MS = 2400; // 두개골이 백야를 처치하는 연출 시간 (css 의 savior 애니메이션과 동일)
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

  $('fairies').innerHTML = '<i><img src="img/fairy.webp" alt=""></i>'.repeat(5);

  // 새끼 거미: 앞의 몇 마리는 발밑에 모이고 나머지는 바닥을 돌아다닌다
  const { brood: nestSize } = abnormalities.find(a => a.id === 'spider');
  $('spiderlings').innerHTML = '<i><img src="img/spiderling.webp" alt=""></i>'.repeat(nestSize + 3);

  const { charge } = abnormalities.find(a => a.id === 'dream').sleep;
  const { tale: story } = abnormalities.find(a => a.id === 'crone');
  const { calm } = abnormalities.find(a => a.id === 'killer').frenzy;
  const { luredAt } = abnormalities.find(a => a.id === 'lantern');

  // 환상체를 잠깐 빛나게 한다. 빛 번짐은 그리기 무거워서 켜 두지 않는다
  let glowTimer = 0;
  function glow(kind) {
    clearTimeout(glowTimer);
    $('abno').classList.remove('true', 'false');
    void $('abno').offsetWidth; // 같은 연출을 처음부터 다시 재생
    $('abno').classList.add(kind);
    glowTimer = setTimeout(() => $('abno').classList.remove(kind), 2000);
  }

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

  // 파우스트의 상태만 다시 그린다. 1초마다 바뀌는 값이라 버튼을 건드리지 않는다
  function renderBody() {
    const { stats, care, end, sleep } = state;
    GameData.stats.forEach(s => {
      $('bar-' + s.id).style.width = stats[s.id] + '%';
      $('val-' + s.id).textContent = stats[s.id];
    });
    const stand = Character.stand(state, talking);
    $('stand').src = `img/${stand}.webp`;
    $('stand').alt = `${Character.name}, ${Character.stands[stand]}`;
    $('stage').classList.toggle('over', end === 'faint' || end === 'crushed');
    $('stage').classList.toggle('gone', end === 'gone');
    $('stage').classList.toggle('whitenight', end === 'whitenight');
    $('stage').classList.toggle('eaten', end === 'eaten');
    $('stage').classList.toggle('cocooned', end === 'cocoon');
    $('stage').classList.toggle('asleep', sleep > 0);
    $('stage').classList.toggle('dreaming', end === 'dreaming');
    $('sleeping').hidden = !sleep;
    $('sleep-left').textContent = `꿈에서 나오지 않으려 합니다. 영혼을 빼앗기기까지 ${sleep}초, 깨울 횟수 ${state.shakes}번`;
    $('stage').classList.toggle('swallowed', end === 'swallowed');
    $('lured').textContent = stats.mood >= luredAt ? '지금은 방심하고 있습니다.' : '지금은 경계하고 있습니다.';
    // 이야기는 한 구절씩 넘어가고, 방은 이야기를 감당하지 못해 금이 간다
    const telling = state.partner === 'crone';
    const page = Math.floor(state.tale / story.every);
    $('stage').classList.toggle('audience', end === 'audience');
    $('mind').textContent = `남은 정신력: ${stats.sanity}`;
    $('tale').hidden = !telling;
    $('tale').textContent = end === 'audience' ? story.ending : page ? story.lines[(page - 1) % story.lines.length] : story.opening;
    [...$('cracks').children].forEach((e, i) => e.classList.toggle('on', telling && (end === 'audience' || page > i * 2)));
    $('stage').classList.toggle('cursed', end === 'cursed');
    $('stage').classList.toggle('wounded', state.partner === 'beast' && state.wounds > 0);
    const raging = state.partner === 'killer' && state.rage > 0 && !end;
    $('stage').classList.toggle('raging', raging);
    $('mutter').hidden = state.partner !== 'killer';
    $('phase').hidden = state.partner !== 'killer' || Boolean(end);
    $('mutter').textContent = end ? '끝났다.' : raging ? '시작해!' : '끝나…';
    $('phase').textContent = raging ? '날뛰고 있습니다. 다가가지 마세요!' : '지금은 잠잠합니다.';
    $('phase').classList.toggle('danger', raging);
    $('fairies').hidden = !care && end !== 'eaten';
    $('care-left').hidden = !care;
    $('care-left').textContent = `작은 요정들이 보살피는 중: ${care}초`;
  }

  // 체크포인트의 시각과 연구도를 보여 준다
  let checkpoint = Save.read('checkpoint');
  let canSave = true;
  function renderSave() {
    $('checkpoint-save').disabled = Boolean(state.end) || timer !== 0 || state.sleep > 0;
    $('checkpoint-load').disabled = !checkpoint;
    if (!canSave) {
      $('checkpoint-info').textContent = '이 기기에서는 저장할 수 없습니다. 앱이라면 새 APK를 설치해 주세요.';
    } else if (!checkpoint) {
      $('checkpoint-info').textContent = '저장한 체크포인트가 없습니다. 하던 진행은 자동으로 저장됩니다.';
    } else {
      const values = Object.values(checkpoint.state.research);
      const average = Math.round(values.reduce((a, b) => a + b, 0) / values.length);
      const when = new Date(checkpoint.time).toLocaleString('ko-KR', { month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' });
      $('checkpoint-info').textContent = `체크포인트: ${when}, 전체 연구도 ${average}%, 체력 ${checkpoint.state.stats.hp}`;
    }
  }

  // '…' 는 AI 가 답을 만드는 중이라는 표시라서 저장하지 않는다
  const spoken = () => (line === '…' ? Character.lines.start : line);

  function render() {
    canSave = Save.write('auto', state, spoken());
    renderSave();
    const { research, partner, log, end } = state;
    const locked = Boolean(end) || timer !== 0 || state.sleep > 0;
    renderBody();
    $('message').textContent = line;

    const abno = abnormalities.find(a => a.id === partner);
    $('abno').hidden = $('lab').hidden = !abno;
    const image = end === 'whitenight' ? end : partner; // 역병의사는 백야로 변한다
    $('abno').dataset.id = image || '';
    $('stage').dataset.partner = partner || '';
    if (abno) {
      $('abno').firstElementChild.src = `img/${image}.webp`;
      $('abno').firstElementChild.alt = image === partner ? abno.name : '백야';
      $('experiments').innerHTML = [...abno.experiments, GameData.rest].map(e =>
        `<button type="button" id="do-${e.id}" data-id="${e.id}"${locked ? ' disabled' : ''}>${e.name}<small>${e === GameData.rest && abno.tale ? '정신력은 회복되지 않는다' : e.hint}${e.research ? `, 연구도 +${e.research}` : ''}</small></button>`).join('');
    }
    abnormalities.forEach(a => {
      $('partner-' + a.id).setAttribute('aria-pressed', a === abno);
      // 백야가 강림하면 두개골에게만 갈 수 있다
      $('partner-' + a.id).disabled = timer !== 0 || state.sleep > 0 || (Boolean(end) && !(end === 'whitenight' && a.id === 'skull'));
      $('research-' + a.id).textContent = research[a.id] >= 100 ? '연구 완료' : `연구도 ${research[a.id]}%`;
      $('progress-' + a.id).style.width = research[a.id] + '%';
    });
    $('confession').hidden = partner !== 'skull';
    $('vending').hidden = partner !== 'shrimp';
    $('take-can').disabled = locked;
    $('nest').hidden = $('spiderlings').hidden = partner !== 'spider';
    $('brood').textContent = `발밑의 새끼 거미: ${state.brood}마리${state.brood >= nestSize ? ', 발 디딜 틈이 없습니다' : ''}`;
    [...$('spiderlings').children].forEach((e, i) => e.classList.toggle('near', i < state.brood));
    $('doze').hidden = partner !== 'dream';
    $('charge').textContent = `모인 빛: ${state.doze} / ${charge}`;
    $('story').hidden = partner !== 'crone';
    $('leave').disabled = locked;
    $('curse').hidden = partner !== 'beast';
    $('wounds').hidden = Boolean(end);
    $('wounds').textContent = state.wounds ? '야수가 상처를 입었습니다. 지금 또 찌르면 안 됩니다.' : '야수의 상처는 아물어 있습니다.';
    $('straps').hidden = partner !== 'killer';
    $('loose').textContent = `느슨해진 정도: ${state.loose} / ${calm.length - 1}, 잠잠한 시간 ${calm[state.loose]}초`;
    $('lure').hidden = partner !== 'lantern';
    $('care').hidden = partner !== 'fairy';
    $('clinic').hidden = partner !== 'doctor';
    $('baptize').disabled = locked;
    $('baptisms').textContent = `지금까지 받은 세례: ${state.baptisms}번`;
    sins.forEach(s => {
      const done = state.confessed.includes(s.id);
      $('sin-' + s.id).disabled = done || locked;
      $('sin-' + s.id).textContent = done ? `${s.text} (용서받음)` : s.text;
    });
    $('talk').hidden = !App.chat() || Boolean(end) || state.sleep > 0;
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
    if (!button || timer || button.dataset.id === state.partner) return;
    const abno = abnormalities.find(a => a.id === button.dataset.id);
    $('abno').classList.remove('true', 'false');
    if (state.end === 'whitenight') { slay(); return; }
    state = Game.meet(state, abno.id);
    if (state.end) { announce(Character.lines[state.end]); return; }
    speak(abno.line, chat => chat.event(abno.arrival, state, abno.line));
  });
  // 두개골이 빛나며 백야를 처치하고 파우스트가 돌아온다
  function slay() {
    $('stage').classList.add('slaying');
    timer = setTimeout(() => {
      timer = 0;
      $('stage').classList.remove('slaying');
      state = Game.meet(state, 'skull');
      speak(Character.lines.slain, chat => chat.event('사도로 변했던 파우스트가, 십자가에 묶인 두개골이 빛으로 백야를 단숨에 처치한 덕분에 원래 모습으로 돌아왔다.', state, Character.lines.slain));
    }, SLAY_MS);
    announce('십자가에 묶인 두개골이 눈부시게 빛나기 시작한다.');
  }

  $('experiments').addEventListener('click', e => {
    const button = e.target.closest('button');
    if (!button || timer || state.end) return;
    const plan = Game.findExperiment(state.partner, button.dataset.id);
    $('stage').classList.add('working');
    timer = setTimeout(() => {
      timer = 0;
      $('stage').classList.remove('working');
      const struck = Game.isStruck(state, plan);
      state = Game.experiment(state, plan.id);
      if (struck) $('stage').animate([{ transform: 'translateX(-14px)' }, { transform: 'translateX(12px)' }, { transform: 'translateX(-6px)' }, { transform: 'none' }], 350);
      if (state.end) announce(Character.lines[state.end]);
      else if (state.sleep) announce(Character.lines.asleep);
      else if (struck) speak(Character.lines.struck, chat => chat.event('날뛰던 살인마에게 다가갔다가 세게 들이받혀 크게 다쳤다.', state, Character.lines.struck));
      else speak(plan.line, chat => chat.event(plan.scene || '파우스트가 실험을 멈추고 잠시 쉬었다.', state, plan.line));
    }, WORK_MS);
    render();
  });
  // 진행 중이던 연출과 AI 대사를 멈추고 다른 상태로 옮겨 간다
  function jump(next, text) {
    clearTimeout(timer);
    timer = 0;
    $('stage').classList.remove('working', 'slaying');
    $('abno').classList.remove('true', 'false');
    $('cans').innerHTML = '';
    state = next;
    const chat = App.chat();
    if (chat) chat.forget();
    announce(text);
  }
  $('reset').addEventListener('click', () => jump(Game.create(), Character.lines.start));
  $('checkpoint-save').addEventListener('click', () => {
    if (timer || state.end || state.sleep) return;
    canSave = Save.write('checkpoint', state, spoken());
    if (canSave) checkpoint = Save.read('checkpoint');
    renderSave();
    if (canSave) $('checkpoint-info').textContent = `저장했습니다. ${$('checkpoint-info').textContent}`;
  });
  $('checkpoint-load').addEventListener('click', () => {
    if (checkpoint) jump(checkpoint.state, checkpoint.line);
  });

  $('wake').addEventListener('click', () => {
    if (!state.sleep) return;
    state = Game.wake(state);
    if (state.end) {
      announce(Character.lines[state.end]);
    } else if (state.sleep) {
      renderBody();
      $('stand').animate([{ transform: 'translateX(-6px)' }, { transform: 'translateX(6px)' }, { transform: 'none' }], 160);
    } else {
      speak(Character.lines.wake, chat => chat.event('파우스트가 환상체가 보여 준 행복한 꿈에서 깨어났다.', state, Character.lines.wake));
    }
  });
  $('leave').addEventListener('click', () => {
    if (timer || state.end || state.partner !== 'crone') return;
    state = Game.meet(state, null);
    speak(Character.lines.leave, chat => chat.event('파우스트가 늙은 여인의 이야기를 끊고 방에서 나왔다.', state, Character.lines.leave));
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
  $('baptize').addEventListener('click', () => {
    if (timer || state.end) return;
    state = Game.baptize(state);
    glow('true');
    if (state.end) preach();
    else speak(Character.lines.baptize, chat => chat.event('역병의사의 세례를 받고 상처와 통증이 사라졌다.', state, Character.lines.baptize));
  });

  // 백야의 말을 차례로 들려준다. 처음부터 다시 시작하면 멈춘다
  function preach(index = 0) {
    const { sermon } = abnormalities.find(a => a.id === 'doctor');
    announce(sermon[index]);
    const mine = turn;
    if (index + 1 < sermon.length) setTimeout(() => { if (mine === turn) preach(index + 1); }, 4500);
  }

  $('sins').addEventListener('click', e => {
    const sin = sins.find(s => s.id === e.target.value);
    if (!sin) return;
    const { state: next, result } = Game.confess(state, sin.id);
    if (!result) return;
    state = next;
    glow(result);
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

  setInterval(() => {
    // 화면을 보지 않는 동안에는 시간도 멈춘다
    if (document.hidden || !Game.isTicking(state)) return;
    // 실험하거나 AI 가 답을 만드는 동안에는 이야기도 기다려 준다
    if (state.partner === 'crone' && (timer || line === '…')) return;
    // 다가가기 시작한 때의 상태로 판정한다
    if (state.partner === 'killer' && timer) return;
    state = Game.tick(state);
    if (state.end) { announce(Character.lines[state.end]); return; }
    Save.write('auto', state, spoken());
    renderBody();
  }, 1000);

  // 게시 페이지가 새 버전으로 바뀔 때 진행 상태를 이어 간다
  const hot = window.claude && window.claude.hot;
  const start = saved => {
    const live = saved && Game.restore(saved.state);
    const last = live ? { state: live, line: saved.line } : Save.read('auto');
    if (last) {
      state = last.state;
      line = last.line || line;
    }
    render();
  };
  if (hot && hot.snapshot) hot.snapshot(() => ({ state, line }));
  if (hot && hot.ready) hot.ready(start); else start(hot && hot.data);
  App.start(render);
}
