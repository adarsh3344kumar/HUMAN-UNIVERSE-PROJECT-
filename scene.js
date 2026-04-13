import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

// Scene setup
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x00000a);
const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 2000);
camera.position.set(0, 0, 120);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.2;
const root = document.getElementById('root') ?? document.body;
root.appendChild(renderer.domElement);

// Post-processing
const composer = new EffectComposer(renderer);
const renderPass = new RenderPass(scene, camera);
composer.addPass(renderPass);

const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  1.4, 0.3, 0.85
);
composer.addPass(bloomPass);
const outputPass = new OutputPass();
composer.addPass(outputPass);

// --- CONFIG ---
const HUMAN_COUNT = 1800;
const CLUSTER_COUNT = 14;
const CONNECTION_LIMIT = 3200;
const TRAIL_COUNT = 180;

// Color palettes for clusters (emotional/social archetypes)
const clusterPalettes = [
  { core: 0x4fc3f7, aura: 0x0288d1 }, // ice blue — contemplative
  { core: 0xf48fb1, aura: 0xad1457 }, // rose — empathic
  { core: 0xa5d6a7, aura: 0x2e7d32 }, // sage — growth
  { core: 0xffe082, aura: 0xff8f00 }, // gold — ambition
  { core: 0xce93d8, aura: 0x6a1b9a }, // violet — creative
  { core: 0x80cbc4, aura: 0x00695c }, // teal — resilient
  { core: 0xffab91, aura: 0xbf360c }, // ember — passionate
  { core: 0xb0bec5, aura: 0x37474f }, // steel — analytical
  { core: 0xef9a9a, aura: 0xb71c1c }, // crimson — conflict
  { core: 0xdce775, aura: 0x827717 }, // lime — innovation
  { core: 0x80deea, aura: 0x00838f }, // cyan — communicative
  { core: 0xffcc80, aura: 0xe65100 }, // amber — leadership
  { core: 0xf8bbd0, aura: 0x880e4f }, // pink — nurturing
  { core: 0x9fa8da, aura: 0x283593 }, // indigo — introspective
];

// ---- HUMANS (particles) ----
const humans = [];
const clusters = [];

// Generate cluster centers
for (let i = 0; i < CLUSTER_COUNT; i++) {
  const theta = Math.random() * Math.PI * 2;
  const phi = Math.acos(2 * Math.random() - 1);
  const r = 20 + Math.random() * 55;
  clusters.push({
    x: r * Math.sin(phi) * Math.cos(theta),
    y: r * Math.sin(phi) * Math.sin(theta) * 0.6,
    z: r * Math.cos(phi),
    radius: 5 + Math.random() * 22,
    palette: clusterPalettes[i % clusterPalettes.length],
    density: 0.3 + Math.random() * 0.7,
  });
}

// Human positions buffer
const posArr = new Float32Array(HUMAN_COUNT * 3);
const colArr = new Float32Array(HUMAN_COUNT * 3);
const sizeArr = new Float32Array(HUMAN_COUNT);

for (let i = 0; i < HUMAN_COUNT; i++) {
  let x, y, z, palette;
  const isolated = Math.random() < 0.08;
  if (isolated) {
    // Isolated wanderers — far from clusters
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    const r = 75 + Math.random() * 30;
    x = r * Math.sin(phi) * Math.cos(theta);
    y = r * Math.sin(phi) * Math.sin(theta) * 0.55;
    z = r * Math.cos(phi);
    palette = clusterPalettes[Math.floor(Math.random() * clusterPalettes.length)];
  } else {
    const cl = clusters[Math.floor(Math.random() * CLUSTER_COUNT)];
    // Gaussian spread within cluster
    const spread = cl.radius * (0.2 + Math.random() * 0.8);
    const angle = Math.random() * Math.PI * 2;
    const angle2 = Math.random() * Math.PI * 2;
    x = cl.x + spread * Math.sin(angle) * Math.cos(angle2);
    y = cl.y + spread * Math.sin(angle) * Math.sin(angle2) * 0.6;
    z = cl.z + spread * Math.cos(angle);
    palette = cl.palette;
  }

  posArr[i * 3] = x;
  posArr[i * 3 + 1] = y;
  posArr[i * 3 + 2] = z;

  const c = new THREE.Color(palette.core);
  colArr[i * 3] = c.r;
  colArr[i * 3 + 1] = c.g;
  colArr[i * 3 + 2] = c.b;

  sizeArr[i] = isolated ? 1.2 + Math.random() * 1.5 : 0.8 + Math.random() * 2.8;

  humans.push({ x, y, z, palette, isolated, phase: Math.random() * Math.PI * 2, freq: 0.3 + Math.random() * 0.7 });
}

const humanGeo = new THREE.BufferGeometry();
humanGeo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
humanGeo.setAttribute('color', new THREE.BufferAttribute(colArr, 3));
humanGeo.setAttribute('size', new THREE.BufferAttribute(sizeArr, 1));

const humanMat = new THREE.ShaderMaterial({
  uniforms: { time: { value: 0 } },
  vertexShader: `
    attribute float size;
    attribute vec3 color;
    varying vec3 vColor;
    uniform float time;
    void main() {
      vColor = color;
      vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
      gl_PointSize = size * (280.0 / -mvPos.z);
      gl_Position = projectionMatrix * mvPos;
    }
  `,
  fragmentShader: `
    varying vec3 vColor;
    void main() {
      vec2 uv = gl_PointCoord - 0.5;
      float d = length(uv);
      if (d > 0.5) discard;
      float alpha = 1.0 - smoothstep(0.0, 0.5, d);
      float core = 1.0 - smoothstep(0.0, 0.18, d);
      vec3 col = mix(vColor * 0.5, vColor * 1.6, core);
      gl_FragColor = vec4(col, alpha * 0.92);
    }
  `,
  transparent: true,
  vertexColors: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
});

const humanMesh = new THREE.Points(humanGeo, humanMat);
humanMesh.name = 'humanParticles';
scene.add(humanMesh);

// ---- CONNECTIONS ----
// Build spatial grid for proximity queries
function buildConnections() {
  const lines = [];
  const tried = new Set();
  let count = 0;

  for (let i = 0; i < HUMAN_COUNT && count < CONNECTION_LIMIT; i++) {
    const hi = humans[i];
    const maxConn = hi.isolated ? 1 : 4 + Math.floor(Math.random() * 5);
    let conns = 0;

    for (let j = i + 1; j < HUMAN_COUNT && conns < maxConn && count < CONNECTION_LIMIT; j++) {
      const key = `${i}-${j}`;
      if (tried.has(key)) continue;
      tried.add(key);

      const hj = humans[j];
      const dx = hi.x - hj.x, dy = hi.y - hj.y, dz = hi.z - hj.z;
      const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
      const threshold = hi.isolated || hj.isolated ? 18 : 28;

      if (dist < threshold) {
        const strength = 1 - dist / threshold;
        lines.push({ i, j, dist, strength, phase: Math.random() * Math.PI * 2 });
        conns++;
        count++;
      }
    }
  }
  return lines;
}

const connections = buildConnections();

// Connections as line segments
const connPosArr = new Float32Array(connections.length * 6);
const connColArr = new Float32Array(connections.length * 6);

connections.forEach((conn, idx) => {
  const hi = humans[conn.i], hj = humans[conn.j];
  connPosArr[idx * 6] = hi.x; connPosArr[idx * 6 + 1] = hi.y; connPosArr[idx * 6 + 2] = hi.z;
  connPosArr[idx * 6 + 3] = hj.x; connPosArr[idx * 6 + 4] = hj.y; connPosArr[idx * 6 + 5] = hj.z;

  const c1 = new THREE.Color(hi.palette.core);
  const c2 = new THREE.Color(hj.palette.core);
  const alpha = conn.strength * 0.55;
  connColArr[idx * 6] = c1.r * alpha; connColArr[idx * 6 + 1] = c1.g * alpha; connColArr[idx * 6 + 2] = c1.b * alpha;
  connColArr[idx * 6 + 3] = c2.r * alpha; connColArr[idx * 6 + 4] = c2.g * alpha; connColArr[idx * 6 + 5] = c2.b * alpha;
});

const connGeo = new THREE.BufferGeometry();
connGeo.setAttribute('position', new THREE.BufferAttribute(connPosArr, 3));
connGeo.setAttribute('color', new THREE.BufferAttribute(connColArr, 3));

const connMat = new THREE.LineBasicMaterial({
  vertexColors: true,
  transparent: true,
  opacity: 0.35,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
});

const connMesh = new THREE.LineSegments(connGeo, connMat);
connMesh.name = 'connectionLines';
scene.add(connMesh);

// ---- FLOW TRAILS (decision flows / time trails) ----
const trailGroup = new THREE.Group();
trailGroup.name = 'flowTrails';
scene.add(trailGroup);

const trailPaths = [];
for (let t = 0; t < TRAIL_COUNT; t++) {
  // Pick a random connection chain
  const startConn = connections[Math.floor(Math.random() * connections.length)];
  const palette = humans[startConn.i].palette;
  const points = [];
  let cur = startConn.i;
  for (let step = 0; step < 6; step++) {
    points.push(new THREE.Vector3(humans[cur].x, humans[cur].y, humans[cur].z));
    const adj = connections.filter(c => c.i === cur || c.j === cur);
    if (adj.length === 0) break;
    const next = adj[Math.floor(Math.random() * adj.length)];
    cur = next.i === cur ? next.j : next.i;
  }
  if (points.length < 2) continue;

  const curve = new THREE.CatmullRomCurve3(points);
  const trailGeo = new THREE.BufferGeometry().setFromPoints(curve.getPoints(40));
  const c = new THREE.Color(palette.aura);
  const trailMat = new THREE.LineBasicMaterial({
    color: c,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    linewidth: 1,
  });
  const trailLine = new THREE.Line(trailGeo, trailMat);
  trailLine.name = `trail_${t}`;
  trailGroup.add(trailLine);
  trailPaths.push({ line: trailLine, phase: Math.random() * Math.PI * 2, speed: 0.3 + Math.random() * 0.8 });
}

// ---- NEBULA HALOS (cluster auras) ----
const nebulaGroup = new THREE.Group();
nebulaGroup.name = 'nebulaGroup';
scene.add(nebulaGroup);

clusters.forEach((cl, idx) => {
  const geo = new THREE.SphereGeometry(cl.radius * 1.4, 16, 16);
  const c = new THREE.Color(cl.palette.aura);
  const mat = new THREE.MeshBasicMaterial({
    color: c,
    transparent: true,
    opacity: 0.018 + cl.density * 0.022,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.BackSide,
  });
  const sphere = new THREE.Mesh(geo, mat);
  sphere.position.set(cl.x, cl.y, cl.z);
  sphere.name = `nebula_${idx}`;
  nebulaGroup.add(sphere);
});

// ---- BACKGROUND STARS (deep space) ----
const starCount = 3000;
const starPos = new Float32Array(starCount * 3);
for (let i = 0; i < starCount; i++) {
  const theta = Math.random() * Math.PI * 2;
  const phi = Math.acos(2 * Math.random() - 1);
  const r = 180 + Math.random() * 300;
  starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
  starPos[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
  starPos[i * 3 + 2] = r * Math.cos(phi);
}
const starGeo = new THREE.BufferGeometry();
starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
const starMat = new THREE.PointsMaterial({
  color: 0xffffff,
  size: 0.25,
  transparent: true,
  opacity: 0.18,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
});
const starField = new THREE.Points(starGeo, starMat);
starField.name = 'starField';
scene.add(starField);

// ---- CAMERA ORBIT ----
let camTheta = 0;
let camPhi = Math.PI / 2.8;
let targetTheta = 0;
let targetPhi = Math.PI / 2.8;
let camRadius = 120;
let isDragging = false;
let lastMouse = { x: 0, y: 0 };
let autoRotate = true;

renderer.domElement.addEventListener('mousedown', e => {
  isDragging = true;
  autoRotate = false;
  lastMouse = { x: e.clientX, y: e.clientY };
});
renderer.domElement.addEventListener('mousemove', e => {
  if (!isDragging) return;
  const dx = e.clientX - lastMouse.x;
  const dy = e.clientY - lastMouse.y;
  targetTheta -= dx * 0.005;
  targetPhi = Math.max(0.3, Math.min(Math.PI - 0.3, targetPhi + dy * 0.004));
  lastMouse = { x: e.clientX, y: e.clientY };
});
renderer.domElement.addEventListener('mouseup', () => { isDragging = false; });
renderer.domElement.addEventListener('wheel', e => {
  camRadius = Math.max(40, Math.min(200, camRadius + e.deltaY * 0.08));
});

// Touch support
renderer.domElement.addEventListener('touchstart', e => {
  isDragging = true;
  autoRotate = false;
  lastMouse = { x: e.touches[0].clientX, y: e.touches[0].clientY };
});
renderer.domElement.addEventListener('touchmove', e => {
  if (!isDragging) return;
  const dx = e.touches[0].clientX - lastMouse.x;
  const dy = e.touches[0].clientY - lastMouse.y;
  targetTheta -= dx * 0.005;
  targetPhi = Math.max(0.3, Math.min(Math.PI - 0.3, targetPhi + dy * 0.004));
  lastMouse = { x: e.touches[0].clientX, y: e.touches[0].clientY };
});
renderer.domElement.addEventListener('touchend', () => { isDragging = false; });

// ---- UI Overlay ----
const ui = document.createElement('div');
ui.style.cssText = `
  position: fixed; top: 0; left: 0; right: 0; bottom: 0;
  pointer-events: none; font-family: 'Inter', sans-serif;
  box-sizing: border-box;
`;
ui.innerHTML = `
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500&display=swap" rel="stylesheet">
  <div style="position:absolute; top:24px; left:28px; color:rgba(255,255,255,0.82);">
    <div style="font-size:22px; font-weight:500; letter-spacing:0.12em; text-transform:uppercase; margin-bottom:5px;">Human Universe</div>
    <div style="font-size:11px; font-weight:300; letter-spacing:0.22em; color:rgba(160,190,255,0.6); text-transform:uppercase;">Every point. A life. Every line. A choice.</div>
  </div>
  <div style="position:absolute; bottom:28px; left:28px; color:rgba(255,255,255,0.4); font-size:10px; font-weight:300; letter-spacing:0.15em; line-height:1.9; text-transform:uppercase;">
    <div>● ${HUMAN_COUNT.toLocaleString()} Individuals</div>
    <div>— ${connections.length.toLocaleString()} Connections</div>
    <div>◈ ${CLUSTER_COUNT} Communities</div>
  </div>
  <div style="position:absolute; bottom:28px; right:28px; color:rgba(255,255,255,0.28); font-size:10px; font-weight:300; letter-spacing:0.12em; text-align:right; line-height:1.8; text-transform:uppercase;">
    <div>Drag to explore</div>
    <div>Scroll to zoom</div>
  </div>
  <div id="hud-quote" style="position:absolute; top:50%; left:50%; transform:translate(-50%,-50%);
    color:rgba(180,210,255,0.0); font-size:13px; font-weight:300; letter-spacing:0.18em;
    text-align:center; text-transform:uppercase; transition:opacity 2s; max-width:340px; line-height:1.9;
    pointer-events:none;"></div>
`;
document.body.appendChild(ui);

// Rotating quotes
const quotes = [
  "Isolation is not emptiness.\nIt is uncharted space.",
  "Every cluster was once\na single point of light.",
  "The lines between us\nare not lines at all —\nthey are histories.",
  "Meaning emerges\nfrom the pattern,\nnot the point.",
  "We are both particle\nand wave.",
  "Distance is a choice\nmasquerading as physics.",
];
let quoteIdx = 0;
const quoteEl = document.getElementById('hud-quote');

function showQuote() {
  quoteEl.style.color = 'rgba(180,210,255,0.0)';
  setTimeout(() => {
    quoteEl.innerHTML = quotes[quoteIdx % quotes.length].replace(/\n/g, '<br>');
    quoteEl.style.color = 'rgba(180,210,255,0.45)';
    quoteIdx++;
    setTimeout(() => {
      quoteEl.style.color = 'rgba(180,210,255,0.0)';
    }, 4200);
  }, 400);
}
showQuote();
setInterval(showQuote, 7500);

// ---- ANIMATION ----
const clock = new THREE.Clock();

function animate() {
  const elapsed = clock.getElapsedTime();
  humanMat.uniforms.time.value = elapsed;

  // Auto camera drift
  if (autoRotate) {
    targetTheta += 0.0008;
    targetPhi = Math.PI / 2.8 + Math.sin(elapsed * 0.07) * 0.18;
  }

  // Smooth camera
  camTheta += (targetTheta - camTheta) * 0.04;
  camPhi += (targetPhi - camPhi) * 0.04;
  camera.position.set(
    camRadius * Math.sin(camPhi) * Math.cos(camTheta),
    camRadius * Math.cos(camPhi),
    camRadius * Math.sin(camPhi) * Math.sin(camTheta)
  );
  camera.lookAt(0, 0, 0);

  // Pulse humans (subtle breathing)
  const posAttr = humanGeo.attributes.position;
  const sizeAttr = humanGeo.attributes.size;
  for (let i = 0; i < HUMAN_COUNT; i++) {
    const h = humans[i];
    const pulse = 1.0 + 0.08 * Math.sin(elapsed * h.freq + h.phase);
    sizeAttr.array[i] = (h.isolated ? 1.5 : 0.9 + Math.random() * 0.05) * pulse;
    // Micro-drift
    posAttr.array[i * 3] = h.x + Math.sin(elapsed * 0.18 + h.phase) * 0.12;
    posAttr.array[i * 3 + 1] = h.y + Math.cos(elapsed * 0.14 + h.phase) * 0.10;
    posAttr.array[i * 3 + 2] = h.z + Math.sin(elapsed * 0.22 + h.phase * 1.3) * 0.08;
  }
  posAttr.needsUpdate = true;
  sizeAttr.needsUpdate = true;

  // Update connection positions to follow human micro-drift
  connections.forEach((conn, idx) => {
    const pi = conn.i * 3, pj = conn.j * 3;
    connPosArr[idx * 6] = posAttr.array[pi];
    connPosArr[idx * 6 + 1] = posAttr.array[pi + 1];
    connPosArr[idx * 6 + 2] = posAttr.array[pi + 2];
    connPosArr[idx * 6 + 3] = posAttr.array[pj];
    connPosArr[idx * 6 + 4] = posAttr.array[pj + 1];
    connPosArr[idx * 6 + 5] = posAttr.array[pj + 2];
  });
  connGeo.attributes.position.needsUpdate = true;

  // Animate flow trails
  trailPaths.forEach(tp => {
    const alpha = 0.5 + 0.5 * Math.sin(elapsed * tp.speed + tp.phase);
    tp.line.material.opacity = alpha * 0.42;
  });

  // Pulse nebula halos
  nebulaGroup.children.forEach((mesh, idx) => {
    const s = 1 + 0.04 * Math.sin(elapsed * 0.25 + idx * 0.7);
    mesh.scale.setScalar(s);
    mesh.material.opacity = (0.018 + clusters[idx].density * 0.022) * (0.85 + 0.15 * Math.sin(elapsed * 0.3 + idx));
  });

  // Slowly rotate star field
  starField.rotation.y = elapsed * 0.0015;
  starField.rotation.x = elapsed * 0.0008;

  // Connection line pulse
  connMat.opacity = 0.28 + 0.07 * Math.sin(elapsed * 0.4);

  composer.render();
}
renderer.setAnimationLoop(animate);

// Resize handler
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setSize(window.innerWidth, window.innerHeight);
});