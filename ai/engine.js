// 브라우저 안에서 도는 AI 엔진 (WebLLM, WebGPU). 대화는 기기 밖으로 나가지 않는다.
// 모델 파일은 처음 한 번만 내려받고 다음부터는 브라우저에 저장된 것을 쓴다.
const WEBLLM = 'https://cdn.jsdelivr.net/npm/@mlc-ai/web-llm@0.2.89/lib/index.js';

export const MODELS = [
  { id: 'gemma-4-E2B-it', name: '고품질 (Gemma 4 E2B)', memory: '약 4GB' },
  { id: 'Qwen3.5-2B', name: '가벼움 (Qwen3.5 2B)', memory: '약 2.5GB' },
];

// Reaction.create 에 넣을 generate 함수를 돌려준다. onProgress(0~1, 설명)
export async function loadEngine(model, onProgress = () => {}) {
  const adapter = navigator.gpu && await navigator.gpu.requestAdapter();
  if (!adapter) throw new Error('이 브라우저는 WebGPU를 지원하지 않습니다. 최신 크롬이나 엣지에서 열어 주세요.');
  const precision = adapter.features.has('shader-f16') ? 'q4f16_1' : 'q4f32_1';
  const { CreateMLCEngine } = await import(WEBLLM);
  const engine = await CreateMLCEngine(`${model}-${precision}-MLC`, {
    initProgressCallback: p => onProgress(p.progress, p.text),
  }, { context_window_size: 2048 }).catch(e => {
    if (e.name === 'QuotaExceededError') throw new Error('저장 공간이 부족합니다. 시크릿 창이라면 일반 창에서 열고, 아니면 기기 용량을 비워 주세요.');
    throw e;
  });

  let running = Promise.resolve(); // 앞선 생성이 완전히 끝난 뒤에 다음 생성을 시작한다
  return function generate(messages, signal) {
    const run = running.then(async () => {
      if (signal && signal.aborted) return '';
      const stop = () => engine.interruptGenerate();
      if (signal) signal.addEventListener('abort', stop, { once: true });
      try {
        const answer = await engine.chat.completions.create({
          messages,
          max_tokens: 80,
          temperature: 0.7,
          top_p: 0.9,
          // 생각 과정을 길게 쓰는 모델은 바로 대사만 하도록 끈다
          ...(model.startsWith('Qwen3') ? { extra_body: { enable_thinking: false } } : {}),
        });
        return answer.choices[0].message.content || '';
      } finally {
        if (signal) signal.removeEventListener('abort', stop);
      }
    });
    running = run.catch(() => {});
    return run;
  };
}
