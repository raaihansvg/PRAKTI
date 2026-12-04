const http=require('node:http');
// Expose only this signature-verified callback, never emulator management endpoints.
http.createServer(async(req,res)=>{
  if(req.url!=='/midtrans/callback' || req.method!=='POST'){res.writeHead(404);res.end();return;}
  let body='';
  for await(const chunk of req){body+=chunk;if(body.length>262144){res.writeHead(413);res.end();return;}}
  try{
    const upstream=await fetch('http://127.0.0.1:15001/demo-prakti-integration/us-central1/midtransNotifikasi',{method:'POST',headers:{'content-type':'application/json'},body,signal:AbortSignal.timeout(25000)});
    console.log(JSON.stringify({event:'midtrans-webhook',status:upstream.status,time:new Date().toISOString()}));
    res.writeHead(upstream.status,{'content-type':'text/plain'});res.end(await upstream.text());
  }catch{res.writeHead(502);res.end('Callback sementara tidak tersedia.');}
}).listen(19091,'127.0.0.1',()=>console.log('Webhook-only proxy listening on 127.0.0.1:19091'));
