import { env, pipeline } from '@huggingface/transformers';
import {usableTranscript} from './audio.js';
env.allowLocalModels=false;
env.backends.onnx.wasm.numThreads=1;
const MODELS = {en: {id:'onnx-community/whisper-tiny',revision:'ff4177021cc41f7db950912b73ea4fdf7d01d8e7',dtype:'q8'},ta: {id:'onnx-community/whisper-base',revision:'27a07b4b52b3a4c5886134bb4320e93e1a4bbc7c',dtype:'q8'},taEnhanced:{id:'onnx-community/whisper-small',revision:'36050c46d777d46dc4b5f43f6d90574fc38f8732',dtype:'q8'}};
let transcriber;
self.onmessage=async ({data})=>{
  if (data.type!=='transcribe') return;
  const {audio,lang,quality}=data;
  if (!(audio instanceof Float32Array) || audio.length===0 || audio.length>480000) return self.postMessage({type:'error'});
  try {
    const model=MODELS[lang==='ta'?(quality==='enhanced'?'taEnhanced':'ta'):'en'];
    transcriber ??= await pipeline('automatic-speech-recognition',model.id,{device:'wasm',dtype:model.dtype,revision:model.revision,progress_callback:event=>{if(event.status==='progress' && Number.isFinite(event.progress))self.postMessage({type:'progress',percent:Math.round(event.progress)});}});
    self.postMessage({type:'working'});
    const result=await transcriber(audio,{language:lang==='ta'?'tamil':'english',task:'transcribe',return_timestamps:false,max_new_tokens:160});
    const transcript=typeof result?.text==='string'?result.text.trim().slice(0,1500):'';
    self.postMessage(usableTranscript(transcript,lang)?{type:'result',transcript}:{type:'empty'});
  } catch {self.postMessage({type:'error'});}
};
