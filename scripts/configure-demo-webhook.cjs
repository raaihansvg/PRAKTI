const fs=require('node:fs'),path=require('node:path');
const input=process.argv[2];let url;try{url=new URL(input);}catch{throw Error('Gunakan URL HTTPS tunnel, tanpa secret.');}
if(url.protocol!=='https:' || url.username || url.password || url.search || url.hash || (url.pathname!=='/' && url.pathname!=='/midtrans/callback'))throw Error('URL harus origin HTTPS atau endpoint /midtrans/callback.');
fs.writeFileSync(path.resolve(__dirname,'../functions/.env.local'),`PRAKTI_PAYMENT_RETURN_URL=http://localhost:8081/pembayaran\nMIDTRANS_NOTIFICATION_URL=${url.origin}/midtrans/callback\n`,{mode:0o600});
console.log('Endpoint webhook emulator diatur. Jalankan npm --prefix functions run build untuk me-refresh runtime.');
