// Disposable local demo only. Never accepts a cloud project or network host.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const {createRequire}=require('node:module'),sr=createRequire(path.resolve(__dirname,'../functions/package.json'));
if(process.argv[2]!=='reset')throw Error('Gunakan: node scripts/seed-live-demo.cjs reset [--prepared]. Hanya emulator demo-prakti-integration.');
const project='demo-prakti-integration',prepared=process.argv.includes('--prepared');assert.ok(project.startsWith('demo-'));
process.env.FIRESTORE_EMULATOR_HOST='127.0.0.1:18088';process.env.FIREBASE_AUTH_EMULATOR_HOST='127.0.0.1:19099';
const {initializeApp,deleteApp}=sr('firebase-admin/app'),{getFirestore,FieldValue}=sr('firebase-admin/firestore'),{getAuth}=sr('firebase-admin/auth');
const admin=initializeApp({projectId:project},'reset-live-demo'),db=getFirestore(admin);
const file=path.resolve(__dirname,'../demo-accounts.local.json'),previous=fs.existsSync(file)?JSON.parse(fs.readFileSync(file)):{};
(async()=>{
 for(const [port,target] of [[18088,'databases/(default)/documents'],[19099,'accounts']]){
  const response=await fetch(`http://127.0.0.1:${port}/emulator/v1/projects/${project}/${target}`,{method:'DELETE'});assert.equal(response.ok,true,'Local emulator must be running');
 }
 const accounts={};
 for(const role of ['aslab','asprak','praktikan']){
  const a={email:`live-${role}@example.test`,password:previous[role]?.password || crypto.randomBytes(18).toString('base64url'),name:`Demo ${role}`,code:role==='praktikan'?'20260001':role==='aslab'?'ASL-LIVE':'ASP-LIVE'};
  const user=await getAuth(admin).createUser({...(previous[role]?.uid?{uid:previous[role].uid}:{}),email:a.email,password:a.password,displayName:a.name,emailVerified:true});a.uid=user.uid;accounts[role]=a;
  if(role!=='praktikan')await db.doc('staf_terdaftar/'+a.email).set({role});
  await db.doc('users/'+a.uid).set({uid:a.uid,email:a.email,name:a.name,role,nimOrCode:a.code,createdAt:FieldValue.serverTimestamp()});
 }
 fs.writeFileSync(file,JSON.stringify(accounts,null,2),{mode:0o600});fs.chmodSync(file,0o600);
 if(prepared){
  const classId='demo-lab',labId='demo-ruang',scheduleId='demo-jadwal',sessionId='demo-sesi';
  const date=new Date(Date.now()+7*3600000).toISOString().slice(0,10),hari=['Minggu','Senin','Selasa','Rabu','Kamis','Jumat','Sabtu'][new Date(date+'T00:00:00Z').getUTCDay()];
  const now=FieldValue.serverTimestamp(),base={createdAt:now,updatedAt:now};
  const batch=db.batch();
  batch.set(db.doc('classes/'+classId),{...base,kode:'LIVE',namaLab:'Lab Live Demo',namaPraktikum:'PRAKTI Live',aslabUid:accounts.aslab.uid,labId,toleransiMenit:0,nominalDenda:10000,participantCount:0,scheduleCount:1,sessionCount:1,lastChildId:sessionId});
  batch.set(db.doc('laboratories/'+labId),{...base,nama:'Ruang Live',lat:-7.05,lng:110.44,radiusMeter:50,aslabUid:accounts.aslab.uid});
  batch.set(db.doc(`classes/${classId}/schedules/${scheduleId}`),{...base,hari,mulai:'00:00',selesai:'23:59',ruangan:'Ruang Live',labId,sessionCount:1,lastSessionId:sessionId});
  batch.set(db.doc(`classes/${classId}/sessions/${sessionId}`),{...base,scheduleId,tanggal:date,modul:'Demo Terlambat',keterangan:'Data demo terpisah; GPS browser sintetis',asistenId:accounts.asprak.uid,topik:null,status:'belum_dibuka'});
  await batch.commit();
  fs.writeFileSync(path.resolve(__dirname,'../demo-state.local.json'),JSON.stringify({classId,sessionId},null,2),{mode:0o600});
  console.log(`Ready: ${hari} ${date}, 00:00–23:59 WIB, toleransi 0. Aslab: ubah nominal ke 15000, impor peserta dan tugaskan Asprak.`);
 }
 console.log('Reset hanya emulator selesai. Akun berverifikasi fixture, bukan bukti verifikasi email cloud. Password ada di demo-accounts.local.json (0600), tidak dicetak.');
})().catch(e=>{console.error(e.message);process.exitCode=1;}).finally(()=>deleteApp(admin));
