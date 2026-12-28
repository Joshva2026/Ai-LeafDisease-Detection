import {test} from 'node:test';
import assert from 'node:assert/strict';
import {validateAudio,matchingVoice,voiceLanguage,MAX_AUDIO_BYTES,usableTranscript} from '../src/lg/voice/audio.js';
test('only bounded audio file types allowed',()=>{assert.equal(validateAudio({name:'leaf.wav',type:'audio/wav',size:1000}),true);assert.equal(validateAudio({name:'leaf.mp3',type:'audio/mpeg',size:MAX_AUDIO_BYTES+1}),false);assert.equal(validateAudio({name:'leaf.png',type:'image/png',size:100}),false);assert.equal(validateAudio({name:'voice.wav',type:'',size:0}),false);});
test('Tamil speech never silently falls back to an English system voice',()=>{const voices=[{lang:'en-US'},{lang:'ta-IN'}];assert.equal(matchingVoice(voices,'ta').lang,'ta-IN');assert.equal(matchingVoice([{lang:'en-US'}],'ta'),null);assert.equal(voiceLanguage('ta'),'ta-IN');assert.equal(voiceLanguage('en'),'en-IN');});

test("empty or repetitive model hallucinations are rejected",()=>{assert.equal(usableTranscript("திரும் திரும் திரும் திரும்", "ta"),false);assert.equal(usableTranscript("தக்காளி இலை நோய்", "ta"),true);assert.equal(usableTranscript("wrong language", "ta"),false);assert.equal(usableTranscript("Check tomato leaf", "en"),true);});
