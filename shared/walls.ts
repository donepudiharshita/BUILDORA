import type { Room } from './model';

export function wallSegments(rooms: Room[]) {
  const lines = new Map<string, { alongX: boolean; fixed: number; portions: {
    start: number; end: number; height: number; material: string; openings: Room['openings'];
  }[] }>();
  for (const room of rooms) for (const edge of room.walls) {
    const alongX = edge === 'north' || edge === 'south';
    const start = alongX ? room.x : room.z;
    const fixed = alongX ? room.z + (edge === 'south' ? room.depth : 0) : room.x + (edge === 'east' ? room.width : 0);
    const key = [alongX, fixed.toFixed(5)].join(':');
    const line = lines.get(key) ?? { alongX, fixed, portions: [] };
    line.portions.push({ start, end: start + (alongX ? room.width : room.depth),
      height: room.height, material: room.wallMaterial,
      openings: room.openings.filter(opening => opening.edge === edge).map(opening => ({ ...opening, offset: start + opening.offset })) });
    lines.set(key, line);
  }
  return [...lines.values()].flatMap(({ alongX, fixed, portions }) => {
    const openings = portions.flatMap(portion => portion.openings);
    const cuts = [...new Set([...portions.flatMap(p => [p.start, p.end]),
      ...openings.flatMap(o => [o.offset, o.offset + o.width])].map(value => +value.toFixed(5)))].sort((a, b) => a - b);
    return cuts.slice(1).flatMap((end, i) => {
      const start = cuts[i], center = (start + end) / 2;
      const supported = portions.filter(p => p.start < center && p.end > center).sort((a, b) => b.height - a.height);
      if (!supported.length) return [];
      const top = supported[0].height;
      const holes = openings.filter(o => o.offset < center && o.offset + o.width > center);
      const levels = [...new Set([0, top, ...holes.flatMap(o => [o.sill, o.sill + o.height])])].sort((a, b) => a - b);
      return levels.slice(1).map((high, j) => {
        const low = levels[j];
        const opening = holes.find(o => o.sill < (low + high) / 2 && o.sill + o.height > (low + high) / 2);
        return { alongX, fixed, start, end, low, high, material: supported[0].material,
          doorIds: opening?.kind === 'door' ? holes.filter(item => item.kind === 'door' &&
            item.sill === opening.sill && item.height === opening.height).map(item => item.id) : [],
          kind: opening ? opening.kind === 'window' ? 'glass' : opening.open ? 'gap' : 'door' : 'wall' };
      });
    });
  });
}
