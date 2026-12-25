// 진행 상황 저장: auto 는 하던 곳에서 이어 하기, checkpoint 는 직접 저장한 지점
var Save = (function () {
  const key = slot => 'lobotomy-' + slot;

  // 저장하지 못하면 false (시크릿 모드, 저장 공간 부족, 저장을 지원하지 않는 옛 앱)
  function write(slot, state, line) {
    try {
      localStorage.setItem(key(slot), JSON.stringify({ state, line, time: Date.now() }));
      return true;
    } catch (e) {
      return false;
    }
  }

  // { state, line, time } 또는 저장된 것이 없거나 읽을 수 없으면 null
  function read(slot) {
    try {
      const saved = JSON.parse(localStorage.getItem(key(slot)));
      const state = saved && Game.restore(saved.state);
      return state ? { state, line: String(saved.line || ''), time: saved.time } : null;
    } catch (e) {
      return null;
    }
  }

  return { write, read };
})();
