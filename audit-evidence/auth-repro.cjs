// Regression successor to baseline auth-repro.log; exercises the production session controller.
const path=require('node:path');
const {spawnSync}=require('node:child_process');
const result=spawnSync(process.execPath,['--test',path.join(__dirname,'../tests/auth-session.test.cjs')],{stdio:'inherit'});
process.exitCode=result.status ?? 1;
