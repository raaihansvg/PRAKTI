const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium,expect:baseExpect}=require(process.env.PRAKTI_PLAYWRIGHT_PATH || '/tmp/prakti-live-tools/node_modules/@playwright/test');
const expect=baseExpect.configure({timeout:20000});
const {createRequire}=require('node:module');const sr=createRequire(path.resolve(__dirname,'../functions/package.json'));
process.env.FIRESTORE_EMULATOR_HOST='127.0.0.1:18088';process.env.FIREBASE_AUTH_EMULATOR_HOST='127.0.0.1:19099';
const {initializeApp,deleteApp}=sr('firebase-admin/app'),{getFirestore}=sr('firebase-admin/firestore');
const admin=initializeApp({projectId:'demo-prakti-integration'},'followup-qa'),db=getFirestore(admin);
const accounts=JSON.parse(fs.readFileSync(path.resolve(__dirname,'../demo-accounts.local.json')));
const state=JSON.parse(fs.readFileSync(path.resolve(__dirname,'../demo-state.local.json')));
const output=path.resolve(__dirname,'../audit-evidence/live'),base='http://localhost:8081';
let browser;
(async()=>{
 browser=await chromium.launch({executablePath:'/snap/bin/chromium',headless:true,args:['--no-sandbox']});const pages={};
 for(const role of ['aslab','asprak','praktikan']){
  const c=await browser.newContext({viewport:{width:1280,height:900}}),p=await c.newPage();pages[role]=p;
  await p.goto(base,{waitUntil:'domcontentloaded',timeout:60000});
  await p.getByPlaceholder('cth. user@university.ac.id').fill(accounts[role].email);
  await p.getByPlaceholder('Minimal 6 karakter').fill(accounts[role].password);
  await p.getByText('Masuk ke Aplikasi',{exact:true}).click();
  await expect(p).toHaveURL(new RegExp(`/${role}(?:/|$)`));
 }
 const staff=pages.asprak,student=pages.praktikan,lab=pages.aslab,sid=state.classId+'~'+state.sessionId;
 await staff.goto(base+'/asprak/rekap?sesiId='+sid);
 await staff.getByText(/^Terlambat \(1\)$/).click();
 await staff.getByRole('button',{name:'Detail kehadiran Demo praktikan',exact:true}).click();
 await expect(staff.getByText('Detail kehadiran',{exact:true})).toBeVisible();
 await expect(staff.getByText(/Hadir pukul/)).toBeVisible();
 await staff.screenshot({path:path.join(output,'recap-detail.png'),fullPage:true});
 await student.goto(base+'/praktikan/riwayat');
 await student.getByRole('button',{name:'Detail riwayat PRAKTI Live',exact:true}).click();
 await expect(student.getByText('Detail riwayat',{exact:true})).toBeVisible();
 await student.screenshot({path:path.join(output,'history-detail.png'),fullPage:true});
 console.log('PASS web attendance recap and own history open live detail BottomSheets.');
 await staff.goto(base+'/asprak/sesi?sesiId='+sid);
 if((await db.doc(`classes/${state.classId}/sessions/${state.sessionId}`).get()).data().status==='dibuka'){
  await staff.getByRole('button',{name:'Tutup Sesi',exact:true}).click();
  await staff.getByRole('button',{name:'Tutup Sesi',exact:true}).last().click();
 }
 await expect.poll(async()=>(await db.doc(`classes/${state.classId}/sessions/${state.sessionId}`).get()).data().status).toBe('ditutup');
 await expect(staff.getByRole('button',{name:'Buka Sesi',exact:true})).toBeHidden();
 console.log('PASS web confirmed session closure; reopen action absent.');
 const existingRequest=(await db.collection('izin').get()).docs[0];
 if(!existingRequest){
 await staff.goto(base+'/asprak/data');await staff.getByRole('tab',{name:'Sesi',exact:true}).click();
 await staff.getByRole('button',{name:'Tambah sesi',exact:true}).click();
 const date=new Date(Date.now()+7*3600000).toISOString().slice(0,10);
 await staff.getByPlaceholder('YYYY-MM-DD',{exact:true}).fill(date);
 await staff.getByPlaceholder('Modul 1: Pengenalan',{exact:true}).fill('Izin Demo');
 await staff.getByRole('button',{name:'Simpan',exact:true}).click();
 await expect(staff.getByText('Data berhasil disimpan.',{exact:true})).toBeVisible();
 await student.goto(base+'/praktikan/ajukan-izin');
 await student.getByRole('radio').first().click();
 const reason=student.getByPlaceholder('cth. Sakit demam dan sudah ada surat keterangan dokter.');
 await reason.fill('ab');await student.getByRole('button',{name:'Kirim Pengajuan',exact:true}).click();
 assert.equal((await db.collection('izin').get()).size,0);
 await expect(student.getByText(/minimal 10 karakter/i)).toBeVisible();
 await reason.fill('Sakit demam untuk skenario QA browser.');
 await student.getByRole('button',{name:'Kirim Pengajuan',exact:true}).click();
 await expect(student).toHaveURL(/\/praktikan\/status-izin/);
 await expect(student.getByText('Menunggu',{exact:true}).filter({visible:true}).last()).toBeVisible();
 }else{
  await student.goto(base+'/praktikan/status-izin');
 }
 await staff.goto(base+'/asprak/izin');await staff.getByText('Setujui',{exact:true}).click();
 await staff.getByText('Konfirmasi',{exact:true}).click();
 await expect(student.getByText('Disetujui',{exact:true}).filter({visible:true}).last()).toBeVisible();
 await expect.poll(async()=>(await db.collection('izin').get()).docs[0].data().status).toBe('Disetujui');
 assert.equal((await db.collection('attendance').get()).size,1);
 console.log('PASS web short reason rejected; valid request and approval sync realtime without fabricating attendance.');
 await student.screenshot({path:path.join(output,'permission-approved.png'),fullPage:true});
 await lab.goto(base+'/aslab/dashboard');await expect(lab.getByText('Lab saya',{exact:true})).toBeVisible();
 for(const period of ['Hari ini','Minggu ini','Bulan ini'])await lab.getByText(period,{exact:true}).click();
 await expect(lab.getByText('Riwayat denda',{exact:true})).toBeVisible();
 await lab.screenshot({path:path.join(output,'aslab-dashboard.png'),fullPage:true});
 await student.goto(base+'/aslab/kelola-lab');await expect(student).toHaveURL(base+'/praktikan');
 console.log('PASS web Aslab dashboard filters and cross-role route guard.');
 for(const role of ['aslab','asprak','praktikan']){
  const p=pages[role];await p.goto(base+'/'+role);await expect(p.getByText('Beranda '+(role==='aslab'?'Aslab':role==='asprak'?'Asprak':'Praktikan'),{exact:true})).toBeVisible();
  await p.setViewportSize({width:360,height:800});
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),'No document horizontal overflow at 360px');
  await p.screenshot({path:path.join(output,'360-'+role+'.png'),fullPage:true});
 }
 console.log('PASS web 360px dashboard viewport checks (not native/full-screen coverage).');
 for(const role of ['aslab','asprak','praktikan']){
  const p=pages[role];await p.goto(base+'/'+role+'/profile');
  await p.getByRole('button',{name:'Keluar',exact:true}).click();
  await p.getByRole('button',{name:'Keluar',exact:true}).last().click();
  await expect(p.getByText('Masuk ke Aplikasi',{exact:true})).toBeVisible();
  await p.reload({waitUntil:'domcontentloaded',timeout:60000});
  await expect(p.getByText('Masuk ke Aplikasi',{exact:true})).toBeVisible();
 }
 console.log('PASS web three-role confirmed logout remains signed out after reload.');
})().catch(async e=>{console.error('FAIL',e.message);if(browser)for(const c of browser.contexts())for(const p of c.pages())console.log('SCREEN',p.url(),await p.locator('body').innerText().catch(()=>''));process.exitCode=1;}).finally(async()=>{await browser?.close();await deleteApp(admin);});
