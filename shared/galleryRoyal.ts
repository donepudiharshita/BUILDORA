import { calculateBudget, catalog } from './catalog';
import type { BuildingProject, Room } from './model';
import { findFurnitureSpace, findWallSpace } from './placement';
import { wallSegments } from './walls';

export function addGalleryPujaAndPlanting(project: BuildingProject) {
  if (project.info.preferences.style!=='Gallery Modern' || project.design.floors[0].rooms.some(r=>r.type==='Puja')) return false;
  const [ground,upper,top]=project.design.floors;
  const study=ground.rooms.find(r=>r.name==='Study'), kitchen=ground.rooms.find(r=>r.type==='Kitchen');
  const living=ground.rooms.find(r=>r.type==='Living'), garden=upper?.rooms.find(r=>r.name==='Lower terrace garden');
  const roof=top?.rooms.find(r=>r.name==='West roof deck'), front=top?.rooms.find(r=>r.name==='Front roof deck');
  if (!study || study.depth<6 || !kitchen || !living || !garden || !roof || !front) return false;
  const assemble=(r:Room,id:string,x:number,z:number,rotation=0)=>{
    const item=catalog.find(e=>e.id===id);
    if (!item?.width || !item.depth || !item.height) throw new Error('Gallery furnishing missing: '+id);
    r.furniture.push({id:crypto.randomUUID(),catalogId:id,name:item.name,x,z,rotation,width:item.width,depth:item.depth,
      height:item.height,...(item.model?{model:item.model}:{})});
  };
  const depth=3.15;
  const puja:Room={...study,id:crypto.randomUUID(),name:'Puja room',type:'Puja',depth,
    openings:study.openings.filter(o=>o.edge==='north'),
    furniture:[],floorMaterial:'travertine',wallMaterial:'gallery-shell-paint'};
  study.z+=depth;
  study.depth-=depth;
  study.openings=study.openings.filter(o=>o.edge==='south');
  study.openings.push({id:crypto.randomUUID(),kind:'door',edge:'east',offset:.76,width:.91,height:2.15,sill:0,open:true});
  for (const item of study.furniture) item.z=item.catalogId.includes('art') ? 1.93 : item.z-depth;
  ground.rooms.push(puja);
  assemble(puja,'gallery-puja-mandir',puja.width/2,puja.depth-.40);
  assemble(puja,'gallery-puja-seat',puja.width/2,puja.depth-1.38);
  assemble(puja,'gallery-studio-bedRug',puja.width/2,1.50);
  assemble(puja,'gallery-studio-lamp',puja.width/2+1.25,puja.depth-.44);
  assemble(kitchen,'gallery-kitchen-island',3.23,3.26,90);
  assemble(living,'gallery-sand-loveseat',4.32,1.26,180);
  const sofaTable=living.furniture.find(i=>i.catalogId==='gallery-studio-side' && i.z<1);
  if (sofaTable) Object.assign(sofaTable,{x:5.48,z:1.3});

  assemble(garden,'gallery-terrace-herbs',garden.width-.33,3.71,90);
  assemble(garden,'gallery-terrace-ferns',.42,4.42,90);
  assemble(garden,'gallery-terrace-herbs',garden.width-.43,1.30,90);
  assemble(roof,'gallery-terrace-ferns',.48,2.22,90);
  assemble(roof,'gallery-terrace-palms',roof.width-.45,7.12);
  assemble(roof,'gallery-terrace-ferns',.45,11.72,90);
  assemble(front,'gallery-terrace-herbs',2.40,.32);
  assemble(front,'gallery-terrace-ferns',5.46,.34);
  assemble(front,'gallery-terrace-palms',8.78,.44);
  project.info.requirements.additional='Dedicated puja room, retained study and upper terrace gardens';
  project.info.furnitureBudget=Math.max(project.info.furnitureBudget,Math.ceil(calculateBudget(project).furnitureTotal/10000)*10000);
  return true;
}

export function completeGalleryRoyal(project: BuildingProject) {
  if (project.info.preferences.style!=='Gallery Modern' || project.design.budgetItems.some(i=>i.catalogId==='gallery-lower-deck')) return false;
  const [ground,upper,top]=project.design.floors;
  const deck=upper?.rooms.find(r=>r.name==='Upper terrace');
  const service=upper?.rooms.find(r=>r.name==='Primary attached bathroom');
  const access=upper?.rooms.find(r=>r.name==='Garden terrace access');
  const groundHall=ground.rooms.find(r=>r.type==='Circulation');
  if (!deck || !service || !access || !groundHall || !top) return false;
  const entryZ=Math.min(...ground.rooms.map(r=>r.z));
  const upperRear=Math.max(...ground.rooms.filter(r=>r.x<=deck.x+.001&&r.x+r.width>=deck.x+deck.width)
    .map(r=>r.z+r.depth));
  const append=(level:typeof ground,template:Room,name:string,type:string,x:number,z:number,width:number,depth:number)=>{
    const r:Room={...template,id:crypto.randomUUID(),floorId:level.id,name,type,x,z,width,depth,furniture:[],openings:[],
      walls:type==='Balcony'?[]:['north','east','south','west']};
    level.rooms.push(r);
    return r;
  };
  const landingX=access.x+access.width;
  const first=append(upper,deck,'Lower terrace front walk','Balcony',deck.x,entryZ,landingX-deck.x,deck.z-entryZ);
  const linkZ=service.z+service.depth;
  const link=append(upper,deck,'Lower garden link','Balcony',deck.x+deck.width,linkZ,landingX-deck.x-deck.width,access.z-linkZ);
  const gardenZ=deck.z+deck.depth;
  const garden=append(upper,deck,'Lower terrace garden','Balcony',deck.x,gardenZ,landingX-deck.x,upperRear-gardenZ);
  const put=(r:Room,id:string,x:number,z:number,rotation=0)=>{
    const e=catalog.find(i=>i.id===id);
    if (!e?.width || !e.depth || !e.height) return false;
    const a=rotation*Math.PI/180;
    const hx=(Math.abs(Math.cos(a))*e.width+Math.abs(Math.sin(a))*e.depth)/2;
    const hz=(Math.abs(Math.sin(a))*e.width+Math.abs(Math.cos(a))*e.depth)/2;
    if(x<hx || z<hz || x+hx>r.width || z+hz>r.depth) return false;
    r.furniture.push({id:crypto.randomUUID(),catalogId:id,name:e.name,x,z,rotation,width:e.width,depth:e.depth,height:e.height,
      ...(e.model?{model:e.model}:{})});
    return true;
  };
  const free=(r:Room,id:string)=>{
    const e=catalog.find(i=>i.id===id)!;
    const point=findFurnitureSpace(r,e.width!,e.depth!);
    if(point) put(r,id,point.x,point.z);
  };
  put(first,'gallery-terrace-herbs',.65,.27);
  put(link,'gallery-terrace-ferns',link.width-.25,.64,90);
  put(garden,'gallery-terrace-ferns',.62,garden.depth-.33);
  put(garden,'gallery-terrace-palms',garden.width-.43,garden.depth-.43);
  put(garden,'gallery-terrace-palms',.42,1.28);
  put(garden,'gallery-studio-terraceSeat',1.32,2.4,90);
  put(garden,'gallery-studio-terraceSeat',2.88,2.4,-90);
  put(garden,'gallery-studio-terraceTable',2.1,2.4);
  const roofDining=top.rooms.find(room=>room.name==='West roof deck');
  if(roofDining) {
    put(roofDining,'gallery-studio-dining',2.50,4.15);
    for(const side of [-1,1]) {
      for(const x of [2.01,2.99]) put(roofDining,'gallery-studio-terraceSeat',x,4.15+side*.94,side===1?180:0);
      put(roofDining,'gallery-studio-terraceSeat',2.50+side*1.34,4.15,side===1?-90:90);
    }
    put(roofDining,'gallery-terrace-palms',.55,6.28);
    put(roofDining,'gallery-studio-terraceSeat',1.23,9.92,90);
    put(roofDining,'gallery-studio-terraceSeat',3.07,9.92,-90);
    put(roofDining,'gallery-studio-terraceTable',2.15,9.92);
  }

  for (const level of [ground,upper]) for (const bedroom of level.rooms.filter(r=>r.type==='Bedroom'&&r.name!=='Primary bedroom')) {
    const w=bedroom.width, strip=1.88, main=w-strip, split=2.52;
    const openings=bedroom.openings.filter(o=>o.edge!=='east');
    bedroom.width=main;
    bedroom.openings=openings.flatMap(o=>['north','south'].includes(o.edge) && o.offset+o.width>main ?
      (main-o.offset>.80 ? [{...o,width:main-o.offset-.08}] : []) : [o]);
    bedroom.openings.push({id:crypto.randomUUID(),edge:'east',kind:'door',offset:.44,width:.87,height:2.16,sill:0,open:false});
    bedroom.openings.push({id:crypto.randomUUID(),edge:'east',kind:'door',offset:split+.34,width:.86,height:2.16,sill:0,open:true});
    const bath=append(level,service,bedroom.name+' attached bathroom','Bathroom',bedroom.x+main,bedroom.z,strip,split);
    const dressing=append(level,bedroom,bedroom.name+' dressing alcove','Dressing',bedroom.x+main,bedroom.z+split,strip,bedroom.depth-split);
    put(bath,'gallery-studio-shower',1.30,1.98);
    put(bath,'gallery-studio-toilet',.38,1.83,90);
    put(bath,'gallery-studio-vanity',1.41,.39,180);
    put(bath,'gallery-studio-mirror',1.41,.11,180);
    put(bath,'gallery-geyser',1.67,1.63,-90);
    put(bath,'gallery-towel-rail',1.67,1.05,-90);
    put(bath,'gallery-studio-mat',.86,1.24);
    const old=bedroom.furniture;
    bedroom.furniture=[];
    for(const i of old) {
      if(i.catalogId.includes('wardrobe')) put(dressing,i.catalogId,strip-.32,dressing.depth*.53,-90);
      else if(i.catalogId==='gallery-bedroom-screen') put(bedroom,i.catalogId,main*.51,bedroom.depth-.104);
      else if(i.catalogId.startsWith('gallery-bed-suite-')) put(bedroom,i.catalogId,main*.51,1.31,180);
      else if(i.catalogId.includes('bedRug')) put(bedroom,i.catalogId,main*.51,1.86);
      else if(i.catalogId.includes('nightstand')) put(bedroom,i.catalogId,i.x<w/2 ? .34 : main-.34,.51,180);
      else if(!i.catalogId.includes('art') && !i.catalogId.includes('mirror'))
        put(bedroom,i.catalogId,Math.max(.50,Math.min(main-.50,i.x*main/w)),i.z,i.rotation);
    }
    put(dressing,'gallery-studio-mirror',.36,dressing.depth-.095);
  }
  for (const level of project.design.floors) {
    const walls=wallSegments(level.rooms);
    for(const room of level.rooms) {
      const mounted=room.furniture.filter(i=>['photo','art'].includes(catalog.find(e=>e.id===i.catalogId)?.shape ?? ''));
      room.furniture=room.furniture.filter(i=>!mounted.includes(i));
      if (mounted.length || ['Bedroom','Living','Dining','Office','Circulation'].includes(room.type)) {
        const mountRoom={...room,walls:room.walls.filter(edge=>{
          const horizontal=edge==='north'||edge==='south';
          const fixed=horizontal?room.z+(edge==='south'?room.depth:0):room.x+(edge==='east'?room.width:0);
          const start=horizontal?room.x:room.z;
          const length=horizontal?room.width:room.depth;
          return walls.some(w=>w.kind==='wall'&&w.alongX===horizontal&&Math.abs(w.fixed-fixed)<.001&&
            w.start<=start+.001&&w.end>=start+length-.001&&w.low<1&&w.high>2);
        })};
        const artwork=mounted[0]?.catalogId ?? 'gallery-studio-art';
        const item=catalog.find(e=>e.id===artwork)!;
        const spot=findWallSpace(mountRoom,item.width!,item.depth!);
        if(spot) put(room,artwork,spot.x,spot.z,spot.rotation);
      }
      if(room.type==='Kitchen') {
        put(room,'gallery-studio-cupboard',room.width-1.03,room.depth-.36);
        put(room,'gallery-studio-counter',room.width-.34,room.depth*.51,-90);
      }
      if(room.type==='Dining') free(room,'gallery-studio-media');
      if(room.type==='Living') free(room,'gallery-studio-side');
      if(room.type==='Balcony' && !room.furniture.length && room.width>1.6 && room.depth>1.6)
        put(room,'gallery-terrace-herbs',room.width-.50,.31);
      if(room.type==='Circulation' && !room.furniture.length && !room.name.toLowerCase().includes('stair'))
        put(room,'utility-mat',room.width*.5,room.depth*.5);
    }
  }
  project.info.requirements.bathrooms=project.design.floors.flatMap(l=>l.rooms).filter(r=>r.type==='Bathroom').length;
  const {furnitureTotal}=calculateBudget(project);
  project.info.furnitureBudget=Math.max(project.info.furnitureBudget,Math.ceil(furnitureTotal/10000)*10000);
  project.design.budgetItems.push({id:crypto.randomUUID(),catalogId:'gallery-lower-deck',quantity:first.width*first.depth+link.width*link.depth+garden.width*garden.depth});
  return true;
}
