// Session version identifies the questionnaire used. Angles are in OKLCH.
export const version='highlight-v4';
export const palette={
  base:{hue:25,hex:'#d67b74'},
  low:{hue:55,hex:'#ce844f'},
  high:{hue:205,hex:'#09acba'}
};
export const conditions={
  A:{label:'ไม่เน้นสี',strength:'base',relevance:'none'},
  B:{label:'สีต่างน้อย · เน้นปุ่มเป้าหมาย',strength:'low',relevance:'relevant'},
  C:{label:'สีต่างน้อย · เน้นปุ่มอื่น',strength:'low',relevance:'irrelevant'},
  D:{label:'สีต่างมาก · เน้นปุ่มเป้าหมาย',strength:'high',relevance:'relevant'},
  E:{label:'สีต่างมาก · เน้นปุ่มอื่น',strength:'high',relevance:'irrelevant'}
};
export const codes=Object.keys(conditions);
export const perCondition=8, total=codes.length*perCondition, roundSize=10;
export function example(condition,buttons=actions,target='Export',foil='Share'){
  const slot=buttons.indexOf(target);
  const {relevance}=conditions[condition];
  const highlight=relevance==='none'?null:relevance==='relevant'?slot:buttons.indexOf(foil);
  return {condition,buttons,target,slot,highlight};
}
export function colorAt(t,index){
  if(t.condition==='practice')return 'practice';
  return index===t.highlight ? conditions[t.condition].strength : 'base';
}

export const ratingScale = [1,2,3,4,5];
export const ratings = {
  ease:'การหาปุ่มที่ระบุในโจทย์ง่ายแค่ไหน',
  comfort:'คุณมองหน้าจอรูปแบบนี้แล้วรู้สึกสบายตาแค่ไหน',
  appeal:'โดยรวมแล้ว คุณคิดว่าหน้าจอนี้มีความสวยงามมากน้อยเพียงใด',
  distraction:'การใช้สีในรูปแบบนี้รบกวนสมาธิของคุณแค่ไหน'
};
// Keep the same first question across all pages of an in-progress session.
export function ratingsFor(studyVersion){
  if(studyVersion!=='highlight-v3')return ratings;
  const {comfort,appeal,distraction}=ratings;
  return {difficulty:'การหาปุ่มที่ระบุในโจทย์ยากแค่ไหน',comfort,appeal,distraction};
}
// Match pairs approximately by label length. Each condition uses one item from every pair.
const pairs = [['Edit','Move'],['Copy','Save'],['Print','Share'],['Paste','Email'],
  ['Upload','Export'],['Rename','Search'],['Archive','Restore'],['Download','Settings']];
export const actions = pairs.flat();
function shuffle(items) {
  for (let n=items.length-1; n>0; n--) {
    const k=Math.floor(Math.random()*(n+1));
    [items[n],items[k]]=[items[k],items[n]];
  }
  return items;
}
function layout(target,slot,condition) {
  const buttons=shuffle(actions.filter(name=>name!==target));
  buttons.splice(slot,0,target);
  return {target,slot,condition,buttons};
}
const slots=Array.from({length:16},(_,i)=>i);
export function makePractice(){
  const positions=shuffle([...slots]);
  return shuffle([...actions]).slice(0,5).map(target=>layout(target,positions.pop(),'practice'));
}

// For five conditions, reverse-direction rows complete the Williams design.
// A shared template can be rotated or reflected to balance all 40 trial positions.
function transform(row,number){
  const sign=number<5?1:-1;
  return [...row].map(c=>codes[(number+sign*codes.indexOf(c)+5)%5]).join('');
}
export const orders=Array.from({length:10},(_,n)=>transform('ABECD',n));
export function makeTemplate(){
  const sets=[orders[0]];
  while(sets.length<perCondition){
    const options=orders.filter(o=>!sets.includes(o)&&o[0]!==sets.at(-1).at(-1));
    sets.push(shuffle(options)[0]);
  }
  return sets.join('');
}
export function allocate(sessions){
  // Refill a withdrawn seat in its own cohort, keeping the original template.
  for(let cohort=1;;cohort++){
    const group=sessions.filter(s=>s.cohort===cohort);
    const order=orders.find(o=>!group.some(s=>s.order===o));
    if(order)return {cohort,order,template:group[0]?.template??makeTemplate()};
  }
}
const half=k=>slots.filter(i=>(i+Math.floor(i/4))%2===k);
function planItems(){
  // One label per matched pair per condition. Each label appears two or three times.
  const targets=pairs.map(([a,b])=>shuffle([a,b,a,b,Math.random()<.5?a:b]));
  const side=Math.floor(Math.random()*2);
  const halves=[Math.floor(Math.random()*2),1-side,side,side,1-side];
  const foilMap=new Map();
  // Random bijection with balanced foil eccentricities. Reflect both members
  // for the second irrelevant condition to match target-to-foil distances.
  const distractors=shuffle(half(1-side));
  half(side).forEach((cell,i)=>foilMap.set(cell,distractors[i]));
  return codes.map((condition,k)=>{
    const cells=shuffle(half(halves[k]));
    return cells.map((slot,i)=>{
      const t=layout(targets[i][k],slot,condition);
      if(condition==='C') t.highlight=foilMap.get(slot);
      else if(condition==='E') t.highlight=foilMap.get(slot^3)^3;
      else t.highlight=condition==='A'?null:slot;
      return t;
    });
  });
}
export function makePlan(order,template=makeTemplate()){
  const sequence=transform(template,orders.indexOf(order));
  const pools=planItems();
  // Backtrack rather than allowing immediate target or position repetitions.
  const plan=[];
  function fill(){
    if(plan.length===total)return true;
    const options=pools[codes.indexOf(sequence[plan.length])];
    const prior=plan.at(-1);
    for(const t of shuffle([...options])){
      if(prior&&(prior.target===t.target||prior.slot===t.slot))continue;
      options.splice(options.indexOf(t),1);
      plan.push(t);
      if(fill())return true;
      plan.pop();
      options.push(t);
    }
    return false;
  }
  if(!fill())throw Error('Could not build a balanced plan');
  return plan;
}
export function newSession(id,order,template=makeTemplate(),cohort=1){
  return {id,order,cohort,template,version,plan:makePlan(order,template),answers:[],feedback:{},
    status:'active',started:new Date().toISOString(),finished:''};
}
export function record(s,action){
  if(s.status!=='active')throw Error('Closed session');
  if(action.type==='withdraw'){
    Object.assign(s,{status:'withdrawn',plan:[],answers:[],feedback:{},started:''});
    delete s.ratingDraft;
    delete s.ratingStep;
    return;
  }
  if(action.type==='answer'){
    const {index,events,interrupted,width,height,distance,input}=action;
    const t=s.plan[index];
    if(index!==s.answers.length || !t || !Array.isArray(events) || !events.length ||
       typeof interrupted!=='boolean' || !['mouse','touch','pen','keyboard','other'].includes(input) ||
       ![width,height,distance].every(x=>Number.isSafeInteger(x)&&x>=0&&x<=100000)) throw Error('Invalid trial');
    const clicks = events.map(([slot,ms],i)=>{
      if(!Number.isInteger(slot) || slot<0 || slot>15 || !Number.isSafeInteger(ms) ||
         ms<0 || (i>0&&ms<events[i-1][1]) || ((slot===t.slot)!==(i===events.length-1)))
        throw Error('Invalid click sequence');
      return [slot,ms];
    });
    s.answers.push({events:clicks,interrupted,width,height,distance,input,at:new Date().toISOString()});
    return;
  }
  if(action.type!=='rate'||s.answers.length!==total)throw Error('Invalid survey step');
  recordRating(s,action);
}

// Older sessions have no cursor and resume at the first unsubmitted page.
export function ratingPage(s){
  const step=s.ratingStep??Object.keys(s.feedback).length;
  const condition=s.order[step];
  return {step,condition,scores:s.feedback[condition]??s.ratingDraft??{}};
}
export function recordRating(s,action){
  const {step,condition}=ratingPage(s);
  const direction=action.direction??'next';
  if(s.status!=='active'||!condition||action.condition!==condition||
     (direction!=='next' && !(direction==='back' && step>0)))
    throw Error('Invalid survey step');
  const scores={};
  for(const key in ratingsFor(s.version)){
    const value=action.scores?.[key];
    if(value!==null && !ratingScale.includes(value))throw Error('Invalid rating');
    scores[key]=value;
  }
  // At most one visited page is still unsubmitted. Keep its draft out of
  // exports and counts until the participant advances from that page.
  if(direction==='back' && !s.feedback[condition])s.ratingDraft=scores;
  else {
    if(!s.feedback[condition])delete s.ratingDraft;
    s.feedback[condition]=scores;
  }
  s.ratingStep=step+(direction==='back'?-1:1);
  if(s.ratingStep===codes.length){
    s.status='complete';
    s.finished=new Date().toISOString();
  }
}
