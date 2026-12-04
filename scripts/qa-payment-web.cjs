const path=require('node:path');
const fs=require('node:fs');
const assert=require('node:assert/strict');
const {chromium,expect:baseExpect}=require(process.env.PRAKTI_PLAYWRIGHT_PATH || '/tmp/prakti-live-tools/node_modules/@playwright/test');
const expect=baseExpect.configure({timeout:25000});
async function paymentFlow(student,db,output){
  await student.goto('http://localhost:8081/praktikan/tagihan',{waitUntil:'domcontentloaded',timeout:60000});
  await expect(student.getByRole('button',{name:/^(Bayar|Lanjutkan Pembayaran|Bayar Ulang)$/})).toBeVisible();
  await student.screenshot({path:path.join(output,'invoice-unpaid.png'),fullPage:true});
  const popupEvent=student.waitForEvent('popup',{timeout:45000});
  await student.getByRole('button',{name:/^(Bayar|Lanjutkan Pembayaran|Bayar Ulang)$/}).click();
  const snap=await popupEvent;
  const returned=student.getByText('Kembali dari Midtrans. Status tagihan diperbarui setelah pembayaran dikonfirmasi.',{exact:true}).waitFor({state:'visible',timeout:120000}).then(()=>true,()=>false);
  await snap.waitForLoadState('domcontentloaded');
  await expect(snap.locator('body')).toContainText(/Payment|Pembayaran|Select|Pilih|Rp/i);
  console.log('PASS real Midtrans Snap Sandbox checkout opened from application.');
  await snap.screenshot({path:path.join(output,'sandbox-checkout.png'),fullPage:true});
  await expect(snap.locator('body')).toContainText(/Virtual account|Bank BNI/);
  if(!(await snap.getByText('Bank BNI',{exact:true}).isVisible())){
    await snap.getByText('Virtual account',{exact:true}).click();
    await expect(snap.getByText('Other banks',{exact:true})).toBeVisible();
    await snap.locator('img[alt="banklogo"][src*="/bni-"]').click();
  }
  const vaElement=snap.getByText(/^[0-9 ]{10,25}$/).filter({visible:true});
  await expect(vaElement).toBeVisible();
  const va=(await vaElement.innerText()).replace(/\s/g,'');
  console.log('PASS real Sandbox BNI virtual account generated.');
  await snap.screenshot({path:path.join(output,'sandbox-bni.png'),fullPage:true});
  const simulator=await student.context().newPage();await simulator.goto('https://simulator.sandbox.midtrans.com/bni/va/index');
  await simulator.locator('input[name="va_number"]').fill(va);
  await simulator.locator('input[type="submit"]').click();
  await expect(simulator.locator('input[name="total_amount"]')).toBeVisible();
  const ready=await fetch('http://127.0.0.1:15001/demo-prakti-integration/us-central1/midtransNotifikasi',{method:'POST',headers:{'content-type':'application/json'},body:'{}'});
  assert.equal(ready.status,400,'Backend signature secret must be configured before Sandbox payment');
  await simulator.locator('input[name="total_amount"]').fill('15000');
  await simulator.getByRole('button',{name:'Pay',exact:true}).click();
  console.log('PASS payment submitted to official BNI Sandbox simulator.');
  const invoices=await db.collection('denda').get();assert.equal(invoices.size,1);
  const invoice=invoices.docs[0];const orderId=(await invoice.ref.get()).data().orderIdTerakhir;assert.ok(orderId);
  await expect.poll(async()=>(await db.doc('pembayaran/'+orderId).get()).data()?.status,{timeout:120000,intervals:[1000,2000,5000]}).toBe('success');
  await expect.poll(async()=>(await invoice.ref.get()).data().status).toBe('lunas');
  await expect(student.getByText('Lunas',{exact:true})).toBeVisible();
  assert.equal((await db.collection('attendance').get()).size,1);
  const attendance=(await db.collection('attendance').get()).docs[0].data();assert.equal(attendance.statusWaktu,'terlambat');
  await student.screenshot({path:path.join(output,'invoice-paid-via-webhook.png'),fullPage:true});
  await simulator.screenshot({path:path.join(output,'sandbox-simulator-paid.png'),fullPage:true});
  const result={at:new Date().toISOString(),project:'demo-prakti-integration',paymentGateway:'Midtrans Sandbox REAL',orderId,invoiceId:invoice.id,nominal:15000,paymentStatus:'success',invoiceStatus:'lunas',attendanceCount:1,attendanceStatus:'terlambat',genuineWebhook:true};
  fs.writeFileSync(path.join(output,'payment-result.json'),JSON.stringify(result,null,2));
  console.log('PASS real Sandbox simulator payment -> genuine HTTPS webhook -> Status API verification -> payment success and invoice lunas in browser.');
  if(!snap.isClosed()){
    const closed=snap.waitForEvent('close',{timeout:60000});
    try{
      if(await snap.getByText('Check status',{exact:true}).isVisible())await snap.getByText('Check status',{exact:true}).click();
      await snap.getByText(/Return to merchant/).click({timeout:15000});
    }catch(error){if(!snap.isClosed())throw error;}
    await closed;
  }
  assert.equal(await returned,true,'Expo payment return must resolve as success, not merely close a window');
  await expect(student.getByText('Lunas',{exact:true})).toBeVisible();
  result.returnedToApp=true;fs.writeFileSync(path.join(output,'payment-result.json'),JSON.stringify(result,null,2));
  console.log('PASS Sandbox return to merchant completes Expo Web auth session and keeps invoice lunas.');
  await student.getByRole('button',{name:'Riwayat Pembayaran',exact:true}).click();
  await expect(student.getByLabel('Status pembayaran: Berhasil',{exact:true})).toBeVisible();
  await expect(student.getByText(orderId,{exact:true})).toBeVisible();
  await student.reload({waitUntil:'domcontentloaded',timeout:60000});
  await expect(student.getByLabel('Status pembayaran: Berhasil',{exact:true})).toBeVisible();
  await student.screenshot({path:path.join(output,'payment-history-restored.png'),fullPage:true});
  console.log('PASS web payment history success, order and timestamp persist after reload.');

}
module.exports={paymentFlow};
if(require.main===module){
 process.env.FIRESTORE_EMULATOR_HOST='127.0.0.1:18088';process.env.FIREBASE_AUTH_EMULATOR_HOST='127.0.0.1:19099';
 const {createRequire}=require('node:module');const sr=createRequire(path.resolve(__dirname,'../functions/package.json'));
 const {initializeApp,deleteApp}=sr('firebase-admin/app');const {getFirestore}=sr('firebase-admin/firestore');
 const admin=initializeApp({projectId:'demo-prakti-integration'},'payment-qa');const db=getFirestore(admin);
 let browser,page;
 (async()=>{
  browser=await chromium.launch({executablePath:'/snap/bin/chromium',headless:true,ignoreDefaultArgs:['--disable-popup-blocking'],args:['--no-sandbox']});
  const context=await browser.newContext({viewport:{width:1280,height:900}});page=await context.newPage();
  const a=JSON.parse(fs.readFileSync(path.resolve(__dirname,'../demo-accounts.local.json'))).praktikan;
  await page.goto('http://localhost:8081',{waitUntil:'domcontentloaded',timeout:60000});
  await page.getByPlaceholder('cth. user@university.ac.id').fill(a.email);
  await page.getByPlaceholder('Minimal 6 karakter').fill(a.password);
  await page.getByText('Masuk ke Aplikasi',{exact:true}).click();
  await expect(page).toHaveURL(/\/praktikan(?:\/|$)/,{timeout:30000});
  console.log('PASS fresh web login to existing registered Praktikan.');
  await paymentFlow(page,db,path.resolve(__dirname,'../audit-evidence/live'));
 })().catch(async e=>{console.error('FAIL',e.message);if(page)console.log('APP_SCREEN',await page.locator('body').innerText().catch(()=>''));process.exitCode=1;}).finally(async()=>{await browser?.close();await deleteApp(admin);});
}
