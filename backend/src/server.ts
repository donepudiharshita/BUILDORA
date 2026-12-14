import { createHash } from 'node:crypto';
import express from 'express';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import { createClient } from '@supabase/supabase-js';
import { loadEnvFile } from 'node:process';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { z } from 'zod';
import { buildingProject, design, id, projectInput, toMeters } from '../../shared/model';
import { defaults, createProject } from '../../shared/project';
import { findHouseStyle, houseStyles, modernHouseStyles } from '../../shared/houseStyles';
import { createDeccanHouse, deccanHouseName, refineDeccanFrontage } from '../../shared/deccanHouse';
import { createWalnutDuplex, fitWalnutPorch, furnishWalnutRoyal, updateWalnutInterior, walnutDuplexName } from '../../shared/walnutDuplex';
import { createModernHome, extendGallerySkyDeck, furnishGalleryEssentials, gardenGalleryTerraces, modernHomes, redesignGallery } from '../../shared/modernHomes';
import { addGalleryPujaAndPlanting, completeGalleryRoyal } from '../../shared/galleryRoyal';
import { rebuildGardenCourtyard } from '../../shared/gardenCourtyard';
import { modernCollections } from '../../shared/modernCollections';
import { addVentilationOpening, completeFurnishings, fitFurnishingBudget } from '../../shared/completeFurnishings';
import { createStyleHouse } from '../../shared/styleProjects';
import { calculateBudget, catalog } from '../../shared/catalog';
import { cloudStore, localStore, demoOwner, HttpError } from './store';
import { mountMcp } from '../../mcp/src/server';

if (existsSync('.env')) loadEnvFile();
const demo = process.env.BUILDORA_LOCAL_DEMO === '1';
if (demo && process.env.NODE_ENV === 'production') throw new Error('Disable local demo in production.');
const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_PUBLISHABLE_KEY;
const secret = process.env.SUPABASE_SECRET_KEY;
if (!demo && (!url || !key || !secret)) throw new Error('Configure Supabase or set BUILDORA_LOCAL_DEMO=1.');
const auth = !demo && url && key ? createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } }) : null;
const publicUrl = process.env.BUILDORA_PUBLIC_URL;
const resource = publicUrl && !demo ? new URL('/mcp', publicUrl) : null;
if (resource && (resource.protocol !== 'https:' || resource.username || resource.password))
  throw new Error('BUILDORA_PUBLIC_URL must use HTTPS.');
const store = demo ? localStore() : cloudStore(url!, secret!);
const app = express();
app.disable('x-powered-by');
app.use(helmet({ contentSecurityPolicy: { directives: {
  connectSrc: ["'self'", 'blob:', ...(url ? [new URL(url).origin] : [])],
  scriptSrc: ["'self'"], imgSrc: ["'self'", 'data:', 'blob:'], workerSrc: ["'self'", 'blob:'],
} } }));
app.use(['/api', '/mcp'], rateLimit({ windowMs: 60_000, limit: 180 }));
app.use(express.json({ limit: '1mb' }));
app.get('/api/health', (_, response) => response.json({ status: 'ok', demo }));
if (resource && url) {
  app.get(['/.well-known/oauth-protected-resource', '/.well-known/oauth-protected-resource/mcp'], (_, res) => {
    res.json({ resource: resource.href, authorization_servers: [new URL('/auth/v1', url).href],
      bearer_methods_supported: ['header'], resource_name: 'Buildora' });
  });
}

const authenticate: express.RequestHandler = async (request, response, next) => {
  if (demo && request.path !== '/mcp') {
    response.locals.owner = demoOwner;
    return next();
  }
  const mcp = request.path === '/mcp';
  if (mcp && request.get('origin') && request.get('origin') !== resource?.origin)
    throw new HttpError(403, 'The browser origin is not allowed for this MCP endpoint.');
  if (mcp && resource) {
    response.set('WWW-Authenticate',
      'Bearer resource_metadata="' + resource.origin + '/.well-known/oauth-protected-resource/mcp"');
  }
  const token = request.get('authorization')?.match(/^Bearer (\S+)$/i)?.[1];
  if (!token || !auth) throw new HttpError(401, 'A valid Supabase access token is required.');
  const { data, error } = await auth.auth.getUser(token);
  if (error || !data.user) throw new HttpError(401, 'The access token is invalid or expired.');
  if (mcp && resource) {
    const { data: verified, error } = await auth.auth.getClaims(token);
    const audience = verified?.claims.aud;
    if (error || !verified || !(Array.isArray(audience) ? audience.includes(resource.href) : audience === resource.href))
      throw new HttpError(401, 'The access token must be issued for this MCP resource.');
    response.removeHeader('WWW-Authenticate');
  }
  response.locals.owner = data.user.id;
  next();
};

const createInput = z.object({ info: projectInput, example: z.boolean().optional() }).strict();
const updateInput = z.object({ revision: z.number().int().positive(), design: design.optional(), info: projectInput.optional() })
  .strict().refine(input => input.design || input.info, 'Provide project setup or a design.');
async function get(owner: string, projectId: string) {
  const project = await store.get(owner, id.parse(projectId));
  if (!project) throw new HttpError(404, 'Project not found.');
  return project;
}
const ownerId = process.env.BUILDORA_OWNER_ID;
const canEdit = (viewer: string) => demo ? viewer === demoOwner : viewer === ownerId;
function requireOwner(viewer: string) {
  if (!canEdit(viewer)) throw new HttpError(403, 'Only the workspace owner can change projects.');
}
async function getVisible(viewer: string, projectId: string) {
  if (canEdit(viewer)) return get(viewer, projectId);
  const project = ownerId && await store.get(ownerId, id.parse(projectId));
  if (!project || project.published !== true) throw new HttpError(404, 'Project not found.');
  return project;
}
const operations = {
  async list(viewer: string) {
    if (canEdit(viewer)) return store.list(viewer);
    return ownerId ? (await store.list(ownerId)).filter(project => project.published === true) : [];
  },
  get: getVisible,
  async create(owner: string, raw: unknown) {
    requireOwner(owner);
    const { info, example } = createInput.parse(raw);
    const normalized = { ...info, width: toMeters(info.width, info.unit), depth: toMeters(info.depth, info.unit) };
    return store.save(buildingProject.parse(createProject(normalized, owner, example)));
  },
  async update(owner: string, projectId: string, raw: unknown) {
    requireOwner(owner);
    const current = await get(owner, projectId);
    const { revision, ...edits } = updateInput.parse(raw);
    if (current.revision !== revision) throw new HttpError(409, 'A newer revision exists. Reload before saving.');
    return store.save(buildingProject.parse({ ...current, ...edits, revision: revision + 1,
      updatedAt: new Date().toISOString() }), revision);
  },
};
if (demo) {
  const projects = await store.list(demoOwner);
  if (!projects.some(project => project.info.name === walnutDuplexName || project.info.preferences.style === 'Walnut Gallery Duplex')) {
    await store.save(buildingProject.parse(createWalnutDuplex(demoOwner)));
  }
  if (!projects.some(project => project.info.name === deccanHouseName || project.info.preferences.style === 'Deccan Walnut Modern')) {
    await store.save(buildingProject.parse(createDeccanHouse(demoOwner)));
  }
  if (!projects.length) await operations.create(demoOwner, { info: defaults, example: true });
  for (const style of houseStyles) {
    if (projects.some(project => project.info.name === style.name+' House')) continue;
    const house = createStyleHouse(style,demoOwner);
    completeFurnishings(house);
    fitFurnishingBudget(house);
    await store.save(buildingProject.parse(house));
  }
  for (const [index, style] of modernHouseStyles.entries()) {
    const collection = modernCollections[index];
    const existing = projects.filter(project => project.info.preferences.style === style.name);
    if (existing.some(project => project.info.preferences.interior === collection.name ||
      project.design.floors.some(floor => floor.rooms.some(room => room.wallMaterial.startsWith(collection.id + '-studio-'))))) continue;
    const revised = createModernHome(modernHomes[index], style, collection, demoOwner);
    completeFurnishings(revised);
    fitFurnishingBudget(revised);
    const unedited = existing.find(project => project.revision === 1 && project.info.name === revised.info.name);
    if (unedited) {
      await store.save(buildingProject.parse({ ...revised, id:unedited.id, revision:unedited.revision + 1 }), unedited.revision);
    } else {
      await store.save(buildingProject.parse(revised));
    }
  }
  for (const project of projects) {
    if (project.info.preferences.style === 'Garden Modern') {
      if (rebuildGardenCourtyard(project)) await store.save(buildingProject.parse({
        ...project,revision:project.revision+1,updatedAt:new Date().toISOString(),
      }),project.revision);
      continue;
    }
    if (project.info.preferences.style === 'Gallery Modern') {
      const exterior = redesignGallery(project);
      const essentials = furnishGalleryEssentials(project);
      const gardens = gardenGalleryTerraces(project);
      const skyDeck = extendGallerySkyDeck(project);
      const royal = completeGalleryRoyal(project);
      const puja = addGalleryPujaAndPlanting(project);
      if (exterior || essentials || gardens || skyDeck || royal || puja) await store.save(buildingProject.parse({
        ...project,revision:project.revision+1,updatedAt:new Date().toISOString(),
      }),project.revision);
      continue;
    }
    if (project.info.preferences.style === 'Walnut Gallery Duplex') {
      const porch = fitWalnutPorch(project);
      const royal = furnishWalnutRoyal(project);
      const interior = updateWalnutInterior(project);
      if (porch || royal || interior) await store.save(buildingProject.parse({
        ...project,revision:project.revision+1,updatedAt:new Date().toISOString(),
      }),project.revision);
      continue;
    }
    if (project.info.preferences.style === 'Deccan Walnut Modern') {
      if (refineDeccanFrontage(project)) await store.save(buildingProject.parse({
        ...project, revision:project.revision+1, updatedAt:new Date().toISOString(),
      }),project.revision);
      continue;
    }
    const style = findHouseStyle(project.info.preferences.style);
    if (!style && !/^(The )?Courtyard/.test(project.info.name)) continue;
    if (style && modernHouseStyles.includes(style) &&
        !modernCollections.some(collection => collection.name === project.info.preferences.interior)) continue;
    const furnishings = completeFurnishings(project);
    const priced = fitFurnishingBudget(project);
    const ventilation = addVentilationOpening(project);
    if (!furnishings && !priced && !ventilation) continue;
    await store.save(buildingProject.parse({ ...project, revision:project.revision+1,
      updatedAt:new Date().toISOString() }), project.revision);
  }
}

app.use('/api', authenticate);
app.get('/api/me', (_, res) => res.json({ id: res.locals.owner, canEdit: canEdit(res.locals.owner), demo }));
app.get('/api/catalog', (_, res) => res.json(catalog));
app.get('/api/projects', async (_, res) => res.json(await operations.list(res.locals.owner)));
app.post('/api/projects', async (req, res) => res.status(201).json(await operations.create(res.locals.owner, req.body)));
app.post('/api/projects/import', async (req, res) => {
  const owner = res.locals.owner;
  requireOwner(owner);
  const backup = buildingProject.parse(req.body);
  const hash = createHash('sha256').update(owner + ':' + backup.id).digest('hex');
  const projectId = [hash.slice(0, 8), hash.slice(8, 12), '4' + hash.slice(13, 16),
    '8' + hash.slice(17, 20), hash.slice(20, 32)].join('-');
  const existing = await store.get(owner, projectId);
  if (existing) { res.json(existing); return; }
  try {
    res.status(201).json(await store.save({ ...backup, id: projectId, ownerId: owner,
      published: false, revision: 1, updatedAt: new Date().toISOString() }));
  } catch (error) {
    const imported = await store.get(owner, projectId);
    if (!imported) throw error;
    res.json(imported);
  }
});
app.get('/api/projects/:id', async (req, res) => res.json(await getVisible(res.locals.owner, req.params.id)));
app.patch('/api/projects/:id/publication', async (req, res) => {
  const owner = res.locals.owner;
  requireOwner(owner);
  const { revision, published } = z.object({ revision: z.number().int().positive(), published: z.boolean() }).strict().parse(req.body);
  const project = await get(owner, req.params.id);
  if (project.revision !== revision) throw new HttpError(409, 'A newer revision exists. Reload before publishing.');
  res.json(await store.save({ ...project, published, revision: revision + 1, updatedAt: new Date().toISOString() }, revision));
});
app.put('/api/projects/:id', async (req, res) => res.json(await operations.update(res.locals.owner, req.params.id, req.body)));
app.get('/api/projects/:id/budget', async (req, res) => res.json(calculateBudget(await getVisible(res.locals.owner, req.params.id))));
app.get('/api/projects/:id/versions', async (req, res) => {
  requireOwner(res.locals.owner);
  const project = await get(res.locals.owner, req.params.id);
  res.json(await store.versions(res.locals.owner, project.id));
});
app.use('/api', (_, res) => res.sendStatus(404));
mountMcp(app, authenticate, operations, createInput, updateInput);
if (process.env.BUILDORA_MCP_DEMO === '1') {
  const sampleOwner = crypto.randomUUID();
  const sample = createProject({...defaults, name:'BUILDORA public sample'}, sampleOwner, true);
  const demoOnly: express.RequestHandler = (req,res,next) => {
    const origin = req.get('origin');
    if (origin && origin !== resource?.origin) return res.sendStatus(403);
    res.locals.owner = sampleOwner;
    next();
  };
  const unavailable = async () => { throw new HttpError(405,'The sample is read-only.'); };
  mountMcp(app,demoOnly,{
    async list() { return [sample]; },
    async get(_, projectId) {
      if (projectId !== sample.id) throw new HttpError(404,'Sample project not found.');
      return sample;
    },
    create:unavailable, update:unavailable,
  },createInput,updateInput,{readonlyDemo:true});
}

const dist = resolve('dist');
if (existsSync(dist)) {
  app.use(express.static(dist));
  app.get('/{*path}', (_, res) => res.sendFile(resolve(dist, 'index.html')));
}
const handleError: express.ErrorRequestHandler = (error, _, res, next) => {
  if (res.headersSent) return next(error);
  if (error instanceof z.ZodError) return res.status(422).json({ error: error.issues.map(issue => issue.message).join(' ') });
  if (error instanceof HttpError) return res.status(error.status).json({ error: error.message });
  if (error.status === 400 || error.status === 413) return res.status(error.status).json({ error: 'Invalid request body.' });
  console.error('Unhandled request error', error);
  res.status(500).json({ error: 'Buildora could not complete this request.' });
};
app.use(handleError);
const port = Number(process.env.PORT ?? 3001);
app.listen(port, demo ? '127.0.0.1' : '0.0.0.0', () => console.log('Buildora API ready on port ' + port));
