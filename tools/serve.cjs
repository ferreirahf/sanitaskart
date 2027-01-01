// Local preview only. Expose just the files at the top of the project, and only web file types.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const dir = path.join(__dirname, '..');
const types = {html:'text/html; charset=utf-8',js:'text/javascript; charset=utf-8',css:'text/css; charset=utf-8',webmanifest:'application/manifest+json',mp3:'audio/mpeg',wav:'audio/wav',png:'image/png'};
const port = Number(process.argv[2] || 8080);
http.createServer((req,res)=>{
  const raw = req.url.split('?')[0];
  const file = raw==='/' ? 'index.html' : raw.slice(1);
  const type = types[path.extname(file).slice(1)];
  if(!['GET','HEAD'].includes(req.method)||!/^[-a-zA-Z0-9_]+[.][a-z0-9]+$/.test(file)||!type){
    res.writeHead(404);res.end();return;
  }
  fs.readFile(path.join(dir,file),(err,data)=>{
    if(err){res.writeHead(404);res.end();return}
    res.writeHead(200,{'Content-Type':type,'Cache-Control':'no-store','Content-Length':data.length});
    res.end(req.method==='HEAD'?undefined:data);
  });
}).listen(port,'127.0.0.1',()=>console.log('Open http://127.0.0.1:'+port+'/   Ctrl+C to stop'));
