const fs=require('node:fs');const {api,project}=require('./firebase-cloud.cjs');
(async()=>{
 const email='rlazuardi163+praktiaslab@gmail.com';
 const [release,identity,indexes,users,whitelist,billing]=await Promise.all([
  api(`https://firebaserules.googleapis.com/v1/projects/${project}/releases/cloud.firestore`),
  api(`https://identitytoolkit.googleapis.com/admin/v2/projects/${project}/config`),
  api(`https://firestore.googleapis.com/v1/projects/${project}/databases/(default)/collectionGroups/-/indexes`),
  api(`https://identitytoolkit.googleapis.com/v1/projects/${project}/accounts:lookup`,{method:'POST',body:JSON.stringify({email:[email]})}),
  api(`https://firestore.googleapis.com/v1/projects/${project}/databases/(default)/documents/staf_terdaftar/${encodeURIComponent(email)}`),
  api(`https://cloudbilling.googleapis.com/v1/projects/${project}/billingInfo`),
 ]);
 const rules=await api('https://firebaserules.googleapis.com/v1/'+release.rulesetName);
 const deployed=rules.source.files.find(x=>x.name.endsWith('firestore.rules'))?.content;
 const user=users.users?.[0];const profile=user?await api(`https://firestore.googleapis.com/v1/projects/${project}/databases/(default)/documents/users/${user.localId}`).catch(e=>({error:e.message})):null;
 const result={at:new Date().toISOString(),project,billingEnabled:billing.billingEnabled,functionsDeployed:false,emailPasswordEnabled:identity.signIn?.email?.enabled,authorizedDomains:identity.authorizedDomains,rulesMatchLocal:deployed===fs.readFileSync('firestore.rules','utf8'),ruleset:release.rulesetName,indexes:(indexes.indexes||[]).map(x=>({collection:x.name.split('/collectionGroups/')[1].split('/')[0],state:x.state})),aslabAccountExists:!!user,aslabEmailVerified:user?.emailVerified===true,aslabProfileExists:!!profile&&!profile.error,whitelistExactAddress:whitelist.name.endsWith('/'+email),whitelistRole:whitelist.fields.role.stringValue};
 fs.mkdirSync('audit-evidence/live',{recursive:true});fs.writeFileSync('audit-evidence/live/cloud-state.json',JSON.stringify(result,null,2));console.log(JSON.stringify(result,null,2));
})().catch(e=>{console.error(e.message);process.exitCode=1;});
