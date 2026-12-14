import { env, pipeline, RawImage } from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1/dist/transformers.min.js';

env.allowLocalModels = false;
env.useBrowserCache = true;
env.backends.onnx.wasm.numThreads = 1;
env.backends.onnx.wasm.proxy = false;

let classifierPromise;
function centerCrop(pixels,width,height){
 const w=Math.max(1,Math.floor(width*.76)),h=Math.max(1,Math.floor(height*.76));
 const x=Math.floor((width-w)/2),y=Math.floor((height-h)/2);
 const crop=new Uint8ClampedArray(w*h*4);
 for(let i=0;i<h;i++){
  const start=((i+y)*width+x)*4;
  crop.set(pixels.subarray(start,start+w*4),i*w*4);
 }
 return new RawImage(crop,w,h,4);
}

self.onmessage = async ({ data: { job, width, height, pixels, retryCrop } }) => {
  const update = (status, detail = {}) => self.postMessage({ job, status, ...detail });
  try {
    if (!classifierPromise) {
      update('loading');
      classifierPromise = pipeline('image-classification', 'onnx-community/swin-finetuned-food101-ONNX', {
        revision: 'e5e50bfc6425aa546f3b4421ca8bd79d0dd610b8',
        device: 'wasm',
        dtype: 'q4',
        progress_callback: ({ status, file, progress }) => {
          if (status === 'progress' && file === 'onnx/model_q4.onnx') update('loading', { progress });
        },
      });
    }
    const classifier=await classifierPromise;
    update('running');
    let predictions=await classifier(new RawImage(pixels,width,height,4),{top_k:5});
    if(retryCrop&&width>=72&&height>=72&&(predictions[0]?.score<.57||predictions[0]?.score-(predictions[1]?.score??0)<.17)){
      try{
        const cropped=await classifier(centerCrop(pixels,width,height),{top_k:5});
        const joint=new Map();
        for(const [items,share] of [[predictions,.60],[cropped,.40]])for(const {label,score} of items)joint.set(label,(joint.get(label)||0)+share*score);
        predictions=[...joint].map(([label,score])=>({label,score})).sort((a,b)=>b.score-a.score).slice(0,5);
      }catch{ /* Keep the original result when the optional second pass fails. */ }
    }
    predictions=predictions.slice(0,retryCrop?5:3);
    update('done', { predictions });
  } catch (error) {
    classifierPromise=null;
    console.error('FitAI local classification:', error.message);
    update('error');
  }
};
