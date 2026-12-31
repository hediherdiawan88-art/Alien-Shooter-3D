import assert from 'node:assert/strict';
import test from 'node:test';
import { isTouchUiEnvironment, waitForReady } from '../src/game/uiPlatform';

test('Android and native host hide desktop controls at any viewport size',()=>{
 assert.equal(isTouchUiEnvironment('Mozilla/5.0 (Linux; Android 15; Pixel) Chrome',false,false),true);
 assert.equal(isTouchUiEnvironment('Mozilla/5.0 (Windows NT 10.0) Chrome',true,false),true);
 assert.equal(isTouchUiEnvironment('Mozilla/5.0 (Windows NT 10.0) Chrome',false,false),false);
 assert.equal(isTouchUiEnvironment('Mozilla/5.0 (Linux) Chrome',false,true),true);
});

test('loading waits for actual readiness, not elapsed dummy progress',async()=>{
 let complete:()=>void;
 const readiness=new Promise<void>(resolve=>{complete=resolve;});
 let settled=false;
 const result=waitForReady(readiness,1000).then(v=>{settled=true;return v;});
 await Promise.resolve();assert.equal(settled,false);
 complete!();
 assert.equal(await result,true);
});
test('loading fallback releases on error or bounded stall',async()=>{
 assert.equal(await waitForReady(Promise.reject(new Error('bad asset')),100),false);
 assert.equal(await waitForReady(new Promise<void>(()=>{}),5),false);
});
