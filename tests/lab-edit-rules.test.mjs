import { before, after, test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import * as firestore from 'firebase/firestore';
import { fixture, address, denied, emulatorOnly as options } from './helpers/rules-fixture.mjs';
const {doc,getDoc,getDocs,collection,updateDoc,deleteDoc,serverTimestamp}=firestore;
const load=createRequire(import.meta.url)('./helpers/load-typescript.cjs');
const f=fixture('demo-prakti-lab-edit');
let admin, owner, staff, other, student;
const adapters=(db,uid)=>({'firebase/firestore':firestore,'../../services/firebase':{db,auth:{currentUser:{uid}}}});
const repo=(db,uid)=>load(new URL('../src/features/data-praktikum/repository.ts',import.meta.url).pathname,adapters(db,uid));
const labRepo=(db,uid)=>load(new URL('../src/features/laboratorium/repository.ts',import.meta.url).pathname,adapters(db,uid));
const values={kode:'DEMO',namaLab:'Lab A',namaPraktikum:'BD',lokasi:'Room A',lat:'-7.05',lng:'110.44',radiusMeter:'50',toleransiMenit:'5',nominalDenda:'10000'};
before(async()=>{if(!address)return;admin=await f.start();await f.users(admin,{lab:'aslab',other:'aslab',staff:'asprak',student:'praktikan'});owner=f.client('lab');other=f.client('other');staff=f.client('staff');student=f.client('student');});
after(()=>f.close());
async function makeLab(){
  const id=await labRepo(owner,'lab').simpanLabPraktikum(null,values);
  const {tambahAsprak}=load(new URL('../src/features/data-praktikum/pengampu.ts',import.meta.url).pathname,adapters(owner,'lab'));
  await tambahAsprak(id,{uid:'staff',nama:'Staff',kode:'ASP'});
  const room=(await getDoc(doc(owner,'classes',id))).data().labId;
  const schedule=await repo(staff,'staff').saveRecord('jadwal',id,null,{hari:'Senin',mulai:'08:00',selesai:'10:00',ruangan:'Room A',labId:room});
  return {id,room,schedule};
}
test('owner changes fine after schedule exists; location synchronization is restricted; other accounts cannot edit',options,async()=>{
  const {id,room,schedule}=await makeLab(), api=labRepo(owner,'lab');
  const before=(await getDoc(doc(owner,'classes',id,'schedules',schedule))).data();
  await api.simpanLabPraktikum(id,{...values,nominalDenda:'15000'},{selectedLabId:room});
  assert.equal((await getDoc(doc(owner,'classes',id))).data().nominalDenda,15000);
  assert.deepEqual((await getDoc(doc(owner,'classes',id,'schedules',schedule))).data(),before,'policy-only edit does not touch schedule');
  await api.simpanLabPraktikum(id,{...values,lokasi:'Room B',radiusMeter:'120',nominalDenda:'15000'},{selectedLabId:room});
  const changed=(await getDoc(doc(owner,'classes',id,'schedules',schedule))).data();
  assert.equal(changed.ruangan,'Room B'); assert.equal(changed.mulai,before.mulai);assert.equal(changed.sessionCount,0);
  for(const db of [owner,other,student])await denied(updateDoc(doc(db,'classes',id,'schedules',schedule),{mulai:'09:00',updatedAt:serverTimestamp()}));
  await denied(updateDoc(doc(owner,'classes',id,'schedules',schedule),{ruangan:'Forged',updatedAt:serverTimestamp()}));
  for(const [db,uid] of [[other,'other'],[staff,'staff'],[student,'student']]){
    await assert.rejects(labRepo(db,uid).simpanLabPraktikum(id,{...values,nominalDenda:'1'},{selectedLabId:room}));
    await denied(updateDoc(doc(db,'classes',id),{nominalDenda:1,updatedAt:serverTimestamp()}));
  }
  await denied(updateDoc(doc(f.client('lab',false),'classes',id),{nominalDenda:1,updatedAt:serverTimestamp()}));
  await deleteDoc(doc(admin,'staf_terdaftar','lab@example.test'));
  await denied(updateDoc(doc(owner,'classes',id),{nominalDenda:1,updatedAt:serverTimestamp()}));
  await firestore.setDoc(doc(admin,'staf_terdaftar','lab@example.test'),{role:'aslab'});
});
test('owner can clean empty schedules, but participants and open/saved sessions still block Lab deletion',options,async()=>{
  const noSchedules=await labRepo(owner,'lab').simpanLabPraktikum(null,{...values,kode:'NO-SCHEDULES'});
  await labRepo(owner,'lab').hapusLabPraktikum(noSchedules);
  assert.equal((await getDoc(doc(admin,'classes',noSchedules))).exists(),false);
  const empty=await makeLab();await labRepo(owner,'lab').hapusLabPraktikum(empty.id);
  assert.equal((await getDoc(doc(admin,'classes',empty.id))).exists(),false);
  assert.equal((await getDocs(collection(admin,'classes',empty.id,'schedules'))).size,0);
  assert.equal((await getDoc(doc(admin,'pengampu',empty.id+'~staff'))).exists(),false);
  const occupied=await makeLab();await repo(owner,'lab').saveRecord('peserta',occupied.id,null,{uid:'student',nama:'Student',nim:'123'});
  await assert.rejects(labRepo(owner,'lab').hapusLabPraktikum(occupied.id),/peserta/);
  await denied(deleteDoc(doc(owner,'classes',occupied.id,'schedules',occupied.schedule)));
  await denied(deleteDoc(doc(owner,'classes',occupied.id)));
  const running=await makeLab();const api=repo(staff,'staff');
  const session=await api.saveRecord('sesi',running.id,null,{scheduleId:running.schedule,tanggal:'2026-11-30',modul:'M1',keterangan:''});
  await api.changeSessionStatus(running.id,session,'dibuka',null);
  await assert.rejects(labRepo(owner,'lab').hapusLabPraktikum(running.id),/sesi berjalan/);
  await denied(deleteDoc(doc(owner,'classes',running.id,'schedules',running.schedule)));
  await denied(deleteDoc(doc(owner,'classes',running.id)));
  await api.changeSessionStatus(running.id,session,'ditutup');
  await assert.rejects(labRepo(owner,'lab').hapusLabPraktikum(running.id),/memiliki sesi/);
  assert.equal((await getDoc(doc(staff,'classes',running.id,'sessions',session))).data().status,'ditutup');
});
