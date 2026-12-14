import { lazy, Suspense, useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Link, Navigate, Route, Routes, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowDownRight, ArrowLeft, ArrowRight, Box, ChevronRight, CircleHelp, Grid2X2, Hand, Layers, LogOut, Minus, Plus, Redo2, Ruler, Save, Undo2 } from 'lucide-react';
import { api, supabase } from './api';
import { useEditor } from './state';
import Plan from './Plan';
import HouseElevation from './HouseElevation';
import { findHouseStyle, modernHouseStyles } from '../../shared/houseStyles';
import { defaults } from '../../shared/project';
import { fromMeters, projectInput, toMeters, type BuildingProject, type ProjectInput, type Room } from '../../shared/model';
import { calculateBudget, catalog, isOpenableStorage } from '../../shared/catalog';
import { findFurnitureSpace, findWallSpace } from '../../shared/placement';
import './style.css';

const Scene = lazy(() => import('./Scene'));
const CatalogPreview = lazy(() => import('./Scene').then(module => ({ default: module.CatalogPreview })));
const currency = (value: number, code: string) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: code, maximumFractionDigits: 0 }).format(value);
const message = (error: unknown) => error instanceof Error ? error.message : 'The request failed.';
const roomCategories: Record<string, string[]> = {
  Living: ['Seating','Tables','Storage','Electronics'], Dining: ['Seating','Tables','Storage'],
  Kitchen: ['Kitchen','Storage'], Bathroom: ['Bathroom','Storage'],
  Bedroom: ['Bedroom','Storage','Seating','Tables','Office'],
  Circulation: ['Storage','Tables'], Balcony: ['Outdoor'], Courtyard: ['Outdoor'],
};
function Logo() {
  return <Link to="/" className="logo"><span className="mark"><Layers size={19}/></span>buildora<span className="dot">.</span></Link>;
}
function Shell({ children, demo, email }: { children: ReactNode; demo: boolean; email?: string }) {
  return <><header><Logo/><nav><Link to="/projects">Projects</Link><Link to="/connection">Claude connection</Link></nav>
    <div className="header-end">{email && <small>{email}</small>}{demo ? <span className="pill">Local workspace</span> :
      <button className="plain" onClick={() => void supabase?.auth.signOut()}><LogOut size={16}/> Sign out</button>}</div>
  </header>{children}</>;
}
function Landing({ active }: { active: boolean }) {
  return <div className="landing"><header><Logo/><Link className="primary" to={active ? '/projects' : '/login'}>Open workspace <ArrowRight size={17}/></Link></header>
    <main className="hero"><div><span className="eyebrow">Architectural design studio</span>
      <h1>Make room<br/>for better <em>design.</em></h1>
      <p>Plan your space in 2D, explore it in 3D, and price the choices that bring it together.</p>
      <Link className="primary" to={active ? '/projects' : '/login'}>Enter the studio <ArrowRight size={18}/></Link>
    </div><figure className="hero-art">
      <img src="/design/courtyard-exterior.jpg" alt="Modern two-storey courtyard house with stone walls, timber fins and tall windows" fetchPriority="high"/>
      <figcaption>Courtyard residence · Exterior concept</figcaption>
    </figure></main>
    <section className="interior-feature" aria-labelledby="interior-heading">
      <figure><img src="/design/courtyard-interior.jpg" alt="Sunlit living room with oak flooring, a linen sofa and a courtyard view" loading="lazy"/>
        <figcaption>Courtyard residence · Interior concept</figcaption></figure>
      <div><h2 id="interior-heading">Walk through your design</h2>
        <p>Explore each room at eye level, inspect the whole building in dollhouse view, or record a cinematic walkthrough.</p>
        <Link className="primary" to={active ? '/projects' : '/login'}>Explore a project <ArrowRight size={17}/></Link></div>
    </section>
    <footer>Conceptual designs and indicative estimates. Have a qualified local professional verify regulations, site conditions, structural calculations, fire safety and permits.</footer></div>;
}
function Login() {
  const [signup, setSignup] = useState(false);
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) { setNotice('Configure Supabase or enable local demo mode.'); return; }
    const values = new FormData(event.currentTarget);
    const credentials = { email: String(values.get('email')), password: String(values.get('password')) };
    setBusy(true);
    try {
      const { data, error } = signup ? await supabase.auth.signUp(credentials) : await supabase.auth.signInWithPassword(credentials);
      if (error) throw error;
      if (!data.session) setNotice('Check your email for the confirmation link.');
    } catch (error) { setNotice(message(error)); } finally { setBusy(false); }
  }
  return <><header><Logo/></header><main className="page narrow"><h1>{signup ? 'Create an account' : 'Sign in'}</h1>
    <form className="panel form" onSubmit={submit}>
      <label>Email<input required name="email" type="email" autoComplete="email"/></label>
      <label>Password<input required name="password" type="password" minLength={8} autoComplete={signup ? 'new-password' : 'current-password'}/></label>
      <button className="primary" disabled={busy}>{busy ? 'Please wait…' : signup ? 'Create account' : 'Sign in'}</button>
      <button className="plain" type="button" onClick={() => { setSignup(!signup); setNotice(''); }}>
        {signup ? 'Use an existing account' : 'Create an account'}</button>{notice && <p role="status">{notice}</p>}
    </form></main></>;
}
function Projects({ canEdit }: { canEdit: boolean }) {
  const [importing, setImporting] = useState(false);
  const [importStatus, setImportStatus] = useState('');
  async function importDesigns(file: File) {
    setImporting(true);
    setError('');
    setImportStatus('');
    let completed = 0;
    try {
      const backup: unknown = JSON.parse(await file.text());
      if (!Array.isArray(backup) || !backup.length) throw new Error('Choose a BUILDORA design backup.');
      for (const project of backup) {
        await api<BuildingProject>('/projects/import', 'POST', project);
        completed++;
      }
      setImportStatus(completed + ' designs available in Projects.');
    } catch (error) {
      setError(completed + ' designs processed. ' + message(error));
    } finally {
      await api<BuildingProject[]>('/projects').then(setItems).catch(error => setError(message(error)));
      setImporting(false);
    }
  }
  const [items, setItems] = useState<BuildingProject[]>();
  const [error, setError] = useState('');
  useEffect(() => { void api<BuildingProject[]>('/projects').then(setItems).catch(error => setError(message(error))); }, []);
  const rank = (project: BuildingProject) => {
    if (project.info.preferences.style === 'Walnut Gallery Duplex') return -2;
    if (project.info.preferences.style === 'Deccan Walnut Modern') return -1;
    const modern = modernHouseStyles.findIndex(style => style.name === project.info.preferences.style);
    if (modern >= 0) return modern;
    if (project.info.name === 'Courtyard Residence — Fully Furnished') return modernHouseStyles.length;
    return modernHouseStyles.length + (findHouseStyle(project.info.preferences.style) ? 1 : 2);
  };
  const gallery = items && [...items].sort((a,b) => rank(a)-rank(b));
  return <main className="page"><div className="page-heading"><div><span className="eyebrow">Workspace</span>
    <h1>Projects</h1><p>Open a design and pick up where you left off.</p></div>
    {canEdit && <div className="actions"><label>{importing ? 'Importing designs…' : 'Import design backup'}
      <input type="file" accept=".json,application/json" disabled={importing} onChange={event => {
        const file = event.currentTarget.files?.[0];
        event.currentTarget.value = '';
        if (file) void importDesigns(file);
      }}/></label><Link className="primary" to="/projects/new"><Plus size={18}/> New project</Link></div>}</div>
    {importStatus && <p role="status">{importStatus}</p>}
    {error && <p role="alert">{error}</p>}{!items && !error && <p>Loading projects…</p>}
    {items?.length === 0 && <p className="panel">{canEdit ? 'Create a new project or import a design backup.' : 'No house designs have been published yet.'}</p>}
    <div className="project-grid">{gallery?.map(project => {
      const budget = calculateBudget(project);
      const style = findHouseStyle(project.info.preferences.style);
      return <Link className="project-card" to={'/projects/' + project.id} key={project.id}>
        <div className="thumbnail">{style ? <HouseElevation project={project} style={style}/> :
          <Plan project={project} floor={project.design.floors[0]} selected="" select={() => {}}/>}</div>
        <div className="project-meta"><span className="eyebrow">{project.info.type}</span><h2>{project.info.name} <ArrowDownRight size={21}/></h2>
          <p>{fromMeters(project.info.width, project.info.unit).toFixed(1)} × {fromMeters(project.info.depth, project.info.unit).toFixed(1)} {project.info.unit}
            {' · '}{project.info.floorCount} {project.info.floorCount === 1 ? 'floor' : 'floors'}</p><small>{new Date(project.updatedAt).toLocaleDateString()} · {
              !budget.catalogCompatible ? 'Catalog prices unavailable' : budget.overrun ? 'Over project budget' :
              budget.furnitureBalance < 0 ? 'Over furniture budget' : budget.construction === null ? 'Catalog within budget' : 'Within budget'}</small></div>
      </Link>;
    })}</div></main>;
}

const requirementNames = { living: 'Living room', kitchen: 'Kitchen', dining: 'Dining', balcony: 'Balcony', parking: 'Parking',
  garden: 'Garden', staircase: 'Staircase', storage: 'Storage', additional: 'Additional spaces' } as const;
const preferenceNames = { style: 'Design style', interior: 'Interior', exterior: 'Exterior', materials: 'Materials', palette: 'Color palette', furniture: 'Furniture' } as const;
function Wizard() {
  const [info, setInfo] = useState(defaults);
  const [step, setStep] = useState(0);
  const [example, setExample] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  const update = <K extends keyof ProjectInput,>(key: K, value: ProjectInput[K]) => setInfo(old => ({ ...old, [key]: value }));
  const fields = (keys: Partial<Record<keyof ProjectInput, string>>) => Object.entries(keys).map(([key, label]) => {
    const id = key as keyof ProjectInput;
    const value = info[id];
    return <label key={key}>{label}<input value={String(value ?? '')} type={typeof value === 'number' || id === 'rate' ? 'number' : 'text'}
      required={id === 'name' || id === 'type' || id === 'construction' || id === 'quality'}
      step="any" onChange={e => update(id, (id === 'rate' && !e.target.value ? undefined
        : typeof value === 'number' || id === 'rate' ? +e.target.value : e.target.value) as never)}/></label>;
  });
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (step < 3) { setStep(step + 1); return; }
    setBusy(true); setError('');
    try {
      const data = projectInput.parse(info);
      if (example && (data.floorCount !== 2 || toMeters(data.width,data.unit) < 15 || toMeters(data.depth,data.unit) < 13))
        throw new Error('The example requires two floors and a plot at least 15 × 13 m.');
      const created = await api<BuildingProject>('/projects', 'POST', { info: data, example });
      navigate('/projects/' + created.id);
    } catch (error) { setError(message(error)); } finally { setBusy(false); }
  }
  return <main className="page narrow"><Link className="back" to="/projects"><ArrowLeft size={16}/> Projects</Link>
    <h1>New project</h1><div className="steps">{['Plot', 'Requirements', 'Preferences', 'Budget'].map((label, index) =>
      <span key={label} aria-current={index === step ? 'step' : undefined}>{label}</span>)}</div>
    <form className="panel form" onSubmit={submit}>
      {step === 0 && <><div className="fields">{fields({ name: 'Project name', type: 'Project type', location: 'Location',
        width: 'Plot width', depth: 'Plot depth', floorCount: 'Number of floors', construction: 'Construction type' })}
        <label>Measurement unit<select value={info.unit} onChange={e => update('unit', e.target.value as ProjectInput['unit'])}>
          <option value="m">Meters</option><option value="ft">Feet</option></select></label></div>
        <label className="inline"><input type="checkbox" checked={example} onChange={e => setExample(e.target.checked)}/> Start with the two-floor example house</label></>}
      {step === 1 && <div className="fields">{(['bedrooms','bathrooms'] as const).map(key => <label key={key}>{key}
        <input type="number" min="0" value={info.requirements[key]} onChange={e => update('requirements', { ...info.requirements, [key]: +e.target.value })}/></label>)}
        {Object.entries(requirementNames).map(([key,label]) => <label key={key}>{label}<input value={info.requirements[key as keyof typeof requirementNames]}
          onChange={e => update('requirements', { ...info.requirements, [key]: e.target.value })}/></label>)}</div>}
      {step === 2 && <div className="fields">{Object.entries(preferenceNames).map(([key,label]) => <label key={key}>{label}
        <input value={info.preferences[key as keyof typeof preferenceNames]}
          onChange={e => update('preferences', { ...info.preferences, [key]: e.target.value })}/></label>)}</div>}
      {step === 3 && <div className="fields">{fields({ budget: 'Maximum budget', furnitureBudget: 'Furniture budget',
        quality: 'Material quality', estimatePreferences: 'Estimate notes', rate: 'Optional construction rate per m²' })}
        <label>Currency<select value={info.currency} onChange={e => update('currency', e.target.value as ProjectInput['currency'])}>
          {['INR','USD','EUR','GBP'].map(code => <option key={code}>{code}</option>)}</select></label></div>}
      {error && <p role="alert">{error}</p>}
      <div className="actions">{step > 0 && <button type="button" onClick={() => setStep(step - 1)}>Back</button>}
        <button className="primary" disabled={busy}>{step < 3 ? 'Continue' : busy ? 'Creating…' : 'Create project'}<ArrowRight size={16}/></button></div>
    </form></main>;
}

function Studio({ canEdit }: { canEdit: boolean }) {
  const { id } = useParams();
  const editor = useEditor();
  const [floorIndex, setFloor] = useState(0);
  const [roomId, setRoom] = useState('');
  const [tab, setTab] = useState('plan');
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState(false);
  const [request, setRequest] = useState('');
  const [saving, setSaving] = useState(false);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [catalogView, setCatalogView] = useState('all');
  const [catalogNotice, setCatalogNotice] = useState('');
  const [preview, setPreview] = useState('');
  const [edge, setEdge] = useState<Room['walls'][number]>('north');
  const [aperture, setAperture] = useState({ offset: 0.5, width: 0.9 });
  useEffect(() => {
    let active = true;
    const refresh = async () => {
      try {
        const latest = await api<BuildingProject>('/projects/' + id);
        const state = useEditor.getState();
        if (active && (!state.project || state.project.id !== id ||
          (!state.dirty && state.project.revision < latest.revision))) state.load(latest);
      } catch (error) { if (active && useEditor.getState().project?.id !== id) setRequest(message(error)); }
    };
    void refresh();
    const timer = setInterval(() => void refresh(), 5000);
    return () => { active = false; clearInterval(timer); };
  }, [id]);
  const project = editor.project;
  if (!project || project.id !== id) return <main className="page">{request || 'Loading studio…'}</main>;
  const level = project.design.floors[floorIndex] ?? project.design.floors[0];
  const selected = level.rooms.find(room => room.id === roomId);
  const visibleCatalog = tab === 'catalog' ? catalog.filter(item => {
    if (category && item.category !== category) return false;
    if (catalogView === 'textured' && !item.model) return false;
    if (catalogView === 'room' && selected && !['Decor','Lighting',...(roomCategories[selected.type] ?? [])].includes(item.category)
      && !item.category.endsWith(' finish')) return false;
    return (item.name + ' ' + item.category).toLowerCase().includes(query.trim().toLowerCase());
  }) : [];
  const unit = project.info.unit;
  const selectedLevel = (draft: BuildingProject) => draft.design.floors.find(floor => floor.id === level.id)!;
  const editRoom = (roomId: string, change: (room: Room) => void) => editor.edit(draft => {
    const room = selectedLevel(draft).rooms.find(room => room.id === roomId);
    if (room) change(room);
  });
  async function save() {
    const current = useEditor.getState().project;
    if (!current) return;
    setSaving(true); setRequest('');
    try {
      const result = await api<BuildingProject>('/projects/' + current.id, 'PUT',
        { revision: current.revision, design: current.design, info: current.info });
      const state = useEditor.getState();
      if (state.project === current) state.load(result);
      else if (state.project?.id === result.id) {
        const updateRevision = (value: BuildingProject) => ({ ...value, revision: result.revision, updatedAt: result.updatedAt });
        useEditor.setState({ project: updateRevision(state.project), past: state.past.map(updateRevision),
          future: state.future.map(updateRevision) });
      }
    } catch (error) { setRequest(message(error)); } finally { setSaving(false); }
  }
  async function publish() {
    const current = useEditor.getState().project;
    if (!canEdit || !current || editor.dirty) return;
    setSaving(true);
    setRequest('');
    try {
      const updated = await api<BuildingProject>('/projects/' + current.id + '/publication', 'PATCH',
        { revision: current.revision, published: !current.published });
      if (useEditor.getState().project === current) editor.load(updated);
    } catch (error) { setRequest(message(error)); } finally { setSaving(false); }
  }
  function addRoom() {
    const id = crypto.randomUUID();
    editor.edit(draft => {
      const level = selectedLevel(draft);
      level.rooms.push({ id, floorId: level.id, name: 'New room', type: 'Custom', x: 0, z: 0,
        width: Math.min(draft.info.width, 3), depth: Math.min(draft.info.depth, 3), height: level.height,
        walls: ['north','east','south','west'], openings: [], furniture: [],
        floorMaterial: 'oak', wallMaterial: 'limewash', ceilingMaterial: 'limewash' });
    });
    setRoom(id);
  }
  const budget = calculateBudget(project);
  const tabs = [{ id: 'plan', label: 'Floor plan', icon: Grid2X2 }, { id: 'scene', label: '3D studio', icon: Box },
    { id: 'catalog', label: 'Catalog' }, { id: 'budget', label: 'Budget' }, { id: 'settings', label: 'Settings' }];
  return <main className="studio">
    <div className="studio-heading"><div className="crumb"><Link to="/projects">Projects</Link><ChevronRight size={13}/> {project.info.name}</div>
      <div className="title-row"><div><h1>{project.info.name}</h1><p>{project.info.location} · {project.info.preferences.style} {project.info.type.toLowerCase()}</p></div>
        {canEdit && <div className="actions"><button disabled={saving || editor.dirty} onClick={() => void publish()}>{project.published ? 'Unpublish' : 'Publish for clients'}</button><span className="status" aria-live="polite">{saving ? 'Saving…' : request ? 'Save failed' : editor.dirty ? 'Unsaved changes' : 'Saved · v' + project.revision}</span>
          <button className="primary" disabled={saving || !editor.dirty} onClick={() => void save()}><Save size={16}/> Save project</button></div>}
      </div>
      <div className="tabs">{tabs.filter(tab => canEdit || !['catalog', 'settings'].includes(tab.id)).map(({ id, label, icon: Icon }) => <button key={id} className={tab === id ? 'active' : ''}
        onClick={() => setTab(id)}>{Icon && <Icon size={16}/>} {label}</button>)}</div>
    </div>
    {(request || editor.error) && <p role="alert" className="error">{request || editor.error}</p>}
    {(tab === 'plan' || tab === 'scene') && <div className="studio-grid">
      <section className="canvas-panel"><div className="toolbar">
        <label className="floor-picker"><Layers size={16}/><select aria-label="Floor" value={floorIndex}
          onChange={e => { setFloor(+e.target.value); setRoom(''); }}>
          {project.design.floors.map((floor, i) => <option value={i} key={floor.id}>{floor.name}</option>)}</select></label>
        {tab === 'plan' && canEdit && <div className="actions">
          <button title="Add room" onClick={addRoom}><Plus size={15}/> Room</button>
          <button title="Undo" aria-label="Undo" disabled={!editor.past.length} onClick={editor.undo}><Undo2 size={16}/></button>
          <button title="Redo" aria-label="Redo" disabled={!editor.future.length} onClick={editor.redo}><Redo2 size={16}/></button>
          <button title="Pan" aria-label="Pan" aria-pressed={pan} onClick={() => setPan(!pan)}><Hand size={16}/></button>
          <button title="Zoom out" aria-label="Zoom out" onClick={() => setZoom(Math.max(.5,zoom-.15))}><Minus size={16}/></button>
          <button title="Reset zoom" onClick={() => setZoom(1)}>{Math.round(zoom*100)}%</button>
          <button title="Zoom in" aria-label="Zoom in" onClick={() => setZoom(Math.min(3,zoom+.15))}><Plus size={16}/></button>
        </div>}
      </div>
      {tab === 'plan' ? <Plan project={project} floor={level} selected={roomId} select={setRoom} zoom={zoom} pan={pan}
        change={canEdit ? (id, patch) => editRoom(id, room => Object.assign(room, patch)) : undefined}
        moveItem={canEdit ? (roomId, itemId, x, z) => editRoom(roomId, room => {
          const item = room.furniture.find(item => item.id === itemId);
          if (item) Object.assign(item, { x, z });
        }) : undefined}/> : <Suspense fallback={<p className="notice">Loading 3D workspace…</p>}>
        <Scene project={project} floor={level} selected={roomId} toggleStorage={(targetRoom, itemId) => canEdit && editor.edit(draft => {
          const item = draft.design.floors.flatMap(floor => floor.rooms).find(room => room.id === targetRoom)
            ?.furniture.find(item => item.id === itemId);
          if (item && isOpenableStorage(item.catalogId)) item.open = !item.open;
        })} toggleDoors={ids => canEdit && editor.edit(draft => {
          const doors = draft.design.floors.flatMap(floor => floor.rooms.flatMap(room => room.openings))
            .filter(opening => opening.kind === 'door' && ids.includes(opening.id));
          const open = !doors[0]?.open;
          doors.forEach(door => { door.open = open; });
        })} select={id => {
          const index = project.design.floors.findIndex(floor => floor.rooms.some(room => room.id === id));
          if (index >= 0) setFloor(index);
          setRoom(id);
        }}/></Suspense>}
      <div className="canvas-footer"><span><Ruler size={14}/> Plot {project.info.width.toFixed(2)} × {project.info.depth.toFixed(2)} m</span>
        <span>{fromMeters(project.info.width,'ft').toFixed(1)} × {fromMeters(project.info.depth,'ft').toFixed(1)} ft</span></div></section>
      <aside className="inspector"><h2>Rooms</h2>
        {level.rooms.length === 0 && <p>This floor has no rooms.</p>}
        <div className="room-list">{level.rooms.map(room => <button key={room.id} aria-pressed={roomId === room.id}
          onClick={() => setRoom(room.id)}><span>{room.name}</span><small>{(room.width*room.depth).toFixed(1)} m²</small></button>)}</div>
        {canEdit && selected && <>
          <h3>Room properties</h3><label>Name<input key={selected.id + selected.name} defaultValue={selected.name}
            onBlur={e => { if (e.target.value !== selected.name) editRoom(selected.id, room => { room.name = e.target.value; }); }}/></label>
          <div className="fields">{(['x','z','width','depth'] as const).map(key => <label key={key}>{key} ({unit})
            <input key={selected.id + key + selected[key]} type="number" step="any" defaultValue={Number(fromMeters(selected[key],unit).toFixed(3))}
              onBlur={e => { if (e.target.value !== e.target.defaultValue) editRoom(selected.id, room => { room[key] = toMeters(+e.target.value,unit); }); }}/></label>)}</div>
          {([['floorMaterial','Floor finish'],['wallMaterial','Wall finish'],['ceilingMaterial','Ceiling finish']] as const).map(([key, label]) =>
            <label key={key}>{label}<select value={selected[key]} onChange={event => editRoom(selected.id, room => { room[key] = event.target.value; })}>
              {catalog.filter(item => item.category === label || item.id === selected[key]).map(item =>
                <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>)}
          <h3>Walls and openings</h3><div className="actions wrap">{(['north','east','south','west'] as const).map(side =>
            <button key={side} aria-pressed={selected.walls.includes(side)} onClick={() => editRoom(selected.id, room => {
              room.walls = room.walls.includes(side) ? room.walls.filter(edge => edge !== side) : [...room.walls,side];
              room.openings = room.openings.filter(opening => room.walls.includes(opening.edge));
            })}>{side}</button>)}</div>
          <label>Opening wall<select value={edge} onChange={e => setEdge(e.target.value as typeof edge)}>
            {['north','east','south','west'].map(side => <option key={side}>{side}</option>)}</select></label>
          <div className="fields">{(['offset','width'] as const).map(key => <label key={key}>Opening {key} (m)
            <input type="number" step=".05" value={aperture[key]} onChange={e => setAperture({ ...aperture, [key]: +e.target.value })}/></label>)}</div>
          <div className="actions wrap">{(['door','window'] as const).map(kind => <button key={kind} onClick={() => editRoom(selected.id, room => {
            room.openings.push({ id: crypto.randomUUID(), kind, edge, ...aperture, height: kind === 'door' ? 2.1 : 1,
              sill: kind === 'door' ? 0 : .95, open: kind === 'door' });
          })}>Add {kind}</button>)}</div>
          {selected.openings.map(opening => <div className="mini-row" key={opening.id}><span>{opening.edge} {opening.kind}</span>
            {opening.kind === 'door' && <button onClick={() => editRoom(selected.id, room => {
              const door = room.openings.find(item => item.id === opening.id)!; door.open = !door.open;
            })}>{opening.open ? 'Close' : 'Open'}</button>}
            <button onClick={() => editRoom(selected.id, room => { room.openings = room.openings.filter(item => item.id !== opening.id); })}>Remove</button></div>)}
          <h3>Furniture</h3><Link to="#" onClick={e => { e.preventDefault(); setTab('catalog'); }}>Browse catalog <ArrowRight size={14}/></Link>
          {selected.furniture.map(item => <div className="mini-row" key={item.id}><span>{item.name}</span>
            {isOpenableStorage(item.catalogId) && <button aria-label={(item.open ? 'Close ' : 'Open ') + item.name}
              onClick={() => editRoom(selected.id, room => {
                const storage = room.furniture.find(entry => entry.id === item.id);
                if (storage) storage.open = !storage.open;
              })}>{item.open ? 'Close' : 'Open'}</button>}
            {['art','photo'].includes(catalog.find(entry => entry.id === item.catalogId)?.shape ?? '') ?
              <small>Wall-mounted</small> : <button onClick={() => editRoom(selected.id, room => {
              const furniture = room.furniture.find(entry => entry.id === item.id)!;
              furniture.rotation = (furniture.rotation + 45) % 360;
            })}>Rotate</button>}<button onClick={() => editRoom(selected.id, room => {
              room.furniture = room.furniture.filter(entry => entry.id !== item.id);
            })}>Remove</button></div>)}
          <button className="danger" onClick={() => { editor.edit(draft => {
            const level = selectedLevel(draft);
            level.rooms = level.rooms.filter(room => room.id !== selected.id);
            draft.design.budgetItems = draft.design.budgetItems.filter(item => item.roomId !== selected.id);
          }); setRoom(''); }}>Delete room</button>
        </>}
        {tab === 'plan' && floorIndex < project.design.floors.length - 1 && <>
          <h3>Staircases</h3><button onClick={() => editor.edit(draft => {
            draft.design.stairs.push({ id: crypto.randomUUID(), from: level.id, to: draft.design.floors[floorIndex+1].id,
              x: selected?.x ?? 0, z: selected?.z ?? 0, width: 1, depth: 2.8 });
          })}>Add stairs to next floor</button>
          {project.design.stairs.filter(steps => steps.from === level.id).map(steps => <div className="mini-row" key={steps.id}>
            <span>{steps.x.toFixed(1)}, {steps.z.toFixed(1)} m</span><button onClick={() => editor.edit(draft => {
              draft.design.stairs = draft.design.stairs.filter(item => item.id !== steps.id);
            })}>Remove</button></div>)}</>}
      </aside></div>}
    {tab === 'catalog' && <section className="workspace-panel"><div className="page-heading"><div><h2>Furniture and materials</h2>
      <p>{visibleCatalog.length} of {catalog.length} items · Illustrative prices in INR</p></div>
      <div className="catalog-filters">
        <label>Room<select value={selected?.id ?? ''} onChange={event => {
          const id = event.target.value;
          const index = project.design.floors.findIndex(floor => floor.rooms.some(room => room.id === id));
          if (index !== -1) setFloor(index);
          setRoom(id);
        }}><option value="">Choose a room</option>{project.design.floors.map(floor => <optgroup key={floor.id} label={floor.name}>
          {floor.rooms.map(room => <option key={room.id} value={room.id}>{room.name}</option>)}</optgroup>)}</select></label>
        <label>Category<select value={category} onChange={event => setCategory(event.target.value)}>
          <option value="">All categories</option>{[...new Set(catalog.map(item => item.category))].sort().map(name => <option key={name}>{name}</option>)}
        </select></label>
        <label>Show<select value={catalogView} onChange={event => setCatalogView(event.target.value)}>
          <option value="all">All items</option><option value="room" disabled={!selected}>Suitable for this room</option>
          <option value="textured">Textured 3D assets</option>
        </select></label>
        <label>Search<input placeholder="e.g. wardrobe or travertine" value={query} onChange={e => setQuery(e.target.value)}/></label>
      </div></div>
      {catalogNotice && <p role="status">{catalogNotice}</p>}
      {catalog.filter(item => item.id === preview).map(item => <section className="catalog-preview" key={item.id}
        aria-label={item.name + ' preview'}>
        <div className="actions"><h3>{item.name}</h3><button onClick={() => setPreview('')}>Close preview</button></div>
        <div className="catalog-canvas"><Suspense fallback={<p>Loading 3D preview…</p>}><CatalogPreview item={item}/></Suspense></div>
      </section>)}
      {!visibleCatalog.length && <p>No items match these filters.</p>}
      <div className="catalog-grid">{visibleCatalog.map(item =>
        <article key={item.id}><div className="swatch" style={{ backgroundColor: item.color }}/><div>
          <span className="eyebrow">{item.category}</span><h3>{item.name}</h3>
          {item.model && <p>Textured 3D asset</p>}
          <p>{currency(item.price,'INR')}{item.width ? ' / item' : ' / m²'}</p>
          {item.width && <p>{item.width} × {item.depth} × {item.height} m</p>}
          <div className="actions wrap"><button aria-pressed={preview === item.id}
            onClick={() => setPreview(preview === item.id ? '' : item.id)}>Preview in 3D</button>
          <button disabled={!selected} onClick={() => {
            if (!selected) return;
            const { width, depth, height } = item;
            if (width && depth && height) {
              const mounted = ['art','photo','tv','soundbar','mirror','upper-cabinet'].includes(item.shape ?? '');
              const position = mounted ? findWallSpace(selected,width,depth) :
                findFurnitureSpace(selected,width,depth,item.shape === 'rug');
              if (!position || height+(item.shape === 'upper-cabinet' ? 1.48 : 0) > selected.height) {
                setCatalogNotice(item.name + ' needs more ' + (mounted ? 'wall ' : '') + 'space in ' + selected.name + '.');
                return;
              }
              editRoom(selected.id, room => room.furniture.push({
                id: crypto.randomUUID(), catalogId: item.id, name: item.name, width, depth,
                height, x: position.x, z: position.z,
                rotation: 'rotation' in position && typeof position.rotation === 'number' ? position.rotation : 0,
                ...(item.model ? { model: item.model } : {}),
              }));
            } else {
              editRoom(selected.id, room => {
                if (item.category === 'Floor finish') room.floorMaterial = item.id;
                else if (item.category === 'Ceiling finish') room.ceilingMaterial = item.id;
                else room.wallMaterial = item.id;
              });
            }
            setCatalogNotice(item.name + ' applied to ' + selected.name + '.');
          }}>{item.width ? 'Add to room' : 'Apply finish'}</button></div></div></article>)}</div></section>}
    {tab === 'budget' && <section className="workspace-panel"><h2>Project budget</h2>
      <p>Illustrative catalog pricing. Construction estimates use your entered rate and require a professional quotation.</p>
      {budget.reserve !== null && budget.reserve > 0 && <p>The reserve is part of the budget allocation and is available for future work or price changes.</p>}
      {!budget.catalogCompatible && <p role="status">Catalog pricing is available in INR. Catalog items are excluded from this currency's totals.</p>}
      <div className="budget-grid">{[
        ['Catalog total', budget.catalogTotal], ['Furniture', budget.furnitureTotal], ['Finishes and exterior works', budget.materialTotal],
        ['Furniture budget', project.info.furnitureBudget],
        ...(budget.catalogCompatible ? [[budget.furnitureBalance < 0 ? 'Furniture over budget' : 'Furniture remaining', Math.abs(budget.furnitureBalance)]] : []),
        ['Indicative construction', budget.construction], ['Maximum budget', budget.totalBudget],
        ...(budget.plannedAllocation === null ? [] : [
          [budget.construction === null ? 'Reserve for construction and contingencies' : 'Contingency reserve', budget.reserve],
          ['Planned allocation including reserve', budget.plannedAllocation],
        ]),
        ...(budget.overrun ? [['Over project budget',budget.overrun]] : []),
      ].map(([label,value]) => <div key={label}><span>{label}</span><strong>{typeof value === 'number' ? currency(value,budget.currency) : 'Rate required'}</strong></div>)}</div>
      <div className="table-scroll"><table><thead><tr>{['Item','Floor','Room','Category','Quantity','Unit price','Total','Supplier'].map(label =>
        <th key={label}>{label}</th>)}</tr></thead><tbody>{budget.items.map((item,index) => <tr key={index}>
          <td>{item.name}</td><td>{item.floor}</td><td>{item.room}</td><td>{item.category}</td><td>{item.quantity.toFixed(2)}</td>
          <td>{currency(item.price,budget.currency)}</td><td>{currency(item.total,budget.currency)}</td><td>{item.supplier}</td>
        </tr>)}</tbody></table></div></section>}
    {tab === 'settings' && <section className="workspace-panel settings"><h2>Project settings</h2>
      <label>Project name<input key={project.info.name} defaultValue={project.info.name}
        onBlur={e => { if (e.target.value !== project.info.name) editor.edit(draft => { draft.info.name = e.target.value; }); }}/></label>
      <label>Maximum budget<input type="number" key={project.info.budget} defaultValue={project.info.budget}
        onBlur={e => { if (+e.target.value !== project.info.budget) editor.edit(draft => { draft.info.budget = +e.target.value; }); }}/></label>
      <label>Construction rate per m²<input type="number" key={project.info.rate} defaultValue={project.info.rate}
        onBlur={e => { editor.edit(draft => { draft.info.rate = e.target.value ? +e.target.value : undefined; }); }}/></label>
      <label>Display units<select value={unit} onChange={e => editor.edit(draft => { draft.info.unit = e.target.value as typeof unit; })}>
        <option value="m">Meters</option><option value="ft">Feet</option></select></label>
      <p>Conceptual designs and indicative estimates. Ask qualified local professionals to verify construction requirements.</p>
    </section>}
  </main>;
}
function Connection() {
  return <main className="page narrow"><CircleHelp size={24}/><h1>Connect Claude</h1><div className="panel">
    <p>BUILDORA exposes a Streamable HTTP MCP endpoint at <code>/mcp</code>. A client must send a valid Supabase access token as a bearer credential.</p>
    <p>On a configured HTTPS deployment, add the public MCP URL as a custom Claude connector, then sign in and approve access.</p>
    <p>Claude proposes structured layouts. BUILDORA validates, saves, renders, and calculates the budget.</p>
  </div></main>;
}
function Consent() {
  const [search] = useSearchParams();
  const id = search.get('authorization_id');
  const [client, setClient] = useState<{ name: string; scope: string }>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!id || !supabase) return;
    let active = true;
    void supabase.auth.oauth.getAuthorizationDetails(id).then(({ data, error }) => {
      if (!active) return;
      if (error || !data) setError(error?.message ?? 'The authorization request expired.');
      else if (data.redirect_url) redirect(data.redirect_url);
      else if ('client' in data && data.client) setClient({ name: data.client.name ?? 'MCP client', scope: data.scope ?? '' });
      else setError('The authorization request did not include a client.');
    }).catch(error => { if (active) setError(message(error)); });
    return () => { active = false; };
  }, [id]);
  function redirect(url: string) {
    const target = new URL(url);
    if (target.protocol !== 'https:' && !(target.protocol === 'http:' && ['127.0.0.1','localhost','[::1]'].includes(target.hostname)))
      throw new Error('This authorization redirect uses an unsupported URL.');
    window.location.assign(target.href);
  }
  async function respond(approve: boolean) {
    if (!id || !supabase) return;
    setBusy(true); setError('');
    try {
      const { data, error } = await (approve ? supabase.auth.oauth.approveAuthorization(id) : supabase.auth.oauth.denyAuthorization(id));
      if (error || !data) throw error ?? new Error('Authorization could not be completed.');
      redirect(data.redirect_url);
    } catch (error) { setError(message(error)); } finally { setBusy(false); }
  }
  return <main className="page narrow"><h1>Authorize a connection</h1><div className="panel form">
    {client && <><h2>{client.name}</h2><p>This connector can read and edit your Buildora projects.</p>
      <p>Requested identity scopes {client.scope || 'none'}</p><div className="actions">
        <button disabled={busy} onClick={() => void respond(false)}>Deny</button>
        <button disabled={busy} className="primary" onClick={() => void respond(true)}>Approve access</button>
      </div></>}
    {error || !id || !supabase ? <p role="alert">{error || 'This authorization request is unavailable.'}</p>
      : !client && <p>Loading authorization request…</p>}
  </div></main>;
}
function App() {
  const [account, setAccount] = useState<string>();
  const [accountEmail, setAccountEmail] = useState<string>();
  const [access, setAccess] = useState<{ id: string; canEdit: boolean }>();
  const active = Boolean(account);
  useEffect(() => {
    if (!account) return;
    let current = true;
    void api<{ id: string; canEdit: boolean }>('/me').then(value => {
      if (current) setAccess(value);
    }).catch(error => { if (current) setError(message(error)); });
    return () => { current = false; };
  }, [account]);
  const [ready, setReady] = useState(false);
  const [demo, setDemo] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    let mounted = true;
    let owner: string | undefined;
    const applySession = (user: { id: string; email?: string } | undefined) => {
      const nextOwner = user?.id;
      if (!mounted) return;
      if (nextOwner !== owner) {
        useEditor.setState({ project: null, past: [], future: [], dirty: false, error: '' });
        owner = nextOwner;
      }
      setAccount(nextOwner);
      setAccountEmail(user?.email);
    };
    const subscription = supabase?.auth.onAuthStateChange((_, session) => applySession(session?.user));
    void api<{ demo: boolean }>('/health').then(async health => {
      const session = await supabase?.auth.getSession();
      if (mounted) { setDemo(health.demo); applySession(session?.data.session?.user); }
    }).catch(error => { if (mounted) setError(message(error)); }).finally(() => { if (mounted) setReady(true); });
    return () => { mounted = false; subscription?.data.subscription.unsubscribe(); };
  }, []);
  if (!ready) return <main className="page"><Logo/><p>Opening workspace…</p></main>;
  const allowed = active || demo;
  const checkingAccess = active && access?.id !== account && !error;
  const canEdit = demo || Boolean(access && access.id === account && access.canEdit);
  const authorization = new URLSearchParams(window.location.search).get('authorization_id');
  const consentLink = '/oauth/consent?authorization_id=' + encodeURIComponent(authorization ?? '');
  const protect = (child: ReactNode) => allowed ? <Shell demo={demo} email={accountEmail}>{child}</Shell> : <Navigate to="/login" replace/>;
  return <>{error && <p className="error" role="alert">API connection failed. {error}</p>}<Routes>
    <Route path="/" element={<Landing active={allowed}/>}/>
    <Route path="/login" element={allowed ? <Navigate to={authorization ? consentLink : '/projects'} replace/> : <Login/>}/>
    <Route path="/oauth/consent" element={active ? <Shell demo={false}><Consent/></Shell>
      : !demo && authorization ? <Navigate to={'/login' + window.location.search} replace/> : <Consent/>}/>
    <Route path="/projects" element={protect(checkingAccess ? <p>Checking workspace access…</p> : <Projects key={account} canEdit={canEdit}/>)}/>
    <Route path="/projects/new" element={protect(checkingAccess ? <p>Checking workspace access…</p> : canEdit ? <Wizard/> : <Navigate to="/projects" replace/>)}/>
    <Route path="/projects/:id" element={protect(checkingAccess ? <p>Checking workspace access…</p> : <Studio key={account} canEdit={canEdit}/>)}/>
    <Route path="/connection" element={protect(<Connection/>)}/>
    <Route path="*" element={<Navigate to="/" replace/>}/>
  </Routes></>;
}
createRoot(document.getElementById('root')!).render(<BrowserRouter><App/></BrowserRouter>);
