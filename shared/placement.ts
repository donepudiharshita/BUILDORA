import type { Room } from './model';
import { catalog } from './catalog';

export function floorObstacle(item: Room['furniture'][number]) {
  const shape = catalog.find(entry => entry.id === item.catalogId)?.shape ?? item.catalogId;
  return item.height > .1 && !['art','photo','tv','mirror','upper-cabinet','soundbar'].includes(shape);
}

export function occupied(room: Room, x: number, z: number, clearanceX: number, clearanceZ = clearanceX) {
  return room.furniture.some(item => {
    if (!floorObstacle(item)) return false;
    const angle = item.rotation * Math.PI / 180;
    const c = Math.cos(angle), s = Math.sin(angle);
    const dx = x-item.x, dz = z-item.z;
    return Math.abs(dx*c+dz*s) < item.width/2+Math.abs(c)*clearanceX+Math.abs(s)*clearanceZ &&
      Math.abs(-dx*s+dz*c) < item.depth/2+Math.abs(s)*clearanceX+Math.abs(c)*clearanceZ;
  });
}

export function findFurnitureSpace(room: Room, width: number, depth: number, layer = false) {
  const halfX = width/2+.05, halfZ = depth/2+.05;
  if (room.width < halfX*2 || room.depth < halfZ*2) return undefined;
  const center = { x: room.width/2, z: room.depth/2 };
  if (layer || !occupied(room,center.x,center.z,halfX,halfZ)) return center;
  for (let z = halfZ; z <= room.depth-halfZ; z += .25)
    for (let x = halfX; x <= room.width-halfX; x += .25)
      if (!occupied(room,x,z,halfX,halfZ)) return { x, z };
  return undefined;
}

export function findWallSpace(room: Room, width: number, depth: number) {
  const inset = depth/2 + .095;
  const ends = width/2 + .12;
  const walls = [
    { edge: 'south', length: room.width, point: (u: number) => ({ x: u, z: room.depth-inset, rotation: 0 }) },
    { edge: 'east', length: room.depth, point: (u: number) => ({ x: room.width-inset, z: u, rotation: -90 }) },
    { edge: 'north', length: room.width, point: (u: number) => ({ x: u, z: inset, rotation: 180 }) },
    { edge: 'west', length: room.depth, point: (u: number) => ({ x: inset, z: u, rotation: 90 }) },
  ] as const;
  for (const wall of walls) {
    if (!room.walls.includes(wall.edge) || wall.length < 2*ends ||
      (wall.edge === 'south' || wall.edge === 'north' ? room.depth : room.width) < inset*2) continue;
    const openings = room.openings.filter(item => item.edge === wall.edge);
    const fits = (at: number) => openings.every(item => at + ends < item.offset || at - ends > item.offset + item.width);
    if (fits(wall.length/2)) return wall.point(wall.length/2);
    for (let at = ends; at <= wall.length-ends; at += .20) {
      if (fits(at)) return wall.point(at);
    }
  }
}
