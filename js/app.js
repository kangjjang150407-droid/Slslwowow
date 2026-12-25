// 안드로이드 앱에서만 쓰는 기능: 로컬 AI 와 JSON 업데이트. 브라우저에서는 아무것도 하지 않는다.
// 앱은 AndroidApp 으로 부르고, 결과는 onAppEvent 로 받는다.
var App = (function () {
  const native = window.AndroidApp;
  const $ = id => document.getElementById(id);
  const waiting = new Map(); // 답을 기다리는 AI 요청
  let nextId = 0;
  let chat = null;
  let lastState = '';
  let onChange = () => {};

  function generate(messages, signal) {
    const id = ++nextId;
    return new Promise((resolve, reject) => {
      waiting.set(id, { resolve, reject });
      signal.addEventListener('abort', () => native.cancelAi(), { once: true });
      native.generate(id, JSON.stringify(messages.map((m, i) => (i < Reaction.FIXED ? { ...m, fixed: true } : m))));
    });
  }

  const handlers = {
    // state: download(progress) | loading | ready | error(message)
    ai({ state, progress, message }) {
      $('ai-status').textContent = message;
      $('ai-progress').hidden = state !== 'download' && state !== 'loading';
      if (state === 'download' && progress >= 0) $('ai-progress').value = progress;
      else $('ai-progress').removeAttribute('value');
      const busy = state === 'download' || state === 'loading';
      $('ai-load').disabled = $('ai-model').disabled = busy;
      if (state === 'ready') chat = Reaction.create(generate, { timeoutMs: 45000 });
      if (state === 'error') chat = null;
      // 내려받는 동안에는 1초마다 오므로 상태가 바뀔 때만 게임 화면을 다시 그린다
      if (state !== lastState) onChange();
      lastState = state;
    },
    answer({ id, text, error }) {
      const request = waiting.get(id);
      if (!request) return;
      waiting.delete(id);
      if (error) request.reject(new Error(error)); else request.resolve(text);
    },
    update({ message }) { $('update-status').textContent = message; },
  };

  function start(render) {
    if (!native) return;
    onChange = render;
    window.onAppEvent = event => handlers[event.type](event);
    const info = JSON.parse(native.info());
    $('app').hidden = false;
    $('ai-model').innerHTML = info.models.map(m =>
      `<option value="${m.id}">${m.name}, ${m.downloaded ? '받아 둠' : m.size}</option>`).join('');
    $('ai-load').addEventListener('click', () => { chat = null; onChange(); native.loadAi($('ai-model').value); });
    if ('fast' in info) {
      $('ai-fast-row').hidden = false;
      $('ai-fast').checked = info.fast;
      $('ai-fast').addEventListener('change', e => {
        native.setAiFast(e.target.checked);
        if (chat) $('ai-status').textContent = 'AI를 다시 켜면 적용됩니다.';
      });
    }
    $('app-version').textContent = `현재 버전 ${info.version}${info.updated ? ' (JSON으로 업데이트됨)' : ''}`;
    $('update-reset').hidden = !info.updated;
    $('update-pick').addEventListener('click', () => native.pickUpdate());
    $('update-reset').addEventListener('click', () => native.resetUpdate());
    native.ready(); // 화면이 정상으로 떴음을 알린다. 알리지 못하면 앱이 업데이트를 취소한다
  }

  return { start, chat: () => chat, cancel: () => { if (native) native.cancelAi(); } };
})();
