import { ratings, ratingsFor, ratingScale, conditions, palette, colorAt, codes, roundSize } from './public/study.js';

function mean(values){
  return values.length?+(values.reduce((a,b)=>a+b,0)/values.length).toFixed(2):'';
}
function median(values){
  const n=values.length;
  if(!n)return '';
  const sorted=values.toSorted((a,b)=>a-b);
  return (sorted[Math.floor((n-1)/2)]+sorted[Math.floor(n/2)])/2;
}
function ratingStats(scores){
  const count=scores.length;
  if(!count)return {median:'',mean:'',sd:'',count};
  const average=scores.reduce((sum,score)=>sum+score,0)/count;
  const squares=scores.reduce((sum,score)=>sum+(score-average)**2,0);
  const sd=count>1?+Math.sqrt(squares/(count-1)).toFixed(2):'';
  return {median:median(scores),mean:+average.toFixed(2),sd,count};
}
function stats(rows){
  // Interruption flags describe a subset of the recorded times, not exclusions.
  const times=rows.map(t=>t.completion_ms);
  const irrelevant=rows.filter(t=>t.relevance==='irrelevant');
  return {
    trials:rows.length, valid_times:times.length, interrupted_count:rows.filter(t=>t.interrupted).length,
    first_click_accuracy_pct:mean(rows.map(t=>100*t.first_correct)),
    distractor_first_pct:mean(irrelevant.map(t=>100*t.first_highlight)),
    misclicks:rows.reduce((sum,t)=>sum+t.misclicks,0),
    mean_first_ms:mean(rows.map(t=>t.first_ms)), mean_ms:mean(times), median_ms:median(times)
  };
}
function describe(condition){
  const {strength,relevance}=conditions[condition];
  const hue=palette[strength].hue;
  return {condition,strength:strength==='base'?'none':strength,relevance,delta_deg:hue-palette.base.hue,
    base_hue:palette.base.hue,highlight_hue:relevance==='none'?'':hue,lightness:0.68,chroma:0.115};
}
const row=slot=>Math.floor(slot/4)+1;
const col=slot=>slot%4+1;
export function report(sessions){
  const trials=[],summaries=[],participants=[];
  // Keep historical preference scores distinct from the new appeal question.
  const hasLegacy=sessions.some(s=>s.version==='highlight-v2');
  const hasDifficulty=hasLegacy||sessions.some(s=>s.version==='highlight-v3');
  for(const s of sessions){
    const rating_max=s.version==='highlight-v2'?7:ratingScale.at(-1);
    const base={study:s.version,participant:s.id,status:s.status,cohort:s.cohort,order:s.order,
      sequence:s.plan.map(t=>t.condition).join(''),started_utc:s.started,finished_utc:s.finished};
    const participant={...base,count:s.answers.length,rated:Object.keys(s.feedback).length,rating_max};
    if(s.status==='complete')participant.medians={};
    participants.push(participant);
    const rows=s.answers.map((a,index)=>{
      const t=s.plan[index];
      const {condition,target,slot,buttons,highlight}=t;
      const shown=highlight!==null;
      const [first,first_ms]=a.events[0];
      return {...base,...describe(condition),trial:index+1,round:1+Math.floor(index/roundSize),
        in_round:index%roundSize+1,target,row:row(slot),column:col(slot),
        target_hue:palette[colorAt(t,slot)].hue,highlight_action:shown?buttons[highlight]:'',
        highlight_row:shown?row(highlight):'',highlight_column:shown?col(highlight):'',
        layout:buttons.join('|'),first_choice:buttons[first],first_correct:+(first===slot),
        first_highlight:shown?+(first===highlight):'',first_ms,
        completion_ms:a.events.at(-1)[1],misclicks:a.events.length-1,
        clicks:a.events.map(([p,ms])=>buttons[p]+'@'+ms).join('|'),
        interrupted:+a.interrupted,start_input:a.input,viewport_w:a.width,viewport_h:a.height,
        start_distance_px:a.distance,answered_utc:a.at};
    });
    trials.push(...rows);
    const baseline=stats(rows.filter(r=>r.condition==='A')).median_ms;
    for(const condition of codes){
      const summary={...base,...describe(condition),...stats(rows.filter(r=>r.condition===condition))};
      if(participant.medians)participant.medians[condition]=summary.median_ms;
      summary.median_change_ms=baseline===''||summary.median_ms===''?'':summary.median_ms-baseline;
      summary.rating_position=s.order.indexOf(condition)+1;
      summary.rating_max=rating_max;
      for(const key in ratings)summary[key]=s.feedback[condition]?.[key]??'';
      if(hasDifficulty)summary.difficulty=s.feedback[condition]?.difficulty??'';
      if(hasLegacy)summary.preference=s.feedback[condition]?.preference??'';
      summaries.push(summary);
    }
  }
  const complete=trials.filter(t=>t.status==='complete');
  const aggregate=codes.map(condition=>{
    const {median_ms:pooled_median_ms,...pooled}=stats(complete.filter(t=>t.condition===condition));
    const rows=summaries.filter(r=>r.status==='complete'&&r.condition===condition);
    const medians=rows.map(r=>r.median_ms).filter(v=>v!=='');
    // Subtract within each session first to preserve the paired study design.
    const changes=rows.map(r=>r.median_change_ms).filter(v=>v!=='');
    return {
      condition,...pooled,pooled_median_ms,
      median_ms:median(medians),median_count:medians.length,
      paired_change_ms:median(changes),paired_count:changes.length
    };
  });
  return {participants,trials,summaries,aggregate};
}
export function researcherResults({participants,trials,summaries,aggregate}){
  const trialTimes=trials.filter(t=>t.status==='complete').map(t=>({
    participant:t.participant, trial:t.trial, condition:t.condition, target:t.target,
    completion_ms:t.completion_ms
  }));
  const completed=summaries.filter(r=>r.status==='complete');
  const questionnaires=[...new Set(completed.map(r=>r.study))].reverse().map(study=>{
    const rows=completed.filter(r=>r.study===study);
    const ratingMax=rows[0].rating_max;
    const questions=study==='highlight-v2'?
      {difficulty:ratingsFor('highlight-v3').difficulty,comfort:ratings.comfort,preference:'ความชอบโดยรวม'}:
      ratingsFor(study);
    const items=Object.entries(questions).map(([key,label])=>{
      const byCondition=Object.fromEntries(codes.map(condition=>{
        const scores=rows.filter(r=>r.condition===condition)
          .map(r=>r[key]).filter(score=>Number.isInteger(score)&&score>=1&&score<=ratingMax);
        return [condition,ratingStats(scores)];
      }));
      return {key,label,byCondition};
    });
    const responses=rows.map(r=>({
      participant:r.participant,condition:r.condition,
      scores:items.map(({key})=>r[key]??'')
    }));
    return {study,ratingMax,items,responses,count:rows.length/codes.length};
  });
  return {participants,aggregate,trialTimes,questionnaires};
}
// Localize at export time only. Preserve action names, condition codes and raw measurements.
const thaiHeaders={
  study:'รุ่นการทดลอง',participant:'รหัสผู้เข้าร่วม',status:'สถานะ',cohort:'กลุ่ม',order:'ลำดับ 5 ข้อแรก',
  sequence:'ลำดับทั้งหมด',started_utc:'เวลาเริ่ม (UTC)',finished_utc:'เวลาสิ้นสุด (UTC)',
  condition:'รูปแบบ',strength:'ระดับความต่างของสี',relevance:'ปุ่มที่เน้น',delta_deg:'ความต่างของเฉดสี (องศา)',
  base_hue:'เฉดสีพื้นฐาน',highlight_hue:'เฉดสีที่ใช้เน้น',lightness:'ความสว่าง',chroma:'ความสดของสี',
  trial:'ข้อที่',round:'รอบที่',in_round:'ข้อที่ในรอบ',target:'ปุ่มเป้าหมาย',row:'แถว',column:'คอลัมน์',
  target_hue:'เฉดสีของปุ่มเป้าหมาย',highlight_action:'ชื่อปุ่มที่เน้น',highlight_row:'แถวของปุ่มที่เน้น',
  highlight_column:'คอลัมน์ของปุ่มที่เน้น',layout:'ตำแหน่งปุ่มตามลำดับ',first_choice:'ปุ่มที่คลิกครั้งแรก',
  first_correct:'คลิกแรกถูก',first_highlight:'คลิกปุ่มที่เน้นเป็นปุ่มแรก',first_ms:'เวลาถึงคลิกแรก (มิลลิวินาที)',
  completion_ms:'เวลาจนเลือกถูก (มิลลิวินาที)',misclicks:'จำนวนครั้งที่คลิกผิด',clicks:'ลำดับการคลิกและเวลา',
  interrupted:'มีการขัดจังหวะ',start_input:'วิธีเริ่มข้อ',viewport_w:'ความกว้างหน้าต่าง (พิกเซล)',
  viewport_h:'ความสูงหน้าต่าง (พิกเซล)',start_distance_px:'ระยะเริ่มต้นถึงเป้าหมาย (พิกเซล)',answered_utc:'เวลาตอบ (UTC)',
  trials:'จำนวนข้อ',valid_times:'จำนวนข้อที่ใช้คำนวณเวลา',interrupted_count:'จำนวนข้อที่ถูกขัดจังหวะ',
  first_click_accuracy_pct:'คลิกแรกถูก (%)',distractor_first_pct:'คลิกปุ่มลวงก่อน (%)',
  mean_first_ms:'เวลาเฉลี่ยถึงคลิกแรก (มิลลิวินาที)',mean_ms:'เวลาเฉลี่ย (มิลลิวินาที)',
  median_ms:'เวลามัธยฐาน (มิลลิวินาที)',median_change_ms:'ผลต่างของมัธยฐานจากรูปแบบ A (มิลลิวินาที)',
  rating_position:'ลำดับแบบประเมิน',rating_max:'คะแนนเต็ม',ease:'ความง่าย',difficulty:'ความยาก',comfort:'ความสบายตา',
  appeal:'ความสวยงาม',distraction:'การรบกวนสมาธิ',preference:'ความชอบ'
};
const thaiValues={
  status:{active:'อยู่ระหว่างทำ',complete:'ทำครบแล้ว'},
  strength:{none:'ไม่มี',low:'น้อย',high:'มาก'},
  relevance:{none:'ไม่มี',relevant:'ปุ่มเป้าหมาย',irrelevant:'ปุ่มอื่น'},
  start_input:{mouse:'เมาส์',touch:'สัมผัส',pen:'ปากกา',keyboard:'แป้นพิมพ์',other:'อื่น ๆ'}
};
export function csv(rows,language='en'){
  if(!rows.length)return '';
  const cell=value=>'"'+String(value).replaceAll('"','""')+'"';
  const keys=Object.keys(rows[0]);
  const th=language==='th';
  const headers=th?keys.map(k=>thaiHeaders[k]??k):keys;
  const values=rows.map(row=>keys.map(k=>th?(thaiValues[k]?.[row[k]]??row[k]):row[k]));
  return '\uFEFF'+[headers,...values]
    .map(row=>row.map(cell).join(',')).join('\r\n')+'\r\n';
}
