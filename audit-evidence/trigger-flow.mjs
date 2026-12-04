import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { initializeApp, deleteApp } from 'firebase/app';
import * as authSdk from 'firebase/auth';
import * as firestore from 'firebase/firestore';
import * as functionsSdk from 'firebase/functions';

// Guard every service: this script must never use a hosted Firebase project.
assert.equal(process.env.FIRESTORE_EMULATOR_HOST, '127.0.0.1:18088');
assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST, '127.0.0.1:19099');
const projectId='demo-prakti-integration';
const root=new URL('../',import.meta.url);
const require=createRequire(new URL('../package.json',import.meta.url));
const serverRequire=createRequire(new URL('../functions/package.json',import.meta.url));
const load=require('./tests/helpers/load-typescript.cjs');
const {initializeApp:initAdmin,deleteApp:deleteAdmin}=serverRequire('firebase-admin/app');
const sdk=serverRequire('firebase-admin/firestore');
const {getAuth}=serverRequire('firebase-admin/auth');
const admin=initAdmin({projectId},'trigger-flow-admin'), db=sdk.getFirestore(admin);
const clients=[];
let stopSession;
try {
  for(const [host,path] of [['127.0.0.1:18088',`/emulator/v1/projects/${projectId}/databases/(default)/documents`],['127.0.0.1:19099',`/emulator/v1/projects/${projectId}/accounts`]]) {
    const response=await fetch(`http://${host}${path}`,{method:'DELETE'});assert.equal(response.ok,true,await response.text());
  }
  const identities={lab:'aslab',staff:'asprak',student:'praktikan'};
  for(const [uid,role] of Object.entries(identities)){
    const email=`${uid}@example.test`;
    await getAuth(admin).createUser({uid,email,password:'Local-fixture-123!',emailVerified:role!=='praktikan'});
    await db.doc(`users/${uid}`).set({uid,email,role,name:uid,nimOrCode:uid==='student'?'123':'ASP',createdAt:sdk.FieldValue.serverTimestamp()});
    if(role!=='praktikan')await db.doc(`staf_terdaftar/${email}`).set({role});
  }
  async function client(uid){
    const app=initializeApp({projectId,apiKey:'demo-key',appId:'demo-app'},`trigger-${uid}`);clients.push(app);
    const auth=authSdk.getAuth(app);authSdk.connectAuthEmulator(auth,'http://127.0.0.1:19099',{disableWarnings:true});
    const db=firestore.getFirestore(app);firestore.connectFirestoreEmulator(db,'127.0.0.1',18088);
    const functions=functionsSdk.getFunctions(app);functionsSdk.connectFunctionsEmulator(functions,'127.0.0.1',15001);
    await authSdk.signInWithEmailAndPassword(auth,`${uid}@example.test`,'Local-fixture-123!');
    return {app,auth,db};
  }
  const owner=await client('lab'),staff=await client('staff'),student=await client('student');
  const adapters=c=>({'firebase/firestore':firestore,'firebase/functions':functionsSdk,'../../services/firebase':c,'./firebase':c});
  const service=load(fileURLToPath(new URL('src/services/authService.ts',root)),{...adapters(owner),'firebase/auth':authSdk,'@react-native-async-storage/async-storage':{}});
  const {watchAuthSession}=load(fileURLToPath(new URL('src/features/auth/session.ts',root)),{...adapters(owner),'../../services/authService':service});
  await new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(new Error('Valid real Auth profile not restored')),12000);
    stopSession=watchAuthSession(user=>{assert.equal(user.role,'aslab');},()=>{},state=>{
      if(state.issue){clearTimeout(timer);reject(new Error(state.issue.message));}
      else if(state.ready){clearTimeout(timer);resolve();}
    });
  });
  console.log('PASS real Auth emulator login + production profile session restore (verified Aslab).');
  const labs=load(fileURLToPath(new URL('src/features/laboratorium/repository.ts',root)),adapters(owner));
  const values={kode:'FLOW',namaLab:'Flow',namaPraktikum:'BD',lokasi:'Room',lat:'-7.05',lng:'110.44',radiusMeter:'50',toleransiMenit:'0',nominalDenda:'10000'};
  const classId=await labs.simpanLabPraktikum(null,values);
  const klass=(await firestore.getDoc(firestore.doc(owner.db,'classes',classId))).data();
  const lookup=load(fileURLToPath(new URL('src/services/pencarianAkunService.ts',root)),adapters(owner));
  const [assistant]=await lookup.cariAkunUntukImpor(classId,'asprak',[{email:'staff@example.test'}]);
  const [participant]=await lookup.cariAkunUntukImpor(classId,'praktikan',[{code:'123'}]);
  assert.equal(assistant.uid,'staff');assert.equal(participant.uid,'student');
  console.log('PASS real authenticated HTTP callable lookup from production client service.');
  const assignments=load(fileURLToPath(new URL('src/features/data-praktikum/pengampu.ts',root)),adapters(owner));
  await assignments.tambahAsprak(classId,{uid:assistant.uid,nama:assistant.name,kode:assistant.nimOrCode});
  const ownerRepo=load(fileURLToPath(new URL('src/features/data-praktikum/repository.ts',root)),adapters(owner));
  await ownerRepo.saveRecord('peserta',classId,null,{uid:participant.uid,nama:participant.name,nim:participant.nimOrCode});
  const staffRepo=load(fileURLToPath(new URL('src/features/data-praktikum/repository.ts',root)),adapters(staff));
  const date=new Date(Date.now()+7*3600000).toISOString().slice(0,10);
  const hari=['Minggu','Senin','Selasa','Rabu','Kamis','Jumat','Sabtu'][new Date(date+'T00:00:00Z').getUTCDay()];
  const scheduleId=await staffRepo.saveRecord('jadwal',classId,null,{hari,mulai:'00:00',selesai:'23:59',ruangan:'Room',labId:klass.labId});
  await labs.simpanLabPraktikum(classId,{...values,nominalDenda:'15000'},{selectedLabId:klass.labId});
  const sessionId=await staffRepo.saveRecord('sesi',classId,null,{scheduleId,tanggal:date,modul:'M1',keterangan:''});
  await staffRepo.changeSessionStatus(classId,sessionId,'dibuka',null);
  const code=(await firestore.getDoc(firestore.doc(staff.db,'sessionCodes',classId+'~'+sessionId))).data().kode;
  const attendance=load(fileURLToPath(new URL('src/features/data-praktikum/attendance.ts',root)),adapters(student));
  const {periksaRadius}=load(fileURLToPath(new URL('src/features/presensi/lokasi.ts',root)));
  const location=periksaRadius({lat:-7.05,lng:110.44,akurasi:5},{id:klass.labId,nama:'Room',lat:-7.05,lng:110.44,radiusMeter:50});
  const sesi={id:classId+'~'+sessionId,classId,sessionId};
  assert.equal((await attendance.saveAttendance(sesi,'student',code,location)).ok,true);
  console.log('PASS assignment -> schedule -> owner fine edit -> open -> production check-in; GPS synthetic.');
  const attendanceId=sesi.id+'~student';
  // Intentionally never import or manually invoke denda-service: wait for real event delivery.
  let invoice;
  for(let attempt=0;attempt<30;attempt++){
    invoice=(await db.doc(`denda/${attendanceId}`).get()).data();
    if(invoice)break;
    await new Promise(resolve=>setTimeout(resolve,1000));
  }
  assert.ok(invoice,'Automatic Functions trigger did not create invoice within 30 seconds');
  assert.equal(invoice.nominal,15000);assert.equal(invoice.status,'belum_bayar');
  assert.equal((await db.doc(`attendance/${attendanceId}`).get()).data().statusWaktu,'terlambat');
  assert.equal((await attendance.saveAttendance(sesi,'student',code,location)).reason,'SUDAH_PRESENSI');
  const visible=await firestore.getDocs(firestore.query(firestore.collection(student.db,'denda'),firestore.where('praktikanId','==','student')));
  assert.equal(visible.size,1);assert.equal((await db.collection('denda').where('attendanceId','==',attendanceId).get()).size,1);
  console.log('PASS AUTOMATIC Firestore -> Functions klasifikasiKehadiran -> one Rp15000 invoice visible to student; no manual handler call.');
  console.log('LIMITS: Auth/Firestore/Functions emulators; real callable transport/event delivery; no native UI, physical GPS, Midtrans or push delivery. No pushTokens seeded.');
} finally {
  stopSession?.();await Promise.all(clients.map(deleteApp));await deleteAdmin(admin);
}
