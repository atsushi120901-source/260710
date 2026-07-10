import * as THREE from 'three';

/* =========================================================
   NEON CITY 2088 — オープンワールド未来都市探索ゲーム
   〜 黄昏のサンセット・シティ 〜
   ========================================================= */

// ---------- 基本設定 ----------
const CITY = {
  blocks: 12,          // 片側のブロック数（12x12 グリッド）
  blockSize: 60,       // 1ブロックの一辺
  roadWidth: 16,       // 道路幅
};
CITY.cell = CITY.blockSize + CITY.roadWidth;
CITY.half = CITY.blocks * CITY.cell / 2;

const scene = new THREE.Scene();
// 夕暮れの霞 — 遠景がオレンジのもやに溶ける
scene.fog = new THREE.FogExp2(0xd08a5f, 0.0016);

const camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.1, 3000);
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
document.getElementById('app').appendChild(renderer.domElement);

// ---------- 太陽の方向（低い西日） ----------
const SUN_DIR = new THREE.Vector3(-0.55, 0.10, -0.80).normalize();

// ---------- 空：夕焼けドーム ----------
function makeSkyTexture() {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 1024;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 1024);
  grad.addColorStop(0.00, '#2e3a5e'); // 天頂：くすんだ青
  grad.addColorStop(0.35, '#6e5a78'); // 紫がかった中空
  grad.addColorStop(0.52, '#a06a70');
  grad.addColorStop(0.62, '#cf7a5a');
  grad.addColorStop(0.72, '#ff9b4e'); // 夕焼けのオレンジ
  grad.addColorStop(0.80, '#ffbd6e'); // 地平線近くの明るい帯
  grad.addColorStop(0.86, '#ff9e4a');
  grad.addColorStop(1.00, '#5a3226'); // 地平線下
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 1024);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const skyGeo = new THREE.SphereGeometry(1500, 32, 24);
const skyMat = new THREE.MeshBasicMaterial({ map: makeSkyTexture(), side: THREE.BackSide, fog: false });
scene.add(new THREE.Mesh(skyGeo, skyMat));

// 太陽本体とグロー
function makeGlowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  grad.addColorStop(0.0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.18, 'rgba(255,225,175,0.85)');
  grad.addColorStop(0.5, 'rgba(255,165,85,0.28)');
  grad.addColorStop(1.0, 'rgba(255,140,60,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
{
  const glowTex = makeGlowTexture();
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTex, color: 0xffb46a, transparent: true, opacity: 0.9,
    blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
  }));
  halo.scale.set(1100, 1100, 1);
  halo.position.copy(SUN_DIR).multiplyScalar(1350);
  scene.add(halo);
  const core = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTex, color: 0xfff2d0, transparent: true,
    blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
  }));
  core.scale.set(320, 320, 1);
  core.position.copy(SUN_DIR).multiplyScalar(1340);
  scene.add(core);
}

// ---------- 環境マップ（ガラスのビルが夕焼けを反射する） ----------
{
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.add(new THREE.Mesh(skyGeo, skyMat.clone()));
  const envSun = new THREE.Mesh(
    new THREE.SphereGeometry(70, 16, 16),
    new THREE.MeshBasicMaterial({ color: 0xffe8c0 })
  );
  envSun.position.copy(SUN_DIR).multiplyScalar(1200);
  envScene.add(envSun);
  scene.environment = pmrem.fromScene(envScene, 0.04).texture;
  pmrem.dispose();
}

// ---------- ライティング ----------
scene.add(new THREE.HemisphereLight(0xc09a90, 0x352a34, 0.85));
const sun = new THREE.DirectionalLight(0xffa054, 2.4);
sun.position.copy(SUN_DIR).multiplyScalar(600);
scene.add(sun);
// 反対側からの弱い照り返し（日陰面が黒く潰れないように）
const bounce = new THREE.DirectionalLight(0x9a6a7a, 0.5);
bounce.position.set(-SUN_DIR.x, 0.3, -SUN_DIR.z).multiplyScalar(600);
scene.add(bounce);
const playerLight = new THREE.PointLight(0xffcc88, 0.8, 40, 1.8);
scene.add(playerLight);

// ---------- テクスチャ生成（Canvas製・外部アセット不要） ----------
function makeWindowTexture(hue) {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#0a0a10';
  g.fillRect(0, 0, 128, 256);
  for (let y = 4; y < 252; y += 12) {
    for (let x = 4; x < 124; x += 10) {
      if (Math.random() < 0.45) {
        const lit = Math.random();
        const l = lit > 0.75 ? 62 : 38;
        g.fillStyle = `hsl(${hue + (Math.random() * 24 - 12)}, 90%, ${l}%)`;
        g.fillRect(x, y, 6, 8);
      }
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.NearestFilter;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeRoadTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#1a161c';
  g.fillRect(0, 0, 256, 256);
  // センターの発光ライン（琥珀色の LED ストリップ）
  g.strokeStyle = 'rgba(255,205,140,0.95)';
  g.lineWidth = 4;
  g.setLineDash([26, 22]);
  g.beginPath(); g.moveTo(128, 0); g.lineTo(128, 256); g.stroke();
  // 路肩ライン
  g.setLineDash([]);
  g.strokeStyle = 'rgba(255,130,58,0.6)';
  g.lineWidth = 3;
  g.beginPath(); g.moveTo(10, 0); g.lineTo(10, 256); g.stroke();
  g.beginPath(); g.moveTo(246, 0); g.lineTo(246, 256); g.stroke();
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeBillboardTexture(lines, hue) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 256;
  const g = c.getContext('2d');
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  let frame = 0;
  function draw() {
    frame++;
    g.fillStyle = 'rgba(6,4,14,1)';
    g.fillRect(0, 0, 512, 256);
    const grad = g.createLinearGradient(0, 0, 512, 256);
    grad.addColorStop(0, `hsla(${hue},100%,55%,0.18)`);
    grad.addColorStop(1, `hsla(${hue + 60},100%,55%,0.18)`);
    g.fillStyle = grad;
    g.fillRect(0, 0, 512, 256);
    g.strokeStyle = `hsl(${hue},100%,60%)`;
    g.lineWidth = 6;
    g.strokeRect(6, 6, 500, 244);
    // スキャンライン
    g.fillStyle = 'rgba(255,255,255,0.05)';
    for (let y = (frame * 2) % 8; y < 256; y += 8) g.fillRect(0, y, 512, 2);
    g.textAlign = 'center';
    g.font = 'bold 58px sans-serif';
    const flick = Math.random() > 0.06 ? 1 : 0.3;
    g.fillStyle = `hsla(${hue},100%,${60 * flick + 10}%,1)`;
    g.shadowColor = `hsl(${hue},100%,60%)`;
    g.shadowBlur = 22;
    lines.forEach((ln, i) => g.fillText(ln, 256, 105 + i * 78));
    g.shadowBlur = 0;
    t.needsUpdate = true;
  }
  draw();
  return { texture: t, draw };
}

// 縦型ホロ・パイロン用テクスチャ（紫の広告柱）
function makePylonTexture(hue) {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 512;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, `hsla(${hue},95%,60%,0.85)`);
  grad.addColorStop(0.5, `hsla(${hue + 30},95%,55%,0.6)`);
  grad.addColorStop(1, `hsla(${hue},95%,60%,0.85)`);
  g.fillStyle = 'rgba(12,6,26,0.9)';
  g.fillRect(0, 0, 128, 512);
  g.strokeStyle = `hsla(${hue},100%,65%,0.95)`;
  g.lineWidth = 5;
  g.strokeRect(4, 4, 120, 504);
  // グリフ風のブロック
  for (let y = 22; y < 490; y += 34) {
    if (Math.random() < 0.8) {
      g.fillStyle = grad;
      const w = 40 + Math.random() * 60;
      g.fillRect(64 - w / 2, y, w, 20);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ---------- 地面（濡れた石畳 — 夕焼けを鈍く反射） ----------
{
  const groundTex = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    g.fillStyle = '#15151c'; g.fillRect(0, 0, 128, 128);
    g.strokeStyle = 'rgba(60,55,70,0.55)'; g.lineWidth = 1;
    g.strokeRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(300, 300);
    return t;
  })();
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(4000, 4000),
    new THREE.MeshStandardMaterial({ map: groundTex, roughness: 0.3, metalness: 0.55, envMapIntensity: 1.6 })
  );
  ground.rotation.x = -Math.PI / 2;
  scene.add(ground);
}

// ---------- 道路 ----------
{
  const roadTex = makeRoadTexture();
  const roadMat = new THREE.MeshStandardMaterial({
    map: roadTex, emissive: 0xffffff, emissiveMap: roadTex, emissiveIntensity: 0.8,
    roughness: 0.25, metalness: 0.5, envMapIntensity: 1.6,
  });
  const span = CITY.blocks * CITY.cell + CITY.roadWidth;
  for (let i = 0; i <= CITY.blocks; i++) {
    const p = -CITY.half + i * CITY.cell - CITY.roadWidth / 2;
    // 南北方向
    const rv = new THREE.Mesh(new THREE.PlaneGeometry(CITY.roadWidth, span), roadMat.clone());
    rv.material.map = roadTex.clone();
    rv.material.map.repeat.set(1, span / 40);
    rv.material.emissiveMap = rv.material.map;
    rv.rotation.x = -Math.PI / 2;
    rv.position.set(p, 0.02, 0);
    scene.add(rv);
    // 東西方向
    const rh = new THREE.Mesh(new THREE.PlaneGeometry(span, CITY.roadWidth), roadMat.clone());
    rh.material.map = roadTex.clone();
    rh.material.map.repeat.set(1, span / 40);
    rh.material.map.rotation = Math.PI / 2;
    rh.material.map.center.set(0.5, 0.5);
    rh.material.emissiveMap = rh.material.map;
    rh.rotation.x = -Math.PI / 2;
    rh.position.set(0, 0.02, p);
    scene.add(rh);
  }
}

// ---------- ビル群（夕日を反射するガラスタワー） ----------
const colliders = []; // { minX, maxX, minZ, maxZ, height }
const buildingData = []; // ミニマップ用

{
  const themes = [
    { hue: 30,  color: 0x3a3230 }, // アンバー
    { hue: 15,  color: 0x3c2c24 }, // オレンジ
    { hue: 200, color: 0x2c3440 }, // 青（アクセント）
    { hue: 270, color: 0x322a40 }, // 紫
  ];
  const rng = mulberry32(20880710);
  const perTheme = themes.map(() => []);

  const centerBlock = Math.floor(CITY.blocks / 2);
  for (let bx = 0; bx < CITY.blocks; bx++) {
    for (let bz = 0; bz < CITY.blocks; bz++) {
      // 中央はプラザ（ランドマーク用に空ける）
      if (bx === centerBlock && bz === centerBlock) continue;
      const originX = -CITY.half + bx * CITY.cell + CITY.roadWidth / 2;
      const originZ = -CITY.half + bz * CITY.cell + CITY.roadWidth / 2;
      // 1ブロックに 2x2 区画
      for (let sx = 0; sx < 2; sx++) {
        for (let sz = 0; sz < 2; sz++) {
          if (rng() < 0.12) continue; // たまに空き地
          const lot = CITY.blockSize / 2;
          const w = lot * (0.45 + rng() * 0.4);
          const d = lot * (0.45 + rng() * 0.4);
          const distC = Math.hypot(bx - centerBlock, bz - centerBlock);
          const hBase = Math.max(0.25, 1 - distC / (CITY.blocks * 0.75));
          const h = 18 + rng() * rng() * 180 * hBase + rng() * 26;
          const cx = originX + lot * sx + lot / 2 + (rng() - 0.5) * 6;
          const cz = originZ + lot * sz + lot / 2 + (rng() - 0.5) * 6;
          const ti = Math.floor(rng() * themes.length);
          perTheme[ti].push({ x: cx, z: cz, w, d, h });
          colliders.push({ minX: cx - w / 2, maxX: cx + w / 2, minZ: cz - d / 2, maxZ: cz + d / 2, height: h });
          buildingData.push({ x: cx, z: cz, w, d });
        }
      }
    }
  }

  const boxGeo = new THREE.BoxGeometry(1, 1, 1);
  boxGeo.translate(0, 0.5, 0);
  const dummy = new THREE.Object3D();
  themes.forEach((th, ti) => {
    const list = perTheme[ti];
    const tex = makeWindowTexture(th.hue);
    // metalness 高め + roughness 低めで環境マップ（夕焼け）を強く反射
    const mat = new THREE.MeshStandardMaterial({
      color: th.color, roughness: 0.28, metalness: 0.9, envMapIntensity: 1.5,
      emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.9, map: tex,
    });
    const mesh = new THREE.InstancedMesh(boxGeo, mat, list.length);
    list.forEach((b, i) => {
      dummy.position.set(b.x, 0, b.z);
      dummy.scale.set(b.w, b.h, b.d);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    scene.add(mesh);
  });
}

// ---------- 中央ランドマーク：スパイラルタワー ----------
// 中央プラザブロック（建物を建てなかった区画）の中心に建てる
const plazaCenter = -CITY.half + Math.floor(CITY.blocks / 2) * CITY.cell + CITY.roadWidth / 2 + CITY.blockSize / 2;
const LANDMARK = { x: plazaCenter, z: plazaCenter };
let towerGroup;
{
  const group = new THREE.Group();
  const segs = 14;
  for (let i = 0; i < segs; i++) {
    const s = 26 - i * 1.5;
    const seg = new THREE.Mesh(
      new THREE.BoxGeometry(s, 20, s),
      new THREE.MeshStandardMaterial({
        color: 0x2a2530, roughness: 0.2, metalness: 0.95,
        emissive: 0xffa050, emissiveIntensity: 0.08 + i * 0.015,
      })
    );
    seg.position.y = 10 + i * 20;
    seg.rotation.y = i * 0.22;
    group.add(seg);
    const edge = new THREE.LineSegments(
      new THREE.EdgesGeometry(seg.geometry),
      new THREE.LineBasicMaterial({ color: 0xffc060, transparent: true, opacity: 0.8 })
    );
    edge.position.copy(seg.position);
    edge.rotation.copy(seg.rotation);
    group.add(edge);
  }
  // 頂上ビーコン
  const beacon = new THREE.Mesh(
    new THREE.SphereGeometry(5, 20, 20),
    new THREE.MeshBasicMaterial({ color: 0xff3df2 })
  );
  beacon.position.y = segs * 20 + 14;
  group.add(beacon);
  const beaconLight = new THREE.PointLight(0xff3df2, 3.5, 260, 1.6);
  beaconLight.position.copy(beacon.position);
  group.add(beaconLight);
  group.position.set(LANDMARK.x, 0, LANDMARK.z);
  scene.add(group);
  colliders.push({
    minX: LANDMARK.x - 14, maxX: LANDMARK.x + 14,
    minZ: LANDMARK.z - 14, maxZ: LANDMARK.z + 14, height: segs * 20,
  });

  towerGroup = group; // メインループでゆっくり回転させる
}

// ---------- 高架ハイウェイ（巨大な柱に支えられた空中道路） ----------
const highwayLanes = []; // ライトトレイル用レーン
{
  const hwSpan = CITY.blocks * CITY.cell + 260;
  const deckMat = new THREE.MeshStandardMaterial({ color: 0x232830, roughness: 0.45, metalness: 0.6 });
  const pillarMat = new THREE.MeshStandardMaterial({ color: 0x1c2026, roughness: 0.6, metalness: 0.5 });
  const stripMat = new THREE.MeshBasicMaterial({ color: 0xffb060 });
  const highways = [
    { axis: 'x', offset: -190, y: 30 },
    { axis: 'z', offset: 152, y: 44 },
    { axis: 'x', offset: 266, y: 38 },
  ];
  for (const hw of highways) {
    const deck = new THREE.Mesh(new THREE.BoxGeometry(hwSpan, 1.4, 18), deckMat);
    const s1 = new THREE.Mesh(new THREE.BoxGeometry(hwSpan, 0.3, 0.6), stripMat);
    const s2 = s1.clone();
    if (hw.axis === 'x') {
      deck.position.set(0, hw.y, hw.offset);
      s1.position.set(0, hw.y + 0.85, hw.offset - 8.6);
      s2.position.set(0, hw.y + 0.85, hw.offset + 8.6);
    } else {
      deck.rotation.y = Math.PI / 2;
      s1.rotation.y = s2.rotation.y = Math.PI / 2;
      deck.position.set(hw.offset, hw.y, 0);
      s1.position.set(hw.offset - 8.6, hw.y + 0.85, 0);
      s2.position.set(hw.offset + 8.6, hw.y + 0.85, 0);
    }
    scene.add(deck, s1, s2);

    // 支柱
    const positions = [];
    for (let p = -hwSpan / 2 + 40; p <= hwSpan / 2 - 40; p += 76) positions.push(p);
    const pillarGeo = new THREE.CylinderGeometry(2.2, 2.8, hw.y, 10);
    const pillars = new THREE.InstancedMesh(pillarGeo, pillarMat, positions.length);
    const d = new THREE.Object3D();
    positions.forEach((p, i) => {
      const x = hw.axis === 'x' ? p : hw.offset;
      const z = hw.axis === 'x' ? hw.offset : p;
      d.position.set(x, hw.y / 2, z);
      d.updateMatrix();
      pillars.setMatrixAt(i, d.matrix);
      colliders.push({ minX: x - 2.8, maxX: x + 2.8, minZ: z - 2.8, maxZ: z + 2.8, height: hw.y });
    });
    scene.add(pillars);

    // トレイル用レーン（上下線）
    highwayLanes.push(
      { axis: hw.axis, lane: hw.offset - 4, alt: hw.y + 1.2 },
      { axis: hw.axis, lane: hw.offset + 4, alt: hw.y + 1.2 },
    );
  }
}

// ---------- ホログラム看板 ----------
const billboards = [];
{
  const ads = [
    { lines: ['NEO-TOKYO', 'AIRLINES'], hue: 265 },
    { lines: ['サイバー', 'ラーメン 2088'], hue: 330 },
    { lines: ['QUANTUM', 'ENERGY'], hue: 25 },
    { lines: ['ホロ・シネマ', 'OPEN 24H'], hue: 285 },
    { lines: ['SKYNET', 'TAXI ★★★'], hue: 200 },
    { lines: ['月面ツアー', '受付中'], hue: 320 },
  ];
  const rng = mulberry32(777);
  // 高いビルの側面に貼る
  const tall = colliders.filter(c => c.height > 90).slice(0, 24);
  tall.forEach((b, i) => {
    const ad = ads[i % ads.length];
    const bb = makeBillboardTexture(ad.lines, ad.hue);
    const w = 26, h = 13;
    const mat = new THREE.MeshBasicMaterial({
      map: bb.texture, transparent: true, opacity: 0.92, side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending, depthWrite: false,
    });
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    const side = Math.floor(rng() * 4);
    const y = b.height * (0.45 + rng() * 0.35);
    const cx = (b.minX + b.maxX) / 2, cz = (b.minZ + b.maxZ) / 2;
    const off = 0.6;
    if (side === 0)      { plane.position.set(cx, y, b.maxZ + off); }
    else if (side === 1) { plane.position.set(cx, y, b.minZ - off); plane.rotation.y = Math.PI; }
    else if (side === 2) { plane.position.set(b.maxX + off, y, cz); plane.rotation.y = Math.PI / 2; }
    else                 { plane.position.set(b.minX - off, y, cz); plane.rotation.y = -Math.PI / 2; }
    scene.add(plane);
    billboards.push(bb);
  });
}

// ---------- ホロ・パイロン（街角に立つ縦型ネオン広告柱） ----------
{
  const rng = mulberry32(2025);
  const texA = makePylonTexture(275); // 紫
  const texB = makePylonTexture(310); // マゼンタ
  const texC = makePylonTexture(210); // 青
  const texs = [texA, texB, texC];
  for (let k = 0; k < 20; k++) {
    const i = 1 + Math.floor(rng() * (CITY.blocks - 1));
    const j = 1 + Math.floor(rng() * (CITY.blocks - 1));
    const x = -CITY.half + i * CITY.cell - CITY.roadWidth / 2 + (rng() < 0.5 ? -11 : 11);
    const z = -CITY.half + j * CITY.cell - CITY.roadWidth / 2 + (rng() - 0.5) * 30;
    const mat = new THREE.MeshBasicMaterial({
      map: texs[k % 3], transparent: true, opacity: 0.7, side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending, depthWrite: false,
    });
    const pylon = new THREE.Mesh(new THREE.PlaneGeometry(4, 20), mat);
    pylon.position.set(x, 12, z);
    if (rng() < 0.5) pylon.rotation.y = Math.PI / 2;
    scene.add(pylon);
  }
}

// ---------- 街灯 ----------
{
  const poleGeo = new THREE.CylinderGeometry(0.15, 0.2, 7, 6);
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x2a2622, roughness: .7 });
  const lampGeo = new THREE.SphereGeometry(0.45, 8, 8);
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xffd9a8 });
  const poles = [];
  for (let i = 0; i <= CITY.blocks; i += 2) {
    for (let j = 0; j <= CITY.blocks; j += 2) {
      const x = -CITY.half + i * CITY.cell - CITY.roadWidth / 2 + 3;
      const z = -CITY.half + j * CITY.cell - CITY.roadWidth / 2 + 3;
      poles.push([x, z]);
    }
  }
  const poleMesh = new THREE.InstancedMesh(poleGeo, poleMat, poles.length);
  const lampMesh = new THREE.InstancedMesh(lampGeo, lampMat, poles.length);
  const d = new THREE.Object3D();
  poles.forEach(([x, z], i) => {
    d.position.set(x, 3.5, z); d.updateMatrix();
    poleMesh.setMatrixAt(i, d.matrix);
    d.position.set(x, 7, z); d.updateMatrix();
    lampMesh.setMatrixAt(i, d.matrix);
  });
  scene.add(poleMesh, lampMesh);
}

// ---------- フライングカー ----------
const cars = [];
let carMeshRef;
{
  const rng = mulberry32(1234);
  const carGeo = new THREE.BoxGeometry(1.6, 0.5, 3.4);
  const colors = [0xff4a3a, 0xffd24a, 0xff3df2, 0x8a6aff, 0xffa050];
  const N = 90;
  const carMesh = new THREE.InstancedMesh(
    carGeo,
    new THREE.MeshBasicMaterial({ color: 0xffffff }),
    N
  );
  const colAttr = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    const c = new THREE.Color(colors[Math.floor(rng() * colors.length)]);
    colAttr[i * 3] = c.r; colAttr[i * 3 + 1] = c.g; colAttr[i * 3 + 2] = c.b;
    const laneIdx = Math.floor(rng() * (CITY.blocks + 1));
    const lane = -CITY.half + laneIdx * CITY.cell - CITY.roadWidth / 2;
    cars.push({
      axis: rng() < 0.5 ? 'x' : 'z',
      lane: lane + (rng() < 0.5 ? -3 : 3),
      alt: 25 + rng() * 110,
      speed: (18 + rng() * 40) * (rng() < 0.5 ? 1 : -1),
      pos: (rng() * 2 - 1) * CITY.half,
    });
  }
  carMesh.instanceColor = new THREE.InstancedBufferAttribute(colAttr, 3);
  scene.add(carMesh);
  carMeshRef = carMesh;
}

// ---------- ライトトレイル（地上と高架を流れる車の光跡） ----------
const trails = [];
let trailMeshRef;
{
  const rng = mulberry32(31337);
  const N = 90;
  const geo = new THREE.BoxGeometry(0.5, 0.12, 16);
  const mat = new THREE.MeshBasicMaterial({
    color: 0xffffff, transparent: true, opacity: 0.85,
    blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const mesh = new THREE.InstancedMesh(geo, mat, N);
  const colAttr = new Float32Array(N * 3);

  // 地上レーン + 高架レーン
  const lanes = [];
  for (let i = 0; i <= CITY.blocks; i++) {
    const p = -CITY.half + i * CITY.cell - CITY.roadWidth / 2;
    lanes.push({ axis: 'x', lane: p, alt: 0.25 }, { axis: 'z', lane: p, alt: 0.25 });
  }
  lanes.push(...highwayLanes);

  const headColor = new THREE.Color(0xffd9a8); // ヘッドライト（琥珀）
  const tailColor = new THREE.Color(0xff3524); // テールランプ（赤）
  for (let i = 0; i < N; i++) {
    const ln = lanes[Math.floor(rng() * lanes.length)];
    const dirPos = rng() < 0.5;
    const c = dirPos ? headColor : tailColor;
    colAttr[i * 3] = c.r; colAttr[i * 3 + 1] = c.g; colAttr[i * 3 + 2] = c.b;
    trails.push({
      axis: ln.axis,
      lane: ln.lane + (dirPos ? -3.5 : 3.5) + (rng() - 0.5) * 2,
      alt: ln.alt,
      speed: (30 + rng() * 55) * (dirPos ? 1 : -1),
      pos: (rng() * 2 - 1) * CITY.half,
    });
  }
  mesh.instanceColor = new THREE.InstancedBufferAttribute(colAttr, 3);
  scene.add(mesh);
  trailMeshRef = mesh;
}

// ---------- 浮遊パーティクル（夕焼けに舞う光の粒） ----------
let particleMesh;
{
  const N = 900;
  const pos = new Float32Array(N * 3);
  const rng = mulberry32(99);
  for (let i = 0; i < N; i++) {
    pos[i * 3] = (rng() * 2 - 1) * CITY.half;
    pos[i * 3 + 1] = rng() * 160;
    pos[i * 3 + 2] = (rng() * 2 - 1) * CITY.half;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  particleMesh = new THREE.Points(geo, new THREE.PointsMaterial({
    color: 0xffc080, size: 0.6, transparent: true, opacity: 0.5,
    blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  scene.add(particleMesh);
}

// ---------- プレイヤー ----------
const player = {
  pos: new THREE.Vector3(-8, 1.7, 150), // プラザ南の大通り上
  vel: new THREE.Vector3(),
  yaw: -0.4,          // 中央タワーが正面に見える向き
  pitch: 0,
  onGround: true,
  flying: false,
  radius: 0.6,
  eyeHeight: 1.7,
};
const keys = {};
const MOVE = { walk: 14, run: 27, fly: 42, flyRun: 90, jump: 9.5, gravity: 24 };

function toggleFly() {
  player.flying = !player.flying;
  player.vel.y = 0;
  updateModeBadge();
  document.getElementById('btn-fly').classList.toggle('on', player.flying);
  toast(player.flying ? '飛行モード ON — ▲:上昇 / ▼:下降' : '徒歩モードに戻りました');
}

addEventListener('keydown', e => {
  keys[e.code] = true;
  if (e.code === 'KeyF' && controlsActive) toggleFly();
  if (e.code === 'Escape' && controlsActive && !usingPointerLock) deactivate();
  if (e.code === 'Space') e.preventDefault();
});
addEventListener('keyup', e => keys[e.code] = false);

/* ==========================================================
   開始制御 — ポインターロックが使えない環境（スマホ、iframe、
   file:// の一部ブラウザ等）でも必ずゲームが始まるようにする
   ========================================================== */
const overlay = document.getElementById('overlay');
const hud = document.getElementById('hud');
const menuBtn = document.getElementById('menu-btn');
const touchButtons = document.getElementById('touch-buttons');
const isTouch = ('ontouchstart' in window) || matchMedia('(pointer: coarse)').matches;

let controlsActive = false;   // ゲーム操作を受け付けるか
let usingPointerLock = false; // ポインターロック使用中か
let dragging = false;         // フォールバック時のマウスドラッグ視点

function activate() {
  if (controlsActive) return;
  controlsActive = true;
  overlay.classList.add('hidden');
  hud.classList.add('active');
  if (!usingPointerLock) menuBtn.style.display = 'block';
  if (isTouch) {
    touchButtons.style.display = 'flex';
    document.getElementById('help').innerHTML =
      '<b>左側ドラッグ</b> 移動 ／ <b>右側ドラッグ</b> 視点<br><b>▲</b> ジャンプ・上昇 ／ <b>FLY</b> 飛行切替';
  }
}

function deactivate() {
  controlsActive = false;
  dragging = false;
  overlay.classList.remove('hidden');
  hud.classList.remove('active');
  menuBtn.style.display = 'none';
  for (const k in keys) keys[k] = false;
}

overlay.addEventListener('click', () => {
  if (controlsActive) return;
  // タッチ端末やポインターロック非対応ならそのまま開始
  if (isTouch || !renderer.domElement.requestPointerLock) { activate(); return; }
  // ポインターロックを試み、失敗したらフォールバックで開始
  const fallback = () => { if (!controlsActive) activate(); };
  try {
    const p = renderer.domElement.requestPointerLock();
    if (p && typeof p.catch === 'function') p.catch(fallback);
  } catch { fallback(); }
  setTimeout(() => { if (!document.pointerLockElement) fallback(); }, 500);
});

document.addEventListener('pointerlockchange', () => {
  const locked = document.pointerLockElement === renderer.domElement;
  if (locked) {
    usingPointerLock = true;
    menuBtn.style.display = 'none';
    activate();
  } else if (usingPointerLock) {
    usingPointerLock = false;
    deactivate(); // Esc でポーズ画面へ
  }
});
document.addEventListener('pointerlockerror', () => { if (!controlsActive) activate(); });

menuBtn.addEventListener('click', deactivate);

// ---------- マウス視点（ポインターロック / ドラッグ両対応） ----------
addEventListener('mousemove', e => {
  if (!controlsActive) return;
  if (!usingPointerLock && !dragging) return;
  player.yaw -= e.movementX * 0.0022;
  player.pitch -= e.movementY * 0.0022;
  player.pitch = Math.max(-1.52, Math.min(1.52, player.pitch));
});
renderer.domElement.addEventListener('mousedown', () => {
  if (controlsActive && !usingPointerLock) dragging = true;
});
addEventListener('mouseup', () => dragging = false);

// ---------- タッチ操作（左半分:移動スティック / 右半分:視点） ----------
const touchMove = { x: 0, y: 0 };
{
  const stickBase = document.getElementById('stick-base');
  const stickKnob = document.getElementById('stick-knob');
  let moveTouchId = null, lookTouchId = null;
  let stickOrigin = { x: 0, y: 0 };
  const lookLast = { x: 0, y: 0 };
  const STICK_MAX = 50;

  const setKnob = (dx, dy) => {
    stickKnob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
  };

  renderer.domElement.addEventListener('touchstart', e => {
    if (!controlsActive) return;
    e.preventDefault();
    for (const t of e.changedTouches) {
      if (t.clientX < innerWidth / 2 && moveTouchId === null) {
        moveTouchId = t.identifier;
        stickOrigin = { x: t.clientX, y: t.clientY };
        stickBase.style.display = 'block';
        stickBase.style.left = `${t.clientX}px`;
        stickBase.style.top = `${t.clientY}px`;
        setKnob(0, 0);
      } else if (lookTouchId === null) {
        lookTouchId = t.identifier;
        lookLast.x = t.clientX; lookLast.y = t.clientY;
      }
    }
  }, { passive: false });

  renderer.domElement.addEventListener('touchmove', e => {
    if (!controlsActive) return;
    e.preventDefault();
    for (const t of e.changedTouches) {
      if (t.identifier === moveTouchId) {
        let dx = t.clientX - stickOrigin.x, dy = t.clientY - stickOrigin.y;
        const len = Math.hypot(dx, dy);
        if (len > STICK_MAX) { dx *= STICK_MAX / len; dy *= STICK_MAX / len; }
        touchMove.x = dx / STICK_MAX;
        touchMove.y = dy / STICK_MAX;
        setKnob(dx, dy);
      } else if (t.identifier === lookTouchId) {
        player.yaw -= (t.clientX - lookLast.x) * 0.005;
        player.pitch -= (t.clientY - lookLast.y) * 0.005;
        player.pitch = Math.max(-1.52, Math.min(1.52, player.pitch));
        lookLast.x = t.clientX; lookLast.y = t.clientY;
      }
    }
  }, { passive: false });

  const endTouch = e => {
    for (const t of e.changedTouches) {
      if (t.identifier === moveTouchId) {
        moveTouchId = null;
        touchMove.x = touchMove.y = 0;
        stickBase.style.display = 'none';
      } else if (t.identifier === lookTouchId) {
        lookTouchId = null;
      }
    }
  };
  renderer.domElement.addEventListener('touchend', endTouch);
  renderer.domElement.addEventListener('touchcancel', endTouch);

  // 操作ボタン
  const bindHold = (id, code) => {
    const el = document.getElementById(id);
    el.addEventListener('touchstart', e => { e.preventDefault(); keys[code] = true; }, { passive: false });
    el.addEventListener('touchend', e => { e.preventDefault(); keys[code] = false; }, { passive: false });
    el.addEventListener('touchcancel', () => keys[code] = false);
  };
  bindHold('btn-jump', 'Space');
  bindHold('btn-down', 'KeyC');
  document.getElementById('btn-fly').addEventListener('touchstart', e => {
    e.preventDefault();
    if (controlsActive) toggleFly();
  }, { passive: false });
}

function updateModeBadge() {
  const el = document.getElementById('mode-badge');
  el.textContent = player.flying ? '飛行モード' : '徒歩モード';
  el.classList.toggle('fly', player.flying);
}

let toastTimer;
function toast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
}

// ---------- 衝突判定（XZ の AABB スライド） ----------
function collide(pos, prev) {
  const r = player.radius;
  for (const c of colliders) {
    if (pos.y > c.height + 0.5) continue;
    if (pos.x + r > c.minX && pos.x - r < c.maxX && pos.z + r > c.minZ && pos.z - r < c.maxZ) {
      // 進入軸を打ち消してスライド
      const wasOutsideX = prev.x + r <= c.minX || prev.x - r >= c.maxX;
      const wasOutsideZ = prev.z + r <= c.minZ || prev.z - r >= c.maxZ;
      if (wasOutsideX) pos.x = prev.x;
      if (wasOutsideZ) pos.z = prev.z;
      if (!wasOutsideX && !wasOutsideZ) { pos.x = prev.x; pos.z = prev.z; }
    }
  }
  // 都市外周のゆるい境界
  const limit = CITY.half + 120;
  pos.x = Math.max(-limit, Math.min(limit, pos.x));
  pos.z = Math.max(-limit, Math.min(limit, pos.z));
}

// ---------- ミニマップ ----------
const mmCanvas = document.getElementById('minimap-canvas');
const mmCtx = mmCanvas.getContext('2d');
function drawMinimap() {
  const S = 336, range = 320;
  mmCtx.fillStyle = 'rgba(16,10,10,1)';
  mmCtx.fillRect(0, 0, S, S);
  const px = player.pos.x, pz = player.pos.z;
  const toMap = (x, z) => [(x - px) / range * S / 2 + S / 2, (z - pz) / range * S / 2 + S / 2];
  // ビル
  mmCtx.fillStyle = 'rgba(255,150,80,0.45)';
  for (const b of buildingData) {
    if (Math.abs(b.x - px) > range || Math.abs(b.z - pz) > range) continue;
    const [mx, mz] = toMap(b.x, b.z);
    const w = Math.max(2, b.w / range * S / 2), h = Math.max(2, b.d / range * S / 2);
    mmCtx.fillRect(mx - w / 2, mz - h / 2, w, h);
  }
  // ランドマーク
  const [lx, lz] = toMap(LANDMARK.x, LANDMARK.z);
  if (lx > -20 && lx < S + 20 && lz > -20 && lz < S + 20) {
    mmCtx.fillStyle = '#ff3df2';
    mmCtx.beginPath(); mmCtx.arc(lx, lz, 6, 0, Math.PI * 2); mmCtx.fill();
  }
  // プレイヤー（向き付き三角形）
  mmCtx.save();
  mmCtx.translate(S / 2, S / 2);
  mmCtx.rotate(-player.yaw);
  mmCtx.fillStyle = '#ffd24a';
  mmCtx.beginPath();
  mmCtx.moveTo(0, -9); mmCtx.lineTo(6, 7); mmCtx.lineTo(-6, 7);
  mmCtx.closePath(); mmCtx.fill();
  mmCtx.restore();
}

// ---------- 地名表示 ----------
const districts = [
  { name: 'セントラル・プラザ', x: LANDMARK.x, z: LANDMARK.z, r: 90 },
  { name: 'ネオン・マーケット', x: -220, z: -220, r: 160 },
  { name: 'スカイポート地区', x: 220, z: -220, r: 160 },
  { name: 'クリスタル・ベイ', x: 220, z: 220, r: 160 },
  { name: 'オールドタウン 2088', x: -220, z: 220, r: 160 },
];
let currentDistrict = '';
function updateDistrict() {
  let found = '';
  for (const d of districts) {
    if (Math.hypot(player.pos.x - d.x, player.pos.z - d.z) < d.r) { found = d.name; break; }
  }
  const el = document.getElementById('location');
  if (found && found !== currentDistrict) {
    el.textContent = found;
    el.classList.add('show');
    setTimeout(() => el.classList.remove('show'), 3500);
  }
  currentDistrict = found;
}

// ---------- ユーティリティ ----------
function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

// ---------- メインループ ----------
const clock = new THREE.Clock();
const dummyCar = new THREE.Object3D();
let hudTick = 0;
let gameMinutes = 18 * 60 + 30; // 18:30 マジックアワーからスタート

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;

  // --- 移動入力 ---
  if (controlsActive) {
    const forward = new THREE.Vector3(-Math.sin(player.yaw), 0, -Math.cos(player.yaw));
    const right = new THREE.Vector3(-forward.z, 0, forward.x);
    const wish = new THREE.Vector3();
    if (keys['KeyW']) wish.add(forward);
    if (keys['KeyS']) wish.sub(forward);
    if (keys['KeyD']) wish.add(right);
    if (keys['KeyA']) wish.sub(right);
    // タッチスティック（アナログ）
    wish.addScaledVector(forward, -touchMove.y);
    wish.addScaledVector(right, touchMove.x);
    if (wish.lengthSq() > 1) wish.normalize();

    const stickMag = Math.hypot(touchMove.x, touchMove.y);
    const running = keys['ShiftLeft'] || keys['ShiftRight'] || stickMag > 0.9;
    if (player.flying) {
      const spd = running ? MOVE.flyRun : MOVE.fly;
      player.vel.x = wish.x * spd;
      player.vel.z = wish.z * spd;
      let vy = 0;
      if (keys['Space']) vy += spd * 0.8;
      if (keys['KeyC']) vy -= spd * 0.8;
      player.vel.y = vy;
    } else {
      const spd = running ? MOVE.run : MOVE.walk;
      player.vel.x = wish.x * spd;
      player.vel.z = wish.z * spd;
      player.vel.y -= MOVE.gravity * dt;
      if (keys['Space'] && player.onGround) {
        player.vel.y = MOVE.jump;
        player.onGround = false;
      }
    }
  } else {
    player.vel.x = player.vel.z = 0;
    if (!player.flying) player.vel.y -= MOVE.gravity * dt;
  }

  // --- 位置更新 & 衝突 ---
  const prev = player.pos.clone();
  player.pos.x += player.vel.x * dt;
  player.pos.z += player.vel.z * dt;
  collide(player.pos, prev);
  player.pos.y += player.vel.y * dt;
  const floor = player.eyeHeight;
  if (player.pos.y <= floor) {
    player.pos.y = floor;
    player.vel.y = 0;
    player.onGround = true;
  } else if (!player.flying) {
    player.onGround = false;
  }
  if (player.flying) {
    player.pos.y = Math.min(player.pos.y, 400);
  }

  // --- カメラ ---
  camera.position.copy(player.pos);
  camera.rotation.set(0, 0, 0);
  camera.rotateY(player.yaw);
  camera.rotateX(player.pitch);
  playerLight.position.copy(player.pos).add(new THREE.Vector3(0, 2, 0));

  // --- フライングカー ---
  for (let i = 0; i < cars.length; i++) {
    const c = cars[i];
    c.pos += c.speed * dt;
    if (c.pos > CITY.half + 60) c.pos = -CITY.half - 60;
    if (c.pos < -CITY.half - 60) c.pos = CITY.half + 60;
    const bob = Math.sin(t * 2 + i) * 0.4;
    if (c.axis === 'x') {
      dummyCar.position.set(c.pos, c.alt + bob, c.lane);
      dummyCar.rotation.set(0, c.speed > 0 ? Math.PI / 2 : -Math.PI / 2, 0);
    } else {
      dummyCar.position.set(c.lane, c.alt + bob, c.pos);
      dummyCar.rotation.set(0, c.speed > 0 ? 0 : Math.PI, 0);
    }
    dummyCar.updateMatrix();
    carMeshRef.setMatrixAt(i, dummyCar.matrix);
  }
  carMeshRef.instanceMatrix.needsUpdate = true;

  // --- ライトトレイル ---
  for (let i = 0; i < trails.length; i++) {
    const tr = trails[i];
    tr.pos += tr.speed * dt;
    if (tr.pos > CITY.half + 120) tr.pos = -CITY.half - 120;
    if (tr.pos < -CITY.half - 120) tr.pos = CITY.half + 120;
    if (tr.axis === 'x') {
      dummyCar.position.set(tr.pos, tr.alt, tr.lane);
      dummyCar.rotation.set(0, Math.PI / 2, 0);
    } else {
      dummyCar.position.set(tr.lane, tr.alt, tr.pos);
      dummyCar.rotation.set(0, 0, 0);
    }
    dummyCar.updateMatrix();
    trailMeshRef.setMatrixAt(i, dummyCar.matrix);
  }
  trailMeshRef.instanceMatrix.needsUpdate = true;

  // --- タワー回転・パーティクル ---
  if (towerGroup) towerGroup.rotation.y = t * 0.03;
  particleMesh.rotation.y = t * 0.004;

  // --- 看板アニメーション（負荷分散のため交互更新） ---
  const bi = Math.floor(t * 10) % Math.max(billboards.length, 1);
  if (billboards[bi]) billboards[bi].draw();

  // --- HUD（10フレームに1回） ---
  if (++hudTick % 10 === 0 && controlsActive) {
    gameMinutes = (gameMinutes + dt * 10 * 6) % 1440;
    document.getElementById('st-pos').textContent =
      `${player.pos.x.toFixed(0)}, ${player.pos.z.toFixed(0)}`;
    document.getElementById('st-alt').textContent =
      `${Math.max(0, player.pos.y - player.eyeHeight).toFixed(0)} m`;
    const spd = Math.hypot(player.vel.x, player.vel.z) * 3.6;
    document.getElementById('st-spd').textContent = `${spd.toFixed(0)} km/h`;
    const hh = String(Math.floor(gameMinutes / 60)).padStart(2, '0');
    const mm = String(Math.floor(gameMinutes % 60)).padStart(2, '0');
    document.getElementById('st-time').textContent = `${hh}:${mm}`;
    // コンパス
    const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
    let deg = (-player.yaw * 180 / Math.PI + 180) % 360;
    if (deg < 0) deg += 360;
    document.getElementById('compass').textContent = dirs[Math.round(deg / 45) % 8];
    drawMinimap();
    updateDistrict();
  }

  renderer.render(scene, camera);
}
animate();
updateModeBadge();

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

// 動作確認・デバッグ用フック
window.NEON_CITY = {
  player,
  get active() { return controlsActive; },
  start: activate,
};
