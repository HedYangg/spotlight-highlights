import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';
import {createService} from '../lib/remote.js';
import handler from '../api/study.js';

test('Hosted endpoint fails closed before setup and denies other origins',async()=>{
  const res={setHeader(){},status(n){this.code=n;return this},json(obj){this.body=obj}};
  const req={query:{route:'results'},method:'POST',headers:{host:'study.test',origin:'https://wrong.test','content-type':'application/json'},body:{key:'bad'}};
  await handler(req,res);
  assert.equal(res.code,403);
  req.headers.origin='https://study.test';
  await handler(req,res);
  assert.ok([403,503].includes(res.code));
  assert.ok(!res.body.participants);
});

test('PostgreSQL schema, 40 tasks, retries, feedback, protected export and withdrawal',async t=>{
  const db=new PGlite();
  t.after(()=>db.close());
  // PGlite has a single PostgreSQL connection. Test the same SQL and service
  // as the deployed API without needing any external credentials.
  const pool={query:(...args)=>db.query(...args),connect:async()=>({query:pool.query,release(){}})};
  const key=randomUUID();
  const api=createService(()=>pool,key);
  assert.equal((await createService(()=>pool,undefined)('ready',{})).status,503);
  assert.deepEqual((await api('ready',{})).body,{ready:true});
  assert.equal((await api('results',{key})).body.participants.length,0);
  const token=randomUUID();
  assert.equal((await api('results',{})).status,403);
  assert.equal((await api('trials',{key:'wrong'})).status,403);
  assert.equal((await api('start',{token})).status,404);
  assert.equal((await api('resume',{token:123})).status,400);
  let response=await api('start',{token,consent:true});
  assert.equal(response.status,200);
  assert.ok(!response.body.plan && !response.body.answers);
  assert.deepEqual(await api('start',{token,consent:true}),response);
  assert.equal((await db.query("SELECT relrowsecurity FROM pg_class WHERE relname='sessions' AND relnamespace='spotlight'::regnamespace")).rows[0].relrowsecurity,true);
  for(let i=0;i<40;i++){
    assert.equal(response.body.count,i);
    const {task}=response.body;
    assert.equal(task.buttons[task.slot],task.target);
    const action={type:'answer',index:i,events:[[task.slot,350+i]],input:'mouse',distance:170,width:1366,height:768,interrupted:false};
    response=await api('save',{token,action});
    assert.equal(response.status,200);
    if(i===1){
      assert.deepEqual(await api('save',{token,action}),response);
      assert.equal((await api('save',{token,action:{...action,index:12}})).status,409);
      assert.deepEqual(await api('resume',{token}),response);
    }
  }
  const ratings=new Set();
  assert.equal(response.body.version,'highlight-v4');
  const scores={ease:2,comfort:5,appeal:4,distraction:1};
  for(const invalid of [0,6,7,1.5,'4']){
    const action={type:'rate',condition:response.body.rating,scores:{...scores,appeal:invalid}};
    assert.equal((await api('save',{token,action})).status,409);
  }
  assert.equal((await api('resume',{token})).body.rated,0);
  const move=async(direction,values)=>{
    const action={type:'rate',condition:response.body.rating,scores:values,direction};
    response=await api('save',{token,action});
    assert.equal(response.status,200);
    assert.deepEqual(await api('save',{token,action}),response);
    assert.deepEqual(await api('resume',{token}),response);
    return response.body.questionnaire;
  };
  const first=response.body.rating;
  assert.equal((await api('save',{token,action:{type:'rate',condition:first,scores,direction:'back'}})).status,409);
  for(let i=0;i<5;i++){
    const condition=response.body.rating;
    ratings.add(condition);
    if(i===4){
      const partial={...scores,comfort:null,distraction:null};
      let page=await move('back',partial);
      assert.equal(response.body.status,'active');
      assert.equal(response.body.rated,4);
      assert.deepEqual(page.scores,scores);
      const edit={...scores,appeal:2};
      page=await move('back',edit);
      assert.equal(page.step,2);
      assert.deepEqual(page.scores,scores);
      page=await move('next',scores);
      assert.deepEqual(page.scores,edit);
      page=await move('next',scores);
      assert.deepEqual(page,{step:4,condition,scores:partial});
      assert.equal(response.body.rated,4);
      assert.ok(!response.body.feedback && !response.body.answers);
    }
    await move('next',scores);
    assert.equal(response.body.rated,i+1);
  }
  assert.equal(ratings.size,5);
  assert.equal(response.body.status,'complete');
  assert.equal(response.body.questionnaire,undefined);
  assert.equal((await api('save',{token,action:{type:'rate',condition:first,scores,direction:'back'}})).status,409);
  const second=randomUUID();
  await api('start',{token:second,consent:true});
  const stats=(await api('results',{key})).body;
  assert.equal(stats.participants.length,2);
  assert.notEqual(stats.participants[0].order,stats.participants[1].order);
  assert.ok(stats.aggregate.every(c=>c.trials===8));
  assert.equal(stats.trialTimes.length,40);
  assert.ok(stats.trialTimes.every(t=>t.participant===stats.participants[0].participant));
  assert.equal(stats.questionnaires[0].responses.length,5);
  assert.equal((await api('save',{token:second,action:{type:'withdraw'}})).body.status,'withdrawn');
  assert.equal((await api('results',{key})).body.participants.length,1);
  for(const [name,n] of [['trials',40],['summaries',5]]){
    const data=(await api(name,{key})).body;
    const thai=(await api(name,{key,language:'th'})).body;
    const [titles,...records]=thai.trim().split('\r\n');
    assert.equal(records.length,n);
    assert.ok(titles.includes('"รหัสผู้เข้าร่วม"'));
    assert.doesNotMatch(titles,/"[a-z_]+"/);
    assert.ok(records.every(row=>row.includes('"ทำครบแล้ว"')));
    if(name==='summaries')assert.ok(titles.endsWith('"ความง่าย","ความสบายตา","ความสวยงาม","การรบกวนสมาธิ"'));
    if(name==='trials')assert.match(records[0],/"[A-Za-z]+\|[A-Za-z]+\|/);
    assert.equal(data.trim().split('\r\n').length,n+1);
    if(name==='summaries'){
      const [header,...rows]=data.trim().split('\r\n');
      assert.ok(header.endsWith('"rating_max","ease","comfort","appeal","distraction"'));
      assert.ok(rows.every(row=>row.endsWith(',"5","2","5","4","1"')));
    }
    assert.ok(!data.includes(key)&&!data.includes(token));
  }
});
