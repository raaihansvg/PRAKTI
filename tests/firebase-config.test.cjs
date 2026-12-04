const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const load=require('./helpers/load-typescript.cjs');
const {firebaseSettings}=load(path.resolve(__dirname,'../src/config/firebase.ts'));
test('app defaults to isolated demo emulators and the right host for Android/web',()=>{
  assert.equal(firebaseSettings({},'android').host,'10.0.2.2');
  const web=firebaseSettings({},'web');assert.equal(web.emulators,true);assert.equal(web.host,'127.0.0.1');
  assert.equal(web.config.projectId,'demo-prakti-integration');
});
test('cloud must be explicit and complete; the team project is always rejected',()=>{
  for(const emulators of ['true','false'])assert.throws(()=>firebaseSettings({emulators,projectId:'prakti-f938a'},'web'),/tim/);
  assert.throws(()=>firebaseSettings({emulators:'false'},'web'),/belum lengkap/);
  assert.throws(()=>firebaseSettings({projectId:'personal'},'web'),/demo-/);
  const cloud=firebaseSettings({emulators:'false',projectId:'personal-prakti',apiKey:'public-config',appId:'public-app'},'web');
  assert.equal(cloud.emulators,false);assert.equal(cloud.config.projectId,'personal-prakti');
});
