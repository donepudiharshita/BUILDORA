import { catalog, modernFurnitureRole } from './catalog';
import { modernItemId, type ModernCollection } from './modernCollections';
import type { HouseStyle } from './houseStyles';
import type { BuildingProject, Room } from './model';
import { addGalleryPujaAndPlanting, completeGalleryRoyal } from './galleryRoyal';
import { rebuildGardenCourtyard } from './gardenCourtyard';
import { createProject, defaults, furnishLivingRoom } from './project';

type Space = [name: string, type: string, width: number];
type Level = BuildingProject['design']['floors'][number];
const bedroom = (name: string, width: number): Space => [name, 'Bedroom', width];
const bath = (name: string, width: number): Space => [name, 'Bathroom', width];
const stairs: Space = ['Stair hall', 'Circulation', 3.2];

export const modernHomes = [
  { name: 'Garden House', bedrooms: 2, living: 6, front: 5.4, rear: [
    bedroom('Primary bedroom', 5.2), bedroom('Bedroom 2', 4.8), bath('Garden bathroom', 3.2),
  ] },
  { name: 'Pavilion House', bedrooms: 3, living: 7.2, front: 5.7, rear: [
    bedroom('Primary bedroom', 5.6), bedroom('Bedroom 2', 4.6), bedroom('Bedroom 3', 4.5), bath('Family bathroom', 2.8),
  ] },
  { name: 'Terrace House', bedrooms: 4, living: 7.6, front: 6.1, rear: [
    bedroom('Guest bedroom', 5.3), bath('Guest bathroom', 2.7), ['Study', 'Office', 6.6], stairs,
  ], upperInset: 3.2 },
  { name: 'Gallery House', bedrooms: 5, living: 8.4, front: 6.5, rear: [
    bedroom('Bedroom 4', 5.3), bedroom('Bedroom 5', 5.2), bath('Guest bathroom', 3.1), ['Study', 'Office', 4.2], stairs,
  ], upperInset: 4.6 },
] satisfies { name: string; bedrooms: number; living: number; front: number; rear: Space[]; upperInset?: number }[];

function furnish(room: Room, id: string, x: number, z: number, rotation = 0) {
  const entry = catalog.find(item => item.id === id);
  if (!entry?.width || !entry.depth || !entry.height) throw new Error('Missing furniture dimensions for ' + id);
  room.furniture.push({ id: crypto.randomUUID(), catalogId: id, name: entry.name, x, z, rotation,
    width: entry.width, depth: entry.depth, height: entry.height, ...(entry.model ? { model: entry.model } : {}) });
}

function stage(room: Room) {
  const { width: w, depth: d } = room;
  const put = (id: string, x: number, z: number, rotation = 0) => furnish(room, id, x, z, rotation);
  switch (room.type) {
    case 'Living':
      furnishLivingRoom(room);
      for (const item of room.furniture) {
        item.x *= w / 6;
        item.z *= d / 5;
      }
      put('ph-potted_plant_02', .62, .6);
      break;
    case 'Dining':
      put('rug', w / 2, d / 2);
      put('ph-dining_table', w / 2, d / 2);
      for (const side of [-1, 1]) {
        for (const offset of [-.45, .45]) put('ph-dining_chair_02', w / 2 + offset, d / 2 + side * .74, side === 1 ? 180 : 0);
        put('ph-dining_chair_02', w / 2 + side * 1.11, d / 2, side === 1 ? -90 : 90);
      }
      put('room-wall-art', w - .55, d - .11);
      break;
    case 'Kitchen':
      put('kitchen-counter', w - .36, 1.6, -90);
      put('kitchen-upper', w - .22, 1.6, -90);
      put('cooktop', w - .36, 3.05, -90);
      put('fridge', w - .43, d - .63, -90);
      put('pantry', w - 1.27, d - .34);
      put('kitchen-storage', w - 2.03, d - .34);
      put('kitchen-runner', w - 1.23, 2.12);
      break;
    case 'Bedroom':
      put('bedroom-rug', w / 2, d / 2);
      put('bed', w / 2, 1.3, 180);
      put('nightstand', w / 2 - 1.19, .54, 180);
      put('nightstand', w / 2 + 1.19, .54, 180);
      put('wardrobe', w - .36, d - 1.06, -90);
      put('room-wall-art', w / 2, .10, 180);
      put('ph-modern_arm_chair_01', .64, d - .72, 45);
      break;
    case 'Bathroom':
      put('vanity', .55, d - .34);
      put('room-mirror', .55, d - .10);
      put('toilet', w - .46, d - .46);
      put('shower', w - .55, d / 2);
      put('utility-mat', .55, d - 1.02);
      break;
    case 'Office':
      put('ph-wooden_table_02', w / 2, d - .52);
      put('ph-dining_chair_02', w / 2, d - 1.19);
      put('ph-wooden_bookshelf_worn', .65, d - .25);
      break;
  }
}

export function redesignGallery(project: BuildingProject) {
  if (project.info.preferences.style !== 'Gallery Modern' || project.design.floors.length !== 2) return false;
  const [ground,upper]=project.design.floors;
  const original=project.design.stairs.find(stair=>stair.from===ground.id && stair.to===upper.id);
  const stairHall=upper.rooms.find(room=>room.name==='Stair hall');
  if (!original || !stairHall) return false;
  const top: typeof upper={id:crypto.randomUUID(),name:'Second floor · Sky lounge',elevation:upper.elevation+3,height:2.8,rooms:[]};
  const add=(name:string,type:string,x:number,z:number,width:number,depth:number):Room=>{
    const room:Room={id:crypto.randomUUID(),floorId:top.id,name,type,x,z,width,depth,height:top.height,
      walls:type==='Balcony'?[]:['north','east','south','west'],openings:[],furniture:[],
      wallMaterial:type==='Living'?'gallery-ink-paint':'gallery-shell-paint',
      floorMaterial:type==='Balcony'?'slate':'walnut',ceilingMaterial:'ceiling-white'};
    top.rooms.push(room);
    return room;
  };
  const {x,z,width,depth}=stairHall;
  const landing=add('Sky lounge stair landing','Circulation',x,z,width,depth);
  const lounge=add('Sky lounge and listening room','Living',x-7.8,z,7.8,depth);
  const terrace=add('Bronze pergola terrace','Balcony',x-7.8,z-4.25,7.8,4.25);
  const connect=(room:Room,edge:Room['walls'][number],offset:number,w:number,open=true)=>
    room.openings.push({id:crypto.randomUUID(),edge,kind:'door',offset,width:w,height:2.2,sill:0,open});
  connect(lounge,'east',4.45,1.15);
  connect(lounge,'north',3.45,1.45,false);
  for (const offset of [.48,5.32]) lounge.openings.push({id:crypto.randomUUID(),edge:'north',kind:'window',
    offset,width:1.95,height:2.14,sill:.35,open:false});
  landing.openings.push({id:crypto.randomUUID(),edge:'south',kind:'window',offset:.87,width:1.46,height:1.60,sill:.65,open:false});
  furnish(lounge,'gallery-entertainment-seat',3.18,1.62,180);
  furnish(lounge,'gallery-studio-rug',3.18,2.77);
  furnish(lounge,'gallery-studio-coffee',3.16,2.86);
  furnish(lounge,'gallery-studio-screen',3.18,depth-.12);
  furnish(lounge,'gallery-studio-media',3.18,depth-.31);
  furnish(lounge,'gallery-studio-lounge',5.0,3.32,-35);
  furnish(lounge,'gallery-studio-shelf',.36,4.12,90);
  furnish(terrace,'gallery-studio-terraceSeat',1.1,1.33,45);
  furnish(terrace,'gallery-studio-terraceSeat',2.55,1.33,-45);
  furnish(terrace,'gallery-studio-terraceTable',1.83,1.64);
  furnish(terrace,'gallery-studio-plant',6.95,.60);
  furnish(terrace,'gallery-terrace-lantern',.46,.62);
  furnish(landing,'gallery-studio-art',width-.13,depth-1.03,-90);
  project.design.stairs.push({...original,id:crypto.randomUUID(),from:upper.id,to:top.id,x:x+1.76});
  project.design.floors.push(top);
  project.info.floorCount=3;
  project.info.furnitureBudget+=350000;
  project.info.requirements.balcony='Upper terrace and second-floor pergola terrace';
  project.info.preferences.exterior='Warm ivory plaster, deep petrol blue bands and bronze screening';
  for (const level of [ground,upper]) for (const room of level.rooms) if (room.walls.length)
    room.wallMaterial = room.type==='Living' || room.type==='Dining' ? 'gallery-ink-paint' : 'gallery-shell-paint';
  project.design.budgetItems.push({id:crypto.randomUUID(),catalogId:'gallery-rainscreen',quantity:1});
  return true;
}

export function gardenGalleryTerraces(project: BuildingProject) {
  if (project.info.preferences.style!=='Gallery Modern') return false;
  const [,upper,top]=project.design.floors;
  const deck=upper?.rooms.find(room=>room.name==='Upper terrace');
  const landing=upper?.rooms.find(room=>room.name==='Upper landing');
  const sky=top?.rooms.find(room=>room.name==='Bronze pergola terrace');
  if (!deck || !landing || !sky || deck.width>2.25 || upper.rooms.some(room=>room.name==='Garden terrace access')) return false;
  upper.rooms.push({...deck,id:crypto.randomUUID(),name:'Garden terrace access',x:deck.x+deck.width,
    z:landing.z,width:landing.x-deck.x-deck.width,depth:landing.depth,walls:[],openings:[],furniture:[]});
  furnish(deck,'gallery-terrace-ferns',.31,3.66,90);
  furnish(deck,'gallery-terrace-herbs',1.07,.32);
  furnish(deck,'gallery-terrace-palms',.36,5.64);
  furnish(sky,'gallery-terrace-ferns',5.66,.46);
  furnish(sky,'gallery-terrace-herbs',6.64,2.03);
  furnish(sky,'gallery-terrace-palms',7.25,3.52);
  project.info.furnitureBudget+=45000;
  return true;
}

export function extendGallerySkyDeck(project: BuildingProject) {
  if (project.info.preferences.style!=='Gallery Modern') return false;
  const [,upper,top]=project.design.floors;
  const sky=top?.rooms.find(room=>room.name==='Bronze pergola terrace');
  const landing=upper?.rooms.find(room=>room.name==='Upper landing');
  const bedroom=upper?.rooms.find(room=>room.name==='Primary bedroom');
  const stair=upper?.rooms.find(room=>room.name==='Stair hall');
  if (!sky || !landing || !bedroom || !stair || top.rooms.some(room=>room.name==='West roof deck')) return false;
  const right=landing.x+landing.width, back=stair.z+stair.depth;
  const skyRight=sky.x+sky.width, skyBack=sky.z+sky.depth;
  const areas=[
    {name:'West roof deck',x:landing.x,z:bedroom.z,width:sky.x-landing.x,depth:back-bedroom.z},
    {name:'Front roof deck',x:sky.x,z:bedroom.z,width:right-sky.x,depth:sky.z-bedroom.z},
    {name:'East roof deck',x:skyRight,z:sky.z,width:right-skyRight,depth:skyBack-sky.z},
  ];
  if (areas.some(area=>area.width<=.1 || area.depth<=.1)) return false;
  for (const area of areas) {
    top.rooms.push({...sky,...area,id:crypto.randomUUID(),walls:[],openings:[],furniture:[]});
  }
  project.design.budgetItems.push({id:crypto.randomUUID(),catalogId:'gallery-roof-waterproofing',
    quantity:areas.reduce((sum,area)=>sum+area.width*area.depth,0)});
  return true;
}

export function furnishGalleryEssentials(project: BuildingProject) {
  if (project.info.preferences.style !== 'Gallery Modern' || project.design.floors.length !== 3 ||
      project.design.budgetItems.some(item=>item.catalogId==='gallery-media-upgrade')) return false;
  const [ground,upper]=project.design.floors;
  const primary=upper.rooms.find(room=>room.name==='Primary bedroom');
  const deck=upper.rooms.find(room=>room.name==='Upper terrace');
  if (!primary || !deck || deck.width<4.55) return false;
  const ensuite:Room={id:crypto.randomUUID(),floorId:upper.id,name:'Primary attached bathroom',type:'Bathroom',
    x:primary.x-2.4,z:primary.z,width:2.4,depth:3.35,height:upper.height,walls:['north','east','south','west'],
    openings:[{id:crypto.randomUUID(),edge:'north',kind:'window',offset:.74,width:.82,height:.50,sill:1.83,open:false}],
    furniture:[],floorMaterial:'gallery-studio-tile',wallMaterial:'gallery-shell-paint',ceilingMaterial:'ceiling-white'};
  primary.openings.push({id:crypto.randomUUID(),edge:'west',kind:'door',offset:1.25,width:.93,height:2.2,sill:0,open:false});
  deck.width-=2.4;
  for (const item of deck.furniture) item.x=Math.min(item.x,deck.width-item.width/2-.04);
  upper.rooms.push(ensuite);
  furnish(ensuite,'gallery-ensuite-tub',1.20,.51);
  furnish(ensuite,'gallery-studio-toilet',.43,1.50,90);
  furnish(ensuite,'gallery-studio-vanity',.59,3.04);
  furnish(ensuite,'gallery-studio-mirror',.59,3.24);
  furnish(ensuite,'gallery-studio-mat',1.18,2.33);
  let bedroomIndex=0;
  for (const level of project.design.floors) for (const room of level.rooms) {
    if (room.type==='Bedroom') {
      const id='gallery-bed-suite-'+bedroomIndex++;
      const bed=room.furniture.find(item=>item.catalogId==='gallery-studio-bed');
      const replacement=catalog.find(item=>item.id===id);
      if (bed && replacement) Object.assign(bed,{catalogId:id,name:replacement.name});
      // The south wall is the viewing wall upstairs. Side walls keep the rear bedroom glazing clear.
      const upstairs=level===upper;
      furnish(room,'gallery-bedroom-screen',upstairs ? room.width*.49 : room.width-.105,
        upstairs ? room.depth-.105 : room.depth*.38,upstairs ? 0 : -90);
      if (room!==primary) furnish(room,'gallery-studio-mirror',.105,room.depth*.47,90);
      else furnish(room,'gallery-studio-mirror',room.width-.105,room.depth*.48,-90);
    }
    if (room.type==='Bathroom') {
      furnish(room,'gallery-geyser',room.width-.22,room.depth-.62,-90);
      furnish(room,'gallery-towel-rail',.13,room.depth*.68,90);
    }
  }
  const kitchen=ground.rooms.find(room=>room.type==='Kitchen');
  if (kitchen) {
    furnish(kitchen,'gallery-dishwasher',.36,3.79,90);
    furnish(kitchen,'gallery-microwave',kitchen.width-.23,1.40,-90);
    furnish(kitchen,'gallery-hood',.23,3.05,90);
  }
  for (const catalogId of ['gallery-media-upgrade','gallery-hall-drapes'])
    project.design.budgetItems.push({id:crypto.randomUUID(),catalogId,quantity:1});
  project.info.requirements.bathrooms=4;
  project.info.furnitureBudget+=425000;
  return true;
}

export function createModernHome(spec: (typeof modernHomes)[number], style: HouseStyle, collection: ModernCollection, ownerId: string): BuildingProject {
  const { width, depth, floors } = style;
  const { rear, front, bedrooms } = spec;
  const inset = spec.upperInset ?? 0;
  const project = createProject({
    ...defaults, name: spec.name + ' · ' + bedrooms + ' Bedrooms', type: 'Modern House', location: '',
    width: width + 8, depth: depth + 10.5, floorCount: floors,
    preferences: { ...defaults.preferences, style: style.name, interior: collection.name,
      materials: collection.floor + ' and ' + collection.tile, palette: collection.wall + ' and ' + collection.accent },
    requirements: { ...defaults.requirements, bedrooms, bathrooms: floors === 2 ? 3 : 1,
      parking: 'Car and two-wheeler parking', garden: 'Front and rear gardens',
      balcony: inset ? 'Upper terrace' : '', staircase: inset ? 'Modern open stair' : '' },
    budget: width * depth * floors * 42000, furnitureBudget: bedrooms * 160000 + 420000,
  }, ownerId);
  const [ground, upper] = project.design.floors;
  const x = 4, z = 6.3, hallDepth = 1.85;
  const hallZ = z + front, rearZ = hallZ + hallDepth;
  const rearDepth = depth - front - hallDepth;
  const room = (level: Level, [name, type, roomWidth]: Space, x: number, z: number, depth: number): Room => {
    const space: Room = { id: crypto.randomUUID(), floorId: level.id, name, type, x, z, width: roomWidth, depth,
      height: level.height, walls: ['Balcony','Courtyard'].includes(type) ? [] : ['north','east','south','west'], openings: [], furniture: [],
      floorMaterial: modernItemId(collection, ['Bathroom','Kitchen','Balcony','Courtyard'].includes(type) ? 'tile' : 'floor'),
      wallMaterial: modernItemId(collection, ['Living','Dining','Office'].includes(type) ? 'accent' : 'wall'),
      ceilingMaterial: modernItemId(collection, 'ceiling') };
    level.rooms.push(space);
    return space;
  };
  const row = (level: Level, spaces: Space[], startX: number, z: number, depth: number) => {
    let nextX = startX;
    return spaces.map(space => {
      const built = room(level, space, nextX, z, depth);
      nextX += space[2];
      return built;
    });
  };
  const door = (room: Room, edge: Room['walls'][number], offset: number, width = .95, open = true) =>
    room.openings.push({ id: crypto.randomUUID(), kind: 'door', edge, offset, width, height: 2.2, sill: 0, open });
  const glaze = (room: Room, edge: 'north' | 'south', offset: number, width: number, privacy = false) =>
    room.openings.push({ id: crypto.randomUUID(), kind: 'window', edge, offset, width,
      height: privacy ? .52 : 2.2, sill: privacy ? 1.68 : .32, open: false });
  const connectRow = (rooms: Room[], frontFacing: boolean) => {
    for (const space of rooms) {
      const inner = frontFacing ? 'south' : 'north';
      const outer = frontFacing ? 'north' : 'south';
      door(space, inner, .28);
      const privacy = space.type === 'Bathroom';
      const glassWidth = privacy ? .8 : Math.min(space.width - 1, 4.4);
      glaze(space, outer, (space.width - glassWidth) / 2, glassWidth, privacy);
    }
  };

  const diningWidth = (width - spec.living) / 2;
  const social: Space[] = [['Living room','Living',spec.living], ['Dining room','Dining',diningWidth], ['Kitchen','Kitchen',diningWidth]];
  const order = { garden:[0,1,2], pavilion:[2,0,1], terrace:[1,2,0], gallery:[1,0,2] }[collection.id];
  const publicRooms = row(ground, order.map(index => social[index]), x, z, front);
  for (const [index, space] of publicRooms.entries()) {
    if (index < publicRooms.length - 1) door(space, 'east', 1.73, 2.2);
    if (space.type === 'Dining') {
      door(space, 'north', .38, 1.16, false);
      glaze(space, 'north', 1.79, space.width - 2.09);
      door(space, 'south', .45);
    } else {
      glaze(space, 'north', .5, space.width - 1);
      if (space.type === 'Living') door(space, 'south', .35);
    }
  }
  const hall = room(ground, ['Bedroom hall', 'Circulation', width], x, hallZ, hallDepth);
  door(hall, 'west', .39, 1.02, false);
  const privateRooms = row(ground, rear, x, rearZ, rearDepth);
  if (collection.id === 'gallery') privateRooms[0].depth += 1.05;
  connectRow(privateRooms, false);
  if (collection.id === 'garden') {
    door(publicRooms[0], 'west', 1.2, 2.1);
    room(ground, ['Planted side courtyard','Courtyard',3.2], x - 3.2, z, front);
  }
  if (collection.id === 'pavilion') {
    door(privateRooms[0], 'west', 1.35, 1.08, false);
    room(ground, ['Private garden terrace','Courtyard',3.2], x - 3.2, rearZ, rearDepth);
  }

  if (upper) {
    const upperWidth = width - inset;
    const primaryWidth = upperWidth * .37;
    const secondaryWidth = (upperWidth - primaryWidth) / 2;
    connectRow(row(upper, [
      bedroom('Primary bedroom', primaryWidth), bedroom('Bedroom 2', secondaryWidth), bedroom('Bedroom 3', secondaryWidth),
    ], x + inset, z + 1.15, front - 1.15), true);
    const landing = room(upper, ['Upper landing', 'Circulation', upperWidth], x + inset, hallZ, hallDepth);
    door(landing, 'west', .36, 1.06, false);
    const reading: Space = ['Reading room', 'Office', upperWidth - 9.3];
    const ensuite = bath('Primary-floor bathroom', 3.1);
    const family = bath('Family bathroom', 3);
    connectRow(row(upper, collection.id === 'terrace' ? [ensuite,family,reading,stairs] :
      [reading,ensuite,family,stairs], x + inset, rearZ, rearDepth), false);
    const terrace = room(upper, ['Upper terrace', 'Balcony', inset], x, z + 1.15, front + hallDepth - 1.15);
    furnish(terrace, 'outdoor-chair', 1.02, 2);
    furnish(terrace, 'patio-table', 1.96, 2);
    furnish(terrace, 'ph-potted_plant_04', .51, .61);
    project.design.stairs.push({ id: crypto.randomUUID(), from: ground.id, to: upper.id,
      x: x + width - 3.02, z: rearZ + .1, width: 1.16, depth: 3.15 });
  }
  for (const level of project.design.floors) for (const space of level.rooms) {
    stage(space);
    if (space.type === 'Courtyard') {
      furnish(space, 'outdoor-chair', 1.02, 2);
      furnish(space, 'patio-table', 1.96, 2);
    }
    const staged = space.furniture.splice(0);
    for (const item of staged) {
      if (item.catalogId === 'living-soundbar') continue;
      const role = modernFurnitureRole(item.catalogId);
      const flip = (space.type === 'Kitchen' && ['pavilion','gallery'].includes(collection.id)) ||
        (space.type === 'Bedroom' && (level === upper || collection.id === 'pavilion'));
      const x = flip ? space.width - item.x : item.x;
      const media = space.type === 'Living' && ['media','screen'].includes(role);
      const sideMedia = media && ['pavilion','gallery'].includes(collection.id);
      const sideSofa = role === 'sofa' && ['pavilion','gallery'].includes(collection.id);
      const offset = role === 'screen' ? .11 : .29;
      furnish(space, modernItemId(collection, role), sideMedia ? space.width - offset : sideSofa ? x - 1.72 : x,
        sideMedia ? space.depth * .83 : sideSofa ? space.depth * .53 : item.z,
        sideMedia ? -90 : sideSofa ? 90 : flip ? -item.rotation : item.rotation);
    }
    if (space.type === 'Living' && collection.id === 'gallery')
      furnish(space, modernItemId(collection,'lounge'), space.width * .46, space.depth * .78, 42);
  }
  if (collection.id==='garden') rebuildGardenCourtyard(project);
  if (collection.id==='gallery') {
    redesignGallery(project);
    furnishGalleryEssentials(project);
    gardenGalleryTerraces(project);
    extendGallerySkyDeck(project);
    completeGalleryRoyal(project);
    addGalleryPujaAndPlanting(project);
  }
  return project;
}
