// Integration QA against the personal cloud project; removes its own disposable accounts.
const fs=require('node:fs'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const {initializeApp,deleteApp}=require('firebase/app');
const {getAuth,createUserWithEmailAndPassword,signOut,signInWithEmailAndPassword,deleteUser}=require('firebase/auth');
const {getFirestore,doc,setDoc,getDocFromServer,serverTimestamp}=require('firebase/firestore');
const {api,project}=require('./firebase-cloud.cjs');
const settings=JSON.parse(fs.readFileSync('firebase.public.json','utf8'));
assert.equal(project,'prakti-f8142');assert.equal(settings.EXPO_PUBLIC_FIREBASE_PROJECT_ID,project);
const config={projectId:project,apiKey:settings.EXPO_PUBLIC_FIREBASE_API_KEY,appId:settings.EXPO_PUBLIC_FIREBASE_APP_ID,authDomain:settings.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN};
const results=[];
(async()=>{
 for(const name of ['a','b']){
  const email=`qa-flex-${name}-${Date.now()}@example.test`,password=crypto.randomBytes(18).toString('base64url');
  const app=initializeApp(config,'cloud-signup-'+name),auth=getAuth(app),db=getFirestore(app);let user;
  try{
   user=(await createUserWithEmailAndPassword(auth,email,password)).user;
   await setDoc(doc(db,'users',user.uid),{uid:user.uid,email,name:'QA Flexible '+name,role:'praktikan',nimOrCode:'QA-'+name,createdAt:serverTimestamp()});
   await signOut(auth);
   const restored=(await signInWithEmailAndPassword(auth,email,password)).user;assert.equal(restored.uid,user.uid);
   const profile=await getDocFromServer(doc(db,'users',user.uid));assert.equal(profile.data().email,email);assert.equal(profile.data().role,'praktikan');
   results.push({email,uid:user.uid,registered:true,profileWrittenViaClientRules:true,relogin:true});
   console.log('PASS cloud self-registration, own profile write and relogin for independent account '+name);
  }finally{
   if(user){
    await api(`https://firestore.googleapis.com/v1/projects/${project}/databases/(default)/documents/users/${encodeURIComponent(user.uid)}`,{method:'DELETE'});
    if(auth.currentUser)await deleteUser(auth.currentUser);
   }
   await deleteApp(app);
  }
 }
 assert.notEqual(results[0].uid,results[1].uid);
 fs.mkdirSync('audit-evidence/live',{recursive:true});fs.writeFileSync('audit-evidence/live/cloud-flexible-signup.json',JSON.stringify({at:new Date().toISOString(),project,transport:'real Firebase Auth and Firestore client SDK (not emulator, not device UI)',results,disposableAccountsRemoved:true},null,2)+'\n');
})().catch(error=>{console.error('FAIL',error.code||'',error.message);process.exitCode=1;});
