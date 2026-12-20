import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, readFileSync, existsSync, writeFileSync } from 'node:fs';
import { randomBytes, createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { allocate, newSession, record } from './public/study.js';
import { report, csv } from './results.js';

const files = {
  '/': 'text/html; charset=utf-8', '/style.css': 'text/css', '/app.js': 'text/javascript',
  '/study.js': 'text/javascript', '/timing-chart.js': 'text/javascript',
  '/grid.svg': 'image/svg+xml', '/logo.svg': 'image/svg+xml',
  '/dm-sans-latin-wght-normal.woff2': 'font/woff2',
  '/noto-sans-thai-thai-wght-normal.woff2': 'font/woff2'
};
const hash = value => createHash('sha256').update(value).digest('hex');
export function buildServer(dbPath, admin) {
  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; CREATE TABLE IF NOT EXISTS sessions (id INTEGER PRIMARY KEY, token TEXT UNIQUE, state TEXT, last TEXT)');
  const get = db.prepare('SELECT * FROM sessions WHERE token = ?');
  const all = () => db.prepare('SELECT state FROM sessions ORDER BY id').all()
    .map(row => JSON.parse(row.state)).filter(s => s.status !== 'withdrawn');
  const server = createServer(async (req,res) => {
    res.setHeader('Cache-Control','no-store');
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Content-Security-Policy', "default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
    const send = (body,status=200,type='application/json') => {
      res.writeHead(status,{'Content-Type':type});
      res.end(type === 'application/json' ? JSON.stringify(body) : body);
    };
    try {
      if (!['localhost:' + server.address().port,'127.0.0.1:' + server.address().port].includes(req.headers.host) ||
          (req.headers.origin && req.headers.origin !== 'http://' + req.headers.host)) return send({error:'ใช้งานได้จากเครื่องนี้เท่านั้น'},403);
      const path = req.url.split('?')[0];
      if (req.method === 'GET' && Object.hasOwn(files, path)) {
        const file = path === '/' ? '/index.html' : path;
        return send(readFileSync(new URL('./public'+file, import.meta.url)),200,files[path]);
      }
      if (req.method !== 'POST' || req.headers['content-type'] !== 'application/json') return send({error:'ไม่พบหน้าที่ขอ'},404);
      let raw = '';
      for await (const chunk of req) {
        raw += chunk;
        if (raw.length > 65536) return send({error:'ข้อมูลที่ส่งมีขนาดใหญ่เกินไป'},413);
      }
      const body = JSON.parse(raw);
      if (['/results','/summaries','/trials'].includes(path)) {
        if (!admin || body.key !== admin) return send({error:'โปรดตรวจสอบรหัสผู้วิจัยแล้วลองอีกครั้ง'},403);
        const data = report(all());
        if (path === '/results') return send({ participants:data.participants, aggregate:data.aggregate });
        return send(csv(data[path.slice(1)],body.language),200,'text/csv; charset=utf-8');
      }
      if (typeof body.token !== 'string' || !/^[a-f0-9-]{36}$/.test(body.token)) return send({error:'รหัสการทดลองไม่ถูกต้อง'},400);
      const token = hash(body.token);
      const row = get.get(token);
      if (path === '/start' && !row && body.consent === true) {
        const {cohort,order,template} = allocate(all());
        const id = db.prepare('SELECT coalesce(max(id),0)+1 AS next FROM sessions').get().next;
        const s = newSession('H'+String(id).padStart(3,'0'),order,template,cohort);
        db.prepare('INSERT INTO sessions VALUES (?,?,?,?)').run(id,token,JSON.stringify(s),'');
        return send(s);
      }
      if (!row) return send({error:'ไม่พบข้อมูลการทดลองนี้'},404);
      const s = JSON.parse(row.state);
      if (path === '/save') {
        const digest = hash(JSON.stringify(body.action ?? {}));
        if (digest !== row.last) {
          try { record(s,body.action); }
          catch { return send({error:'ข้อมูลการทดลองมีการเปลี่ยนแปลง โปรดโหลดหน้าใหม่เพื่อทำต่อจากจุดที่บันทึกไว้ล่าสุด'},409); }
          db.prepare('UPDATE sessions SET state=?,last=? WHERE id=?').run(JSON.stringify(s),digest,row.id);
        }
      } else if (!['/start','/resume'].includes(path)) return send({error:'ไม่พบหน้าที่ขอ'},404);
      send(s);
    } catch (e) {
      if (e instanceof SyntaxError) return send({error:'ข้อมูลไม่ถูกต้อง'},400);
      console.error(e.message);
      send({error:'บันทึกข้อมูลไม่ได้ โปรดตรวจสอบเซิร์ฟเวอร์ในเครื่องนี้'},500);
    }
  });
  server.on('close',() => db.close());
  return server;
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const dir = fileURLToPath(new URL('./data/', import.meta.url));
  mkdirSync(dir,{recursive:true});
  const keyPath = dir + 'researcher-code.txt';
  if (!existsSync(keyPath)) writeFileSync(keyPath,randomBytes(6).toString('hex')+'\n',{flag:'wx'});
  const key = readFileSync(keyPath,'utf8').trim();
  const port = Number(process.env.PORT || 4175);
  const url = 'http://127.0.0.1:'+port+'/';
  const launch = process.argv.includes('--open') && process.platform === 'win32';
  function openBrowser() {
    spawn('explorer.exe',[url],{windowsHide:true,stdio:'ignore'})
      .on('error',()=>console.log('เปิด '+url+' ในเบราว์เซอร์')).unref();
  }
  buildServer(dir+'highlights.sqlite',key).listen(port,'127.0.0.1',() => {
    console.log('เปิดใช้งาน Spotlight ที่ '+url);
    console.log('รหัสผู้วิจัยอยู่ในไฟล์ '+keyPath);
    console.log('โปรดเปิดหน้าต่างนี้ไว้ตลอดการทดลอง');
    if (launch) openBrowser();
  }).on('error',async err=>{
    if(launch && err.code==='EADDRINUSE'){
      try {
        const res=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(2000)});
        if(res.ok && (await res.text()).includes('<title>Spotlight · การทดลองค้นหาปุ่ม</title>')) return openBrowser();
      } catch {}
    }
    console.error('เปิด Spotlight ไม่ได้ โปรดตรวจสอบว่ามีเซิร์ฟเวอร์อื่นใช้พอร์ต '+port+' อยู่หรือไม่',err.message);
    process.exitCode=1;
  });
}

