import { createClient } from '@supabase/supabase-js';
import { mkdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { buildingProject, type BuildingProject } from '../../shared/model';

export const demoOwner = '5aaf18b9-b842-4dfe-8df4-49e496f7e563';
export class HttpError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

type Row = { document: Pick<BuildingProject, 'info' | 'design' | 'published'>; id: string; owner_id: string;
  revision: number; updated_at: string };
const decode = (row: Row) => buildingProject.parse({
  ...row.document, id: row.id, ownerId: row.owner_id, revision: row.revision,
  updatedAt: new Date(row.updated_at).toISOString(), schemaVersion: 1,
});
const encode = ({ info, design, published }: BuildingProject) => ({ info, design, published: published ?? false });

export function localStore() {
  mkdirSync('.buildora', { recursive: true });
  const db = new DatabaseSync('.buildora/demo.sqlite');
  db.exec(`pragma journal_mode = WAL;
    create table if not exists projects (id text primary key, owner text not null, revision int not null, body text not null);
    create table if not exists versions (id text not null, revision int not null, body text not null, primary key(id, revision));`);
  const parse = (row: Record<string, unknown>) => buildingProject.parse(JSON.parse(String(row.body)));
  db.exec(`create trigger if not exists version_insert after insert on projects begin
    insert into versions values (new.id, new.revision, new.body); end;
    create trigger if not exists version_update after update on projects begin
    insert into versions values (new.id, new.revision, new.body); end;`);
  return {
    async list(owner: string) {
      return db.prepare('select body from projects where owner = ?').all(owner).map(parse)
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    },
    async get(owner: string, id: string) {
      const row = db.prepare('select body from projects where owner = ? and id = ?').get(owner, id);
      return row ? parse(row) : null;
    },
    async save(project: BuildingProject, expected?: number) {
      const body = JSON.stringify(project);
      const result = expected === undefined
        ? db.prepare('insert into projects values (?, ?, ?, ?)').run(project.id, project.ownerId, project.revision, body)
        : db.prepare('update projects set revision = ?, body = ? where id = ? and owner = ? and revision = ?')
          .run(project.revision, body, project.id, project.ownerId, expected);
      if (!result.changes) throw new HttpError(409, 'A newer revision exists. Reload before saving.');
      return project;
    },
    async versions(owner: string, id: string) {
      return db.prepare('select v.body from versions v join projects p on p.id = v.id where p.owner = ? and p.id = ? order by v.revision desc')
        .all(owner, id).map(parse);
    },
  };
}

export function cloudStore(url: string, secret: string): ReturnType<typeof localStore> {
  const db = createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });
  return {
    async list(owner) {
      const { data, error } = await db.from('projects').select().eq('owner_id', owner).order('updated_at', { ascending: false });
      if (error) throw error;
      return data.map(decode);
    },
    async get(owner, id) {
      const { data, error } = await db.from('projects').select().eq('owner_id', owner).eq('id', id).maybeSingle();
      if (error) throw error;
      return data ? decode(data) : null;
    },
    async save(project, expected) {
      const query = db.from('projects');
      const write = expected === undefined
        ? query.insert({ id: project.id, owner_id: project.ownerId, document: encode(project) })
        : query.update({ document: encode(project) }).eq('id', project.id).eq('owner_id', project.ownerId).eq('revision', expected);
      const { data, error } = await write.select().maybeSingle();
      if (error) throw error;
      if (!data) throw new HttpError(409, 'A newer revision exists. Reload before saving.');
      return decode(data);
    },
    async versions(owner, id) {
      if (!await this.get(owner, id)) return [];
      const { data, error } = await db.from('project_versions').select().eq('project_id', id).order('revision', { ascending: false });
      if (error) throw error;
      return data.map(row => decode({ ...row, id, owner_id: owner, updated_at: row.created_at } as Row));
    },
  };
}
