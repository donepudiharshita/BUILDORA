export type RoofForm = 'gable' | 'hip' | 'shed' | 'flat';
export interface HouseStyle {
  slug: string;
  name: string;
  floors: 1 | 2;
  width: number;
  depth: number;
  upper: 'full' | 'left' | 'right' | 'center';
  roof: RoofForm;
  pitch: number;
  roofTone: string;
  facade: string;
  trim: string;
  porch: 'none' | 'entry' | 'wide';
  garage?: boolean;
  detail?: 'shutters' | 'timber' | 'tower' | 'braces';
}
export const houseStyles: HouseStyle[] = [
  {slug:'colonial',name:'Colonial',floors:2,width:10.5,depth:7.1,upper:'full',roof:'gable',pitch:2.1,roofTone:'#554b44',facade:'#d9c5ad',trim:'#414c47',porch:'entry',detail:'shutters'},
  {slug:'contemporary',name:'Contemporary',floors:2,width:12.6,depth:8.1,upper:'left',roof:'flat',pitch:.31,roofTone:'#514e4a',facade:'#ded1bc',trim:'#3b484a',porch:'entry',garage:true},
  {slug:'mid-century',name:'Mid-century modern',floors:2,width:12.9,depth:6.6,upper:'right',roof:'shed',pitch:1.34,roofTone:'#5b5347',facade:'#bcaa91',trim:'#4a443a',porch:'entry',garage:true},
  {slug:'modernist',name:'Modernist',floors:2,width:11.4,depth:8.5,upper:'center',roof:'flat',pitch:.36,roofTone:'#746c60',facade:'#e7dfcf',trim:'#403d38',porch:'none'},
  {slug:'bungalow',name:'Bungalow',floors:1,width:8.8,depth:6.5,upper:'full',roof:'hip',pitch:1.85,roofTone:'#74594b',facade:'#e2d9bf',trim:'#42616a',porch:'wide'},
  {slug:'craftsman',name:'Craftsman',floors:1,width:11.9,depth:8.0,upper:'full',roof:'gable',pitch:2.5,roofTone:'#55524c',facade:'#bca98f',trim:'#463d34',porch:'wide',detail:'braces'},
  {slug:'split-level',name:'Split-level',floors:2,width:13.2,depth:7.5,upper:'left',roof:'hip',pitch:1.68,roofTone:'#6a5145',facade:'#cab9a0',trim:'#655a4f',porch:'entry',garage:true},
  {slug:'ranch',name:'Ranch',floors:1,width:14.7,depth:6.0,upper:'full',roof:'hip',pitch:1.30,roofTone:'#515c60',facade:'#d5bd9f',trim:'#50483f',porch:'entry',garage:true},
  {slug:'victorian',name:'Victorian',floors:2,width:10.5,depth:7.2,upper:'full',roof:'gable',pitch:2.6,roofTone:'#46565b',facade:'#dfcab0',trim:'#547274',porch:'wide',detail:'tower'},
  {slug:'tudor',name:'Tudor',floors:2,width:9.8,depth:7.8,upper:'full',roof:'gable',pitch:3.08,roofTone:'#67504a',facade:'#e2d6bc',trim:'#5a4435',porch:'entry',detail:'timber'},
];
export const modernHouseStyles: HouseStyle[] = [
  {slug:'garden-modern',name:'Garden Modern',floors:1,width:13.2,depth:12.6,upper:'full',roof:'flat',pitch:.32,roofTone:'#4c4740',facade:'#e9ddc6',trim:'#494236',porch:'entry'},
  {slug:'pavilion-modern',name:'Pavilion Modern',floors:1,width:17.5,depth:13.2,upper:'full',roof:'shed',pitch:.95,roofTone:'#4f5555',facade:'#d4cbb9',trim:'#343e3f',porch:'wide'},
  {slug:'terrace-modern',name:'Terrace Modern',floors:2,width:17.8,depth:13.7,upper:'right',roof:'flat',pitch:.44,roofTone:'#393e3b',facade:'#e8e1d3',trim:'#3d4845',porch:'entry'},
  {slug:'gallery-modern',name:'Gallery Modern',floors:2,width:21,depth:14.8,upper:'right',roof:'flat',pitch:.43,roofTone:'#31474d',facade:'#e4dfd0',trim:'#42575a',porch:'entry'},
];
export const deccanStyle: HouseStyle = {slug:'deccan-40',name:'Deccan Walnut Modern',floors:1,width:11.58,depth:8,
  upper:'full',roof:'flat',pitch:.36,roofTone:'#eee8de',facade:'#eae3d6',trim:'#302d29',porch:'none'};
export const walnutDuplexStyle: HouseStyle = {slug:'walnut-duplex',name:'Walnut Gallery Duplex',floors:2,width:9.14,depth:12.8,
  upper:'right',roof:'flat',pitch:.32,roofTone:'#ded5c8',facade:'#eee7dc',trim:'#34302d',porch:'none'};
export const findHouseStyle = (name: string) =>
  name === deccanStyle.name ? deccanStyle : name === walnutDuplexStyle.name ? walnutDuplexStyle :
    modernHouseStyles.find(style => style.name === name) ?? houseStyles.find(style => style.name === name);
