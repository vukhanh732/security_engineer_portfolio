import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { buildDestination } from "./clubhouse-objects.js?v=20261220-wall1";

// Original room architecture. Everything here is procedural geometry or small
// canvas textures, keeping the licensed desk's six artwork files as the budget.
const COLORS = {
  plaster: "#d9d6ce",
  plasterSide: "#c5cbc5",
  plasterDark: "#b8b5ad",
  trim: "#eee9dc",
  oak: "#b89f80",
  walnut: "#6d503a",
  walnutDark: "#4e3a2b",
  dark: "#263837",
  teal: "#224640",
  brass: "#cfa263",
  copper: "#c06e47",
  terracotta: "#b26947",
  leaf: "#4e7657",
};

function builder(root) {
  const materials = new Map();
  function mat(color, roughness = 0.85, metalness = 0.03) {
    const key = `${color}|${roughness}|${metalness}`;
    if (!materials.has(key))
      materials.set(
        key,
        new THREE.MeshStandardMaterial({ color, roughness, metalness }),
      );
    return materials.get(key);
  }
  function box(
    w,
    h,
    d,
    x,
    y,
    z,
    color,
    parent = root,
    roughness = 0.85,
    metalness = 0.03,
  ) {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      mat(color, roughness, metalness),
    );
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  }
  return { box, mat, add: (object) => root.add(object) };
}

function travel(mesh, destination, label) {
  mesh.userData.interaction = { type: "travel", destination, label };
  return mesh;
}

// Batch only static meshes that share materials and attributes. Interactive
// surfaces and moving doors retain their own geometry for accurate picking.
function batchStatic(root) {
  root.updateMatrixWorld(true);
  const inverse = root.matrixWorld.clone().invert(),
    batches = new Map();
  root.traverse((mesh) => {
    if (
      !mesh.isMesh ||
      Array.isArray(mesh.material) ||
      mesh.userData.interaction
    )
      return;
    for (let parent = mesh; parent && parent !== root; parent = parent.parent)
      if (parent.userData.dynamic) return;
    const key =
      mesh.material.uuid + Object.keys(mesh.geometry.attributes).sort().join();
    if (!batches.has(key)) batches.set(key, []);
    batches.get(key).push(mesh);
  });
  for (const meshes of batches.values()) {
    if (meshes.length < 2) continue;
    const geometries = meshes.map((mesh) => {
      let geometry = mesh.geometry.clone();
      if (geometry.index) {
        const flat = geometry.toNonIndexed();
        geometry.dispose();
        geometry = flat;
      }
      geometry.applyMatrix4(inverse.clone().multiply(mesh.matrixWorld));
      return geometry;
    });
    const geometry = mergeGeometries(geometries);
    geometries.forEach((g) => g.dispose());
    if (!geometry) continue;
    const batch = new THREE.Mesh(geometry, meshes[0].material);
    batch.name = "room-static-batch";
    root.add(batch);
    meshes.forEach((mesh) => {
      mesh.removeFromParent();
      mesh.geometry.dispose();
    });
  }
}

let shadowMap;
function shadow(root, x, z, w, d, y) {
  if (!shadowMap) {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const ctx = c.getContext("2d"),
      gradient = ctx.createRadialGradient(64, 64, 8, 64, 64, 63);
    gradient.addColorStop(0, "#14222058");
    gradient.addColorStop(1, "#14222000");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 128, 128);
    shadowMap = new THREE.CanvasTexture(c);
  }
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(w, d),
    new THREE.MeshBasicMaterial({
      map: shadowMap,
      transparent: true,
      depthWrite: false,
    }),
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(x, y, z);
  root.add(mesh);
}

function makeWarmGlowTexture() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const g = c.getContext("2d");
  const grad = g.createRadialGradient(128, 180, 12, 128, 140, 120);
  grad.addColorStop(0, "rgba(255, 214, 138, 0.32)");
  grad.addColorStop(0.55, "rgba(255, 224, 165, 0.12)");
  grad.addColorStop(1, "rgba(255, 224, 165, 0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeInteriorRevealTexture() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 512;
  const g = c.getContext("2d");
  const grad = g.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, "#3d332a");
  grad.addColorStop(0.38, "#6e563c");
  grad.addColorStop(0.76, "#cfa162");
  grad.addColorStop(1, "#f2cf8b");
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 512);
  // Subtle warm interior pendant halo
  const halo = g.createRadialGradient(135, 160, 10, 135, 160, 145);
  halo.addColorStop(0, "rgba(255, 234, 180, 0.72)");
  halo.addColorStop(1, "rgba(255, 234, 180, 0)");
  g.fillStyle = halo;
  g.fillRect(0, 0, 256, 512);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeDuskSkyTexture() {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 384;
  const g = c.getContext("2d");
  const grad = g.createLinearGradient(0, 0, 0, 384);
  grad.addColorStop(0, "#6f8a96");
  grad.addColorStop(0.52, "#a9b9b7");
  grad.addColorStop(0.84, "#e3cca6");
  grad.addColorStop(1, "#f0d9ae");
  g.fillStyle = grad;
  g.fillRect(0, 0, 512, 384);
  // Distant soft twilight skyline silhouettes
  g.fillStyle = "#7a8d91";
  const heights = [62, 110, 78, 134, 92, 118, 68, 96, 82];
  heights.forEach((h, i) => {
    g.fillRect(i * 58, 384 - h, 50, h);
  });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function floor(root, b, { x, z, w, d, y = 0 }) {
  // Grounded architectural cutaway plinth
  b.box(w + 0.32, 0.44, d + 0.32, x, y - 0.25, z, COLORS.walnutDark, root, 0.82);
  b.box(w + 0.14, 0.08, d + 0.14, x, y - 0.04, z, COLORS.walnut, root, 0.78);
  const count = Math.ceil(w / 0.68),
    width = w / count;
  for (let i = 0; i < count; i++) {
    const color = ["#bda485", "#b59b7c", "#c2aa8b", "#b89e7f"][i % 4];
    b.box(
      width - 0.014,
      0.024,
      d - 0.04,
      x - w / 2 + (i + 0.5) * width,
      y,
      z,
      color,
      root,
      0.74,
    );
  }
}

function daylight(root, points, y, opacity = 0.22) {
  const shape = new THREE.Shape();
  points.forEach(([x, z], i) =>
    i ? shape.lineTo(x, -z) : shape.moveTo(x, -z),
  );
  shape.closePath();
  const mesh = new THREE.Mesh(
    new THREE.ShapeGeometry(shape),
    new THREE.MeshBasicMaterial({
      color: "#ffe7b5",
      transparent: true,
      opacity,
      depthWrite: false,
    }),
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = y;
  root.add(mesh);
}

function loftWindow(b, root, x, bottom, w, h, z) {
  const sky = new THREE.Mesh(
    new THREE.PlaneGeometry(w + 0.06, h + 0.06),
    new THREE.MeshBasicMaterial({ map: makeDuskSkyTexture() }),
  );
  sky.position.set(x, bottom + h / 2, z - 0.34);
  root.add(sky);
  // Deep recessed jambs & sill
  for (const side of [-1, 1]) {
    b.box(0.14, h + 0.18, 0.42, x + side * (w / 2 + 0.03), bottom + h / 2, z - 0.14, COLORS.plasterSide, root, 0.88);
    b.box(0.08, h + 0.16, 0.1, x + side * (w / 2 + 0.02), bottom + h / 2, z + 0.06, COLORS.dark, root, 0.45, 0.35);
  }
  b.box(w + 0.22, 0.1, 0.44, x, bottom + h + 0.05, z - 0.14, COLORS.plasterDark, root, 0.88);
  b.box(w + 0.28, 0.11, 0.54, x, bottom - 0.06, z - 0.06, COLORS.trim, root, 0.8);
  b.box(w + 0.2, 0.08, 0.1, x, bottom + h + 0.04, z + 0.06, COLORS.dark, root, 0.45, 0.35);
  // Slim industrial black steel mullions
  for (const fx of [-w / 6, w / 6])
    b.box(0.045, h, 0.06, x + fx, bottom + h / 2, z + 0.03, COLORS.dark, root, 0.45, 0.35);
  b.box(w, 0.045, 0.06, x, bottom + h * 0.56, z + 0.03, COLORS.dark, root, 0.45, 0.35);
  // Soft dusk sunbeam across the oak floor
  for (let col = 0; col < 2; col++) {
    const left = x - w * 0.44 + col * w * 0.46;
    const right = left + w * 0.38;
    daylight(
      root,
      [
        [left, z + 0.3],
        [right, z + 0.3],
        [right + 1.1, z + 6.4],
        [left + 1.1, z + 6.4],
      ],
      0.018,
      0.16,
    );
  }
}

function pottedPlant(b, root, x, y, z) {
  const pot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.23, 0.54, 20),
    b.mat(COLORS.terracotta, 0.78),
  );
  pot.position.set(x, y + 0.27, z);
  root.add(pot);
  const soil = new THREE.Mesh(
    new THREE.CylinderGeometry(0.29, 0.29, 0.04, 16),
    b.mat(COLORS.walnutDark, 0.95),
  );
  soil.position.set(x, y + 0.52, z);
  root.add(soil);
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3 + 0.2;
    const h = 0.55 + (i % 3) * 0.22;
    const stem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.016, 0.022, h, 8),
      b.mat("#3f5e45", 0.8),
    );
    stem.position.set(
      x + Math.cos(a) * 0.14,
      y + 0.52 + h * 0.44,
      z + Math.sin(a) * 0.14,
    );
    stem.rotation.z = -Math.cos(a) * 0.32;
    stem.rotation.x = Math.sin(a) * 0.32;
    root.add(stem);
    const leaf = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 12, 10),
      b.mat(i % 2 ? COLORS.leaf : "#5a8662", 0.72),
    );
    leaf.scale.set(1.2, 0.24, 0.82);
    leaf.position.set(
      x + Math.cos(a) * 0.32,
      y + 0.52 + h * 0.86,
      z + Math.sin(a) * 0.32,
    );
    leaf.rotation.y = -a;
    leaf.rotation.z = 0.28;
    root.add(leaf);
  }
}

function makeCourtArtTexture() {
  const c = document.createElement("canvas");
  c.width = 384;
  c.height = 512;
  const g = c.getContext("2d");
  g.fillStyle = "#f2eee2";
  g.fillRect(0, 0, 384, 512);
  g.fillStyle = "#2d574c";
  g.fillRect(46, 56, 292, 400);
  g.strokeStyle = "#f5f1e4";
  g.lineWidth = 5;
  g.strokeRect(66, 76, 252, 360);
  g.beginPath();
  g.moveTo(66, 256);
  g.lineTo(318, 256);
  g.moveTo(192, 76);
  g.lineTo(192, 204);
  g.moveTo(192, 308);
  g.lineTo(192, 436);
  g.moveTo(66, 204);
  g.lineTo(318, 204);
  g.moveTo(66, 308);
  g.lineTo(318, 308);
  g.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

let walnutDoorTex;
function makeWalnutDoorTexture() {
  if (walnutDoorTex) return walnutDoorTex;
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 1024;
  const g = c.getContext("2d");
  // Rich warm walnut base
  g.fillStyle = "#6d4f38";
  g.fillRect(0, 0, 512, 1024);
  // Subtle vertical wood grain
  for (let x = 0; x < 512; x += 4) {
    const alpha = ((x * 17) % 11) * 0.008;
    g.fillStyle = x % 8 === 0 ? `rgba(38,24,14,${alpha})` : `rgba(180,140,104,${alpha})`;
    g.fillRect(x, 0, 3, 1024);
  }
  // Crisp outer perimeter shadow
  g.strokeStyle = "#483322";
  g.lineWidth = 10;
  g.strokeRect(5, 5, 502, 1014);
  // Two Shaker recessed panels with realistic directional bevel shading (zero 3D z-fighting!)
  const drawPanel = (y, h) => {
    const x = 66,
      w = 380;
    g.fillStyle = "#563d2a";
    g.fillRect(x, y, w, h);
    // Inner beveled molding
    g.fillStyle = "#694c36";
    g.fillRect(x + 18, y + 18, w - 36, h - 36);
    // Top & left recessed shadow
    g.fillStyle = "rgba(32, 20, 12, 0.36)";
    g.fillRect(x, y, w, 14);
    g.fillRect(x, y, 14, h);
    // Bottom & right warm highlight
    g.fillStyle = "rgba(218, 184, 146, 0.22)";
    g.fillRect(x, y + h - 10, w, 10);
    g.fillRect(x + w - 10, y, 10, h);
    // Crisp inner hairline
    g.strokeStyle = "#4b3524";
    g.lineWidth = 3;
    g.strokeRect(x + 18, y + 18, w - 36, h - 36);
  };
  drawPanel(76, 460);
  drawPanel(584, 344);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  walnutDoorTex = tex;
  return tex;
}

function doorway(
  root,
  b,
  {
    x,
    z,
    floorY,
    destination,
    label,
    side,
    wallThickness = 0.24,
    warmAlcove = false,
  },
) {
  const leaf = new THREE.Group();
  leaf.name = destination + "-door";
  leaf.userData.dynamic = true;
  // Hinged cleanly at z (clear leaf width = 2.04 from z to z + 2.04)
  leaf.position.set(x + side * 0.04, floorY, z);
  root.add(leaf);

  // Single solid walnut Shaker-panel slab (ZERO overlapping coplanar boxes!)
  const doorMat = new THREE.MeshStandardMaterial({
    map: makeWalnutDoorTexture(),
    roughness: 0.68,
    metalness: 0.04,
  });
  const slab = new THREE.Mesh(new THREE.BoxGeometry(0.09, 4.34, 2.04), doorMat);
  slab.position.set(0, 2.19, 1.02);
  leaf.add(slab);

  // Brushed brass escutcheon & lever handle clearly proud of the door face
  const faceX = side * 0.065;
  b.box(0.03, 0.22, 0.07, faceX, 2.02, 1.82, COLORS.brass, leaf, 0.3, 0.68);
  b.box(0.09, 0.045, 0.045, faceX + side * 0.04, 2.02, 1.82, COLORS.brass, leaf, 0.28, 0.7);
  b.box(0.04, 0.042, 0.26, faceX + side * 0.08, 2.02, 1.71, COLORS.brass, leaf, 0.28, 0.7);
  leaf.traverse((mesh) => {
    if (mesh.isMesh) travel(mesh, destination, label);
  });

  // Recessed jamb liners strictly INSIDE the 2.20 x 4.46 wall cutout (zero overlap!)
  for (const jz of [z - 0.04, z + 2.08])
    travel(
      b.box(wallThickness, 4.46, 0.08, x, floorY + 2.23, jz, COLORS.trim, root, 0.84),
      destination,
      label,
    );
  travel(
    b.box(wallThickness, 0.08, 2.2, x, floorY + 4.42, z + 1.02, COLORS.trim, root, 0.84),
    destination,
    label,
  );
  // Dark walnut floor threshold sill
  travel(
    b.box(wallThickness + 0.08, 0.04, 2.04, x, floorY + 0.02, z + 1.02, COLORS.walnutDark, root, 0.78),
    destination,
    label,
  );

  // Proud mitered architrave trim strictly in front of the wall face (no z-fighting!)
  const trimX = x + side * (wallThickness / 2 + 0.028);
  for (const cz of [z - 0.1, z + 2.14])
    travel(
      b.box(0.052, 4.58, 0.14, trimX, floorY + 2.29, cz, COLORS.trim, root, 0.84),
      destination,
      label,
    );
  travel(
    b.box(0.052, 0.14, 2.38, trimX, floorY + 4.53, z + 1.02, COLORS.trim, root, 0.84),
    destination,
    label,
  );

  // Warm recessed interior alcove strictly behind the wall outer face
  if (warmAlcove) {
    const backX = x - side * (wallThickness / 2 + 0.44);
    const reveal = new THREE.Mesh(
      new THREE.PlaneGeometry(2.16, 4.44),
      new THREE.MeshBasicMaterial({
        map: makeInteriorRevealTexture(),
        side: THREE.DoubleSide,
      }),
    );
    reveal.position.set(backX, floorY + 2.22, z + 1.02);
    reveal.rotation.y = (side * Math.PI) / 2;
    root.add(reveal);
    travel(reveal, destination, label);
    // Sealed side walls & ceiling of the recessed alcove
    const midX = x - side * (wallThickness / 2 + 0.22);
    for (const az of [z - 0.08, z + 2.12])
      b.box(0.44, 4.46, 0.04, midX, floorY + 2.23, az, COLORS.walnutDark, root, 0.88);
    b.box(0.44, 0.04, 2.2, midX, floorY + 4.44, z + 1.02, COLORS.walnutDark, root, 0.88);
  }

  let motion = null,
    angle = 0;
  function setOpen(open, immediate = false) {
    const target = open ? (-side * Math.PI) / 2 : 0;
    if (immediate) {
      angle = target;
      leaf.rotation.y = angle;
      motion = null;
    } else if (target !== angle)
      motion = { from: angle, to: target, start: performance.now() };
  }
  return {
    setOpen,
    update(now) {
      if (!motion) return false;
      const t = Math.min(1, (now - motion.start) / 420),
        ease = t * t * (3 - 2 * t);
      angle = motion.from + (motion.to - motion.from) * ease;
      leaf.rotation.y = angle;
      if (t === 1) motion = null;
      return !!motion;
    },
    finishMotion() {
      if (motion) {
        angle = motion.to;
        leaf.rotation.y = angle;
        motion = null;
      }
    },
  };
}

// The skyline is the same original artwork as the desktop wallpaper.
// Batch the furnishings with their wall so the orbit cutaway stays clear.
function furnishStudy(wall, b, harbour, floorY) {
  const { box, mat } = b;
  const {
    walnut: wood,
    dark: ink,
    brass,
    trim: paper,
    teal,
    copper,
    oak,
  } = COLORS;
  const palette = [teal, copper, paper, brass, ink, "#7b8f8a"];
  function round(x, y, z, r, h, c, top = r) {
    const mesh = new THREE.Mesh(
      new THREE.CylinderGeometry(top, r, h, 32),
      mat(c),
    );
    mesh.position.set(x, y, z);
    wall.add(mesh);
    return mesh;
  }
  function disc(x, y, z, r, h, c) {
    round(x, y, z, r, h, c).rotation.x = Math.PI / 2;
  }
  function books(x, y, count) {
    for (let i = 0; i < count; i++) {
      const h = 0.52 + ((i * 5) % 7) * 0.055;
      const left = x + 0.174 * i;
      box(0.168, h, 0.45, left, y + h / 2, -3.63, palette[i % 6]);
      for (const dy of [0.09, h - 0.12])
        box(0.14, 0.033, 0.01, left, y + dy, -3.4, paper);
    }
  }
  // Recessed window, sash, blinds and a deep sill
  const view = new THREE.Mesh(
    new THREE.PlaneGeometry(5.2, 3.25),
    new THREE.MeshBasicMaterial({ map: harbour }),
  );
  view.position.set(0.15, 1.25, -4.04);
  wall.add(view);
  for (const x of [-2.45, 2.75, -0.7, 1.04])
    box(0.09, 3.36, 0.14, x, 1.25, -3.95, ink);
  for (const y of [-0.38, 2.88, 2.06])
    box(5.3, 0.09, 0.15, 0.15, y, -3.94, ink);
  box(5.65, 0.15, 0.63, 0.15, -0.46, -3.75, wood);
  for (let i = 0; i < 6; i++)
    box(5.38, 0.058, 0.18, 0.15, 2.94 - i * 0.105, -3.8, oak).rotation.x = 0.25;
  for (const x of [-1.96, 2.25]) box(0.032, 0.66, 0.04, x, 2.67, -3.7, wood);
  box(0.019, 1.7, 0.02, 2.77, 2.04, -3.7, wood);
  round(2.77, 1.18, -3.7, 0.05, 0.12, brass);
  pottedPlant(b, wall, -1.94, -0.385, -3.72);
  books(1.66, -0.385, 5);

  // Drawer cabinet with inset label holders
  const cx = -3.96;
  shadow(wall, cx, -3, 4, 3, floorY + 0.025);
  box(2.1, 2.28, 1.3, cx, -1.78, -3.33, ink);
  box(2.22, 0.12, 1.4, cx, -0.58, -3.33, wood);
  for (let i = 0; i < 4; i++) {
    const y = -2.62 + i * 0.55;
    box(2.02, 0.515, 0.09, cx, y, -2.65, teal);
    box(0.56, 0.21, 0.05, cx, y, -2.58, brass);
    box(0.45, 0.12, 0.06, cx, y, -2.57, paper);
    box(0.37, 0.04, 0.11, cx, y - 0.135, -2.53, ink);
  }
  // Paper feed, scanner lid and printer controls
  box(1.6, 0.55, 0.96, cx, -0.235, -3.23, paper);
  box(1.49, 0.08, 0.86, cx, 0.08, -3.23, ink);
  box(1.16, 0.22, 0.04, cx, -0.3, -2.74, ink);
  box(1, 0.025, 0.56, cx, -0.37, -2.49, paper);
  box(0.3, 0.072, 0.03, cx + 0.52, -0.079, -2.74, teal);
  // Wall clock
  disc(cx, 1.76, -3.96, 0.75, 0.19, ink);
  disc(cx, 1.76, -3.85, 0.68, 0.04, paper);
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    box(
      0.035,
      0.113,
      0.02,
      cx + 0.56 * Math.sin(a),
      1.76 + 0.56 * Math.cos(a),
      -3.82,
      ink,
    ).rotation.z = -a;
  }
  box(0.045, 0.55, 0.03, cx + 0.234, 1.9, -3.8, ink).rotation.z = -1.03;
  box(0.055, 0.37, 0.03, cx - 0.137, 1.88, -3.78, ink).rotation.z = 0.83;
  disc(cx, 1.76, -3.74, 0.075, 0.05, copper);

  // Pinboard links to the incident notebook
  box(3.46, 2.12, 0.16, 4.99, 0.67, -3.975, wood);
  const board = box(3.28, 1.94, 0.055, 4.99, 0.67, -3.88, "#b78455");
  board.userData.interaction = {
    type: "app",
    destination: "writing",
    label: "Open the notebook",
  };
  for (const [x, y, c, a] of [
    [3.92, 0.98, paper, 0.08],
    [4.83, 0.77, "#ffe29a", -0.08],
    [5.91, 1.06, paper, -0.12],
    [5.62, 0.16, "#a2c8ba", 0.07],
    [4.14, 0.05, "#ffac78", -0.11],
  ]) {
    const note = box(0.74, 0.78, 0.025, x, y, -3.82, c);
    note.rotation.z = a;
    note.userData.interaction = board.userData.interaction;
    for (let j = 0; j < 4; j++)
      box(
        j === 3 ? 0.26 : 0.5,
        0.027,
        0.015,
        x,
        y + 0.14 - j * 0.11,
        -3.799,
        j === 0 ? teal : wood,
      ).rotation.z = a;
    disc(x, y + 0.32, -3.78, 0.055, 0.07, copper);
  }
  // Shelf with manuals, a compact speaker and a film camera
  box(3.9, 0.12, 0.82, 5, 2.08, -3.65, wood);
  for (const x of [3.51, 6.47]) box(0.09, 0.39, 0.35, x, 1.86, -3.86, ink);
  books(3.31, 2.14, 7);
  box(0.92, 0.53, 0.45, 5.23, 2.405, -3.62, ink);
  box(0.92, 0.1, 0.45, 5.23, 2.66, -3.62, paper);
  box(0.34, 0.12, 0.24, 5.23, 2.76, -3.6, ink);
  disc(5.23, 2.41, -3.34, 0.23, 0.22, wood);
  disc(5.23, 2.41, -3.21, 0.17, 0.07, ink);
  box(0.64, 0.92, 0.55, 6.36, 2.6, -3.6, wood);
  disc(6.36, 2.46, -3.3, 0.22, 0.08, ink);
  disc(6.36, 2.87, -3.3, 0.107, 0.08, ink);
  disc(6.36, 2.46, -3.24, 0.084, 0.05, oak);
  // Reading light beside the desk
  shadow(wall, -3.23, -1.63, 1.9, 1.62, floorY + 0.035);
  round(-3.23, -2.89, -1.63, 0.56, 0.15, ink);
  round(-3.23, -0.69, -1.63, 0.044, 4.28, brass);
  round(-3.23, 1.25, -1.63, 0.64, 0.73, "#da6a34", 0.34);
  round(-3.23, 1.68, -1.63, 0.11, 0.16, ink);
  const bulb = round(-3.23, 0.88, -1.63, 0.6, 0.033, paper);
  bulb.material = new THREE.MeshBasicMaterial({ color: "#fff6c2" });
  const pool = new THREE.PointLight("#ffb767", 5, 4);
  pool.position.set(-3.23, 0.71, -1.63);
  wall.add(pool);
  batchStatic(wall);
}
export function buildStudyRoom(desk) {
  // Architectural back-right corner walls ground the studio desk, with the
  // walnut Hobbies door set cleanly flush into the right wall (zero floating!).
  const root = new THREE.Group();
  root.name = "office-hobbies-door";
  const floorY = -2.98;
  const wallH = 8.2;

  // Back architectural studio wall (z = -4.2)
  const backWall = new THREE.Group();
  backWall.userData.dynamic = true;
  root.add(backWall);
  const bb = builder(backWall);
  bb.box(19.64, wallH, 0.24, -2.18, floorY + wallH / 2, -4.2, "#d0cfc8", backWall, 0.94);
  bb.box(19.4, 0.2, 0.04, -2.3, floorY + 0.1, -4.06, "#e3e0d6", backWall, 0.88);

  furnishStudy(backWall, bb, desk.userData.harbour, floorY);

  // Right architectural studio wall (x = 7.52) with clean cutout z: -0.90 .. +1.30
  const rightWall = new THREE.Group();
  rightWall.userData.dynamic = true;
  root.add(rightWall);
  const rb = builder(rightWall);
  const rightTone = "#c3c2bb";
  // Rear section (z: -4.08 .. -0.90)
  rb.box(0.24, wallH, 3.18, 7.52, floorY + wallH / 2, -2.49, rightTone, rightWall, 0.94);
  // Front section (z: +1.30 .. +7.20)
  rb.box(0.24, wallH, 5.9, 7.52, floorY + wallH / 2, 4.25, rightTone, rightWall, 0.94);
  // Header above door cutout (z: -0.90 .. +1.30, y: floorY + 4.46 .. floorY + wallH)
  const headerH = wallH - 4.46;
  rb.box(0.24, headerH, 2.2, 7.52, floorY + 4.46 + headerH / 2, 0.2, rightTone, rightWall, 0.94);
  // Clean baseboards strictly clear of the door architrave (z <= -0.98 and z >= 1.38)
  rb.box(0.04, 0.2, 3.08, 7.38, floorY + 0.1, -2.54, "#e0ddd3", rightWall, 0.88);
  rb.box(0.04, 0.2, 5.82, 7.38, floorY + 0.1, 4.29, "#e0ddd3", rightWall, 0.88);
  // Understated brushed-brass architectural plaque beside the door (decorative)
  rb.box(0.03, 0.15, 0.24, 7.38, floorY + 2.86, -1.24, COLORS.brass, rightWall, 0.3, 0.68);

  // Flush walnut doorway set cleanly inside the right wall
  root.userData.portal = doorway(rightWall, rb, {
    x: 7.52,
    z: -0.82,
    floorY,
    destination: "hobbies",
    label: "Explore my hobbies",
    side: -1,
    wallThickness: 0.24,
    warmAlcove: true,
  });

  // Subtle warm light bleed along the floor right under the door threshold
  const spill = new THREE.Mesh(
    new THREE.PlaneGeometry(1.9, 2.6),
    new THREE.MeshBasicMaterial({
      map: makeWarmGlowTexture(),
      transparent: true,
      depthWrite: false,
    }),
  );
  spill.rotation.x = -Math.PI / 2;
  spill.rotation.z = Math.PI / 2;
  spill.position.set(6.55, floorY + 0.012, 0.2);
  rightWall.add(spill);
  travel(spill, "hobbies", "Explore my hobbies");

  // Layer the woven rug over the baked shadows of the desk and chair.
  const weave = document.createElement("canvas");
  weave.width = 1024;
  weave.height = 768;
  const g = weave.getContext("2d");
  g.fillStyle = "#7399a0";
  g.fillRect(0, 0, 1024, 768);
  for (let i = 0; i < 3; i++) {
    const offset = [17, 29, 72][i];
    g.strokeStyle = i === 1 ? "#e39a70" : "#ffe1b9";
    g.lineWidth = i === 1 ? 9 : 4;
    g.strokeRect(offset, offset, 1024 - offset * 2, 768 - offset * 2);
  }
  g.strokeStyle = "#ffe2ba";
  g.lineWidth = 5;
  for (let x = 64; x < 1024; x += 32)
    for (const y of [51, 717]) {
      g.beginPath();
      g.moveTo(x - 11, y);
      g.lineTo(x, y + 9);
      g.lineTo(x + 11, y);
      g.lineTo(x, y - 9);
      g.closePath();
      g.stroke();
    }
  for (let y = 0; y < 768; y += 5) {
    g.fillStyle = "#15373715";
    g.fillRect(0, y, 1024, 2);
  }
  const rugMap = new THREE.CanvasTexture(weave);
  rugMap.colorSpace = THREE.SRGBColorSpace;
  rugMap.anisotropy = 4;
  const rug = new THREE.Mesh(
    new THREE.PlaneGeometry(8.3, 6.1),
    new THREE.MeshBasicMaterial({
      map: rugMap,
      transparent: true,
      opacity: 0.54,
      depthWrite: false,
    }),
  );
  rug.position.set(-0.41, floorY + 0.009, 1.38);
  rug.rotation.x = -Math.PI / 2;
  root.add(rug);
  // A framed sports print points towards the hobbies loft.
  rb.box(0.11, 2.01, 1.51, 7.32, 1.1, -2.53, COLORS.walnut);
  const print = new THREE.Mesh(
    new THREE.PlaneGeometry(1.35, 1.84),
    new THREE.MeshBasicMaterial({ map: makeCourtArtTexture() }),
  );
  print.rotation.y = -Math.PI / 2;
  print.position.set(7.25, 1.1, -2.53);
  rightWall.add(print);
  desk.add(root);
  desk.userData.portal = root.userData.portal;
  desk.userData.cutaways = [
    { group: rightWall, x: 7.4, side: -1 },
    { group: backWall, axis: "z", z: -4.08, side: 1 },
  ];
  return desk;
}

export function buildHobbiesRoom() {
  const root = new THREE.Group();
  root.name = "hobbies";
  const b = builder(root);

  // Warm architectural interior lights (only active when hobbies loft is visible)
  const arcadeLight = new THREE.PointLight("#8ce8c4", 7, 9, 1.5);
  arcadeLight.position.set(0.2, 2.6, -4.4);
  root.add(arcadeLight);
  const benchLamp = new THREE.PointLight("#ffdfa8", 9, 9, 1.5);
  benchLamp.position.set(2.4, 2.4, -5.0);
  root.add(benchLamp);
  const loungeLamp = new THREE.PointLight("#ffd696", 15, 11, 1.4);
  loungeLamp.position.set(5.4, 2.9, 2.6);
  root.add(loungeLamp);
  const windowFill = new THREE.PointLight("#ffe6be", 8, 13, 1.4);
  windowFill.position.set(-3.8, 3.6, -6.2);
  root.add(windowFill);

  // Cohesive loft floor & solid cutaway plinth (16.4 x 15.6)
  floor(root, b, { x: 1.2, z: -0.4, w: 16.4, d: 15.6 });
  shadow(root, 1.2, -0.4, 19.6, 18.8, -0.49);

  // Back north wall with recessed loft window opening on left (x: -5.9 to -2.5)
  b.box(16.4, 1.45, 0.24, 1.2, 0.725, -8.2, COLORS.plaster, root, 0.9);
  b.box(16.4, 1.35, 0.24, 1.2, 5.125, -8.2, COLORS.plaster, root, 0.9);
  b.box(1.1, 3.0, 0.24, -6.45, 2.95, -8.2, COLORS.plaster, root, 0.9);
  b.box(11.9, 3.0, 0.24, 3.45, 2.95, -8.2, COLORS.plaster, root, 0.9);
  // Baseboard & subtle upper trim rail
  b.box(16.4, 0.16, 0.28, 1.2, 0.1, -8.06, COLORS.trim, root, 0.82);
  b.box(16.4, 0.14, 0.3, 1.2, 5.78, -8.06, COLORS.trim, root, 0.82);

  // Acoustic vertical walnut slat feature wall behind the Game-Making & Arcade corner
  for (let i = 0; i < 19; i++) {
    b.box(0.08, 4.75, 0.07, -1.25 + i * 0.24, 2.6, -8.03, COLORS.walnut, root, 0.7);
  }
  // Floating game-dev shelf & small corkboard above the dev bench
  b.box(2.05, 0.07, 0.36, 2.05, 3.35, -7.86, COLORS.walnut, root, 0.7);
  for (const [bx, col, bh] of [
    [1.3, COLORS.teal, 0.34],
    [1.42, COLORS.copper, 0.28],
    [1.54, COLORS.trim, 0.31],
    [2.38, COLORS.brass, 0.24],
    [2.54, COLORS.teal, 0.3],
  ]) {
    b.box(0.09, bh, 0.22, bx, 3.39 + bh / 2, -7.85, col, root, 0.75);
  }
  // Small pinboard with pixel-art / palette swatches
  b.box(1.22, 0.74, 0.04, 2.05, 2.55, -7.99, "#b99a73", root, 0.9);
  for (const [px, py, col] of [
    [1.72, 2.66, "#6ee0b0"],
    [2.02, 2.62, "#f0b25c"],
    [2.32, 2.66, "#fffdf1"],
    [1.86, 2.38, "#d9774d"],
    [2.24, 2.4, "#86b9c9"],
  ]) {
    b.box(0.22, 0.18, 0.02, px, py, -7.96, col, root, 0.8);
  }

  // Tall loft window with dusk skyline & warm sunbeam
  loftWindow(b, root, -4.2, 1.45, 3.4, 3.0, -8.1);

  // Cutaway side walls (west houses return door to study; east closes right side)
  const east = new THREE.Group();
  east.userData.dynamic = true;
  root.add(east);
  b.box(0.24, 5.8, 15.6, 9.4, 2.9, -0.4, COLORS.plasterSide, east, 0.9);
  b.box(0.28, 0.16, 15.6, 9.26, 0.1, -0.4, COLORS.trim, east, 0.82);
  b.box(0.3, 0.14, 15.6, 9.26, 5.78, -0.4, COLORS.trim, east, 0.82);

  const west = new THREE.Group();
  west.userData.dynamic = true;
  root.add(west);
  const wb = builder(west);
  // Exact clear door cutout: z = 2.30 .. 4.50, y = 0 .. 4.46 (zero z-fighting!)
  wb.box(0.24, 5.8, 10.5, -7.0, 2.9, -2.95, COLORS.plasterSide, west, 0.9);
  wb.box(0.24, 5.8, 2.9, -7.0, 2.9, 5.95, COLORS.plasterSide, west, 0.9);
  wb.box(0.24, 1.34, 2.2, -7.0, 5.13, 3.4, COLORS.plasterSide, west, 0.9);
  // Clean baseboards strictly clear of door trim (z <= 2.20 and z >= 4.60)
  wb.box(0.04, 0.16, 10.4, -6.86, 0.1, -3.0, COLORS.trim, west, 0.82);
  wb.box(0.04, 0.16, 2.8, -6.86, 0.1, 6.0, COLORS.trim, west, 0.82);
  // Framed minimalist Badminton Court art print mounted cleanly on the west wall
  const artFrame = wb.box(0.06, 1.54, 1.18, -6.84, 2.65, -3.5, COLORS.walnut, west, 0.7);
  artFrame.userData.interaction = {
    type: "app",
    destination: "badminton",
    label: "Play badminton",
  };
  const artPrint = new THREE.Mesh(
    new THREE.PlaneGeometry(1.04, 1.4),
    new THREE.MeshBasicMaterial({ map: makeCourtArtTexture() }),
  );
  artPrint.position.set(-6.8, 2.65, -3.5);
  artPrint.rotation.y = Math.PI / 2;
  artPrint.userData.interaction = {
    type: "app",
    destination: "badminton",
    label: "Play badminton",
  };
  west.add(artPrint);

  root.userData.cutaways = [
    { group: west, x: -7.0 },
    { group: east, x: 9.4, side: -1 },
  ];

  // Warm woven entry runner rug & cozy vinyl/reading bench near the study door
  b.box(5.0, 0.018, 2.0, -3.3, 0.011, 3.4, "#8b7c6b", root, 0.94);
  b.box(4.7, 0.02, 1.72, -3.3, 0.013, 3.4, "#9d8d7a", root, 0.94);
  b.box(2.2, 0.1, 0.68, -2.8, 0.52, 5.7, COLORS.walnut, root, 0.72);
  b.box(2.04, 0.08, 0.58, -2.8, 0.6, 5.7, "#d9d2c0", root, 0.9);
  for (const bx of [-3.7, -1.9])
    for (const bz of [5.46, 5.94])
      b.box(0.07, 0.48, 0.07, bx, 0.24, bz, COLORS.dark, root, 0.5);
  // Small stacked indie artbooks on the entry bench
  b.box(0.36, 0.05, 0.46, -2.1, 0.66, 5.72, COLORS.teal, root, 0.8);
  b.box(0.32, 0.04, 0.42, -2.08, 0.71, 5.7, COLORS.copper, root, 0.8);

  // 1. Game-Making & Indie Arcade Corner (hero center-back against walnut slats)
  const arcade = buildDestination("arcade");
  arcade.position.set(1.0, 0.015, -5.9);
  root.add(arcade);

  // 2. Sunlit Badminton Gear Corner (back-left under the loft window)
  const badminton = buildDestination("badminton");
  badminton.position.set(-3.8, 0.015, -4.1);
  root.add(badminton);

  // 3. Compact Home-Gym Corner (back-right)
  const gym = buildDestination("gym");
  gym.position.set(6.2, 0.015, -4.6);
  root.add(gym);

  // 4. Cozy Card Lounge Corner (front-right on woven slate-teal rug)
  b.box(5.8, 0.02, 5.4, 5.4, 0.012, 2.6, "#6f807b", root, 0.94);
  const lounge = buildDestination("lounge");
  lounge.position.set(5.4, 0.022, 2.6);
  root.add(lounge);

  // Low walnut credenza + warm glowing orb lamp beside the card lounge
  b.box(0.68, 0.84, 2.5, 8.65, 0.44, 2.6, COLORS.walnut, root, 0.72);
  for (const dz of [1.85, 3.35]) {
    b.box(0.04, 0.34, 1.05, 8.29, 0.44, dz, COLORS.walnutDark, root, 0.78);
    b.box(0.06, 0.04, 0.24, 8.26, 0.48, dz, COLORS.brass, root, 0.32, 0.65);
  }
  const orb = new THREE.Mesh(
    new THREE.SphereGeometry(0.22, 18, 18),
    new THREE.MeshBasicMaterial({ color: "#ffebc2" }),
  );
  orb.position.set(8.62, 1.08, 1.85);
  root.add(orb);
  // Potted monstera plants for warmth & life
  pottedPlant(b, root, -6.15, 0.02, -6.9);
  pottedPlant(b, root, 8.5, 0.02, 5.8);

  // Warm standing floor lamp near the west study doorway
  b.box(0.32, 0.04, 0.32, -6.0, 0.03, 5.7, COLORS.dark, root, 0.5, 0.35);
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.025, 0.025, 2.55, 12),
    b.mat(COLORS.brass, 0.35, 0.65),
  );
  pole.position.set(-6.0, 1.3, 5.7);
  root.add(pole);
  const floorShade = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.32, 0.42, 24),
    new THREE.MeshBasicMaterial({ color: "#f6e5c3" }),
  );
  floorShade.position.set(-6.0, 2.55, 5.7);
  root.add(floorShade);

  // Minimalist brass-rimmed wall clock on north wall
  const clock = new THREE.Mesh(
    new THREE.CylinderGeometry(0.38, 0.38, 0.06, 32),
    b.mat(COLORS.trim, 0.75),
  );
  clock.rotation.x = Math.PI / 2;
  clock.position.set(-1.95, 4.35, -8.04);
  root.add(clock);
  b.box(0.22, 0.03, 0.025, -2.04, 4.35, -7.99, COLORS.dark, root, 0.5);
  b.box(0.03, 0.24, 0.025, -1.95, 4.46, -7.98, COLORS.copper, root, 0.5);

  // Return doorway to the study (zero-overlap textured walnut door!)
  root.userData.portal = doorway(west, wb, {
    x: -7.0,
    z: 2.38,
    floorY: 0,
    destination: "study",
    label: "Back to my study",
    side: 1,
    wallThickness: 0.24,
    warmAlcove: false,
  });

  batchStatic(root);
  return root;
}
