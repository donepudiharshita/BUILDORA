import { useEffect, useRef, useState } from 'react';
import { Arc, Group, Layer, Line, Rect, Stage, Text, Transformer } from 'react-konva';
import type Konva from 'konva';
import { fromMeters, type BuildingProject, type Room } from '../../shared/model';
import { arrivalLayout } from '../../shared/site';

const palette: Record<string, string> = { Living: '#d8deca', Dining: '#eae0c9', Kitchen: '#e4ddcb',
  Circulation: '#e8e5d9', Bedroom: '#e2d9ca', Balcony: '#dce3cf' };
const snap = (value: number) => Math.round(value * 4) / 4;

export default function Plan({ project, floor, selected, select, change, moveItem, zoom = 1, pan = false }: {
  project: BuildingProject; floor: BuildingProject['design']['floors'][number]; selected: string;
  select: (id: string) => void; change?: (id: string, patch: Partial<Room>) => void;
  moveItem?: (roomId: string, itemId: string, x: number, z: number) => void;
  zoom?: number; pan?: boolean;
}) {
  const surface = useRef<HTMLDivElement>(null);
  const transform = useRef<Konva.Transformer>(null);
  const groups = useRef(new Map<string, Konva.Group>());
  const [viewport, setViewport] = useState({ width: 600, height: 480 });
  const { width, depth, unit } = project.info;
  useEffect(() => {
    const element = surface.current!;
    const observer = new ResizeObserver(([entry]) => setViewport({
      width: entry.contentRect.width, height: entry.contentRect.height,
    }));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    const node = groups.current.get(selected);
    transform.current?.nodes(node && change && !pan ? [node] : []);
  }, [selected, floor.id, change, pan]);
  const scale = Math.max(1, Math.min((viewport.width - 110) / width, (viewport.height - 110) / depth)) * zoom;
  const origin = { x: (viewport.width - width * scale) / 2, y: (viewport.height - depth * scale) / 2 };
  const format = (value: number) => fromMeters(value, unit).toFixed(2);
  const arrival = floor.id === project.design.floors[0]?.id ? arrivalLayout(project) : null;
  return <div className="plan-surface" ref={surface}>
    <Stage width={viewport.width} height={viewport.height} draggable={pan}
      onMouseDown={event => { if (event.target === event.target.getStage() && !pan) select(''); }}>
      <Layer>
        <Group {...origin}>
          <Rect width={width * scale} height={depth * scale} fill="#e9ece1" stroke="#9ca78b" strokeWidth={1} dash={[4, 4]} listening={false}/>
          {Array.from({ length: Math.floor(width) }, (_, i) => <Line key={'x' + i} points={[(i + 1)*scale, 0, (i + 1)*scale, depth*scale]} stroke="#d6ddcb" strokeWidth={0.6} listening={false}/>)}
          {Array.from({ length: Math.floor(depth) }, (_, i) => <Line key={'z' + i} points={[0, (i + 1)*scale, width*scale, (i + 1)*scale]} stroke="#d6ddcb" strokeWidth={0.6} listening={false}/>)}
          <Line points={[0, -19, width * scale, -19]} stroke="#8d927d" strokeWidth={1}/>
          <Text text={format(width) + ' ' + unit} y={-36} width={width * scale} align="center" fontSize={12} fill="#4f5845"/>
          <Text text={format(depth) + ' ' + unit} x={-31} y={depth * scale / 2 + 23} rotation={-90} fontSize={12} fill="#4f5845"/>
          {arrival && ([['Car bay',arrival.vehicle],['Bike bay',arrival.motorcycle]] as const).map(([name,bay]) =>
            <Group key={name} x={bay.x*scale} y={bay.z*scale} listening={false}>
              <Rect width={bay.width*scale} height={bay.depth*scale} fill="#d3d1c8" stroke="#74766c" strokeWidth={1} dash={[4,2]}/>
              <Text text={name} width={bay.width*scale} y={bay.depth*scale*.44} align="center" fontSize={Math.max(7,Math.min(14,bay.width*scale/4))}
                fill="#45493f"/>
            </Group>)}
          {arrival && <>
            {arrival.backyard && <Group x={arrival.backyard.x*scale} y={arrival.backyard.z*scale} listening={false}>
              <Rect width={arrival.backyard.width*scale} height={arrival.backyard.depth*scale} fill="#d8dfca" stroke="#a3ad93" dash={[4,2]}/>
              <Text text="Open backyard" x={arrival.backyard.width*scale*.45} y={arrival.backyard.depth*scale*.42}
                width={arrival.backyard.width*scale*.53} align="center" fontSize={Math.max(8,Math.min(12,scale*.55))} fill="#4f5845"/>
            </Group>}
            {[arrival.patio,arrival.sidePath].flatMap(rect => rect ? <Rect key={rect.z} x={rect.x*scale} y={rect.z*scale}
              width={rect.width*scale} height={rect.depth*scale} fill="#d1cabc" listening={false}/> : [])}
            <Line points={[0,0,0,depth*scale,width*scale,depth*scale,width*scale,0]} stroke="#545949" strokeWidth={2} listening={false}/>
            {[{start:0,end:arrival.twoWheelerGate.start},{start:arrival.twoWheelerGate.end,end:arrival.pedestrian.start},
              {start:arrival.pedestrian.end,end:arrival.driveway.start},{start:arrival.driveway.end,end:width}].map(fence =>
              <Line key={fence.start} points={[fence.start*scale,0,fence.end*scale,0]} stroke="#545949" strokeWidth={2} listening={false}/>)}
            {[arrival.driveway,arrival.pedestrian,arrival.twoWheelerGate].map(gate =>
              <Line key={gate.start} points={[gate.start*scale,0,gate.end*scale,0]} stroke="#927042" strokeWidth={3} dash={[4,2]} listening={false}/>)}
          </>}
          {floor.rooms.map(room => <Group key={room.id} ref={node => {
            if (node) groups.current.set(room.id, node); else groups.current.delete(room.id);
          }} x={room.x * scale} y={room.z * scale} draggable={!!change && !pan}
            onClick={() => !pan && select(room.id)} onTap={() => !pan && select(room.id)}
            onDragEnd={event => {
              const node = event.currentTarget;
              if (node !== event.target) return;
              const x = Math.max(0, Math.min(width - room.width, snap(node.x() / scale)));
              const z = Math.max(0, Math.min(depth - room.depth, snap(node.y() / scale)));
              node.position({ x: room.x * scale, y: room.z * scale });
              change?.(room.id, { x, z });
            }} onTransformEnd={event => {
              const node = event.currentTarget;
              const x = Math.max(0, snap(node.x() / scale)), z = Math.max(0, snap(node.y() / scale));
              const patch = { x, z, width: Math.min(width - x, snap(room.width * node.scaleX())),
                depth: Math.min(depth - z, snap(room.depth * node.scaleY())) };
              node.scale({ x: 1, y: 1 });
              node.position({ x: room.x * scale, y: room.z * scale });
              change?.(room.id, patch);
            }}>
            <Rect width={room.width * scale} height={room.depth * scale} fill={palette[room.type] ?? '#dedacf'}
              stroke={room.id === selected ? '#6f8056' : '#9da296'} strokeWidth={1}/>
            {room.walls.map((edge, index) => {
              const w = room.width * scale, d = room.depth * scale;
              return <Line key={index} points={{ north: [0,0,w,0], east:[w,0,w,d], south:[0,d,w,d], west:[0,0,0,d] }[edge]}
                stroke="#424b3d" strokeWidth={3} listening={false}/>;
            })}
            {room.openings.map(opening => {
              const horizontal = opening.edge === 'north' || opening.edge === 'south';
              const x = horizontal ? opening.offset * scale : opening.edge === 'east' ? room.width * scale : 0;
              const y = horizontal ? opening.edge === 'south' ? room.depth * scale : 0 : opening.offset * scale;
              const length = opening.width * scale;
              return <Group x={x} y={y} key={opening.id} listening={false}>
                <Line points={[0, 0, horizontal ? length : 0, horizontal ? 0 : length]} stroke={opening.kind === 'window' ? '#88a9ae' : '#faf7e7'} strokeWidth={4}/>
                {opening.kind === 'door' && <Arc innerRadius={length - 0.65} outerRadius={length} angle={90}
                  rotation={{ north: 0, east: 90, south: 270, west: 0 }[opening.edge]} fill="#626b58"/>}
              </Group>;
            })}
            {room.furniture.map(item => <Rect key={item.id} x={item.x * scale} y={item.z * scale}
              width={item.width * scale} height={item.depth * scale} offsetX={item.width * scale / 2}
              offsetY={item.depth * scale / 2} rotation={item.rotation} cornerRadius={2}
              draggable={!!moveItem && !pan} fill="#b9a789" stroke="#827760" strokeWidth={1}
              onDragEnd={event => {
                event.cancelBubble = true;
                const node = event.currentTarget;
                const x = snap(node.x() / scale), z = snap(node.y() / scale);
                node.position({ x: item.x * scale, y: item.z * scale });
                moveItem?.(room.id, item.id, x, z);
              }}/>)}
            <Text text={room.name} y={room.depth * scale / 2 - 11} width={room.width * scale}
              ellipsis wrap="none" align="center" fontSize={13} fontStyle="bold" fill="#293228" listening={false}/>
            <Text text={format(room.width) + ' × ' + format(room.depth)} y={room.depth * scale / 2 + 6}
              width={room.width * scale} align="center" fontSize={10} fill="#51584c" listening={false}/>
          </Group>)}
          {project.design.stairs.filter(stair => stair.from === floor.id || stair.to === floor.id).map(stair =>
            <Group key={stair.id} x={stair.x*scale} y={stair.z*scale} listening={false}>
              <Rect width={stair.width*scale} height={stair.depth*scale} stroke="#7c806a" strokeWidth={1}/>
              {Array.from({ length: 10 }, (_, i) => <Line key={i} points={[0,i*stair.depth*scale/10,stair.width*scale,i*stair.depth*scale/10]} stroke="#7c806a" strokeWidth={0.6}/>)}
            </Group>)}
          <Transformer ref={transform} rotateEnabled={false} flipEnabled={false} keepRatio={false}
            enabledAnchors={['top-left', 'top-right', 'bottom-left', 'bottom-right']} anchorSize={7}
            borderStroke="#687b51" anchorStroke="#687b51" anchorFill="#f5f5eb"
            boundBoxFunc={(old, next) => next.width < scale || next.height < scale ? old : next}/>
        </Group>
      </Layer>
    </Stage>
  </div>;
}
