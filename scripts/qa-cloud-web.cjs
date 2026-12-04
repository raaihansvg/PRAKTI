const {chromium,expect}=require(process.env.PRAKTI_PLAYWRIGHT_PATH || '/tmp/prakti-live-tools/node_modules/@playwright/test');
const {createRequire}=require('node:module');
const path=require('node:path');
const fs=require('node:fs');
const crypto=require('node:crypto');
const assert=require('node:assert/strict');
const serverRequire=createRequire(path.resolve(__dirname,'../functions/package.json'));
delete process.env.FIRESTORE_EMULATOR_HOST;
delete process.env.FIREBASE_AUTH_EMULATOR_HOST;
const {initializeApp}=serverRequire('firebase-admin/app');
const {getFirestore}=serverRequire('firebase-admin/firestore');
const {getAuth}=serverRequire('firebase-admin/auth');
const {api,getAccessToken}=require('./firebase-cloud.cjs');
const projectId='prakti-f8142';
const admin=initializeApp({projectId,credential:{getAccessToken:async()=>{const t=await getAccessToken();return {access_token:t.access_token,expires_in:3600};}}},'cloud-web-qa');
const documentUrl=docPath=>`https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/${docPath.split('/').map(encodeURIComponent).join('/')}`;
const db={doc:path=>({
  set:async data=>api(documentUrl(path),{method:'PATCH',body:JSON.stringify({fields:Object.fromEntries(Object.entries(data).map(([k,v])=>[k,{stringValue:v}]))})}),
  get:async()=>{try{await api(documentUrl(path));return {exists:true};}catch(e){if(e.message.startsWith('HTTP 404:'))return {exists:false};throw e;}}
})};
const base=process.env.PRAKTI_QA_BASE_URL || 'http://localhost:8082';
const output=path.resolve(__dirname,'../audit-evidence/cloud');fs.mkdirSync(output,{recursive:true});
let accounts=Object.fromEntries(['aslab','asprak','praktikan'].map(role=>[role,{email:`qa-${role}-${Date.now()}@demo.prakti.test`,password:crypto.randomBytes(18).toString('base64url'),name:`Demo ${role}`,code:role==='praktikan'?'20260001':role==='aslab'?'ASL-LIVE':'ASP-LIVE'}]));
const accountFile=path.resolve(__dirname,'../demo-cloud-accounts.local.json');
const saved=fs.existsSync(accountFile)?JSON.parse(fs.readFileSync(accountFile)):null;
accounts.aslab = saved?.aslab?.email === 'rlazuardi163+praktiaslab@gmail.com' ? saved.aslab : {...accounts.aslab,email:'rlazuardi163+praktiaslab@gmail.com'};
fs.writeFileSync(path.resolve(__dirname,'../demo-cloud-accounts.local.json'),JSON.stringify(accounts,null,2),{mode:0o600});
let browser;
(async()=>{
  for(const role of ['aslab'])await db.doc(`staf_terdaftar/${accounts[role].email}`).set({role});
  browser=await chromium.launch({executablePath:'/snap/bin/chromium',headless:true,args:['--no-sandbox']});
  const pages={};
  for(const role of ['aslab']){
    const context=await browser.newContext({viewport:{width:1280,height:900},geolocation:{latitude:-7.05,longitude:110.44},permissions:['geolocation']});
    const page=await context.newPage();pages[role]=page;
    page.on('pageerror',e=>console.log('PAGE_ERROR',e.message));
    const existing=await getAuth(admin).getUserByEmail(accounts[role].email).catch(e=>{if(e.code==='auth/user-not-found')return null;throw e;});
    await page.goto(base,{waitUntil:'domcontentloaded',timeout:60000});
    if(!existing)await page.getByText('Daftar Akun',{exact:true}).click();
    if(!existing){
      await page.getByRole('radio',{name:'Aslab',exact:true}).click();
      await page.getByPlaceholder('cth. Felicia Amanda').fill(accounts[role].name);
      await page.getByPlaceholder('cth. ASL-01').fill(accounts[role].code);
    }
    await page.getByPlaceholder('cth. user@university.ac.id').fill(accounts[role].email);
    await page.getByPlaceholder('Minimal 6 karakter').fill(accounts[role].password);
    await page.getByText(existing?'Masuk ke Aplikasi':'Daftarkan Akun',{exact:true}).click();
    const user=await getAuth(admin).getUserByEmail(accounts[role].email);
    const hasProfile=(await db.doc(`users/${user.uid}`).get()).exists;
    if(!hasProfile){
      await expect(page.getByText('Verifikasi email staf',{exact:true})).toBeVisible({timeout:20000});
      if(existing && !user.emailVerified){
        await page.getByText('Kirim ulang email verifikasi',{exact:true}).click();
        console.log('Verification resend requested through UI; check inbox/spam.');
      }
      await page.getByText('Daftar Akun',{exact:true}).click();
      await page.getByRole('radio',{name:'Aslab',exact:true}).click();
      await page.getByPlaceholder('cth. Felicia Amanda').fill(accounts[role].name);
      await page.getByPlaceholder('cth. ASL-01').fill(accounts[role].code);
      console.log('WAITING_REAL_EMAIL_VERIFICATION: Aslab pribadi. Klik tautan terbaru di inbox, tanpa membagikan kode.');
      await expect.poll(async()=>(await getAuth(admin).getUserByEmail(accounts[role].email)).emailVerified,{timeout:600000,intervals:[3000,5000]}).toBe(true);
      await page.getByText('Saya sudah verifikasi · Lanjutkan',{exact:true}).click();
    }
    await expect(page).toHaveURL(new RegExp(`/${role}(?:/|$)`),{timeout:25000});
    await page.reload({waitUntil:'domcontentloaded',timeout:60000});await expect(page.getByText(`Beranda ${role==='aslab'?'Aslab':role==='asprak'?'Asprak':'Praktikan'}`,{exact:true})).toBeVisible({timeout:20000});
    await page.screenshot({path:path.join(output,`registered-${role}.png`),fullPage:true});
    accounts[role].uid=(await getAuth(admin).getUserByEmail(accounts[role].email)).uid;
    console.log(`PASS cloud web registration, inbox verification by owner, and reload persistence: ${role}`);
  }
  fs.writeFileSync(path.resolve(__dirname,'../demo-cloud-accounts.local.json'),JSON.stringify(accounts,null,2),{mode:0o600});
})().catch(async e=>{
  console.error('FAIL',e.message);
  if(browser)for(const context of browser.contexts())for(const page of context.pages()){
    console.log('FAILED_URL',page.url());console.log('SCREEN',String(await page.locator('body').innerText()).slice(0,3000));
    await page.screenshot({path:path.join(output,`failure-${browser.contexts().indexOf(context)}.png`),fullPage:true}).catch(()=>{});
  }
  process.exitCode=1;
}).finally(async()=>{await browser?.close();await serverRequire('firebase-admin/app').deleteApp(admin);});
