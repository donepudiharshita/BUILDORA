import type { BuildingProject } from './model';
import { walnutDuplexStyle } from './houseStyles';

type Footprint = { x: number; z: number; width: number; depth: number };
const intersects = (a: Footprint, b: Footprint) =>
  a.x < b.x+b.width && a.x+a.width > b.x && a.z < b.z+b.depth && a.z+a.depth > b.z;

export function arrivalLayout(project: BuildingProject) {
  const { width, depth, requirements } = project.info;
  const rooms = project.design.floors[0]?.rooms ?? [];
  if (width < 1.5 || depth < 1) return null;
  const duplex = project.info.preferences.style === walnutDuplexStyle.name;
  const vehicle = duplex ?
    { x: width-5.1, z:.20, width:4.80, depth:5.25 } :
    { x: width-3.78, z:.30, width:3.48, depth:5.65 };
  const motorcycle = { x: .31, z: .23, width: 1.62, depth: 2.19 };
  const hasParking = width >= (duplex ? 12 : 15) && depth >= 7 && /car|parking|vehicle|wheeler|driveway|garage/i.test(requirements.parking) &&
    !rooms.some(room => intersects(room,vehicle) || intersects(room,motorcycle));
  const front = Math.min(...rooms.filter(room => room.type !== 'Courtyard').map(room => room.z));
  const frontDoor = rooms.filter(room => room.z === front).flatMap(room => room.openings
    .filter(opening => opening.kind === 'door' && opening.edge === 'north')
    .map(opening => room.x+opening.offset+opening.width/2)).at(0);
  const walkX = hasParking ? Math.max(3.2,Math.min(vehicle.x-2.0,frontDoor ?? width*.38)) :
    Math.max(.75,Math.min(width-.75,frontDoor ?? width*.5));
  const halfGate = Math.min(.59,width*.32);
  const pedestrian = { start: walkX-halfGate, end: walkX+halfGate };
  const driveway = { start: vehicle.x-.045, end: vehicle.x+vehicle.width+.045 };
  const twoWheelerGate = { start: motorcycle.x, end: motorcycle.x+motorcycle.width };
  const back = Math.max(...rooms.map(room => room.z+room.depth));
  const right = Math.max(...rooms.map(room => room.x+room.width));
  const backyard = rooms.length && depth-back >= 1.65 ? { x: .35, z: back+.25, width: width-.7, depth: depth-back-.57 } : null;
  const patio = backyard && backyard.depth >= 1.75
    ? { x: Math.max(.6,width*.18), z: backyard.z+.18, width: Math.min(4.1,width*.25), depth: backyard.depth-.34 } : null;
  const sidePath = hasParking && backyard && width-right >= 1.6
    ? { x: Math.max(right+.30,vehicle.x+.18), z: vehicle.z+vehicle.depth-.06,
        width: 1.07, depth: backyard.z+.32-vehicle.z-vehicle.depth+.06 } : null;
  return { vehicle, motorcycle, pedestrian, driveway, twoWheelerGate, hasParking, backyard, patio,
    sidePath: sidePath && sidePath.depth > .35 && sidePath.x+sidePath.width < width-.25 ? sidePath : null };
}

export function perimeterRuns(width: number, depth: number, site: NonNullable<ReturnType<typeof arrivalLayout>>) {
  const gates = site.hasParking ? [site.twoWheelerGate, site.pedestrian, site.driveway] : [site.pedestrian];
  const points = [.13, ...gates.flatMap(gate => [gate.start-.19,gate.end+.19]), width-.13];
  return [
    ...Array.from({length:points.length/2},(_,i) => ({
      x:points[i*2], z:.13, length:points[i*2+1]-points[i*2], rotation:0,
    })).filter(run => run.length > .025),
    {x:.13,z:.13,length:depth-.26,rotation:-Math.PI/2},
    {x:width-.13,z:.13,length:depth-.26,rotation:-Math.PI/2},
    {x:.13,z:depth-.13,length:width-.26,rotation:0},
  ];
}
