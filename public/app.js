import {orders, conditions, ratings, ratingScale, makePractice, palette, codes, total, roundSize, example, colorAt, newSession, record} from './study.js';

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
  const steps=['Welcome','Practice','Search','Feedback'];
  $('header').innerHTML=`<div class="top">
    <div class="brand"><img src="/logo.svg" width="35" alt="">Spotlight</div>
    ${step<0?'<b>Research dashboard</b>':`<ol>${steps.map((label,i)=>`<li class="${i===step?'current':i<step?'done':''}" ${i===step?'aria-current="step"':''}><i>${i<step?icon('check',15):i+1}</i><span>${label}</span></li>`).join('')}</ol>`}
    ${step<0?button('exit','Exit dashboard','link'):step===0&&!demo?button('admin',icon('lock',16)+'Researcher','link'):step===4?'':button('stop',demo?'Exit preview':'End session','link')}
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
  popup('End this session?',`<p>You can return to the study or withdraw. Withdrawing removes your responses from the study database.</p>
    <div class="actions">${button('stay','Continue','secondary')}${button('withdraw','Withdraw','red')}</div>`);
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
    popup('Couldn’t save your progress',`<p id="reason"></p>${button('retry',e.status===409?'Reload':'Retry')}`);
    $('#reason').textContent=e.status?e.message:'Check your connection. Your response is waiting to be saved.';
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
        <h1>Action search study</h1>
        <p>How quickly can you find an action in a grid of buttons? Try a few practice tasks before the study begins.</p>
        <div class="facts"><span>${icon('clock')}5–10 min</span><span>${icon('stack')}4 rounds</span><span>${icon('grid')}${total} tasks</span></div>
      </div>
      <img src="/grid.svg" alt="">
    </div>
    <div class="guide">
      <h2>How it works</h2>
      <div class="steps">
        <div><i>${icon('post',22)}</i><h3>Read the prompt</h3><p>Each task names an action to find, like <b>Export</b> or <b>Print</b>.</p></div>
        <div><i>${icon('focus',22)}</i><h3>Start in the center</h3><p>Click <b>Start</b> in the middle of the screen to reveal the buttons.</p></div>
        <div><i>${icon('pointer',22)}</i><h3>Choose the action</h3><p>Click the matching button as quickly and accurately as you can.</p></div>
      </div>
    </div>
    ${online&&!demo?'<p class="remote-guide">For consistent results, use a laptop or desktop, keep this tab open and use the same mouse or trackpad throughout. Your browser stores a code to resume the study.</p>':''}
    <div class="consent">
      <label><input type="checkbox" id="agree"><span><b>${demo?'I’m ready to try the preview.':'I agree to participate in this study.'}</b>
      <small>${demo?'No responses will be saved.':online?'We send your button choices, timing, window size, input type and ratings to the study’s Supabase database under a participant code. You can stop at any time.':'Your clicks, timing, window size, input type and ratings are saved locally without your name. You can stop at any time.'}</small></span></label>
      ${button('practice','Start practice '+icon('arrow'))}
    </div>
  </section>${demo?'<div class="compare-link">'+button('compare',icon('grid',17)+' Compare the five conditions','link')+'</div>':''}`;
  if(demo)bind('compare',()=>compare());
  $('#agree').onchange=()=>$('#agree').setCustomValidity('');
  bind('practice',()=>{
    if(!$('#agree').checked){
      $('#agree').setCustomValidity('Please check this box to continue.');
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
    <div class="spread"><h2>Compare conditions</h2>${button('back',icon('back',16)+' Back to preview','link')}</div>
    <div class="picker">${codes.map(id=>{
      const c=conditions[id];
      return button('show'+id,'<span class="swatch" style="background:'+paint(c.strength)+'"></span>'+c.label,'secondary');
    }).join('')}</div>
    <div class="card board"><h1>Find <b>“${layout.target}”</b></h1>
      <div class="arena"><div class="tiles" id="comparison"></div></div>
      <div id="hint" role="status"></div>
    </div><p class="note">Untimed example · The target and button positions stay fixed.</p></section>`;
  const render=condition=>{
    const t=example(condition,layout.buttons,layout.target,foil);
    const c=conditions[condition];
    $('#comparison').innerHTML=grid(t,true);
    $('#hint').textContent=t.highlight===null?'Baseline · Every icon has the same background color.':
      (palette[c.strength].hue-palette.base.hue)+'° hue difference · '+t.buttons[t.highlight]+
      (t.highlight===t.slot?' is the highlighted target.':' is highlighted instead of '+t.target+'.');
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
    return sample?`<div class="tile">${inside}</div>`:`<button class="tile" data-slot="${i}">${inside}</button>`;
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
    <div class="progress"><strong>${training?'Practice':'Round '+(1+Math.floor(n/roundSize))+' of 4'}</strong>
    <progress value="${n}" max="${taskCount}" aria-label="Completed tasks"></progress><span>Task ${n+1} of ${taskCount}</span></div>
    <div class="card board">
      <h1>Find <b>“${t.target}”</b></h1>
      <div class="arena">
        <div id="tiles" class="tiles" hidden>${grid(t)}</div>
        <div id="gate"><button id="reveal" class="primary">Start</button></div>
      </div>
      <div id="hint" role="status">Click Start to reveal the buttons.</div>
    </div>
    ${training?'<p class="note">Practice only · These tasks won’t be saved.</p>':''}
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
        hint.textContent='Try again. Find “'+t.target+'”.';
        return;
      }
      live=null;
      tiles.hidden=true;
      tiles.onclick=null;
      if(training){
        hint.textContent='Correct! You found '+t.target+'.';
        gate.innerHTML=button('again',practiceNumber===4?'Finish practice':'Next task '+icon('arrow'));
        gate.hidden=false;
        bind('again',()=>++practiceNumber<5?trial(true):interlude(true));
      }else{
        hint.textContent='Saving…';
        commit(state,advance);
      }
    };
    requestAnimationFrame(()=>{
      if(live!==state)return;
      gate.hidden=true;
      tiles.hidden=false;
      hint.textContent='Select the matching button.';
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
  const title=ready?'Practice complete':resume?'Welcome back':'Round '+n/roundSize+' complete';
  const desc=ready?'You’ll now do four rounds of ten tasks. Take a break between rounds whenever you need one.':
    resume?`You’ve completed ${n} of ${total} tasks. Continue from your last saved step.`:
    `You’ve completed ${n} of ${total} tasks. Take a moment before starting the next round.`;
  page.innerHTML=`<section class="card center">
    <i>${icon(ready?'check':resume?'Restore':'stack',32)}</i>
    <h1>${title}</h1><p>${desc}</p>
    <div class="dots">${[0,1,2,3].map(i=>'<span class="'+(i<n/roundSize?'filled':'')+'"></span>').join('')}</div>
    ${button('next',(ready?'Begin study':resume?'Resume study':'Start round '+(n/roundSize+1))+' '+icon('arrow'))}
  </section>`;
  bind('next',()=>{
    if(ready)commit(null,()=>trial());
    else if(n===total)survey();
    else trial();
  });
}
function survey(){
  header(3);
  const step=session.rated??Object.keys(session.feedback).length;
  const condition=session.rating??session.order[step];
  const sample=example(condition);
  page.innerHTML=`<section class="card survey">
    <div><small>Design ${step+1} of ${codes.length}</small><h1>Rate this design</h1>
    <p>Imagine finding <b>Export</b> in this example.</p>
    <div class="tiles sample">${grid(sample,true)}</div></div>
    <form><p>Rate this example from 1 to ${ratingScale.at(-1)}. You can skip any question.</p>
    ${Object.entries(ratings).map(([key,text])=>`<fieldset><legend>${text}</legend><div class="scale">
      ${ratingScale.map(i=>`<label><input type="radio" value="${i}" name="${key}" aria-label="${i}${i===1?', Not at all':i===ratingScale.at(-1)?', Very much':''}"><span>${i}</span></label>`).join('')}
    </div><div class="spread endpoints"><span>Not at all</span><span>Very much</span></div></fieldset>`).join('')}
    <div class="actions">${button('rate',step===codes.length-1?'Finish study':'Next design '+icon('arrow'))}</div>
    </form></section>`;
  $('form').onsubmit=e=>{
    e.preventDefault();
    const values=new FormData(e.target);
    const scores=Object.fromEntries(Object.keys(ratings).map(key=>[key,Number(values.get(key))||null]));
    commit({type:'rate',condition,scores},advance);
  };
}
function finish(){
  clearSession();
  header(4);
  page.innerHTML=`<section class="card center end">
    <i>${icon('check',32)}</i>
    <h1>${demo?'Preview complete':'Thank you!'}</h1>
    <p>${demo?'No preview data was saved.':online?'All 40 tasks and your feedback have been saved to the study database.':'All 40 tasks and your feedback have been saved locally.'}</p>
    <div class="debrief"><h2>What we were studying</h2>
    <p>Sometimes a different color drew attention to the requested action. Sometimes it marked another action, and sometimes all icons looked alike in color. We varied how much the colors differed to see when a highlight helps you find the target and when it gets in the way. We waited to explain this so it wouldn’t influence your search strategy.</p></div>
    ${button('next','Return to welcome')}</section>`;
  session=null;
  bind('next',goHome);
}
function login(){
  popup('Researcher access',`<form><p>${online?'Enter the private researcher code for this study.':'Enter the code from <b>data/researcher-code.txt</b> on this computer.'}</p>
    <input type="password" required aria-label="Researcher code" autocomplete="off" placeholder="Researcher code">
    <p role="alert"></p><div class="actions"><button type="button" id="close" class="secondary">Cancel</button>${button('open','Open dashboard')}</div></form>`);
  bind('close',()=>modal.close());
  $('dialog form').onsubmit=async e=>{
    e.preventDefault();
    const key=$('dialog input').value.trim();
    try {
      const data=await api('results',{key});
      if (!modal.open)return;
      modal.close();
      modal.innerHTML='';
      adminKey=key;
      dashboard(data);
    } catch(e){$('dialog [role=alert]').textContent=e.status?e.message:'Check your connection.'}
  };
}
function dashboard({participants,aggregate}){
  header(-1);
  const complete=participants.filter(p=>p.status==='complete');
  const unit=(v,s)=>v===''?'—':v+s;
  page.innerHTML=`<section class="dashboard">
    <div class="spread"><h1>Study results</h1><div class="actions">${button('refresh','Refresh','secondary')}${button('demo','Preview study '+icon('arrow'))}</div></div>
    <div class="stats">${[['Completed',complete.length],['In progress',participants.length-complete.length],['Tasks saved',participants.reduce((sum,s)=>sum+s.count,0)]].map(([label,value])=>`<div class="card">${label}<h1>${value}</h1></div>`).join('')}</div>
    <div class="card"><h2>Highlight effects</h2>
      <p>Completed sessions only. Times exclude interrupted tasks. A negative change means faster searches than the baseline.</p>
      <div class="scroll"><table><thead><tr><th>Condition</th><th>Tasks</th><th>First correct</th><th>Misclicks</th><th>Median</th><th>Mean</th><th>vs baseline</th></tr></thead>
      <tbody>${aggregate.map(a=>`<tr><td><span class="swatch" style="background:${paint(conditions[a.condition].strength)}"></span> ${a.condition} · ${conditions[a.condition].label}</td><td>${a.trials}</td><td>${unit(a.first_click_accuracy_pct,'%')}</td><td>${a.misclicks}</td><td>${unit(a.median_ms,' ms')}</td><td>${unit(a.mean_ms,' ms')}</td><td>${a.condition==='A'?'Reference':unit(a.paired_change_ms,' ms')}</td></tr>`).join('')}</tbody></table></div>
      <p>Change is the average of each participant’s median difference from A. Other columns pool trials.</p>
      <div class="lures">${aggregate.filter(a=>conditions[a.condition].relevance==='irrelevant').map(a=>`<div><b>${conditions[a.condition].strength==='low'?'Low':'High'} contrast</b> · Distractor clicked first <strong>${unit(a.distractor_first_pct,'%')}</strong></div>`).join('')}</div>
    </div>
    <div class="card"><h2>Counterbalancing</h2><p>Completed / assigned by opening sequence. All five conditions appear twice per round.</p>
    <div class="sequences">${orders.map(o=>`<div><b>${[...o].join(' ')}</b> ${complete.filter(p=>p.order===o).length} / ${participants.filter(p=>p.order===o).length}</div>`).join('')}</div></div>
    <div class="card"><div class="spread"><h2>Sessions</h2><div class="actions">${button('trials',icon('download')+'Trials CSV','secondary')}${button('summaries',icon('download')+'Summary CSV','secondary')}</div></div>
      <p>Exports include incomplete sessions. Filter by status before analysis.</p>
      ${participants.length?`<div class="scroll"><table><thead><tr><th>ID</th><th>Started (local)</th><th>First five</th><th>Tasks</th><th>Surveys</th><th>Scale</th><th>Status</th></tr></thead><tbody>
      ${participants.slice().reverse().map(p=>`<tr><td>${p.participant}</td><td>${new Date(p.started_utc).toLocaleString()}</td><td>${p.order}</td><td>${p.count}/${total}</td><td>${p.rated}/${codes.length}</td><td>1–${p.rating_max}</td><td>${p.status}</td></tr>`).join('')}</tbody></table></div>`:'<div class="empty">No sessions yet. Preview the study to try it without collecting data.</div>'}
    </div><p role="alert"></p>
  </section>`;
  bind('demo',()=>location.assign('/?preview'));
  bind('refresh',async()=>{
    try{dashboard(await api('results',{key:adminKey}))}
    catch{$('[role=alert]').textContent='Couldn’t refresh. Check the server.'}
  });
  for(const name of ['trials','summaries']){
    $('#'+name).disabled=!participants.length;
    bind(name,async()=>{
      try{
        const data=await api(name,{key:adminKey},true);
        const link=document.createElement('a');
        link.href=URL.createObjectURL(new Blob([data],{type:'text/csv;charset=utf-8'}));
        link.download='spotlight-highlights-'+name+'-'+new Date().toISOString().slice(0,10)+'.csv';
        link.click();
        setTimeout(()=>URL.revokeObjectURL(link.href),10000);
      } catch{$('[role=alert]').textContent='Couldn’t export. Check the server.'}
    });
  }
}
async function boot(){
  if(online&&!demo&&!token){
    page.innerHTML='<section class="card center" role="status">Connecting to Spotlight…</section>';
    try{
      if(!(await api('ready',{})).ready)throw Error();
    }catch{
      page.innerHTML='<section class="card center" role="alert"><h1>Study unavailable</h1><p>We couldn’t connect to study storage. Please try again later.</p>'+button('reload','Retry')+'</section>';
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
    page.innerHTML='<section class="card center"><p>Couldn’t load your session. Check your connection and retry.</p>'+button('reload','Retry')+'</section>';
    bind('reload',()=>location.reload());
  }
}
boot();

