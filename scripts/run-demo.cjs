const {spawn}=require('node:child_process');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const cloud=process.argv[2]==='cloud';
const mobile=process.argv.includes('--go');
const cloudLocal=path.join(root,'demo-cloud.local.json');
// Firebase Web SDK configuration is public; privileged keys stay in the backend.
const cloudConfig=fs.existsSync(cloudLocal)?cloudLocal:path.join(root,'firebase.public.json');
const settings=cloud?JSON.parse(fs.readFileSync(cloudConfig,'utf8')):{EXPO_PUBLIC_USE_FIREBASE_EMULATORS:'true',EXPO_PUBLIC_FIREBASE_PROJECT_ID:'demo-prakti-integration',EXPO_PUBLIC_FIREBASE_EMULATOR_HOST:'127.0.0.1'};
if(cloud && (settings.EXPO_PUBLIC_FIREBASE_PROJECT_ID!=='prakti-f8142' || settings.EXPO_PUBLIC_USE_FIREBASE_EMULATORS!=='false'))throw Error('Mode cloud harus memakai prakti-f8142 dan menonaktifkan emulator.');
if(Number(process.versions.node.split('.')[0])<22)throw Error('Pakai Node 22: nvm use 22.');
console.log(cloud?'Firebase cloud: prakti-f8142 (Auth + Firestore). Functions lookup/denda/pembayaran belum dideploy pada Spark.':'Firebase Emulator lokal: demo-prakti-integration.');
const args=['start',...(mobile?['--go','--lan','--clear']:['--web','--localhost']),'--port',process.env.PRAKTI_WEB_PORT || '8081',...(process.argv.includes('--help')?['--help']:[])];
const child=spawn(process.execPath,[path.join(root,'node_modules/expo/bin/cli'),...args],{cwd:root,env:{...process.env,...settings},stdio:'inherit'});
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>child.kill(signal));
child.on('error',error=>{console.error(error.message);process.exitCode=1;});
child.on('exit',code=>{process.exitCode=code||0;});
