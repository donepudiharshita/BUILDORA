import { findHouseStyle, houseStyles, walnutDuplexStyle } from './houseStyles';
import type { BuildingProject, Room } from './model';
import { arrivalLayout } from './site';

export type SiteDesign = {
  fence: 'timber' | 'breeze' | 'mesh' | 'stone';
  gate: 'vertical' | 'horizontal' | 'diagonal' | 'solid';
  height: number; wall: string; frame: string; infill: string; cap: string;
  paving: [string, string, string]; plant: string; plantingSpacing: number; lamp: 'lantern' | 'globe' | 'blade' | 'twin';
  opening: OpeningDesign;
  clearWindows?: boolean;
  pillarLanterns?: boolean;
};

const additionalDesigns = [
  ['stone','vertical','#b6a48f','#32463b'], ['breeze','diagonal','#c3ab8c','#434b45'],
  ['timber','horizontal','#ab7e55','#292f26'], ['mesh','solid','#829086','#323c42'],
  ['timber','solid','#7e886d','#445143'], ['stone','horizontal','#9d8269','#52433b'],
  ['mesh','vertical','#848389','#344958'], ['breeze','solid','#936f59','#57463b'],
  ['mesh','horizontal','#827481','#423d4a'], ['stone','diagonal','#ab8c76','#463b30'],
] as const;

export function projectSiteDesign(project: BuildingProject): SiteDesign {
  const style = findHouseStyle(project.info.preferences.style);
  const modern = style && siteDesigns[style.slug];
  if (modern) {
    if (style.slug === 'gallery-modern') return {...modern,clearWindows:true,pillarLanterns:true};
    if (style.slug === 'garden-modern') return {...modern,pillarLanterns:true};
    return modern;
  }
  const known = houseStyles.findIndex(candidate => candidate.slug === style?.slug);
  const hash = Array.from(project.id).reduce((sum, char) => (sum * 31 + char.charCodeAt(0)) >>> 0, 0);
  const index = known >= 0 ? known : hash % additionalDesigns.length;
  const [fence, gate, wall, frame] = additionalDesigns[index];
  const base = Object.values(siteDesigns)[index % 4];
  if (style === walnutDuplexStyle) return {
    ...base, fence:'stone', gate, height:2.05, wall:'#ded3c1', frame, infill:wall, cap:'#b5a691',
  };
  return { ...base, fence, gate, wall, frame, infill:wall, height:1.82+index*.046+(known < 0 ? (hash % 11)*.016 : 0),
    plantingSpacing:.42+index*.041, opening:{ ...base.opening, trim:frame } };
}

export function windowInfill(design: SiteDesign, opens: { height: number; width: number }) {
  if (design.clearWindows) return null;
  if (opens.height > .85 && (opens.height > 1.3 || opens.width > .95)) return null;
  return { timber:'Timber louvers', breeze:'Terracotta ventilation grille',
    mesh:'Powder-coated metal louvers', stone:'Carved stone screen' }[design.fence];
}

export function galleryWindowPattern(elevation: number, width: number) {
  if (elevation >= 5.5) return { bars:[.32], transom:undefined, frame:'#8b694c' };
  if (elevation > .1) return { bars:[-.28,.28], transom:.58, frame:'#655749' };
  if (width >= 3) return { bars:[-.50,0,.50], transom:undefined, frame:'#413b34' };
  return { bars:width >= 1.4 ? [0] : [], transom:undefined, frame:'#413b34' };
}

export function terraceRailRuns(room: Room, rooms: Room[]) {
  const sides = [
    {alongX:true,fixed:room.z,start:room.x,end:room.x+room.width,opposite:(r:Room)=>r.z+r.depth},
    {alongX:true,fixed:room.z+room.depth,start:room.x,end:room.x+room.width,opposite:(r:Room)=>r.z},
    {alongX:false,fixed:room.x,start:room.z,end:room.z+room.depth,opposite:(r:Room)=>r.x+r.width},
    {alongX:false,fixed:room.x+room.width,start:room.z,end:room.z+room.depth,opposite:(r:Room)=>r.x},
  ];
  return sides.flatMap(({alongX,fixed,start,end,opposite}) => {
    let runs=[{start,end}];
    for (const neighbor of rooms) {
      if (neighbor===room || neighbor.type==='Courtyard' || Math.abs(opposite(neighbor)-fixed)>.001) continue;
      const lo=alongX?neighbor.x:neighbor.z;
      const hi=lo+(alongX?neighbor.width:neighbor.depth);
      runs=runs.flatMap(run => lo>=run.end || hi<=run.start ? [run] :
        [{start:run.start,end:Math.min(lo,run.end)},{start:Math.max(hi,run.start),end:run.end}]
          .filter(slice=>slice.end-slice.start>.035));
    }
    return runs.map(run=>({...run,alongX,fixed}));
  });
}

export function projectTerrace(project: BuildingProject) {
  const design = projectSiteDesign(project);
  const themes = {
    timber:{ name:'Garden dining terrace', feature:'pergola', rate:2800 },
    breeze:{ name:'Terracotta courtyard terrace', feature:'screen', rate:3100 },
    mesh:{ name:'Steel-frame lounge terrace', feature:'canopy', rate:3500 },
    stone:{ name:'Stone seating terrace', feature:'bench', rate:3750 },
  } as const;
  const theme = themes[design.fence];
  const balconies = project.design.floors.flatMap(level => level.rooms.filter(room => room.type === 'Balcony' && room.depth >= 1.5 && room.width >= 2)
    .map(room => ({...room, elevation:level.elevation, existing:true})));
  const patio = arrivalLayout(project)?.patio;
  const space = balconies.find(room=>room.name==='Bronze pergola terrace') ??
    balconies.sort((a,b) => b.width*b.depth-a.width*a.depth)[0] ??
    (patio ? {...patio,elevation:0,existing:false} : undefined);
  const signature = Array.from(project.id).reduce((sum,char) => (sum*33+char.charCodeAt(0)) >>> 0, 0);
  const gallerySky = space && 'name' in space && space.name === 'Bronze pergola terrace';
  return space && {...space,...theme,
    ...(gallerySky ? {name:'Bronze pergola terrace',feature:'pergola' as const,rate:4250} : {}),
    panelCount: 5+signature%7,
    offset: (signature%5-2)*.075,
    planterSide: signature%2 ? 1 : -1,
  };
}

export const compoundWallBase = (design: SiteDesign) => Math.min(design.height-.085,
  { timber:.91, breeze:1.03, mesh:.78, stone:design.height-.085 }[design.fence]);

export type OpeningDesign = {
  door: 'slatted' | 'sidelight' | 'grid' | 'inlay';
  leaf: string; interior: string; trim: string; hardware: string;
  bars: number[]; crossbar?: number; glass: string; privacy: string;
};

export const deccanOpeningDesign: OpeningDesign = {
  door:'sidelight', leaf:'#42362b', interior:'#87674d', trim:'#242727', hardware:'#9d8b6d',
  bars:[-.46,.18,.62], glass:'#a9c2bc', privacy:'#b0b9ad',
};
export const walnutWindowDesign: OpeningDesign = {
  door:'inlay', leaf:'#564234', interior:'#88705c', trim:'#594132', hardware:'#c19a61',
  bars:[-.57,.57], crossbar:.54, glass:'#b8c9c1', privacy:'#ded0bc',
};

export function walnutWindowTreatment(roomType: string, aperture: {width:number;height:number}) {
  if (aperture.height <= .85 || (aperture.height <= 1.3 && aperture.width <= .95)) return null;
  if (['Kitchen','Utility','Bathroom'].includes(roomType)) return 'shade';
  return 'drapes';
}

export const siteDesigns: Record<string, SiteDesign> = {
  'garden-modern': { fence:'timber', gate:'vertical', height:1.94, wall:'#b0a28c', frame:'#37483e',
    infill:'#987052', cap:'#d3c6ab', paving:['#b4b59c','#c9c6aa','#a3a78b'],
    plant:'periwinkle_plant', plantingSpacing:.37, lamp:'lantern',
    opening:{door:'slatted',leaf:'#9a6c40',interior:'#b79266',trim:'#41534a',hardware:'#b6a16f',bars:[-.30,.30],glass:'#b6cdc0',privacy:'#b9c6ad'} },
  'pavilion-modern': { fence:'breeze', gate:'horizontal', height:2.05, wall:'#ad6f54', frame:'#713c2c',
    infill:'#a05138', cap:'#c49470', paving:['#b77454','#c58a66','#a56851'],
    plant:'crystalline_iceplant', plantingSpacing:.58, lamp:'globe',
    opening:{door:'sidelight',leaf:'#713f31',interior:'#9a654c',trim:'#815443',hardware:'#bd8861',bars:[],crossbar:.51,glass:'#dfc5ac',privacy:'#dfc0a5'} },
  'terrace-modern': { fence:'mesh', gate:'diagonal', height:2.15, wall:'#747f84', frame:'#293940',
    infill:'#465861', cap:'#a2aeb3', paving:['#717e85','#879298','#657178'],
    plant:'nettle_plant', plantingSpacing:.77, lamp:'blade',
    opening:{door:'grid',leaf:'#37474f',interior:'#74858a',trim:'#28393f',hardware:'#aab4b2',bars:[-.49,0,.49],crossbar:-.18,glass:'#9db8c8',privacy:'#b2c6cb'} },
  'gallery-modern': { fence:'stone', gate:'solid', height:2.25, wall:'#b6a68c', frame:'#463732',
    infill:'#67514a', cap:'#e0c7a8', paving:['#c0aa8d','#cbb79d','#ad987e'],
    plant:'potted_plant_04', plantingSpacing:1.15, lamp:'twin',
    opening:{door:'inlay',leaf:'#584139',interior:'#82716b',trim:'#6f5650',hardware:'#b9956d',bars:[.58],glass:'#cabcb2',privacy:'#ddcbb9'} },
};
