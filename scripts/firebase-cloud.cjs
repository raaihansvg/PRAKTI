const cliRoot=require('node:path').dirname(require('node:path').dirname(require('./firebase-cli.cjs').resolveCli()));
const auth=require(`${cliRoot}/auth`);
const fs=require('node:fs');
const project='prakti-f8142';
async function getAccessToken(){
  const account=auth.getGlobalDefaultAccount();
  if(!account)throw Error('Firebase CLI belum login.');
  return auth.getAccessToken(account.tokens.refresh_token,['https://www.googleapis.com/auth/cloud-platform','https://www.googleapis.com/auth/firebase']);
}
async function api(url, options={}){
  const token=await getAccessToken();
  const response=await fetch(url,{...options,headers:{Authorization:`Bearer ${token.access_token}`,'content-type':'application/json',...options.headers}});
  const body=await response.json();
  if(!response.ok)throw Error(`HTTP ${response.status}: ${body.error?.message || 'Cloud request failed'}`);
  return body;
}
module.exports={api,project,getAccessToken};
if(require.main===module)(async()=>{
  const billing=await api(`https://cloudbilling.googleapis.com/v1/projects/${project}/billingInfo`).catch(e=>({error:e.message}));
  const identity=await api(`https://identitytoolkit.googleapis.com/admin/v2/projects/${project}/config`).catch(e=>({error:e.message}));
  const databases=await api(`https://firestore.googleapis.com/v1/projects/${project}/databases`).catch(e=>({error:e.message}));
  const summary={projectId:project,billingEnabled:billing.billingEnabled ?? null,billingError:billing.error,
    authEnabled:!identity.error,authError:identity.error,emailPasswordEnabled:identity.signIn?.email?.enabled,
    authorizedDomains:identity.authorizedDomains,databases:(databases.databases||[]).map(d=>({name:d.name,locationId:d.locationId,type:d.type})),databaseError:databases.error};
  fs.writeFileSync('/tmp/prakti-live-cloud-preflight.json',JSON.stringify(summary,null,2));console.log(JSON.stringify(summary,null,2));
})().catch(e=>{console.error(e.message);process.exitCode=1;});
