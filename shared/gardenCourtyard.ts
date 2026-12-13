import { calculateBudget, catalog } from './catalog';
import type { BuildingProject, Room } from './model';

export function rebuildGardenCourtyard(project: BuildingProject) {
  if (project.info.preferences.style!=='Garden Modern' || project.info.floorCount!==1 ||
    project.design.floors[0].rooms.some(r=>r.name==='Central planted courtyard')) return false;
  const level=project.design.floors[0];
  if (project.info.width<21 || project.info.depth<22.3) return false;
  const room=(name:string,type:string,x:number,z:number,width:number,depth:number):Room=>{
    const r:Room={id:crypto.randomUUID(),floorId:level.id,name,type,x,z,width,depth,height:level.height,
      walls:type==='Courtyard'?[]:['north','east','south','west'],openings:[],furniture:[],
      wallMaterial:type==='Bathroom'?'garden-studio-accent':'garden-studio-wall',
      floorMaterial:['Kitchen','Bathroom','Courtyard'].includes(type)?'garden-studio-tile':'garden-studio-floor',
      ceilingMaterial:'garden-studio-ceiling'};
    return r;
  };
  const opening=(r:Room,edge:Room['walls'][number],kind:'door'|'window',offset:number,width:number,screen=false,open=true)=>{
    r.openings.push({id:crypto.randomUUID(),edge,kind,offset,width,open:kind==='door'&&open,
      height:kind==='door'?2.2:screen?.47:2.04,sill:kind==='door'?0:screen?1.78:.37});
  };
  const door=(r:Room,edge:Room['walls'][number],offset:number,width=1,open=true)=>opening(r,edge,'door',offset,width,false,open);
  const glass=(r:Room,edge:Room['walls'][number],offset:number,width:number,screen=false)=>opening(r,edge,'window',offset,width,screen);
  const put=(r:Room,id:string,x:number,z:number,rotation=0)=>{
    const e=catalog.find(item=>item.id===id);
    if (!e?.width || !e.depth || !e.height) throw new Error('Garden House missing furnishing '+id);
    r.furniture.push({id:crypto.randomUUID(),catalogId:id,name:e.name,width:e.width,depth:e.depth,height:e.height,x,z,rotation,
      ...(e.model?{model:e.model}:{})});
  };
  const living=room('Garden living room','Living',1.4,6.1,5.2,4.4);
  const dining=room('Courtyard dining','Dining',6.6,6.1,4.0,4.4);
  const kitchen=room('Open garden kitchen','Kitchen',10.6,6.1,4.2,4.4);
  const courtyard=room('Central planted courtyard','Courtyard',8.15,10.5,4.8,5.05);
  const primary=room('West garden suite','Bedroom',1.4,10.5,4.8,4.95);
  const guest=room('East garden suite','Bedroom',14.9,10.5,4.8,4.95);
  const westBath=room('West suite attached bathroom','Bathroom',6.2,11.55,1.95,3.55);
  const eastBath=room('East suite attached bathroom','Bathroom',12.95,11.55,1.95,3.55);
  const westLink=room('West courtyard passage','Circulation',6.2,10.5,1.95,1.05);
  const eastLink=room('East courtyard passage','Circulation',12.95,10.5,1.95,1.05);
  const garden=room('Backyard orchard and outdoor dining','Courtyard',1.4,16,18.3,6.1);
  garden.floorMaterial='garden-court-lawn';
  level.rooms=[living,dining,kitchen,courtyard,primary,guest,westBath,eastBath,westLink,eastLink,garden];
  level.name='Ground floor · Courtyard garden';
  door(dining,'north',1.42,1.12,false);
  door(living,'east',.75,2.50);
  door(dining,'east',.72,2.35);
  door(dining,'south',1.83,1.64);
  door(kitchen,'south',2.66,1.08);
  door(living,'south',3.04,1.07);
  door(guest,'west',.07,.89);
  door(primary,'east',1.50,.95,false);
  door(guest,'west',1.54,.93,false);
  door(primary,'south',3.50,1.0,false);
  door(guest,'south',.36,.96,false);
  door(dining,'south',.40,.95);
  glass(living,'north',.55,3.68); glass(dining,'north',2.78,.91);
  glass(kitchen,'north',.35,3.22); glass(kitchen,'east',1.0,2.31);
  glass(primary,'west',.90,2.95); glass(primary,'south',.48,2.66);
  glass(guest,'east',.83,2.96); glass(guest,'south',1.65,2.70);
  glass(westBath,'south',.67,.69,true); glass(eastBath,'south',.56,.79,true);

  put(living,'garden-studio-sofa',2.38,1.23,180);
  put(living,'garden-studio-rug',2.55,2.34);
  put(living,'garden-studio-coffee',2.55,2.38);
  put(living,'garden-studio-lounge',3.97,2.46,38);
  put(living,'garden-studio-media',2.46,4.06);
  put(living,'garden-studio-screen',2.46,4.29);
  put(living,'garden-studio-lamp',.69,2.50);
  put(dining,'garden-studio-dining',2.0,2.35);
  put(dining,'garden-studio-chair',1.44,1.58,180);
  put(dining,'garden-court-chair-rush',2.55,1.58,180);
  put(dining,'garden-court-chair-linen',1.44,3.12);
  put(dining,'garden-court-chair-oak',2.55,3.12);
  put(dining,'garden-court-buffet',.31,2.24,90);
  put(kitchen,'garden-studio-counter',2.65,4.01);
  put(kitchen,'garden-studio-upper',2.87,.27,180);
  put(kitchen,'garden-studio-fridge',3.74,.54,-90);
  put(kitchen,'garden-studio-cooktop',3.79,2.42,-90);
  put(kitchen,'garden-court-dishwasher',1.24,4.01);
  put(kitchen,'garden-court-prep',1.88,2.17,90);
  put(kitchen,'garden-studio-pantry',3.81,1.47,-90);
  put(primary,'garden-studio-bed',2.15,1.36,180);
  put(primary,'garden-studio-nightstand',.94,.62,180);
  put(primary,'garden-studio-wardrobe',.36,3.19,90);
  put(primary,'garden-studio-bedRug',2.1,2.09);
  put(primary,'garden-studio-mirror',.91,.103,180);
  put(primary,'garden-court-window-bench',2.26,4.60);
  put(guest,'garden-court-guest-bed',2.66,1.38,180);
  put(guest,'garden-court-guest-dresser',4.42,2.15,-90);
  put(guest,'garden-court-reading-chair',3.88,3.99,215);
  put(guest,'garden-court-woven-rug',2.54,2.45);
  put(guest,'garden-court-guest-mirror',3.93,.10,180);
  put(westBath,'garden-studio-shower',1.39,2.97);
  put(westBath,'garden-studio-toilet',.35,2.91,90);
  put(westBath,'garden-studio-vanity',.58,.36,180);
  put(westBath,'garden-court-bath-mirror',.58,.10,180);
  put(westBath,'garden-court-bath-heater',1.74,2.18,-90);
  put(eastBath,'garden-court-brass-shower',.53,2.93);
  put(eastBath,'garden-court-guest-wc',1.55,2.74,-90);
  put(eastBath,'garden-court-guest-vanity',1.31,.37,180);
  put(eastBath,'garden-court-guest-bath-mirror',1.31,.10,180);
  put(eastBath,'garden-court-guest-heater',.21,2.12,90);
  put(westLink,'garden-court-west-runner',1.03,.53,90);
  put(eastLink,'garden-court-east-runner',.92,.53,90);
  put(courtyard,'garden-court-sculptural-bench',.74,3.68,90);
  put(courtyard,'garden-court-jasmine',4.27,3.81);
  put(courtyard,'garden-court-fern',.50,.50);
  put(courtyard,'garden-court-palm',4.15,1.18);
  put(garden,'garden-court-orchard-table',9.15,3.43);
  for(const [id,x,z,angle] of [
    ['garden-court-outdoor-jute',8.64,2.59,180],['garden-court-outdoor-wire',9.65,2.59,180],
    ['garden-court-outdoor-ash',8.64,4.29,0],['garden-court-outdoor-rope',9.65,4.29,0],
  ] as const) put(garden,id,x,z,angle);
  put(garden,'garden-court-citrus',2.05,3.61); put(garden,'garden-court-guava',16.23,3.65);
  put(garden,'garden-court-ginger',6.31,5.43); put(garden,'garden-court-lavender',11.95,5.51);
  put(garden,'garden-court-lantern',8.05,4.91);
  project.design.stairs=[];
  project.design.camera=[];
  project.design.budgetItems=[{id:crypto.randomUUID(),catalogId:'garden-court-site',quantity:1}];
  project.info.requirements={...project.info.requirements,bedrooms:2,bathrooms:2,garden:'Central planted courtyard and rear orchard',
    parking:'Car porch and separate two-wheeler bay',kitchen:'Open modular kitchen with prep island and dishwasher',balcony:''};
  project.info.preferences.exterior='Celadon garden pavilion with an open-to-sky court';
  project.info.furnitureBudget=Math.max(project.info.furnitureBudget,Math.ceil(calculateBudget(project).furnitureTotal/10000)*10000);
  return true;
}
