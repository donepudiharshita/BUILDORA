import { calculateBudget, catalog } from './catalog';
import type { BuildingProject, Room } from './model';
import { modernCollections, modernItemId } from './modernCollections';
import { findFurnitureSpace, findWallSpace } from './placement';
import { projectSiteDesign, windowInfill } from './siteDesigns';

type Essential = [legacy: string, modern: string, match: string];
const essential: Record<string, Essential[]> = {
  Living:[['ph-sofa_03','sofa','sofa'],['coffee-table','coffee','coffee'],['living-oled','screen','tv'],
    ['living-carpet','rug','rug'],['room-wall-art','art','photo'],['floor-lamp','lamp','lamp']],
  Dining:[['ph-dining_table','dining','table'],['ph-dining_chair_02','chair','cane'],['sideboard','media','cabinet'],['rug','diningRug','rug']],
  Bedroom:[['bed','bed','bed'],['wardrobe','wardrobe','wardrobe'],['nightstand','nightstand','nightstand'],
    ['bedroom-rug','bedRug','rug'],['room-wall-art','art','photo']],
  Kitchen:[['kitchen-counter','counter','sink'],['kitchen-upper','upper','upper-cabinet'],['cooktop','cooktop','cooker'],
    ['fridge','fridge','fridge'],['kitchen-runner','runner','rug']],
  Bathroom:[['toilet','toilet','toilet'],['vanity','vanity','sink'],['shower','shower','shower'],
    ['room-mirror','mirror','mirror'],['utility-mat','mat','rug']],
  Office:[['desk','desk','desk'],['ph-dining_chair_02','chair','cane'],['bookshelf','shelf','shelf']],
  Circulation:[['runner','runner','rug']],
  Balcony:[['outdoor-chair','terraceSeat','cane'],['patio-table','terraceTable','round']],
  Courtyard:[['outdoor-bench','terraceSeat','table'],['planter','plant','plant']],
};

export function completeFurnishings(project: BuildingProject) {
  const collection = modernCollections.find(entry => entry.name === project.info.preferences.interior);
  let added = 0;
  const furnish = (room: Room, id: string, match: string, count = 1) => {
    const item = catalog.find(entry => entry.id === id);
    if (!item?.width || !item.depth || !item.height) return;
    const {width,depth,height} = item;
    const matches = room.furniture.filter(furniture => {
      const entry = catalog.find(candidate => candidate.id === furniture.catalogId);
      return [id,id+'-standard',id+'-standard-value'].includes(furniture.catalogId) || entry?.shape === match || entry?.styling === match ||
        entry?.storageRole === match || furniture.catalogId.includes(match);
    }).length;
    for (let i=matches;i<count;i++) {
      const mounted = ['tv','photo','mirror','upper-cabinet'].includes(match);
      const position = mounted ? findWallSpace(room,width,depth) :
        findFurnitureSpace(room,width,depth,match === 'rug');
      if (!position) return;
      room.furniture.push({ id:crypto.randomUUID(),catalogId:id,name:item.name,width,depth,height,
        rotation:0,...position,...(item.model ? {model:item.model} : {}) });
      added++;
    }
  };
  for (const level of project.design.floors) for (const room of level.rooms) {
    if (room.type === 'Circulation' && (room.name.toLowerCase().includes('stair') || project.design.stairs.some(stair =>
      (stair.from === level.id || stair.to === level.id) && stair.x < room.x+room.width && stair.x+stair.width > room.x &&
      stair.z < room.z+room.depth && stair.z+stair.depth > room.z))) continue;
    for (const [legacy, modern, match] of essential[room.type] ?? []) {
      const id = collection ? modernItemId(collection,modern) : legacy;
      furnish(room,id,match,room.type === 'Dining' && match === 'cane' ? 4 : 1);
    }
  }
  return added;
}

export function fitFurnishingBudget(project: BuildingProject) {
  if (project.info.currency !== 'INR' || project.info.furnitureBudget <= 0) return 0;
  let shortage = -calculateBudget(project).furnitureBalance;
  if (shortage <= 0) return 0;
  const items = project.design.floors.flatMap(level => level.rooms.flatMap(room => room.furniture));
  const alternatives = (suffix: string) => items.flatMap(item => {
      const original = catalog.find(entry => entry.id === item.catalogId);
      const standard = catalog.find(entry => entry.id === item.catalogId+suffix);
      if (!original || !standard) return [];
      const priority = ['Decor','Lighting','Storage','Electronics'].includes(original.category) ? 0 : 1;
      return [{item, standard, priority, savings:original.price-standard.price}];
    }).sort((a,b) => a.priority-b.priority || b.savings-a.savings);
  let changes = 0;
  for (const suffix of ['-standard','-value']) for (const {item,standard,savings} of alternatives(suffix)) {
    item.catalogId = standard.id;
    item.name = standard.name;
    shortage -= savings;
    changes++;
    if (shortage <= 0) return changes;
  }
  return changes;
}

export function addVentilationOpening(project: BuildingProject) {
  const design = projectSiteDesign(project);
  if (project.design.floors.some(level => level.rooms.some(room =>
    room.openings.some(opening => opening.kind === 'window' && windowInfill(design,opening))))) return false;
  for (const level of project.design.floors) for (const room of level.rooms) {
    if (!['Kitchen','Bathroom','Living'].includes(room.type)) continue;
    const edges = [
      {edge:'north',length:room.width,boundary:room.z,other:(r: Room) => r.z+r.depth,offset:room.x,start:(r: Room)=>r.x,size:(r: Room)=>r.width},
      {edge:'south',length:room.width,boundary:room.z+room.depth,other:(r: Room) => r.z,offset:room.x,start:(r: Room)=>r.x,size:(r: Room)=>r.width},
      {edge:'west',length:room.depth,boundary:room.x,other:(r: Room) => r.x+r.width,offset:room.z,start:(r: Room)=>r.z,size:(r: Room)=>r.depth},
      {edge:'east',length:room.depth,boundary:room.x+room.width,other:(r: Room) => r.x,offset:room.z,start:(r: Room)=>r.z,size:(r: Room)=>r.depth},
    ] as const;
    for (const {edge,length,boundary,other,offset,start,size} of edges) {
      if (!room.walls.includes(edge) || room.height < 2.2) continue;
      const shared = level.rooms.filter(r => r !== room && r.walls.length && Math.abs(other(r)-boundary) < .0001);
      for (let u=.32;u+.98<=length;u+=.2) {
        if (shared.some(r => start(r) < offset+u+.8 && start(r)+size(r) > offset+u) ||
            room.openings.some(o => o.edge === edge && o.offset < u+.85 && o.offset+o.width > u-.05)) continue;
        room.openings.push({id:crypto.randomUUID(),kind:'window',edge,offset:u,width:.8,height:.49,sill:1.7,open:false});
        return true;
      }
    }
  }
  return false;
}
