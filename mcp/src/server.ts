import type express from 'express';
import { z } from 'zod';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import { design, id, room, furniture, waypoint, projectInput, type BuildingProject } from '../../shared/model';
import { calculateBudget, catalog } from '../../shared/catalog';

interface Operations {
  list(owner: string): Promise<BuildingProject[]>;
  get(owner: string, id: string): Promise<BuildingProject>;
  create(owner: string, raw: unknown): Promise<BuildingProject>;
  update(owner: string, id: string, raw: unknown): Promise<BuildingProject>;
}
const demoTools = new Set(['list_projects','get_project','get_project_status','get_building_design','get_catalog_items',
  'calculate_budget','get_design_budget','get_camera_tour']);
export function mountMcp(app: express.Express, auth: express.RequestHandler, api: Operations,
  createInput: z.ZodObject, updateInput: z.ZodType, options?: { readonlyDemo: true }) {
  app.all(options?.readonlyDemo ? '/mcp/demo' : '/mcp', auth, async (req, res) => {
    if (req.method !== 'POST') return res.sendStatus(405);
    const owner: string = res.locals.owner;
    const server = new McpServer({ name: 'buildora', version: '0.1.0' });
    const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
    res.once('close', () => { void server.close(); });
    const register = <T extends z.ZodRawShape>(name: string, description: string, shape: T,
      run: (args: z.infer<z.ZodObject<T>>) => Promise<unknown>) => {
      if (options?.readonlyDemo && !demoTools.has(name)) return;
      const schema = z.object(shape).strict();
      const inputSchema: z.ZodObject = schema;
      server.registerTool(name, { description, inputSchema }, async (args: unknown): Promise<CallToolResult> => {
        try {
          const result = await run(schema.parse(args));
          return { content: [{ type: 'text', text: JSON.stringify(result) }], structuredContent: { result } };
        } catch (error) {
          const message = error instanceof z.ZodError ? error.issues.map(issue => issue.message).join(' ')
            : error instanceof Error && ('status' in error || error instanceof RangeError) ? error.message : 'The operation failed.';
          return { isError: true, content: [{ type: 'text', text: message }] };
        }
      });
    };
    const key = { projectId: id };
    const rev = { ...key, revision: z.number().int().positive() };
    type Edit = z.infer<z.ZodObject<typeof rev>>;
    const mutate = async (args: Edit, change: (draft: BuildingProject['design']) => void) => {
      const { design } = await api.get(owner, args.projectId);
      change(design);
      return api.update(owner, args.projectId, { revision: args.revision, design });
    };
    const locate = (design: BuildingProject['design'], roomId: string) => {
      const floor = design.floors.find(level => level.rooms.some(room => room.id === roomId));
      if (!floor) throw new RangeError('Room not found.');
      return { floor, room: floor.rooms.find(room => room.id === roomId)! };
    };
    register('create_project', 'Create a project. Plot measurements use the selected unit.', createInput.shape,
      raw => api.create(owner, raw));
    register('get_project', 'Retrieve an owned project.', key, a => api.get(owner, a.projectId));
    register('list_projects', 'List owned projects.', {}, () => api.list(owner));
    register('update_project', 'Update setup or design using the current revision and dimensions in meters.',
      { ...rev, info: projectInput.optional(), design: design.optional() },
      ({ projectId, ...a }) => api.update(owner, projectId, updateInput.parse(a)));
    register('get_project_status', 'Get the current project revision and last updated time.', key, async a => {
      const { id, revision, updatedAt } = await api.get(owner, a.projectId);
      return { id, revision, updatedAt };
    });
    register('get_building_design', 'Retrieve project geometry and its revision.', key, async a => {
      const { design, revision } = await api.get(owner, a.projectId);
      return { design, revision };
    });
    for (const name of ['save_design_proposal', 'update_design']) {
      register(name, 'Save a complete design in meters with revision checking.', { ...rev, design },
        a => api.update(owner, a.projectId, { revision: a.revision, design: a.design }));
    }
    register('save_room_layout', 'Replace the room layout on one floor.', { ...rev, floorId: id, rooms: z.array(room).max(100) },
      a => mutate(a, d => {
        const level = d.floors.find(level => level.id === a.floorId);
        if (!level) throw new RangeError('Floor not found.');
        level.rooms = a.rooms;
      }));
    register('add_room', 'Add a room to its existing floor.', { ...rev, room }, a => mutate(a, d => {
      const level = d.floors.find(level => level.id === a.room.floorId);
      if (!level) throw new RangeError('Floor not found.');
      level.rooms.push(a.room);
    }));
    register('update_room', 'Replace an existing room document.', { ...rev, room }, a => mutate(a, d => {
      const { floor, room: prior } = locate(d, a.room.id);
      floor.rooms[floor.rooms.indexOf(prior)] = a.room;
    }));
    register('remove_room', 'Remove a room and its budget allowances.', { ...rev, roomId: id }, a => mutate(a, d => {
      const { floor } = locate(d, a.roomId);
      floor.rooms = floor.rooms.filter(room => room.id !== a.roomId);
      d.budgetItems = d.budgetItems.filter(item => item.roomId !== a.roomId);
    }));
    register('get_catalog_items', 'Search the illustrative catalog.', { query: z.string().max(100).optional() },
      async a => catalog.filter(item => (item.name + ' ' + item.category).toLowerCase().includes(a.query?.toLowerCase() ?? '')));
    register('add_furniture', 'Place furniture using room-relative coordinates.', { ...rev, roomId: id, furniture },
      a => mutate(a, d => { locate(d, a.roomId).room.furniture.push(a.furniture); }));
    register('update_furniture', 'Replace the placement of an existing furniture item.', { ...rev, roomId: id, furniture },
      a => mutate(a, d => {
        const items = locate(d, a.roomId).room.furniture;
        const index = items.findIndex(item => item.id === a.furniture.id);
        if (index < 0) throw new RangeError('Furniture not found.');
        items[index] = a.furniture;
      }));
    register('remove_furniture', 'Remove an existing furniture placement.', { ...rev, roomId: id, furnitureId: id },
      a => mutate(a, d => {
        const room = locate(d, a.roomId).room;
        if (!room.furniture.some(item => item.id === a.furnitureId)) throw new RangeError('Furniture not found.');
        room.furniture = room.furniture.filter(item => item.id !== a.furnitureId);
      }));
    register('update_materials', 'Assign room finish catalog IDs.', { ...rev, roomId: id,
      floorMaterial: z.string().min(1).max(120), wallMaterial: z.string().min(1).max(120), ceilingMaterial: z.string().min(1).max(120) },
      ({ floorMaterial, wallMaterial, ceilingMaterial, ...a }) => mutate(a, d =>
        Object.assign(locate(d, a.roomId).room, { floorMaterial, wallMaterial, ceilingMaterial })));
    for (const name of ['calculate_budget', 'get_design_budget']) {
      register(name, 'Calculate the saved design budget using catalog prices.', key,
        async a => calculateBudget(await api.get(owner, a.projectId)));
    }
    register('update_budget_item', 'Insert or update a catalog allowance by ID.', { ...rev,
      item: design.shape.budgetItems.element }, a => mutate(a, d => {
      d.budgetItems = [...d.budgetItems.filter(item => item.id !== a.item.id), a.item];
    }));
    register('compare_designs', 'Compare budgets of two owned projects.', { ...key, otherProjectId: id }, async a => {
      const [first, second] = await Promise.all([api.get(owner, a.projectId), api.get(owner, a.otherProjectId)]);
      return { first: calculateBudget(first), second: calculateBudget(second) };
    });
    register('get_camera_tour', 'Read saved camera waypoints.', key, async a => (await api.get(owner, a.projectId)).design.camera);
    register('save_camera_tour', 'Replace saved camera waypoints.', { ...rev, camera: z.array(waypoint).max(150) },
      a => mutate(a, d => { d.camera = a.camera; }));

    await server.connect(transport);
    await transport.handleRequest(req, res, req.body);
  });
}
