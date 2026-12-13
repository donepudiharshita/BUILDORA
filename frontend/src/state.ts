import { create } from 'zustand';
import { buildingProject, type BuildingProject } from '../../shared/model';

interface EditorState {
  project: BuildingProject | null;
  past: BuildingProject[];
  future: BuildingProject[];
  dirty: boolean;
  error: string;
  load: (project: BuildingProject) => void;
  edit: (change: (draft: BuildingProject) => void) => void;
  undo: () => void;
  redo: () => void;
}
export const useEditor = create<EditorState>((set, get) => ({
  project: null, past: [], future: [], dirty: false, error: '',
  load: project => set({ project, past: [], future: [], dirty: false, error: '' }),
  edit: change => {
    const { project, past } = get();
    if (!project) return;
    const draft = structuredClone(project);
    change(draft);
    const checked = buildingProject.safeParse(draft);
    if (!checked.success) return set({ error: checked.error.issues[0].message });
    set({ project: checked.data, dirty: true, past: [...past.slice(-49), project], future: [], error: '' });
  },
  undo: () => {
    const { project, past, future } = get();
    if (project && past.length) set({ project: past.at(-1), past: past.slice(0, -1), future: [project, ...future], dirty: true, error: '' });
  },
  redo: () => {
    const { project, past, future } = get();
    if (project && future.length) set({ project: future[0], past: [...past, project], future: future.slice(1), dirty: true, error: '' });
  },
}));
