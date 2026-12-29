const fs = require('fs');
const path = require('path');
const outDir = path.join(__dirname, '..', 'src', 'assets');

// The same little wooden toys appear in the picture book, puzzles and driving scenes.
const ink = '#253d52';
const paints = {
  red: ['#ff5146', '#c93237', '#ff9973'],
  blue: ['#338ced', '#235ba9', '#7eddff'],
  yellow: ['#ffbb23', '#e7791d', '#ffe878'],
  green: ['#28b58f', '#117872', '#84e2ac'],
};
const group = (x, y, scale, drawing) => `<g transform="translate(${x} ${y}) scale(${scale})">${drawing}</g>`;
const dot = (x, y, r, color) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}"/>`;
const box = (x,y,w,h,r,color) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${color}"/>`;
const line = (d, color, w) => `<path d="${d}" stroke="${color}" stroke-width="${w}" fill="none"/>`;
const shape = (d, color) => `<path d="${d}" fill="${color}"/>`;
const many = (n, draw) => Array.from({length:n}, (_,i)=>draw(i)).join('');
const star = (x,y,s) => group(x,y,s,shape('M0 -14 4 -5 14 -4 7 3 9 13 0 8 -9 13 -7 3 -14 -4 -4 -5Z','#ffcf36'));
const gloss = (x,y,s) => group(x,y,s,shape('M0 -17 Q1 -1 13 0 Q1 1 0 17 Q-1 1 -13 0 Q-1 -1 0 -17','#fff'));
function save(name,w,h,body,scale=1,aspect='xMidYMid meet') {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w*scale}" height="${h*scale}" preserveAspectRatio="${aspect}" stroke-linecap="round" stroke-linejoin="round">
${body}
</svg>\n`;
  fs.writeFileSync(path.join(outDir,name+'.svg'),svg.replace(/[ \t]+$/gm, ''));
}
function wheel(x,y,r=24) {
  return group(x,y,r/24, `
    ${dot(0,0,24,'#1f3549')}${dot(0,-2,20,'#354f66')}
    ${line('M-16 -8 Q-12 -16 -4 -17','#59788b',3)}
    ${dot(0,0,13,'#d7e8e9')}${dot(0,1,9,'#8daebb')}${dot(0,0,5,'#fdfdf1')}`);
}
function beacon(x,y,blue) {
  return group(x,y,1,`
    ${box(0,0,24,21,9,ink)}${box(3,3,18,17,6,blue?'#32bcff':'#ff5348')}
    ${line('M8 10 Q8 7 11 7','#fff',3)}${box(-3,16,30,7,3,ink)}`);
}
function bodywork(color) {
  switch (color) {
    case 'red': return `
    ${box(13,26,100,48,9,'#ff5146')}
    ${box(22,35,66,32,4,'#ffe6c2')}
    ${line('M29 44H81M29 52H81M29 60H81','#af6853',2)}
    ${box(17,12,96,13,4,'#ffcd47')}
    ${line('M32 14V23M49 14V23M66 14V23M83 14V23M100 14V23',ink,3)}
    ${beacon(124,4,false)}
    ${line('M16 79H101','#ffefe3',7)}
    ${dot(87,89,12,'#ffd45c')}${dot(87,89,5,'#ff7764')}`;
    case 'blue': return `
    ${shape('M11 74Q10 60 26 57L49 33Q58 24 74 24H119V82H14Z','#faffff')}
    ${shape('M39 59L59 39Q63 35 72 35H97V59Z','#9de5ff')}
    ${box(11,71,100,24,7,'#24568e')}
    ${beacon(108,5,false)}${beacon(130,5,true)}
    ${star(85,80,.8)}`;
    case 'yellow': return `
    ${shape('M10 34H89L102 20H117L96 79H28Z','#ffb719')}
    ${line('M30 46L37 66M52 46L56 66M75 46V66','#da731e',6)}
    ${box(5,27,94,12,5,'#ffdd61')}${beacon(126,7,false)}`;
    default: return `
    ${box(9,12,94,79,14,'#15a58c')}
    ${line('M19 32Q19 22 30 22H84','#69dfb6',6)}
    ${dot(56,54,24,'#fff8d4')}
    ${shape('M43 60Q35 37 70 39Q77 68 48 66Z','#73ce66')}
    ${line('M42 70L61 51',ink,3)}`;
  }
}
function car(color,dirty=false) {
  const [paint,shade,light] = paints[color];
  const blue = color==='blue';
  const eye = x => group(x,49,1,`<ellipse rx="5.1" ry="7.6" fill="${ink}"/>${dot(1,-3,1.8,'white')}`);
  return `<g>
  <ellipse cx="99" cy="122" rx="92" ry="7" fill="#1a3952" opacity=".14"/>
  <g stroke="${ink}" stroke-width="3.8">
    ${box(11,58,170,43,11,shade)}
    ${bodywork(color)}
    ${shape('M104 98V36Q104 21 121 21H151Q166 21 174 39L187 67Q195 70 195 81V92Q195 101 185 101H114Z',blue?'#f8fdff':paint)}
    ${shape('M113 45Q113 32 125 32H149Q160 32 166 44L175 62Q176 67 169 67H122Q113 67 113 59Z','#d7f9fc')}
    ${box(4,84,17,14,5,'#fff3d9')}${box(173,87,25,13,6,'#deeced')}
    ${dot(185,76,7,'#ffe574')}
  </g>
  ${line('M115 27H150',blue?'#b8e7fd':light,4)}
  ${shape('M116 52V44Q116 35 126 35H143L121 64Q115 63 116 52Z','#fff')}
  ${eye(133)}${eye(158)}
  <ellipse cx="122" cy="59" rx="6" ry="3.3" fill="#ff9b8c"/>
  <ellipse cx="166" cy="59" rx="5" ry="3.3" fill="#ff9b8c"/>
  ${line('M140 58Q146 65 152 58',ink,2.8)}
  ${line('M112 76H124',ink,3)}
  ${color==='yellow'?wheel(31,102,20)+wheel(74,102,20):wheel(46,100)}
  ${wheel(148,100)}
  ${dirty?shape('M16 56Q29 43 39 61T65 71Q88 71 86 83T60 93Q51 79 31 85T16 56M91 55Q77 24 97 29T115 53Q107 66 91 55M158 87Q161 68 175 74T184 99Q164 109 158 87','#915d42'):''}
</g>`;
}
function garage(color) {
  const [paint,shade,light]=paints[color];
  return `<g stroke="${ink}" stroke-width="4">
  ${box(10,46,180,122,6,paint)}
  ${shape('M5 51L83 11Q100 2 117 11L195 51V66L100 25 5 66Z',shade)}
  ${shape('M12 61L100 21 188 61',paint)}
  ${box(30,63,140,104,3,'#365366')}
  ${line('M18 72V154M182 72V154',light,5)}
  ${box(4,162,192,12,5,'#fff3d6')}
  ${dot(100,43,12,'#fff7d5')}
</g>`;
}
const signal = `${box(42,97,16,128,7,ink)}${box(46,115,5,104,2,'#8597a6')}
${box(21,216,58,11,5,ink)}${box(5,3,90,173,32,ink)}${box(11,8,78,161,27,'#42576b')}
${many(3,i=>dot(50,37+i*52,24,'#1b2f43')+dot(50,38+i*52,19,'#2c4051'))}`;
for(const color of Object.keys(paints)) {
  save('car_'+color,200,135,car(color));
  save('car_'+color+'_big',200,135,car(color),1.4);
  save('garage_'+color,200,180,garage(color));
}
save('car_dirty',200,135,car('red',true));
for (const color of ['blue','yellow','green']) save('car_dirty_'+color,200,135,car(color,true));
save('signal',100,230,signal);

// Orchard, village and shore. Keep the horizon anchored to the play surface.
const cloud = (x,y,s) => group(x,y,s,shape('M0 0Q-5 -19 19 -19Q25 -49 56 -38Q78 -35 81 -15Q111 -20 111 0Z','#fffefa'));
const tree = (x,y,s,leaf='#2ea481')=>group(x,y,s,`
  ${box(-5,-56,10,60,4,'#966246')}
  ${shape('M0 -113C27 -113 52 -31 18 -21C-53 0 -35 -109 0 -113',leaf)}
  ${line('M-18 -62Q-16 -85 -6 -94','#ffffff50',7)}
  ${line('M0 -9V-49M0 -27L-13 -39','#81523c',5)}`);
const house = (x,y,s,roof)=>group(x,y,s,`
  ${box(0,-65,100,66,5,'#fff2cf')}${box(66,-103,12,37,1,'#bd785d')}
  ${shape('M-10 -61L42 -103Q50 -110 58 -103L110 -61Z',roof)}
  ${box(40,-38,20,39,8,'#b57955')}${box(12,-42,18,24,5,'#72bcce')}${box(70,-42,18,24,5,'#72bcce')}
  ${dot(50,-76,8,'#fff6ce')}`);
const flower = (x,y,s,color)=>group(x,y,s,`
  ${line('M0 0V-21M0 -6L-9 -12','#308968',4)}
  ${many(6,i=>`<g transform="rotate(${i*60} 0 -23)">${dot(0,-33,7,color)}</g>`)}
  ${dot(0,-23,7,'#ffbc30')}`);
const balloon = (x,y,s) => group(x,y,s,`
  ${line('M-15 21L-8 51H8L15 21','#995d3e',3)}
  ${box(-11,42,22,16,4,'#b9734a')}
  ${shape('M-11 30Q-72 -40 0 -48Q72 -40 11 30Z','#ff7253')}
  ${shape('M-5 30Q-31 -40 0 -48Q31 -40 5 30Z','#ffdf81')}
  ${line('M-23 -27L-27 -18','#fff6dd',5)}`);
const sky = `<defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="#79d7f7"/><stop offset="1" stop-color="#fff9cf"/></linearGradient></defs>
${box(0,0,1200,520,0,'url(#sky)')}
${cloud(-26,122,1.6)}${cloud(212,61,.85)}${cloud(835,115,1.5)}${cloud(1016,228,2.1)}${cloud(300,220,1.5)}
${shape('M0 315Q140 170 308 311Q410 120 615 323Q870 80 1070 302Q1130 250 1200 265V510H0Z','#91d6bb')}
${shape('M0 287Q170 256 397 390Q621 190 997 365Q1090 290 1200 307V525H0Z','#66be9b')}
${house(145,371,1,'#f07b53')}${house(254,374,.68,'#497e9c')}${house(768,366,.83,'#f07b53')}${house(859,363,1,'#4889a6')}
${many(14,i=>tree(i*92,402,0.6+(i*5%9)/10,i%2?'#469d78':'#58b561'))}
${shape('M0 357Q300 428 600 360T1200 345V800H0Z','#b8df76')}
${shape('M0 421Q260 348 615 450Q1043 335 1200 400V800H0Z','#93d576')}`;
const meadow = `${sky}
${balloon(126,190,1.05)}${tree(23,520,2.4)}${tree(1142,510,1.9,'#3d9e71')}${tree(1200,537,1.6)}
${many(32,i=>flower(i*39,485+(i*47)%284,.45+i%4*.14,['#fffbe8','#ff8771','#ffeb70'][i%3]))}`;
save('orchard',1200,800,meadow,1,'none');
save('village',1200,800,`${sky}
${dot(728,178,59,'#ffdb69')}${balloon(349,156,1.2)}
${tree(80,473,1.94)}${tree(680,465,1.28,'#61af50')}${tree(1159,455,2.1)}
${house(456,430,1.42,'#fa704d')}${house(608,425,.73,'#4388ae')}
${line('M0 448H1200M0 470H1200','#fff3d5',12)}
${many(24,i=>box(20+i*51,424,14,65,7,'#fff7de'))}
${many(32,i=>flower(i*39,505+(i*17)%22,.58+i%4*.12,i%3?'#fffbe8':'#ff8868'))}
${box(0,538,1200,215,0,'#5d7687')}${box(0,531,1200,10,0,'#fff6db')}
<path d="M-30 681H1240" stroke="#fff4c4" stroke-width="12" stroke-dasharray="94 68"/>
${box(0,744,1200,10,0,'#fff6db')}
${many(15,i=>flower(i*89,805+i%4*5,1.1,i%3?'#fffbe8':'#ff8868'))}`,1,'none');
const bubble = (x,y,r)=>group(x,y,r/40,`
  <circle r="38" fill="#d6faff77" stroke="#fff" stroke-width="4"/>
  ${line('M-25 -10Q-21 -24 -7 -26','white',7)}${line('M12 28Q23 24 27 12','#ffedac',4)}`);
const smallCar = (x,y,s,c) => group(x,y,s,car(c));
const road = `${box(0,119,320,61,0,'#7993a1')}<path d="M-10 164H340" stroke="#fff3c8" stroke-width="5" stroke-dasharray="35 26"/>`;
function scene(sky,grass='#9fdb7e') {
  return `${box(0,0,320,180,0,sky)}${cloud(13,53,.72)}${cloud(208,36,.87)}
    ${shape('M0 98Q64 53 182 105Q264 58 320 82V180H0Z',grass)}`;
}
const pictures = {
  signal: scene('#90dffe') + tree(18,117,.7)+road+smallCar(28,19,1.07,'red')+
    group(231,8,.69,signal+dot(50,37,20,'#ff5146')+dot(50,89,20,'#ffcf45')+dot(50,141,20,'#55e3a1')),
  'color-garage': scene('#ffdf96','#eac794')+group(18,12,.77,garage('red'))+group(143,16,.84,garage('blue'))+
    smallCar(130,66,.85,'blue'),
  'big-small': scene('#97e5d9')+tree(295,112,.7)+tree(20,117,.53)+smallCar(12,13,1.08,'yellow')+smallCar(199,90,.55,'yellow'),
  trace: box(0,0,320,180,0,'#b7e58f')+tree(42,103,.72)+tree(300,162,.78)+flower(250,149,.62,'#ff8484')+
    line('M-4 145C200 153 115 18 330 33','#65798b',58)+
    '<path d="M-4 145C200 153 115 18 330 33" stroke="#fff6c7" fill="none" stroke-dasharray="16 17" stroke-width="6"/>'+
    star(201,54,1.3)+star(265,32,1.28)+smallCar(30,48,.78,'green'),
  'car-wash':box(0,0,320,180,0,'#68d6ec')+smallCar(48,22,1.08,'blue')+
    bubble(68,88,33)+bubble(112,57,24)+bubble(57,33,13)+bubble(263,114,30)+bubble(280,61,15)+
    '<g transform="rotate(-21 109 66)">'+box(75,46,79,41,13,'#ec8d37')+box(75,39,79,38,12,'#ffde5d')+dot(90,51,5,'#efa731')+dot(130,64,6,'#efa731')+'</g>'+gloss(215,25,.9),
  puzzle: box(0,0,320,180,0,'#e4d3ff')+
    '<defs><clipPath id="back"><rect width="100" height="135"/></clipPath><clipPath id="front"><rect x="100" width="100" height="135"/></clipPath></defs>'+
    group(25,20,1.05,'<g clip-path="url(#back)">'+car('red')+'</g>')+
    group(61,20,1.05,'<g clip-path="url(#front)">'+car('red')+'</g>')+
    line('M148 33V56M148 124V147','#fff',6)+gloss(149,90,1.3),
  'lights-sound':box(0,0,320,180,0,'#334a82')+dot(264,46,27,'#ffe692')+dot(253,37,23,'#334a82')+
    gloss(35,35,.8)+gloss(198,25,.6)+gloss(300,89,.7)+road+shape('M181 104L320 70V164Z','#fffbb5')+smallCar(14,25,1,'blue'),
  'line-up':scene('#ffc794')+tree(139,95,.65)+house(221,97,.65,'#ff8353')+
    many(13,i=>box(i*27,125,12,38,4,'#cc8657'))+line('M0 132H320M0 153H320','#5b6a76',6)+
    smallCar(6,64,.5,'green')+smallCar(99,58,.55,'yellow')+smallCar(199,47,.64,'red'),
  'ball-pool':box(0,0,320,180,0,'#c6f2ff')+box(0,122,320,58,0,'#489dc8')+
    ['#ff8465','#37b684','#ffce39','#6096f6','#ed82b3'].map((c,i)=>{
      const x=44+i*58,y=[96,62,119,65,107][i];
      return dot(x,y,42,c)+dot(x-13,y-15,11,'#ffffff88');
    }).join(''),
  'bubble-pop':box(0,0,320,180,0,'#56b6de')+bubble(65,101,40)+bubble(96,36,18)+bubble(166,78,60)+bubble(239,130,30)+bubble(271,47,25)+gloss(195,37,.9),
  'flower-garden':scene('#a3e8ff')+dot(250,41,26,'#ffcf3b')+flower(66,149,2.6,'#fff9db')+flower(157,153,3.55,'#ff777e')+flower(245,157,2.27,'#847bee')+dot(145,66,4,ink)+dot(170,66,4,ink)+line('M150 78Q157 85 165 78',ink,3),
  'three-world':scene('#99e2ff')+shape('M133 88H179L312 180H8Z','#748998')+house(26,110,.67,'#ed6953')+tree(266,133,1)+tree(214,101,.52)+smallCar(85,61,.84,'red'),
};
// Bleed above and below the picture keeps faces inside both wide and square crops.
const lowerEdge = {
  signal:'#7993a1', 'color-garage':'#eac794', 'big-small':'#9fdb7e',
  'lights-sound':'#7993a1', 'line-up':'#9fdb7e', 'ball-pool':'#489dc8',
  'flower-garden':'#9fdb7e', 'three-world':'#9fdb7e',
};
for (const [name, drawing] of Object.entries(pictures)) {
  const skyColor = drawing.match(/fill="([^"]+)"/)[1];
  const edge = lowerEdge[name] || skyColor;
  const extension = name==='three-world' ? shape('M8 250H312L440 340H-120Z','#748998') : '';
  save('menu_'+name,320,320,box(0,0,320,160,0,skyColor)+box(0,160,320,160,0,edge)+
    group(0,70,1,drawing)+extension);
}


function generateWashSponge() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 300" width="300" height="300">
  <!-- Ground Shadow -->
  <ellipse cx="150" cy="246" rx="95" ry="9" fill="rgba(21, 51, 74, 0.16)" />

  <!-- Sponge Pink Base Layer -->
  <rect x="52" y="112" width="196" height="116" rx="34" fill="#FF8FA3" stroke="#15334A" stroke-width="6"/>

  <!-- Sponge Yellow Top Layer -->
  <rect x="52" y="74" width="196" height="110" rx="34" fill="#FFD166" stroke="#15334A" stroke-width="6"/>

  <!-- Sponge Pores (Organic Circles) -->
  <circle cx="88" cy="116" r="8" fill="#F4A261" opacity="0.65"/>
  <circle cx="128" cy="100" r="11" fill="#F4A261" opacity="0.65"/>
  <circle cx="172" cy="120" r="9" fill="#F4A261" opacity="0.65"/>
  <circle cx="212" cy="106" r="7" fill="#F4A261" opacity="0.65"/>
  <circle cx="108" cy="142" r="10" fill="#F4A261" opacity="0.65"/>
  <circle cx="152" cy="146" r="7" fill="#F4A261" opacity="0.65"/>
  <circle cx="192" cy="142" r="10" fill="#F4A261" opacity="0.65"/>

  <!-- Top Highlight -->
  <path d="M 86 86 Q 150 78 214 86" fill="none" stroke="#FFF3B0" stroke-width="6" stroke-linecap="round"/>
</svg>`;
}

function generateWashFoam() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 300" width="300" height="300">
  <!-- Cloud-like Soap Foam Cluster -->
  <circle cx="150" cy="142" r="64" fill="#FFFFFF" stroke="#15334A" stroke-width="6"/>
  <circle cx="104" cy="154" r="48" fill="#FFFFFF" stroke="#15334A" stroke-width="6"/>
  <circle cx="196" cy="154" r="48" fill="#FFFFFF" stroke="#15334A" stroke-width="6"/>
  <circle cx="152" cy="196" r="50" fill="#FFFFFF" stroke="#15334A" stroke-width="6"/>
  <circle cx="88" cy="204" r="40" fill="#FFFFFF" stroke="#15334A" stroke-width="6"/>
  <circle cx="214" cy="186" r="44" fill="#FFFFFF" stroke="#15334A" stroke-width="6"/>

  <!-- Soft Highlights -->
  <circle cx="100" cy="122" r="12" fill="#E3F2FD"/>
  <circle cx="176" cy="100" r="14" fill="#E3F2FD"/>
  <circle cx="146" cy="184" r="10" fill="#E3F2FD"/>
  <circle cx="206" cy="170" r="9" fill="#E3F2FD"/>
  <circle cx="84" cy="192" r="8" fill="#E3F2FD"/>
</svg>`;
}

function generateWashHose() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 300" width="300" height="300">
  <!-- Ground Shadow -->
  <ellipse cx="150" cy="252" rx="100" ry="9" fill="rgba(21, 51, 74, 0.16)" />

  <!-- Hose Coil (thick ring with dark outline) -->
  <circle cx="120" cy="168" r="80" fill="none" stroke="#15334A" stroke-width="38"/>
  <circle cx="120" cy="168" r="80" fill="none" stroke="#3997C9" stroke-width="26"/>
  <circle cx="120" cy="168" r="54" fill="#BFE3F5"/>

  <!-- Coil Highlight -->
  <path d="M 64 148 A 80 80 0 0 1 152 90" fill="none" stroke="#FFFFFF" stroke-width="10" stroke-linecap="round" opacity="0.55"/>

  <!-- Nozzle -->
  <path d="M 190 128 L 226 114 L 240 140 L 204 154 Z" fill="#FFD740" stroke="#15334A" stroke-width="6" stroke-linejoin="round"/>
  <path d="M 226 114 L 240 140" stroke="#F9A825" stroke-width="3" stroke-linecap="round"/>

  <!-- Water Drops -->
  <circle cx="258" cy="126" r="7" fill="#65CFFF" stroke="#15334A" stroke-width="3"/>
  <circle cx="272" cy="142" r="5" fill="#65CFFF" stroke="#15334A" stroke-width="2.5"/>
</svg>`;
}

function generateWashTowel() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 300" width="300" height="300">
  <!-- Ground Shadow -->
  <ellipse cx="150" cy="242" rx="100" ry="9" fill="rgba(21, 51, 74, 0.16)" />

  <!-- Towel Body -->
  <rect x="50" y="66" width="200" height="164" rx="28" fill="#B3E5FC" stroke="#15334A" stroke-width="7"/>

  <!-- Fold Lines -->
  <path d="M 50 128 Q 150 110 250 128" fill="none" stroke="#FFFFFF" stroke-width="6" opacity="0.8"/>
  <path d="M 50 152 Q 150 134 250 152" fill="none" stroke="#FFFFFF" stroke-width="5" opacity="0.6"/>

  <!-- Corner Stitching -->
  <path d="M 76 92 L 96 92 M 76 92 L 76 112" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round" opacity="0.8"/>
  <path d="M 204 92 L 224 92 M 224 92 L 224 112" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round" opacity="0.8"/>

  <!-- Edge Hem -->
  <rect x="50" y="198" width="200" height="32" rx="16" fill="#4FC3F7" stroke="#15334A" stroke-width="5"/>
</svg>`;
}

function generateParking(isBig) {
  const w = isBig ? 420 : 320;
  const h = isBig ? 260 : 220;
  const lw = isBig ? 356 : 268;
  const lh = isBig ? 196 : 150;
  const lx = isBig ? 32 : 26;
  const ly = isBig ? 32 : 26;
  const stopW = isBig ? 280 : 210;
  const stopX = isBig ? 70 : 55;
  const stopY = isBig ? 56 : 46;
  const chevY = isBig ? 232 : 196;
  const chevW = isBig ? 16 : 12;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
  <!-- Ground -->
  <rect x="10" y="10" width="${w - 20}" height="${h - 20}" rx="18" fill="#DEE6EA" stroke="#15334A" stroke-width="6"/>

  <!-- White Parking Line -->
  <rect x="${lx}" y="${ly}" width="${lw}" height="${lh}" rx="10" fill="none" stroke="#FFFFFF" stroke-width="16"/>

  <!-- Wheel Stop Bar -->
  <rect x="${stopX}" y="${stopY}" width="${stopW}" height="20" rx="10" fill="#90A4AE" stroke="#15334A" stroke-width="4"/>
  <rect x="${stopX}" y="${stopY}" width="${stopW}" height="8" rx="4" fill="#B0BEC5"/>

  <!-- Entry Chevrons -->
  <path d="M ${w / 2} ${chevY} L ${w / 2 - chevW} ${chevY - 22} L ${w / 2 + chevW} ${chevY - 22} Z" fill="#8BC34A" stroke="#15334A" stroke-width="3"/>
  <path d="M ${w / 2} ${chevY - 26} L ${w / 2 - chevW} ${chevY - 48} L ${w / 2 + chevW} ${chevY - 48} Z" fill="#8BC34A" stroke="#15334A" stroke-width="3"/>
</svg>`;
}

// Generate Wash Tools
fs.writeFileSync(path.join(outDir, 'wash_sponge.svg'), generateWashSponge());
fs.writeFileSync(path.join(outDir, 'wash_foam.svg'), generateWashFoam());
fs.writeFileSync(path.join(outDir, 'wash_hose.svg'), generateWashHose());
fs.writeFileSync(path.join(outDir, 'wash_towel.svg'), generateWashTowel());

// Generate Parking Spaces
fs.writeFileSync(path.join(outDir, 'parking_big.svg'), generateParking(true));
fs.writeFileSync(path.join(outDir, 'parking_small.svg'), generateParking(false));
