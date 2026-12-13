import { catalog } from './catalog';
import { createProject, defaults } from './project';
import type { HouseStyle } from './houseStyles';
import type { BuildingProject, Room } from './model';

export function createStyleHouse(style: HouseStyle, ownerId: string): BuildingProject {
  const project = createProject({
    ...defaults, name: style.name + ' House', location: 'Example design', width: 23, depth: 17,
    floorCount: style.floors, preferences: { ...defaults.preferences, style: style.name, exterior: style.name },
    requirements: { ...defaults.requirements, parking: style.garage ? 'Attached garage' : '',
      bedrooms: 2, bathrooms: 1, staircase: style.floors === 2 ? 'Internal stair' : '' },
  },ownerId);
  const { width:w, depth:d } = style;
  const x = (project.info.width-w)/2-(style.garage ? 1.2 : 0), z = (project.info.depth-d)*.36;
  const ground = project.design.floors[0], upper = project.design.floors[1];
  const room = (level: typeof ground, name: string, type: string, x: number, z: number, width: number, depth: number): Room => {
    const shape: Room = { id: crypto.randomUUID(), floorId: level.id, name, type, x,z,width,depth,height:level.height,
      walls:['north','east','south','west'],openings:[],furniture:[],floorMaterial:'oak',
      wallMaterial:'limewash',ceilingMaterial:'ceiling-white' };
    level.rooms.push(shape);
    return shape;
  };
  const opening = (room: Room, edge: Room['walls'][number], type: 'door'|'window', offset: number, width: number, tall = false) => {
    room.openings.push({id:crypto.randomUUID(),edge,kind:type,offset,width,
      height:type==='door' ? 2.12 : tall ? 1.98 : 1.26,
      sill:type==='door' ? 0 : tall ? .32 : .78,open:type==='door'});
  };
  const furnish = (room: Room, id: string, a: number, b: number) => {
    const item = catalog.find(item => item.id === id);
    if (!item?.width || !item.depth || !item.height) return;
    room.furniture.push({id:crypto.randomUUID(),catalogId:id,name:item.name,
      x:room.width*a,z:room.depth*b,width:item.width,depth:item.depth,height:item.height,rotation:0,
      ...(item.model ? {model:item.model}: {})});
  };
  const frontDepth=d*(style.roof==='shed' ? .5 : .53);
  const split=w*(style.upper==='right' ? .62 : style.porch==='wide' ? .55 : .5);
  const lounge=room(ground,'Living room','Living',x,z,split,frontDepth);
  const dining=room(ground,'Dining room','Dining',x+split,z,w-split,frontDepth);
  const kitchen=room(ground,'Kitchen','Kitchen',x+w*.60,z+frontDepth,w*.40,d-frontDepth);
  const utility=room(ground,'Bathroom','Bathroom',x+w*.39,z+frontDepth,w*.21,d-frontDepth);
  const rear=room(ground,upper ? 'Study and stair hall' : 'Primary bedroom',upper ? 'Circulation' : 'Bedroom',x,z+frontDepth,w*.39,d-frontDepth);
  const tall=style.roof==='flat'||style.roof==='shed';
  opening(lounge,'north','door',lounge.width*.42,.94);
  opening(lounge,'north','window',.45,Math.min(lounge.width*.28,1.9),tall);
  opening(lounge,'east','door',.81,1);
  opening(dining,'north','window',.5,Math.min(dining.width*.63,tall ? 4.1 : 2.75),tall);
  opening(lounge,'south','door',.65,.89);
  opening(dining,'south','door',w*.71-split,.9);
  opening(utility,'south','window',.4,.73);
  opening(utility,'east','door',.55,.79);
  opening(kitchen,'south','window',.72,1.55);
  opening(rear,'south','window',.58,1.54);
  furnish(lounge,'ph-sofa_03',.51,.58);
  furnish(lounge,'ph-modern_coffee_table_01',.49,.29);
  furnish(dining,'ph-dining_table',.50,.49);
  furnish(dining,'dining-chair',.50,.72);
  furnish(kitchen,'kitchen-counter',.55,.81);
  furnish(utility,'toilet',.60,.75);
  furnish(rear,upper ? 'desk' : 'bed',.50,.54);
  if (style.garage) {
    const garage=room(ground,'Garage','Garage',x+w,z+d*.13,3.25,d*.67);
    garage.floorMaterial='concrete';
    opening(garage,'north','door',.23,2.79);
    garage.openings[0].open=false;
  }
  if (upper) {
    const ux = x+(style.upper==='right' ? w*.35 : style.upper==='center' ? w*.14 : 0);
    const uw = w*(style.upper==='full' ? 1 : style.upper==='center' ? .72 : .65);
    const uz = z+(style.upper==='center' ? .31 : 0);
    const ud = d*(style.upper==='full' ? 1 : .89);
    const band = ud*.49;
    const a = room(upper,'Primary bedroom','Bedroom',ux,uz,uw*.51,band);
    const b = room(upper,'Guest bedroom','Bedroom',ux+uw*.51,uz,uw*.49,band);
    room(upper,'Landing','Circulation',ux,uz+band,uw,ud-band);
    for (const bedroom of [a,b]) {
      opening(bedroom,'south','door',.52,.87);
      opening(bedroom,'north','window',.72,Math.min(bedroom.width*.54,tall ? 3 : 1.9),tall);
      furnish(bedroom,'bed',.54,.54);
    }
    const startZ=Math.max(z+frontDepth+.12,uz+band+.04);
    project.design.stairs.push({id:crypto.randomUUID(),from:ground.id,to:upper.id,
      x:ux+.44,z:startZ,width:.98,depth:Math.min(2.7,uz+ud-startZ-.21)});
  }
  return project;
}
