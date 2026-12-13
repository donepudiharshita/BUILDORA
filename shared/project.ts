import type { BuildingProject, ProjectInput, Room } from './model';
import { catalog } from './catalog';

export const furnishedModelUpgrades: Readonly<Record<string,string>> = {
  'textured-leather-sofa': 'ph-sofa_03',
  'textured-accent-chair': 'ph-modern_arm_chair_01',
  'coffee-table': 'ph-modern_coffee_table_01',
  'side-table': 'ph-side_table_01',
  table: 'ph-dining_table',
  'dining-chair': 'ph-dining_chair_02',
  sideboard: 'ph-modern_wooden_cabinet',
  nightstand: 'ph-drawer_cabinet',
  bookshelf: 'ph-wooden_bookshelf_worn',
  planter: 'ph-potted_plant_02',
  console: 'ph-chinese_console_table',
  desk: 'ph-wooden_table_02',
};

export function furnishLivingRoom(room: Room) {
  if (room.width < 6 || room.depth < 5) return;
  const place = (id: string, x: number, z: number, rotation = 0, replace?: string) => {
    const entry = catalog.find(item => item.id === id);
    if (!entry?.width || !entry.depth || !entry.height) return;
    const previous = room.furniture.find(item => item.catalogId === id || item.catalogId === replace);
    const item = { id: previous?.id ?? crypto.randomUUID(), catalogId: id, name: entry.name, x, z, rotation,
      width: entry.width, depth: entry.depth, height: entry.height, ...(entry.model ? { model: entry.model } : {}) };
    if (previous) room.furniture[room.furniture.indexOf(previous)] = item;
    else room.furniture.push(item);
  };
  place('living-carpet',3.08,2.75,0,'rug');
  place('ph-sofa_03',2.88,1.44,180,'textured-leather-sofa');
  place('ph-modern_arm_chair_01',4.62,2.64,72,'textured-accent-chair');
  place('ph-modern_coffee_table_01',2.93,2.81,0,'coffee-table');
  place('ph-side_table_01',1.37,1.58,0,'side-table');
  place('floor-lamp',1.48,2.10);
  place('living-console',3.20,4.67);
  place('living-oled',3.20,4.87);
  place('living-soundbar',3.20,4.80);
  place('living-photo',5.82,2.12,-90,'art');
  place('living-photo-interior',5.82,2.98,-90);
}

type StylingPlacement = [id: string, x: number, z: number, rotation?: number];
const remainingRoomFurnishings: Record<string, StylingPlacement[]> = {
  'Primary bedroom': [['bedroom-rug',3.14,2.16],['room-wall-art',3.22,4.87]],
  'Guest bedroom': [['bedroom-rug',2.35,1.69],['room-wall-art',4.87,.71,-90],['room-mirror',1.18,4.87]],
  Kitchen: [['kitchen-runner',1.54,2.52],['kitchen-upper',.26,2.82,90],['kitchen-storage',2.66,1.70,-90],
    ['room-wall-art',.13,.67,90]],
  Dining: [['rug',2.55,2.51],['room-wall-art',3.66,4.86]],
  'Powder room': [['utility-mat',.70,2.94],['room-mirror',.56,3.87]],
  Bathroom: [['utility-mat',.63,1.09],['room-mirror',1.46,.13,180]],
  'Entry & stairs': [['room-mirror',4.25,3.87],['utility-mat',4.82,2.66]],
  Landing: [['room-wall-art',6.85,3.87]],
  Balcony: [['utility-mat',.98,.64]],
  'Front terrace': [['utility-mat',.85,.92]],
  'Planted courtyard': [['utility-mat',1.79,.64]],
};

export function furnishRemainingRooms(project: Pick<BuildingProject,'design'>) {
  let added = 0;
  for (const room of project.design.floors.flatMap(floor => floor.rooms)) {
    for (const [catalogId,x,z,rotation=0] of remainingRoomFurnishings[room.name] ?? []) {
      if (room.furniture.some(item => item.catalogId === catalogId)) continue;
      const entry = catalog.find(item => item.id === catalogId);
      if (!entry?.width || !entry.depth || !entry.height) continue;
      const [width,depth] = rotation % 180 ? [entry.depth,entry.width] : [entry.width,entry.depth];
      const top = catalogId === 'kitchen-upper' ? 1.48+entry.height : entry.height;
      if (x-width/2 < 0 || z-depth/2 < 0 || x+width/2 > room.width || z+depth/2 > room.depth || top > room.height) continue;
      room.furniture.push({ id: crypto.randomUUID(), catalogId, name: entry.name, x, z, rotation,
        width: entry.width, depth: entry.depth, height: entry.height });
      added++;
    }
  }
  return added;
}

export const defaults: ProjectInput = {
  name: 'The Courtyard House', type: 'House', location: 'Bengaluru, India',
  width: 18, depth: 14, unit: 'm', floorCount: 2, construction: 'New build',
  requirements: { bedrooms: 2, bathrooms: 2, living: 'Open living room', kitchen: 'Open kitchen',
    dining: 'Six seats', balcony: 'Upper floor', parking: 'One car', garden: 'Front garden',
    staircase: 'Internal stairs', storage: '', additional: '' },
  preferences: { style: 'Modern', interior: 'Warm minimalism', exterior: 'Contemporary',
    materials: 'Oak and stone', palette: 'Warm neutrals', furniture: '' },
  budget: 6500000, furnitureBudget: 400000, currency: 'INR', quality: 'Standard',
  estimatePreferences: '',
};

export function createProject(info: ProjectInput, ownerId: string, demo = false): BuildingProject {
  const floors: BuildingProject['design']['floors'] = Array.from({ length: info.floorCount }, (_, index) => ({
    id: crypto.randomUUID(), name: index === 0 ? 'Ground floor' : 'Floor ' + (index + 1),
    elevation: index * 3, height: 2.8, rooms: [],
  }));
  const add = (index: number, name: string, type: string, x: number, z: number, width: number, depth: number, edges: Room['walls']) => {
    const floor = floors[index];
    const room: Room = {
      id: crypto.randomUUID(), floorId: floor.id, x, z, width, depth, height: floor.height,
      name, type, walls: ['north', 'east', 'south', 'west'], openings: edges.map(edge => ({
        id: crypto.randomUUID(), kind: 'door', edge, offset: 0.5, width: 1, height: 2.1, sill: 0, open: true,
      })), furniture: [], floorMaterial: 'oak', wallMaterial: 'limewash', ceilingMaterial: 'limewash',
    };
    floor.rooms.push(room);
    return room;
  };
  const stairs: BuildingProject['design']['stairs'] = [];
  if (demo && info.width >= 15 && info.depth >= 13 && floors.length === 2) {
    const glaze = (room: Room, edge: Room['walls'][number], offset: number, width: number, sill = .18, height = 2.35) => {
      room.openings.push({ id: crypto.randomUUID(), edge, kind: 'window', offset,
        width, height, sill, open: false });
    };
    const furnish = (room: Room, catalogId: string, x: number, z: number, rotation = 0) => {
      const item = catalog.find(item => item.id === (furnishedModelUpgrades[catalogId] ?? catalogId));
      if (!item?.width || !item.depth || !item.height) throw new Error('Missing furniture dimensions for ' + catalogId);
      room.furniture.push({ id: crypto.randomUUID(), catalogId: item.id, name: item.name, x, z, rotation,
        width: item.width, depth: item.depth, height: item.height, ...(item.model ? { model: item.model } : {}) });
    };
    const living = add(0, 'Living room', 'Living', 3, 2, 6, 5, ['north', 'east', 'south']);
    living.openings[0].open = false;
    const dining = add(0, 'Dining', 'Dining', 9, 2, 5, 5, ['west', 'south']);
    const kitchen = add(0, 'Kitchen', 'Kitchen', 9, 7, 3.1, 4, ['north']);
    const powder = add(0, 'Powder room', 'Bathroom', 12.1, 7, 1.9, 4, ['west']);
    const entry = add(0, 'Entry & stairs', 'Circulation', 3, 7, 6, 4, ['north']);
    const courtyard = add(0, 'Planted courtyard', 'Courtyard', .45, 2.5, 2.55, 4.2, []);
    courtyard.walls = [];
    const primary = add(1, 'Primary bedroom', 'Bedroom', 3, 2, 6, 5, ['south']);
    const guest = add(1, 'Guest bedroom', 'Bedroom', 9, 2, 5, 5, ['south']);
    const landing = add(1, 'Landing', 'Circulation', 3, 7, 11, 4, ['north', 'south']);
    const balcony = add(1, 'Balcony', 'Balcony', 3, 11, 5, 1.8, ['north']);
    const bath = add(1, 'Bathroom', 'Bathroom', 11, 11, 3, 1.8, ['north']);
    const terrace = add(1, 'Front terrace', 'Balcony', 9, .3, 5, 1.7, []);
    terrace.walls = [];
    balcony.walls = ['north'];
    for (const room of [kitchen,powder,bath,balcony,terrace,courtyard,entry]) room.floorMaterial = 'travertine';
    for (const room of [living,dining,entry]) room.floorMaterial = 'polished-marble';
    for (const room of [living,dining,primary,guest,entry]) room.wallMaterial = 'warm-limestone';
    for (const room of [living,dining,entry]) room.ceilingMaterial = 'oak-ceiling';
    for (const room of [powder,bath]) room.wallMaterial = 'ivory-tile';
    glaze(living,'north',2.1,3.1);
    glaze(living,'west',.65,3.75,.05,2.57);
    glaze(dining,'north',0.55,3.8);
    glaze(dining,'east',1.3,2.6);
    glaze(kitchen,'south',0.65,1.8);
    glaze(primary,'north',1.3,3.7);
    guest.openings.push({ id: crypto.randomUUID(), edge: 'north', kind: 'door', offset: .35,
      width: .95, height: 2.4, sill: 0, open: true });
    glaze(guest,'north',1.45,3.1);
    glaze(guest,'east',1.4,2.6);
    furnish(living,'rug',2.7,2.48);
    furnish(living,'textured-leather-sofa',2.65,3.44);
    furnish(living,'textured-accent-chair',3.65,1.55,150);
    furnish(living,'coffee-table',2.62,2.40);
    furnish(living,'side-table',1.22,3.45);
    furnish(living,'floor-lamp',1.18,4.24);
    furnish(living,'art',3.3,4.86);
    furnish(living,'planter',4.91,3.95);
    furnishLivingRoom(living);
    furnish(dining,'table',2.55,2.5);
    for (const x of [2.06,3.04]) {
      furnish(dining,'dining-chair',x,1.68,180);
      furnish(dining,'dining-chair',x,3.32);
    }
    furnish(dining,'sideboard',3.67,4.64);
    furnish(dining,'planter',4.57,1.05);
    furnish(kitchen,'kitchen-counter',.36,2.80,90);
    furnish(kitchen,'cooktop',.36,1.25);
    furnish(kitchen,'fridge',2.71,3.56);
    furnish(kitchen,'pantry',2.72,2.88);
    furnish(powder,'toilet',1.45,2.55);
    furnish(powder,'vanity',.57,3.67);
    furnish(powder,'planter',1.46,3.60);
    furnish(entry,'console',4.25,3.68);
    furnish(entry,'runner',2.42,2.23);
    furnish(entry,'planter',5.50,3.52);
    furnish(courtyard,'outdoor-bench',.92,3.36);
    furnish(courtyard,'planter',.62,.72);
    furnish(primary,'bed',3.16,2.45);
    furnish(primary,'nightstand',1.88,3.28);
    furnish(primary,'nightstand',4.42,3.28);
    furnish(primary,'wardrobe',1.67,4.58);
    furnish(primary,'textured-silk-pouf',3.18,.97);
    furnish(primary,'floor-lamp',4.89,3.28);
    furnish(guest,'single-bed',2.72,2.08);
    furnish(guest,'nightstand',3.65,2.88);
    furnish(guest,'desk',4.4,3.6,90);
    furnish(guest,'dining-chair',3.73,3.64,90);
    furnish(guest,'wardrobe',2.74,4.62);
    furnish(landing,'bookshelf',5.32,3.68);
    furnish(landing,'runner',7.75,1.94,90);
    furnish(balcony,'outdoor-chair',2.58,1.08);
    furnish(balcony,'patio-table',3.47,1.15);
    furnish(balcony,'planter',4.56,1.28);
    furnish(terrace,'outdoor-chair',3.33,1.10,180);
    furnish(terrace,'patio-table',4.13,.96);
    furnish(bath,'vanity',1.48,.36);
    furnish(bath,'toilet',1.54,1.31);
    furnish(bath,'shower',2.50,1.20);
    stairs.push({ id: crypto.randomUUID(), from: floors[0].id, to: floors[1].id, x: 3.3, z: 7.4, width: 1.4, depth: 3.2 });
    furnishRemainingRooms({ design: { floors, stairs, camera: [], budgetItems: [] } });
  }
  return { id: crypto.randomUUID(), ownerId, schemaVersion: 1, revision: 1, updatedAt: new Date().toISOString(),
    info, design: { floors, stairs, camera: [], budgetItems: [] } };
}
