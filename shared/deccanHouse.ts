import { catalog } from './catalog';
import { deccanStyle } from './houseStyles';
import type { BuildingProject, Room } from './model';
import { createProject, defaults } from './project';

export const deccanHouseName = 'Deccan Residence · 40 × 30 ft · 3 BHK';
const ft = (value: number) => value * .3048;

export function refineDeccanFrontage(project: BuildingProject) {
  const living = project.design.floors[0].rooms.find(room => room.type === 'Living');
  const window = living?.openings.find(opening => opening.edge === 'north' && opening.kind === 'window' &&
    Math.abs(opening.width-ft(8.8)) < 1e-5 && Math.abs(opening.height-1.76) < 1e-5);
  if (!living || !window || living.width < ft(12.5) || living.height < 2.76) return false;
  Object.assign(window,{offset:ft(.76),width:ft(10.65),height:2.38,sill:.21});
  return true;
}

export function createDeccanHouse(owner: string) {
  const project = createProject({
    ...defaults, name:deccanHouseName, type:'Single-floor 3 BHK', location:'Hyderabad, Telangana',
    unit:'ft', width:ft(40), depth:ft(30), floorCount:1, budget:4950000, furnitureBudget:1050000, rate:27900,
    requirements:{ ...defaults.requirements, bedrooms:3, bathrooms:2, parking:'', garden:'Front planted strip',
      balcony:'Covered front sit-out', staircase:'', living:'Open living and dining', kitchen:'Modular kitchen with laundry',
      dining:'Four seats', storage:'Full-height master wardrobe and storage in both secondary bedrooms',
      additional:'Land cost excluded. Compact concept adapted to the exact 40 × 30 ft plot. Confirm setbacks for the actual site.' },
    preferences:{ ...defaults.preferences, style:deccanStyle.name, interior:'Warm walnut and sand',
      exterior:'White flat-roof volumes, walnut-look portal and masonry compound wall',
      materials:'Marble-look vitrified tile, walnut and textured mineral paint' },
    estimatePreferences:'Indicative concept estimate. Land excluded. Shell and basic services allowance excludes separately itemized finishes, windows, joinery, furnishing and site works.',
  },owner);
  const level = project.design.floors[0];
  level.height = 2.95;
  const add = (name: string, type: string, x: number, z: number, w: number, d: number, floorMaterial = 'deccan-tile'): Room => {
    const room: Room = { id:crypto.randomUUID(),floorId:level.id,name,type,x:ft(x),z:ft(z),width:ft(w),depth:ft(d),height:level.height,
      walls:type === 'Courtyard' ? [] : ['north','east','south','west'], openings:[],furniture:[],
      floorMaterial,wallMaterial:'deccan-wall',ceilingMaterial:type === 'Living' ? 'deccan-cove' : 'ceiling-white' };
    level.rooms.push(room);
    return room;
  };
  const aperture = (room: Room, edge: Room['walls'][number], kind: 'door'|'window', start: number, width: number,
    height: number, sill = 0, open = false) => room.openings.push({
      id:crypto.randomUUID(),edge,kind,offset:ft(start),width:ft(width),height,sill,open,
    });
  const door = (r: Room,e: Room['walls'][number],o: number,w: number,open = true) => aperture(r,e,'door',o,w,2.16,0,open);
  const glass = (r: Room,e: Room['walls'][number],o: number,w: number) => aperture(r,e,'window',o,w,1.76,.60);
  const vent = (r: Room,e: Room['walls'][number],o: number) => aperture(r,e,'window',o,2.5,.50,1.79);
  const put = (r: Room,id: string,x: number,z: number,rotation = 0) => {
    const item = catalog.find(entry => entry.id === id);
    if (!item?.width || !item.depth || !item.height) throw new Error('Missing Deccan furnishing ' + id);
    r.furniture.push({ id:crypto.randomUUID(),catalogId:id,name:item.name,x,z,rotation,
      width:item.width,depth:item.depth,height:item.height,...(item.model ? {model:item.model}: {}) });
  };
  const living = add('Living room','Living',1,3,12.5,12);
  const dining = add('Dining room and entry','Dining',13.5,3,9.5,12);
  const kitchen = add('Modular kitchen','Kitchen',23,3,10,12);
  const utility = add('Laundry and utility','Utility',33,3,6,5.4,'porcelain');
  const common = add('Common bathroom','Bathroom',33,8.4,6,6.6,'porcelain');
  const hall = add('Bedroom passage','Circulation',1,15,38,3.4);
  const primary = add('Master bedroom','Bedroom',1,18.4,11.5,10.6,'walnut');
  const ensuite = add('Master ensuite','Bathroom',12.5,18.4,5.5,10.6,'porcelain');
  const second = add('Bedroom 2','Bedroom',18,18.4,10.5,10.6,'oak');
  const third = add('Bedroom 3','Bedroom',28.5,18.4,10.5,10.6,'oak');
  const porch = add('Covered front sit-out','Courtyard',12.5,.58,10.5,2.42,'travertine');
  glass(living,'north',1.25,8.8);
  door(dining,'north',2.3,3.45,false);
  living.walls = living.walls.filter(edge => edge !== 'east');
  dining.walls = dining.walls.filter(edge => edge !== 'west');
  door(dining,'east',1,5.8);
  door(dining,'south',1,3.35);
  door(kitchen,'east',.85,2.5);
  glass(kitchen,'north',2.3,5.7);
  vent(utility,'north',1.1);
  door(common,'south',.55,2.75);
  vent(common,'east',1.2);
  door(primary,'north',8,2.9);
  door(primary,'east',3,2.66);
  glass(primary,'south',1,8.4);
  vent(ensuite,'south',1.35);
  door(second,'north',.45,2.8);
  glass(second,'south',1.05,7.9);
  door(third,'north',.45,2.8);
  glass(third,'south',1.05,7.9);
  vent(hall,'east',.4);

  put(living,'living-carpet',1.89,1.77);
  put(living,'deccan-sectional',1.83,1.06,180);
  put(living,'ph-coffee_table_round_01',1.99,2.08);
  put(living,'deccan-media',1.9,3.43);
  put(living,'living-oled',1.91,3.55);
  put(living,'room-wall-art',.10,2.45,90);
  put(living,'ph-potted_plant_04',.34,3.25);
  put(dining,'deccan-dining',1.55,2.05,90);
  for (const x of [.91,2.19]) for (const z of [1.71,2.39])
    put(dining,'ph-dining_chair_02',x,z,x < 1 ? 90 : -90);
  put(dining,'room-wall-art',2.19,3.53);
  put(kitchen,'kitchen-counter',2.70,2.38,-90);
  put(kitchen,'kitchen-upper',2.84,2.42,-90);
  put(kitchen,'cooktop-standard',1.99,3.30);
  put(kitchen,'kitchen-storage',1.26,3.34);
  put(kitchen,'fridge-standard',.41,3.27);
  put(kitchen,'kitchen-runner',1.75,2.23);
  put(utility,'deccan-washer',1.43,.43,-90);
  put(utility,'vanity',1.41,1.17,-90);
  put(utility,'kitchen-upper',1.54,.90,-90);
  for (const r of [ensuite, common]) {
    put(r,'shower-standard',r.width-.50,.49);
    put(r,'toilet',.36,.52,90);
    put(r,'vanity-standard',r.width-.27,r.depth-.62,-90);
    put(r,'room-mirror',r.width-.091,r.depth-.62,-90);
    put(r,'utility-mat',r.width/2,r.depth-.48);
  }
  put(primary,'deccan-king',1.48,1.38,180);
  put(primary,'nightstand',.30,.35,180);
  put(primary,'deccan-wardrobe',.34,2.16,90);
  put(primary,'room-mirror',2.99,3.10);
  put(primary,'bedroom-rug',1.86,1.75);
  for (const [r,bed,chair] of [[second,'bed','ph-mid_century_lounge_chair'],[third,'single-bed','ph-modern_arm_chair_01']] as const) {
    put(r,bed,2.02,1.23,180);
    put(r,'nightstand',.90,.43,180);
    put(r,'wardrobe-standard',.34,2.30,90);
    put(r,'bedroom-rug',1.86,1.87);
    put(r,'room-wall-art',r.width-.11,1.50,-90);
    if (r === third) put(r,chair,2.60,2.69,180);
  }
  put(porch,'outdoor-bench',.76,.34,180);
  put(porch,'ph-potted_plant_04',2.93,.35);
  project.design.budgetItems.push(
    {id:crypto.randomUUID(),catalogId:'deccan-curtains',quantity:1,roomId:primary.id},
    {id:crypto.randomUUID(),catalogId:'deccan-portal',quantity:1},
  );
  refineDeccanFrontage(project);
  return project;
}
