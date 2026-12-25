// 화면: 상태를 그리고 입력을 게임 규칙에 전달한다.
{
  const $ = id => document.getElementById(id);
  const drugOf = id => GameData.drugs.find(d => d.id === id);
  const INJECT_MS = 700; // 주사 연출 시간 (css 의 inject 애니메이션과 동일)
  let state = Game.create();
  let drugId = GameData.drugs[0].id;
  let dose = GameData.doses[0];
  let timer = 0;

  const radio = (name, value, label) =>
    `<label><input type="radio" name="${name}" id="${name}-${value}" value="${value}">${label}</label>`;
  $('stats').innerHTML = GameData.stats.map(s =>
    `<div class="stat"><span>${s.name}</span><div class="bar"><i id="bar-${s.id}"></i></div><b id="val-${s.id}"></b></div>`).join('');
  $('drugs').innerHTML = GameData.drugs.map(d =>
    radio('drug', d.id, `<i class="vial" style="--c:${d.color}"></i><span>${d.name}<small>${d.hint}</small></span>`)).join('');
  $('doses').innerHTML = GameData.doses.map(n => radio('dose', n, `<span>${n}칸</span>`)).join('');

  function message() {
    if (state.over) return '말랑이가 기절했다. 새 실험체를 불러오자.';
    const last = state.log[state.log.length - 1];
    return last ? drugOf(last.drugId).reaction : '약품을 골라 말랑이에게 주입해 보자.';
  }

  function render() {
    const { stats, size, color, log, over } = state;
    GameData.stats.forEach(s => {
      $('bar-' + s.id).style.width = stats[s.id] + '%';
      $('val-' + s.id).textContent = stats[s.id];
    });
    $('drug-' + drugId).checked = true;
    $('dose-' + dose).checked = true;
    $('liquid').style.fill = drugOf(drugId).color;
    $('liquid').style.transform = `scaleX(${dose / Math.max(...GameData.doses)})`;
    $('body').style.transform = `scale(${size})`;
    // 주사기는 몸 크기에 맞춰 오른쪽 가장자리 바로 옆에서 대기한다
    $('syringe-pos').style.transform = `translate(${145 * size - 88}px, 60px)`;
    $('subject').style.setProperty('--skin', color);
    $('spots').style.opacity = stats.mutation / 100;
    // 기분에 따라 입꼬리가 오르내린다
    $('mouth').setAttribute('d', `M172 230Q200 ${230 + (stats.mood - 40) * 0.6} 228 230`);
    $('subject').classList.toggle('over', over);
    $('message').textContent = message();
    $('inject').disabled = over || timer !== 0;
    $('log').innerHTML = log.length
      ? log.map((e, i) => `<li value="${i + 1}">${drugOf(e.drugId).name} ${e.dose}칸</li>`).reverse().join('')
      : '<li class="empty">아직 기록이 없습니다.</li>';
  }

  $('drugs').addEventListener('change', e => { drugId = e.target.value; render(); });
  $('doses').addEventListener('change', e => { dose = Number(e.target.value); render(); });
  $('inject').addEventListener('click', () => {
    if (timer || state.over) return;
    const picked = [drugId, dose]; // 연출 중 선택이 바뀌어도 누른 순간의 값으로 주입
    $('subject').classList.add('injecting');
    timer = setTimeout(() => {
      timer = 0;
      $('subject').classList.remove('injecting');
      state = Game.inject(state, ...picked);
      render();
    }, INJECT_MS);
    render();
  });
  $('reset').addEventListener('click', () => {
    clearTimeout(timer);
    timer = 0;
    $('subject').classList.remove('injecting');
    state = Game.create();
    render();
  });

  // 게시 페이지가 새 버전으로 바뀔 때 진행 상태를 이어 간다
  const hot = window.claude && window.claude.hot;
  const start = saved => {
    if (saved && saved.state) ({ state, drugId, dose } = saved);
    render();
  };
  if (hot && hot.snapshot) hot.snapshot(() => ({ state, drugId, dose }));
  if (hot && hot.ready) hot.ready(start); else start(hot && hot.data);
}
