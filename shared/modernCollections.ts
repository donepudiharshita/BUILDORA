export const modernCollections = [
  { id:'garden', name:'Botanical Minimalism', wall:'Celadon mineral paint', accent:'Oat lime plaster', ceiling:'Chalk white',
    colors:['#a4b39e','#e4d7c1','#eee9dc','#8c9b7b','#b38a55','#ddc6a5'], floor:'Fumed ash boards', tile:'Sea-glass porcelain',
    sofa:'Low linen chaise sectional', table:'Oval honey-ash pedestal table', chair:'Woven rush dining chair',
    bed:'Low ash platform bed', wardrobe:'Ribbed birch wardrobe', kitchen:'Sage shaker cabinetry', rug:'Sisal border rug',
    lounge:'Cane and linen reading chair', coffee:'Rounded ash drum table', art:'Botanical study' },
  { id:'pavilion', name:'Desert Modern', wall:'Rose adobe paint', accent:'Sandstone mineral wash', ceiling:'Bleached cedar',
    colors:['#bb8a75','#d9bc9c','#dfc5a8','#b07152','#77503d','#ca986f'], floor:'Honey cork planks', tile:'Unglazed brick porcelain',
    sofa:'Terracotta curved conversation sofa', table:'Mesquite trestle dining table', chair:'Saddle leather dining chair',
    bed:'Channel-tufted adobe bed', wardrobe:'Mesquite slab wardrobe', kitchen:'Cinnamon slab cabinetry', rug:'Desert stripe flatweave',
    lounge:'Sculpted leather sling chair', coffee:'Travertine plinth table', art:'Abstract desert landscape' },
  { id:'terrace', name:'Soft Industrial', wall:'Rain-blue mineral paint', accent:'Pearl-grey cement plaster', ceiling:'Fog white',
    colors:['#8298a7','#c7cccb','#e0e6e7','#597080','#474b4d','#aeb9b8'], floor:'Charcoal-stained maple', tile:'Blue-grey stoneware',
    sofa:'Steel-blue modular sofa', table:'Blackened steel and glass dining table', chair:'Tubular steel dining chair',
    bed:'Charcoal sled-frame bed', wardrobe:'Blue-grey steel-front wardrobe', kitchen:'Graphite flat-panel cabinetry', rug:'Blue-grey grid rug',
    lounge:'Tubular chrome lounge chair', coffee:'Smoked-glass nesting table', art:'Framed architectural cyanotype' },
  { id:'gallery', name:'Warm Gallery Modern', wall:'Parchment mineral paint', accent:'Smoked plum plaster', ceiling:'Soft parchment',
    colors:['#d8cbb6','#9a858b','#e8dac3','#a78d98','#674c43','#a48f7f'], floor:'Smoked acacia herringbone', tile:'Veined cream stoneware',
    sofa:'Plum velvet tuxedo sofa', table:'Fluted smoked-acacia dining table', chair:'Bouclé barrel dining chair',
    bed:'Wingback mohair bed', wardrobe:'Fluted smoked-acacia wardrobe', kitchen:'Putty and bronze cabinetry', rug:'Plum and ivory contour rug',
    lounge:'Oyster bouclé tub chair', coffee:'Bronze and marble oval table', art:'Framed tonal colour study' },
] as const;

export type ModernCollection = (typeof modernCollections)[number];
export const modernItemId = (collection: ModernCollection, role: string) => `${collection.id}-studio-${role}`;
