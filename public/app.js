import {orders, conditions, ratingsFor, ratingScale, makePractice, palette, codes, total, roundSize, example, colorAt, newSession, record, ratingPage, recordRating} from './study.js';

const $ = selector => document.querySelector(selector);
const page = $('main'), modal = $('dialog');
const paths = {
  clock:'M12 7v5l3 2 M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0',
  folder:'M2 7V5a2 2 0 0 1 2-2h5l3 3h8a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7z M2 10h20',
  files:'M7 16V4a2 2 0 0 1 2-2h7l5 5v9a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2Z M15 2v6h6 M3 7v13a2 2 0 0 0 2 2h11',
  lock:'M5 11h14a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-8a1 1 0 0 1 1-1Z M7.5 11V7a4.5 4.5 0 1 1 9 0v4 M12 15v2',
  shield:'M12 2 3 6v5q0 7 9 11 9-4 9-11V6L12 2z M8 12l3 3 5-6',
  delete:'M3 6h18M9 6V3h6v3M5 6l1 14q0 1 2 1h8q2 0 2-1l1-14M10 10v7m4-7v7',
  cancel:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M8 12l3 3 5-6',
  check:'M5 12l5 5L20 7', arrow:'M4 12h16m-7-7 7 7-7 7',
  back:'M20 12H4m7-7-7 7 7 7', close:'M5 5l14 14M5 19 19 5',
  download:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  post:'M5 3h14v18H5z M9 8h6M9 12h6M9 16h4',
  chart:'M4 4v16h17M9 15v-4m5 4V5m5 10V8'
};
function icon(name,size=20){
  return `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linejoin="round" stroke-linecap="round"><path d="${paths[name]}"/></svg>`;
}
const button=(id,label,style='primary')=>`<button class="${style}" id="${id}">${label}</button>`;
const bind=(id,fn)=>$('#'+id).onclick=fn;
const online=!['127.0.0.1','localhost'].includes(location.hostname) || location.port==='3000';
const collected=()=>session?.count??session?.answers.length??0;
const tokenKey='spotlight.highlights.session', openKey='spotlight.highlights.exposed';
const demo = location.hash === '#preview' || new URLSearchParams(location.search).has('preview');
let practice, session, token = demo ? null : localStorage.getItem(tokenKey);
let live=null, busy=false, adminKey='', practiceNumber=0;
const goHome=()=>location.replace('/');
function header(step) {
  const steps=['คำแนะนำ','ฝึกทำ','ค้นหา','ประเมิน'];
  $('header').innerHTML=`<div class="top">
    <div class="brand"><img src="/logo.svg" width="35" alt="">Spotlight</div>
    ${step<0?'<b>ผลการทดลอง</b>':`<ol>${steps.map((label,i)=>`<li class="${i===step?'current':i<step?'done':''}" ${i===step?'aria-current="step"':''}><i>${i<step?icon('check',15):i+1}</i><span>${label}</span></li>`).join('')}</ol>`}
    ${step<0?button('exit','ออกจากหน้าผล','link'):step===0&&!demo?button('admin',icon('lock',16)+'สำหรับผู้วิจัย','link'):step===4?'':button('stop',demo?'ออกจากตัวอย่าง':'ยุติการทดลอง','link')}
  </div>`;
  if($('#admin'))bind('admin',login);
  if($('#exit'))bind('exit',()=>{adminKey='';welcome()});
  if($('#stop'))bind('stop',stop);
  document.body.classList.toggle('preview',demo);
  window.scrollTo(0,0);
}
function popup(title,body) {
  modal.innerHTML=`<h2 id="modal-title">${title}</h2>${body}`;
  modal.showModal();
}
function stop() {
  if (busy) return;
  if (demo) return goHome();
  if(live)live.interrupted=true;
  popup('ต้องการยุติการทดลองหรือไม่',`<p>คุณสามารถทำต่อหรือถอนตัวได้ หากถอนตัว ระบบจะลบคำตอบของคุณออกจากฐานข้อมูลการวิจัย</p>
    <div class="actions">${button('stay','ทำต่อ','secondary')}${button('withdraw','ถอนตัว','red')}</div>`);
  bind('stay',()=>modal.close());
  bind('withdraw',()=>{
    modal.close();
    if (!session) return goHome();
    commit({type:'withdraw'},()=>{clearSession(); goHome()});
  });
}
function clearSession(){
  if (demo) return;
  localStorage.removeItem(tokenKey);
  localStorage.removeItem(openKey);
}
async function api(path,data,asText=false){
  const url=online?'/api/study?route='+path:'/'+path;
  const response=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
  if (!response.ok) {
    const err=new Error((await response.json()).error);
    err.status=response.status;
    throw err;
  }
  return asText ? response.text() : response.json();
}
async function commit(action,after){
  if (busy) return;
  busy=true;
  try {
    if(demo){
      if(action) record(session,action);
      else session=newSession('Preview',orders[0]);
    } else {
      if (!token) {
        token=crypto.randomUUID();
        localStorage.setItem(tokenKey,token);
      }
      session=await api(action?'save':'start',{token,action,consent:true});
    }
  } catch(e) {
    busy=false;
    popup('บันทึกข้อมูลไม่สำเร็จ',`<p id="reason"></p>${button('retry',e.status===409?'โหลดหน้าใหม่':'ลองอีกครั้ง')}`);
    $('#reason').textContent=e.status?e.message:'โปรดตรวจสอบการเชื่อมต่ออินเทอร์เน็ต ระบบยังไม่ได้บันทึกคำตอบของคุณ';
    modal.oncancel=ev=>ev.preventDefault();
    bind('retry',()=>{modal.oncancel=null;modal.close();e.status===409?location.reload():commit(action,after)});
    return;
  }
  busy=false;
  after();
}
const glyphs={
  Edit:'M4 16 16 4l4 4L8 20l-5 1z M14 6l4 4',
  Move:'M3 12h18M12 3v18M6 9l-3 3 3 3M18 9l3 3-3 3M9 6l3-3 3 3M9 18l3 3 3-3',
  Copy:'M9 9h12v12H9z M15 5V3H3v12h2',
  Save:'M3 3h14l4 4v14H3z M8 3v6h8V3M8 21v-7h8v7',
  Print:'M6 17H3V9h18v8h-3 M7 6V3h10v3M7 14h10v7H7z M17 11h1',
  Share:'M9 11l6-4M9 13l6 4M9 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0 M21 5a3 3 0 1 1-6 0 3 3 0 0 1 6 0 M21 19a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
  Paste:'M8 5H5v16h14V5h-3M9 3h6v4H9zM9 12h6M9 16h4',
  Email:'M3 5h18v14H3z M3 6l9 7 9-7',
  Upload:'M12 16V3M7 8l5-5 5 5M3 15v6h18v-6',
  Export:'M13 3h8v8M11 13 21 3M9 5H4v15h15v-5',
  Rename:'M3 6v4m0-4h12v4M9 6v13M6 19h6M17 3h5m-5 18h5M19.5 3v18',
  Search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6',
  Archive:'M3 4h18v5H3z M5 9v11h14V9M10 13h4',
  Restore:'M3 4v6h6 M3 10a9 9 0 1 1 1 7 M12 7v5l3 2',
  Download:paths.download,
  Settings:'M3 6h9m4 0h5M3 12h3m4 0h11M3 18h10m4 0h4 M16 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0 M10 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0 M17 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
  grid:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  pointer:'M4 3l6 17 3-7 7-3zM14 14l6 6',
  focus:'M3 8V4h5m8 0h5v4M3 16v4h5m8 0h5v-4 M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
  stack:'M12 3 2 8l10 5 10-5zM2 12l10 5 10-5M2 16l10 5 10-5'
};
Object.assign(paths,glyphs);
function paint(key){
  if(key==='practice')return '#8175ba';
  const css='oklch(68% 0.115 '+palette[key].hue+')';
  return CSS.supports('color',css)?css:palette[key].hex;
}
function welcome(){
  header(0);
  page.innerHTML=`<section class="card welcome">
    <div class="hero">
      <div class="intro">
        <h1>การทดลองค้นหาปุ่ม</h1>
        <p>คุณหาปุ่มที่กำหนดในตารางได้เร็วแค่ไหน ลองฝึก 5 ข้อก่อนเริ่มการทดลองจริง</p>
        <div class="facts"><span>${icon('clock')}5–10 นาที</span><span>${icon('stack')}4 รอบ</span><span>${icon('grid')}${total} ข้อ</span></div>
      </div>
      <img src="/grid.svg" alt="">
    </div>
    <div class="guide">
      <h2>วิธีทำการทดลอง</h2>
      <div class="steps">
        <div><i>${icon('post',22)}</i><h3>อ่านโจทย์</h3><p>แต่ละข้อจะบอกชื่อปุ่มที่ต้องหา เช่น <b lang="en">Export</b> หรือ <b lang="en">Print</b></p></div>
        <div><i>${icon('focus',22)}</i><h3>เริ่มจากกลางจอ</h3><p>คลิก <b>เริ่ม</b> ตรงกลางหน้าจอเพื่อดูตารางปุ่ม</p></div>
        <div><i>${icon('pointer',22)}</i><h3>เลือกปุ่มให้ตรงกับโจทย์</h3><p>คลิกปุ่มที่มีชื่อตรงกับโจทย์ให้เร็วและแม่นยำที่สุด</p></div>
      </div>
    </div>
    ${online&&!demo?'<p class="remote-guide">โปรดใช้คอมพิวเตอร์ตั้งโต๊ะหรือโน้ตบุ๊ก เปิดแท็บนี้ไว้ และใช้เมาส์หรือแทร็กแพดเดิมตลอดการทดลอง เบราว์เซอร์จะเก็บรหัสไว้เพื่อให้คุณกลับมาทำต่อได้</p>':''}
    <div class="consent">
      <label><input type="checkbox" id="agree"><span><b>${demo?'ฉันพร้อมลองทำตัวอย่าง':'ฉันยินยอมเข้าร่วมการวิจัยนี้'}</b>
      <small>${demo?'ระบบจะไม่บันทึกคำตอบในโหมดตัวอย่าง':online?'ระบบจะบันทึกปุ่มที่คุณเลือก เวลาที่ใช้ ขนาดหน้าต่าง วิธีป้อนข้อมูล และคะแนนประเมินลงในฐานข้อมูล Supabase โดยใช้รหัสผู้เข้าร่วมแทนชื่อ คุณหยุดได้ทุกเมื่อ':'ระบบจะบันทึกการคลิก เวลาที่ใช้ ขนาดหน้าต่าง วิธีป้อนข้อมูล และคะแนนประเมินไว้ในเครื่องนี้โดยไม่เก็บชื่อ คุณหยุดได้ทุกเมื่อ'}</small></span></label>
      ${button('practice','เริ่มฝึกทำ '+icon('arrow'))}
    </div>
  </section>${demo?`<div class="compare-link">
    ${button('compare',icon('grid',17)+' เปรียบเทียบทั้ง 5 รูปแบบ','link')}
    ${button('skipSurvey',icon('post',17)+' ข้ามไปที่แบบประเมิน','secondary')}
  </div>`:''}`;
  if(demo){
    bind('compare',compare);
    bind('skipSurvey',()=>survey({order:orders[0],feedback:{},status:'active'}));
  }
  $('#agree').onchange=()=>$('#agree').setCustomValidity('');
  bind('practice',()=>{
    if(!$('#agree').checked){
      $('#agree').setCustomValidity('โปรดทำเครื่องหมายในช่องนี้เพื่อดำเนินการต่อ');
      return $('#agree').reportValidity();
    }
    practiceNumber=0;
    practice=makePractice();
    trial(true);
  });
}
function compare(){
  if(!demo)return;
  header(0);
  const layout=makePractice()[0];
  const foil=layout.buttons[(layout.slot+6)%16];
  page.innerHTML=`<section class="work comparison">
    <div class="spread"><h2>เปรียบเทียบรูปแบบ</h2>${button('back',icon('back',16)+' กลับไปดูตัวอย่าง','link')}</div>
    <div class="picker">${codes.map(id=>{
      const c=conditions[id];
      return button('show'+id,'<span class="swatch" style="background:'+paint(c.strength)+'"></span>'+c.label,'secondary');
    }).join('')}</div>
    <div class="card board"><h1>ค้นหาปุ่ม <b lang="en">“${layout.target}”</b></h1>
      <div class="arena"><div class="tiles" id="comparison"></div></div>
      <div id="hint" role="status"></div>
    </div><p class="note">ตัวอย่างนี้ไม่จับเวลา ปุ่มที่ต้องหาและตำแหน่งของทุกปุ่มจะคงเดิม</p></section>`;
  const render=condition=>{
    const t=example(condition,layout.buttons,layout.target,foil);
    const c=conditions[condition];
    $('#comparison').innerHTML=grid(t,true);
    $('#hint').textContent=t.highlight===null?'รูปแบบอ้างอิง · พื้นหลังของทุกไอคอนมีสีเดียวกัน':
      'เฉดสีต่างกัน '+(palette[c.strength].hue-palette.base.hue)+'° · เน้นปุ่ม '+t.buttons[t.highlight]+
      (t.highlight===t.slot?' ซึ่งเป็นปุ่มที่ต้องหา':' แทนปุ่ม '+t.target);
    for(const k in conditions)$('#show'+k).setAttribute('aria-pressed',String(k===condition));
  };
  for(const k in conditions)bind('show'+k,()=>render(k));
  bind('back',welcome);
  render('A');
}
function grid(t,sample=false){
  return t.buttons.map((name,i)=>{
    const color=paint(colorAt(t,i));
    const inside=`<i style="background:${color}">${icon(name,22)}</i>${name}`;
    return sample?`<div class="tile" lang="en">${inside}</div>`:`<button class="tile" lang="en" data-slot="${i}">${inside}</button>`;
  }).join('');
}
function flag(){ if(live) live.interrupted=true; }
window.addEventListener('blur',flag);
window.addEventListener('resize',flag);
document.addEventListener('visibilitychange',flag);
function trial(training=false) {
  const n=training?practiceNumber:collected();
  const t=training?practice[n]:(session.task??session.plan[n]);
  const taskCount=training?practice.length:total;
  header(training?1:2);
  page.innerHTML=`<section class="work">
    <div class="progress"><strong>${training?'ฝึกทำ':'รอบที่ '+(1+Math.floor(n/roundSize))+' จาก 4'}</strong>
    <progress value="${n}" max="${taskCount}" aria-label="จำนวนข้อที่ทำแล้ว"></progress><span>ข้อที่ ${n+1} จาก ${taskCount}</span></div>
    <div class="card board">
      <h1>ค้นหาปุ่ม <b lang="en">“${t.target}”</b></h1>
      <div class="arena">
        <div id="tiles" class="tiles" hidden>${grid(t)}</div>
        <div id="gate"><button id="reveal" class="primary">เริ่ม</button></div>
      </div>
      <div id="hint" role="status">คลิก “เริ่ม” เพื่อดูตารางปุ่ม</div>
    </div>
    ${training?'<p class="note">ช่วงฝึกทำ · ระบบจะไม่บันทึกคำตอบในช่วงนี้</p>':''}
  </section>`;
  const tiles=$('#tiles'),gate=$('#gate'),hint=$('#hint');
  const marker=token+'/'+n;
  bind('reveal',event=>{
    if(busy || live || gate.hidden)return;
    const keyboard=event.detail===0;
    const input=keyboard?'keyboard':['touch','pen','mouse'].includes(event.pointerType)?event.pointerType:'other';
    const rect=gate.getBoundingClientRect();
    const x=keyboard?rect.left+rect.width/2:event.clientX;
    const y=keyboard?rect.top+rect.height/2:event.clientY;
    const repeated=!demo&&!training&&localStorage.getItem(openKey)===marker;
    if(!demo&&!training)localStorage.setItem(openKey,marker);
    const state={type:'answer',index:n,events:[],interrupted:repeated||document.hidden,
      width:innerWidth,height:innerHeight,input,distance:0};
    live=state;
    let start;
    tiles.onclick=e=>{
      const item=e.target.closest('button[data-slot]');
      if(live!==state || !item || !start)return;
      const ms=Math.round(performance.now()-start);
      const slot=Number(item.dataset.slot);
      state.events.push([slot,ms]);
      if(slot!==t.slot){
        hint.textContent='ลองอีกครั้ง ค้นหาปุ่ม “'+t.target+'”';
        return;
      }
      live=null;
      tiles.hidden=true;
      tiles.onclick=null;
      if(training){
        hint.textContent='ถูกต้อง! คุณพบปุ่ม “'+t.target+'”';
        gate.innerHTML=button('again',practiceNumber===4?'จบการฝึก':'ข้อถัดไป '+icon('arrow'));
        gate.hidden=false;
        bind('again',()=>++practiceNumber<5?trial(true):interlude(true));
      }else{
        hint.textContent='กำลังบันทึก…';
        commit(state,advance);
      }
    };
    requestAnimationFrame(()=>{
      if(live!==state)return;
      gate.hidden=true;
      tiles.hidden=false;
      hint.textContent='เลือกปุ่มที่ตรงกับโจทย์';
      const target=tiles.children[t.slot].getBoundingClientRect();
      state.distance=Math.round(Math.hypot(target.left+target.width/2-x,target.top+target.height/2-y));
      start=performance.now();
    });
  });
}
function advance(){
  if(session.status==='complete')return finish();
  if(session.status==='withdrawn'){clearSession();return goHome()}
  if(collected()===total)return survey();
  if(collected()%roundSize===0)return interlude();
  trial();
}
function interlude(ready=false,resume=false){
  header(2);
  const n=collected();
  const title=ready?'ฝึกครบแล้ว':resume?'ยินดีต้อนรับกลับมา':'จบรอบที่ '+n/roundSize;
  const desc=ready?'การทดลองมี 4 รอบ รอบละ 10 ข้อ คุณพักระหว่างรอบได้ตามต้องการ':
    resume?`คุณทำไปแล้ว ${n} จาก ${total} ข้อ ทำต่อจากจุดที่บันทึกไว้ล่าสุดได้เลย`:
    `คุณทำไปแล้ว ${n} จาก ${total} ข้อ พักสักครู่แล้วเริ่มรอบต่อไปเมื่อพร้อม`;
  page.innerHTML=`<section class="card center">
    <i>${icon(ready?'check':resume?'Restore':'stack',32)}</i>
    <h1>${title}</h1><p>${desc}</p>
    <div class="dots">${[0,1,2,3].map(i=>'<span class="'+(i<n/roundSize?'filled':'')+'"></span>').join('')}</div>
    ${button('next',(ready?'เริ่มการทดลอง':resume?'ทำต่อจากเดิม':'เริ่มรอบที่ '+(n/roundSize+1))+' '+icon('arrow'))}
  </section>`;
  bind('next',()=>{
    if(ready)commit(null,()=>trial());
    else if(n===total)survey();
    else trial();
  });
}
function survey(previewOnly){
  header(3);
  const ratings=ratingsFor((previewOnly??session).version);
  const {step,condition,scores:saved}=previewOnly?ratingPage(previewOnly):session.questionnaire??ratingPage(session);
  const sample=example(condition);
  page.innerHTML=`<section class="card survey">
    <div><small>รูปแบบที่ ${step+1} จาก ${codes.length}</small><h1>ประเมินรูปแบบนี้</h1>
    <p>ลองนึกว่าคุณกำลังหาปุ่ม <b lang="en">Export</b> ในตัวอย่างนี้</p>
    <div class="tiles sample">${grid(sample,true)}</div></div>
    <form><p>ให้คะแนนแต่ละข้อจาก 1 ถึง ${ratingScale.at(-1)} คุณข้ามข้อใดก็ได้</p>
    ${Object.entries(ratings).map(([key,text])=>`<fieldset><legend>${text}</legend><div class="scale">
      ${ratingScale.map(i=>`<label><input type="radio" value="${i}" name="${key}" ${saved[key]===i?'checked':''} aria-label="${i}${i===1?', ไม่เลย':i===ratingScale.at(-1)?', มากที่สุด':''}"><span>${i}</span></label>`).join('')}
    </div><div class="spread endpoints"><span>ไม่เลย</span><span>มากที่สุด</span></div></fieldset>`).join('')}
    <div class="actions">
      ${step>0?`<button type="button" id="surveyBack" class="secondary">${icon('back',17)} ย้อนกลับ</button>`:''}
      ${button('rate',step===codes.length-1?'จบการทดลอง':'รูปแบบถัดไป '+icon('arrow'))}
    </div>
    </form></section>`;
  const form=$('.survey form');
  function navigate(direction){
    if(busy)return;
    const values=new FormData(form);
    const scores=Object.fromEntries(Object.keys(ratings).map(key=>[key,Number(values.get(key))||null]));
    const action={type:'rate',condition,scores,direction};
    if(previewOnly){
      recordRating(previewOnly,action);
      return previewOnly.status==='complete'?finish():survey(previewOnly);
    }
    for(const control of form.elements)control.disabled=true;
    commit(action,advance);
  }
  if(step>0)bind('surveyBack',()=>navigate('back'));
  form.onsubmit=e=>{e.preventDefault();navigate('next')};
}
function finish(){
  clearSession();
  header(4);
  page.innerHTML=`<section class="card center end">
    <i>${icon('check',32)}</i>
    <h1>${demo?'จบการดูตัวอย่าง':'ขอบคุณที่เข้าร่วมการวิจัย'}</h1>
    <p>${demo?'ระบบไม่ได้บันทึกข้อมูลจากการดูตัวอย่างนี้':online?'ระบบบันทึกคำตอบทั้ง 40 ข้อและผลการประเมินของคุณลงในฐานข้อมูลการวิจัยแล้ว':'ระบบบันทึกคำตอบทั้ง 40 ข้อและผลการประเมินของคุณไว้ในเครื่องนี้แล้ว'}</p>
    <div class="debrief"><h2>เราศึกษาอะไรในการทดลองนี้</h2>
    <p>ในบางข้อ เราใช้สีเน้นปุ่มที่คุณต้องหา บางข้อเราเน้นปุ่มอื่น และบางข้อเราใช้สีเดียวกันทุกปุ่ม เราปรับความต่างของเฉดสีเพื่อดูว่าเมื่อใดสีช่วยให้คุณหาปุ่มได้เร็วขึ้น และเมื่อใดสีรบกวนการค้นหา เราอธิบายเรื่องนี้หลังจบการทดลองเพื่อไม่ให้มีผลต่อวิธีที่คุณใช้ค้นหาปุ่ม</p></div>
    ${button('next','กลับหน้าแรก')}</section>`;
  session=null;
  bind('next',goHome);
}
function login(){
  popup('เข้าสู่ระบบสำหรับผู้วิจัย',`<form novalidate><p>${online?'กรอกรหัสผู้วิจัยของการทดลองนี้':'กรอกรหัสจากไฟล์ <b>data/researcher-code.txt</b> ในเครื่องนี้'}</p>
    <input type="password" required aria-label="รหัสผู้วิจัย" autocomplete="off" placeholder="รหัสผู้วิจัย">
    <p role="alert"></p><div class="actions"><button type="button" id="close" class="secondary">ยกเลิก</button>${button('open','ดูผลการทดลอง')}</div></form>`);
  bind('close',()=>modal.close());
  $('dialog form').onsubmit=async e=>{
    e.preventDefault();
    const key=$('dialog input').value.trim();
    if(!key){$('dialog [role=alert]').textContent='โปรดกรอกรหัสผู้วิจัย';return}
    try {
      const data=await api('results',{key});
      if (!modal.open)return;
      modal.close();
      modal.innerHTML='';
      adminKey=key;
      dashboard(data);
    } catch(e){$('dialog [role=alert]').textContent=e.status?e.message:'โปรดตรวจสอบการเชื่อมต่ออินเทอร์เน็ต'}
  };
}
const escapeText=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;')
  .replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
function renderQuestionnaire(panel,{items,responses,ratingMax,count}){
  const filter=panel.querySelector('#ratingCondition');
  const display=value=>value===''?'—':escapeText(value);
  const decimal=value=>Number.isFinite(value)?value.toFixed(2):'—';
  panel.querySelector('.ratings-summary').innerHTML=`<p>ผู้ทำครบ ${count} คน · มาตราส่วน 1–${ratingMax} · แสดงค่าเฉลี่ย (SD) และจำนวนคำตอบ</p>
    <div class="scroll"><table><thead><tr><th scope="col">คำถาม</th>${codes.map(c=>`<th scope="col">${c}</th>`).join('')}</tr></thead><tbody>
    ${items.map(item=>`<tr><th scope="row">${escapeText(item.label)}</th>${codes.map(c=>{
      const score=item.byCondition[c];
      return `<td><strong>${decimal(score.mean)}</strong> (${decimal(score.sd)})<small>${score.count} คำตอบ</small></td>`;
    }).join('')}</tr>`).join('')}</tbody></table></div>`;
  panel.querySelector('.rating-head').innerHTML=`<tr><th scope="col">รหัส</th>${items.map(item=>`<th scope="col">${escapeText(item.label)}</th>`).join('')}</tr>`;
  function renderResponses(){
    panel.querySelector('.rating-rows').innerHTML=responses.filter(r=>r.condition===filter.value)
      .map(r=>`<tr><th scope="row">${escapeText(r.participant)}</th>${r.scores.map(score=>`<td>${display(score)}</td>`).join('')}</tr>`).join('');
  }
  filter.onchange=renderResponses;
  renderResponses();
}
function dashboard({participants,aggregate,trialTimes=[],questionnaires=[]}){
  header(-1);
  const complete=participants.filter(p=>p.status==='complete');
  const unit=(v,s)=>v===''?'—':v+s;
  const ms=new Intl.NumberFormat('th-TH',{minimumFractionDigits:2,maximumFractionDigits:2});
  const time=v=>v===''?'—':ms.format(v);
  const change=v=>v>0?'+'+time(v):time(v);
  const conditionLabel=a=>`<span class="swatch" style="background:${paint(conditions[a.condition].strength)}"></span> ${a.condition} · ${conditions[a.condition].label}`;
  page.innerHTML=`<section class="dashboard">
    <div class="spread"><h1>ผลการทดลอง</h1><div class="actions"><a class="jump-link" href="#questionnaireResults">ผลแบบประเมิน</a>${button('refresh','โหลดข้อมูลใหม่','secondary')}${button('demo','ดูตัวอย่างการทดลอง '+icon('arrow'))}</div></div>
    <div class="stats">${[['ทำครบแล้ว',complete.length],['อยู่ระหว่างทำ',participants.length-complete.length],['จำนวนข้อที่บันทึกแล้ว',participants.reduce((sum,s)=>sum+s.count,0)]].map(([label,value])=>`<div class="card">${label}<h1>${value}</h1></div>`).join('')}</div>
    <div class="card"><h2>ผลของการเน้นปุ่มด้วยสี</h2>
      <p>คำนวณจากทุกข้อของผู้ที่ทำครบแล้ว เวลามีหน่วยเป็นมิลลิวินาที ผลต่างติดลบหมายถึงเร็วกว่า A ผลต่างเป็นบวกหมายถึงช้ากว่า A</p>
      <div class="scroll"><table class="timings"><thead><tr><th>รูปแบบ</th><th>มัธยฐานเวลา</th><th>มัธยฐานผลต่างจาก A</th><th>จำนวนคู่</th><th>จำนวนข้อ</th><th>คลิกแรกถูก</th><th>คลิกผิด</th></tr></thead>
      <tbody>${aggregate.map(a=>`<tr><td>${conditionLabel(a)}</td><td><b>${time(a.median_ms)}</b></td><td>${a.condition==='A'?'อ้างอิง':change(a.paired_change_ms)}</td><td>${a.condition==='A'?'—':a.paired_count}</td><td>${a.trials}</td><td>${unit(a.first_click_accuracy_pct,'%')}</td><td>${a.misclicks}</td></tr>`).join('')}</tbody></table></div>
      <p><b>มัธยฐานเวลา</b> คำนวณเวลามัธยฐานของแต่ละคนก่อน แล้วหามัธยฐานของคนทั้งกลุ่ม<br>
      <b>มัธยฐานผลต่างจาก A</b> เช่น สำหรับ B ให้คำนวณมัธยฐาน B ลบมัธยฐาน A ทีละคน แล้วหามัธยฐานของผลต่างเฉพาะคนที่มีเวลาครบทั้งคู่ ค่านี้จึงอาจต่างจากการลบมัธยฐานของทั้งกลุ่มสองแถว</p>
      <details class="pooled"><summary>ดูค่าเฉลี่ยและมัธยฐานเมื่อรวมเวลาทุกข้อ</summary>
        <div class="scroll"><table class="timings"><thead><tr><th>รูปแบบ</th><th>ผู้ที่มีข้อมูลเวลา</th><th>ข้อที่ใช้คำนวณ</th><th>ในจำนวนนี้มีการขัดจังหวะ</th><th>มัธยฐาน (ms)</th><th>ค่าเฉลี่ย (ms)</th></tr></thead>
        <tbody>${aggregate.map(a=>`<tr><td>${conditionLabel(a)}</td><td>${a.median_count}</td><td>${a.valid_times}</td><td>${a.interrupted_count}</td><td>${time(a.pooled_median_ms)}</td><td>${time(a.mean_ms)}</td></tr>`).join('')}</tbody></table></div>
      </details>
      <div class="lures">${aggregate.filter(a=>conditions[a.condition].relevance==='irrelevant').map(a=>`<div><b>เฉดสีต่างกัน${conditions[a.condition].strength==='low'?'น้อย':'มาก'}</b> · คลิกปุ่มลวงเป็นปุ่มแรก <strong>${unit(a.distractor_first_pct,'%')}</strong></div>`).join('')}</div>
    </div>
    <section class="card chart-panel">
      <div class="spread"><h2>เวลาค้นหารายบุคคล</h2>
        ${complete.length?`<div class="actions"><label class="export-language">มุมมอง<select id="chartView"><option value="all">รวมทุกคน</option><option value="panels">แยกกราฟรายคน</option>${trialTimes.length?'<option value="trials">เวลารายข้อ</option>':''}</select></label>
        ${button('saveChart',icon('download')+'บันทึกกราฟ (PNG)','secondary')}</div>`:''}
      </div>
      ${complete.length?`<p id="medianChartCaption">แต่ละจุดแสดงเวลามัธยฐานของผู้เข้าร่วมหนึ่งคนในรูปแบบนั้น เลือก “เวลารายข้อ” เพื่อดูเวลาที่บันทึกจริงของแต่ละข้อ</p>
        <div id="trialChartControls" hidden><p>แต่ละจุดคือเวลาค้นหาของหนึ่งข้อ รวมทุกข้อจากผู้ที่ทำครบแล้ว</p>
          <label class="export-language">ผู้เข้าร่วม<select id="trialParticipant"><option value="">ทุกคน</option>${complete.map(p=>`<option>${escapeText(p.participant)}</option>`).join('')}</select></label>
        </div>
        <div class="scroll"><canvas id="timeChart" role="img" aria-label="เวลามัธยฐานในการค้นหาปุ่มแต่ละรูปแบบ ดูตัวเลขในตารางด้านล่าง"></canvas></div>
        <div id="chartStatus" role="status"></div>
        <details class="pooled" id="medianTable"><summary>ดูเวลามัธยฐานรายคน (มิลลิวินาที)</summary>
          <div class="scroll"><table class="timings"><thead><tr><th>รหัส</th>${codes.map(c=>`<th>${c}</th>`).join('')}</tr></thead>
          <tbody>${complete.map(p=>`<tr><td>${p.participant}</td>${codes.map(c=>`<td>${time(p.medians[c])}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
        </details>
        <div id="trialTable" hidden aria-label="เวลารายข้อ เรียงจากมากไปน้อย">
          <div class="scroll" tabindex="0"><table><caption>เวลารายข้อ เรียงจากมากไปน้อย</caption><thead><tr><th scope="col">รหัส</th><th scope="col">ข้อที่</th><th scope="col">รูปแบบ</th><th scope="col">ปุ่มเป้าหมาย</th><th scope="col">เวลา (มิลลิวินาที)</th></tr></thead><tbody></tbody></table></div>
        </div>`:'<p>กราฟจะแสดงเมื่อมีผู้ทำการทดลองครบแล้ว</p>'}
    </section>
    <section class="card ratings-panel" id="questionnaireResults">
      <div class="spread"><h2>ผลแบบประเมิน</h2>
      ${questionnaires.length>1?`<label class="export-language">รุ่นแบบประเมิน<select id="ratingStudy">${questionnaires.map((q,i)=>`<option value="${i}">${escapeText(q.study)}</option>`).join('')}</select></label>`:''}</div>
      ${questionnaires.length?`<div class="ratings-summary"></div>
      <details class="pooled"><summary>ดูคะแนนรายคน</summary>
        <label class="export-language">รูปแบบ<select id="ratingCondition">${codes.map(c=>`<option value="${c}">${c} · ${conditions[c].label}</option>`).join('')}</select></label>
        <div class="scroll"><table><thead class="rating-head"></thead><tbody class="rating-rows"></tbody></table></div>
      </details>`:'<p>ผลจะปรากฏเมื่อมีผู้ทำการทดลองครบแล้ว</p>'}
    </section>
    <div class="card"><h2>การถ่วงดุลลำดับการทดลอง</h2><p>จำนวนผู้ที่ทำครบแล้ว / จำนวนผู้ที่ได้รับแต่ละลำดับใน 5 ข้อแรก แต่ละรอบมีครบทั้ง 5 รูปแบบ รูปแบบละ 2 ข้อ</p>
    <div class="sequences">${orders.map(o=>`<div><b>${[...o].join(' ')}</b> ${complete.filter(p=>p.order===o).length} / ${participants.filter(p=>p.order===o).length}</div>`).join('')}</div></div>
    <div class="card"><div class="spread"><h2>ข้อมูลผู้เข้าร่วม</h2><div class="actions">
      <label class="export-language">ภาษาในไฟล์<select id="csvLanguage"><option value="th">ไทย</option><option value="en">อังกฤษ</option></select></label>
      ${button('trials',icon('download')+'ข้อมูลรายข้อ (CSV)','secondary')}${button('summaries',icon('download')+'ข้อมูลสรุป (CSV)','secondary')}</div></div>
      <p>ไฟล์ที่ดาวน์โหลดรวมข้อมูลของผู้ที่ยังทำไม่ครบด้วย โปรดกรองตามสถานะก่อนวิเคราะห์</p>
      ${participants.length?`<div class="scroll"><table><thead><tr><th>รหัส</th><th>เวลาเริ่ม (เวลาท้องถิ่น)</th><th>5 ข้อแรก</th><th>จำนวนข้อ</th><th>แบบประเมิน</th><th>ระดับคะแนน</th><th>สถานะ</th></tr></thead><tbody>
      ${participants.slice().reverse().map(p=>`<tr><td>${p.participant}</td><td>${new Date(p.started_utc).toLocaleString('th-TH')}</td><td>${p.order}</td><td>${p.count}/${total}</td><td>${p.rated}/${codes.length}</td><td>1–${p.rating_max}</td><td>${p.status==='complete'?'ทำครบแล้ว':'อยู่ระหว่างทำ'}</td></tr>`).join('')}</tbody></table></div>`:'<div class="empty">ยังไม่มีผู้เข้าร่วม คุณลองดูตัวอย่างการทดลองได้โดยไม่บันทึกข้อมูล</div>'}
    </div><p role="alert"></p>
  </section>`;
  if(complete.length){
    const panel=$('.chart-panel');
    panel.querySelector('#saveChart').disabled=true;
    import('./timing-chart.js').then(({mountChart})=>{
      if(panel.isConnected)mountChart(panel,complete,aggregate,trialTimes);
    }).catch(()=>{panel.querySelector('#chartStatus').textContent='โหลดกราฟไม่สำเร็จ โปรดโหลดข้อมูลใหม่'});
  }
  if(questionnaires.length){
    const panel=$('#questionnaireResults');
    const select=$('#ratingStudy');
    renderQuestionnaire(panel,questionnaires[0]);
    if(select)select.onchange=()=>renderQuestionnaire(panel,questionnaires[Number(select.value)]);
  }
  bind('demo',()=>location.assign('/?preview'));
  bind('refresh',async()=>{
    try{dashboard(await api('results',{key:adminKey}))}
    catch{$('[role=alert]').textContent='โหลดข้อมูลใหม่ไม่สำเร็จ โปรดตรวจสอบการเชื่อมต่อกับเซิร์ฟเวอร์'}
  });
  for(const name of ['trials','summaries']){
    $('#'+name).disabled=!participants.length;
    bind(name,async()=>{
      try{
        const language=$('#csvLanguage').value;
        const data=await api(name,{key:adminKey,language},true);
        const link=document.createElement('a');
        link.href=URL.createObjectURL(new Blob([data],{type:'text/csv;charset=utf-8'}));
        const title=language==='th'?(name==='trials'?'ข้อมูลรายข้อ':'ข้อมูลสรุป'):name;
        link.download='spotlight-highlights-'+title+'-'+new Date().toISOString().slice(0,10)+'.csv';
        link.click();
        setTimeout(()=>URL.revokeObjectURL(link.href),10000);
      } catch{$('[role=alert]').textContent='ดาวน์โหลดข้อมูลไม่สำเร็จ โปรดตรวจสอบการเชื่อมต่อกับเซิร์ฟเวอร์'}
    });
  }
}
async function boot(){
  if(online&&!demo&&!token){
    page.innerHTML='<section class="card center" role="status">กำลังเชื่อมต่อกับ Spotlight…</section>';
    try{
      if(!(await api('ready',{})).ready)throw Error();
    }catch{
      page.innerHTML='<section class="card center" role="alert"><h1>ยังไม่สามารถเริ่มการทดลองได้</h1><p>เชื่อมต่อกับฐานข้อมูลการวิจัยไม่ได้ โปรดลองอีกครั้งในภายหลัง</p>'+button('reload','ลองอีกครั้ง')+'</section>';
      bind('reload',()=>location.reload());
      return;
    }
  }
  if(!token)return welcome();
  try{
    session=await api('resume',{token});
    if (session.status==='active')return interlude(false,true);
    advance();
  }catch(e){
    if(e.status===404){clearSession();return welcome()}
    page.innerHTML='<section class="card center"><p>โหลดข้อมูลการทดลองของคุณไม่ได้ โปรดตรวจสอบการเชื่อมต่อแล้วลองอีกครั้ง</p>'+button('reload','ลองอีกครั้ง')+'</section>';
    bind('reload',()=>location.reload());
  }
}
boot();

