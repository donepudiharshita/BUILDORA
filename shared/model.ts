import { z } from 'zod';

const label = z.string().trim().min(1).max(120);
const notes = z.string().max(2000);
const size = z.number().finite().min(0.1).max(500);
const furnitureSize = z.number().finite().min(0.005).max(500);
const position = z.number().finite().min(0).max(500);
const amount = z.number().finite().min(0).max(1e12);
export const id = z.string().uuid();
export const edge = z.enum(['north', 'east', 'south', 'west']);
export const requirements = z.object({
  bedrooms: z.number().int().min(0).max(100),
  bathrooms: z.number().int().min(0).max(100),
  living: notes, kitchen: notes, dining: notes, balcony: notes, parking: notes,
  garden: notes, staircase: notes, storage: notes, additional: notes,
}).strict();
export const preferences = z.object({
  style: label, interior: notes, exterior: notes, materials: notes, palette: notes, furniture: notes,
}).strict();
export const projectInput = z.object({
  name: label, type: label, location: z.string().max(120),
  unit: z.enum(['m', 'ft']), width: size, depth: size,
  floorCount: z.number().int().min(1).max(20), construction: label,
  requirements, preferences,
  budget: amount, furnitureBudget: amount, currency: z.enum(['INR', 'USD', 'EUR', 'GBP']),
  quality: label, estimatePreferences: notes, rate: amount.optional(),
}).strict();
export const opening = z.object({
  id, kind: z.enum(['door', 'window']), edge, offset: position,
  width: size, height: size, sill: position, open: z.boolean().default(false),
}).strict();
export const furniture = z.object({
  id, catalogId: label, name: label, model: z.string().regex(/^\/models\/[\w./-]+\.glb$/).optional(),
  x: position, z: position, rotation: z.number().finite().min(-360).max(360),
  width: furnitureSize, depth: furnitureSize, height: furnitureSize,
  open: z.boolean().optional(),
}).strict();
export const room = z.object({
  id, floorId: id, name: label, type: label,
  x: position, z: position, width: size, depth: size, height: size,
  walls: z.array(edge).max(4), openings: z.array(opening).max(50),
  furniture: z.array(furniture).max(100),
  floorMaterial: label, wallMaterial: label, ceilingMaterial: label,
}).strict();
export const floor = z.object({
  id, name: label, elevation: position, height: size, rooms: z.array(room).max(100),
}).strict();
export const stair = z.object({
  id, from: id, to: id, x: position, z: position, width: size, depth: size,
}).strict();
export const waypoint = z.object({
  name: label, position: z.tuple([z.number().finite(), z.number().finite(), z.number().finite()]),
  target: z.tuple([z.number().finite(), z.number().finite(), z.number().finite()]),
}).strict();
export const design = z.object({
  floors: z.array(floor).min(1).max(20), stairs: z.array(stair).max(100),
  camera: z.array(waypoint).max(150),
  budgetItems: z.array(z.object({ id, catalogId: label, quantity: size, roomId: id.optional() }).strict()).max(250),
}).strict();
export const projectShape = z.object({
  id, ownerId: id, schemaVersion: z.literal(1), revision: z.number().int().positive(),
  updatedAt: z.string().datetime(), info: projectInput, design, published: z.boolean().optional(),
}).strict();

export const buildingProject = projectShape.superRefine(({ info, design }, context) => {
  const fail = (message: string) => context.addIssue({ code: 'custom', message });
  const seen = new Set<string>();
  const unique = (key: string) => {
    if (seen.has(key)) fail('Design IDs must be unique.');
    seen.add(key);
  };
  if (design.floors.length !== info.floorCount) fail('Floor count must match project setup.');
  for (const level of design.floors) {
    unique(level.id);
    for (const space of level.rooms) {
      unique(space.id);
      if (space.floorId !== level.id) fail('Room floor does not match its parent.');
      if (space.x + space.width > info.width + 1e-6 || space.z + space.depth > info.depth + 1e-6)
        fail(space.name + ' extends outside the plot.');
      if (space.height > level.height) fail(space.name + ' exceeds the floor height.');
      for (const aperture of space.openings) {
        unique(aperture.id);
        const length = ['north', 'south'].includes(aperture.edge) ? space.width : space.depth;
        if (!space.walls.includes(aperture.edge) || aperture.offset + aperture.width > length + 1e-6 ||
            aperture.sill + aperture.height > space.height + 1e-6)
          fail('An opening does not fit its wall in ' + space.name + '.');
      }
      for (const item of space.furniture) {
        unique(item.id);
        const radians = item.rotation * Math.PI / 180;
        const halfX = (Math.abs(Math.cos(radians)) * item.width + Math.abs(Math.sin(radians)) * item.depth) / 2;
        const halfZ = (Math.abs(Math.sin(radians)) * item.width + Math.abs(Math.cos(radians)) * item.depth) / 2;
        if (item.x - halfX < -1e-6 || item.z - halfZ < -1e-6 ||
            item.x + halfX > space.width + 1e-6 || item.z + halfZ > space.depth + 1e-6 || item.height > space.height)
          fail(item.name + ' does not fit inside ' + space.name + '.');
      }
    }
  }
  for (const steps of design.stairs) {
    unique(steps.id);
    const from = design.floors.find(level => level.id === steps.from);
    const to = design.floors.find(level => level.id === steps.to);
    if (!from || !to || to.elevation <= from.elevation || steps.x + steps.width > info.width ||
        steps.z + steps.depth > info.depth) fail('Staircase must connect two ascending floors inside the plot.');
  }
  const roomIds = new Set(design.floors.flatMap(level => level.rooms.map(space => space.id)));
  for (const item of design.budgetItems) {
    unique(item.id);
    if (item.roomId && !roomIds.has(item.roomId)) fail('Budget item references an unknown room.');
  }
});

export type BuildingProject = z.infer<typeof buildingProject>;
export type ProjectInput = z.infer<typeof projectInput>;
export type Room = z.infer<typeof room>;
export type Design = z.infer<typeof design>;
export const toMeters = (value: number, unit: ProjectInput['unit']) => unit === 'ft' ? value * 0.3048 : value;
export const fromMeters = (value: number, unit: ProjectInput['unit']) => unit === 'ft' ? value / 0.3048 : value;
