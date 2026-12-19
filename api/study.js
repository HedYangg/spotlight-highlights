import pg from 'pg';
import { readFileSync } from 'node:fs';
import { createService } from '../lib/remote.js';

function openPool(){
  // Use the integration's pooled connection. No database keys in the client.
  const url=new URL(process.env.POSTGRES_URL || process.env.DATABASE_URL);
  if(!['postgres:','postgresql:'].includes(url.protocol))throw Error('Missing PostgreSQL connection.');
  url.search='';
  // Supabase's shared pooler uses its own CA. Keep hostname verification on.
  const ssl={rejectUnauthorized:true};
  if(url.hostname.endsWith('.supabase.com') || url.hostname.endsWith('.supabase.co')){
    ssl.ca=readFileSync(new URL('../lib/supabase-ca.crt',import.meta.url),'utf8');
  }
  const pool=new pg.Pool({
    connectionString:url.href,ssl,
    max:3,connectionTimeoutMillis:10000,idleTimeoutMillis:5000,allowExitOnIdle:true
  });
  pool.on('error',()=>console.warn('Database connection closed unexpectedly.'));
  return pool;
}
const handle=createService(openPool,process.env.SPOTLIGHT_RESEARCHER_CODE?.trim());
export default async function handler(req,res){
  res.setHeader('Cache-Control','private, no-store');
  res.setHeader('X-Content-Type-Options','nosniff');
  const reject=(status,error)=>res.status(status).json({error});
  if(req.method!=='POST')return reject(405,'โปรดส่งคำขอด้วยวิธี POST');
  if(req.headers.origin && req.headers.origin!=='https://'+req.headers.host &&
    !(process.env.VERCEL_ENV==='development' && req.headers.origin==='http://'+req.headers.host))
    return reject(403,'โปรดเข้าร่วมผ่านเว็บไซต์การทดลอง');
  if(req.headers['content-type']?.split(';')[0]!=='application/json')return reject(415,'โปรดส่งข้อมูลในรูปแบบ JSON');
  try{
    if(!req.body||Buffer.byteLength(JSON.stringify(req.body))>65536)return reject(400,'คำขอไม่ถูกต้อง');
    const {status,body,type}=await handle(req.query.route,req.body);
    if(type==='application/json')return res.status(status).json(body);
    res.setHeader('Content-Type',type);
    return res.status(status).send(body);
  }catch(e){
    console.error('Spotlight database request failed',String(e.code||'unavailable').slice(0,30));
    return reject(503,'ฐานข้อมูลการวิจัยไม่พร้อมใช้งานชั่วคราว โปรดลองอีกครั้ง');
  }
}
