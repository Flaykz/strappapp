import { cutsFor, type Placement } from './planner';
import { useMediaQuery } from './useMediaQuery';

export const colors=['#b9dccc','#f5d59b','#c5d5ed','#e6c4d8','#d5d9a4','#c1dfe5'];
const fmt=(n:number)=>new Intl.NumberFormat('fr-FR',{maximumFractionDigits:2}).format(n);
const near=(a:number,b:number)=>Math.abs(a-b)<1e-6;
const accent='#79351e';

/** Ruler along one edge: tick every cm, longer every 5 cm, numbers every 10 cm. */
function Ruler({size,fs}:{size:number;fs:number}){
 const ticks=[];
 for(let cm=0;cm<=Math.floor(size+1e-8);cm++){
  const len=cm%5===0?fs*0.7:fs*0.35,major=cm%5===0;
  ticks.push(<line x1={cm} y1={-len} x2={cm} y2={0} stroke="#6b7d72" stroke-width={major?fs*0.07:fs*0.04}/>);
  if(cm%10===0)ticks.push(<text x={cm} y={-fs*0.95} text-anchor="middle" font-size={fs*0.75} fill="#4a6256">{cm}</text>);
 }
 return <g>{ticks}</g>;
}

/** Subtle 5 cm work-surface grid, below strips and cutting marks. */
function WorkGrid({width,height,fs}:{width:number;height:number;fs:number}){
 const lines=[];
 for(let x=5;x<width-1e-8;x+=5)lines.push(<line x1={x} y1="0" x2={x} y2={height}/>);
 for(let y=5;y<height-1e-8;y+=5)lines.push(<line x1="0" y1={y} x2={width} y2={y}/>);
 return <g stroke="#6f8579" stroke-width={fs*0.035} opacity="0.28" pointer-events="none">{lines}</g>;
}

export function BoardPlan({page,pageIndex,roll,boardLength,boardWidth,swapped}:{page:Placement[];pageIndex:number;roll:number;boardLength:number;boardWidth:number;swapped:boolean}){
 const viewW=boardLength,viewH=boardWidth;
 const fs=Math.max(0.7,Math.max(viewW,viewH)/50);
 const phone=useMediaQuery('(max-width: 800px)');
 // On a phone every pixel counts: tighter margins, but centred cotes at the ruler ends still need ~0.8·fs.
 const edge=phone?fs*0.8:fs;
 const marginTop=fs*3.6,marginLeft=edge;
 const cuts=cutsFor(page,roll);
 // Vertical-in-plan cuts (axis V) measure x; every ruler position is listed once on the X scale.
 const xValues=cuts.filter(c=>c.axis==='V').map(c=>c.fixed);
 const starts=page.filter(pl=>pl.x>0).map(pl=>pl.x);
 const distinct=(values:number[])=>values.filter((v,i)=>values.findIndex(w=>near(v,w))===i);
 const rect=(x:number,y:number,w:number,h:number)=>({x,y,width:w,height:h});
 const edgeCote=(value:number,color:string)=><g><line x1={value} y1={-fs*1.6} x2={value} y2={0} stroke={color} stroke-width={fs*0.06}/><text x={value} y={-fs*2.1} text-anchor="middle" font-size={fs*0.85} font-weight="700" fill={color}>{fmt(value)}</text></g>;
 // Swapped = the landscape view turned 90° counter-clockwise (rotate(-90) maps (x,y) to (y,-x)): origin bottom-left, ruler on the left edge.
 const contentW=viewW+marginLeft+edge,contentH=viewH+marginTop+edge;
 const box=swapped?[-marginTop,-(viewW+edge),contentH,contentW]:[-marginLeft,-marginTop,contentW,contentH];
 return <svg viewBox={box.join(' ')} preserveAspectRatio="xMidYMid meet" role="img" aria-label={`Plan de découpe, passage ${pageIndex+1}`}>
  <g transform={swapped?'rotate(-90)':undefined}>
  <rect width={viewW} height={viewH} fill="#edf1ec" stroke="#becac0" stroke-width={fs*0.08}/>
  <WorkGrid width={viewW} height={viewH} fs={fs}/>
  <Ruler size={viewW} fs={fs}/>
  {page.map(({strip,x,y})=><g>
   <rect {...rect(x,y,strip.length,roll)} fill="#e3e0d8" stroke="#74867b" stroke-width={fs*0.06}/>
   {strip.segments.map(seg=>seg.pieces.map((piece,lane)=>{
    const r=rect(x+seg.x,y+lane*piece.width,seg.length,piece.width);
    const full=`${piece.name} · ${piece.side}${piece.fullWidth?' · entière':''}`;
    // Swapped: the view is turned, so strips are thick on screen and the label can be larger (adapted to the strip thickness).
    const along=r.width,across=r.height;
    const fit=(text:string)=>Math.min(swapped?across*0.55:fs*0.8,across*0.5,(along-fs*0.4)/(text.length*0.58));
    const text=swapped&&fit(full)<fs*0.5?piece.name:full,size=fit(text);
    const cx=r.x+r.width/2,cy=r.y+r.height/2;
    return <g><rect {...r} fill={colors[piece.index%colors.length]} stroke="white" stroke-width={fs*0.08}/>{Math.min(r.width-fs*0.3,r.height)>0&&size>=fs*0.3&&<text x={cx} y={cy} text-anchor="middle" dominant-baseline="central" font-size={size} fill="#243b30">{text}</text>}</g>;
   }))}
  </g>)}
  {cuts.map(cut=>{const horizontal=cut.axis==='H';return <line x1={horizontal?cut.from:cut.fixed} y1={horizontal?cut.fixed:cut.from} x2={horizontal?cut.to:cut.fixed} y2={horizontal?cut.fixed:cut.to} stroke={accent} stroke-width={fs*0.09} stroke-dasharray={`${fs*0.35} ${fs*0.2}`}/>;})}
  {distinct(xValues).map(v=>edgeCote(v,accent))}
  {/* Shifted line: a solid start mark across the line and its start x on the ruler, in the ruler colour (cuts are in the accent colour). */}
  {page.filter(pl=>pl.x>0).map(({x,y})=><line x1={x} y1={y} x2={x} y2={y+roll} stroke="#243b30" stroke-width={fs*0.12}/>)}
  {distinct(starts).filter(v=>!xValues.some(w=>near(v,w))).map(v=>{
   // Too close to a cut cote (the texts would overlap on the ruler): the start x is written at the line level, beside its start mark.
   const width=(value:number)=>fmt(value).length*fs*0.85*0.6+fs*0.5;
   if(!xValues.some(w=>Math.abs(w-v)<width(Math.max(v,w))))return edgeCote(v,'#243b30');
   const line=page.find(pl=>pl.x===v)!,room=v>=width(v);
   return <text x={room?v-fs*0.3:v+fs*0.3} y={line.y+roll/2} text-anchor={room?'end':'start'} dominant-baseline="central" font-size={fs*0.85} font-weight="700" fill="#243b30" stroke="#edf1ec" stroke-width={fs*0.25} paint-order="stroke">{fmt(v)}</text>;
  })}
  </g>
 </svg>;
}
