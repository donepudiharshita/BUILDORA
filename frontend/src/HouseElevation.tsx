import { useEffect, useRef } from 'react';
import type { BuildingProject } from '../../shared/model';
import type { HouseStyle } from '../../shared/houseStyles';
import { deccanOpeningDesign, galleryWindowPattern, projectSiteDesign, siteDesigns, walnutWindowDesign, windowInfill } from '../../shared/siteDesigns';

export default function HouseElevation({project,style}: {project:BuildingProject; style:HouseStyle}) {
  const canvas=useRef<HTMLCanvasElement>(null);
  useEffect(()=>{
    const ctx=canvas.current?.getContext('2d');
    if (!ctx) return;
    const W=520,H=260;
    const openings=style.slug === 'deccan-40' ? deccanOpeningDesign :
      style.slug === 'walnut-duplex' ? walnutWindowDesign : siteDesigns[style.slug]?.opening;
    const siteDesign=projectSiteDesign(project);
    const all=project.design.floors.flatMap(floor=>floor.rooms);
    if (!all.length) return;
    const left=Math.min(...all.map(room=>room.x)), right=Math.max(...all.map(room=>room.x+room.width));
    const top=Math.max(...project.design.floors.map(floor=>floor.elevation+floor.height))+style.pitch;
    const scale=Math.min((W-56)/(right-left),(H-46)/top);
    const base=H-24;
    const x=(value:number)=>W/2+(value-(left+right)/2)*scale;
    const y=(value:number)=>base-value*scale;
    const box=(a:number,b:number,w:number,h:number,tone:string)=>{
      ctx.fillStyle=tone; ctx.fillRect(x(a),y(b+h),w*scale,h*scale);
    };
    const poly=(points:[number,number][],tone:string)=>{
      ctx.beginPath();
      points.forEach(([a,b],i)=>i?ctx.lineTo(x(a),y(b)):ctx.moveTo(x(a),y(b)));
      ctx.closePath();ctx.fillStyle=tone;ctx.fill();
    };
    const sky=ctx.createLinearGradient(0,0,0,H);
    sky.addColorStop(0,'#d9e4df');sky.addColorStop(.78,'#f0eee2');
    ctx.fillStyle=sky; ctx.fillRect(0,0,W,H);
    ctx.fillStyle='#b4b79f'; ctx.fillRect(0,base+2,W,H-base);
    ctx.fillStyle='#74826b55'; ctx.beginPath();ctx.ellipse(W/2,base+4,(right-left)*scale*.51,8,0,0,Math.PI*2);ctx.fill();
    const roof=(l:number,r:number,base:number,peak:number)=>{
      const over=.34,m=(l+r)/2;
      if(style.roof==='flat') return box(l-over,base,r-l+over*2,Math.max(.20,peak),style.roofTone);
      if(style.roof==='shed') return poly([[l-over,base],[r+over,base],[r+over,base+peak],[l-over,base+peak*.2]],style.roofTone);
      if(style.roof==='hip') return poly([[l-over,base],[r+over,base],[r-(r-l)*.2,base+peak],[l+(r-l)*.2,base+peak]],style.roofTone);
      poly([[l-over,base],[r+over,base],[m,base+peak]],style.roofTone);
      if(style.detail==='timber'){
        box(m-.044,base,.088,peak*.76,style.trim);
        poly([[l,base],[m,base+peak*.94],[r,base],[r-.21,base],[m,base+peak*.83],[l+.21,base]],'#a88a6e');
      }
    };
    project.design.floors.forEach((level,i)=>{
      const normal=level.rooms.filter(room=>!['Garage','Balcony','Courtyard'].includes(room.type));
      const front=Math.min(...normal.map(room=>room.z));
      for(const room of level.rooms.filter(room=>room.z===front||room.type==='Garage')){
        const below=level.elevation;
        const shade=room.type==='Garage'?'#b6a994':style.facade;
        box(room.x,below,room.width,room.height,shade);
        box(room.x,below,room.width,.11,'#80796c');
        for(const opening of room.openings.filter(opening=>opening.edge==='north')){
          const a=room.x+opening.offset,b=below+opening.sill;
          const pattern=style.slug==='gallery-modern' && opening.kind==='window' && !windowInfill(siteDesign,opening) ?
            galleryWindowPattern(below,opening.width) : undefined;
          const windowFrame=pattern?.frame ?? openings?.trim ?? style.trim;
          const transom=pattern ? pattern.transom : openings?.crossbar;
          box(a-.045,b,opening.width+.09,opening.height+.065,windowFrame);
          box(a+.036,b+.038,opening.width-.072,opening.height-.065,
            opening.kind==='door' ? (room.type==='Garage'?'#617276':openings?.leaf ?? '#8e7257') : openings?.glass ?? '#73908e');
          if(opening.kind==='window' && windowInfill(siteDesign, opening)) {
            box(a+.035,b+.03,opening.width-.07,opening.height-.06,siteDesign.wall);
            for (let stripe=.11; stripe < opening.height-.035; stripe+=.11)
              box(a+.035,b+stripe,opening.width-.07,.031,siteDesign.frame);
          } else if(opening.kind==='window'){
            poly([[a+.075,b+.13],[a+.075,b+opening.height-.05],[a+opening.width*.76,b+opening.height-.05]],'#a8bbb2');
            for (const bar of pattern?.bars ?? (opening.width > 1.55 ? openings?.bars ?? [0] : []))
              box(a+opening.width*(.5+.5*bar)-.025,b,.05,opening.height,windowFrame);
            if (opening.height > .85 && transom !== undefined)
              box(a,b+opening.height*(.5+.5*transom),opening.width,.046,windowFrame);
            if(style.detail==='shutters'){
              box(a-.24,b,.16,opening.height,style.trim);box(a+opening.width+.08,b,.16,opening.height,style.trim);
            }
          } else if (openings) {
            if (openings.door === 'grid' || openings.door === 'sidelight') {
              const [start, span] = openings.door === 'grid' ? [.19,.62] : [.70,.16];
              box(a+opening.width*start,b+.09,opening.width*span,opening.height-.17,openings.privacy);
              if (openings.door === 'grid') for (const rail of [.16,.40,.64,.87])
                box(a,b+opening.height*rail,opening.width,.04,openings.trim);
            }
            if (openings.door === 'slatted') for (let slat = .12; slat < .8; slat += .07)
              box(a+opening.width*slat,b+.035,.014,opening.height-.07,openings.trim);
            if (openings.door === 'inlay') for (const rail of [.36,.63])
              box(a,b+opening.height*rail,opening.width,.018,openings.hardware);
            box(a+opening.width*.83,b+opening.height*.37,.031,openings.door === 'inlay' ? .60 : .25,openings.hardware);
          }
        }
        if(room.type==='Garage') roof(room.x,room.x+room.width,below+room.height,Math.min(style.pitch,.77));
      }
      for (const terrace of level.rooms.filter(room => room.type === 'Balcony')) {
        box(terrace.x,level.elevation-.15,terrace.width,.15,style.roofTone);
        box(terrace.x,level.elevation,terrace.width,.96,'#72939166');
        box(terrace.x,level.elevation+.94,terrace.width,.048,style.trim);
        for (const offset of [0,terrace.width/2,terrace.width-.045])
          box(terrace.x+offset,level.elevation,.045,.94,style.trim);
      }
      if (style.slug === 'gallery-modern' && normal.length) {
        const leftEdge=Math.min(...normal.map(room=>room.x));
        const rightEdge=Math.max(...normal.map(room=>room.x+room.width));
        box(leftEdge-.12,level.elevation+level.height-.23,rightEdge-leftEdge+.24,.34,'#29434b');
        box(rightEdge,level.elevation,.23,level.height,'#a17652');
      }
      if(i===project.design.floors.length-1 && normal.length)
        roof(Math.min(...normal.map(room=>room.x)),Math.max(...normal.map(room=>room.x+room.width)),level.elevation+level.height,style.pitch);
    });
    const frontRooms=project.design.floors[0].rooms;
    if (style.slug === 'deccan-40') {
      const enclosed = frontRooms.filter(room => room.type !== 'Courtyard');
      const l=Math.min(...enclosed.map(room=>room.x)), r=Math.max(...enclosed.map(room=>room.x+room.width));
      const w=r-l;
      box(l-.065,2.70,w*.58,.34,'#a7754a');
      box(l+w*.567-.14,0,.28,2.82,'#956642');
      box(l-.065,0,.19,2.82,'#805537');
      box(l+w*.565,2.74,w*.44,.49,'#eee9df');
      for (const seam of [2.77,2.85,2.93]) box(l-.06,seam,w*.58,.011,'#754b31');
    }
    const frontZ=Math.min(...frontRooms.filter(room => room.type!=='Courtyard').map(room => room.z));
    const front=frontRooms.find(room=>room.z===frontZ && room.type!=='Garage' &&
      room.openings.some(o=>o.edge==='north'&&o.kind==='door')) ?? frontRooms.find(room=>room.type==='Living');
    if(front&&style.porch!=='none'){
      const door=front.openings.find(o=>o.edge==='north'&&o.kind==='door');
      const centered=style.porch==='wide'?(left+right)/2:front.x+(door ? door.offset+door.width/2 : front.width*.45+.47);
      const wide=style.porch==='wide'?(right-left)*.81:2.4;
      const l=centered-wide/2,r=centered+wide/2;
      box(l-.12,.00,wide+.24,.12,'#a29480');
      for(const a of [l+.08,r-.20]) box(a,.11,.11,2.28,'#f2e7d6');
      box(l-.12,2.35,wide+.24,.15,style.trim);
      if(style.detail==='braces') roof(l,r,2.49,.60);
    }
    if(style.detail==='tower'){
      box(right-1.55,top-style.pitch-1.05,1.18,1.37,style.facade);
      poly([[right-1.73,top-style.pitch+.30],[right-.20,top-style.pitch+.30],[right-.94,top-.18]],style.roofTone);
    }
    for(const a of [left-.33,right+.24]){
      ctx.beginPath();ctx.ellipse(x(a),y(.46),.37*scale,.53*scale,-.21,0,Math.PI*2);
      ctx.fillStyle='#62765b';ctx.fill();
    }
  },[project,style]);
  return <canvas ref={canvas} width={520} height={260} role="img" aria-label={style.name+' house elevation'} className="house-elevation"/>;
}
