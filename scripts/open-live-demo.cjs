const fs=require('node:fs'),path=require('node:path');
const {chromium,expect:baseExpect}=require(process.env.PRAKTI_PLAYWRIGHT_PATH || '/tmp/prakti-live-tools/node_modules/@playwright/test');
const expect=baseExpect.configure({timeout:25000}),check=process.argv.includes('--check');
const accounts=JSON.parse(fs.readFileSync(path.resolve(__dirname,'../demo-accounts.local.json')));
let browser;
(async()=>{
 browser=await chromium.launch({executablePath:process.env.PRAKTI_CHROMIUM || '/snap/bin/chromium',headless:check,ignoreDefaultArgs:['--disable-popup-blocking'],args:['--no-sandbox']});
 for(const role of ['aslab','asprak','praktikan']){
  const context=await browser.newContext({viewport:{width:1280,height:900},permissions:['geolocation'],...(!process.argv.includes('--real-gps')?{geolocation:{latitude:-7.05,longitude:110.44}}:{})});
  const page=await context.newPage();await page.goto('http://localhost:8081',{waitUntil:'domcontentloaded',timeout:60000});
  await page.getByPlaceholder('cth. user@university.ac.id').fill(accounts[role].email);
  await page.getByPlaceholder('Minimal 6 karakter').fill(accounts[role].password);
  await page.getByText('Masuk ke Aplikasi',{exact:true}).click();
  await expect(page).toHaveURL(new RegExp(`/${role}(?:/|$)`));
  await expect(page.getByText('Beranda '+(role==='aslab'?'Aslab':role==='asprak'?'Asprak':'Praktikan'),{exact:true})).toBeVisible();
  await page.screenshot({path:path.resolve(__dirname,`../audit-evidence/live/ready-${role}.png`),fullPage:true});
  console.log(`Ready browser context: ${role}.`);
 }
 console.log('Tiga konteks terisolasi. GPS sintetis default; --real-gps memakai lokasi laptop. Firebase adalah emulator lokal.');
 if(check)await browser.close();else await new Promise(resolve=>browser.on('disconnected',resolve));
})().catch(async e=>{console.error(e.message);await browser?.close();process.exitCode=1;});
