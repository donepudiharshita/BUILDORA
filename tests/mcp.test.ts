import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import express from 'express';
import { z } from 'zod';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { mountMcp } from '../mcp/src/server';
import { createProject, defaults } from '../shared/project';
import { buildingProject, design, projectInput } from '../shared/model';

test('MCP HTTP client discovers and uses project tools with an authenticated fixture', async () => {
  const owner = crypto.randomUUID();
  const projects = new Map<string, ReturnType<typeof createProject>>();
  const app = express();
  app.use(express.json());
  const createInput = z.object({ info: projectInput, example: z.boolean().optional() }).strict();
  const updateInput = z.object({ revision: z.number().int(), design }).strict();
  mountMcp(app, (req, res, next) => {
    if (req.get('authorization') !== 'Bearer fixture') return res.sendStatus(401);
    res.locals.owner = owner;
    next();
  }, {
    async list(user) { return [...projects.values()].filter(project => project.ownerId === user); },
    async get(user, id) {
      const project = projects.get(id);
      if (!project || project.ownerId !== user) throw new Error('Missing project');
      return structuredClone(project);
    },
    async create(user, value) {
      const { info, example } = createInput.parse(value);
      const project = createProject(info, user, example);
      projects.set(project.id, project);
      return project;
    },
    async update(user, id, value) {
      const current = await this.get(user, id);
      const { revision, design } = updateInput.parse(value);
      if (revision !== current.revision) throw new RangeError('Stale revision');
      const project = buildingProject.parse({ ...current, revision: revision+1, design });
      projects.set(id, project);
      return project;
    },
  }, createInput, updateInput);
  mountMcp(app, (_,res,next) => { res.locals.owner=owner; next(); }, {
    async list() { return []; },
    async get() { throw new Error('No sample project for this fixture.'); },
    async create() { throw new Error('Read-only.'); },
    async update() { throw new Error('Read-only.'); },
  },createInput,updateInput,{readonlyDemo:true});
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  const endpoint = new URL('http://127.0.0.1:' + address.port + '/mcp');
  const client = new Client({ name: 'buildora-test', version: '1.0.0' });
  const guest = new Client({ name:'buildora-demo-test',version:'1.0.0' });
  try {
    const rejected = await fetch(endpoint, { method: 'POST', body: '{}' });
    assert.equal(rejected.status, 401);
    await client.connect(new StreamableHTTPClientTransport(endpoint, {
      requestInit: { headers: { Authorization: 'Bearer fixture' } },
    }));
    assert.equal((await client.listTools()).tools.length, 23);
    await guest.connect(new StreamableHTTPClientTransport(new URL('/mcp/demo',endpoint)));
    const guestTools=(await guest.listTools()).tools.map(tool=>tool.name);
    assert.ok(guestTools.includes('list_projects'));
    assert.ok(!guestTools.includes('create_project'));
    assert.equal((await guest.callTool({name:'list_projects',arguments:{}})).isError,undefined);
    assert.equal((await client.callTool({ name: 'list_projects', arguments: { ownerId: 'untrusted' } })).isError, true);
    const created = await client.callTool({ name: 'create_project', arguments: { info: defaults, example: true } });
    assert.equal(created.isError, undefined);
    const project = buildingProject.parse((created.structuredContent as { result: unknown }).result);
    const updated = await client.callTool({ name: 'remove_room', arguments: {
      projectId: project.id, revision: project.revision, roomId: project.design.floors[0].rooms[0].id,
    } });
    const saved = buildingProject.parse((updated.structuredContent as { result: unknown }).result);
    assert.equal(saved.revision, 2);
    assert.equal(saved.design.floors[0].rooms.length, project.design.floors[0].rooms.length - 1);
  } finally {
    await guest.close();
    await client.close();
    server.close();
  }
});
