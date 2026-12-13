import type { BuildingProject } from './model';
import { modernCollections, modernItemId } from './modernCollections';
import { arrivalLayout, perimeterRuns } from './site';
import { compoundWallBase, projectSiteDesign, projectTerrace, terraceRailRuns, walnutWindowTreatment, windowInfill } from './siteDesigns';
import { walnutDuplexStyle } from './houseStyles';

type CatalogItem = {
  id: string; name: string; category: string; price: number; color: string;
  width?: number; depth?: number; height?: number; shape?: string; model?: string; finish?: string;
  furnitureStyle?: (typeof modernCollections)[number]['id']; storageRole?: string; styling?: string;
};
const originalCatalog: CatalogItem[] = [
  {id:'garden-court-lawn',name:'Garden lawn and reinforced planting soil',category:'Floor finish',price:480,color:'#66794f',finish:'grass'},
  {id:'garden-court-site',name:'Carport canopy and low courtyard path lighting',category:'Site works',price:98000,color:'#8e7859'},
  {id:'gallery-puja-mandir',name:'Carved teak puja mandir with brass bells',category:'Decor',price:57000,width:1.82,depth:.56,height:2.11,color:'#845438',shape:'mandir'},
  {id:'gallery-puja-seat',name:'Low velvet puja chowki',category:'Seating',price:8900,width:.63,depth:.59,height:.28,color:'#75485a',shape:'ottoman'},
  {id:'gallery-kitchen-island',name:'Quartz kitchen work platform with cabinet storage',category:'Kitchen',price:62500,width:1.84,depth:.82,height:.92,color:'#846e60',shape:'island'},
  {id:'gallery-sand-loveseat',name:'Sand velvet loveseat with walnut feet',category:'Seating',price:37900,width:1.69,depth:.79,height:.81,color:'#cab395',shape:'sofa'},
  {id:'gallery-lower-deck',name:'Lower garden terrace waterproofing and drainage per m²',category:'Site works',price:1250,color:'#83897a'},
  {id:'gallery-roof-waterproofing',name:'Roof deck waterproofing and drainage allowance per m²',category:'Site works',price:1250,color:'#8d918b'},
  {id:'gallery-terrace-herbs',name:'Bronze planter with aromatic herbs',category:'Outdoor',price:5800,width:.74,depth:.32,height:.50,color:'#8f704e',shape:'garden-planter'},
  {id:'gallery-terrace-ferns',name:'Sandstone trough with ferns',category:'Outdoor',price:6400,width:.92,depth:.38,height:.69,color:'#9f8d72',shape:'garden-planter'},
  {id:'gallery-terrace-palms',name:'Charcoal planter with areca palms',category:'Outdoor',price:8200,width:.57,depth:.49,height:1.25,color:'#55544e',shape:'garden-planter'},
  { id:'gallery-ensuite-tub', name:'Freestanding oval soaking bathtub', category:'Bathroom', price:54500, width:1.62, depth:.76, height:.59, color:'#eee5d9', shape:'tub' },
  { id:'gallery-geyser', name:'Wall-mounted storage geyser', category:'Bathroom', price:12300, width:.42, depth:.25, height:.46, color:'#e4e6e1', shape:'geyser' },
  { id:'gallery-towel-rail', name:'Brushed bronze towel rail and folded towels', category:'Bathroom', price:3800, width:.53, depth:.11, height:.31, color:'#c7b69c', shape:'towel-rail' },
  { id:'gallery-dishwasher', name:'Integrated dishwasher with graphite controls', category:'Kitchen', price:38500, width:.60, depth:.59, height:.84, color:'#565751', shape:'dishwasher' },
  { id:'gallery-microwave', name:'Wall-mounted compact combination microwave', category:'Kitchen', price:18900, width:.59, depth:.34, height:.37, color:'#393b38', shape:'microwave' },
  { id:'gallery-hood', name:'Slim bronze chimney hood', category:'Kitchen', price:16900, width:.69, depth:.33, height:.38, color:'#776451', shape:'hood' },
  { id:'gallery-bedroom-screen', name:'43-inch bedroom smart TV', category:'Electronics', price:22200, width:.97, depth:.063, height:.56, color:'#181c1d', shape:'tv' },
  { id:'gallery-media-upgrade', name:'Hall media wall with bronze trim and LED backlighting', category:'Interior allowance', price:45000, color:'#917050' },
  { id:'gallery-hall-drapes', name:'Lined hall curtains and bronze tracks', category:'Interior allowance', price:28000, color:'#b9a793' },
  ...['Dune linen','Petrol sateen','Plum jacquard','Olive cotton','Ivory embroidered'].map((name,i) => ({
    id:'gallery-bed-suite-'+i,name:name+' upholstered bed suite',category:'Bedroom',price:51500,width:1.87,depth:2.20,height:.86,
    shape:'bed',furnitureStyle:'gallery' as const,color:['#c7af95','#507780','#856274','#7c8465','#dfcfb6'][i],
  })),
  { id:'gallery-shell-paint', name:'Chalk ivory mineral façade and wall paint', category:'Wall finish', price:760, color:'#e4dfd0', finish:'plaster' },
  { id:'gallery-ink-paint', name:'Deep petrol blue mineral paint', category:'Wall finish', price:980, color:'#27444c', finish:'plaster' },
  { id:'gallery-entertainment-seat', name:'Petrol velvet corner sofa with sand cushions', category:'Seating', price:74000, width:2.58, depth:1.48, height:.83, color:'#426d70', shape:'sectional' },
  { id:'gallery-terrace-lantern', name:'Bronze and frosted glass terrace lantern', category:'Lighting', price:9600, width:.33, depth:.33, height:.98, color:'#ba9361', shape:'lamp' },
  { id:'gallery-rainscreen', name:'Bronze rainscreen and projecting roof fascias', category:'Site works', price:165000, color:'#a77950' },
  { id:'walnut-hall-tv', name:'85-inch TV with backlit walnut media panel', category:'Electronics', price:125000, width:1.93, depth:.092, height:1.13, color:'#17191c', shape:'tv' },
  { id:'walnut-bedroom-tv', name:'43-inch wall-mounted bedroom TV', category:'Electronics', price:22400, width:.97, depth:.063, height:.56, color:'#17191c', shape:'tv' },
  { id:'walnut-art-pair', name:'Gilded botanical wall print', category:'Decor', price:4700, width:.46, depth:.036, height:.56, color:'#a98a55', shape:'photo' },
  { id:'walnut-royal-art', name:'Antique brass framed relief', category:'Decor', price:9500, width:.66, depth:.046, height:.62, color:'#ac8051', shape:'art' },
  { id:'walnut-royal-rug', name:'Hand-knotted ivory and garnet rug', category:'Decor', price:24500, width:1.72, depth:2.37, height:.022, color:'#af7e69', shape:'rug', furnitureStyle:'gallery' },
  { id:'walnut-royal-bench', name:'Tufted emerald velvet bench', category:'Seating', price:28500, width:1.16, depth:.46, height:.47, color:'#425c52', shape:'ottoman' },
  { id:'walnut-royal-console', name:'Carved walnut console with brass feet', category:'Storage', price:25800, width:1.12, depth:.34, height:.81, color:'#6e4c38', shape:'table' },
  { id:'walnut-royal-gates', name:'Six wired bronze gate sconces', category:'Site works', price:21600, color:'#856743' },
  { id:'walnut-royal-lighting', name:'Brass globe chandeliers and dimmers', category:'Interior allowance', price:42000, color:'#b79257' },
  { id:'deccan-sectional', name:'Sand linen L-shaped sectional', category:'Seating', price:92500, width:2.65, depth:1.56, height:.82, color:'#cbbda9', shape:'sectional' },
  { id:'deccan-king', name:'King bed with channel-stitched headboard', category:'Bedroom', price:69000, width:1.88, depth:2.13, height:.74, color:'#ba9c83', shape:'bed', furnitureStyle:'pavilion' },
  { id:'deccan-wardrobe', name:'Full-height fluted walnut wardrobe', category:'Storage', price:84500, width:1.65, depth:.56, height:2.72, color:'#806047', shape:'cabinet', storageRole:'wardrobe' },
  { id:'deccan-media', name:'Floating fluted media console', category:'Storage', price:36000, width:1.8, depth:.34, height:.49, color:'#775940', shape:'media' },
  { id:'deccan-dining', name:'Rounded walnut dining table', category:'Dining', price:42000, width:1.38, depth:.72, height:.75, color:'#835c46', shape:'table', furnitureStyle:'gallery', styling:'dining' },
  { id:'deccan-tile', name:'Calacatta-look vitrified tile', category:'Floor finish', price:2950, color:'#ded5c2', finish:'marble' },
  { id:'deccan-cove', name:'Gypsum false ceiling with warm LED cove', category:'Ceiling finish', price:1780, color:'#f3e9d9', finish:'plaster' },
  { id:'deccan-wall', name:'Warm chalk mineral wall paint', category:'Wall finish', price:490, color:'#e8dfcf', finish:'plaster' },
  { id:'deccan-curtains', name:'Full-drop lined curtains and ceiling tracks', category:'Interior allowance', price:34500, color:'#bfa68d' },
  { id:'deccan-portal', name:'Timber-look portal, stone pier, porch lighting and detailing', category:'Site works', price:75000, color:'#896043' },
  { id:'deccan-washer', name:'Front-load washing machine', category:'Appliances', price:32000, width:.61, depth:.59, height:.84, color:'#deded8', shape:'washer' },
  { id: 'bedroom-rug', name: 'Soft woven bedroom rug', category: 'Decor', price: 12800, width: 1.85, depth: 2.35, height: .021, color: '#b8a589', shape: 'rug' },
  { id: 'utility-mat', name: 'Textured washable mat', category: 'Decor', price: 1550, width: .62, depth: .82, height: .012, color: '#a9987e', shape: 'rug' },
  { id: 'kitchen-runner', name: 'Braided kitchen runner', category: 'Decor', price: 4500, width: .72, depth: 1.70, height: .014, color: '#a07d60', shape: 'rug' },
  { id: 'room-wall-art', name: 'Framed architectural print', category: 'Decor', price: 5200, width: .60, depth: .035, height: .45, color: '#846348', shape: 'photo' },
  { id: 'room-mirror', name: 'Slim brass wall mirror', category: 'Decor', price: 6500, width: .51, depth: .04, height: .70, color: '#b09874', shape: 'mirror' },
  { id: 'kitchen-upper', name: 'Wall-mounted walnut kitchen almirah', category: 'Kitchen', price: 28500, width: 1.35, depth: .34, height: .72, color: '#a87d57', shape: 'upper-cabinet' },
  { id: 'kitchen-storage', name: 'Walnut kitchen storage almirah', category: 'Kitchen', price: 31000, width: .78, depth: .52, height: 1.94, color: '#8f6749', shape: 'cabinet' },
  { id: 'living-oled', name: 'Wall-mounted 65-inch OLED TV', category: 'Electronics', price: 95000, width: 1.45, depth: .075, height: .84, color: '#15191b', shape: 'tv' },
  { id: 'living-console', name: 'Fluted walnut media console', category: 'Storage', price: 36500, width: 2.12, depth: .43, height: .57, color: '#775232', shape: 'media' },
  { id: 'living-soundbar', name: 'Black fabric soundbar', category: 'Electronics', price: 18500, width: .95, depth: .075, height: .09, color: '#25272a', shape: 'soundbar' },
  { id: 'living-carpet', name: 'Handwoven wool area carpet', category: 'Decor', price: 19600, width: 3.65, depth: 2.65, height: .021, color: '#c8b99e', shape: 'rug' },
  { id: 'living-photo', name: 'Framed courtyard photograph', category: 'Decor', price: 4800, width: .70, depth: .04, height: .46, color: '#846348', shape: 'photo' },
  { id: 'living-photo-interior', name: 'Framed interior photograph', category: 'Decor', price: 4800, width: .70, depth: .04, height: .46, color: '#846348', shape: 'photo' },
  { id: 'polished-marble', name: 'Polished veined marble', category: 'Floor finish', price: 4850, color: '#bfb7aa', finish: 'marble' },
  { id: 'ph-modern_arm_chair_01', name: 'Modern upholstered armchair', category: 'Seating', price: 19900, width: 0.76, depth: 0.83, height: 0.88, color: '#a98d71', shape: 'cane', model: '/models/ph-modern_arm_chair_01.glb' },
  { id: 'ph-sofa_03', name: 'Tailored three-seat sofa', category: 'Seating', price: 58900, width: 2.3, depth: 0.9, height: 0.82, color: '#a98d71', shape: 'sofa', model: '/models/ph-sofa_03.glb' },
  { id: 'ph-modern_coffee_table_01', name: 'Modern living room coffee table', category: 'Tables', price: 19900, width: 1.18, depth: 0.62, height: 0.38, color: '#a98d71', shape: 'table', model: '/models/ph-modern_coffee_table_01.glb' },
  { id: 'ph-side_table_01', name: 'Round timber side table', category: 'Tables', price: 7800, width: 0.42, depth: 0.42, height: 0.5, color: '#a98d71', shape: 'round', model: '/models/ph-side_table_01.glb' },
  { id: 'ph-dining_table', name: 'Natural timber dining table', category: 'Tables', price: 29900, width: 1.7, depth: 0.9, height: 0.75, color: '#a98d71', shape: 'table', model: '/models/ph-dining_table.glb' },
  { id: 'ph-dining_chair_02', name: 'Upholstered dining chair', category: 'Seating', price: 8900, width: 0.47, depth: 0.5, height: 0.87, color: '#a98d71', shape: 'cane', model: '/models/ph-dining_chair_02.glb' },
  { id: 'ph-modern_wooden_cabinet', name: 'Contemporary timber cabinet', category: 'Storage', price: 32900, width: 1.55, depth: 0.45, height: 0.83, color: '#a98d71', shape: 'cabinet', model: '/models/ph-modern_wooden_cabinet.glb' },
  { id: 'ph-drawer_cabinet', name: 'Wooden drawer cabinet', category: 'Bedroom', price: 9900, width: 0.44, depth: 0.38, height: 0.5, color: '#a98d71', shape: 'cabinet', model: '/models/ph-drawer_cabinet.glb' },
  { id: 'ph-old_bed_frame', name: 'Timber bed frame', category: 'Bedroom', price: 27300, width: 1.7, depth: 2.15, height: 0.8, color: '#a98d71', shape: 'bed', model: '/models/ph-old_bed_frame.glb' },
  { id: 'ph-vintage_day_bed', name: 'Vintage daybed', category: 'Bedroom', price: 33900, width: 1.08, depth: 2.04, height: 0.7, color: '#a98d71', shape: 'bed', model: '/models/ph-vintage_day_bed.glb' },
  { id: 'ph-wooden_bookshelf_worn', name: 'Timber bookcase', category: 'Storage', price: 17900, width: 0.8, depth: 0.32, height: 1.8, color: '#a98d71', shape: 'shelf', model: '/models/ph-wooden_bookshelf_worn.glb' },
  { id: 'ph-potted_plant_02', name: 'Potted parlor plant', category: 'Decor', price: 5700, width: 0.5, depth: 0.5, height: 1.2, color: '#a98d71', shape: 'plant', model: '/models/ph-potted_plant_02.glb' },
  { id: 'ph-potted_plant_04', name: 'Ceramic planter with foliage', category: 'Decor', price: 4900, width: 0.53, depth: 0.53, height: 0.89, color: '#a98d71', shape: 'plant', model: '/models/ph-potted_plant_04.glb' },
  { id: 'ph-chinese_console_table', name: 'Traditional timber console', category: 'Storage', price: 22500, width: 1.1, depth: 0.33, height: 0.81, color: '#a98d71', shape: 'table', model: '/models/ph-chinese_console_table.glb' },
  { id: 'ph-desk_lamp_arm_01', name: 'Articulated desk lamp', category: 'Lighting', price: 6900, width: 0.29, depth: 0.32, height: 0.56, color: '#a98d71', shape: 'lamp', model: '/models/ph-desk_lamp_arm_01.glb' },
  { id: 'ph-mid_century_lounge_chair', name: 'Mid-century lounge chair', category: 'Seating', price: 22900, width: 0.77, depth: 0.78, height: 0.84, color: '#a98d71', shape: 'cane', model: '/models/ph-mid_century_lounge_chair.glb' },
  { id: 'ph-coffee_table_round_01', name: 'Round timber coffee table', category: 'Tables', price: 13800, width: 0.86, depth: 0.86, height: 0.4, color: '#a98d71', shape: 'round', model: '/models/ph-coffee_table_round_01.glb' },
  { id: 'ph-wooden_table_02', name: 'Wooden writing table', category: 'Office', price: 18600, width: 1.2, depth: 0.6, height: 0.76, color: '#a98d71', shape: 'desk', model: '/models/ph-wooden_table_02.glb' },
  { id: 'textured-leather-sofa', name: 'Leather and walnut sofa', category: 'Seating', price: 69000, width: 2.3, depth: .9, height: .82, color: '#a48465', shape: 'sofa', model: '/models/leather-sofa.glb' },
  { id: 'textured-accent-chair', name: 'Upholstered accent chair', category: 'Seating', price: 23900, width: .76, depth: .83, height: .88, color: '#a68c71', shape: 'cane', model: '/models/accent-chair.glb' },
  { id: 'textured-silk-pouf', name: 'Silk upholstered pouf', category: 'Seating', price: 11900, width: .68, depth: .58, height: .43, color: '#8c795f', shape: 'ottoman', model: '/models/silk-pouf.glb' },
  { id: 'textured-glass-lamp', name: 'Iridescent glass table lamp', category: 'Lighting', price: 8700, width: .28, depth: .28, height: .49, color: '#c1a37a', shape: 'lamp', model: '/models/glass-lamp.glb' },
  { id: 'sofa', name: 'Linea sofa', category: 'Seating', price: 48000, width: 2.3, depth: 0.9, height: 0.82, color: '#9f9a7d' },
  { id: 'chair', name: 'Arc lounge chair', category: 'Seating', price: 14500, width: 0.8, depth: 0.8, height: 0.84, color: '#b98b66' },
  { id: 'bed', name: 'Haven platform bed', category: 'Bedroom', price: 42000, width: 1.7, depth: 2.15, height: 0.6, color: '#e8ddcd' },
  { id: 'table', name: 'Studio dining table', category: 'Dining', price: 28000, width: 1.7, depth: 0.9, height: 0.75, color: '#97684b' },
  { id: 'desk', name: 'Form writing desk', category: 'Office', price: 16500, width: 1.2, depth: 0.6, height: 0.76, color: '#b28e6c' },
  { id: 'oak', name: 'Natural oak', category: 'Floor finish', price: 2850, color: '#ccab80' },
  { id: 'stone', name: 'Honed limestone', category: 'Floor finish', price: 3100, color: '#dcd1bc' },
  { id: 'concrete', name: 'Polished concrete', category: 'Floor finish', price: 1450, color: '#a9aba5' },
  { id: 'limewash', name: 'Chalk limewash', category: 'Wall finish', price: 320, color: '#f0e8d9' },
  { id: 'lounge-chair', name: 'Cane lounge chair', category: 'Seating', price: 18500, width: 0.76, depth: 0.83, height: 0.88, color: '#aa7b47', shape: 'cane' },
  { id: 'loveseat', name: 'Linen loveseat', category: 'Seating', price: 36000, width: 1.72, depth: 0.85, height: 0.82, color: '#c4b093', shape: 'sofa' },
  { id: 'ottoman', name: 'Upholstered ottoman', category: 'Seating', price: 9900, width: 0.68, depth: 0.58, height: 0.43, color: '#8c795f', shape: 'ottoman' },
  { id: 'dining-chair', name: 'Oak dining chair', category: 'Seating', price: 7500, width: 0.47, depth: 0.5, height: 0.87, color: '#9a7149', shape: 'cane' },
  { id: 'coffee-table', name: 'Walnut coffee table', category: 'Tables', price: 16400, width: 1.18, depth: 0.62, height: 0.38, color: '#754c32', shape: 'table' },
  { id: 'side-table', name: 'Round walnut side table', category: 'Tables', price: 7800, width: 0.42, depth: 0.42, height: 0.5, color: '#6e4a34', shape: 'round' },
  { id: 'console', name: 'Entry console', category: 'Storage', price: 17800, width: 1.1, depth: 0.33, height: 0.81, color: '#835b3e', shape: 'table' },
  { id: 'wardrobe', name: 'Three-door oak wardrobe', category: 'Storage', price: 39900, width: 1.65, depth: 0.55, height: 2.2, color: '#a98c69', shape: 'cabinet' },
  { id: 'sideboard', name: 'Walnut sideboard', category: 'Storage', price: 28400, width: 1.55, depth: 0.45, height: 0.83, color: '#795639', shape: 'cabinet' },
  { id: 'bookshelf', name: 'Open oak bookshelf', category: 'Storage', price: 14600, width: 0.8, depth: 0.32, height: 1.8, color: '#a47a57', shape: 'shelf' },
  { id: 'nightstand', name: 'Oak bedside cabinet', category: 'Bedroom', price: 6300, width: 0.44, depth: 0.38, height: 0.5, color: '#9a7554', shape: 'cabinet' },
  { id: 'single-bed', name: 'Linen single bed', category: 'Bedroom', price: 29500, width: 1.08, depth: 2.04, height: 0.7, color: '#c8b99f', shape: 'bed' },
  { id: 'rug', name: 'Woven jute rug', category: 'Decor', price: 8900, width: 2.8, depth: 2, height: 0.025, color: '#a38557', shape: 'rug' },
  { id: 'runner', name: 'Textured hallway runner', category: 'Decor', price: 4200, width: 0.94, depth: 2.2, height: 0.025, color: '#a08664', shape: 'rug' },
  { id: 'planter', name: 'Indoor plant and ceramic pot', category: 'Decor', price: 4300, width: 0.5, depth: 0.5, height: 1.2, color: '#657445', shape: 'plant' },
  { id: 'art', name: 'Framed carved timber panel', category: 'Decor', price: 6800, width: 0.68, depth: 0.06, height: 0.9, color: '#755332', shape: 'art' },
  { id: 'floor-lamp', name: 'Brass floor lamp', category: 'Lighting', price: 12700, width: 0.46, depth: 0.46, height: 1.57, color: '#ad8851', shape: 'lamp' },
  { id: 'table-lamp', name: 'Linen table lamp', category: 'Lighting', price: 5200, width: 0.28, depth: 0.28, height: 0.49, color: '#c1a37a', shape: 'lamp' },
  { id: 'kitchen-counter', name: 'Walnut kitchen base with sink', category: 'Kitchen', price: 38000, width: 2.15, depth: 0.59, height: 0.92, color: '#8a6246', shape: 'sink' },
  { id: 'cooktop', name: 'Induction and oven module', category: 'Kitchen', price: 48500, width: 0.58, depth: 0.59, height: 0.92, color: '#333630', shape: 'cooker' },
  { id: 'fridge', name: 'Tall integrated refrigerator', category: 'Kitchen', price: 62000, width: 0.68, depth: 0.65, height: 1.83, color: '#a8a7a0', shape: 'fridge' },
  { id: 'pantry', name: 'Pantry tall cabinet', category: 'Kitchen', price: 27000, width: 0.6, depth: 0.53, height: 2.03, color: '#927052', shape: 'cabinet' },
  { id: 'vanity', name: 'Stone vanity with basin', category: 'Bathroom', price: 22600, width: 0.78, depth: 0.45, height: 0.86, color: '#9e7955', shape: 'sink' },
  { id: 'toilet', name: 'Ceramic WC', category: 'Bathroom', price: 14600, width: 0.4, depth: 0.68, height: 0.74, color: '#e6e1d6', shape: 'toilet' },
  { id: 'shower', name: 'Frameless shower enclosure', category: 'Bathroom', price: 27400, width: 0.88, depth: 0.9, height: 2.1, color: '#afc4c5', shape: 'shower' },
  { id: 'outdoor-bench', name: 'Courtyard stone bench', category: 'Outdoor', price: 15800, width: 1.22, depth: 0.42, height: 0.46, color: '#c4b293', shape: 'table' },
  { id: 'outdoor-chair', name: 'Outdoor teak lounge chair', category: 'Outdoor', price: 14900, width: 0.72, depth: 0.75, height: 0.87, color: '#9d784c', shape: 'cane' },
  { id: 'patio-table', name: 'Teak patio table', category: 'Outdoor', price: 9600, width: 0.55, depth: 0.55, height: 0.57, color: '#9e734c', shape: 'round' },
  { id: 'walnut', name: 'Smoked walnut planks', category: 'Floor finish', price: 3900, color: '#9c7554', finish: 'oak' },
  { id: 'travertine', name: 'Brushed travertine', category: 'Floor finish', price: 3950, color: '#cdb795', finish: 'stone' },
  { id: 'terrazzo', name: 'Ivory terrazzo', category: 'Floor finish', price: 2500, color: '#cfbfaa', finish: 'stone' },
  { id: 'porcelain', name: 'Sand porcelain tile', category: 'Floor finish', price: 1790, color: '#bfae98', finish: 'tile' },
  { id: 'slate', name: 'Graphite slate', category: 'Floor finish', price: 3150, color: '#686c64', finish: 'tile' },
  { id: 'terracotta', name: 'Handmade terracotta tile', category: 'Floor finish', price: 2250, color: '#b17b60', finish: 'tile' },
  { id: 'warm-limestone', name: 'Warm limestone cladding', category: 'Wall finish', price: 3450, color: '#dac5a6', finish: 'tile' },
  { id: 'walnut-panel', name: 'Vertical walnut paneling', category: 'Wall finish', price: 4100, color: '#795135', finish: 'oak' },
  { id: 'clay-plaster', name: 'Sand clay plaster', category: 'Wall finish', price: 980, color: '#bfaa90', finish: 'plaster' },
  { id: 'olive-paint', name: 'Muted olive paint', category: 'Wall finish', price: 380, color: '#8a9473', finish: 'plaster' },
  { id: 'ivory-tile', name: 'Ivory bathroom tile', category: 'Wall finish', price: 1740, color: '#e0d5c0', finish: 'tile' },
  { id: 'linen-paint', name: 'Warm ivory paint', category: 'Wall finish', price: 425, color: '#e5d9c3', finish: 'plaster' },
  { id: 'oak-ceiling', name: 'Oak ceiling boards', category: 'Ceiling finish', price: 2700, color: '#a7845e', finish: 'oak' },
  { id: 'ceiling-white', name: 'Soft white ceiling', category: 'Ceiling finish', price: 315, color: '#eee5d4', finish: 'plaster' },
  { id: 'dark-ceiling', name: 'Smoked timber ceiling', category: 'Ceiling finish', price: 3500, color: '#856348', finish: 'oak' },
];

const modernFurniture = {
  sofa:'ph-sofa_03', lounge:'ph-modern_arm_chair_01', coffee:'ph-modern_coffee_table_01',
  side:'ph-side_table_01', lamp:'floor-lamp', media:'living-console', screen:'living-oled',
  art:'room-wall-art', rug:'living-carpet', plant:'planter', dining:'ph-dining_table', chair:'ph-dining_chair_02',
  diningRug:'rug', bed:'bed', bedRug:'bedroom-rug', nightstand:'nightstand', wardrobe:'wardrobe',
  counter:'kitchen-counter', upper:'kitchen-upper', cooktop:'cooktop', fridge:'fridge', pantry:'pantry',
  cupboard:'kitchen-storage', runner:'kitchen-runner', vanity:'vanity', mirror:'room-mirror',
  toilet:'toilet', shower:'shower', mat:'utility-mat', desk:'desk', shelf:'bookshelf',
  terraceSeat:'outdoor-chair', terraceTable:'patio-table',
} as const;
export type ModernFurnitureRole = keyof typeof modernFurniture;
export function modernFurnitureRole(baseId: string): ModernFurnitureRole {
  const aliases: Record<string,ModernFurnitureRole> = {
    'living-photo':'art', 'living-photo-interior':'art', 'living-soundbar':'screen',
    'ph-potted_plant_02':'plant','ph-potted_plant_04':'plant','ph-wooden_table_02':'desk','ph-wooden_bookshelf_worn':'shelf',
  };
  const role = aliases[baseId] ?? (Object.keys(modernFurniture) as ModernFurnitureRole[]).find(key => modernFurniture[key] === baseId);
  if (!role) throw new Error('Missing modern furniture role for ' + baseId);
  return role;
}

const modernItems = modernCollections.flatMap((collection, index): CatalogItem[] => {
  const [wall, accent, ceiling, fabric, timber, textile] = collection.colors;
  const names: Partial<Record<ModernFurnitureRole,string>> = {
    sofa:collection.sofa, lounge:collection.lounge, coffee:collection.coffee, dining:collection.table, chair:collection.chair,
    bed:collection.bed, wardrobe:collection.wardrobe, art:collection.art, rug:collection.rug,
    counter:collection.kitchen + ' with sink', upper:collection.kitchen + ' wall cabinets',
  };
  const furniture = (Object.entries(modernFurniture) as [ModernFurnitureRole,string][]).map(([role, baseId]): CatalogItem => {
    const entry = originalCatalog.find(item => item.id === baseId)!;
    const upholstered = ['sofa','lounge','chair','terraceSeat'].includes(role);
    const woven = ['bed','rug','bedRug','diningRug','runner','mat'].includes(role);
    const storageRole = ['counter','upper','wardrobe','pantry','cupboard','vanity'].includes(role) ? baseId : undefined;
    const sizes: Partial<Record<ModernFurnitureRole, number[]>> = {
      sofa: [[2.82,1.47,.78],[2.65,1.08,.80],[2.95,1.01,.75],[2.5,.93,.89]][index],
      coffee: [[1.13,.73,.35],[1.18,.66,.37],[1.05,.64,.36],[1.23,.69,.40]][index],
      dining: [[1.94,1.00,.75],[2.08,.93,.76],[1.92,.91,.74],[1.80,1.04,.76]][index],
      bed: [[1.72,2.16,.61],[1.83,2.14,.78],[1.76,2.16,.61],[1.87,2.20,.86]][index],
      media: [[1.88,.42,.55],[1.46,.41,.49],[2.03,.35,.45],[1.82,.39,.53]][index],
    };
    const [width,depth,height] = sizes[role] ?? [entry.width,entry.depth,entry.height];
    return { ...entry, id:modernItemId(collection,role), name:names[role] ?? `${collection.name} · ${entry.name}`,
      width, depth, height, model:undefined, furnitureStyle:collection.id, storageRole, styling:role,
      color:upholstered ? fabric : woven ? textile : role === 'art' ? accent : ['screen','toilet','fridge','shower','cooktop'].includes(role) ? entry.color : timber,
      shape:entry.shape ?? (role === 'bed' ? 'bed' : role === 'desk' ? 'desk' : undefined) };
  });
  return [...furniture,
    { id:modernItemId(collection,'wall'), name:collection.wall, color:wall, category:'Wall finish', price:620, finish:'plaster' },
    { id:modernItemId(collection,'accent'), name:collection.accent, color:accent, category:'Wall finish', price:950, finish:'plaster' },
    { id:modernItemId(collection,'ceiling'), name:collection.ceiling, color:ceiling, category:'Ceiling finish', price:460, finish:index === 1 ? 'oak' : 'plaster' },
    { id:modernItemId(collection,'floor'), name:collection.floor, color:timber, category:'Floor finish', price:3650, finish:'oak' },
    { id:modernItemId(collection,'tile'), name:collection.tile, color:textile, category:'Floor finish', price:2900, finish:'tile' },
  ];
});
const courtFurniture: CatalogItem[] = ([
  ['chair-rush','dining-chair','Rush-seat spindle chair','#92835c'],['chair-linen','ph-dining_chair_02','Linen slipper dining chair','#bcad8e'],
  ['chair-oak','lounge-chair','Low oak dining chair','#a89069'],['buffet','sideboard','Fluted acacia buffet','#967353'],
  ['dishwasher','gallery-dishwasher','Brushed-steel compact dishwasher','#929995'],['prep','gallery-kitchen-island','Sage prep island with quartz top','#7c896b'],
  ['window-bench','walnut-royal-bench','Ochre window bench','#b29151'],['guest-bed','bed','Rattan guest bed with olive linen','#9da887'],
  ['guest-dresser','wardrobe','Sliding cane-front guest wardrobe','#a48969'],['reading-chair','ph-mid_century_lounge_chair','Terracotta swivel reading chair','#ab765c'],
  ['woven-rug','bedroom-rug','Rust and ivory woven bedroom rug','#b58f73'],['guest-mirror','room-mirror','Arched bronze dressing mirror','#976e4d'],
  ['bath-mirror','room-mirror','Thin oak vanity mirror','#ab8b5e'],['bath-heater','gallery-geyser','Ivory compact water heater','#e1dccc'],
  ['brass-shower','shower','Bronze-framed rain shower','#a99b83'],['guest-wc','toilet','Warm white compact WC','#ede8de'],
  ['guest-vanity','vanity','Walnut vanity with oval basin','#987353'],['guest-bath-mirror','room-mirror','Oval brass guest bath mirror','#b28a55'],
  ['guest-heater','gallery-geyser','Sand enamel water heater','#d0c4ad'],['west-runner','utility-mat','Blue striped passage mat','#6f827f'],
  ['east-runner','utility-mat','Rust textured passage mat','#b18c7c'],['sculptural-bench','outdoor-bench','Honed stone courtyard bench','#c1af91'],
  ['jasmine','gallery-terrace-palms','Jasmine in a glazed olive pot','#6d7957'],['fern','gallery-terrace-ferns','Fern in a shallow sandstone trough','#a49b84'],
  ['palm','gallery-terrace-palms','Areca palm in charcoal ceramic','#5b5c52'],
  ['orchard-table','table','Teak orchard dining table','#9e7f58'],['outdoor-jute','outdoor-chair','Jute outdoor dining chair','#b6976e'],
  ['outdoor-wire','outdoor-chair','Olive wire garden chair','#7b8767'],['outdoor-ash','outdoor-chair','Ash garden dining chair','#af8a62'],
  ['outdoor-rope','outdoor-chair','Terracotta rope garden chair','#af785e'],['citrus','gallery-terrace-palms','Potted lime tree','#889969'],
  ['guava','gallery-terrace-palms','Guava in a terracotta planter','#bb8560'],['ginger','gallery-terrace-ferns','Ginger and turmeric trough','#b39660'],
  ['lavender','gallery-terrace-herbs','Lavender in a zinc planter','#849382'],['lantern','gallery-terrace-lantern','Amber orchard floor lantern','#b88a57'],
] as const).map(([id,base,name,color])=>{
  const item=originalCatalog.find(entry=>entry.id===base)!;
  return {...item,id:'garden-court-'+id,name,color,model:undefined,shape:item.shape??base,
    ...(id==='guest-dresser'?{storageRole:'wardrobe'}:{})};
});
const standardFurniture = [...originalCatalog, ...modernItems].filter(item => item.width).map(item => ({
  ...item, id:item.id+'-standard', name:item.name+' · Standard finish', price:Math.round(item.price*.43/50)*50,
  color:item.model ? item.color : '#'+[1,3,5].map(index => {
    const channel = parseInt(item.color.slice(index,index+2),16);
    return Math.round(channel*.83+147*.17).toString(16).padStart(2,'0');
  }).join(''),
  storageRole:item.storageRole ?? (['wardrobe','pantry','kitchen-upper','kitchen-storage','kitchen-counter','vanity'].includes(item.id) ? item.id : undefined),
  shape:item.shape ?? item.id,
}));
const valueFurniture = standardFurniture.map(item => ({ ...item, id:item.id+'-value',
  name:item.name.replace('Standard finish','Value finish'), price:Math.round(item.price*.68/50)*50,
}));
export const catalog = [...originalCatalog, ...modernItems, ...courtFurniture, ...standardFurniture, ...valueFurniture].map(item =>
  ({ ...item, currency:'INR', illustrative:true, supplier:'Buildora demo catalog' }));

export function calculateBudget(project: BuildingProject) {
  const catalogCompatible = project.info.currency === 'INR';
  const design = projectSiteDesign(project);
  const walnut = project.info.preferences.style === walnutDuplexStyle.name;
  const items = project.design.floors.flatMap(level => level.rooms.flatMap(room => {
    const line = (catalogId: string, quantity: number) => {
      const item = catalog.find(entry => entry.id === catalogId);
      return item && catalogCompatible ? [{ ...item, quantity, floor: level.name, room: room.name,
        total: Math.round(item.price * quantity * 100) / 100 }] : [];
    };
    const width = room.walls.filter(edge => edge === 'north' || edge === 'south').length * room.width;
    const depth = room.walls.filter(edge => edge === 'east' || edge === 'west').length * room.depth;
    const wallArea = Math.max(0, (width + depth) * room.height -
      room.openings.reduce((sum, aperture) => sum + aperture.width * aperture.height, 0));
    return [
      ...line(room.floorMaterial, room.width * room.depth),
      ...(['Courtyard','Balcony'].includes(room.type) ? [] : line(room.ceilingMaterial, room.width * room.depth)),
      ...line(room.wallMaterial, wallArea),
      ...room.furniture.flatMap(item => line(item.catalogId, 1)),
    ];
  }));
  for (const allowance of project.design.budgetItems) {
    if (walnut && allowance.catalogId === 'deccan-curtains') continue;
    const item = catalog.find(entry => entry.id === allowance.catalogId);
    if (!item || !catalogCompatible) continue;
    const level = project.design.floors.find(floor => floor.rooms.some(room => room.id === allowance.roomId));
    const room = level?.rooms.find(room => room.id === allowance.roomId);
    items.push({ ...item, quantity: allowance.quantity, floor: level?.name ?? 'Project',
      room: room?.name ?? 'General allowance', total: Math.round(item.price * allowance.quantity * 100) / 100 });
  }
  if (catalogCompatible) {
    const add = (name: string, category: string, quantity: number, price: number, room: string) => {
      if (quantity <= 0) return;
      items.push({ id:name, name, category, quantity, price, color:'#888888', floor:'Exterior', room,
        currency:'INR', illustrative:true, supplier:'Buildora demo catalog', total:Math.round(quantity*price*100)/100 });
    };
    const site = arrivalLayout(project);
    if (site) {
      const fenceLength = perimeterRuns(project.info.width,project.info.depth,site).reduce((sum,run) => sum+run.length,0);
      const fenceName = {timber:'Timber batten fence',breeze:'Breeze-block wall',mesh:'Steel mesh fence',stone:'Stone perimeter wall'}[design.fence];
      const fenceRate = {timber:4900,breeze:5600,mesh:4250,stone:6900}[design.fence];
      const gateName = {vertical:'Vertical-slat gate',horizontal:'Horizontal-slat gate',diagonal:'Diagonal steel gate',solid:'Solid panel gate'}[design.gate];
      const gateRate = {vertical:12500,horizontal:13900,diagonal:14500,solid:18500}[design.gate];
      const base = compoundWallBase(design);
      if (design.fence === 'stone') {
        add('Full-height stone compound wall','Site works',fenceLength*design.height,fenceRate,'Perimeter · m²');
      } else {
        add('Masonry compound wall and coping','Site works',fenceLength*base,5400,'Perimeter · m²');
        add(fenceName,'Site works',fenceLength*(design.height-base),fenceRate,'Perimeter infill · m²');
      }
      for (const [name,gate] of [['Pedestrian',site.pedestrian],...(site.hasParking ?
        [['Driveway',site.driveway],['Two-wheeler',site.twoWheelerGate]] as const : [])] as const) {
        add(gateName,'Site works',(gate.end-gate.start)*design.height,gateRate,name+' entry · m²');
      }
      if (design.pillarLanterns) add('Wired bronze gate-pillar lantern','Site works',site.hasParking ? 6 : 2,5600,'Gate pillars · each');
    }
    const windowAreas = new Map<string,number>();
    let drapes = 0, shades = 0;
    for (const floor of project.design.floors) for (const room of floor.rooms) for (const opening of room.openings) {
      if (opening.kind !== 'window') continue;
      const name = windowInfill(design,opening) ?? (walnut ? 'Bronze transom glazing' :
        project.info.preferences.style === 'Gallery Modern' ? 'Clear glazing with custom frames' : 'Framed glazing');
      windowAreas.set(name,(windowAreas.get(name) ?? 0)+opening.width*opening.height);
      if (walnut) {
        const treatment = walnutWindowTreatment(room.type, opening);
        if (treatment === 'drapes') drapes++;
        if (treatment === 'shade') shades++;
      }
    }
    const windowRates: Record<string,number> = {'Framed glazing':8200,'Bronze transom glazing':8600,'Clear glazing with custom frames':8900,'Timber louvers':6500,
      'Terracotta ventilation grille':4600,'Powder-coated metal louvers':5800,'Carved stone screen':9800};
    for (const [name,area] of windowAreas) add(name,'Windows',area,windowRates[name],'Window openings · m²');
    add('Lined velvet curtains, sheers and brass rails','Window treatments',drapes,11500,'Tall windows · sets');
    add('Textured Roman shade','Window treatments',shades,4900,'Service windows · sets');
    const terrace = projectTerrace(project);
    if (terrace) add(terrace.name,'Site works',terrace.width*terrace.depth,terrace.rate,
      terrace.existing ? 'Upper terrace fit-out · m²' : 'Paving and terrace fit-out · m²');
    if (design.pillarLanterns) {
      const railLength = project.design.floors.flatMap(level=>level.rooms.filter(room=>room.type==='Balcony' && level.elevation>0)
        .flatMap(room=>terraceRailRuns(room,level.rooms))).reduce((sum,run)=>sum+run.end-run.start,0);
      add('Clear terrace balustrade with bronze detail','Site works',railLength,6800,'Upper terraces · m');
    }
  }
  const furnitureTotal = items.reduce((sum, item) => sum + (item.width ? item.total : 0), 0);
  const materialTotal = items.reduce((sum, item) => sum + (!item.width ? item.total : 0), 0);
  const area = project.design.floors.reduce((sum, floor) =>
    sum + floor.rooms.reduce((area, room) => area + (room.type === 'Courtyard' ? 0 : room.width * room.depth), 0), 0);
  const construction = project.info.rate === undefined ? null : Math.round(area * project.info.rate * 100) / 100;
  const catalogTotal = furnitureTotal + materialTotal;
  const remaining = project.info.budget - catalogTotal - (construction ?? 0);
  const furnitureBalance = project.info.furnitureBudget - furnitureTotal;
  const reserve = catalogCompatible ? Math.max(remaining,0) : null;
  const plannedAllocation = reserve === null ? null : catalogTotal+(construction ?? 0)+reserve;
  return { items, currency: project.info.currency, catalogCompatible, catalogTotal, furnitureTotal, materialTotal, furnitureBalance,
    construction, reserve, plannedAllocation, remaining: Math.max(remaining, 0), overrun: Math.max(-remaining, 0), totalBudget: project.info.budget };
}

export const isOpenableStorage = (id: string) =>
  ['wardrobe','pantry','kitchen-upper','kitchen-storage','kitchen-counter','vanity'].includes(id) ||
  Boolean(catalog.find(item => item.id === id)?.storageRole);
