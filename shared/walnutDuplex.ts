import { createDeccanHouse } from './deccanHouse';
import { walnutDuplexStyle } from './houseStyles';
import type { Room } from './model';
import { createProject, defaults } from './project';
import { catalog } from './catalog';
import { findWallSpace, occupied } from './placement';
import { wallSegments } from './walls';

export const walnutDuplexName = 'Walnut Gallery Duplex · 40 × 60 ft';
export function fitWalnutPorch(project: ReturnType<typeof createProject>) {
  const porch = project.design.floors[0].rooms.find(r => r.name === 'Covered entry porch');
  if (!porch || Math.abs(porch.width-3.048) > 1e-6) return false;
  Object.assign(porch,{z:2.4384,width:1.8288,depth:3.048});
  return true;
}
export function updateWalnutInterior(project: ReturnType<typeof createProject>) {
  const hall = project.design.floors[0].rooms.find(room => room.name==='Grand living room');
  if (!hall || hall.furniture.some(item=>item.catalogId==='walnut-hall-tv')) return false;
  let installed = false;
  for (const level of project.design.floors) {
    const walls = wallSegments(level.rooms);
    for (const room of level.rooms) {
      const segments = walls.filter(wall=>wall.kind==='wall' && wall.low < .93 && wall.high > 2.17);
      const spot = (width: number, depth: number, eastFirst = false) => {
        const candidates = [
          {edge:'east',axis:false,wall:room.x+room.width,start:room.z,length:room.depth,rotation:-90},
          {edge:'west',axis:false,wall:room.x,start:room.z,length:room.depth,rotation:90},
          {edge:'south',axis:true,wall:room.z+room.depth,start:room.x,length:room.width,rotation:0},
          {edge:'north',axis:true,wall:room.z,start:room.x,length:room.width,rotation:180},
        ] as const;
        const ordered = eastFirst ? candidates : [candidates[2],candidates[0],candidates[3],candidates[1]];
        for (const c of ordered) {
          if (!room.walls.includes(c.edge)) continue;
          for (const wall of segments) {
            if (wall.alongX!==c.axis || Math.abs(wall.fixed-c.wall)>.001) continue;
            const start=Math.max(c.start,wall.start)+width/2+.09;
            const end=Math.min(c.start+c.length,wall.end)-width/2-.09;
            if (start>end) continue;
            for (const u of [(start+end)/2,start,end]) {
              const inset=.071+depth/2;
              const x=c.axis ? u-room.x : c.edge==='east' ? room.width-inset : inset;
              const z=!c.axis ? u-room.z : c.edge==='south' ? room.depth-inset : inset;
              if (room.furniture.some(i=>i.rotation===c.rotation && Math.abs((c.axis?i.z-z:i.x-x))<.19 &&
                Math.abs((c.axis?i.x-x:i.z-z))<(i.width+width)/2+.09)) continue;
              return {x,z,rotation:c.rotation};
            }
          }
        }
      };
      const art = room.furniture.filter(item => ['photo','art'].includes(catalog.find(entry=>entry.id===item.catalogId)?.shape ?? ''));
      room.furniture=room.furniture.filter(item=>!art.includes(item));
      if (room===hall || room.type==='Bedroom') {
        const id=room===hall ? 'walnut-hall-tv' : 'walnut-bedroom-tv';
        const e=catalog.find(item=>item.id===id)!;
        const location=spot(e.width!,e.depth!,true);
        if (location) {
          if (room===hall) room.furniture=room.furniture.filter(item=>item.catalogId!=='living-oled');
          room.furniture.push({id:crypto.randomUUID(),catalogId:id,name:e.name,width:e.width!,depth:e.depth!,height:e.height!,...location});
          installed=true;
          if (room===hall && location.rotation===-90) {
            const staged = [
              ['deccan-sectional',{x:1.17,z:room.depth/2,rotation:90}],
              ['deccan-media',{x:room.width-.23,z:location.z,rotation:-90}],
              ['ph-coffee_table_round_01',{x:2.55,z:room.depth/2,rotation:0}],
              ['walnut-royal-rug',{x:2.22,z:room.depth/2,rotation:90}],
            ] as const;
            for (const [key,placement] of staged) {
              const item=room.furniture.find(i=>i.catalogId===key);
              if (item) Object.assign(item,placement);
            }
          }
        }
      }
      for (const item of art) {
        const location=spot(item.width,item.depth);
        if (location) room.furniture.push({...item,...location});
      }
      if (['Living','Dining','Office'].includes(room.type)) {
        const e=catalog.find(item=>item.id==='walnut-art-pair')!;
        const location=spot(e.width!,e.depth!);
        if (location) room.furniture.push({id:crypto.randomUUID(),catalogId:e.id,name:e.name,width:e.width!,
          depth:e.depth!,height:e.height!,...location});
      }
    }
  }
  return installed;
}
export function furnishWalnutRoyal(project: ReturnType<typeof createProject>) {
  if (project.design.budgetItems.some(item => item.catalogId === 'walnut-royal-gates')) return false;
  const adorn = (room: Room,id: string, spot?: { x:number; z:number; rotation?:number }) => {
    const entry=catalog.find(item=>item.id===id);
    if (!spot || !entry?.width || !entry.depth || !entry.height) return;
    room.furniture.push({id:crypto.randomUUID(),catalogId:id,name:entry.name,x:spot.x,z:spot.z,rotation:spot.rotation ?? 0,
      width:entry.width,depth:entry.depth,height:entry.height,...(entry.model ? {model:entry.model} : {})});
  };
  const addFloor = (room: Room,id: string, candidates: [number,number][]) => {
    const e=catalog.find(item=>item.id===id);
    if (!e?.width || !e.depth) return;
    const wx=e.width/2+.06, dz=e.depth/2+.06;
    const fit=candidates.map(([x,z])=>({x:x*room.width,z:z*room.depth})).find(({x,z}) =>
      x>=wx && x<=room.width-wx && z>=dz && z<=room.depth-dz && !occupied(room,x,z,wx,dz) &&
      !room.openings.some(o => {
        if (o.kind !== 'door') return false;
        const horizontal=o.edge==='north'||o.edge==='south';
        const along=horizontal?x:z, half=horizontal?wx:dz;
        const distance=o.edge==='north'?z:o.edge==='south'?room.depth-z:o.edge==='west'?x:room.width-x;
        return distance < .82+(horizontal?dz:wx) && along+half>o.offset && along-half<o.offset+o.width;
      }));
    adorn(room,id,fit);
  };
  const corners: [number,number][] = [[.17,.84],[.83,.84],[.16,.18],[.84,.19],[.21,.65],[.82,.64]];
  for (const level of project.design.floors) for (const room of level.rooms) {
    if (['Living','Bedroom','Dining','Office','Circulation'].includes(room.type)) {
      adorn(room,'walnut-royal-art',findWallSpace(room,.66,.046));
    }
    if (['Living','Bedroom'].includes(room.type)) {
      const rug=room.furniture.find(item=>['living-carpet','bedroom-rug'].includes(item.catalogId));
      if (rug) {
        const entry=catalog.find(item=>item.id==='walnut-royal-rug')!;
        Object.assign(rug,{catalogId:entry.id,name:entry.name});
      }
      addFloor(room,room.type==='Bedroom'?'walnut-royal-bench':'floor-lamp',corners);
      addFloor(room,room.type==='Bedroom'?'floor-lamp':'textured-silk-pouf',corners);
    }
    if (room.type==='Dining') {
      addFloor(room,'walnut-royal-console',corners);
      addFloor(room,'ph-potted_plant_04',corners);
    }
    if (room.type==='Bathroom' && room.depth>=2) {
      if (!room.furniture.some(item=>item.catalogId==='room-mirror'))
        adorn(room,'room-mirror',findWallSpace(room,.51,.04));
      if (!room.furniture.some(item=>item.catalogId==='utility-mat'))
        adorn(room,'utility-mat',{x:room.width*.5,z:room.depth*.62});
    }
    if (room.type==='Utility') adorn(room,'kitchen-upper',findWallSpace(room,1.35,.34));
    if (room.type==='Office') addFloor(room,'walnut-royal-console',corners);
    if (room.type==='Balcony' || room.type==='Courtyard') addFloor(room,'ph-potted_plant_04',corners);
  }
  for (const catalogId of ['walnut-royal-gates','walnut-royal-lighting'])
    project.design.budgetItems.push({id:crypto.randomUUID(),catalogId,quantity:1});
  return true;
}
export function createWalnutDuplex(owner: string) {
  const ft = (v: number) => v*.3048;
  const project = createProject({...defaults,name:walnutDuplexName,type:'Luxury 3 BHK duplex',location:'Hyderabad, Telangana',
    width:ft(40),depth:ft(60),unit:'ft',floorCount:2,budget:11200000,furnitureBudget:2100000,rate:32000,
    preferences:{...defaults.preferences,style:walnutDuplexStyle.name,interior:'Warm walnut, ivory stone and brass'},
    requirements:{...defaults.requirements,bedrooms:3,bathrooms:3,living:'15 × 16 ft open living',
      dining:'Open dining',kitchen:'Modular kitchen with separate utility',parking:'Car and two-wheeler parking',
      garden:'Rear garden and front planting',staircase:'Modern internal staircase',balcony:'Deep upper balcony'},
    estimatePreferences:'Illustrative two-storey estimate, excluding land. Layout follows the north-facing 40 × 60 ft reference.',
  },owner);
  const template = createDeccanHouse(owner).design.floors[0].rooms;
  const [ground,upper] = project.design.floors;
  const room = (level: typeof ground,name: string,type: string,x: number,z: number,w: number,d: number,source?: string) => {
    const sample = template.find(r=>r.name===source);
    const result: Room = {id:crypto.randomUUID(),floorId:level.id,name,type,x:ft(x),z:ft(z),width:ft(w),depth:ft(d),
      height:level.height,walls:['Balcony','Courtyard'].includes(type) ? [] : ['north','east','south','west'],
      openings:[],furniture:sample?.furniture.map(item=>({...item,id:crypto.randomUUID()})) ?? [],
      floorMaterial:sample?.floorMaterial ?? 'travertine',wallMaterial:'deccan-wall',ceilingMaterial:sample?.ceilingMaterial ?? 'ceiling-white'};
    level.rooms.push(result);
    return result;
  };
  const put = (r: Room,id: string,x: number,z: number,rotation=0) => {
    const entry=catalog.find(item=>item.id===id);
    if (!entry?.width || !entry.depth || !entry.height) throw new Error('Missing duplex furnishing '+id);
    r.furniture.push({id:crypto.randomUUID(),catalogId:id,name:entry.name,x,z,rotation,width:entry.width,depth:entry.depth,height:entry.height,
      ...(entry.model ? {model:entry.model} : {})});
  };
  const door = (r: Room,edge: Room['walls'][number],offset: number,width=3.2,open=true) =>
    r.openings.push({id:crypto.randomUUID(),kind:'door',edge,offset:ft(offset),width:ft(width),height:2.17,sill:0,open});
  const glass = (r: Room,edge: Room['walls'][number],offset: number,width: number,screen=false) =>
    r.openings.push({id:crypto.randomUUID(),kind:'window',edge,offset:ft(offset),width:ft(width),height:screen?.48:2.23,sill:screen?1.88:.30,open:false});

  const guest = room(ground,'Guest bedroom','Bedroom',5,18,12,14,'Bedroom 2');
  const living = room(ground,'Grand living room','Living',17,18,15,16,'Living room');
  const entry = room(ground,'Covered entry porch','Courtyard',17,12,10,6);
  const bath = room(ground,'Guest bathroom','Bathroom',5,32,7,8,'Common bathroom');
  const stair = room(ground,'Stair gallery','Circulation',5,40,10,10);
  const hall = room(ground,'Bedroom gallery','Circulation',12,34,5,6);
  const dining = room(ground,'Open dining room','Dining',17,34,10,12,'Dining room and entry');
  const kitchen = room(ground,'Modular kitchen','Kitchen',27,34,10,12,'Modular kitchen');
  const second = room(ground,'Bedroom 2','Bedroom',15,46,12,9,'Bedroom 3');
  const bath2 = room(ground,'Rear bathroom','Bathroom',27,46,5,9,'Master ensuite');
  const utility = room(ground,'Utility and laundry','Utility',32,46,5,9,'Laundry and utility');
  const garden = room(ground,'Rear garden court','Courtyard',5,50,10,5);
  door(living,'north',1.1,3.5,false); glass(living,'north',5,9);
  living.walls=living.walls.filter(edge=>edge!=='south');
  dining.walls=dining.walls.filter(edge=>edge!=='north');
  door(dining,'east',1,6);
  door(dining,'west',.85,3.5);
  door(guest,'east',11,2.6); door(guest,'south',4,2.6);
  door(bath,'east',3,3); door(dining,'south',.7,3.2); door(kitchen,'south',6,3);
  door(kitchen,'south',1,3); door(stair,'east',1.1,3.5);
  // A cross-passage links the social rooms to both the stairs and the front bedroom.
  const link=room(ground,'Cross passage','Circulation',15,40,2,6);
  door(dining,'west',7,3.1); door(hall,'south',3.1,1.75);
  const guestLink=room(ground,'Guest entry','Circulation',12,32,5,2);
  door(living,'west',14.15,1.68);
  door(guestLink,'south',1,3.25);
  glass(guest,'north',1.6,8.2); glass(guest,'west',2,7);
  glass(second,'south',1.1,8.2); glass(bath,'west',1,2.3,true); glass(bath2,'south',1.1,2.3,true);
  glass(utility,'south',1,2.5,true); glass(kitchen,'east',3.1,6.5);
  put(entry,'outdoor-bench',1,.48); put(garden,'outdoor-chair',.70,.75); put(garden,'patio-table',1.40,.77);
  second.furniture = second.furniture.filter(item => item.z+item.depth/2 < second.depth);
  for (const item of second.furniture) if (item.catalogId.startsWith('wardrobe')) item.z=1.75;
  bath2.furniture = [];
  put(bath2,'shower',1.02,.51); put(bath2,'toilet',.38,1.45,90); put(bath2,'vanity',1.20,2.26,-90);
  utility.furniture = []; put(utility,'deccan-washer',1.11,.57,-90); put(utility,'vanity',1.15,1.65,-90);

  const lounge = room(upper,'Upper lounge','Living',17,22,15,15,'Living room');
  const balcony = room(upper,'Recessed front balcony','Balcony',17,16,15,6);
  const primary = room(upper,'Primary suite','Bedroom',17,41,16,14,'Master bedroom');
  const landing = room(upper,'Upper stair gallery','Circulation',5,38,12,12);
  const corridor = room(upper,'Suite passage','Circulation',17,37,16,4);
  const dress = room(upper,'Walk-in dressing room','Office',5,50,12,5);
  const ensuite = room(upper,'Primary ensuite','Bathroom',9,29,8,9,'Master ensuite');
  const study = room(upper,'Walnut library and study','Office',5,18,12,11);
  door(lounge,'north',5,4,false); glass(lounge,'north',9.4,4.6);
  door(lounge,'west',1,3.3);
  door(lounge,'south',1.15,4); door(primary,'north',1,3.4);
  door(primary,'west',10,3.2);
  door(corridor,'west',1.2,2.65); door(landing,'north',5,3.6); door(dress,'north',4,3.4);
  glass(primary,'south',1.3,10); glass(ensuite,'west',2,2.5,true);
  glass(study,'north',1.55,8.8);
  for (const item of ensuite.furniture) if (item.z > 2) item.z-=.56;
  put(study,'ph-wooden_table_02',1.28,2.69);
  put(study,'ph-dining_chair_02',1.28,2.05);
  put(study,'ph-wooden_bookshelf_worn',2.78,3.08);
  put(study,'ph-mid_century_lounge_chair',.68,.85,30);
  put(study,'ph-coffee_table_round_01',1.51,1.04);
  put(dress,'deccan-wardrobe',1.01,.40,180); put(dress,'room-mirror',3.45,.73,-90);
  put(balcony,'outdoor-chair',.66,.78); put(balcony,'patio-table',1.52,.78); put(balcony,'outdoor-chair',2.38,.78,180);
  put(primary,'ph-modern_arm_chair_01',4.21,3.44,-30); put(primary,'ph-side_table_01',3.55,3.52);
  project.design.stairs.push({id:crypto.randomUUID(),from:ground.id,to:upper.id,x:ft(7),z:ft(40.3),width:ft(4),depth:ft(9.25)});
  project.design.budgetItems.push({id:crypto.randomUUID(),catalogId:'deccan-curtains',quantity:2},
    {id:crypto.randomUUID(),catalogId:'deccan-portal',quantity:1});
  fitWalnutPorch(project);
  furnishWalnutRoyal(project);
  updateWalnutInterior(project);
  return project;
}
