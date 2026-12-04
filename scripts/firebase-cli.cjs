const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
function resolveCli(){
 if(process.env.PRAKTI_FIREBASE_CLI)return process.env.PRAKTI_FIREBASE_CLI;
 try{return require.resolve('firebase-tools/lib/bin/firebase.js');}catch{}
 const cache=path.join(os.homedir(),'.npm/_npx');
 if(fs.existsSync(cache))for(const entry of fs.readdirSync(cache)){
  const file=path.join(cache,entry,'node_modules/firebase-tools/lib/bin/firebase.js');if(fs.existsSync(file))return file;
 }
 throw Error('Firebase CLI belum tersedia. Jalankan npx firebase-tools@15.25.1 --version, lalu ulangi.');
}
module.exports={resolveCli};
if(require.main===module){
 if(Number(process.versions.node.split('.')[0])<22)throw Error('Pakai Node 22: nvm use 22.');
 const child=require('node:child_process').spawn(process.execPath,[resolveCli(),...process.argv.slice(2)],{stdio:'inherit',env:process.env});
 for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>child.kill(signal));child.on('exit',code=>process.exitCode=code||0);
}
