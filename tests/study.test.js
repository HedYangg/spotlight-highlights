import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildServer } from '../server.js';
import { report } from '../results.js';
import { orders, codes, actions, allocate, newSession, makePractice, example, colorAt, ratingsFor, recordRating } from '../public/study.js';

const row=p=>Math.floor(p/4), col=p=>p%4;
function timedSession(id,values,status='complete'){
  const s=newSession(id,orders[0]);
  s.status=status;
  const indices=Object.fromEntries(codes.map(c=>[c,0]));
  s.answers=[];
  s.plan=s.plan.filter(({condition,slot})=>{
    const ms=values[condition]?.[indices[condition]++];
    if(ms===undefined)return false;
    s.answers.push({events:[[slot,ms]],interrupted:false});
    return true;
  });
  return s;
}
test('Flagged trials count in timing, charts and paired changes while retaining their flags',()=>{
  const s=timedSession('one',{A:[100,300],B:[250,450]});
  s.answers.forEach((answer,i)=>{
    answer.interrupted=s.plan[i].condition==='B'||answer.events[0][1]===300;
  });
  const {trials,participants,summaries,aggregate:[a,b]}=report([s]);
  assert.equal(trials.filter(t=>t.interrupted).length,3);
  assert.equal(a.valid_times,2);
  assert.equal(a.interrupted_count,1);
  assert.equal(a.mean_first_ms,200);
  assert.equal(a.median_ms,200);
  assert.equal(b.interrupted_count,2);
  assert.equal(b.pooled_median_ms,350);
  assert.equal(b.paired_change_ms,150);
  assert.equal(participants[0].medians.B,350);
  assert.equal(summaries.find(r=>r.condition==='B').median_change_ms,150);
});
test('Group medians and paired median changes use one value per completed session',()=>{
  const sessions=[
    timedSession('one',{A:[100,101],B:[150,151]}),
    timedSession('two',{A:[200],B:[200]}),
    timedSession('three',{A:[500],B:[100,101,102]}),
    timedSession('partial',{A:[4000],B:[100]},'active')
  ];
  const {aggregate:[a,b],summaries,participants}=report(sessions);
  assert.deepEqual(participants[0].medians,{A:100.5,B:150.5,C:'',D:'',E:''});
  assert.equal(participants[3].medians,undefined);
  for(const p of participants.filter(p=>p.status==='complete')){
    for(const row of summaries.filter(r=>r.participant===p.participant)){
      assert.equal(p.medians[row.condition],row.median_ms);
    }
  }
  assert.equal(a.median_ms,200);
  assert.equal(b.median_ms,150.5);
  assert.equal(b.pooled_median_ms,126);
  assert.equal(b.valid_times,6);
  assert.equal(b.paired_count,3);
  assert.equal(b.paired_change_ms,0); // median of +50, 0, -399
  assert.deepEqual(summaries.filter(r=>r.condition==='B').map(r=>r.median_change_ms),[50,0,-399,-3900]);
});
test('Missing A leaves a valid condition time but no pair, with no rounding of half-ms differences',()=>{
  const {aggregate:[a,b,c,d]}=report([
    timedSession('one',{A:[100,101],B:[50]}),
    timedSession('two',{A:[500],B:[400]}),
    timedSession('three',{B:[900],C:[300]})
  ]);
  assert.equal(a.median_ms,300.25);
  assert.equal(b.median_count,3);
  assert.equal(b.paired_count,2);
  assert.equal(b.paired_change_ms,-75.25);
  assert.equal(c.median_ms,300);
  assert.equal(c.paired_count,0);
  assert.equal(c.paired_change_ms,'');
  assert.equal(d.median_ms,'');
  assert.equal(d.pooled_median_ms,'');
});
const separation=t=>Math.abs(row(t.slot)-row(t.highlight))*10+Math.abs(col(t.slot)-col(t.highlight));
const offsets=p=>Math.abs(row(p)-1.5)*10+Math.abs(col(p)-1.5);
function checkPositions(cells){
  assert.equal(new Set(cells).size,8);
  for(let k=0;k<4;k++){
    assert.equal(cells.filter(c=>row(c)===k).length,2);
    assert.equal(cells.filter(c=>col(c)===k).length,2);
  }
  assert.deepEqual(cells.map(offsets).sort((a,b)=>a-b),[5.5,5.5,6.5,6.5,15.5,15.5,16.5,16.5]);
}
function checkColor(t){
  const colors=t.buttons.map((_,i)=>colorAt(t,i));
  assert.equal(colors.filter(c=>c!=='base').length,t.condition==='A'?0:1);
  if(t.condition==='A')assert.equal(t.highlight,null);
  else{
    assert.equal(colors[t.highlight],'BC'.includes(t.condition)?'low':'high');
    assert.equal(t.slot===t.highlight,'BD'.includes(t.condition));
  }
}
test('Five designs, balanced positions, mixed rounds and counterbalanced orders across 400 plans',()=>{
  assert.equal(makePractice().length,5);
  codes.forEach(c=>checkColor(example(c)));
  for(let pass=0;pass<40;pass++){
    const sessions=[];
    for(let participant=0;participant<10;participant++){
      const {order,template,cohort}=allocate(sessions);
      const s=newSession('test',order,template,cohort);
      sessions.push(s);
      const plan=s.plan;
      assert.equal(plan.length,40);
      assert.equal(plan.slice(0,5).map(t=>t.condition).join(''),order);
      for(let start=0;start<40;start+=5){
        const set=plan.slice(start,start+5).map(t=>t.condition);
        assert.ok(orders.includes(set.join('')));
        assert.deepEqual(set.sort(),codes);
      }
      const group=c=>plan.filter(t=>t.condition===c);
      for(const c of codes){
        const g=group(c);
        checkPositions(g.map(t=>t.slot));
        assert.equal(new Set(g.map(t=>t.target)).size,8);
        if(c!=='A')checkPositions(g.map(t=>t.highlight));
      }
      assert.deepEqual(group('C').map(separation).sort(),group('E').map(separation).sort());
      for(const name of actions)assert.ok([2,3].includes(plan.filter(t=>t.target===name).length));
      for(const [i,t] of plan.entries()){
        assert.notEqual(t.target,plan[i-1]?.target);
        assert.notEqual(t.slot,plan[i-1]?.slot);
        assert.notEqual(t.condition,plan[i-1]?.condition);
        assert.equal(t.buttons[t.slot],t.target);
        assert.deepEqual([...t.buttons].sort(),[...actions].sort());
        checkColor(t);
      }
    }
    assert.equal(allocate(sessions).cohort,2);
    for(let i=0;i<40;i++){
      const column=sessions.map(s=>s.plan[i].condition);
      for(const c of codes)assert.equal(column.filter(v=>v===c).length,2);
      if(i%5===0){
        const pairs=sessions.flatMap(s=>s.plan.slice(i,i+4).map((t,j)=>t.condition+s.plan[i+j+1].condition));
        assert.equal(new Set(pairs).size,20);
        for(const pair of pairs)assert.equal(pairs.filter(p=>p===pair).length,2);
      }
    }
  }
});
async function run(t,db=':memory:'){
  const server=buildServer(db,'test-only');
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  const stop=()=>new Promise(resolve=>server.close(resolve));
  t.after(()=>server.listening?stop():undefined);
  async function post(path,data,status=200){
    const res=await fetch('http://127.0.0.1:'+server.address().port+'/'+path,{
      method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)
    });
    assert.equal(res.status,status,path);
    return res.headers.get('content-type').includes('json')?res.json():res.text();
  }
  return {post,stop};
}
const key='test-only';
function answer(s,index){
  const {slot,condition,highlight}=s.plan[index];
  const ordinal=s.plan.slice(0,index).filter(t=>t.condition===condition).length;
  const ms=ordinal===7?9000:{A:1000,B:900,C:1150,D:650,E:1400}[condition];
  const events=[[slot,ms]];
  if(ordinal===0)events.unshift([(slot+1)%16,200]);
  if('CE'.includes(condition)&&ordinal<=1)events[0]=[highlight,200];
  if('CE'.includes(condition)&&ordinal===1)events.push([slot,ms]);
  return {type:'answer',index,events,input:'mouse',distance:200,width:1200,height:800,interrupted:ordinal===7};
}
test('12 complete sessions with 480 answers, 60 summaries, retries, ratings and paired effects',async t=>{
  const {post}=await run(t);
  await post('results',{key:'wrong'},403);
  await post('trials',{},403);
  await post('summaries',{},403);
  const tokens=Array.from({length:12},()=>randomUUID());
  const sessions=await Promise.all(tokens.map(token=>post('start',{token,consent:true})));
  assert.equal(sessions.filter(s=>s.cohort===1).length,10);
  assert.equal(sessions.filter(s=>s.cohort===2).length,2);
  const done=await Promise.all(sessions.map(async(s,i)=>{
    const token=tokens[i];
    let result;
    for(let j=0;j<40;j++)result=await post('save',{token,action:answer(s,j)});
    for(const condition of s.order){
      const scores={ease:codes.indexOf(condition)+1,comfort:5,appeal:3,distraction:null};
      result=await post('save',{token,action:{type:'rate',condition,scores}});
    }
    return result;
  }));
  const {participants,aggregate,trialTimes,questionnaires}=await post('results',{key});
  assert.equal(participants.length,12);
  assert.ok(participants.every(p=>p.status==='complete'&&p.count===40&&p.rated===5));
  assert.equal(trialTimes.length,480);
  assert.equal(trialTimes.filter(t=>t.completion_ms===9000).length,60);
  const [questionnaire]=questionnaires;
  assert.equal(questionnaire.ratingMax,5);
  assert.equal(questionnaire.responses.length,60);
  assert.deepEqual(questionnaire.items.find(i=>i.key==='ease').byCondition.E,{median:5,mean:5,sd:0,count:12});
  assert.deepEqual(questionnaire.items.find(i=>i.key==='distraction').byCondition.E,{median:'',mean:'',sd:'',count:0});
  for(const a of aggregate){
    const irrelevant='CE'.includes(a.condition);
    assert.equal(a.trials,96);
    assert.equal(a.misclicks,irrelevant?24:12);
    assert.equal(a.first_click_accuracy_pct,irrelevant?75:87.5);
    assert.equal(a.distractor_first_pct,irrelevant?25:'');
    assert.equal(a.valid_times,96);
    assert.equal(a.mean_ms,(7*a.median_ms+9000)/8);
    assert.equal(a.interrupted_count,12);
    assert.equal(a.paired_change_ms,{A:0,B:-100,C:150,D:-350,E:400}[a.condition]);
  }
  const trials=(await post('trials',{key})).trim().split('\r\n');
  const summary=(await post('summaries',{key})).trim().split('\r\n');
  const thaiSummary=(await post('summaries',{key,language:'th'})).trim().split('\r\n');
  assert.equal(thaiSummary.length,summary.length);
  assert.ok(thaiSummary[0].includes('"ความสบายตา"'));
  assert.ok(thaiSummary[1].endsWith(',"5","1","5","3",""'));
  assert.equal(trials.length,481);
  assert.equal(summary.length,61);
  assert.ok(!tokens.some(token=>trials.join('').includes(token)));
  const result=report(done);
  for(const r of result.summaries){
    assert.equal(r.study,'highlight-v4');
    assert.equal(r.ease,codes.indexOf(r.condition)+1);
    assert.deepEqual([r.rating_max,r.comfort,r.appeal,r.distraction],[5,5,3,'']);
  }
  for(const r of result.trials){
    if(r.condition==='A')assert.equal(r.highlight_action,'');
    else assert.equal(r.highlight_action===r.target,'BD'.includes(r.condition));
    assert.equal(r.sequence[r.trial-1],r.condition);
    assert.equal(r.delta_deg,{A:0,B:30,C:30,D:180,E:180}[r.condition]);
  }
});
test('Edits replace the original rating without moving the draft or changing the task data',async t=>{
  const {post}=await run(t);
  const token=randomUUID();
  const s=await post('start',{token,consent:true});
  const [first,second]=s.order;
  const scores={ease:1,comfort:null,appeal:5,distraction:3};
  const rate=(condition,direction,values)=>post('save',{token,action:{type:'rate',condition,direction,scores:values}});
  await post('save',{token,action:{type:'rate',condition:first,scores}},409);
  for(let i=0;i<40;i++)await post('save',{token,action:answer(s,i)});
  await rate(first,'next',scores);
  const draft={...scores,ease:5};
  const back=await rate(second,'back',draft);
  assert.equal(back.ratingStep,0);
  assert.deepEqual(back.feedback,{[first]:scores});
  assert.deepEqual(back.ratingDraft,draft);
  const revised={...scores,comfort:4};
  const next=await rate(first,'next',revised);
  assert.deepEqual(next.ratingDraft,draft);
  assert.equal(next.answers.length,40);
  const reportData=report([next]);
  assert.equal(reportData.participants[0].rated,1);
  assert.equal(reportData.summaries.find(r=>r.condition===first).comfort,4);
  assert.equal(reportData.summaries.find(r=>r.condition===second).ease,'');
  const withdrawn=await post('save',{token,action:{type:'withdraw'}});
  assert.equal(withdrawn.ratingDraft,undefined);
  assert.deepEqual(withdrawn.feedback,{});
});
test('Resumed sessions and mixed exports keep difficulty separate from ease',()=>{
  const current=newSession('H002',orders[0]);
  current.feedback.A={ease:2,comfort:3,appeal:5,distraction:1};
  const previous={...current,id:'H003',version:'highlight-v3',feedback:{}};
  assert.equal(ratingsFor(current.version).ease,'การหาปุ่มที่ระบุในโจทย์ง่ายแค่ไหน');
  assert.equal(ratingsFor(previous.version).difficulty,'การหาปุ่มที่ระบุในโจทย์ยากแค่ไหน');
  assert.throws(()=>recordRating(previous,{condition:'A',scores:current.feedback.A}));
  recordRating(previous,{condition:'A',scores:{difficulty:5,comfort:1,appeal:3,distraction:4}});
  const legacy={...current,id:'H001',version:'highlight-v2',feedback:{A:{difficulty:6,comfort:7,preference:4}}};
  const {participants,summaries}=report([current,previous,legacy]);
  assert.deepEqual(participants.map(s=>s.rating_max),[5,5,7]);
  const rows=summaries.filter(s=>s.condition==='A');
  assert.deepEqual(rows.map(s=>[s.rating_max,s.ease,s.difficulty,s.comfort,s.appeal,s.distraction,s.preference]),
    [[5,2,'',3,5,1,''],[5,'',5,1,3,4,''],[7,'',6,7,'','',4]]);
});
test('Restart, retries, invalid steps, partial data, withdrawal and reassignment',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'spotlight-test-'));
  const db=join(dir,'test.sqlite');
  const one=await run(t,db);
  const token=randomUUID();
  await one.post('start',{token},404);
  const s=await one.post('start',{token,consent:true});
  const other=await one.post('start',{token:randomUUID(),consent:true});
  assert.deepEqual(await one.post('start',{token,consent:true}),s);
  const action=answer(s,0);
  await one.post('save',{token,action:{...action,events:action.events.slice(0,1)}},409);
  const saved=await one.post('save',{token,action});
  await one.stop();
  const {post,stop}=await run(t,db);
  assert.deepEqual(await post('resume',{token}),saved);
  assert.deepEqual(await post('save',{token,action}),saved);
  await post('save',{token,action:{...action,index:3}},409);
  await post('save',{token,action:{type:'rate',condition:'A'}},409);
  assert.equal((await post('results',{key})).aggregate[0].trials,0);
  await post('save',{token,action:{type:'withdraw'}});
  assert.equal((await post('results',{key})).participants.length,1);
  assert.equal((await post('trials',{key})),'');
  const next=await post('start',{token:randomUUID(),consent:true});
  assert.equal(next.order,s.order);
  assert.equal(next.template,other.template);
  await stop();
  rmSync(dir,{recursive:true});
});
