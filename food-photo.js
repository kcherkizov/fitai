import { env, pipeline, RawImage } from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1/dist/transformers.min.js';

env.allowLocalModels = false;
env.useBrowserCache = true;
env.backends.onnx.wasm.numThreads = 1;
env.backends.onnx.wasm.proxy = false;

let classifier;

self.onmessage = async ({ data: { job, width, height, pixels } }) => {
  const update = (status, detail = {}) => self.postMessage({ job, status, ...detail });
  try {
    if (!classifier) {
      update('loading');
      classifier = await pipeline('image-classification', 'onnx-community/swin-finetuned-food101-ONNX', {
        revision: 'e5e50bfc6425aa546f3b4421ca8bd79d0dd610b8',
        device: 'wasm',
        dtype: 'q4',
        progress_callback: ({ status, file, progress }) => {
          if (status === 'progress' && file === 'onnx/model_q4.onnx') update('loading', { progress });
        },
      });
    }
    update('running');
    const predictions = await classifier(new RawImage(pixels, width, height, 4), { top_k: 3 });
    update('done', { predictions });
  } catch (error) {
    console.error('FitAI local classification:', error.message);
    update('error');
  }
};
