import { Component, Suspense, createContext, useContext, useEffect, useMemo, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Environment, MeshReflectorMaterial, OrbitControls, PointerLockControls, RoundedBox, useGLTF, useTexture } from '@react-three/drei';
import { Box3, BoxGeometry, BufferGeometry, CanvasTexture, Color, DoubleSide, Float32BufferAttribute, InstancedMesh, Mesh, Object3D, RepeatWrapping, SRGBColorSpace, Vector2, Vector3, type Group, type Texture } from 'three';
import { catalog, isOpenableStorage } from '../../shared/catalog';
import { wallSegments } from '../../shared/walls';
import { occupied } from '../../shared/placement';
import { arrivalLayout, perimeterRuns } from '../../shared/site';
import { deccanStyle, findHouseStyle, modernHouseStyles, walnutDuplexStyle, type HouseStyle } from '../../shared/houseStyles';
import type { BuildingProject, Design, Room } from '../../shared/model';
import { surfaceTexture, type Finish } from './surfaceTexture';
import { compoundWallBase, deccanOpeningDesign, galleryWindowPattern, projectSiteDesign, projectTerrace, siteDesigns, terraceRailRuns, walnutWindowDesign, walnutWindowTreatment, windowInfill, type OpeningDesign, type SiteDesign } from '../../shared/siteDesigns';

const color = (id: string, fallback: string) => catalog.find(item => item.id === id)?.color ?? fallback;
function materialFinish(id: string, fallback: Finish): Finish {
  const finish = catalog.find(item => item.id === id)?.finish;
  if (finish === 'oak' || finish === 'tile' || finish === 'stone' || finish === 'plaster' || finish === 'marble') return finish;
  return id === 'oak' ? 'oak' : fallback;
}
type Vec = [number, number, number];
type Mode = 'orbit' | 'dollhouse' | 'explore' | 'tour';
type Level = Design['floors'][number];
type MaterialMaps = { map: Texture; normalMap: Texture; roughnessMap: Texture };
const ScannedMaterials = createContext<{ oak: MaterialMaps; tile: MaterialMaps; marble: MaterialMaps } | null>(null);
const mapPaths = ['oak','stone','marble'].flatMap(name => ['Diffuse','nor_gl','Rough'].map(map => '/materials/'+name+'-'+map+'.jpg'));
function MaterialScans({ children }: { children: ReactNode }) {
  const textures = useTexture(mapPaths);
  const maps = useMemo(() => {
    const preset = (offset: number) => {
      const [map,normalMap,roughnessMap] = textures.slice(offset,offset+3);
      map.colorSpace = SRGBColorSpace;
      for (const texture of [map,normalMap,roughnessMap]) {
        texture.wrapS = texture.wrapT = RepeatWrapping;
        texture.anisotropy = 4;
        texture.needsUpdate = true;
      }
      return { map, normalMap, roughnessMap };
    };
    return { oak: preset(0), tile: preset(3), marble: preset(6) };
  }, [textures]);
  return <ScannedMaterials.Provider value={maps}>{children}</ScannedMaterials.Provider>;
}
const normalScale = new Vector2(.72,.72);
function Box({ at, size: [w,h,d], tone, alpha = 1, finish, metalness = 0, onClick }: {
  at: Vec; size: Vec; tone: string; alpha?: number; finish?: Finish; metalness?: number; onClick?: () => void;
}) {
  const scans = useContext(ScannedMaterials);
  const material = finish === 'oak' || finish === 'tile' || finish === 'marble' ? scans?.[finish] : undefined;
  const tint = useMemo(() => material ? new Color(tone).lerp(new Color('#ffffff'),.66) : tone, [material,tone]);
  const geometry = useMemo(() => {
    const box = new BoxGeometry(w,h,d);
    if (finish) {
      const uv = box.attributes.uv;
      const faceSizes = [[d,h],[d,h],[w,d],[w,d],[w,h],[w,h]];
      const tile = finish === 'oak' ? 2 : finish === 'fabric' ? 0.5 : 1.8;
      for (let i = 0; i < uv.count; i++) {
        const [u,v] = faceSizes[Math.floor(i/4)];
        uv.setXY(i, uv.getX(i)*u/tile, uv.getY(i)*v/tile);
      }
    }
    return box;
  }, [w,h,d,finish]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  const map = material?.map ?? (finish ? surfaceTexture(finish) : undefined);
  return <mesh position={at} castShadow={alpha === 1} receiveShadow onClick={onClick}>
    <primitive object={geometry} attach="geometry"/>
    <meshStandardMaterial color={tint} map={map} bumpMap={material ? null : map} bumpScale={finish === 'grass' ? 0.025 : 0.0025}
      normalMap={material?.normalMap} normalScale={normalScale} roughnessMap={material?.roughnessMap}
      roughness={finish === 'marble' ? .27 : material ? 1 : alpha === 1 ? .76 : .16} metalness={metalness}
      transparent={alpha < 1} depthWrite={alpha === 1} opacity={alpha}/>
  </mesh>;
}
function Cushion({ at, size, tone }: { at: Vec; size: Vec; tone: string }) {
  const texture = surfaceTexture('fabric');
  return <RoundedBox position={at} args={size} radius={Math.min(...size)*0.36} smoothness={2} castShadow receiveShadow>
    <meshStandardMaterial map={texture} bumpMap={texture} bumpScale={0.009} color={tone} roughness={0.94}/>
  </RoundedBox>;
}
class AssetBoundary extends Component<{ children: ReactNode; fallback: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? this.props.fallback : this.props.children; }
}
function Model({ path, width, depth, height }: { path: string; width: number; depth: number; height: number }) {
  const { scene } = useGLTF(path, false, false);
  const normalized = useMemo(() => {
    const object = scene.clone(true);
    object.traverse(node => { if (node instanceof Mesh) { node.castShadow = true; node.receiveShadow = true; } });
    const bounds = new Box3().setFromObject(object);
    const center = bounds.getCenter(new Vector3());
    const size = bounds.getSize(new Vector3());
    object.position.sub(new Vector3(center.x, bounds.min.y, center.z));
    return { object, scale: [width / size.x, height / size.y, depth / size.z] as Vec };
  }, [scene, width, depth, height]);
  return <group scale={normalized.scale}><primitive object={normalized.object}/></group>;
}
function FramedPhoto({ width, depth, height, interior }: {
  width: number; depth: number; height: number; interior: boolean;
}) {
  const texture = useTexture(interior ? '/design/courtyard-interior.jpg' : '/design/courtyard-exterior.jpg');
  texture.colorSpace = SRGBColorSpace;
  return <group position={[0,1.48,0]}>
    <Box at={[0,0,0]} size={[width,height,depth]} tone="#473a2e" finish="oak"/>
    <Box at={[0,0,-depth*.51]} size={[width*.92,height*.89,.008]} tone="#ede4d6"/>
    <mesh position={[0,0,-depth*.66]} rotation={[0,Math.PI,0]}>
      <planeGeometry args={[width*.79,height*.74]}/><meshBasicMaterial map={texture} color="#ddd2bd"/>
    </mesh>
  </group>;
}
function FurnishingDetails({ shape, size: [w,h,d], tone, id }: { shape: string; size: Vec; tone: string; id?: string }) {
  const timber = '#765139', stone = '#d7c6a9';
  const block = (x: number, y: number, z: number, width: number, height: number, depth: number, color = tone, finish?: Finish) =>
    <Box at={[x,y,z]} size={[width,height,depth]} tone={color} finish={finish}/>;
  const round = (y: number, top: number, bottom: number, height: number, color: string) =>
    <mesh position={[0,y,0]} castShadow receiveShadow><cylinderGeometry args={[top,bottom,height,18]}/><meshStandardMaterial color={color} roughness={0.62}/></mesh>;
  switch (shape) {
    case 'island':
      return <>
        <Box at={[0,.055,0]} size={[w*.91,.11,d*.83]} tone="#3c3430"/>
        <Box at={[0,h*.48,0]} size={[w*.94,h*.78,d*.88]} tone={tone} finish="oak"/>
        <Box at={[0,h-.035,0]} size={[w,.07,d]} tone="#ded0bd" finish="marble"/>
        {[-1,0,1].map(i=><group key={i} position={[i*w*.30,0,-d*.453]}>
          <Box at={[0,h*.49,0]} size={[w*.29,h*.67,.033]} tone="#8b7465" finish="oak"/>
          <Box at={[0,h*.71,-.023]} size={[w*.16,.021,.024]} tone="#b29669" metalness={.75}/>
        </group>)}
      </>;
    case 'mandir':
      return <>
        <Box at={[0,h*.15,0]} size={[w,h*.30,d]} tone={tone} finish="oak"/>
        <Box at={[0,h*.61,d*.39]} size={[w,h*.70,d*.18]} tone="#70442e" finish="oak"/>
        <Box at={[0,h*.36,-.011]} size={[w*.91,.055,d*.80]} tone="#c09366" finish="oak"/>
        <Box at={[0,h*.94,0]} size={[w,.09,d]} tone={tone} finish="oak"/>
        {[-1,1].map(side=><group key={side}>
          <Box at={[side*w*.439,h*.64,0]} size={[w*.096,h*.54,d*.91]} tone="#926044" finish="oak"/>
          <Box at={[side*w*.36,h*.42,-d*.15]} size={[.045,.09,.045]} tone="#bc965b" metalness={.66}/>
        </group>)}
        {[-1,0,1].map(i=><mesh key={i} position={[i*w*.14,h*.856,-d*.20]}>
          <cylinderGeometry args={[.021,.041,.055,20]}/><meshStandardMaterial color="#b08b52" metalness={.72}/>
        </mesh>)}
        <Box at={[0,h*.57,d*.26]} size={[w*.52,h*.34,.022]} tone="#d3ae7e" finish="plaster"/>
      </>;
    case 'garden-planter':
      return <>
        <Box at={[0,h*.18,0]} size={[w,h*.36,d]} tone={tone} finish={id?.includes('herbs') ? undefined : 'stone'} metalness={id?.includes('herbs') ? .55 : .08}/>
        <Box at={[0,h*.363,0]} size={[w*.92,.022,d*.84]} tone="#4f4031" finish="grass"/>
        {Array.from({length:13},(_,i) => {
          const x=(i%5-2)*w*.163;
          const tall=id?.includes('palms');
          const y=h*(.48+(i*7%11)*.041);
          return <mesh key={i} position={[x,y,(i%3-1)*d*.24]} rotation={[(i%3-1)*.40, i*2.4, (i%5-2)*.21]}
            scale={[w*(tall ? .105 : .072),h*(tall ? .27 : .15),d*.087]} castShadow>
            <sphereGeometry args={[1,9,6]}/><meshStandardMaterial color={['#4f6941','#71824c','#375236'][(i*2)%3]} roughness={.87}/>
          </mesh>;
        })}
      </>;
    case 'tub':
      return <>
        <group position={[0,h*.39,0]} scale={[w,1,d]}>
          <mesh castShadow receiveShadow><cylinderGeometry args={[.49,.40,h*.72,48]}/><meshStandardMaterial color={tone} roughness={.25}/></mesh>
        </group>
        <group position={[0,h*.77,0]} scale={[w,1,d]} rotation={[0,0,0]}>
          <mesh rotation={[-Math.PI/2,0,0]}><torusGeometry args={[.45,.045,12,48]}/>
            <meshStandardMaterial color="#f4eee3" roughness={.21}/></mesh>
          <mesh rotation={[-Math.PI/2,0,0]}><circleGeometry args={[.42,40]}/>
            <meshStandardMaterial color="#c4b8aa" roughness={.4}/></mesh>
        </group>
        <Box at={[w*.31,h*.92,d*.32]} size={[.032,.23,.032]} tone="#a28864" metalness={.75}/>
        <Box at={[w*.31,h*1.11,d*.23]} size={[.036,.028,.17]} tone="#a28864" metalness={.75}/>
      </>;
    case 'geyser':
      return <group position={[0,2.08,0]}>
        <Cushion at={[0,0,0]} size={[w,h,d]} tone={tone}/>
        <Box at={[0,-h*.33,-d*.53]} size={[w*.32,.027,.014]} tone="#495656"/>
        {[-1,1].map(side => <Box key={side} at={[side*w*.24,-h*.62,d*.16]}
          size={[.018,.14,.018]} tone="#ad966f" metalness={.73}/>)}
      </group>;
    case 'towel-rail':
      return <group position={[0,1.15,0]}>
        <Box at={[0,h*.38,-d*.22]} size={[w,.027,.036]} tone="#9d7b4e" metalness={.72}/>
        {[-1,1].map(side => <Box key={side} at={[side*w*.23,0,-d*.24]} size={[w*.38,h*.73,d*.42]}
          tone={side<0 ? '#e6dccd' : tone} finish="fabric"/>)}
      </group>;
    case 'dishwasher':
      return <><Box at={[0,h/2,0]} size={[w,h,d]} tone={tone} metalness={.40}/>
        <Box at={[0,h*.89,-d*.508]} size={[w*.94,.063,.012]} tone="#252c2d"/>
        <Box at={[0,h*.77,-d*.52]} size={[w*.63,.028,.029]} tone="#a39b91" metalness={.65}/></>;
    case 'microwave':
    case 'hood':
      return <group position={[0,1.72,0]}>
        <Box at={[0,h/2,0]} size={[w,h,d]} tone={tone} metalness={.50}/>
        <Box at={[-w*.08,h*.51,-d*.51]} size={[w*.72,h*.66,.013]} tone={shape==='hood' ? '#8d7c69' : '#212827'} metalness={.42}/>
        {shape==='hood' && <mesh position={[0,.008,-d*.18]}><boxGeometry args={[w*.6,.019,.045]}/>
          <meshStandardMaterial color="#f7e6c7" emissive="#ffca86" emissiveIntensity={1.7}/></mesh>}
      </group>;
    case 'washer':
      return <>
        <Box at={[0,h/2,0]} size={[w,h,d]} tone={tone} metalness={.25}/>
        <Box at={[0,h*.89,-d*.505]} size={[w*.86,h*.12,.021]} tone="#464947"/>
        <mesh position={[0,h*.48,-d*.515]} rotation={[Math.PI/2,0,0]}>
          <cylinderGeometry args={[w*.33,w*.33,.042,30]}/>
          <meshStandardMaterial color="#434b4b" metalness={.65} roughness={.28}/>
        </mesh>
      </>;
    case 'sectional':
      return <>
        <Cushion at={[0,h*.27,d*.22]} size={[w,h*.42,d*.57]} tone={tone}/>
        <Cushion at={[w*.34,h*.28,-d*.17]} size={[w*.32,h*.45,d*.64]} tone={tone}/>
        <Cushion at={[0,h*.69,d*.43]} size={[w,h*.62,d*.14]} tone={tone}/>
        {[-1,0,1].map(i => <Cushion key={i} at={[i*w*.28,h*.57,d*.18]}
          size={[w*.26,h*.20,d*.39]} tone={tone}/>)}
        <Cushion at={[w*.34,h*.57,-d*.20]} size={[w*.28,h*.20,d*.48]} tone={tone}/>
        {[-1,1].map(i => <Cushion key={i} at={[i*w*.31,h*.79,d*.35]} size={[.39,.31,.15]} tone={i < 0 ? '#9a7862' : '#e1d0b6'}/>)}
      </>;
    case 'rug':
      return <>{block(0,h/2,0,w,h,d,tone,'fabric')}
        {id === 'living-carpet' && [-1,1].map(side => <Box key={side} at={[0,h*.82,side*(d/2-.12)]}
          size={[w-.16,h*.42,.03]} tone="#9d8767" finish="fabric"/>)}</>;
    case 'photo':
      if (id === 'walnut-art-pair') return <group position={[0,1.48,0]}>
        <Box at={[0,0,0]} size={[w,h,d]} tone="#b99a59" metalness={.55}/>
        <Box at={[0,0,-d*.53]} size={[w*.90,h*.91,.010]} tone="#eadbc5" finish="fabric"/>
        <group position={[0,-h*.06,-d*.79]} rotation={[0,0,-.27]}>
          <Box at={[0,0,0]} size={[.009,h*.66,.004]} tone="#766144"/>
          {[-2,-1,0,1,2].map(i => <mesh key={i} position={[i%2 ? -.038 : .038,i*h*.117,0]}
            rotation={[0,0,i%2 ? .62 : -.62]} scale={[w*.064,h*.104,.005]}>
            <sphereGeometry args={[1,12,8]}/><meshStandardMaterial color={i%2 ? '#73593e' : '#56614a'}/>
          </mesh>)}
        </group>
      </group>;
      return <AssetBoundary fallback={null}><Suspense fallback={null}>
        <FramedPhoto width={w} depth={d} height={h} interior={id !== 'living-photo'}/>
      </Suspense></AssetBoundary>;
    case 'mirror':
      return <group position={[0,1.51,0]}>
        <Box at={[0,0,0]} size={[w,h,d]} tone="#9d805c" metalness={.48}/>
        <Box at={[0,0,-d*.56]} size={[w*.92,h*.94,.009]} tone="#b4bdbd" metalness={.94}/>
      </group>;
    case 'tv':
      return <group position={[0,1.57,0]}>
        {(id === 'walnut-hall-tv' || id === 'gallery-studio-screen') && <>
          <Box at={[0,0,.015]} size={[w+.15,h+.17,.038]} tone="#77523b" finish="oak"/>
          {[-1,1].map(side => <Box key={side} at={[side*(w/2+.047),0,-.014]}
            size={[.035,h+.16,.028]} tone="#b38a55" metalness={.64}/>)}
          {[-1,1].map(side => <mesh key={side} position={[0,side*(h+.095)/2,-.012]}>
            <boxGeometry args={[w+.07,.013,.012]}/>
            <meshStandardMaterial color="#ffe0ad" emissive="#ffc17a" emissiveIntensity={2}/>
          </mesh>)}
        </>}
        {block(0,0,0,w,h,d,'#202123')}
        <mesh position={[0,0,-d*.53]}>
          <boxGeometry args={[w*.982,h*.965,.009]}/>
          <meshPhysicalMaterial color="#151b20" metalness={.47} roughness={.15} clearcoat={1} clearcoatRoughness={.11}/>
        </mesh>
        <mesh position={[w*.44,-h*.485,-d*.59]}><sphereGeometry args={[.004,8,6]}/><meshBasicMaterial color="#e7775e"/></mesh>
      </group>;
    case 'soundbar':
      return block(0,.949,0,w,h,d,tone,'fabric');
    case 'media':
      return <>
        {block(0,h*.53,0,w,h*.76,d,tone,'oak')}
        {block(0,h*.939,0,w*1.018,h*.073,d*1.035,'#413b31','marble')}
        {[-.36,.36].map(side => <Box key={side} at={[side*w,h*.10,.02]} size={[.065,h*.2,d*.71]} tone="#332b26"/>)}
        {Array.from({length:35},(_,i) => <Box key={i} at={[((i+.5)/35-.5)*w*.965,h*.52,-d*.512]}
          size={[w*.019,h*.7,.025]} tone={i%3 ? tone : '#68482e'} finish="oak"/>)}
        <mesh position={[w*.38,h+.093,0]} scale={[.082,.105,.082]}><sphereGeometry args={[1,20,12]}/>
          <meshStandardMaterial color="#a47757" roughness={.52}/></mesh>
      </>;
    case 'round':
      return <>{round(h*0.46,w*0.27,w*0.32,h*.92,timber)}{round(h*.95,w/2,w/2,h*.1,tone)}</>;
    case 'ottoman':
      return <Cushion at={[0,h/2,0]} size={[w,h,d]} tone={tone}/>;
    case 'cane':
      return <>
        {[-1,1].flatMap(x => [-1,1].map(z => <Box key={x+':'+z} at={[x*w*.41,h*.24,z*d*.38]}
          size={[.045,h*.48,.048]} tone={timber} finish="oak"/>))}
        {block(0,h*.48,0,w,.065,d,timber,'oak')}
        <Cushion at={[0,h*.55,0]} size={[w*.88,h*.12,d*.84]} tone="#d6bfa0"/>
        {block(0,h*.76,d*.39,w*.88,h*.48,.045,tone,'fabric')}
        {[-1,1].map(x => <Box key={x} at={[x*w*.46,h*.78,d*.4]} size={[.04,h*.43,.06]} tone={timber} finish="oak"/>)}
      </>;
    case 'lamp':
      return <>{round(.025,w*.26,w*.29,.05,'#655141')}{round(h*.44,.014,.014,h*.85,'#9d7646')}
        <mesh position={[0,h*.89,0]} castShadow><sphereGeometry args={[w*.46,24,12,0,Math.PI*2,0,Math.PI*.5]}/>
          <meshStandardMaterial color={tone} emissive="#ffbb6d" emissiveIntensity={.42} metalness={.25} roughness={.6}/></mesh>
        <mesh position={[0,h*.87,0]}><sphereGeometry args={[w*.19,12,8]}/><meshBasicMaterial color="#ffe3b6"/></mesh>
      </>;
    case 'plant':
      return <>{round(h*.15,w*.36,w*.25,h*.3,'#9d8066')}
        {Array.from({length:8}, (_,i) => {
          const angle = i * Math.PI * .76;
          return <mesh key={i} position={[Math.cos(angle)*w*.25,h*(.42+i*.072),Math.sin(angle)*d*.25]}
            rotation={[Math.sin(angle)*.7,angle,Math.cos(angle)*.65]} scale={[w*.25,h*.18,d*.07]} castShadow>
            <sphereGeometry args={[1,9,5]}/><meshStandardMaterial color={i%2 ? tone : '#3e6032'}/></mesh>;
        })}</>;
    case 'art':
      return <>{block(0,1.02+h/2,0,w,h,d,timber,'oak')}{block(0,1.02+h/2,-d*.62,w*.86,h*.86,.012,tone,'fabric')}</>;
    case 'shelf':
      return <>{[-1,1].map(x => <Box key={x} at={[x*w*.47,h/2,0]} size={[w*.06,h,d]} tone={tone} finish="oak"/>)}
        {Array.from({length:5},(_,i) => <Box key={i} at={[0,.045+i*(h-.09)/4,0]} size={[w,.04,d]} tone={tone} finish="oak"/>)}
        {Array.from({length:7},(_,i) => <Box key={'book'+i} at={[(i%4-1.4)*w*.16,h*(i<4?.36:.61),.035]} size={[w*.12,h*.2,d*.55]}
          tone={['#9a715c','#6d745b','#b6a984','#b4a39c'][i%4]}/>)}</>;
    case 'cabinet':
    case 'fridge':
    case 'cooker':
    case 'sink': {
      const appliance = shape === 'fridge' || shape === 'cooker';
      const dividers = shape === 'fridge' ? 1 : Math.max(1,Math.round(w/.58));
      return <>
        {block(0,h*.48,0,w,h*.9,d,tone,appliance ? undefined : 'oak')}
        {block(0,h*.975,0,w*1.015,h*.05,d*1.02,shape === 'sink' ? stone : tone,shape === 'sink' ? 'stone' : undefined)}
        {Array.from({length:dividers}, (_,i) => {
          const x = ((i+.5)/dividers-.5)*w;
          return <group key={i}>
            {block(x,h*.52,-d*.51,w/dividers-.014,h*.80,.025,tone,appliance ? undefined : 'oak')}
            {block(x,h*.79,-d*.56,Math.min(w*.21,.14),.017,.035,'#332e26')}
          </group>;
        })}
        {shape === 'sink' && <>{block(w*.17,h+.006,0,w*.43,.02,d*.62,'#6d746f')}
          {block(w*.17,h+.085,d*.22,.028,.17,.028,'#aaa597')}
          {block(w*.17,h+.166,d*.13,.028,.026,.2,'#aaa597')}</>}
        {shape === 'cooker' && <>{block(0,h+.01,0,w*.87,.02,d*.83,'#171713')}
          {block(0,h*.47,-d*.53,w*.83,h*.44,.027,'#232826')}</>}
      </>;
    }
    case 'toilet':
      return <>{block(0,h*.68,d*.31,w*.91,h*.64,d*.32,tone)}
        <Cushion at={[0,h*.29,0]} size={[w*.84,h*.58,d*.83]} tone={tone}/>
        <mesh position={[0,h*.565,-d*.09]} rotation={[-Math.PI/2,0,0]} scale={[1,1.3,1]}><torusGeometry args={[w*.34,.025,8,24]}/><meshStandardMaterial color={tone}/></mesh>
      </>;
    case 'shower':
      return <>{block(0,.035,0,w,.07,d,'#d2c8ae','stone')}
        <Box at={[-w/2,h/2,0]} size={[.018,h,d]} tone={tone} alpha={.24}/>
        <Box at={[0,h/2,-d/2]} size={[w,h,.018]} tone={tone} alpha={.24}/>
        {block(-w/2,h/2,-d/2,.035,h,.035,'#4b4b42')}
        {block(w*.3,h*.61,-d*.53,.023,.2,.037,'#56594e')}</>;
    default:
      return null;
  }
}
function StorageDoor({ at, width, height, tone, open }: {
  at: Vec; width: number; height: number; tone: string; open: boolean;
}) {
  const hinge = useRef<Group>(null);
  useFrame(({ invalidate }, delta) => {
    if (!hinge.current) return;
    const target = open ? Math.PI*.51 : 0;
    const remaining = target-hinge.current.rotation.y;
    if (Math.abs(remaining) < .004) { hinge.current.rotation.y = target; return; }
    hinge.current.rotation.y += remaining * (1-Math.exp(-10*Math.min(delta,.06)));
    invalidate();
  });
  return <group ref={hinge} position={at}>
    <Box at={[width/2,height/2,0]} size={[width,height,.032]} tone={tone} finish="oak"/>
    <Box at={[width-.05,height*.56,-.024]} size={[.018,Math.min(.19,height*.32),.036]} tone="#514335" metalness={.66}/>
  </group>;
}

function OpenableStorage({ item, tone, role }: { item: Room['furniture'][number]; tone: string; role: string }) {
  const {width:w,height:h,depth:d} = item;
  const wardrobe = role === 'wardrobe';
  const kitchen = ['pantry','kitchen-upper','kitchen-storage','kitchen-counter'].includes(role);
  const sink = role === 'vanity' || role === 'kitchen-counter';
  const inset = Math.min(.048,w/8,d/8,h/12);
  const bays = Math.max(1,Math.min(4,Math.round(w/.56)));
  const bayWidth = (w-inset*2)/bays;
  const base = role === 'kitchen-upper' ? 1.48 : 0;
  const shelfLevels = wardrobe ? [.19,.79] : h > 1.3 ? [.23,.46,.69,.87] : [.42,.74];
  const propsColors = kitchen ? ['#b69057','#ddd1b5','#6c7663','#af764d'] : ['#868075','#c0a889','#9b7d69','#686e68'];
  return <group position={[0,base,0]}>
    {[-1,1].map(side => <Box key={side} at={[side*(w-inset)/2,h/2,0]} size={[inset,h,d]} tone={tone} finish="oak"/>)}
    <Box at={[0,h/2,(d-inset)/2]} size={[w-2*inset,h-inset,inset]} tone="#807158" finish="oak"/>
    {[inset/2,h-inset/2].map(y => <Box key={y} at={[0,y,0]} size={[w,inset,d]}
      tone={sink && y>h/2 ? '#d6c5a8' : tone} finish={sink && y>h/2 ? 'marble' : 'oak'}/>)}
    {Array.from({length:bays},(_,i) => {
      const left = -w/2+inset+i*bayWidth;
      return <group key={i}>
        {i>0 && <Box at={[left,h/2,0]} size={[inset*.52,h-inset*2,d*.9]} tone={tone} finish="oak"/>}
        {shelfLevels.map((level,row) => <group key={row} position={[left+bayWidth/2,h*level,0]}>
          <Box at={[0,0,0]} size={[bayWidth,inset*.52,d-inset]} tone="#a28260" finish="oak"/>
          {kitchen ? [-.24,0,.24].map((offset,j) => <mesh key={j}
            position={[offset*bayWidth,Math.min(h*.038,.075),d*.14]}>
            <cylinderGeometry args={[Math.min(bayWidth*.088,.044),Math.min(bayWidth*.10,.048),Math.min(h*.075,.145),14]}/>
            <meshStandardMaterial color={propsColors[(i+row+j)%propsColors.length]} roughness={.58}/>
          </mesh>) : <Box at={[0,Math.min(h*.033,.07),d*.1]} size={[bayWidth*.68,Math.min(h*.065,.13),d*.55]}
            tone={propsColors[(i+row)%propsColors.length]} finish="fabric"/>}
        </group>)}
        {wardrobe && <>
          <Box at={[left+bayWidth/2,h*.70,0]} size={[bayWidth,.025,.025]} tone="#b49d77" metalness={.78}/>
          {[-.29,0,.29].map((offset,j) => <group key={j} rotation={[0,Math.PI/2,0]}
            position={[left+bayWidth*(.5+offset),h*.52,0]}>
            <Cushion at={[0,0,0]} size={[d*.55,h*(.23+j*.024),.047]} tone={propsColors[(i+j)%propsColors.length]}/>
          </group>)}
        </>}
        <StorageDoor at={[left+.006,inset*.6,-d*.51]} width={bayWidth-.013} height={h-inset*1.2}
          tone={tone} open={!!item.open}/>
      </group>;
    })}
    {sink && <>
      <Box at={[w*.12,h+.006,0]} size={[w*.44,.025,d*.58]} tone="#788381" metalness={.54}/>
      <Box at={[w*.13,h+.089,d*.22]} size={[.032,.177,.031]} tone="#aeaa98" metalness={.72}/>
      <Box at={[w*.13,h+.174,d*.12]} size={[.03,.027,.218]} tone="#aeaa98" metalness={.72}/>
    </>}
  </group>;
}
function Furniture({ item, toggleStorage }: { item: Room['furniture'][number]; toggleStorage?: () => void }) {
  const { width: w, depth: d, height: h } = item;
  const tone = color(item.catalogId, '#a89476');
  const entry = catalog.find(entry => entry.id === item.catalogId);
  const shape = entry?.shape ?? item.catalogId;
  const style = entry?.furnitureStyle;
  const openable = isOpenableStorage(item.catalogId);
  const sofa = shape === 'sofa' || shape === 'chair';
  const cushionCount = shape === 'sofa' ? (w > 2 ? 3 : 2) : 1;
  const studioTable = style && ['coffee','dining'].includes(entry?.styling ?? '');
  const fallback = style && shape === 'rug' ? <>
    <Box at={[0,h/2,0]} size={[w,h,d]} tone={tone} finish="fabric"/>
    {(style === 'pavilion' ? [-.31,-.20,.20,.31] : [-.4,.4]).map(line =>
      <Box key={line} at={[0,h+.001,d*line]} size={[w*.92,.003,style === 'pavilion' ? d*.062 : .028]}
        tone={style === 'gallery' ? '#d3b6a8' : style === 'terrace' ? '#879a9f' : '#8e6950'} finish="fabric"/>)}
    {(style === 'pavilion' ? [] : style === 'terrace' ? [-.41,-.21,0,.21,.41] : [-.42,.42]).map(line =>
      <Box key={line} at={[w*line,h+.001,0]} size={[.026,.003,d*.93]}
        tone={style === 'gallery' ? '#d3b6a8' : style === 'terrace' ? '#879a9f' : '#8e6950'} finish="fabric"/>)}
  </> : studioTable ? <>
    {style === 'pavilion' || style === 'terrace' ?
      <Box at={[0,h*.93,0]} size={[w,h*.14,d]} tone={tone} finish={style === 'pavilion' ? 'stone' : 'marble'} alpha={style === 'terrace' ? .75 : 1}/> :
      <group position={[0,h*.92,0]} scale={[w,1,d]}>
        <mesh castShadow receiveShadow><cylinderGeometry args={[.5,.5,h*.16,44]}/>
          <meshStandardMaterial color={style === 'gallery' ? '#d5c6b2' : tone} roughness={.38}/></mesh>
      </group>}
    {(style === 'garden' ? [0] : [-.27,.27]).map(rail => <Box key={rail} at={[w*rail,h*.44,0]}
      size={[w*(style === 'garden' ? .22 : .11),h*.88,d*(style === 'terrace' ? .08 : .65)]} tone={tone}
      finish={style === 'pavilion' ? 'stone' : 'oak'} metalness={style === 'terrace' ? .65 : .06}/>)}
  </> : sofa ? <>
    <Cushion at={[0,h*0.26,0]} size={[w,h*0.39,d]} tone={tone}/>
    {style === 'pavilion' ? [-1,0,1].map(section => <group key={section} position={[section*w*.295,0,d*(.35-Math.abs(section)*.11)]}
      rotation={[0,section*.25,0]}><Cushion at={[0,h*.67,0]} size={[w*.35,h*.65,d*.25]} tone={tone}/></group>) :
      <Cushion at={[0,h*0.66,d*0.37]} size={[w*0.94,h*0.68,d*0.25]} tone={tone}/>}
    {[-1,1].map(side => <Cushion key={side} at={[side*w*0.44,h*0.5,0]} size={[w*0.12,h*0.48,d]} tone={tone}/>)}
    {Array.from({length: cushionCount}, (_, index) => {
      const seat = w*0.75/cushionCount;
      const chaise = style === 'garden' && index === 0;
      return <Cushion key={index} at={[(index-(cushionCount-1)/2)*seat,h*0.54,chaise ? -d*.12 : d*(style === 'garden' ? .10 : -.07)]}
        size={[seat*0.97,h*0.18,d*(chaise ? .76 : style === 'garden' ? .45 : .72)]} tone={tone}/>;
    })}
    {shape === 'sofa' && [-1,1].map(side => <Cushion key={side} at={[side*w*.28,h*.79,d*.23]} size={[w*.17,h*.35,d*.13]} tone={side > 0 ? '#a66d4b' : '#d7c3a1'}/>)}
  </> : shape === 'table' || shape === 'desk' ? <>
    <Box at={[0,h*0.94,0]} size={[w,h*0.12,d]} tone={tone} finish="oak"/>
    {[-1,1].flatMap(x => [-1,1].map(z => <Box key={x + ':' + z} at={[w*x*0.4,h*0.44,d*z*0.38]}
      size={[0.08,h*0.88,0.08]} tone={tone}/>))}
  </> : shape === 'bed' ? <><Box at={[0,h*0.24,0]} size={[w,h*.47,d]} tone="#9c7958" finish="oak"/>
    <Cushion at={[0,h*.63,0]} size={[w*.96,h*.36,d*.97]} tone={tone}/>
    {(style === 'pavilion' ? [-2,-1,0,1,2] : [0]).map(channel =>
      <Cushion key={channel} at={[channel*w*.188,h*(style === 'garden' ? .66 : .88),d*.455]}
        size={[style === 'pavilion' ? w*.18 : w,h*(style === 'garden' ? .60 : .95),d*.09]} tone={style ? tone : '#a7977d'}/>)}
    {style === 'gallery' && [-1,1].map(side => <Cushion key={side} at={[side*w*.465,h*.87,d*.38]} size={[w*.10,h*.96,d*.19]} tone={tone}/>)}
    {[-1,1].map(side => <Cushion key={side} at={[side*w*.21,h*.86,d*.30]} size={[w*.37,h*.19,d*.23]} tone="#efe4d0"/>)}
    <Cushion at={[0,h*.82,-d*.15]} size={[w*.96,h*.075,d*.58]} tone={item.catalogId.startsWith('gallery-bed-suite-') ? tone : '#a48f72'}/>
    {item.catalogId.startsWith('gallery-bed-suite-') && [-.32,-.24,.12].map(band =>
      <Box key={band} at={[0,h*.863,d*band]} size={[w*.95,.014,.023]} tone="#d2bc98" finish="fabric"/>)}
  </> : <FurnishingDetails shape={shape} size={[w,h,d]} tone={tone} id={item.catalogId}/>;
  return <group position={[item.x, 0, item.z]} rotation={[0, -item.rotation * Math.PI / 180, 0]}
    onClick={openable && toggleStorage ? event => { event.stopPropagation(); toggleStorage(); } : undefined}>
    {openable ? <OpenableStorage item={item} tone={tone} role={entry?.storageRole ?? item.catalogId}/> : item.model ? <AssetBoundary key={item.model} fallback={fallback}><Suspense fallback={fallback}>
      <group rotation={[0,Math.PI,0]}><Model path={item.model} width={w} depth={d} height={h}/></group>
    </Suspense></AssetBoundary> : fallback}
    {(['coffee-table','ph-modern_coffee_table_01'].includes(item.catalogId) || entry?.styling === 'coffee') && <group position={[0,h+.008,0]}>
      <Box at={[-w*.22,.018,.04]} size={[w*.25,.035,d*.46]} tone="#74674e"/>
      <group rotation={[0,.16,0]}><Box at={[-w*.24,.05,.06]} size={[w*.22,.031,d*.37]} tone="#e2d7bb"/></group>
      <mesh position={[w*.19,.043,0]} castShadow><cylinderGeometry args={[.095,.067,.083,24]}/>
        <meshStandardMaterial color="#bc9c73" metalness={.38} roughness={.49}/></mesh>
      <mesh position={[w*.19,.082,0]} rotation={[-Math.PI/2,0,0]}><torusGeometry args={[.085,.007,8,24]}/>
        <meshStandardMaterial color="#96724f" metalness={.46}/></mesh>
    </group>}
    {(['table','ph-dining_table'].includes(item.catalogId) || entry?.styling === 'dining') && <group position={[0,h+.005,0]}>
      <Box at={[0,.008,0]} size={[w*.75,.015,d*.24]} tone="#bba48c" finish="fabric"/>
      {[-1,1].flatMap(side => [-1,1].map(end => <mesh key={side+':'+end} position={[end*w*.25,.011,side*d*.29]} castShadow>
        <cylinderGeometry args={[.096,.082,.019,24]}/><meshStandardMaterial color="#e9dfca" roughness={.32}/></mesh>))}
      <mesh position={[0,.062,0]} castShadow><cylinderGeometry args={[.052,.073,.12,20]}/>
        <meshStandardMaterial color="#afa18a" roughness={.79}/></mesh>
    </group>}
  </group>;
}
export function CatalogPreview({ item }: { item: (typeof catalog)[number] }) {
  const { width, depth, height } = item;
  const size = Math.max(width ?? 1,depth ?? 1,height ?? 1);
  const artOffset = item.shape === 'art' ? 1.02 : item.shape === 'tv' ? 1.17 :
    item.shape === 'photo' ? 1.30 : item.shape === 'soundbar' ? .9 : 0;
  return <Canvas aria-label={item.name + ' 3D preview'} frameloop="demand" dpr={1}
    camera={{ position: [size*1.45,size*1.15+artOffset,size*1.65], fov: 43 }}
    fallback={<p>3D previews require WebGL.</p>}>
    <color attach="background" args={['#ede9df']}/>
    <hemisphereLight args={['#fff4e2','#a98b70',1.65]}/>
    <directionalLight position={[3,5,4]} intensity={2.7}/>
    {width && depth && height ? <Furniture item={{ id: item.id, catalogId: item.id, name: item.name,
      x: 0, z: 0, rotation: 180, width, depth, height, model: item.model }}/> :
      <Box at={[0,.05,0]} size={[1,.13,.88]} tone={item.color} finish={materialFinish(item.id,'plaster')}/>}
    <OrbitControls target={[0,(height ?? .16)*.44+artOffset,0]} enablePan={false}/>
  </Canvas>;
}

function GardenTree({ at, height }: { at: Vec; height: number }) {
  const crown = useRef<InstancedMesh>(null);
  useEffect(() => {
    const mesh = crown.current!;
    const dummy = new Object3D();
    const palette = ['#536438','#879456','#40592f','#6f793e'].map(tone => new Color(tone));
    for (let i = 0; i < mesh.count; i++) {
      const angle = i * 2.39996;
      const radius = Math.sqrt((i * 41 % 103) / 103) * height*.29;
      const band = (i * 29 % 97)/97;
      dummy.position.set(Math.cos(angle)*radius, height*(.53+band*.41), Math.sin(angle)*radius);
      dummy.rotation.set(angle*.36,angle,band*1.7);
      dummy.scale.setScalar(height*(.052+band*.052));
      dummy.updateMatrix();
      mesh.setMatrixAt(i,dummy.matrix);
      mesh.setColorAt(i,palette[i%palette.length]);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  },[height]);
  return <group position={at}>
    <mesh position={[0,height*.29,0]} rotation={[.09,0,-.12]} castShadow>
      <cylinderGeometry args={[height*.019,height*.035,height*.64,9]}/><meshStandardMaterial color="#6b5540" roughness={.98}/>
    </mesh>
    {[-1,1].map(side => <mesh key={side} position={[side*height*.075,height*.52,0]} rotation={[.18,0,-side*.52]} castShadow>
      <cylinderGeometry args={[height*.008,height*.023,height*.36,7]}/><meshStandardMaterial color="#6d553c"/>
    </mesh>)}
    <instancedMesh ref={crown} args={[undefined,undefined,105]} castShadow receiveShadow>
      <icosahedronGeometry args={[1,1]}/><meshStandardMaterial roughness={.95}/>
    </instancedMesh>
  </group>;
}
function DetailedTree({ at, height }: { at: Vec; height: number }) {
  const fallback = <GardenTree at={at} height={height}/>;
  return <AssetBoundary fallback={fallback}><Suspense fallback={fallback}>
    <group position={at}><Model path="/models/ph-island_tree_02.glb" width={height*.9} depth={height*.82} height={height}/></group>
  </Suspense></AssetBoundary>;
}
function GatePosts({ start, end, design, dusk }: { start: number; end: number; design?: SiteDesign; dusk: boolean }) {
  if (design) {
    const postWidth = {timber:.22,breeze:.30,mesh:.15,stone:.33}[design.fence];
    const height = design.height + .11;
    return <>{[start-.14,end+.14].map(x => <group key={x} position={[x,0,.13]}>
      <Box at={[0,height/2,0]} size={[postWidth,height,.33]} tone={design.wall}
        finish={design.fence === 'mesh' ? undefined : design.fence === 'timber' ? 'oak' : 'tile'}/>
      <Box at={[0,height+.034,0]} size={[postWidth+.06,.068,.37]} tone={design.cap}/>
      <Box at={[0,height-.32,-.167]} size={[postWidth*.49,.078,.018]} tone={design.cap} metalness={.45}/>
      {design.pillarLanterns && <group position={[0,height+.068,0]}>
        <Box at={[0,.027,0]} size={[.215,.054,.215]} tone="#795a3d" metalness={.62}/>
        <mesh position={[0,.166,0]}>
          <boxGeometry args={[.142,.235,.142]}/>
          <meshStandardMaterial color="#fff0ca" emissive="#ffc485" emissiveIntensity={dusk ? 3.3 : .12} roughness={.42}/>
        </mesh>
        {[-1,1].flatMap(a => [-1,1].map(b => <Box key={a+':'+b} at={[a*.085,.176,b*.085]}
          size={[.017,.252,.017]} tone="#5d442e" metalness={.7}/>))}
        <Box at={[0,.301,0]} size={[.206,.028,.206]} tone="#795a3d" metalness={.62}/>
        <mesh position={[0,.343,0]} rotation={[0,Math.PI/4,0]} castShadow>
          <coneGeometry args={[.15,.082,4]}/><meshStandardMaterial color="#5d442e" metalness={.62} roughness={.38}/>
        </mesh>
        {dusk && <pointLight position={[0,.19,-.13]} color="#ffd3a0" intensity={11} distance={3.2}/>}
      </group>}
    </group>)}</>;
  }
  return <>{[start-.14,end+.14].map(x => <group key={x} position={[x,0,.13]}>
    <Box at={[0,.98,0]} size={[.26,1.96,.31]} tone="#a08f78" finish="tile"/>
    <Box at={[0,2.015,0]} size={[.31,.08,.35]} tone="#403f39" metalness={.25}/>
  </group>)}</>;
}

const perimeterHeight = 1.8;

function GatePanel({ width, design }: { width: number; design?: SiteDesign }) {
  if (design) return <DesignedGate width={width} design={design}/>;
  const height = perimeterHeight;
  const bars = Math.max(6,Math.ceil(width/.16));
  return <>
    <Box at={[width/2,.12,0]} size={[width,.09,.08]} tone="#2d3230" metalness={.64}/>
    <Box at={[width/2,height-.025,0]} size={[width,.05,.08]} tone="#2d3230" metalness={.64}/>
    <Box at={[width/2,.44,.014]} size={[width,.54,.051]} tone="#393e3b" metalness={.45}/>
    {Array.from({length:bars},(_,i) =>
      <Box key={i} at={[.035+(width-.07)*i/(bars-1),height/2+.035,.024]} size={[.047,height-.17,.068]}
        tone={i%3 ? '#343b37' : '#4d5148'} metalness={.64}/>)}
    <Box at={[width-.16,.975,-.022]} size={[.028,.26,.105]} tone="#a19b87" metalness={.8}/>
  </>;
}

function DesignedGate({ width, design }: { width: number; design: SiteDesign }) {
  const { height, frame, infill, gate, cap } = design;
  const vertical = Math.ceil(width/.117);
  const rows = 11;
  return <>
    {[.12,height-.03].map(y => <Box key={y} at={[width/2,y,0]} size={[width,.061,.102]} tone={frame} metalness={.52}/>)}
    {[.03,width-.03].map(x => <Box key={x} at={[x,height/2,.018]} size={[.060,height-.08,.096]} tone={frame} metalness={.52}/>)}
    {gate === 'vertical' && Array.from({length:vertical},(_,i) => <Box key={i}
      at={[(i+.5)*width/vertical,height/2+.035,.014]} size={[width/vertical-.018,height-.20,.073]}
      tone={i%4 === 0 ? cap : infill} finish="oak"/>)}
    {gate === 'horizontal' && Array.from({length:rows},(_,i) => <Box key={i}
      at={[width/2,.167+(i+.5)*(height-.22)/rows,.016]} size={[width-.065,(height-.22)/rows-.022,.064]}
      tone={i%3 ? infill : frame} metalness={.44}/>)}
    {gate === 'diagonal' && <>
      <Box at={[width/2,.42,0]} size={[width-.05,.59,.065]} tone={infill} metalness={.64}/>
      {Array.from({length:Math.ceil(width/.18)-1},(_,i) => {
        const x=(i+.9)*width/Math.ceil(width/.18);
        const shift=Math.min(.34,x-.04,width-x-.04)*(i%2 ? 1 : -1);
        const rise=height-.76;
        return <group key={i} position={[x,.72+rise/2,0]} rotation={[0,0,Math.atan2(shift,rise)]}>
          <Box at={[0,0,0]} size={[.036,Math.hypot(rise,shift),.054]} tone={infill} metalness={.7}/>
        </group>;
      })}
    </>}
    {gate === 'solid' && <>
      {[.25,.75].map(x => <Box key={x} at={[width*x,height/2+.05,.016]}
        size={[width*.5-.029,height-.20,.078]} tone={infill} finish="oak"/>)}
      <Box at={[width/2,height*.68,-.03]} size={[width-.08,.039,.013]} tone={cap} metalness={.7}/>
      <Box at={[width/2,height*.70,-.03]} size={[width-.08,.010,.013]} tone={frame} metalness={.7}/>
    </>}
    <Box at={[width-.13,height*.55,-.057]} size={[.032,gate === 'solid' ? .48 : .18,.088]} tone={cap} metalness={.74}/>
  </>;
}

function AnimatedGates({ site, design, dusk, drivewayOpen, walkOpen, bikeOpen, toggleDriveway, toggleWalk, toggleBike }: {
  site: NonNullable<ReturnType<typeof arrivalLayout>>; drivewayOpen: boolean; walkOpen: boolean; bikeOpen: boolean;
  design?: SiteDesign;
  dusk: boolean;
  toggleDriveway: () => void; toggleWalk: () => void; toggleBike: () => void;
}) {
  const driveway = useRef<Group>(null), walk = useRef<Group>(null), bike = useRef<Group>(null);
  const leftLeaf = useRef<Group>(null), rightLeaf = useRef<Group>(null);
  const paired = design?.gate === 'solid';
  const dw = site.driveway.end-site.driveway.start, pw = site.pedestrian.end-site.pedestrian.start;
  useFrame(({ invalidate },delta) => {
    if (!walk.current) return;
    const targetX = site.driveway.start-(!paired && drivewayOpen ? dw+.10 : 0);
    const leafAngle = paired && drivewayOpen ? Math.PI*.48 : 0;
    const targetAngle = walkOpen ? -Math.PI*.47 : 0;
    const bikeAngle = bikeOpen ? -Math.PI*.48 : 0;
    const fraction = 1-Math.exp(-7*Math.min(delta,.1));
    if (driveway.current) driveway.current.position.x += (targetX-driveway.current.position.x)*fraction;
    if (leftLeaf.current && rightLeaf.current) {
      leftLeaf.current.rotation.y += (-leafAngle-leftLeaf.current.rotation.y)*fraction;
      rightLeaf.current.rotation.y += (leafAngle-rightLeaf.current.rotation.y)*fraction;
    }
    walk.current.rotation.y += (targetAngle-walk.current.rotation.y)*fraction;
    if (bike.current) bike.current.rotation.y += (bikeAngle-bike.current.rotation.y)*fraction;
    if ((driveway.current && Math.abs(targetX-driveway.current.position.x) > .007) || Math.abs(targetAngle-walk.current.rotation.y) > .006 ||
        (leftLeaf.current && Math.abs(leafAngle+leftLeaf.current.rotation.y) > .006) ||
        (bike.current && Math.abs(bikeAngle-bike.current.rotation.y) > .006)) invalidate();
  });
  return <>
    <GatePosts {...site.pedestrian} design={design} dusk={dusk}/>
    {site.hasParking && <>
    <GatePosts {...site.driveway} design={design} dusk={dusk}/>
    <GatePosts {...site.twoWheelerGate} design={design} dusk={dusk}/>
    {!paired && <Box at={[(site.driveway.start+site.driveway.end)/2,-.025,.13]} size={[dw,.018,.05]} tone="#67665d" metalness={.65}/>}
    <group ref={driveway} position={[site.driveway.start,0,.27]} onClick={e => { e.stopPropagation(); toggleDriveway(); }}>
      {paired ? <>
        <group ref={leftLeaf}><GatePanel width={dw/2-.016} design={design}/></group>
        <group ref={rightLeaf} position={[dw,0,0]}><group scale={[-1,1,1]}>
          <GatePanel width={dw/2-.016} design={design}/>
        </group></group>
      </> : <GatePanel width={dw} design={design}/>}
    </group>
    <group ref={bike} position={[site.twoWheelerGate.start,0,.13]} onClick={e => { e.stopPropagation(); toggleBike(); }}>
      <GatePanel width={site.twoWheelerGate.end-site.twoWheelerGate.start} design={design}/>
    </group>
    </>}
    <group ref={walk} position={[site.pedestrian.start,0,.13]} onClick={e => { e.stopPropagation(); toggleWalk(); }}>
      <GatePanel width={pw} design={design}/>
    </group>
  </>;
}

function StreetLight({ x, lit, design }: { x: number; lit: boolean; design?: SiteDesign }) {
  const target = useMemo(() => new Object3D(), []);
  const metal = design?.frame ?? '#333a39';
  return <group position={[x,-.07,-2.7]}>
    <Box at={[0,.065,0]} size={[.34,.13,.34]} tone="#827f72" finish="stone"/>
    <mesh position={[0,2.35,0]} castShadow>
      <cylinderGeometry args={[.039,.073,4.6,16]}/>
      <meshStandardMaterial color={metal} metalness={.55} roughness={.43}/>
    </mesh>
    <mesh position={[0,.34,0]} castShadow>
      <cylinderGeometry args={[.077,.105,.55,16]}/>
      <meshStandardMaterial color={metal} metalness={.4} roughness={.5}/>
    </mesh>
    {(!design || design.lamp === 'blade') ? <>
    <Box at={[0,4.56,.33]} size={[.055,.067,.69]} tone={metal} metalness={.55}/>
    <Box at={[0,4.51,.75]} size={[.19,.09,.51]} tone={metal} metalness={.55}/>
    <mesh position={[0,4.46,.78]}>
      <boxGeometry args={[.148,.014,.40]}/>
      <meshStandardMaterial color="#eee6d2" emissive="#ffdbae" emissiveIntensity={lit ? 3.5 : 0}/>
    </mesh></> : (design.lamp === 'twin' ? [-.44,.44] : [0]).map(offset =>
      <group key={offset} position={[offset,4.59,0]}>
        {design.lamp === 'twin' && <Box at={[-offset/2,-.16,0]} size={[.49,.048,.055]} tone={metal} metalness={.62}/>}
        {design.lamp === 'globe' ? <mesh position={[0,.15,0]} castShadow>
          <sphereGeometry args={[.17,20,14]}/>
          <meshStandardMaterial color="#f4e1bd" emissive="#ffca89" emissiveIntensity={lit ? 2.7 : .1}/>
        </mesh> : <>
          <Box at={[0,.19,0]} size={[.27,.045,.25]} tone={metal}/>
          <Box at={[0,-.07,0]} size={[.23,.046,.21]} tone={metal}/>
          <mesh position={[0,.055,0]}><boxGeometry args={[.17,.23,.16]}/>
            <meshStandardMaterial color="#f2e6cc" emissive="#ffcc92" emissiveIntensity={lit ? 2.5 : .08}/>
          </mesh>
        </>}
      </group>)}
    {lit && <>
      <primitive object={target} position={[0,0,1.10]}/>
      <spotLight position={[0,4.42,.78]} target={target} color="#ffdfb2"
        intensity={155} distance={10.5} angle={.68} penumbra={.78} decay={2}/>
    </>}
  </group>;
}

function GateSconces({site, lit}: {site: NonNullable<ReturnType<typeof arrivalLayout>>; lit:boolean}) {
  const gates=site.hasParking ? [site.pedestrian,site.driveway,site.twoWheelerGate] : [site.pedestrian];
  return <>{gates.flatMap(({start,end}) => [start-.14,end+.14]).map(x => <group key={x} position={[x,1.64,-.075]}>
    <Box at={[0,0,.022]} size={[.15,.32,.066]} tone="#513c30" metalness={.65}/>
    {[-1,1].map(side => <Box key={side} at={[side*.067,0,-.051]} size={[.026,.29,.10]} tone="#a17c51" metalness={.75}/>)}
    <mesh position={[0,0,-.047]}>
      <boxGeometry args={[.104,.226,.085]}/>
      <meshStandardMaterial color="#ffe8c4" emissive="#ffc484" emissiveIntensity={lit ? 3.4 : .18}/>
    </mesh>
    {lit && <pointLight position={[0,0,-.13]} color="#ffd7a2" intensity={12} distance={2.9}/>}
  </group>)}</>;
}

function ParkingBay({ bay, car, design }: {
  bay: NonNullable<ReturnType<typeof arrivalLayout>>['vehicle']; car: boolean; design?: SiteDesign;
}) {
  const mid = bay.x+bay.width/2, pavingEnd = bay.z+bay.depth;
  const lanes = design?.fence === 'breeze' ? (car ? 6 : 3) : design?.fence === 'stone' ? (car ? 3 : 2) : car ? 4 : 2;
  return <group>
    <Box at={[mid,-.079,(pavingEnd-1.2)/2]} size={[bay.width,.104,pavingEnd+1.2]} tone="#696963" finish="stone"/>
    {Array.from({length:lanes},(_,column) => Array.from({length:Math.ceil((bay.depth+1)/.68)},(_,row) => {
      const x = bay.x+(column+.5)*bay.width/lanes, z = -.86+row*.68;
      return z+.32 < pavingEnd ? <Box key={column+':'+row} at={[x,-.025,z]}
        size={[bay.width/lanes-.026,.046,.647]} tone={(design?.paving ?? ['#a39e92','#b5ada0','#999588'])[(column+row*2)%3]}
        finish={design?.fence === 'breeze' ? 'tile' : 'stone'}/> : null;
    }))}
    {[-1,1].map(side => <Box key={side} at={[mid+side*(bay.width/2-.15),.001,bay.z+bay.depth*.55]}
      size={[.041,.004,bay.depth*.74]} tone={car ? '#e7dec6' : '#ddb964'}/>)}
    {car ? [-.71,.71].map(offset => <Box key={offset} at={[mid+offset,.071,pavingEnd-.40]}
      size={[.65,.138,.19]} tone="#55564d"/>) : <Box at={[mid,.055,pavingEnd-.28]}
      size={[.69,.106,.16]} tone="#55564d"/>}
  </group>;
}

function DesignedFence({ at, length, rotation = 0, design }: { at: Vec; length: number; rotation?: number; design: SiteDesign }) {
  const { fence, height, wall, infill, cap, frame } = design;
  const base = compoundWallBase(design);
  const panels = Math.max(1,Math.ceil(length/2.6));
  const spacing = {timber:.16,breeze:.315,mesh:.29,stone:2.6}[fence];
  const count = Math.max(1,Math.round(length/spacing));
  const picket = length/count;
  const masonryRows = fence === 'stone' ? 5 : fence === 'breeze' ? 4 : 0;
  return <group position={at} rotation={[0,rotation,0]}>
    <Box at={[length/2,base/2,0]} size={[length,base,.26]} tone={wall} finish="tile"/>
    {fence !== 'stone' && <Box at={[length/2,base-.025,0]} size={[length,.055,.31]} tone={cap} finish="stone"/>}
    {fence === 'mesh' && <Box at={[length/2,base*.44,-.131]} size={[length,.027,.012]} tone={frame}/>}
    <Box at={[length/2,height-.031,0]} size={[length,.062,fence === 'stone' ? .31 : .16]} tone={cap}
      finish={fence === 'mesh' ? undefined : 'stone'}/>
    {fence !== 'stone' && Array.from({length:count},(_,i) => <Box key={i} at={[(i+.5)*picket,(base+height)/2,0]}
      size={[Math.min(picket*.70,fence === 'mesh' ? .023 : fence === 'breeze' ? .10 : .104),height-base-.06,
        fence === 'breeze' ? .205 : .063]}
      tone={fence === 'breeze' ? wall : fence === 'timber' && i%4 === 0 ? cap : infill}
      finish={fence === 'timber' ? 'oak' : fence === 'breeze' ? 'tile' : undefined} metalness={fence === 'mesh' ? .66 : 0}/>)}
    {Array.from({length:fence === 'mesh' ? 9 : masonryRows},(_,i) => {
      const y = fence === 'stone' ? (i+1)*base/6 : base+(i+.5)*(height-base)/(fence === 'mesh' ? 9 : 4);
      return <Box key={i} at={[length/2,y,fence === 'stone' ? -.13 : 0]} size={[length,fence === 'breeze' ? .105 : .018,
        fence === 'breeze' ? .205 : .024]} tone={fence === 'breeze' ? wall : frame} metalness={fence === 'mesh' ? .61 : 0}/>;
    })}
    {Array.from({length:panels+1},(_,i) => <Box key={i} at={[i*length/panels,height/2,0]}
      size={[fence === 'stone' ? .24 : .128,height,.29]} tone={fence === 'stone' ? cap : frame}
      finish={fence === 'stone' ? 'stone' : undefined} metalness={fence === 'mesh' ? .62 : 0}/>)}
  </group>;
}

function TerraceDetails({ terrace, design }: { terrace: NonNullable<ReturnType<typeof projectTerrace>>; design: SiteDesign }) {
  const { x,z,width:w,depth:d,elevation,feature,existing,panelCount,offset,planterSide } = terrace;
  const span = Math.min(w-.26,design.gate === 'horizontal' ? 2.3 : 3.04);
  const center = w/2+Math.max(-(w-span)/2,Math.min((w-span)/2,offset));
  const length = Math.min(d-.25,2.05);
  const rear = d-length/2-.13;
  const postHeight = design.gate === 'diagonal' ? 2.25 : 2.42;
  return <group position={[x,elevation,z]}>
    {!existing && <Box at={[w/2,-.032,d/2]} size={[w,.13,d]} tone={design.paving[1]} finish={feature === 'pergola' ? 'oak' : 'tile'}/>}
    {(feature === 'pergola' || feature === 'canopy') && <>
      {[-1,1].flatMap(side => [-1,1].map(end => <Box key={side+':'+end}
        at={[center+side*span*.47,postHeight/2,rear+end*length*.45]} size={[.093,postHeight,.093]}
        tone={design.infill} finish={feature === 'pergola' ? 'oak' : undefined}/>))}
      {Array.from({length:feature === 'pergola' ? panelCount : Math.ceil(panelCount/2)},(_,i) => {
        const bays = feature === 'pergola' ? panelCount : Math.ceil(panelCount/2);
        return <Box key={i} at={[center,postHeight,rear+(i+.5-bays/2)*length/bays]}
          size={[span,.078,feature === 'pergola' ? .105 : length/bays-.016]} tone={design.frame}
          finish={feature === 'pergola' ? 'oak' : undefined}/>;
      })}
    </>}
    {feature === 'screen' && Array.from({length:panelCount},(_,i) => <Box key={i}
      at={[center+(i+.5-panelCount/2)*span/panelCount,.79,d-.19]} size={[span/(panelCount*1.65),1.58,.19]} tone={i%2 ? design.wall : design.cap}
      finish="tile"/>)}
    {feature === 'bench' && <>
      <Box at={[w/2,.18,d-.34]} size={[span*.83,.36,.37]} tone={design.wall} finish="stone"/>
      <Box at={[w/2,.41,d-.34]} size={[span,.115,.51]} tone={design.cap} finish="stone"/>
    </>}
    {!existing && <group position={[w/2+planterSide*(w/2-.36),.035,d-.38]}>
      <FurnishingDetails shape="plant" size={[.42,.74,.42]} tone={design.wall}/>
    </group>}
    {!existing && feature !== 'bench' && <group position={[w/2,.035,d*.46]}>
      <FurnishingDetails shape="round" size={[.56,.52,.56]} tone={design.frame}/>
      {[-1,1].map(side => <group key={side} position={[side*.69,0,0]} rotation={[0,-side*Math.PI/2,0]}>
        <FurnishingDetails shape="cane" size={[.55,.79,.59]} tone={design.infill}/>
      </group>)}
    </group>}
  </group>;
}

function FenceRun({ at, length, rotation = 0 }: { at: Vec; length: number; rotation?: number }) {
  const slats = useRef<InstancedMesh>(null);
  const count = Math.max(1,Math.ceil(length/.20));
  const railHeight = .05;
  const slatBottom = .60;
  const slatTop = perimeterHeight-railHeight/2;
  useEffect(() => {
    const matrix = new Object3D();
    const mesh = slats.current;
    if (!mesh) return;
    for (let i=0;i<count;i++) {
      matrix.position.set((i+.5)*length/count,(slatBottom+slatTop)/2,0);
      matrix.updateMatrix();
      mesh.setMatrixAt(i,matrix.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  },[length,count,slatBottom,slatTop]);
  return <group position={at} rotation={[0,rotation,0]}>
    <Box at={[length/2,.27,0]} size={[length,.54,.23]} tone="#9f8e77" finish="tile"/>
    <Box at={[length/2,.58,0]} size={[length,.075,.27]} tone="#524f45"/>
    <Box at={[length/2,slatTop,0]} size={[length,railHeight,.073]} tone="#3d443d" metalness={.52}/>
    <instancedMesh ref={slats} args={[undefined,undefined,count]} castShadow receiveShadow>
      <boxGeometry args={[.04,slatTop-slatBottom,.06]}/>
      <meshStandardMaterial color="#363c35" metalness={.46} roughness={.7}/>
    </instancedMesh>
    {length > 3 && Array.from({length:Math.ceil(length/3.2)+1},(_,i) => {
      const x=i*length/Math.ceil(length/3.2);
      return <group key={i}>
        <Box at={[x,.95,0]} size={[.22,1.90,.235]} tone="#8d806b" finish="stone"/>
        <Box at={[x,1.925,0]} size={[.27,.05,.28]} tone="#524f45"/>
      </group>;
    })}
  </group>;
}

function ArrivalGarden({ width, depth, site, design, facadeOnly, dusk, drivewayOpen, walkOpen, bikeOpen, toggleDriveway, toggleWalk, toggleBike }: {
  width: number; depth: number; site: NonNullable<ReturnType<typeof arrivalLayout>>;
  design?: SiteDesign;
  facadeOnly?: boolean;
  dusk: boolean;
  drivewayOpen: boolean; walkOpen: boolean; bikeOpen: boolean;
  toggleDriveway: () => void; toggleWalk: () => void; toggleBike: () => void;
}) {
  const beds = [[site.hasParking ? site.motorcycle.x+site.motorcycle.width+.22 : .32,site.pedestrian.start-.21],
    [site.pedestrian.end+.18,site.hasParking ? site.driveway.start-.24 : width-.32]];
  const fences = perimeterRuns(width,depth,site).map(run => ({...run, at:[run.x,0,run.z] as Vec}));
  const plants = ['periwinkle_plant','nettle_plant','crystalline_iceplant'];
  return <>
    {site.hasParking && <><ParkingBay bay={site.vehicle} car design={design}/><ParkingBay bay={site.motorcycle} car={false} design={design}/></>}
    {!facadeOnly && <AnimatedGates {...{site,design,dusk,drivewayOpen,walkOpen,bikeOpen,toggleDriveway,toggleWalk,toggleBike}}/>}
    {fences.filter(run => !facadeOnly || run.z > .14 || run.rotation !== 0).map(run => design ?
      <DesignedFence key={run.at.join(':')+run.rotation} {...run} design={design}/> :
      <FenceRun key={run.at.join(':')+run.rotation} {...run}/>)}
    {[site.patio,site.sidePath].flatMap((rect,i) => rect ? <Box key={i}
      at={[rect.x+rect.width/2,-.057,rect.z+rect.depth/2]} size={[rect.width,.11,rect.depth]}
      tone={design?.paving[i === 0 ? 1 : 0] ?? '#b5a895'} finish="tile"/> : [])}
    {!facadeOnly && depth > 2 && beds.filter(([left,right]) => right-left > .3).map(([left,right]) => {
      const w=right-left;
      const count=Math.min(16,Math.max(2,Math.ceil(w/(design?.plantingSpacing ?? .43))));
      const raised = design?.fence === 'stone' ? .28 : design?.fence === 'breeze' ? .12 : 0;
      return <group key={left}>
        <Box at={[left+w/2,raised/2-.047,1.09]} size={[w,.12+raised,1.17]} tone="#52402b" finish="grass"/>
        <Box at={[left+w/2,raised/2+.022,1.71]} size={[w,.14+raised,.12]} tone={design?.wall ?? '#a49680'} finish="stone"/>
        <Box at={[left+w/2,raised/2+.045,.52]} size={[w,.19+raised,.12]} tone={design?.wall ?? '#a49680'} finish="stone"/>
        {Array.from({length:count},(_,i) => {
          const type=design?.plant ?? plants[i%plants.length], size=(design?.fence === 'stone' ? .51 : .28)+(i*7%11)*.026;
          const angle=i*2.39;
          const at: Vec=[left+(i+.52)*w/count,raised+.017, .79+(i*7%5)*.165];
          return <AssetBoundary key={i} fallback={null}><Suspense fallback={null}>
            <group position={at} rotation={[0,angle,0]}>
              <Model path={'/models/ph-'+type+'.glb'} width={size*1.67} depth={size*1.4} height={size}/>
            </group>
          </Suspense></AssetBoundary>;
        })}
      </group>;
    })}
  </>;
}
const openAir = (room: Room) => room.type === 'Balcony' || room.type === 'Courtyard';

function Curtain({ at, width, height, tone = '#d5c2a6', opacity = 1 }: { at: Vec; width: number; height: number; tone?: string; opacity?: number }) {
  const geometry = useMemo(() => {
    const vertices: number[] = [], indices: number[] = [], uv: number[] = [];
    for (let i = 0; i <= 40; i++) {
      const u = i/40, x = (u-.5)*width;
      const fold = Math.cos(u*Math.PI*16)*.033;
      vertices.push(x*1.04,-height/2+Math.sin(u*Math.PI*4)*.013,fold*1.2,x,height/2,fold);
      uv.push(u,0,u,1);
      if (i < 40) {
        const j=i*2;
        indices.push(j,j+2,j+1,j+1,j+2,j+3);
      }
    }
    const mesh = new BufferGeometry();
    mesh.setAttribute('position',new Float32BufferAttribute(vertices,3));
    mesh.setAttribute('uv',new Float32BufferAttribute(uv,2));
    mesh.setIndex(indices);
    mesh.computeVertexNormals();
    return mesh;
  },[width,height]);
  useEffect(() => () => geometry.dispose(),[geometry]);
  return <mesh position={at} castShadow receiveShadow>
    <primitive object={geometry} attach="geometry"/>
    <meshStandardMaterial map={surfaceTexture('fabric')} color={tone} side={DoubleSide} roughness={.96}
      opacity={opacity} transparent={opacity < 1} depthWrite={opacity === 1}/>
  </mesh>;
}

function ReflectiveFloor({ room, select }: { room: Room; select: () => void }) {
  const source = useContext(ScannedMaterials)?.marble.map;
  const map = useMemo(() => {
    if (!source) return undefined;
    const texture = source.clone();
    texture.repeat.set(room.width / 2.4, room.depth / 2.4);
    texture.needsUpdate = true;
    return texture;
  }, [source, room.width, room.depth]);
  useEffect(() => () => map?.dispose(), [map]);
  return <mesh position={[room.x+room.width/2,.006,room.z+room.depth/2]}
    rotation={[-Math.PI/2,0,0]} receiveShadow onClick={select}>
    <planeGeometry args={[room.width,room.depth]}/>
    <MeshReflectorMaterial map={map} color="#c8beb0" resolution={512} blur={[160,65]}
      mixBlur={.75} mixStrength={.58} mirror={.28} roughness={.3} metalness={.08} reflectorOffset={.015}/>
  </mesh>;
}

function RoomLighting({ room, dusk, illuminate, royal }: { room: Room; dusk: boolean; illuminate: boolean; royal?: boolean }) {
  const w = room.width, d = room.depth;
  const ceiling = room.height-.065;
  const accent = room.type === 'Living' || room.type === 'Dining' || room.type === 'Circulation';
  const strips = accent && w >= 2.5 && d >= 2.5;
  const warm = '#ffd398';
  return <group position={[room.x,0,room.z]}>
    {royal && ['Living','Dining','Bedroom'].includes(room.type) && <group position={[w*.53,ceiling-.29,d*.53]}>
      <Box at={[0,.15,0]} size={[.029,.31,.029]} tone="#987143" metalness={.74}/>
      <mesh rotation={[Math.PI/2,0,0]}>
        <torusGeometry args={[.32,.017,8,36]}/><meshStandardMaterial color="#b88b50" metalness={.72} roughness={.27}/>
      </mesh>
      {Array.from({length:6},(_,i) => <mesh key={i} position={[Math.cos(i*Math.PI/3)*.32,-.07,Math.sin(i*Math.PI/3)*.32]}>
        <sphereGeometry args={[.076,16,12]}/><meshStandardMaterial color="#fff1d9" emissive="#ffc47d" emissiveIntensity={dusk ? 2.25 : .55}/>
      </mesh>)}
    </group>}
    {room.ceilingMaterial === 'deccan-cove' && <group>
      <Box at={[w/2,ceiling-.135,d/2]} size={[w-.64,.125,d-.64]} tone="#eee8dc" finish="plaster"/>
      {[-1,1].flatMap(side => [true,false].map(horizontal =>
        <mesh key={side+':'+horizontal} position={horizontal ?
          [w/2,ceiling-.076,d/2+side*(d-.62)/2] : [w/2+side*(w-.62)/2,ceiling-.076,d/2]}>
          <boxGeometry args={horizontal ? [w-.62,.024,.026] : [.026,.024,d-.62]}/>
          <meshStandardMaterial color="#ffe9c6" emissive="#ffbf74" emissiveIntensity={dusk ? 4 : 2.4}/>
        </mesh>))}
    </group>}
    {strips && room.ceilingMaterial !== 'deccan-cove' && <group>
      <Box at={[w/2,ceiling-.029,.34]} size={[w-.65,.09,.18]} tone="#a89274" finish="oak"/>
      <Box at={[w/2,ceiling-.029,d-.34]} size={[w-.65,.09,.18]} tone="#a89274" finish="oak"/>
      {[.44,d-.44].map(z => <mesh key={z} position={[w/2,ceiling-.01,z]}>
        <boxGeometry args={[w-.65,.016,.035]}/>
        <meshStandardMaterial color="#ffe1b1" emissive={warm} emissiveIntensity={dusk ? 3.1 : 1.15}/>
      </mesh>)}
    </group>}
    {[.27,.73].map(x => <mesh key={x} position={[w*x,ceiling,d*.52]}>
      <cylinderGeometry args={[.05,.05,.025,18]}/>
      <meshStandardMaterial color="#f6e4c5" emissive={warm} emissiveIntensity={dusk ? 2.2 : .65}/>
    </mesh>)}
    {room.type === 'Dining' && !royal && <group position={[w/2,ceiling-.25,d/2]}>
      <mesh position={[0,.12,0]}><cylinderGeometry args={[.009,.009,.31,8]}/><meshStandardMaterial color="#302a25"/></mesh>
      <mesh><cylinderGeometry args={[.18,.37,.20,28]}/><meshStandardMaterial color="#806241" roughness={.8}/></mesh>
      <mesh position={[0,-.102,0]}><cylinderGeometry args={[.29,.29,.012,28]}/>
        <meshStandardMaterial color="#f7d0a2" emissive={warm} emissiveIntensity={dusk ? 2.8 : 1.1}/>
      </mesh>
    </group>}
    {illuminate && <pointLight position={[w/2,ceiling-.41,d/2]} color={warm}
      intensity={dusk ? (accent ? 43 : 24) : 9} distance={Math.min(6,Math.max(w,d)*.85)} decay={2}/>}
  </group>;
}

function ModernDoor({ at, width, height, swing, open, toggle, design, exterior }: {
  at: Vec; width: number; height: number; swing: number; open: boolean; toggle: () => void;
  design?: OpeningDesign; exterior?: boolean;
}) {
  const trim = Math.min(.045,width*.1,height*.04);
  const leaf = width - trim*2;
  const panel = height-trim-.038;
  const frame = design?.trim ?? '#34332e';
  const tone = design ? exterior ? design.leaf : design.interior : '#785037';
  const pivot = exterior && design?.door === 'inlay' ? leaf*.18 : 0;
  const glazed = design?.door === 'grid' || (exterior && design?.door === 'sidelight');
  const sections = design?.door === 'grid' ? [.19,.62,.19] : [.70,.16,.14];
  return <group position={at} rotation={[0,swing,0]} onClick={event => { event.stopPropagation(); toggle(); }}>
    {[-1,1].map(side => <Box key={side} at={[side*(width-trim)/2,height/2,0]}
      size={[trim,height,.19]} tone={frame}/>)}
    <Box at={[0,height-trim/2,0]} size={[width,trim,.19]} tone={frame}/>
    <group position={[-leaf/2+pivot,.024,0]} rotation={[0,open ? -Math.PI*.48 : 0,0]}>
      <group position={[-pivot,0,0]}>
      {glazed && design ? <>
        <Box at={[leaf*sections[0]/2,panel/2,0]} size={[leaf*sections[0],panel,.053]} tone={tone} finish="oak"/>
        <Box at={[leaf*(1-sections[2]/2),panel/2,0]} size={[leaf*sections[2],panel,.053]} tone={tone} finish="oak"/>
        <Box at={[leaf*(sections[0]+sections[1]/2),panel/2,0]} size={[leaf*sections[1],panel,.022]}
          tone={design.privacy} alpha={exterior ? .71 : .83} metalness={.32}/>
        {(design.door === 'grid' ? [.16,.40,.64,.87] : [.03,.97]).map(y =>
          <Box key={y} at={[leaf/2,panel*y,0]} size={[leaf,.044,.057]} tone={frame}/>)}
      </> : <Box at={[leaf/2,panel/2,0]} size={[leaf,panel,.053]} tone={tone} finish="oak"/>}
      {(design?.door === 'slatted' ? [.12,.19,.26,.33,.40,.47,.54,.61,.68,.75] : design ? [] : [.16,.23,.30]).map(offset =>
        <Box key={offset} at={[leaf*offset,panel/2,-.029]} size={[.009,panel*.98,.008]} tone={frame}/>)}
      {design?.door === 'inlay' && [.36,.63].map(y => <Box key={y} at={[leaf/2,panel*y,-.029]}
        size={[leaf*.95,.011,.008]} tone={design.hardware} metalness={.65}/>)}
      {design?.door === 'sidelight' && !exterior && [.25,.56,.76].map(y => <Box key={y} at={[leaf/2,panel*y,-.028]}
        size={[leaf*.85,.013,.006]} tone={frame}/>)}
      {[-1,1].map(side => <group key={side} position={[leaf-.135,height*.45,side*.047]}>
        <Box at={[0,0,0]} size={[.028,design?.door === 'inlay' && exterior ? .65 : .27,.022]}
          tone={design?.hardware ?? '#3c3730'} metalness={.78}/>
        {!(design?.door === 'inlay' && exterior) && <Box at={[-.058,.055,side*.023]} size={[.133,.023,.026]}
          tone={design?.hardware ?? '#4b4132'} metalness={.75}/>}
      </group>)}
      </group>
    </group>
  </group>;
}

function StairGlass({ run, rise }: { run: number; rise: number }) {
  const geometry = useMemo(() => {
    const panel = new BufferGeometry();
    panel.setAttribute('position',new Float32BufferAttribute([
      0,.16,0, 0,.97,0, 0,.97+rise,run, 0,.16+rise,run,
    ],3));
    panel.setIndex([0,1,2,0,2,3]);
    panel.computeVertexNormals();
    return panel;
  },[run,rise]);
  useEffect(() => () => geometry.dispose(),[geometry]);
  return <mesh renderOrder={3}>
    <primitive attach="geometry" object={geometry}/>
    <meshPhysicalMaterial color="#afd0cc" side={DoubleSide} transparent opacity={.22}
      depthWrite={false} metalness={.38} roughness={.14} clearcoat={1}/>
  </mesh>;
}

function ModernStaircase({ stair, rise, cutaway, dusk }: {
  stair: Design['stairs'][number]; rise: number; cutaway: boolean; dusk: boolean;
}) {
  const {width,depth} = stair;
  const count = Math.ceil(rise/.18);
  const going = depth/count, riser = rise/count;
  const nose = Math.min(.028,going*.18), slab = Math.min(.075,riser*.46);
  const incline = -Math.atan2(rise,depth);
  const diagonal = Math.hypot(rise,depth);
  const panelCount = Math.max(2,Math.ceil(depth/1.0));
  return <group position={[stair.x,0,stair.z]}>
    <group position={[width/2,rise*.49-.085,depth/2]} rotation={[incline,0,0]}>
      <Box at={[0,0,0]} size={[Math.min(.19,width*.23),Math.min(.24,riser*1.33),diagonal*.965]}
        tone="#303431" metalness={.57}/>
    </group>
    {Array.from({length:count},(_,step) => {
      const top=(step+1)*riser, z=(step+.5)*going;
      return <group key={step}>
        <Box at={[width/2,top-slab/2,z-nose/2]} size={[width,slab,going+nose]} tone="#aa784e" finish="oak"/>
        <Box at={[width/2,top-slab-.023,z]} size={[Math.min(.27,width*.40),.046,going*.67]} tone="#343533" metalness={.44}/>
        {dusk && !cutaway && going > .08 && <mesh position={[width/2,top-slab-.004,z-going*.43]}>
          <boxGeometry args={[width*.73,.012,.015]}/>
          <meshStandardMaterial color="#e9b173" emissive="#ffb76f" emissiveIntensity={2.2}/>
        </mesh>}
      </group>;
    })}
    {!cutaway && width > .55 && depth > .55 && [.045,width-.045].map(x => <group key={x} position={[x,0,0]}>
      <group position={[0,rise/2+1.0,depth/2]} rotation={[incline,0,0]}>
        <Box at={[0,0,0]} size={[.046,.055,diagonal]} tone="#363935" metalness={.54}/>
      </group>
      {Array.from({length:panelCount},(_,i) => <group key={i} position={[0,i*rise/panelCount+.035,i*depth/panelCount+.012]}>
        <StairGlass run={depth/panelCount-.024} rise={rise/panelCount}/>
        <Box at={[0,.57,0]} size={[.031,.84,.035]} tone="#414641" metalness={.54}/>
      </group>)}
    </group>)}
  </group>;
}

function roomSlabs(room: Room, stairs: Design['stairs']) {
  const holes = stairs.filter(s => s.x < room.x+room.width && s.x+s.width > room.x &&
    s.z < room.z+room.depth && s.z+s.depth > room.z);
  const xs = [room.x,room.x+room.width,...holes.flatMap(s => [Math.max(room.x,s.x),Math.min(room.x+room.width,s.x+s.width)])]
    .sort((a,b) => a-b);
  const zs = [room.z,room.z+room.depth,...holes.flatMap(s => [Math.max(room.z,s.z),Math.min(room.z+room.depth,s.z+s.depth)])]
    .sort((a,b) => a-b);
  return xs.slice(1).flatMap((x,i) => zs.slice(1).flatMap((z,j) => {
    const cx = (x+xs[i])/2, cz = (z+zs[j])/2, width = x-xs[i], depth = z-zs[j];
    if (width < .001 || depth < .001 || holes.some(s => cx > s.x && cx < s.x+s.width && cz > s.z && cz < s.z+s.depth)) return [];
    return [{key:i+':'+j,cx,cz,width,depth}];
  }));
}

function StyleRoof({ width, depth, style, low = false }: {
  width: number; depth: number; style: HouseStyle; low?: boolean;
}) {
  const face = useMemo(() => {
    const a=width/2, b=depth/2, h=low ? Math.min(style.pitch,1.05) : style.pitch;
    const vertices = [-a,0,-b,a,0,-b,a,0,b,-a,0,b];
    const triangles: number[] = [];
    if (style.roof === 'gable') {
      vertices.push(0,h,-b,0,h,b);
      triangles.push(0,4,5,0,5,3,4,1,2,4,2,5,0,1,4,3,5,2);
    } else if (style.roof === 'hip') {
      vertices.push(-a*.60,h,0,a*.60,h,0);
      triangles.push(0,1,5,0,5,4,1,2,5,2,3,4,2,4,5,3,0,4);
    } else {
      vertices.push(-a,style.roof === 'shed' ? h*.19 : h,-b,a,h,-b,a,h,b,-a,style.roof === 'shed' ? h*.19 : h,b);
      triangles.push(4,5,6,4,6,7,0,1,5,0,5,4,1,2,6,1,6,5,2,3,7,2,7,6,3,0,4,3,4,7);
    }
    const roof=new BufferGeometry();
    roof.setAttribute('position',new Float32BufferAttribute(vertices,3));
    roof.setIndex(triangles);
    const panels=roof.toNonIndexed();
    roof.dispose();
    panels.computeVertexNormals();
    return panels;
  },[width,depth,style.pitch,style.roof,low]);
  useEffect(() => () => face.dispose(),[face]);
  return <group>
    <mesh castShadow receiveShadow>
      <primitive attach="geometry" object={face}/>
      <meshStandardMaterial color={style.roofTone} roughness={.83} side={DoubleSide}/>
    </mesh>
    <Box at={[0,.025,0]} size={[width,.13,depth]} tone={style.trim}/>
  </group>;
}

function StyledHouseExterior({ style, level, highest }: { style: HouseStyle; level: Level; highest: boolean }) {
  const main=level.rooms.filter(room=>!openAir(room) && room.type!=='Garage');
  if (!main.length) return null;
  const x0=Math.min(...main.map(room=>room.x)), x1=Math.max(...main.map(room=>room.x+room.width));
  const z0=Math.min(...main.map(room=>room.z)), z1=Math.max(...main.map(room=>room.z+room.depth));
  const w=x1-x0, d=z1-z0, center=(x0+x1)/2, ground=level.elevation===0;
  const entry=main.filter(room=>room.z===z0).flatMap(room=>room.openings
    .filter(o=>o.kind==='door' && o.edge==='north').map(o=>room.x+o.offset+o.width/2)).at(0);
  const porchW=Math.min(w+.05,style.porch==='wide'?w*.87:2.65);
  const porchX=style.porch==='wide'?center:entry??center;
  return <>
    {style.slug === 'gallery-modern' && <>
      <Box at={[center,level.height-.05,z0-.29]} size={[w+.23,.34,.73]} tone="#29434b" finish="plaster"/>
      <Box at={[x0-.18,level.height/2,z0+.19]} size={[.42,level.height,.91]} tone="#ddd7c6" finish="stone"/>
      <Box at={[x1+.15,level.height/2,z0+.47]} size={[.34,level.height,.94]} tone="#a17652" finish="oak"/>
      {Array.from({length:8},(_,i) => <Box key={i} at={[x1+.17,level.height/2,z0+.09+i*.112]}
        size={[.39,level.height-.09,.035]} tone={i%2 ? '#a77854' : '#78533c'} metalness={.55}/>)}
      {Array.from({length:5},(_,i) => <mesh key={i} position={[x0+w*(i+1)/6,level.height-.23,z0-.39]}>
        <cylinderGeometry args={[.033,.033,.013,14]}/><meshStandardMaterial color="#fff0d5" emissive="#ffcb87" emissiveIntensity={1.25}/>
      </mesh>)}
    </>}
    {style === deccanStyle && ground && <group position={[x0,0,z0]}>
      <Box at={[w*.28,2.87,-.36]} size={[w*.58,.34,.97]} tone="#9e7048" finish="oak"/>
      <Box at={[w*.567,1.40,-.35]} size={[.28,2.82,.94]} tone="#9e7048" finish="oak"/>
      <Box at={[.03,1.40,-.33]} size={[.19,2.81,.90]} tone="#805537" finish="oak"/>
      <Box at={[w*.285,2.64,-.15]} size={[w*.54,.12,.52]} tone="#292c2c" metalness={.18}/>
      {[2.77,2.85,2.93].map(y => <Box key={y} at={[w*.28,y,-.846]}
        size={[w*.58,.012,.018]} tone="#68462f"/>)}
      <Box at={[w*.785,2.98,-.27]} size={[w*.44,.49,.77]} tone="#eee9df" finish="plaster"/>
      <Box at={[w-.14,1.38,-.12]} size={[.28,2.76,.38]} tone="#aaa296" finish="stone"/>
      <Box at={[w*.43,-.055,-.535]} size={[w*.26,.11,.66]} tone="#c1ae95" finish="stone"/>
      <Box at={[w*.43,-.014,-.36]} size={[w*.23,.08,.55]} tone="#a06d46" finish="oak"/>
      {[.13,.31,.48,.70,.87].map(u => <mesh key={u} position={[w*u,u<.58 ? 2.566 : 2.72,-.46]}>
        <cylinderGeometry args={[.043,.043,.016,14]}/>
        <meshStandardMaterial color="#fff1d2" emissive="#ffc88d" emissiveIntensity={1.2}/>
      </mesh>)}
    </group>}
    {style === walnutDuplexStyle && highest && <>
      <Box at={[x1-.13,level.height*.53,z0-.14]} size={[.28,level.height*1.16,.49]} tone="#8a6247" finish="oak"/>
      <Box at={[x1-1.33,level.height+.06,z0-.13]} size={[2.65,.22,.50]} tone="#8a6247" finish="oak"/>
      {Array.from({length:9},(_,i) => <Box key={i} at={[x1-.51+i*.051,level.height*.51,z0-.397]}
        size={[.024,level.height,.029]} tone={i%2 ? '#8d6449' : '#72513e'} finish="oak"/>)}
      <Box at={[x1-3.05,level.height,z0-.59]} size={[5.6,.24,1.31]} tone="#e5ddd0" finish="plaster"/>
      {[-1,0,1].map(i => <mesh key={i} position={[x1-3.05+i*1.55,level.height-.134,z0-.72]}>
        <cylinderGeometry args={[.035,.035,.014,16]}/><meshStandardMaterial color="#ffebc9" emissive="#ffc792" emissiveIntensity={2}/>
      </mesh>)}
    </>}
    {style === walnutDuplexStyle && ground && <Box at={[x1-.13,level.height*.53,z0-.14]}
      size={[.28,level.height*1.08,.49]} tone="#8a6247" finish="oak"/>}
    {highest && style.slug !== 'garden-modern' && <group position={[center,level.height+.045,(z0+z1)/2]}>
      <StyleRoof width={w+.65} depth={d+.69} style={style}/>
    </group>}
    {level.rooms.filter(room=>room.type==='Garage').map(room=><group key={room.id}
      position={[room.x+room.width/2,room.height+.04,room.z+room.depth/2]}>
      <StyleRoof width={room.width+.3} depth={room.depth+.44} style={style} low/>
    </group>)}
    {ground && style.porch!=='none' && <group position={[porchX,0,z0-.65]}>
      <Box at={[0,-.035,0]} size={[porchW,.16,1.46]} tone="#a6957d" finish="stone"/>
      <Box at={[0,2.46,0]} size={[porchW+.33,.17,1.54]} tone={style.trim}/>
      {[ -.42,.42 ].map(side=><group key={side} position={[porchW*side,0,-.57]}>
        <Box at={[0,1.22,0]} size={[.145,2.43,.145]} tone="#ddd0b8" finish="plaster"/>
        <Box at={[0,.28,0]} size={[.29,.49,.29]} tone="#9d9079" finish="stone"/>
        {style.detail==='braces' && <group position={[side*-.20,2.17,0]} rotation={[0,0,side*.67]}>
          <Box at={[0,0,0]} size={[.105,.55,.12]} tone={style.trim}/>
        </group>}
      </group>)}
      {style.detail==='braces' && <group position={[0,2.56,0]}>
        <StyleRoof width={porchW+.45} depth={1.66} style={style} low/>
      </group>}
    </group>}
    {highest && style.detail==='tower' && <group position={[x1-.72,level.height-.12,z0+1.05]}>
      <mesh position={[0,.23,0]} castShadow><cylinderGeometry args={[.88,.88,.65,8]}/>
        <meshStandardMaterial color={style.facade}/></mesh>
      <mesh position={[0,1.57,0]} castShadow><coneGeometry args={[1.0,2.28,8]}/>
        <meshStandardMaterial color={style.roofTone} roughness={.82}/></mesh>
    </group>}
    {highest && style.detail==='timber' && <group position={[center,level.height+.06,z0-.35]}>
      <Box at={[0,.58,0]} size={[.095,1.16,.064]} tone={style.trim}/>
      {[-1,1].map(side => <group key={side} position={[side*.57,.44,0]} rotation={[0,0,side*.60]}>
        <Box at={[0,0,0]} size={[.083,1.0,.065]} tone={style.trim}/>
      </group>)}
    </group>}
  </>;
}

function Floor({ level, project, mode, select, highest, dusk, reflectiveRoom, illuminatedRooms, toggleDoors, toggleStorage, furnished }: {
  level: Level; project: BuildingProject; mode: Mode; select: (id: string) => void; highest: boolean;
  dusk: boolean; furnished: boolean; reflectiveRoom?: string; illuminatedRooms: Set<string>; toggleDoors: (ids: string[]) => void;
  toggleStorage: (roomId: string, itemId: string) => void;
}) {
  const walls = useMemo(() => wallSegments(level.rooms), [level.rooms]);
  const stairHoles = project.design.stairs.filter(stair => stair.to === level.id);
  const outgoingStairs = project.design.stairs.filter(stair => stair.from === level.id);
  const style = findHouseStyle(project.info.preferences.style);
  const openingDesign = style === deccanStyle ? deccanOpeningDesign : siteDesigns[style?.slug ?? '']?.opening;
  const windowDesign = style === walnutDuplexStyle ? walnutWindowDesign : openingDesign;
  const exteriorDesign = projectSiteDesign(project);
  const ceilingThickness = style && modernHouseStyles.includes(style) ? .18 : .025;
  const front = Math.min(...level.rooms.filter(room => !openAir(room)).map(room => room.z));
  return <group position={[0, level.elevation, 0]}>
    {mode === 'orbit' && project.info.type === 'Apartment Building' && <ApartmentFacade level={level} project={project} highest={highest} dusk={dusk}/>}
    {style && mode !== 'dollhouse' && project.info.type !== 'Apartment Building' && <StyledHouseExterior style={style} level={level} highest={highest}/>}
    {level.rooms.map(room => {
      const slabs = roomSlabs(room,stairHoles);
      return <group key={room.id}>
        {slabs.map(({key,cx,cz,width,depth}) => <Box key={key} at={[cx,-0.09,cz]} size={[width,0.18,depth]}
            tone={color(room.floorMaterial, '#d4b491')} finish={materialFinish(room.floorMaterial,'stone')}
            onClick={() => select(room.id)}/>)}
        {room.id === reflectiveRoom && slabs.length === 1 && Math.abs(slabs[0].width-room.width) < .001 &&
          Math.abs(slabs[0].depth-room.depth) < .001 && ['polished-marble','deccan-tile'].includes(room.floorMaterial) &&
          <ReflectiveFloor room={room} select={() => select(room.id)}/>}
        {furnished && <group position={[room.x,0,room.z]}>{room.furniture.map(item => <Furniture key={item.id} item={item}
          toggleStorage={() => toggleStorage(room.id,item.id)}/>)}</group>}
        {mode !== 'dollhouse' && !openAir(room) && <>
          {furnished && <RoomLighting room={room} dusk={dusk} illuminate={illuminatedRooms.has(room.id)} royal={style === walnutDuplexStyle}/>}
          {highest && <Box at={[room.x+room.width/2,room.height+.12,room.z+room.depth/2]}
            size={[room.width+.10,.24,room.depth+.1]} tone={color(room.ceilingMaterial,'#d4c0a1')}
            finish={materialFinish(room.ceilingMaterial,'plaster')}/>}
          {!highest && roomSlabs(room,outgoingStairs).map(({key,cx,cz,width,depth}) => <Box key={key}
            at={[cx,room.height+ceilingThickness/2,cz]} size={[width,ceilingThickness,depth]} tone={color(room.ceilingMaterial,'#d4c0a1')}
            finish={materialFinish(room.ceilingMaterial,'plaster')}/>)}
          {room.z === front && room.wallMaterial === 'warm-limestone' && <Box
            at={[room.x+room.width/2,room.height+.08,room.z-.29]} size={[room.width+.1,.28,.85]}
            tone="#d4bb99" finish="tile"/>}
        </>}
        {room.type === 'Courtyard' && style?.slug === 'garden-modern' && <>
          {room.name.startsWith('Backyard') && <>
            <Box at={[room.x+room.width/2,.035,room.z+room.depth-.34]} size={[room.width-.48,.095,.61]}
              tone="#534634" finish="grass"/>
            {Array.from({length:17},(_,i)=><group key={i}
              position={[room.x+room.width*(i+1)/18,.079,room.z+room.depth-.34]} rotation={[0,i*2.399,0]}>
              <FurnishingDetails shape="plant" size={[.43+(i%4)*.055,.48+(i%5)*.108,.36+(i%3)*.067]}
                tone={['#6a7949','#647b55','#899858','#435a3a'][i%4]}/>
            </group>)}
          </>}
          {(room.name.startsWith('Backyard') ? [.14,.36,.66,.86] : [.18,.44,.72]).map((step,i) => <group key={step}
            position={[room.x+room.width*step,.016,room.z+room.depth*(i%2 ? .89 : .13)]}>
            <Box at={[0,.125,0]} size={[.075,.25,.075]} tone="#544a36" metalness={.55}/>
            <mesh position={[0,.245,-.011]}><boxGeometry args={[.062,.063,.073]}/>
              <meshStandardMaterial color="#fff0d3" emissive="#ffd08c" emissiveIntensity={dusk ? 3 : .33}/></mesh>
            {dusk && i<2 && <pointLight position={[0,.27,0]} color="#ffd7a4" intensity={5.6} distance={2.10}/>}
          </group>)}
        </>}
        {room.type === 'Courtyard' && style?.slug !== 'garden-modern' && !room.name.startsWith('Covered') && <>
          <Box at={[room.x+room.width*.33,.04,room.z+room.depth*.57]} size={[room.width*.64,.1,room.depth*.55]}
            tone="#60533a" finish="grass"/>
          <DetailedTree at={[room.x+room.width*.44,.08,room.z+room.depth*.54]} height={Math.min(4.7,room.width*1.8)}/>
          {Array.from({length:7},(_,i) => <group key={i} position={[room.x+room.width*(.14+i%3*.18),0,room.z+room.depth*(.31+i*.07)]}>
            <FurnishingDetails shape="plant" size={[.49,.48+i%3*.14,.49]} tone="#566d39"/>
          </group>)}
        </>}
        {room.type === 'Balcony' && style?.slug === 'gallery-modern' && terraceRailRuns(room,level.rooms).map(({alongX,fixed,start,end}) => {
          const length=end-start, mid=(start+end)/2, bays=Math.ceil(length/1.20);
          return <group key={`${alongX}:${fixed}:${start}`} position={alongX ? [mid,0,fixed] : [fixed,0,mid]}
            rotation={[0,alongX ? 0 : -Math.PI/2,0]}>
            <Box at={[0,1.055,0]} size={[length,.044,.062]} tone="#8f6d4e" metalness={.64}/>
            {Array.from({length:bays},(_,i) => {
              const panel=length/bays;
              return <group key={i} position={[(i+.5)*panel-length/2,0,0]}>
                <Box at={[0,.553,0]} size={[panel-.012,.958,.021]} tone="#c2ddd9" alpha={.18} metalness={.17}/>
                {panel>.34 && [-1,1].map(side => <group key={side} position={[side*panel*.21,.66,0]}
                  rotation={[0,0,side*.49]}><Box at={[0,0,0]} size={[.012,.45,.029]} tone="#ae8967" metalness={.65}/></group>)}
                {[-1,1].map(side => <Box key={side} at={[side*(panel/2-.042),.104,0]}
                  size={[.047,.183,.070]} tone="#795d44" metalness={.68}/>)}
              </group>;
            })}
          </group>;
        })}
        {room.type === 'Balcony' && style?.slug !== 'gallery-modern' && <>
          {(['north','east','south','west'] as const).filter(side => !room.walls.includes(side) &&
            !level.rooms.some(neighbor => neighbor !== room && !openAir(neighbor) &&
              (side === 'north' ? Math.abs(neighbor.z+neighbor.depth-room.z)<.01 && neighbor.x<room.x+room.width && neighbor.x+neighbor.width>room.x :
                side === 'south' ? Math.abs(room.z+room.depth-neighbor.z)<.01 && neighbor.x<room.x+room.width && neighbor.x+neighbor.width>room.x :
                side === 'east' ? Math.abs(room.x+room.width-neighbor.x)<.01 && neighbor.z<room.z+room.depth && neighbor.z+neighbor.depth>room.z :
                Math.abs(neighbor.x+neighbor.width-room.x)<.01 && neighbor.z<room.z+room.depth && neighbor.z+neighbor.depth>room.z)))
            .map(side => {
              const alongX = side === 'north' || side === 'south';
              const x = alongX ? room.x+room.width/2 : room.x+(side === 'east' ? room.width : 0);
              const z = alongX ? room.z+(side === 'south' ? room.depth : 0) : room.z+room.depth/2;
              const length = alongX ? room.width : room.depth;
              return <group key={side} position={[x,0,z]} rotation={[0,alongX ? 0 : Math.PI*.5,0]}>
                <Box at={[0,.49,0]} size={[length,.96,.024]} tone="#aec7c3" alpha={.24} metalness={.3}/>
                <Box at={[0,.99,0]} size={[length,.055,.062]} tone="#403c30"/>
                {[-1,0,1].map(i => <Box key={i} at={[i*(length/2-.025),.49,0]} size={[.04,.98,.065]} tone="#403c30"/>)}
              </group>;
            })}
        </>}
      </group>;
    })}
    {walls.map((wall, index) => {
      const cut = mode === 'dollhouse';
      const low = wall.low, high = cut ? Math.min(wall.high, 0.72) : wall.high;
      if (low >= high) return null;
      const mid = (wall.start+wall.end)/2, length = wall.end-wall.start, y = (low+high)/2;
      const garageDoor = style && wall.alongX && wall.doorIds.length && length > 2.45 &&
        level.rooms.some(room=>room.type==='Garage' && room.z===wall.fixed && mid>room.x && mid<room.x+room.width);
      if (garageDoor && !cut) return <group key={index} position={[mid,0,wall.fixed]}>
        {Array.from({length:7},(_,i)=><Box key={i} at={[0,(i+.5)*(high-low)/7,-.011]}
          size={[length,(high-low)/7-.009,.10]} tone={i===5 ? '#718487' : style.trim} metalness={.2}/>)}
      </group>;
      if (wall.doorIds.length && !cut && wall.low < .025 && wall.high > 1.6) return <ModernDoor
        key={index} at={wall.alongX ? [mid,low,wall.fixed] : [wall.fixed,low,mid]}
        width={length} height={high-low} swing={wall.alongX ? 0 : -Math.PI/2}
        open={wall.kind === 'gap'} design={openingDesign}
        exterior={wall.alongX && Math.abs(wall.fixed-front) < .01}
        toggle={() => toggleDoors(wall.doorIds)}/>;
      if (wall.kind === 'gap') return null;
      if (wall.kind === 'glass') {
        const frame = Math.min(style === walnutDuplexStyle ? .066 : .05, length*.22, (high-low)*.22);
        const glassHeight = high-low;
        const privacy = glassHeight < .85;
        const infill = windowInfill(exteriorDesign,{height:glassHeight,width:length});
        const gallery = style?.slug === 'gallery-modern';
        const pattern = gallery && !infill ? galleryWindowPattern(level.elevation,length) : undefined;
        const mullions = pattern?.bars ?? (length > 1.55 ? windowDesign?.bars ?? [0] : []);
        const frameTone = pattern?.frame ?? windowDesign?.trim ?? '#34352f';
        const transom = pattern ? pattern.transom : windowDesign?.crossbar;
        const infillRows = Math.max(3,Math.round(glassHeight/.104));
        const drapedRoom = !cut && !infill && level.rooms.find(room =>
          (style?.slug === 'gallery-modern' ? ['Living','Bedroom','Dining','Office','Kitchen','Utility'].includes(room.type) && glassHeight > .85 :
            style === walnutDuplexStyle ? !!walnutWindowTreatment(room.type,{height:glassHeight,width:length}) :
            length > 1.7 && glassHeight > 1.9 && ['Living','Bedroom','Dining'].includes(room.type) &&
            (room.wallMaterial === 'warm-limestone' || (style === deccanStyle && room.name === 'Master bedroom'))) &&
          (wall.alongX ? mid >= room.x && mid <= room.x+room.width &&
            (Math.abs(wall.fixed-room.z)<.01 || Math.abs(wall.fixed-room.z-room.depth)<.01) :
            mid >= room.z && mid <= room.z+room.depth &&
            (Math.abs(wall.fixed-room.x)<.01 || Math.abs(wall.fixed-room.x-room.width)<.01)));
        const curtainSide = drapedRoom ? (wall.alongX ? Math.sign(drapedRoom.z+drapedRoom.depth/2-wall.fixed)
          : -Math.sign(drapedRoom.x+drapedRoom.width/2-wall.fixed)) : 1;
        const walnutTreatment = gallery && drapedRoom ? (['Kitchen','Utility'].includes(drapedRoom.type) ? 'shade' : 'drapes') : style === walnutDuplexStyle && drapedRoom ?
          walnutWindowTreatment(drapedRoom.type,{height:glassHeight,width:length}) : null;
        const drapeTop = drapedRoom ? drapedRoom.height-.17 : high;
        return <group key={index} position={wall.alongX ? [mid,y,wall.fixed] : [wall.fixed,y,mid]}
          rotation={[0,wall.alongX ? 0 : -Math.PI/2,0]}>
          {infill ? Array.from({length:infillRows},(_,i) => {
            const step = glassHeight/infillRows;
            const solid = exteriorDesign.fence === 'breeze' || exteriorDesign.fence === 'stone';
            return <group key={i} position={[0,(i+.5)*step-glassHeight/2,0]} rotation={[solid ? 0 : .45,0,0]}>
              <Box at={[0,0,0]} size={[length,step*(solid ? .46 : .28),solid ? .14 : .094]}
                tone={solid ? exteriorDesign.wall : exteriorDesign.infill}
                finish={solid ? 'stone' : exteriorDesign.fence === 'timber' ? 'oak' : undefined}/>
              {solid && [-.26,0,.26].map(x => <Box key={x} at={[(x+(i%2-.5)*.11)*length,0,0]}
                size={[.056,step,.14]} tone={exteriorDesign.wall} finish="stone"/>)}
            </group>;
          }) : <Box at={[0,0,0]} size={[length,glassHeight,0.025]}
            tone={pattern ? '#c6dedc' : windowDesign ? privacy ? windowDesign.privacy : windowDesign.glass : '#a6bfc7'}
            alpha={pattern ? .18 : privacy && windowDesign ? .75 : .26}
            metalness={pattern ? .21 : privacy && windowDesign ? .18 : .55}/>}
          {[-(length-frame)/2,...mullions.map(axis => axis*length/2),(length-frame)/2].map(axis =>
            <Box key={axis} at={[axis,0,0]} size={[frame,glassHeight,0.09]} tone={frameTone} metalness={0.45}/>)}
          {[-1,1].map(side => <Box key={side} at={[0,side*(high-low-frame)/2,0]} size={[length,frame,0.09]}
            tone={frameTone} metalness={0.45}/>)}
          {!cut && !privacy && transom !== undefined && <Box
            at={[0,transom*glassHeight/2,0]} size={[length,frame,.072]} tone={frameTone} metalness={.45}/>}
          {!cut && style === walnutDuplexStyle && <Box at={[0,-glassHeight/2-.025,0]} size={[length+.12,.055,.21]}
            tone="#c6b39c" finish="stone"/>}
          {walnutTreatment === 'drapes' && <>
            <Box at={[0,drapeTop-y+.025,curtainSide*.19]} size={[length+.13,.031,.035]} tone="#b99463" metalness={.68}/>
            {[-1,1].map(side => <group key={side}>
              {!gallery && <Curtain at={[side*length*.24,(drapeTop+.12)/2-y,curtainSide*.125]} width={length*.49}
                height={drapeTop-.12} tone="#f2e4ce" opacity={.26}/>}
              <Curtain at={[side*length*.405,(drapeTop+.075)/2-y,curtainSide*.21]} width={length*.21}
                height={drapeTop-.075} tone={drapedRoom && drapedRoom.type === 'Bedroom' ? '#5f5650' : '#92745e'}/>
              {gallery && <Box at={[side*length*.405,drapeTop*.46-y,curtainSide*.249]}
                size={[length*.19,.027,.025]} tone="#b58a55" metalness={.37}/>}
            </group>)}
          </>}
          {walnutTreatment === 'shade' && [0,1,2,3].map(row => <Box key={row}
            at={[0,glassHeight/2-(row+.5)*.082,curtainSide*.10]} size={[length-.085,.08,.032]}
            tone={row%2 ? '#c5ad92' : '#d5bd9e'} finish="fabric"/>)}
          {drapedRoom && !walnutTreatment && [-1,1].map(side => <Curtain key={side} at={[side*length*.393,-.025,curtainSide*.145]}
            width={Math.min(.55,length*.205)} height={style === deccanStyle ? glassHeight+1.02 : glassHeight-.055}/>)}
          {style?.detail==='shutters' && wall.alongX && Math.abs(wall.fixed-front)<.01 && !cut &&
            [-1,1].map(side=><Box key={side} at={[side*(length/2+.145),0,-.085]}
              size={[.24,high-low,.044]} tone={style.trim} finish="oak"/>)}
        </group>;
      }
      const facade = wall.alongX && Math.abs(wall.fixed-front)<.01 && wall.material === 'warm-limestone';
      const slats = facade && wall.kind === 'wall' && low === 0 && high >= 2.5 && length >= .6 &&
        mid > (project.info.width*.29) && mid < project.info.width*.64;
      return <group key={index}><Box at={wall.alongX ? [mid,y,wall.fixed] : [wall.fixed,y,mid]}
        size={wall.alongX ? [length,high-low,0.14] : [0.14,high-low,length]}
        tone={wall.kind === 'door' ? '#ac815f' : style && wall.material === 'limewash' ? style.facade : color(wall.material, '#eee8db')}
        finish={wall.kind === 'door' ? 'oak' : materialFinish(wall.material,'plaster')}/>
        {slats && Array.from({length:Math.floor(length/.125)}, (_,i) =>
          <Box key={i} at={[wall.start+.07+i*.125,y,wall.fixed-.106]} size={[.056,high-low,.105]}
            tone={i%3 === 0 ? '#67452f' : '#795339'} finish="oak"/>)}
      </group>;
    })}
    {outgoingStairs.map(stair => {
      const to = project.design.floors.find(floor => floor.id === stair.to)!;
      return <ModernStaircase key={stair.id} stair={stair} rise={to.elevation-level.elevation} cutaway={mode === 'dollhouse'} dusk={dusk}/>;
    })}
  </group>;
}
function roomView(room: Room, elevation: number): { position: Vec; target: Vec } {
  const walnutTV = room.furniture.find(item => item.catalogId === 'walnut-hall-tv' || item.catalogId === 'walnut-bedroom-tv');
  if (walnutTV) {
    const angle = walnutTV.rotation*Math.PI/180;
    const dx = Math.sin(angle), dz = -Math.cos(angle);
    for (const distance of [2.75,2.25,1.75,1.3]) for (const offset of [.85,-.85,.35,-.35,0]) {
      const x=walnutTV.x+distance*dx-offset*dz, z=walnutTV.z+distance*dz+offset*dx;
      if (x<.30 || z<.30 || x>room.width-.30 || z>room.depth-.30 || occupied(room,x,z,.24)) continue;
      return {position:[room.x+x,elevation+1.62,room.z+z],target:[room.x+walnutTV.x,elevation+1.57,room.z+walnutTV.z]};
    }
  }
  const mediaRoom = room.furniture.some(item => item.catalogId.startsWith('living-oled') ||
    item.catalogId === 'walnut-hall-tv' || item.catalogId.includes('-studio-screen'));
  const staircaseRoom = room.name === 'Entry & stairs';
  const candidates = staircaseRoom ? [[.57,.16],[.61,.27],[.7,.35]] : mediaRoom ? [[.86,.16],[.88,.24],[.82,.26]] : room.type === 'Living' ? [[.83,.67],[.86,.83],[.85,.24],[.6,.13],[.16,.45]]
    : [[.87,.17],[.15,.17],[.87,.84],[.15,.84],[.55,.5]];
  const [x,z] = candidates.find(([a,b]) => !occupied(room,room.width*a,room.depth*b,.24)) ?? [.5,.5];
  return {
    position: [room.x+room.width*x,elevation+1.62,room.z+room.depth*z],
    target: staircaseRoom ? [room.x+room.width*.17,elevation+1.38,room.z+room.depth*.50]
      : [room.x+room.width*(mediaRoom ? .48 : .35),elevation+1.21,room.z+room.depth*(mediaRoom ? .69 : room.type === 'Living' ? .38 : .53)],
  };
}
function Walk({ level, project, room, movement, outside, site, drivewayOpen, walkOpen, bikeOpen }: {
  level: Level; project: BuildingProject; room?: Room; movement: { current: string | null }; outside: boolean;
  site: ReturnType<typeof arrivalLayout>; drivewayOpen: boolean; walkOpen: boolean; bikeOpen: boolean;
}) {
  const camera = useThree(state => state.camera);
  const keys = useRef(new Set<string>());
  const current = useRef(level);
  const obstacles = useMemo(() => new Map(project.design.floors.map(floor => [floor.id, wallSegments(floor.rooms)])), [project]);
  useEffect(() => {
    current.current = level;
    const spawn = room ?? level.rooms[0];
    if (outside && site) {
      const x=(site.pedestrian.start+site.pedestrian.end)/2;
      camera.position.set(x,1.62,-1.85);
      camera.lookAt(x,1.55,2.1);
    } else if (spawn) {
      const { position, target } = roomView(spawn,level.elevation);
      camera.position.set(...position);
      camera.lookAt(...target);
    } else {
      camera.position.set(project.info.width/2,level.elevation+1.64,project.info.depth/2);
      camera.lookAt(camera.position.x,camera.position.y,camera.position.z+1);
    }
  }, [camera, level, project.info.width, project.info.depth, room, outside, site?.pedestrian.start, site?.pedestrian.end]);
  useEffect(() => {
    const down = (event: KeyboardEvent) => {
      if (!document.pointerLockElement) return;
      keys.current.add(event.key.toLowerCase());
    };
    const up = (event: KeyboardEvent) => keys.current.delete(event.key.toLowerCase());
    const clear = () => keys.current.clear();
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    document.addEventListener('pointerlockchange', clear);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      document.removeEventListener('pointerlockchange', clear);
    };
  }, []);
  const direction = useMemo(() => new Vector3(), []);
  useFrame((_, delta) => {
    if (!movement.current && (!document.pointerLockElement || !keys.current.size)) return;
    const has = (a: string, b: string) => Number(movement.current === a ||
      (!!document.pointerLockElement && (keys.current.has(a) || keys.current.has(b))));
    const turn = has('q','q') - has('e','e');
    if (turn) camera.rotateY(turn * Math.min(delta,.035) * 1.55);
    const forward = has('w','arrowup') - has('s','arrowdown');
    const across = has('d','arrowright') - has('a','arrowleft');
    camera.getWorldDirection(direction);
    direction.y = 0; direction.normalize();
    const speed = Math.min(delta, 0.03)*2.7;
    const stairs = project.design.stairs;
    const stairAt = (x: number, z: number) => stairs.find(stair => x >= stair.x && x <= stair.x+stair.width && z >= stair.z && z <= stair.z+stair.depth &&
      (stair.from === current.current.id || stair.to === current.current.id));
    const allows = (x: number, z: number) => {
      const street = site && current.current.id === project.design.floors[0].id;
      const edge = street ? .38 : .16;
      if (x < edge || z < (street ? -2.7 : .16) || x > project.info.width-edge || z > project.info.depth-edge) return false;
      if (street && Math.abs(z-.13) < .24) {
        const inGate = (gate: {start:number;end:number}) => x > gate.start+.18 && x < gate.end-.18;
        if (!(walkOpen && inGate(site.pedestrian)) && !(site.hasParking && drivewayOpen && inGate(site.driveway)) &&
          !(site.hasParking && bikeOpen && inGate(site.twoWheelerGate))) return false;
      }
      if (current.current.elevation > 0 && !stairAt(x,z) && !current.current.rooms.some(r => x>=r.x && x<=r.x+r.width && z>=r.z && z<=r.z+r.depth)) return false;
      const walls = obstacles.get(current.current.id) ?? [];
      if (walls.some(wall => {
        if (wall.kind === 'gap' || wall.high <= 0.3 || wall.low >= 1.8) return false;
        const a = wall.alongX ? x : z, b = wall.alongX ? z : x;
        return Math.abs(b-wall.fixed) < 0.24 && a > wall.start-0.17 && a < wall.end+0.17;
      })) return false;
      return !current.current.rooms.some(room => occupied(room,x-room.x,z-room.z,.17));
    };
    const x = camera.position.x + (direction.x*forward-direction.z*across)*speed;
    const z = camera.position.z + (direction.z*forward+direction.x*across)*speed;
    if (allows(x,camera.position.z)) camera.position.x = x;
    if (allows(camera.position.x,z)) camera.position.z = z;
    const stair = stairAt(camera.position.x,camera.position.z);
    if (stair) {
      const bottom = project.design.floors.find(floor => floor.id === stair.from)!;
      const top = project.design.floors.find(floor => floor.id === stair.to)!;
      const progress = (camera.position.z-stair.z)/stair.depth;
      camera.position.y = bottom.elevation+(top.elevation-bottom.elevation)*progress+1.64;
      current.current = progress >= 0.94 ? top : progress <= 0.06 ? bottom : current.current;
    } else camera.position.y = current.current.elevation+1.64;
  });
  return <PointerLockControls selector="#walk-enter"/>;
}
function Tour({ cameraPath, playing, speed, index, setIndex }: {
  cameraPath: Design['camera']; playing: boolean; speed: number; index: number; setIndex: (index: number) => void;
}) {
  const timer = useRef(0);
  const p = useMemo(() => new Vector3(), []), target = useMemo(() => new Vector3(), []);
  useEffect(() => { timer.current = 0; }, [index]);
  useFrame(({ camera }, delta) => {
    const stop = cameraPath[index];
    if (!stop) return;
    const fraction = Math.min(1, timer.current / 3.4);
    p.fromArray(stop.position);
    target.fromArray(stop.target);
    camera.position.copy(p).lerp(target, fraction * 0.09);
    camera.lookAt(target);
    if (!playing) return;
    timer.current += delta * speed;
    if (timer.current > 3.4 && index < cameraPath.length-1) setIndex(index+1);
  });
  return null;
}

function capture(canvas: HTMLCanvasElement) {
  const mimeType = window.MediaRecorder && ['video/webm;codecs=vp8', 'video/webm'].find(type => MediaRecorder.isTypeSupported(type));
  if (!canvas.captureStream || !mimeType)
    throw new Error('This browser does not support WebM canvas recording.');
  const stream = canvas.captureStream(30);
  try {
    return { stream, recorder: new MediaRecorder(stream, { mimeType }) };
  } catch (error) {
    stream.getTracks().forEach(track => track.stop());
    throw error;
  }
}
function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 30000);
}
function OrbitView({ center: [x,y,z], span, cutaway, facade, parkingOverview }: { center: Vec; span: number; cutaway: boolean; facade?: boolean; parkingOverview?: boolean }) {
  const camera = useThree(state => state.camera);
  useEffect(() => {
    camera.position.set(x+span*(facade ? .36 : cutaway ? .93 : .63),
      facade ? 2.38 : cutaway ? y+span*.91 : Math.max(1.85,y+span*(parkingOverview ? .18 : .08)), z-span*(facade ? 1.36 : 1.20));
    camera.lookAt(x,y,z);
  }, [camera,x,y,z,span,cutaway,facade,parkingOverview]);
  return <OrbitControls makeDefault target={[x,y,z]} maxPolarAngle={Math.PI*0.49}/>;
}
function apartmentPalette(project: BuildingProject) {
  if (project.info.preferences.style === 'Mid-century modern') {
    return { shell: '#a75943', frame: '#4b3832', trim: '#b97a52', soffit: '#e0b18c', planting: '#556847', finish: 'tile' as const };
  }
  if (project.info.preferences.style === 'Contemporary') {
    return { shell: '#777f77', frame: '#263c37', trim: '#a58c67', soffit: '#cabba3', planting: '#426353', finish: 'stone' as const };
  }
  return { shell: '#e0d8c6', frame: '#4e5149', trim: '#a77b51', soffit: '#efe5d1', planting: '#596945', finish: 'plaster' as const };
}

function ApartmentFacade({ level, project, highest, dusk }: {
  level: Level; project: BuildingProject; highest: boolean; dusk: boolean;
}) {
  const { shell, frame, trim, soffit, planting, finish } = apartmentPalette(project);
  const rooms = level.rooms.filter(room => !openAir(room));
  if (!rooms.length) return null;
  const front = Math.min(...rooms.map(room => room.z));
  const facing = rooms.filter(room => Math.abs(room.z - front) < .01);
  const left = Math.min(...facing.map(room => room.x));
  const right = Math.max(...facing.map(room => room.x + room.width));
  return <>
    {facing.map(room => <group key={room.id} position={[room.x,0,front]}>
      <Box at={[room.width / 2, level.height - .04, -.12]} size={[room.width, .25, .37]} tone={shell} finish={finish}/>
      <Box at={[room.width / 2, .12, -.12]} size={[room.width, .23, .33]} tone={frame}/>
      {[.12, room.width - .12].map(x =>
        <Box key={x} at={[x, level.height / 2, -.18]} size={[.2, level.height, .35]} tone={trim} finish="oak"/>)}
      {room.openings.every(opening => opening.edge !== 'north') && (() => {
        const bays = Math.max(2, Math.ceil(room.width / 2.55));
        const bayWidth = room.width / bays;
        return Array.from({ length: bays }, (_, i) => {
          const x = (i + .5) * bayWidth;
          const glazed = room.width > 8 && i % 4 !== 0;
          return glazed ? <group key={i} position={[x,1.61,-.18]}>
            <Box at={[0,0,0]} size={[bayWidth - .2,1.69,.12]} tone={frame} metalness={.35}/>
            <mesh position={[0,0,-.065]}>
              <boxGeometry args={[bayWidth - .35,1.49,.04]}/>
              <meshStandardMaterial color={dusk && i % 3 !== 0 ? '#766449' : '#375051'}
                roughness={.24} metalness={.44} emissive="#ca9a5d" emissiveIntensity={dusk && i % 3 !== 0 ? .42 : 0}/>
            </mesh>
            <Box at={[0,0,-.094]} size={[.065,1.55,.055]} tone={frame}/>
          </group> : <group key={i} position={[x,0,-.24]}>
            {[-.31,0,.31].map(offset => <Box key={offset} at={[offset * bayWidth,1.48,0]}
              size={[.075,2.38,.18]} tone={trim} finish="oak"/>)}
          </group>;
        });
      })()}
    </group>)}
    {highest && <Box at={[(left + right) / 2, level.height + .21, front - .12]}
      size={[right - left + .5, .36, .72]} tone={frame} metalness={.25}/>}
    {level.rooms.filter(room => room.type === 'Balcony').map(room => <group key={room.id}>
      <Box at={[room.x + room.width / 2, .01, room.z + room.depth / 2]} size={[room.width + .14, .18, room.depth + .14]}
        tone={soffit} finish="stone"/>
      {[.22, room.width - .62].map(x => <group key={x} position={[room.x + x, .08, room.z + room.depth / 2]}>
        <Box at={[0,.19,0]} size={[.46,.38,.37]} tone={frame}/>
        <Box at={[0,.43,0]} size={[.41,.22,.32]} tone={planting}/>
      </group>)}
    </group>)}
    {level === project.design.floors[0] && <group position={[(left + right) / 2,0,front - .95]}>
      <Box at={[0,2.63,0]} size={[4.8,.22,2]} tone={frame} metalness={.18}/>
      <Box at={[0,2.49,0]} size={[4.62,.07,1.85]} tone={soffit} finish="oak"/>
      {[-2.05,2.05].map(x => <Box key={x} at={[x,1.24,-.73]} size={[.17,2.48,.17]} tone={trim} finish="oak"/>)}
      {[-1.4,0,1.4].map(x => <mesh key={x} position={[x,2.447,-.36]}>
        <boxGeometry args={[.09,.02,.09]}/>
        <meshStandardMaterial color="#fff0cf" emissive="#ffc488" emissiveIntensity={dusk ? 3 : .35}/>
      </mesh>)}
    </group>}
  </>;
}
const apartmentParkingHeight = 3.2;

function apartmentParking(project: BuildingProject) {
  const units = [...new Set(project.design.floors.flatMap(level => level.rooms.flatMap(room => {
    const match = /^Unit (\d+[A-Z]+) · /.exec(room.name);
    return match ? [match[1]] : [];
  })))];
  const rooms = project.design.floors[0].rooms;
  const left = Math.min(...rooms.map(room => room.x));
  const right = Math.max(...rooms.map(room => room.x + room.width));
  const front = Math.min(...rooms.map(room => room.z));
  const back = Math.max(...rooms.map(room => room.z + room.depth));
  const columns = Math.max(1, Math.floor((right - left - 2.6) / 3.05));
  return { units, columns, left, right, front, back, apron: 7 };
}

const parkingBay = (parking: ReturnType<typeof apartmentParking>, index: number) => ({
  x: parking.left + 1.15 + (index % parking.columns) * 3.05,
  z: parking.front + 1.05 + Math.floor(index / parking.columns) * 6.25,
});

function ParkingWheel({ at, radius, width }: { at: Vec; radius: number; width: number }) {
  return <group position={at}>
    <mesh rotation={[0,Math.PI / 2,0]}>
      <torusGeometry args={[radius - width / 2, width / 2, 10, 24]}/>
      <meshStandardMaterial color="#232426" roughness={.92}/>
    </mesh>
    <mesh rotation={[0,0,Math.PI / 2]}>
      <cylinderGeometry args={[radius * .55, radius * .55, width * .42, 12]}/>
      <meshStandardMaterial color="#73767b" metalness={.66} roughness={.31}/>
    </mesh>
    {[0,Math.PI / 3,2 * Math.PI / 3].map(angle => <mesh key={angle} rotation={[angle,0,0]}>
      <boxGeometry args={[.018,.027,2*(radius-width*.65)]}/>
      <meshStandardMaterial color="#777b80" metalness={.65} roughness={.42}/>
    </mesh>)}
  </group>;
}

function ParkedMotorbike({ paint }: { paint: string }) {
  return <>
    {[-.71,.71].map(z => <ParkingWheel key={z} at={[0,.28,z]} radius={.28} width={.092}/>)}
    <Box at={[0,.46,.08]} size={[.24,.31,.35]} tone="#74777b" metalness={.55}/>
    <Box at={[0,.53,-.37]} size={[.32,.15,.74]} tone="#24282a" metalness={.35}/>
    <RoundedBox args={[.32,.29,.62]} radius={.11} smoothness={3} position={[0,.69,.12]}>
      <meshStandardMaterial color={paint} metalness={.56} roughness={.28}/>
    </RoundedBox>
    <RoundedBox args={[.29,.1,.62]} radius={.043} smoothness={3} position={[0,.72,-.44]}>
      <meshStandardMaterial color="#252323" roughness={.88}/>
    </RoundedBox>
    <RoundedBox args={[.17,.095,.43]} radius={.043} smoothness={3} position={[0,.55,.73]}>
      <meshStandardMaterial color={paint} metalness={.44} roughness={.31}/>
    </RoundedBox>
    <Box at={[0,.76,-.5]} size={[.30,.017,.044]} tone="#bbb4a1"/>
    <Box at={[0,.65,-.933]} size={[.13,.049,.018]} tone="#d9ddcf"/>
    <Box at={[0,.58,-.78]} size={[.25,.10,.22]} tone={paint} metalness={.4}/>
    <Box at={[0,.6,-.895]} size={[.15,.045,.028]} tone="#941e23"/>
    {[-1,1].map(side => <group key={side}>
      <mesh position={[side*.072,.55,.64]} rotation={[-.26,0,0]}>
        <cylinderGeometry args={[.022,.022,.55,9]}/>
        <meshStandardMaterial color="#a4a8a8" metalness={.8}/>
      </mesh>
      <Box at={[side*.17,.81,.52]} size={[.31,.038,.037]} tone="#242729"/>
      <Box at={[side*.26,1.02,.5]} size={[.105,.061,.035]} tone="#4d5557" metalness={.7}/>
    </group>)}
    <Box at={[.16,.30,-.46]} size={[.061,.07,.67]} tone="#919698" metalness={.8}/>
    <Box at={[0,.68,.72]} size={[.18,.135,.105]} tone="#e5ddc4" metalness={.22}/>
  </>;
}

function ParkedRickshaw({ paint }: { paint: string }) {
  return <>
    <ParkingWheel at={[0,.28,.93]} radius={.28} width={.12}/>
    {[-.51,.51].map(x => <ParkingWheel key={x} at={[x,.28,-.77]} radius={.28} width={.12}/>)}
    <RoundedBox args={[1.22,.53,1.6]} radius={.11} smoothness={3} position={[0,.43,-.39]}>
      <meshStandardMaterial color={paint} metalness={.4} roughness={.33}/>
    </RoundedBox>
    <RoundedBox args={[.72,.43,.78]} radius={.13} smoothness={3} position={[0,.57,.71]}>
      <meshStandardMaterial color={paint} metalness={.4} roughness={.33}/>
    </RoundedBox>
    <RoundedBox args={[1.23,.13,1.79]} radius={.055} smoothness={3} position={[0,1.59,-.26]}>
      <meshStandardMaterial color="#242b29" roughness={.84}/>
    </RoundedBox>
    {[-.54,.54].map(x => <group key={x}>
      <Box at={[x,1.11,.48]} size={[.048,.96,.048]} tone="#26302c"/>
      <Box at={[x,1.11,-1.02]} size={[.048,.96,.048]} tone="#26302c"/>
      <Box at={[x,.72,-1.20]} size={[.13,.075,.032]} tone="#a22b21"/>
    </group>)}
    <Box at={[0,1.18,.52]} size={[1.07,.64,.045]} tone="#74a0a4" alpha={.66} metalness={.28}/>
    <Box at={[0,.9,.53]} size={[1.12,.076,.076]} tone="#e3b846"/>
    <Box at={[0,1.47,.52]} size={[1.12,.08,.076]} tone="#e3b846"/>
    <Box at={[0,.77,-.65]} size={[.95,.13,.41]} tone="#242526"/>
    <Box at={[0,.93,-.83]} size={[.95,.31,.09]} tone="#2b2828"/>
    <Box at={[0,.63,1.105]} size={[.18,.12,.046]} tone="#fff1c4" metalness={.26}/>
    <Box at={[0,.47,-1.208]} size={[.25,.07,.024]} tone="#dfbd50"/>
  </>;
}
function ParkedCar({ paint, crossover }: { paint: string; crossover: boolean }) {
  const roof = crossover ? 1.54 : 1.33;
  return <>
    {[-.78,.78].flatMap(x => [-1.27,1.27].map(z =>
      <ParkingWheel key={x + ':' + z} at={[x,.34,z]} radius={.34} width={.175}/>))}
    <RoundedBox args={[1.75,.54,4.12]} radius={.18} smoothness={3} position={[0,.58,0]}>
      <meshStandardMaterial color={paint} metalness={.7} roughness={.26}/>
    </RoundedBox>
    <RoundedBox args={[1.62,.33,1.16]} radius={.12} smoothness={3} position={[0,.78,1.41]}>
      <meshStandardMaterial color={paint} metalness={.65} roughness={.24}/>
    </RoundedBox>
    <RoundedBox args={[1.52,roof-.69,2.25]} radius={.16} smoothness={3} position={[0,(roof+.69)/2,-.19]}>
      <meshStandardMaterial color={paint} metalness={.52} roughness={.34}/>
    </RoundedBox>
    {[-1,1].map(side => <group key={side}>
      {[-.76,.16].map(z => <Box key={z} at={[side*.765,roof-.25,z]} size={[.034,.32,.76]} tone="#294146" metalness={.65}/>)}
      <Box at={[side*.91,1.01,.61]} size={[.21,.105,.17]} tone={paint} metalness={.58}/>
      {[-.44,.37].map(z => <Box key={z} at={[side*.883,.773,z]} size={[.026,.034,.15]} tone="#aeb1ad" metalness={.75}/>)}
      <Box at={[side*.57,.67,2.033]} size={[.41,.115,.065]} tone="#fcf3d9" metalness={.28}/>
      <Box at={[side*.58,.68,-2.034]} size={[.39,.10,.067]} tone="#ad252d" metalness={.23}/>
    </group>)}
    <Box at={[0,roof-.28,.944]} size={[1.32,.36,.041]} tone="#294146" metalness={.67}/>
    <Box at={[0,roof-.28,-1.32]} size={[1.32,.32,.042]} tone="#314247" metalness={.62}/>
    <Box at={[0,.47,2.063]} size={[.89,.14,.055]} tone="#262d2c"/>
    <Box at={[0,.43,-2.066]} size={[1.15,.13,.057]} tone="#292d2b"/>
    <Box at={[0,.56,-2.103]} size={[.28,.084,.026]} tone="#d8d8c7"/>
  </>;
}
function ApartmentArrival({ width, siteDepth, parking, dusk, focused, overview, parkingLights, palette, vehicleOpen, pedestrianOpen, toggleVehicle, togglePedestrian }: {
  width: number; siteDepth: number; parking: ReturnType<typeof apartmentParking>; dusk: boolean; focused: boolean; overview: boolean; parkingLights: boolean; palette: ReturnType<typeof apartmentPalette>;
  vehicleOpen: boolean; pedestrianOpen: boolean; toggleVehicle: () => void; togglePedestrian: () => void;
}) {
  const { apron, columns, units, left, right, front, back } = parking;
  const frontWallHeight = overview ? .55 : 1.86;
  const occupiedBays = units.map((unit, index) => ({ unit, index })).filter(({ index }) =>
    index % columns === 1 || index % columns === Math.max(2, columns - 2) || index === 0);
  const depth = siteDepth + apron;
  const vehicle = { start: width / 2 - 3, end: width / 2 + 3 };
  const pedestrian = { start: width - 4, end: width - 2 };
  const carBays = useMemo(() => [3.65,9.05], []);
  const pavement = useMemo(() => {
    const board = document.createElement('canvas');
    board.width = 2048;
    board.height = Math.min(4096, Math.round(2048 * depth / width));
    const context = board.getContext('2d');
    const map = new CanvasTexture(board);
    map.colorSpace = SRGBColorSpace;
    map.anisotropy = 8;
    if (!context) return map;
    context.scale(board.width / width, board.height / depth);
    context.fillStyle = '#414848';
    context.fillRect(0, 0, width, depth);
    context.fillStyle = '#b9a78c';
    context.fillRect(width - 2.15, 0, 1.55, depth);
    context.font = 'bold .27px sans-serif';
    context.fillStyle = '#1c2622';
    context.save();
    context.translate(width - 1.25, 2);
    context.rotate(-Math.PI / 2);
    context.fillText('ENTRY WALK', 0, 0);
    context.restore();
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    for (const [index, x] of carBays.entries()) {
      context.fillStyle = '#535b57';
      context.strokeStyle = '#e8dab7';
      context.lineWidth = .045;
      context.fillRect(x - 2.45, apron - 4.95, 4.9, 2.6);
      context.strokeRect(x - 2.45, apron - 4.95, 4.9, 2.6);
      context.fillStyle = '#fff4d6';
      context.font = 'bold .31px sans-serif';
      context.fillText('CAR ' + (index + 1), x, apron - 4.72);
    }
    for (const [index, unit] of units.entries()) {
      const { x, z: siteZ } = parkingBay(parking, index);
      const z = apron + siteZ;
      for (const [offset, bayWidth, type, tone] of [
        [0, 1.12, '2W', '#193e43'], [1.12, 1.82, '3W', '#493b28'],
      ] as const) {
        context.fillStyle = tone;
        context.strokeStyle = '#fcf1d4';
        context.lineWidth = .045;
        context.fillRect(x + offset, z, bayWidth, 3.05);
        context.strokeRect(x + offset, z, bayWidth, 3.05);
        context.fillStyle = '#fff7e8';
        context.font = 'bold .34px sans-serif';
        context.fillText(unit + ' ' + type, x + offset + bayWidth / 2, z + .32);
      }
    }
    return map;
  }, [apron, carBays, depth, parking, units, width]);
  useEffect(() => () => pavement.dispose(), [pavement]);
  return <>
    <mesh position={[width / 2, -.075, (siteDepth - apron) / 2]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
      <planeGeometry args={[width, depth]}/>
      <meshStandardMaterial map={pavement} roughness={.92}/>
    </mesh>
    <Box at={[width / 2, -.10, -apron - 2]} size={[width + 5, .12, 4]} tone="#353a3c" finish="stone"/>
    {[[0, vehicle.start], [vehicle.end, pedestrian.start], [pedestrian.end, width]].map(([start, end]) =>
      <Box key={start} at={[(start + end) / 2, frontWallHeight / 2, -apron]} size={[end - start, frontWallHeight, .23]} tone={palette.shell} finish={palette.finish}/>)}
    {[0, width].map(x => <Box key={x} at={[x, .93, (siteDepth - apron) / 2]}
      size={[.22, 1.86, siteDepth + apron]} tone={palette.shell} finish={palette.finish}/>)}
    <Box at={[width / 2, .93, siteDepth]} size={[width, 1.86, .23]} tone={palette.shell} finish={palette.finish}/>
    {!focused && <Box at={[(left + right) / 2, apartmentParkingHeight - .22, (front + back) / 2]}
      size={[right - left, .28, back - front]} tone={palette.soffit} finish="stone"/>}
    {[left + .27, right - .27].flatMap(x => Array.from({length: 5}, (_, i) => {
      const z = front + .4 + (back - front - .8) * i / 4;
      return <group key={x + ':' + i} position={[x,0,z]}>
        <Box at={[0,apartmentParkingHeight / 2,0]} size={[.42,apartmentParkingHeight,.42]}
          tone={palette.shell} finish={palette.finish}/>
        <Box at={[0,.28,0]} size={[.46,.56,.46]} tone={palette.frame}/>
      </group>;
    }))}
    {[left + (right-left)*.27,left + (right-left)*.73].flatMap(x =>
      [front + 2, (front + back) / 2, back - 2].map(z => <group key={x+':'+z} position={[x,2.82,z]}>
        {!focused && <mesh><boxGeometry args={[2.5,.075,.18]}/>
          <meshStandardMaterial color={parkingLights ? '#fff1d5' : '#8d8c84'} emissive="#ffd59b"
            emissiveIntensity={parkingLights ? 2.7 : 0}/>
        </mesh>}
        {parkingLights && <pointLight position={[0,-.12,0]} color="#ffdfac" intensity={dusk ? 26 : 12} distance={9}/>}
      </group>))}
    {carBays.map((x, index) => <group key={x} position={[x,-.07,-3.57]} rotation={[0,Math.PI / 2,0]}>
      <ParkedCar paint={index ? palette.trim : '#376a78'} crossover={index === 0}/>
    </group>)}
    {occupiedBays.map(({unit,index}) => {
      const {x,z} = parkingBay(parking,index);
      return <group key={unit} position={[x,-.07,z+1.72]}>
        <group position={[.56,0,0]} rotation={[0,Math.PI,0]}>
          <ParkedMotorbike paint={['#8d2823','#2e555c','#a89371','#283242'][index%4]}/>
        </group>
        <group position={[2.03,0,0]} rotation={[0,Math.PI,0]}>
          <ParkedRickshaw paint={index%2 ? '#d6a332' : '#387957'}/>
        </group>
      </group>;
    })}    {[1.15, width - 1].map(x => <group key={x}>
      <Box at={[x,.15,-1.35]} size={[1.45,.3,1.7]} tone={palette.shell} finish={palette.finish}/>
      {[-.45,.14,.53].map(z => <group key={z} position={[x,.3,-1.35 + z]}>
        <FurnishingDetails shape="plant" size={[.50,.65,.45]} tone={palette.planting}/>
      </group>)}
    </group>)}
    {!focused && <group position={[width - .95,0,-apron + 3.2]}>
      <Box at={[0,2.5,0]} size={[1.65,.14,4.2]} tone={palette.frame}/>
      {[-1.8,1.8].map(z => <Box key={z} at={[.61,1.22,z]} size={[.12,2.44,.12]} tone={palette.trim}/>)}
    </group>}
    {[{ ...vehicle, open: vehicleOpen, toggle: toggleVehicle }, { ...pedestrian, open: pedestrianOpen, toggle: togglePedestrian }].map(gate =>
      <group key={gate.start} position={[0, 0, -apron]}>
        {[gate.start - .14,gate.end + .14].map(x => <Box key={x} at={[x,1.065,.13]} size={[.31,2.13,.39]} tone={palette.shell} finish={palette.finish}/>)}
        {[gate.start - .14, gate.end + .14].map(x => <group key={x} position={[x, 2.11, .13]}>
          <Box at={[0, 0, 0]} size={[.24, .09, .24]} tone="#303633"/>
          <mesh position={[0, .16, 0]}>
            <boxGeometry args={[.17, .25, .17]}/>
            <meshStandardMaterial color="#fff1c8" emissive="#ffbd73" emissiveIntensity={dusk ? 4 : .18}/>
          </mesh>
          <Box at={[0, .309, 0]} size={[.25, .05, .25]} tone="#303633"/>
          {dusk && <pointLight position={[0, .15, -.15]} color="#ffd29b" intensity={16} distance={5}/>}
        </group>)}
        <group onClick={gate.toggle} position={[gate.start, 0, 0]} rotation={[0, gate.open ? -Math.PI / 2 : 0, 0]}>
          {Array.from({length: Math.ceil((gate.end-gate.start)/.22)}, (_, i) => <Box key={i}
            at={[.10+i*.22,.94,0]} size={[.105,1.78,.095]} tone={i%3 ? palette.frame : palette.trim} metalness={.36}/>)}
          {[.16,1.69].map(y => <Box key={y} at={[(gate.end-gate.start)/2,y,0]} size={[gate.end-gate.start,.06,.10]} tone={palette.frame}/>)}
        </group>
      </group>)}
  </>;
}
export default function Scene({ project: savedProject, floor: savedFloor, selected, select, toggleDoors, toggleStorage }: {
  project: BuildingProject; floor: Level; selected: string; select: (id: string) => void; toggleDoors: (ids: string[]) => void;
  toggleStorage: (roomId: string, itemId: string) => void;
}) {
  const apartment = savedProject.info.type === 'Apartment Building';
  const project = useMemo(() => apartment ? {
    ...savedProject, design: { ...savedProject.design,
      floors: savedProject.design.floors.map(level => ({ ...level, elevation: level.elevation + apartmentParkingHeight })),
      camera: savedProject.design.camera.map(waypoint => ({
        ...waypoint,
        position: [waypoint.position[0], waypoint.position[1] + apartmentParkingHeight, waypoint.position[2]] as Vec,
        target: [waypoint.target[0], waypoint.target[1] + apartmentParkingHeight, waypoint.target[2]] as Vec,
      })),
    },
  } : savedProject,[apartment,savedProject]);
  const floor = project.design.floors.find(level => level.id === savedFloor.id) ?? savedFloor;
  const [mode, setMode] = useState<Mode>('orbit');
  const [quality, setQuality] = useState(apartment ? 'low' : 'medium');
  const [lighting, setLighting] = useState<'daylight' | 'dusk'>('daylight');
  const [parkingLights,setParkingLights] = useState(true);
  const [drivewayOpen,setDrivewayOpen] = useState(false);
  const [walkOpen,setWalkOpen] = useState(false);
  const [bikeOpen,setBikeOpen] = useState(false);
  const [outside,setOutside] = useState(false);
  const [siteView,setSiteView] = useState<'house' | 'parking' | 'building-parking' | 'plot' | 'terrace'>('house');
  const [solo, setSolo] = useState(apartment);
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState(1);
  const [index, setIndex] = useState(0);
  const [recording, setRecording] = useState(false);
  const [message, setMessage] = useState('');
  const canvas = useRef<HTMLCanvasElement>(null);
  const movement = useRef<string | null>(null);
  const active = useRef<MediaRecorder>(null);
  const { width, depth } = project.info;
  const rooms = project.design.floors.flatMap(level => level.rooms);
  const site = useMemo(() => apartment ? null : arrivalLayout(project),[apartment,project]);
  const parking = useMemo(() => apartment ? apartmentParking(project) : null,[apartment,project]);
  const siteDesign = projectSiteDesign(project);
  const terrace = useMemo(() => projectTerrace(project), [project]);
  const currentRoom = rooms.find(room => room.id === selected) ?? floor.rooms[0];
  const dusk = lighting === 'dusk';
  const illuminatedRooms = new Set([
    ...(currentRoom && !openAir(currentRoom) ? [currentRoom.id] : []),
    ...rooms.filter(room => room !== currentRoom && !openAir(room)).slice(0,7).map(room => room.id),
  ].slice(0,quality === 'low' ? 2 : 8));
  const roomIndex = rooms.findIndex(room => room.id === currentRoom?.id);
  const stepRoom = (step: number) => {
    setOutside(false);
    if (rooms.length) select(rooms[(roomIndex + step + rooms.length) % rooms.length].id);
  };
  const minX = rooms.length ? Math.min(...rooms.map(room => room.x)) : 0;
  const minZ = rooms.length ? Math.min(...rooms.map(room => room.z)) : 0;
  const maxX = rooms.length ? Math.max(...rooms.map(room => room.x+room.width)) : width;
  const maxZ = rooms.length ? Math.max(...rooms.map(room => room.z+room.depth)) : depth;
  const height = Math.max(...project.design.floors.map(level => level.elevation+level.height));
  const roofHeight = mode === 'orbit' ? (findHouseStyle(project.info.preferences.style)?.pitch ?? 0) : 0;
  const visibleHeight = height+roofHeight;
  const span = Math.max(4,maxX-minX,maxZ-minZ,roofHeight ? visibleHeight*1.37 : visibleHeight);
  const target: Vec = [(minX+maxX)/2,solo ? floor.elevation+floor.height/2 : visibleHeight*.43,(minZ+maxZ)/2];
  const sunTarget = useMemo(() => new Object3D(), []);
  const lightSpan = Math.max(width,depth,height) * 0.72;
  const groundRooms = project.design.floors[0].rooms.filter(room => !openAir(room));
  const frontGround = Math.min(...groundRooms.map(room => room.z));
  const entry = groundRooms.filter(room => room.z === frontGround)
    .flatMap(room => room.openings.filter(opening => opening.edge === 'north' && opening.kind === 'door')
      .map(opening => ({ x: room.x+opening.offset+opening.width/2, z: room.z, id: opening.id, open: opening.open }))).at(0);
  const shadows = quality !== 'low';
  const path = useMemo<Design['camera']>(() => {
    if (project.design.camera.length) return project.design.camera;
    const exterior: Design['camera'][number] = { name: 'Exterior', position: [width*1.16, 8, -depth*0.25], target: [width/2,2,depth/2] };
    return [exterior, ...project.design.floors.flatMap(level => level.rooms.map(room => ({
      name: room.name, ...roomView(room,level.elevation),
    }))), { ...exterior, position: [-width*0.2,7,depth*1.15] }];
  }, [project.design, width, depth]);
  useEffect(() => () => {
    const recorder = active.current;
    if (recorder?.state === 'recording') {
      recorder.onstop = null;
      recorder.stop();
      recorder.stream.getTracks().forEach(track => track.stop());
    }
  }, []);
  const record = () => {
    if (recording) { if (active.current?.state === 'recording') active.current.stop(); return; }
    if (!canvas.current) return;
    setMessage('');
    try {
      const { stream, recorder } = capture(canvas.current);
      const chunks: Blob[] = [];
      recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
      recorder.onerror = () => { chunks.length = 0; setMessage('Recording failed.'); };
      recorder.onstop = () => {
        stream.getTracks().forEach(track => track.stop());
        setRecording(false);
        if (!chunks.length) { setMessage('No video was captured.'); return; }
        download(new Blob(chunks, { type: 'video/webm' }), 'buildora-walkthrough.webm');
      };
      recorder.start(250);
      active.current = recorder;
      setMode('tour'); setIndex(0); setPlaying(true); setRecording(true);
    } catch (error) { setMessage((error as Error).message); }
  };
  const snapshot = (event: MouseEvent<HTMLAnchorElement>) => {
    setMessage('');
    try {
      const png = canvas.current?.toDataURL('image/png');
      if (!png?.startsWith('data:image/png;base64,')) throw new Error('3D canvas unavailable');
      event.currentTarget.href = png;
    } catch {
      event.preventDefault();
      setMessage('The 3D image could not be saved.');
    }
  };
  const allFloors = mode === 'tour' || (apartment ? mode === 'orbit' || (mode === 'dollhouse' && !solo) : mode === 'explore' || !solo);
  const parkingCutaway = apartment && mode === 'orbit' && siteView === 'parking';
  const visibleFloors = project.design.floors.filter(level => !parkingCutaway && (allFloors || level.id === floor.id)).map(level =>
    <Floor key={level.id} level={level} project={project} mode={mode}
      toggleDoors={toggleDoors} toggleStorage={toggleStorage}
      furnished={!apartment || mode === 'tour' || (mode !== 'orbit' && level.id === floor.id)}
      dusk={dusk} illuminatedRooms={illuminatedRooms} reflectiveRoom={quality === 'high' && mode === 'explore' ? currentRoom?.id : undefined}
      highest={level === project.design.floors.at(-1)} select={select}/>);
  const siteCamera = site && mode === 'orbit' && siteView !== 'house';
  const facadeOnly = project.info.preferences.style === deccanStyle.name && mode === 'orbit' && siteView === 'house';
  const apartmentExterior = parking && mode === 'orbit';
  const orbitCenter: Vec = apartmentExterior ? (siteView === 'building-parking' ? [width/2,height*.40,parking.front] : siteView === 'parking' ? [(parking.left+parking.right)/2,.2,(parking.front+parking.back)/2] : [width/2,height*.40,(depth-parking.apron)/2]) : facadeOnly ? [width/2,1.56,frontGround] : !siteCamera ? target : siteView === 'terrace' && terrace ?
    [terrace.x+terrace.width/2,terrace.elevation+1,terrace.z+terrace.depth/2] : siteView === 'plot' ? [width/2,.7,depth/2] :
    [width*.61,1.1,Math.max(2,site.vehicle.depth*.55)];
  const orbitSpan = apartmentExterior ? (siteView === 'parking' ? Math.max(parking.right-parking.left,parking.back-parking.front) : siteView === 'building-parking' ? Math.max((parking.right-parking.left)*.94,height*1.46) : Math.max(width,depth+parking.apron,height*1.8)) : !siteCamera ? span : siteView === 'terrace' && terrace ? Math.max(terrace.width,terrace.depth)*1.7 :
    siteView === 'plot' ? Math.max(width,depth)*1.03 : Math.max(span,width*.69);
  return <div className={siteView === 'building-parking' && apartmentExterior ? 'scene apartment-parking-overview' : 'scene'}>
    <div className="scene-viewport">
    <Canvas shadows={shadows} frameloop={mode === 'orbit' || mode === 'dollhouse' ? 'demand' : 'always'}
      dpr={quality === 'high' ? [1, 1.5] : 1} gl={{ preserveDrawingBuffer: true }}
      camera={{ position: [width*1.2, Math.max(width,depth)*0.71, -depth*0.65], fov: 43, near: 0.05, far: 1500 }}
      onCreated={({ gl }) => { canvas.current = gl.domElement; }}
      fallback={<p className="notice">WebGL is unavailable. Switch to the floor plan to keep editing.</p>}>
      <color attach="background" args={[dusk ? '#637184' : '#dce6eb']}/>
      <fog attach="fog" args={[dusk ? '#676979' : '#b9c5d1',48,165]}/>
      <hemisphereLight args={['#eaf4ff','#b5a78f',dusk ? .43 : .96]}/>
      {quality !== 'low' && <AssetBoundary fallback={null}><Suspense fallback={null}>
        <Environment files={dusk ? '/lighting/dusk.hdr' : '/lighting/daylight.hdr'} background={mode !== 'dollhouse'}
          backgroundBlurriness={.08} backgroundIntensity={dusk ? .38 : .85}
          environmentIntensity={dusk ? .32 : quality === 'high' ? .62 : .44}/>
      </Suspense></AssetBoundary>}
      <primitive object={sunTarget} position={[width/2,0,depth/2]}/>
      <directionalLight target={sunTarget} position={dusk ? [-width*.3,height*.7,-depth*.95] : [width*.19,Math.max(12,height+4),-Math.max(5,depth*.6)]}
        color={dusk ? '#ffc894' : '#ffead1'} intensity={dusk ? .72 : 2.6} castShadow={shadows} shadow-normalBias={0.024} shadow-bias={-0.00025}
        shadow-mapSize={quality === 'high' ? [2048,2048] : [1024,1024]}
        shadow-camera-near={.4} shadow-camera-far={Math.max(42,lightSpan*3)}
        shadow-camera-left={-lightSpan} shadow-camera-right={lightSpan}
        shadow-camera-top={lightSpan} shadow-camera-bottom={-lightSpan}/>
      <Box at={[width/2,-0.25,depth/2]} size={[width+3,0.3,depth+3]} tone="#788961" finish="grass"/>
      {mode !== 'dollhouse' && <mesh position={[width/2,-.34,depth/2]} rotation={[-Math.PI/2,0,0]} receiveShadow>
        <planeGeometry args={[Math.max(400,width+50),Math.max(400,depth+50)]}/>
        <meshStandardMaterial color={dusk ? '#454b3b' : '#67764e'} roughness={1}/>
      </mesh>}
      {!apartment && <Box at={[width/2,-0.14,-1.85]} size={[width+8,0.13,2.8]} tone="#bbb2a1" finish="stone"/>}
      {apartmentExterior && <ApartmentArrival width={width} siteDepth={depth} parking={parking} dusk={dusk} focused={siteView === 'parking'} overview={siteView === 'building-parking'} parkingLights={parkingLights} palette={apartmentPalette(project)}
        vehicleOpen={drivewayOpen} pedestrianOpen={walkOpen} toggleVehicle={() => setDrivewayOpen(value => !value)}
        togglePedestrian={() => setWalkOpen(value => !value)}/>}
      {site && mode !== 'dollhouse' && !facadeOnly && (project.info.preferences.style === walnutDuplexStyle.name ?
        <GateSconces site={site} lit={dusk}/> : project.info.preferences.style === 'Garden Modern' ? null : <>
        <StreetLight x={Math.max(.6,site.pedestrian.start-.85)} lit={dusk} design={siteDesign}/>
        {site.hasParking && <StreetLight x={site.driveway.start-1.25} lit={dusk} design={siteDesign}/>}
      </>)}
      {site?.hasParking && project.info.preferences.style==='Garden Modern' && mode!=='dollhouse' &&
        <group position={[site.vehicle.x+site.vehicle.width/2,0,site.vehicle.z+site.vehicle.depth/2]}>
          <Box at={[0,2.62,0]} size={[site.vehicle.width+.22,.16,site.vehicle.depth-.14]} tone="#bba88c" finish="oak"/>
          {[-1,1].flatMap(side=>[-1,1].map(end=><Box key={side+':'+end}
            at={[side*(site.vehicle.width/2-.12),1.29,end*(site.vehicle.depth/2-.28)]} size={[.11,2.58,.11]}
            tone="#434d43" metalness={.65}/>))}
        </group>}
      {entry && project.info.preferences.style === deccanStyle.name && <>
        {[0,1,2].map(i => <Box key={i} at={[entry.x,-.068,.20+i*.23]} size={[1.72,.10,.164]} tone="#cfc3ad" finish="stone"/>)}
        {[-1,1].map(side => <group key={side} position={[entry.x+side*2.06,-.059,.52]}>
          <Box at={[0,-.018,0]} size={[1.94,.09,.42]} tone="#5c503b" finish="grass"/>
          {[-.69,-.32,.06,.46,.78].map((x,i) => <group key={x} position={[x,.023,0]}>
            <FurnishingDetails shape="plant" size={[.29,.29+i%3*.11,.26]} tone={i%2 ? '#5a7450' : '#76824a'}/>
          </group>)}
        </group>)}
      </>}
      {entry && project.info.preferences.style !== deccanStyle.name && entry.z >= 0.45 && Array.from({length: Math.min(24,Math.max(1,Math.floor(entry.z/0.56)))}, (_, i) =>
        <Box key={i} at={[entry.x+(siteDesign?.fence === 'timber' ? (i%2-.5)*.16 : 0),-.065,(i+.5)*.56]}
          size={[siteDesign?.fence === 'stone' ? 1.85 : 1.45,.08,siteDesign?.fence === 'mesh' ? .54 : .48]}
          tone={siteDesign?.paving[i%3] ?? '#cfc1a7'} finish={siteDesign?.fence === 'breeze' ? 'tile' : 'stone'}/>)}
      <DetailedTree at={[-.35,-.1,depth*.18]} height={Math.min(6.5,Math.max(2.5,depth*.46))}/>
      <DetailedTree at={[width+.6,-.1,depth*.26]} height={Math.min(6.8,Math.max(2.5,depth*.49))}/>
      {site && mode !== 'dollhouse' && <ArrivalGarden width={width} depth={depth} site={site} design={siteDesign} facadeOnly={facadeOnly} dusk={dusk}
        drivewayOpen={drivewayOpen} walkOpen={walkOpen} bikeOpen={bikeOpen} toggleDriveway={() => setDrivewayOpen(value => !value)}
        toggleWalk={() => setWalkOpen(value => !value)} toggleBike={() => setBikeOpen(value => !value)}/>}
      {terrace && mode !== 'dollhouse' && <TerraceDetails terrace={terrace} design={siteDesign}/>}
      {entry && entry.z > 1.5 && <>
        <Box at={[entry.x,-.067,entry.z-.44]} size={[2.15,.11,.9]} tone={siteDesign?.paving[1] ?? '#d2bb98'} finish="tile"/>
        {[-1,1].flatMap(side => [.40,1.28].map(z => <group key={side+':'+z} position={[entry.x+side*1.13,0,z]}>
          <mesh position={[0,.118,0]}><cylinderGeometry args={[.033,.044,.22,12]}/><meshStandardMaterial color={siteDesign?.frame ?? '#3f4034'}/></mesh>
          <mesh position={[0,.231,0]}><cylinderGeometry args={[.038,.036,.035,12]}/>
            <meshStandardMaterial color="#fff0c5" emissive="#ffd190" emissiveIntensity={dusk ? 2.8 : .3}/></mesh>
          {dusk && quality !== 'low' && <pointLight position={[0,.22,0]} color="#ffd190" intensity={9} distance={1.9}/>}
        </group>))}
        {!site && Array.from({length:12},(_,i) => {
          const x = minX+(maxX-minX)*(i+.5)/12;
          return Math.abs(x-entry.x) < 1.3 ? null : <group key={i} position={[x,-.08,entry.z-.72-(i%2)*.35]}>
            <FurnishingDetails shape="plant" size={[.57,.46+i%3*.15,.55]} tone={i%2 ? '#5d693d' : '#485e35'}/>
          </group>;
        })}
      </>}
      <AssetBoundary fallback={visibleFloors}><Suspense fallback={visibleFloors}>
        <MaterialScans>{visibleFloors}</MaterialScans>
      </Suspense></AssetBoundary>
      {(mode === 'orbit' || mode === 'dollhouse') && <OrbitView key={mode+siteView} center={orbitCenter} span={orbitSpan}
        cutaway={mode === 'dollhouse' || !!siteCamera || !!apartmentExterior && siteView === 'parking'} facade={facadeOnly} parkingOverview={!!apartmentExterior && siteView === 'building-parking'}/>}
      {mode === 'explore' && <Walk level={outside ? project.design.floors[0] : floor} project={project}
        room={currentRoom} movement={movement} outside={outside} site={site} drivewayOpen={drivewayOpen} walkOpen={walkOpen} bikeOpen={bikeOpen}/>}
      {mode === 'tour' && <Tour cameraPath={path} playing={playing} speed={speed} index={index} setIndex={setIndex}/>}
    </Canvas>
    </div>
    <div className="scene-tools">
      <select aria-label="Viewing mode" value={mode} onChange={e => setMode(e.target.value as Mode)} disabled={recording}>
        <option value="dollhouse">Dollhouse</option><option value="orbit">Exterior</option>
        <option value="explore">Explore</option><option value="tour">Cinematic tour</option>
      </select>
      <select aria-label="Render quality" value={quality} onChange={e => setQuality(e.target.value)}>
        <option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option>
      </select>
      <select aria-label="Scene lighting" value={lighting} onChange={e => setLighting(e.target.value === 'dusk' ? 'dusk' : 'daylight')}>
        <option value="daylight">Daylight</option><option value="dusk">Dusk</option>
      </select>
      {((!apartment && mode === 'orbit') || mode === 'dollhouse') && <button onClick={() => setSolo(!solo)}>{solo ? 'Show all floors' : 'Isolate floor'}</button>}
      {mode !== 'explore' && !recording && floor.rooms.length > 0 && <button onClick={() => { setOutside(false); setMode('explore'); }}>View room interior</button>}
      {apartmentExterior && <>
        <button aria-pressed={siteView === 'building-parking'} onClick={() => setSiteView('building-parking')}>Parking with all floors</button>
        <button aria-pressed={siteView === 'parking'} onClick={() => setSiteView('parking')}>Parking cutaway</button>
        <button aria-pressed={parkingLights} onClick={() => setParkingLights(value => !value)}>Parking lights</button>
        <button onClick={() => setDrivewayOpen(value => !value)}>{drivewayOpen ? 'Close vehicle gate' : 'Open vehicle gate'}</button>
        <button onClick={() => setWalkOpen(value => !value)}>{walkOpen ? 'Close pedestrian gate' : 'Open pedestrian gate'}</button>
        <span>{parking.units.length} labeled 2W/3W pairs under the building · 2 car bays by the entrance</span>
      </>}
      {site && mode === 'orbit' && <>
        {site.hasParking && <button onClick={() => setSiteView(value => value === 'parking' ? 'house' : 'parking')}>{siteView === 'parking' ? 'Show house' : 'Show parking'}</button>}
        <button onClick={() => setSiteView(value => value === 'plot' ? 'house' : 'plot')}>{siteView === 'plot' ? 'Show house' : 'Show entire plot'}</button>
        {terrace && <button onClick={() => setSiteView(value => value === 'terrace' ? 'house' : 'terrace')}>
          {siteView === 'terrace' ? 'Show house' : 'Show terrace'}</button>}
      </>}
      {site && mode !== 'dollhouse' && <>
        {site.hasParking && <button onClick={() => setDrivewayOpen(value => !value)}>{drivewayOpen ? 'Close driveway gate' : 'Open driveway gate'}</button>}
        <button onClick={() => setWalkOpen(value => !value)}>{walkOpen ? 'Close pedestrian gate' : 'Open pedestrian gate'}</button>
        {site.hasParking && <button onClick={() => setBikeOpen(value => !value)}>{bikeOpen ? 'Close two-wheeler gate' : 'Open two-wheeler gate'}</button>}
        <button onClick={() => { setOutside(true); setMode('explore'); }}>Start at street</button>
      </>}
      {entry && mode !== 'dollhouse' && <button onClick={() => toggleDoors([entry.id])}>
        {entry.open ? 'Close front door' : 'Open front door'}
      </button>}
      {mode === 'explore' && <>
        <button onClick={() => stepRoom(-1)} disabled={rooms.length < 2}>Previous room</button>
        <select aria-label="Explore room" value={outside ? 'street' : currentRoom?.id ?? ''} onChange={event => {
          setOutside(event.target.value === 'street');
          if (event.target.value !== 'street') select(event.target.value);
        }}>
          {site && <option value="street">Street entrance</option>}
          {!rooms.length && <option value="">No rooms</option>}
          {project.design.floors.map(level => <optgroup key={level.id} label={level.name}>
            {level.rooms.map(room => <option key={room.id} value={room.id}>{room.name}</option>)}
          </optgroup>)}
        </select>
        <button onClick={() => stepRoom(1)} disabled={rooms.length < 2}>Next room</button>
        <button id="walk-enter">Click to walk · WASD</button>
      </>}
      {mode === 'tour' && <><button onClick={() => setPlaying(!playing)}>{playing ? 'Pause' : 'Play'}</button>
        <button onClick={() => { setIndex(0); setPlaying(true); }}>Restart</button>
        <select aria-label="Tour speed" value={speed} onChange={e => setSpeed(+e.target.value)}>
          <option value={0.5}>0.5×</option><option value={1}>1×</option><option value={2}>2×</option>
        </select><span>{path[index]?.name} · {index+1}/{path.length}</span></>}
      <button onClick={record}>{recording ? 'Stop and download' : 'Record WebM'}</button>
      <a className="scene-download" href="#" download="buildora-render.png" onClick={snapshot}>Save 3D image</a>
      {message && <span role="status">{message}</span>}
    </div>
    {mode === 'explore' && <div className="walk-pad" aria-label="Walk and look controls">
      {([['q','↶','Look left'],['w','↑','Walk forward'],['e','↷','Look right'],
        ['a','←','Step left'],['s','↓','Walk backwards'],['d','→','Step right']] as const).map(([key,symbol,label]) =>
        <button key={key} type="button" aria-label={label} title={label}
          onPointerDown={event => { event.currentTarget.setPointerCapture(event.pointerId); movement.current = key; }}
          onLostPointerCapture={() => { movement.current = null; }} onPointerCancel={() => { movement.current = null; }}
          onPointerUp={() => { movement.current = null; }}
          onKeyDown={event => { if (event.key === ' ' || event.key === 'Enter') movement.current = key; }}
          onKeyUp={() => { movement.current = null; }} onBlur={() => { movement.current = null; }}>{symbol}</button>)}
    </div>}
  </div>;
}
