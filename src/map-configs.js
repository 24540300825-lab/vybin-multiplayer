// Cấu hình "hình học/gameplay" riêng cho từng map — DỮ LIỆU THUẦN, không có logic.
// Thêm map mới: thêm 1 khối vào đây (cùng id với MAP_LIST trong maps.js). Ý nghĩa các trường: xem docs/EXTENDING.md.
import {houseLevel} from './house.js';
import {rooftopSeason} from './season/calendar.js';
export const MAP_CONFIGS = {
  // ===== 3 phòng trong nhà (đi vào từ vườn). Toạ độ phòng luôn x 0..10, z -8..0 (mặt cắt mở về phía camera +z) =====
  // ext: dùng lại map ngoài vườn quanh nhà — dx/dz dời ngoại cảnh cho khớp (phòng Vy/Bin nằm lệch ±10m so với phòng khách),
  //      hide = các mảng vỏ nhà của CHÍNH cánh đang đứng (bị cắt để nhìn vào), roofX = tâm mái cánh đó (mái dựng bằng instancing).
  // triCol: va chạm theo tam giác thật (đồ đạc gộp khối). tv: {node, mat?, inset} mặt màn TV (inset = khoảng viền đen chừa quanh mặt sáng); sofa: {node, seatY} sofa liền khối → tự chia 2 chỗ ngồi.
  // doors: ghim chuyển map {node, to, label}; spawnFrom[mapVừaRời] = [x, z, yaw, tầng(0/1)] — xuất hiện ngay chỗ cửa đã đi qua.
  living:{name:'Phòng khách',lightK:.84,wallMats:['CH_wall','CH_plaster'],hide:/^Plane002$/,chairFlip:true,glass:{front:{x0:0.15,x1:9.85,z:0.25,y0:0,y1:5.9},top:{x0:0.15,x1:9.85,z0:-7.85,z1:0.25,y:5.9}},treadNames:['Stair_Treads','StairR_Treads'],mezz:['Mezz_Floor','Mezz_Ext_Floor'],seat:'Chair_Seat',chair:/^Desk_Chair\d*$/,walk0:[0.3,9.7,-7.6,-0.2],l1:[0.22,9.78,-7.6,-4.25],cl1:[0.4,9.6,-7.6,-4.3],garden:false,tint:{CH_floor:0xdcb88e},gtex:'Plane',out:/^__none__$/,lift:0,
    ext:{dx:0,dz:0,hide:/^(Door_Main|Entrance_Hood|Facade_Living_Front|Glass_Living_Front|Interior_Living|Roof_Living)/,roofX:5,hideL2:/^(L2_Living$|L2_Upgrade_Living_Front|L2_Upgrade_Entrance)/},
    // cầu thang xoắn trên gác lên Phòng Game (vẽ trong ngoại cảnh L2: L2_Link_Living_Game)
    doorsL2:[{at:[3.35,4.6,-6.45],to:'game',label:'Lên Phòng Game'}],
    spots:[{node:'Cooktop',label:'Nấu ăn cùng nhau'}],
    doors:[{node:'Doormat',to:'exterior',label:'Ra vườn'},{node:'GD_Door_Entrance_Leaf',to:'bin',label:'Phòng Bin'},{node:'GD_Door_Entrance_Leaf001',to:'vy',label:'Phòng Vy'}],
    spawnFrom:{exterior:[4.2,-0.9,Math.PI,0],bin:[0.85,-6.95,Math.PI/2,1],vy:[9.15,-6.95,-Math.PI/2,1],game:[4.45,-6.45,0,1]}},
  vy:{name:'Phòng Vy',triCol:true,wallMats:['FWS_wall'],glass:{front:{x0:0.15,x1:9.85,z:1.12,y0:0,y1:5.9},top:{x0:0.15,x1:9.85,z0:-7.85,z1:1.12,y:5.9}},seam:[{x0:0,x1:0.15,z0:-0.02,z1:1.12,y0:0,y1:6.28,inner:'FWS_wall',side:'px'},{x0:9.85,x1:10.05,z0:-0.02,z1:1.12,y0:0,y1:6.28,inner:'FWS_wall',side:'nx'}],tv:{node:'TV_Unit001',inset:0},sofa:{node:'Sofa',seatY:0.5},treadNames:['Stair'],mezz:['Mezzanine'],seat:'Desk_Chair',chair:/^Desk_Chair$/,chairToward:'Desk',walk0:[0.3,9.7,-7.6,0.85],l1:[0.22,9.78,-7.6,-4.0],cl1:[0.4,9.6,-7.6,-4.05],garden:false,gtex:'Plane',out:/^__none__$/,lift:0,
    ext:{dx:-10,dz:2,hide:/^(Facade_Vy_Front|Facade_Vy_Nook|Facade_Vy_Sides_Back|Glass_Vy_Front|Glass_Vy_Nook|Glass_Vy_Sides_Back|Interior_Vy)/,roofX:15,hideL2:/^(L2_Vy$|L2_Upgrade_Vy_Front)/},
    doorsL2:[{at:[2.85,4.6,-5.9],to:'memory',label:'Lên Phòng kỷ niệm'}],
    spots:[{node:'Cooktop',label:'Nấu ăn cùng nhau'}],
    doors:[{node:'Door_Entrance_Leaf',to:'living',label:'Phòng khách'}],
    spawnFrom:{memory:[3.9,-5.9,0,1],default:[0.85,-4.95,Math.PI/2,1]}},
  bin:{name:'Phòng Bin',lightK:1.06,camMirror:true,triCol:true,wallMats:['CH_wall'],glass:{front:{x0:0.15,x1:9.85,z:0.45,y0:0,y1:5.9},top:{x0:0.15,x1:9.85,z0:-7.85,z1:0.45,y:5.9}},seam:[{x0:9.85,x1:10.05,z0:-0.02,z1:0.88,y0:0,y1:6.28,inner:'CH_wall',side:'nx'},{x0:-0.05,x1:0.15,z0:-0.02,z1:0.45,y0:0,y1:6.28,inner:'CH_wall',side:'px'}],hide:/^Roof$/,cutTop:{node:/^Front_Frame$/,y:5.5},tv:{node:'TV_Unit',mat:'CH_screen',inset:0},sofa:{node:'Sofa',seatY:0.5},treadNames:['Stair'],mezz:['Mezzanine'],seat:'Desk_Chair',chair:/^Desk_Chair$/,chairToward:'Desk',walk0:[0.3,9.7,-7.6,0.18],l1:[0.22,9.78,-7.6,-4.0],cl1:[0.4,9.6,-7.6,-4.05],garden:false,gtex:'Plane',out:/^__none__$/,lift:0,
    ext:{dx:10,dz:2,hide:/^(Facade_Bin_Front|Facade_Bin_Nook|Facade_Bin_Sides_Back|Glass_Bin_Front|Glass_Bin_Nook|Glass_Bin_Sides_Back|Interior_Bin)/,roofX:-5,hideL2:/^(L2_Bin$|L2_Upgrade_Bin_Front)/},
    doorsL2:[{at:[4.7,4.6,-6.2],to:'workshop',label:'Lên Xưởng thủ công'}],
    spots:[{node:'Cooktop',label:'Nấu ăn cùng nhau'}],
    doors:[{node:'Door_Entrance_Leaf',to:'living',label:'Phòng khách'}],
    spawnFrom:{workshop:[5.75,-6.2,0,1],default:[9.15,-4.95,-Math.PI/2,1]}},
  // ===== NHÀ L2 — tầng trên (chỉ mở khi nhà ≥ L2, xem src/house.js). Phòng 1 tầng (không gác/cầu thang), sàn y=0, mặt trước z=0 mở về camera.
  // Cùng 1 ngoại cảnh map-exterior-l2 cho mọi map; ext.dx/dy/dz đặt phòng đúng vị trí trong nhà L2 (dy = cao độ tầng). hide: tường trước/vỏ của chính phòng + phần nhà phía trên; roofX: mái ngói (instancing) của chính phòng.
  // spots: điểm hoạt động (ghim ⭐) — trò chơi/tiện ích làm sau, hiện tại báo "Sắp có".
  // Phòng Game: phủ hết mái phòng khách, cao 2 tầng (gác lửng phía sau ở +2.8 m, cầu thang thẳng bên phải). Các máy: ghim ⭐ "Sắp có" (trò chơi làm sau).
  game:{name:'Phòng Game',lampAdd:[[2.0,2.3,-1.6,2.0],[8.6,2.3,-2.4,2.0],[7.4,3.9,-7.0,2.0]],triCol:true,flat:true,wallMats:['L2_Wall_Plaster','L2_Wall_Teal'],glass:{front:{x0:0.2,x1:10.3,z:0.02,y0:0,y1:5.6},top:{x0:0.2,x1:10.3,z0:-8.93,z1:0.02,y:5.6}},
    tv:{node:'TV_Unit',mat:'CH_screen',inset:0},sofa:{node:'Sofa',seatY:0.5},treadNames:['Stair'],mezz:['Mezzanine'],
    walk0:[0.35,10.15,-8.85,-0.3],l1:[0.25,10.25,-8.85,-5.05],cl1:[0.4,10.1,-8.8,-5.1],garden:false,gtex:'Plane',out:/^__none__$/,lift:0,
    ext:{dx:0.25,dy:-7.12,dz:-0.88,hide:/^(L2_Game_|L2_Greenhouse|L2_Roof_|L2_Link_Living_Game)/},
    // lỗ cầu thang xoắn xuống phòng khách (khớp cầu thang trên gác phòng khách) · cầu thang xoắn trên gác lên sân thượng / Vườn kính
    doors:[{at:[3.6,1.3,-7.33],to:'living',label:'Xuống phòng khách'},{node:'Spiral_Stair',to:'greenhouse',label:'Lên Vườn kính'}],
    spots:[{node:'Air_Hockey',label:'Khúc côn cầu',id:'hockey'},{node:'Caro_Table',label:'Cờ caro',id:'caro'},
      {node:'Basketball_1',label:'Bóng rổ',id:'bball'},{node:'Basketball_2',label:'Bóng rổ',id:'bball'},{node:'Quiz_Booth',label:'Ai hiểu ai hơn',id:'quiz'},
      {node:'Score_Board',label:'Bảng điểm VY–BIN',id:'board'},
      {node:'Arcade_Pong',label:'Pong'},{node:'Arcade_Tetris',label:'Xếp gạch đối kháng'},{node:'Arcade_Snake',label:'Rắn săn mồi đôi'},
      {node:'Dance_Machine',label:'Máy nhảy'},{node:'Connect4',label:'Thả cờ 4 hàng'},{node:'Dartboard',label:'Phi tiêu'},
      {node:'Foosball',label:'Bi lắc'},{node:'Card_Table',label:'Cờ vua'}],
    spawnFrom:{greenhouse:[1.7,-7.4,Math.PI/2,1],default:[3.6,-6.3,0,0]}},
  workshop:{name:'Xưởng thủ công',lampAdd:[[1.4,2.4,-3.4,2.0],[6.4,2.6,-3.2,2.0],[4.0,2.9,-.7,2.4]],triCol:true,flat:true,wallMats:['L2_Wall_Plaster'],glass:{front:{x0:0.2,x1:8.3,z:0.02,y0:0,y1:3.25},top:{x0:0.2,x1:8.3,z0:-5.05,z1:0.02,y:3.25}},
    treadNames:[],mezz:[],walk0:[0.35,8.15,-4.85,3.8],l1:[0,0,0,0],cl1:[0,0,0,0],garden:false,gtex:'Plane',out:/^__none__$/,lift:0,
    ext:{dx:9.35,dy:-6.52,dz:5.0,hide:/^(L2_Workshop_|L2_Bin_Pergola|L2_Link_Bin_Workshop)/},lvNodes:[[4,/^Stair_Up$/]],
    camMirror:true,
    doors:[{at:[4.05,1.3,-3.2],to:'bin',label:'Xuống phòng Bin'}],
    spots:[{node:'Craft_Table',label:'Chế tạo',open:'craft'},{node:'Easel',label:'Vẽ tranh cùng nhau'},{at:[4.2,1.25,1.95],label:'Bữa tối đôi'}],
    spawnFrom:{default:[5.25,-3.2,0,0]}},
  memory:{name:'Phòng kỷ niệm',lampAdd:[[2.6,2.3,-4.2,2.0],[4.6,2.3,-4.2,2.0],[1.9,2.4,-1.4,2.0],[5.4,2.8,-1.6,2.4]],triCol:true,flat:true,wallMats:['L2_Wall_Plaster','L2_Wall_Blush'],glass:{front:{x0:0.2,x1:8.3,z:0.02,y0:0,y1:3.25},top:{x0:0.2,x1:8.3,z0:-5.05,z1:0.02,y:3.25}},
    sofa:{node:'Sofa',seatY:0.5},treadNames:[],mezz:[],seat:'Desk_Chair',chair:/^Desk_Chair$/,chairToward:'Desk',
    walk0:[0.35,8.15,-4.85,3.8],l1:[0,0,0,0],cl1:[0,0,0,0],garden:false,gtex:'Plane',out:/^__none__$/,lift:0,
    ext:{dx:-10.85,dy:-6.52,dz:5.0,hide:/^(L2_Memory_|L2_Link_Vy_Memory)/},lvNodes:[[3,/^Stair_Up$/]],
    doors:[{at:[2.0,1.3,-2.9],to:'vy',label:'Xuống phòng Vy'}],
    spots:[{node:'Memory_Wall',label:'Tường kỷ niệm'},{node:'Mailbox',label:'Hộp thư'},{node:'Savings_Jar',label:'Quỹ chung'}],
    spawnFrom:{default:[2.0,-1.8,0,0]}},
  greenhouse:{name:'Vườn kính',glassRoom:true,triCol:true,flat:true,wallMats:[],glass:{front:{x0:0.1,x1:6.1,z:0.02,y0:0,y1:2.9},top:{x0:0.1,x1:6.1,z0:-3.75,z1:0.02,y:2.9}},
    treadNames:[],mezz:[],walk0:[0.3,5.9,-3.1,2.0],l1:[0,0,0,0],cl1:[0,0,0,0],garden:false,gtex:'Plane',out:/^__none__$/,lift:0,
    ext:{dx:-1.9,dy:-12.94,dz:4.3,hide:/^L2_Greenhouse/},
    doors:[{at:[-1.25,1.0,-3.02],to:'game',label:'Xuống cầu thang (Phòng Game)'}],   // nắp cầu thang xoắn trên sân thượng, cạnh nhà kính
    spots:[{node:'Planter_Beds',label:'Tưới cây'},{node:'Record_Player',label:'Nghe nhạc cùng nhau'}],
    spawnFrom:{default:[3.1,-0.9,Math.PI,0]}},
  // Sân vườn ngoài nhà: 1 mặt phẳng, không cầu thang/gác/ghế/giường. Số liệu đo từ EXTERIOR.glb (mét, hệ toạ độ thế giới).
  exterior:{name:'Vườn ngoài nhà',outdoor:true,floorY:-0.2,
    walk0:[-23.8,33.8,-24.2,13.55],l1:[0,0,0,0],cl1:[0,0,0,0],camBox:[-31,41,-32,21],
    grid:{x0:-26,z0:-26.5,c:0.125,W:496,H:340},
    spawn:{vy:[4.3,2.4,0],bin:[5.7,2.4,0]},      // vừa bước ra khỏi cửa chính (hiên trước nhà), quay mặt ra vườn/cổng
    porch:[-10.5,20.5,0.9,4.2],porchMax:0.6,   // hiên + bục thềm trước nhà: nhân vật bước lên theo mặt thật
    dropTrees:[[9.0,11.9]],
    noPlant:[[-10.3,-0.05,-10.4,-1.05],[-0.25,10.25,-8.35,0.95],[10.05,20.3,-10.4,-1.05]],   // lòng 3 cánh nhà (bin / phòng khách / vy): bỏ cây cỏ mọc lọt vào trong
    fence:[-24.41,34.41,-24.76,14.31,5],                      // mặt ngoài hàng rào x0,x1,z0,z1 + x tâm cổng (để rải cây ra ngoài, chừa lối trước cổng)
    block:/^(Facade_|Foundation_)/,blockSmall:/^(rock-|tree-)/,
    garden:false,hideFlat:false,out:/^__none__$/,gtex:'Plane',lift:0,farR:150,
    doorTo:'living',doorLabel:'Vào nhà'}
};

// ===== MÙA GIÁNG SINH (src/season/calendar.js → rooftop, chỉ nhà L2): sân thượng thành "tầng Nhà Giáng sinh" =====
// Nhà gỗ ở giữa (to nhất) + ban công trước + 2 bãi trống hai bên (trái: photobooth, phải: cưỡi tuần lộc — làm sau, hiện ghim "Sắp có").
// Vỏ ngoài + sàn thấy từ mọi map L2 = assets/season-christmas-house.glb (gốc 'exterior@L2-2'); Vườn kính + lounge sân thượng ẩn trong mùa.
// 2 map: xmasdeck = sân thượng / ban công (sàn = y 0 · toạ độ = thế giới x+9.6, z−2.0) · xmasin = trong nhà, cắt mặt trước + mái (x+0.7, z+2.7).
// Cầu thang xoắn của Phòng Game lên thẳng góc sau-trái trong nhà (cùng toạ độ thế giới 0.65, 7.32); cửa chính ra ban công.
export const XMAS_MAPS = {
  xmasdeck:{name:'Sân thượng Giáng sinh',room:[0.25,31.0,-13.1,0.0,4.0,true],triCol:true,flat:true,wallMats:[],treadNames:[],mezz:[],hide:/^COL_/,
    walk0:[0.4,30.9,-13.01,-0.12],
    // sàn = khối giữa + bãi trái, và SÂN TUẦN LỘC 90° (cổng quay ra +x): sàn x 20.6..31.02, z −13.13..−4.43, nối lối vào x 19.95..22.28
    walkAny:[[0.4,20.75,-12.25,-0.12],[19.95,22.28,-4.7,-2.6],[20.6,30.9,-13.01,-4.55]],
    solid:[[22.35,28.25,-9.5,-7.7]],   // xe + 2 tuần lộc đang đậu (xmas-ride.js PARK, mũi quay ra cổng)
l1:[0,0,0,0],cl1:[0,0,0,0],garden:false,gtex:'Plane',out:/^__none__$/,lift:0,
    ext:{dx:9.6,dy:-13.06,dz:-2.0,hideSeason:/XM_|XMD\d_/},
    // hiên + 2 bậc thềm (mesh Walk_XM_Porch): đi lên được, cao độ theo từng bậc
    raise:[[12.9,16.3,-2.66,-2.33,0.15],[12.9,16.3,-2.96,-2.66,0.30],[12.76,16.44,-4.42,-2.96,0.45]],
    doors:[{at:[14.6,1.6,-4.25],to:'xmasin',label:'Vào Nhà Giáng sinh'}],
    // VIBE LAB PHOTOBOOTH (bãi trái): ghim ở cửa vòm → đi tới trước cửa rồi mở chế độ chụp ảnh có sẵn (src/features/photo.js, id 'photobooth').
    // Không đi vào trong booth (COL_Photobooth chặn cửa); thoát chụp ảnh (Esc) là đứng lại ngay trước cửa.
    spots:[{at:[2.25,2.0,-6.75],label:'Vào photobooth',id:'photobooth'},{at:[24.9,1.1,-6.13],label:'Cưỡi tuần lộc',id:'xmas_reindeer'}],
    spawnFrom:{xmasin:[14.6,-3.75,0,0],default:[14.6,-1.4,Math.PI,0]}},
  xmasin:{name:'Nhà Giáng sinh',room:[0,11.4,-7.4,0.35,3.3],triCol:true,flat:true,wallMats:[],treadNames:[],mezz:[],hide:/^COL_/,
    glass:{front:{x0:0.1,x1:11.3,z:0.33,y0:0,y1:3.3},top:{x0:0.1,x1:11.3,z0:-7.35,z1:0.33,y:3.3}},
    walk0:[0.25,11.15,-7.15,0.22],l1:[0,0,0,0],cl1:[0,0,0,0],garden:false,gtex:'Plane',out:/^__none__$/,lift:0,
    ext:{dx:0.7,dy:-13.51,dz:2.7,hideSeason:/^(XM_House|XM_Door|Walk_XM|XMD4_(Eave|Facade|Gable|Porch)|XMD6_(Fascia|Gable|Porch|Star|Small_Contact)|XMD7_Melted|XMD8_NeedleSprays_XM_House)/,
      cutSeason:{node:/^XMD8_EdgeLighting/,y:.45}},   // ban công nhìn từ trong nhà = đúng ban công thật; dải đèn của nhà chỉ giữ phần chân tường (phần trên viền mái, mà mái đang được cắt)
    doors:[{at:[2.25,1.25,-4.62],to:'game',label:'Xuống Phòng Game'},{at:[5.7,1.25,0.05],to:'xmasdeck',label:'Ra ban công'}],
    spots:[{node:'XM_In_Tree',label:'Trang trí cây thông',id:'xmas_tree'},{node:'XM_In_GiftBench',label:'Gói quà',id:'xmas_gifts'},
      {node:'XM_In_Hearth',label:'Sưởi ấm bên lò sưởi',id:'xmas_fire'},{node:'XM_In_Easel',label:'Vẽ tranh',id:'xmas_paint'},
      {node:'XM_In_CardDresser',label:'Viết thiệp',id:'xmas_cards'}],
    spawnFrom:{game:[2.35,-4.62,Math.PI/2,0],xmasdeck:[5.7,-0.75,Math.PI,0],default:[5.7,-0.75,Math.PI,0]}},
};
if (rooftopSeason(houseLevel())) {
  Object.assign(MAP_CONFIGS, XMAS_MAPS);
  // cầu thang xoắn Phòng Game lên thẳng trong Nhà Giáng sinh (thay Vườn kính); Phòng Game / Xưởng / Phòng kỷ niệm ẩn phần tầng Giáng sinh che phòng mình
  MAP_CONFIGS.game = {...MAP_CONFIGS.game, doors: MAP_CONFIGS.game.doors.map(d => d.to === 'greenhouse' ? {...d, to: 'xmasin', label: 'Lên Nhà Giáng sinh'} : d),
    spawnFrom: {...MAP_CONFIGS.game.spawnFrom, xmasin: MAP_CONFIGS.game.spawnFrom.greenhouse}, ext: {...MAP_CONFIGS.game.ext, hideSeason: /XM_|XMD\d_/}};
  MAP_CONFIGS.workshop = {...MAP_CONFIGS.workshop, ext: {...MAP_CONFIGS.workshop.ext, hideSeason: /XM_|XMD\d_/}};
  MAP_CONFIGS.memory = {...MAP_CONFIGS.memory, ext: {...MAP_CONFIGS.memory.ext, hideSeason: /^(XM_PadR|XM_Deck_|XM_Ride_Terrace|XMD\d_)/}};
}
