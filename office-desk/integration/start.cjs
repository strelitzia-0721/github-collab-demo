// Two independent PHP processes exercise MySQL row locks on concurrent requests.
const http=require('node:http'),path=require('node:path'),{spawn}=require('node:child_process');
const port=Number(process.env.PORT||18960),ports=[port+1,port+2];
const children=ports.map(p=>spawn(process.env.PHP_BIN||'php',['-d','display_errors=0','-S','127.0.0.1:'+p,path.join(__dirname,'router.php')],{stdio:'inherit',windowsHide:true}));
let index=0;
const proxy=http.createServer((req,res)=>{
 if(!['127.0.0.1:'+port,'localhost:'+port].includes(req.headers.host)){res.writeHead(403).end();return}
 const upstream=http.request({hostname:'127.0.0.1',port:ports[index++%ports.length],path:req.url,method:req.method,headers:req.headers},r=>{res.writeHead(r.statusCode,r.headers);r.pipe(res)});
 upstream.on('error',()=>res.writeHead(502).end());req.pipe(upstream);
});
proxy.listen(port,'127.0.0.1');process.on('exit',()=>children.forEach(p=>p.kill()));