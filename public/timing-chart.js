import {codes,palette} from './study.js';

const labels=['ไม่เน้นสี','เน้นเป้าหมาย 30°','เน้นปุ่มอื่น 30°','เน้นเป้าหมาย 180°','เน้นปุ่มอื่น 180°'];
const colors=[palette.base.hex,palette.low.hex,palette.low.hex,palette.high.hex,palette.high.hex];
const ink='#1e2340', muted='#525f78', purple='#5932c5', teal='#007972', grid='#dce3ed';
const fmt=new Intl.NumberFormat('en-US',{maximumFractionDigits:2});
const value=v=>Number.isFinite(v)?fmt.format(v):'—';

export function mountChart(panel,people,aggregate){
  const select=panel.querySelector('#chartView');
  const canvas=panel.querySelector('canvas');
  const save=panel.querySelector('#saveChart');
  const status=panel.querySelector('#chartStatus');
  const series=people.map(p=>codes.map(c=>p.medians[c]));
  const group=codes.map(c=>aggregate.find(a=>a.condition===c).median_ms);
  const options=document.createElement('optgroup');
  options.label='เลือกผู้เข้าร่วม';
  people.forEach((p,i)=>options.append(new Option(p.participant,String(i))));
  select.append(options);

  // A shared scale makes panels and individual selections comparable.
  let max=0;
  for(const row of series)for(const v of row)if(Number.isFinite(v))max=Math.max(max,v);
  if(!max&&!series.some(row=>row.some(Number.isFinite))){
    status.textContent='ยังไม่มีเวลาที่ใช้วิเคราะห์ได้';
    canvas.hidden=true;
    select.disabled=true;
    return;
  }
  const magnitude=10**Math.floor(Math.log10(Math.max(1,max/6)));
  const step=[1,2,5,10].map(n=>n*magnitude).find(v=>v*6>=max);
  const limit=Math.ceil(Math.max(1,max)/step)*step;
  const ctx=canvas.getContext('2d');
  function text(s,x,y,size,color=ink,weight=500,align='left'){
    ctx.font=weight+' '+size+'px "DM Sans","Noto Sans Thai",Tahoma,sans-serif';
    ctx.fillStyle=color;ctx.textAlign=align;ctx.textBaseline='middle';
    ctx.fillText(s,x,y);
  }
  function line(x,y,x2,y2,color,width=1){
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x2,y2);
    ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();
  }
  function dot(x,y,r,color,diamond=false){
    ctx.save();ctx.translate(x,y);ctx.beginPath();
    if(diamond){ctx.rotate(Math.PI/4);ctx.rect(-r,-r,2*r,2*r)}
    else ctx.arc(0,0,r,0,Math.PI*2);
    ctx.fillStyle=color;ctx.fill();ctx.restore();
  }
  function seriesLine(row,x,y,color,width,r,diamond=false){
    ctx.beginPath();
    let join=false;
    row.forEach((v,i)=>{
      // A missing median is a gap, never a zero or an interpolated point.
      if(!Number.isFinite(v)){join=false;return}
      if(join)ctx.lineTo(x(i),y(v));else ctx.moveTo(x(i),y(v));
      join=true;
    });
    ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke();
    row.forEach((v,i)=>{
      if(Number.isFinite(v))dot(x(i),y(v),r,color,diamond);
    });
  }

  function render(){
    const panels=select.value==='panels', chosen=Number(select.value);
    const solo=Number.isInteger(chosen);
    const cols=Math.min(4,people.length);
    const W=panels?1140:940, H=panels?198+Math.ceil(people.length/cols)*218:570;
    const scale=Math.min(3,Math.floor(16000/H)||1);
    canvas.width=W*scale;canvas.height=H*scale;
    canvas.classList.toggle('panels',panels);
    ctx.scale(scale,scale);
    ctx.lineJoin='round';ctx.lineCap='round';
    ctx.fillStyle='white';ctx.fillRect(0,0,W,H);
    text('เวลาค้นหาปุ่มตามรูปแบบการเน้นสี',20,29,25,ink,730);
    text('ผู้เข้าร่วม '+people.length+' คน',W-20,29,16,muted,600,'right');
    text('มัธยฐานเวลา (มิลลิวินาที)',20,69,16,muted);
    const legendX=W-371;
    for(const [i,color,label] of [[0,teal,solo?people[chosen].participant:'รายบุคคล'],[1,purple,'มัธยฐานกลุ่ม']]){
      const x=legendX+184*i;
      if(panels&&i)ctx.setLineDash([4,4]);
      line(x,68,x+36,68,color,i?3:2);
      ctx.setLineDash([]);
      dot(x+18,68,4.6,color,i===1);
      text(label,x+45,69,16,ink,600);
    }
    if(panels){
      codes.forEach((c,i)=>{
        const x=20+i*221;
        dot(x+5,108,5,colors[i]);text(c+'   '+labels[i],x+19,109,15,ink,600);
      });
      const width=(W-24)/cols;
      series.forEach((row,j)=>{
        const left=12+(j%cols)*width, top=137+Math.floor(j/cols)*218;
        const x=i=>left+33+i*(width-66)/4, y=v=>top+144-100*v/limit;
        ctx.fillStyle='#f6f8fc';ctx.beginPath();ctx.roundRect(left+4,top,width-8,208,10);ctx.fill();
        text(people[j].participant,left+18,top+21,16,ink,750);
        for(const f of [0,.5,1])line(left+18,y(f*limit),left+width-18,y(f*limit),grid);
        ctx.setLineDash([4,4]);seriesLine(group,x,y,'#9880da',1.6,2.6,true);ctx.setLineDash([]);
        seriesLine(row,x,y,teal,2.5,4.2);
        codes.forEach((c,i)=>{
          text(c,x(i),top+165,13,muted,600,'center');
          text(value(row[i]),x(i),top+186,13,ink,700,'center');
        });
      });
      text('ทุกกราฟใช้สเกลเดียวกัน ตั้งแต่ 0 ถึง '+value(limit)+' มิลลิวินาที',20,H-26,15,muted);
    }else{
      const x=i=>110+i*183, y=v=>417-308*v/limit;
      for(let v=0;v<=limit;v+=step){
        line(75,y(v),899,y(v),grid);
        text(value(v),62,y(v),14,muted,500,'right');
      }
      codes.forEach((c,i)=>{
        line(x(i),109,x(i),417,'#e6ebf2');
        dot(x(i)-17,444,5.5,colors[i]);
        text(c,x(i)+3,445,19,ink,720,'center');
        text(labels[i],x(i),471,15,muted,540,'center');
      });
      ctx.globalAlpha=solo ? .11 : Math.max(.1,Math.min(.55,1.65/Math.sqrt(series.length)));
      for(const row of series)seriesLine(row,x,y,teal,1.65,3.6);
      ctx.globalAlpha=1;
      seriesLine(group,x,y,'white',6,7,true);
      seriesLine(group,x,y,purple,3.6,5.4,true);
      if(solo){
        seriesLine(series[chosen],x,y,'white',5.6,7);
        seriesLine(series[chosen],x,y,teal,3.2,5);
      }
      ctx.fillStyle='#f5f3fe';ctx.beginPath();ctx.roundRect(21,492,W-42,42,9);ctx.fill();
      codes.forEach((c,i)=>text(value((solo?series[chosen]:group)[i]),x(i),514,18,solo?teal:purple,740,'center'));
      text('ตัวเลขใต้กราฟแสดงมัธยฐานของ'+(solo?' '+people[chosen].participant:'กลุ่ม')+' (มิลลิวินาที)',W/2,554,14,muted,500,'center');
    }
    save.disabled=false;
  }
  select.onchange=render;
  save.onclick=()=>{
    const name=select.selectedOptions[0].textContent;
    canvas.toBlob(blob=>{
      if(!blob){status.textContent='บันทึกกราฟไม่สำเร็จ';return}
      const link=document.createElement('a');
      link.href=URL.createObjectURL(blob);
      link.download='Spotlight-'+name+'.png';
      link.click();
      setTimeout(()=>URL.revokeObjectURL(link.href),10000);
    });
  };
  document.fonts.ready.then(()=>{if(panel.isConnected)render()});
}
