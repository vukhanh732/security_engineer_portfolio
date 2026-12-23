import * as THREE from "three";
import { personalizeDesk } from "./desk-props.js?v=20261031-office1";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

// Desk meshes and baked lighting: Henry Heffernan, MIT. Full source/notice are
// retained in assets/desk/. No runtime lights, postprocessing or HDRs are used
// for the desk. Mesh names and UVs are preserved from the licensed artwork.
export async function buildDesk(manager, anisotropy = 8) {
  const group = new THREE.Group();
  group.name = "study";
  const models = new GLTFLoader(manager),
    textures = new THREE.TextureLoader(manager);
  await Promise.all(
    ["computer", "world", "decor"].map(async (name) => {
      const [gltf, texture] = await Promise.all([
        models.loadAsync(`assets/desk/${name}.glb`),
        textures.loadAsync(`assets/desk/${name}.webp`),
      ]);
      texture.flipY = false;
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = anisotropy;
      const material = new THREE.MeshBasicMaterial({ map: texture });
      gltf.scene.traverse((mesh) => {
        if (!mesh.isMesh) return;
        mesh.scale.setScalar(0.9);
        mesh.material = material;
        if (
          ["computer", "keyboard", "mouse", "monitor_base"].includes(mesh.name)
        )
          mesh.userData.interaction = {
            type: "computer",
            label: "Use the computer",
          };
        if (
          [
            "binder_1",
            "binder_2",
            "paper_holder_top",
            "paper_stack_1",
          ].includes(mesh.name)
        )
          mesh.userData.interaction = {
            type: "app",
            destination: "writing",
            label: "Open the notebook",
          };
        if (mesh.name === "paper")
          mesh.material = new THREE.MeshBasicMaterial({ color: "#eeeade" });
      });
      group.add(gltf.scene);
    }),
  );
  const harbour = await textures.loadAsync("images/harbour.webp");
  harbour.colorSpace = THREE.SRGBColorSpace;
  group.userData.harbour = harbour;
  const screen = document.createElement("canvas");
  screen.width = 1024;
  screen.height = 768;
  const ctx = screen.getContext("2d");
  ctx.drawImage(harbour.image, 0, 0, 1024, 768);
  ctx.fillStyle = "#10264155";
  ctx.fillRect(0, 0, 1024, 768);
  ctx.fillStyle = "#f8f7ea";
  ctx.font = "bold 42px sans-serif";
  ctx.fillText("Vu’s computer", 55, 79);
  for (const [i, text] of [
    "My Projects",
    "Experience",
    "Notebook",
    "Games",
  ].entries()) {
    const y = 155 + i * 120;
    ctx.fillStyle = "#e1cc83";
    ctx.fillRect(55, y, 54, 42);
    ctx.fillRect(55, y - 10, 24, 12);
    ctx.fillStyle = "#fffef4";
    ctx.font = "29px sans-serif";
    ctx.fillText(text, 135, y + 34);
  }
  ctx.fillStyle = "#d4d4c9";
  ctx.fillRect(0, 717, 1024, 51);
  ctx.fillStyle = "#252d29";
  ctx.font = "bold 28px sans-serif";
  ctx.fillText("VL  Start", 22, 751);
  const map = new THREE.CanvasTexture(screen);
  map.colorSpace = THREE.SRGBColorSpace;
  const display = new THREE.Mesh(
    new THREE.PlaneGeometry(1.28, 1.024),
    new THREE.MeshBasicMaterial({ map }),
  );
  display.position.set(0, 0.95, 0.257);
  display.rotation.x = (-3 * Math.PI) / 180;
  display.userData.interaction = {
    type: "computer",
    label: "Use the computer",
  };
  group.add(display);
  personalizeDesk(group);
  return group;
}

function makeArcadeScreen() {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 384;
  const g = c.getContext("2d");
  const grad = g.createRadialGradient(256, 320, 20, 256, 200, 320);
  grad.addColorStop(0, "#1c4039");
  grad.addColorStop(1, "#0d1817");
  g.fillStyle = grad;
  g.fillRect(0, 0, 512, 384);
  g.strokeStyle = "#7ee2b822";
  for (let x = 32; x < 512; x += 32) {
    g.beginPath();
    g.moveTo(x, 0);
    g.lineTo(x, 384);
    g.stroke();
  }
  g.fillStyle = "#6ee0b0";
  g.font = "bold 28px monospace";
  g.textAlign = "center";
  g.fillText("PACKET SLAYER", 256, 78);
  // Mini pixel monsters
  const drawSlime = (x, y, col, word) => {
    g.fillStyle = col;
    g.beginPath();
    g.arc(x, y, 20, Math.PI, 0);
    g.lineTo(x + 20, y + 16);
    g.lineTo(x - 20, y + 16);
    g.closePath();
    g.fill();
    g.fillStyle = "#10201c";
    g.fillRect(x - 8, y - 4, 5, 6);
    g.fillRect(x + 3, y - 4, 5, 6);
    g.fillStyle = "#162925";
    g.fillRect(x - 40, y + 22, 80, 24);
    g.fillStyle = "#ffd782";
    g.font = "bold 17px monospace";
    g.fillText(word, x, y + 40);
  };
  drawSlime(135, 165, "#55c595", "patch");
  drawSlime(365, 152, "#d9774d", "token");
  drawSlime(255, 232, "#78a9ba", "sudo");
  g.strokeStyle = "#7ee2b8";
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(256, 344);
  g.lineTo(255, 245);
  g.stroke();
  g.fillStyle = "#264e46";
  g.fillRect(228, 330, 56, 30);
  g.fillStyle = "#9ef5cf";
  g.font = "bold 20px monospace";
  g.fillText(">_", 256, 352);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeDevScreen() {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 320;
  const g = c.getContext("2d");
  g.fillStyle = "#151f22";
  g.fillRect(0, 0, 512, 320);
  g.fillStyle = "#1e2d31";
  g.fillRect(0, 0, 512, 30);
  g.fillStyle = "#9eb8b2";
  g.font = "600 14px monospace";
  g.fillText("game-engine · scene.ts", 14, 20);
  // Left viewport wireframe diamond (nod to BrainTrain 3D campaign)
  g.strokeStyle = "#6ee0b0";
  g.lineWidth = 2;
  g.strokeRect(20, 48, 220, 248);
  g.beginPath();
  g.moveTo(130, 92);
  g.lineTo(192, 172);
  g.lineTo(130, 252);
  g.lineTo(68, 172);
  g.closePath();
  g.moveTo(130, 92);
  g.lineTo(130, 252);
  g.moveTo(68, 172);
  g.lineTo(192, 172);
  g.stroke();
  // Right code lines
  const colors = ["#7ee2b8", "#f0b25c", "#9ac0cf", "#d6ddd7", "#7ee2b8"];
  for (let i = 0; i < 11; i++) {
    g.fillStyle = colors[i % colors.length];
    const indent = (i % 3) * 16;
    g.fillRect(262 + indent, 60 + i * 21, 95 + ((i * 37) % 105), 8);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeMarqueeTexture() {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 128;
  const g = c.getContext("2d");
  g.fillStyle = "#142a27";
  g.fillRect(0, 0, 512, 128);
  g.strokeStyle = "#e6a75a";
  g.lineWidth = 8;
  g.strokeRect(8, 8, 496, 112);
  g.fillStyle = "#fff5d6";
  g.font = "700 44px Arial";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText("PACKET SLAYER", 256, 66);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Original furniture modules placed inside the After Hours loft.
export function buildDestination(name) {
  const root = new THREE.Group();
  root.name = name;
  const material = (color, roughness = 0.72, metalness = 0.04) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness });
  const light = material("#ece8dd", 0.75),
    steel = material("#5c6361", 0.36, 0.65),
    brass = material("#cfa263", 0.32, 0.62),
    dark = material("#262b2a", 0.78, 0.08),
    wood = material("#765840", 0.68, 0.04),
    walnut = material("#5a4230", 0.65, 0.05),
    teal = material("#214741", 0.62, 0.08),
    green = material("#2e584b", 0.82, 0.02),
    copper = material("#c26f48", 0.45, 0.25),
    leather = material("#845f43", 0.64, 0.04);

  function box(w, h, d, x, y, z, m, r = 0.02) {
    const mesh = new THREE.Mesh(
      r
        ? new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 3, h / 3, d / 3))
        : new THREE.BoxGeometry(w, h, d),
      m,
    );
    mesh.position.set(x, y, z);
    root.add(mesh);
    return mesh;
  }
  function cylinder(r, h, x, y, z, m) {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 36), m);
    mesh.position.set(x, y, z);
    root.add(mesh);
    return mesh;
  }
  function interact(mesh, app, label) {
    mesh.userData.interaction = { type: "app", destination: app, label };
    return mesh;
  }
  function shadow(x, z, w, d) {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const g = c.getContext("2d"),
      fade = g.createRadialGradient(64, 64, 5, 64, 64, 62);
    fade.addColorStop(0, "#121c1a66");
    fade.addColorStop(1, "#121c1a00");
    g.fillStyle = fade;
    g.fillRect(0, 0, 128, 128);
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(w, d),
      new THREE.MeshBasicMaterial({
        map: new THREE.CanvasTexture(c),
        transparent: true,
        depthWrite: false,
      }),
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, 0.006, z);
    root.add(mesh);
  }

  if (name === "arcade") {
    // Cozy woven runner beneath the game-making & arcade corner
    shadow(0, 0.2, 5.2, 3.6);
    box(4.8, 0.02, 2.9, 0.1, 0.01, 0.35, material("#374b47", 0.92), 0.01);

    // Custom upright retro-indie arcade cabinet (left side)
    const cx = -1.15;
    const body = box(1.22, 1.88, 0.98, cx, 0.96, -0.05, teal, 0.04);
    interact(body, "arcade", "Play Packet Slayer");
    // Walnut side cheeks
    for (const sx of [-0.63, 0.63])
      interact(
        box(0.06, 2.28, 1.06, cx + sx, 1.15, -0.05, walnut, 0.02),
        "arcade",
        "Play Packet Slayer",
      );
    // Marquee canopy
    interact(
      box(1.24, 0.34, 0.88, cx, 2.12, 0.02, teal, 0.03),
      "arcade",
      "Play Packet Slayer",
    );
    const marquee = new THREE.Mesh(
      new THREE.PlaneGeometry(1.12, 0.24),
      new THREE.MeshBasicMaterial({ map: makeMarqueeTexture() }),
    );
    marquee.position.set(cx, 2.12, 0.47);
    root.add(marquee);
    interact(marquee, "arcade", "Play Packet Slayer");

    // Recessed angled CRT screen
    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.98, 0.72),
      new THREE.MeshBasicMaterial({ map: makeArcadeScreen() }),
    );
    screen.position.set(cx, 1.46, 0.468);
    screen.rotation.x = -0.14;
    root.add(screen);
    interact(screen, "arcade", "Play Packet Slayer");

    // Control deck with joystick & glowing buttons
    const deck = box(1.24, 0.12, 0.56, cx, 0.96, 0.56, dark, 0.03);
    deck.rotation.x = 0.14;
    interact(deck, "arcade", "Play Packet Slayer");
    cylinder(0.025, 0.16, cx - 0.32, 1.08, 0.58, steel);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.055, 16, 16), copper);
    ball.position.set(cx - 0.32, 1.17, 0.58);
    root.add(ball);
    interact(ball, "arcade", "Play Packet Slayer");
    for (const [bx, bz, col] of [
      [0.06, 0.55, "#6ee0b0"],
      [0.2, 0.52, "#f0b25c"],
      [0.34, 0.57, "#d9774d"],
    ]) {
      const btn = cylinder(0.045, 0.04, cx + bx, 1.03, bz, material(col, 0.35));
      interact(btn, "arcade", "Play Packet Slayer");
    }
    // Arcade stool in front
    cylinder(0.24, 0.08, cx, 0.64, 1.32, leather);
    cylinder(0.04, 0.62, cx, 0.32, 1.32, steel);
    cylinder(0.22, 0.04, cx, 0.03, 1.32, steel);

    // Game-making workbench right beside the arcade cabinet (right side)
    const dx = 1.05;
    box(2.15, 0.08, 1.05, dx, 0.86, 0.0, wood, 0.02);
    for (const lx of [-0.94, 0.94])
      for (const lz of [-0.42, 0.42])
        box(0.07, 0.84, 0.07, dx + lx, 0.42, lz, dark, 0.01);
    // Indie dev monitor showing wireframe 3D scene + code
    const bezel = box(1.06, 0.68, 0.07, dx - 0.12, 1.36, -0.2, dark, 0.02);
    interact(bezel, "arcade", "Play Packet Slayer");
    box(0.14, 0.24, 0.07, dx - 0.12, 1.0, -0.22, steel, 0.01);
    box(0.42, 0.04, 0.26, dx - 0.12, 0.91, -0.18, steel, 0.01);
    const devScr = new THREE.Mesh(
      new THREE.PlaneGeometry(0.96, 0.58),
      new THREE.MeshBasicMaterial({ map: makeDevScreen() }),
    );
    devScr.position.set(dx - 0.12, 1.36, -0.16);
    root.add(devScr);
    interact(devScr, "arcade", "Play Packet Slayer");
    // Compact mechanical keyboard & gamepad on the dev bench
    box(0.56, 0.035, 0.22, dx - 0.14, 0.92, 0.18, light, 0.01);
    const pad = box(0.26, 0.05, 0.16, dx + 0.56, 0.93, 0.22, dark, 0.03);
    pad.rotation.y = -0.35;
    interact(pad, "arcade", "Play Packet Slayer");
    // Stacked indie cartridges
    for (let i = 0; i < 3; i++) {
      box(
        0.22,
        0.045,
        0.26,
        dx + 0.68,
        0.92 + i * 0.048,
        -0.18,
        [teal, copper, brass][i],
        0.01,
      );
    }
    // Warm brass desk lamp on corner of bench
    cylinder(0.11, 0.03, dx + 0.84, 0.91, -0.34, brass);
    cylinder(0.02, 0.44, dx + 0.84, 1.13, -0.34, brass);
    const lampShade = new THREE.Mesh(
      new THREE.ConeGeometry(0.16, 0.18, 24),
      brass,
    );
    lampShade.position.set(dx + 0.78, 1.34, -0.28);
    lampShade.rotation.z = 0.25;
    root.add(lampShade);
    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.055, 12, 12),
      new THREE.MeshBasicMaterial({ color: "#ffe7ad" }),
    );
    bulb.position.set(dx + 0.76, 1.27, -0.26);
    root.add(bulb);
  } else if (name === "badminton") {
    // Stylish sunlit Badminton Gear & Court Corner (no giant stadium jammed indoors!)
    shadow(0, 0.2, 4.4, 3.6);
    // Woven court-green floor runner with crisp badminton lines
    const mat = box(3.6, 0.022, 2.7, 0, 0.012, 0.35, green, 0.015);
    interact(mat, "badminton", "Play badminton");
    for (const x of [-1.58, 1.58])
      box(0.03, 0.008, 2.45, x, 0.026, 0.35, light, 0);
    for (const z of [-0.88, 0.35, 1.58])
      box(3.18, 0.008, 0.03, 0, 0.026, z, light, 0);
    box(0.03, 0.008, 2.45, 0, 0.026, 0.35, light, 0);

    // Slatted oak gear bench
    const bench = box(2.2, 0.09, 0.56, -0.1, 0.5, -0.38, wood, 0.02);
    interact(bench, "badminton", "Play badminton");
    for (const bx of [-0.9, 0.7])
      for (const bz of [-0.56, -0.2])
        box(0.06, 0.48, 0.06, bx, 0.24, bz, dark, 0.01);

    // Pair of detailed badminton rackets resting on & leaning against the bench
    for (const [rx, rz, rotY, tilt] of [
      [-0.55, -0.35, 0.35, 0],
      [-0.15, -0.32, -0.25, 0],
    ]) {
      const racketGroup = new THREE.Group();
      racketGroup.position.set(rx, 0.58, rz);
      racketGroup.rotation.y = rotY;
      racketGroup.rotation.z = tilt;
      const head = new THREE.Mesh(
        new THREE.TorusGeometry(0.19, 0.016, 8, 28),
        material("#efe8d2", 0.35, 0.35),
      );
      head.rotation.x = Math.PI / 2;
      head.scale.set(0.82, 1.18, 1);
      racketGroup.add(head);
      interact(head, "badminton", "Play badminton");
      // Fine string mesh disk
      const strings = new THREE.Mesh(
        new THREE.CircleGeometry(0.17, 20),
        new THREE.MeshBasicMaterial({
          color: "#f4f2e6",
          transparent: true,
          opacity: 0.25,
          side: THREE.DoubleSide,
        }),
      );
      strings.rotation.x = -Math.PI / 2;
      strings.scale.set(0.82, 1.18, 1);
      racketGroup.add(strings);
      interact(strings, "badminton", "Play badminton");
      const shaft = new THREE.Mesh(
        new THREE.CylinderGeometry(0.01, 0.01, 0.34, 10),
        steel,
      );
      shaft.rotation.x = Math.PI / 2;
      shaft.position.z = 0.36;
      racketGroup.add(shaft);
      const grip = new THREE.Mesh(
        new THREE.CylinderGeometry(0.022, 0.02, 0.22, 12),
        copper,
      );
      grip.rotation.x = Math.PI / 2;
      grip.position.z = 0.56;
      racketGroup.add(grip);
      interact(grip, "badminton", "Play badminton");
      root.add(racketGroup);
    }

    // Shuttlecock tube + two loose shuttlecocks
    const tube = cylinder(0.068, 0.44, 0.65, 0.76, -0.4, teal);
    interact(tube, "badminton", "Play badminton");
    cylinder(0.072, 0.06, 0.65, 0.99, -0.4, brass);
    for (const [sx, sz] of [
      [0.42, -0.22],
      [0.54, -0.18],
    ]) {
      const skirt = new THREE.Mesh(
        new THREE.ConeGeometry(0.045, 0.09, 14),
        light,
      );
      skirt.position.set(sx, 0.59, sz);
      skirt.rotation.z = 0.35;
      root.add(skirt);
      interact(skirt, "badminton", "Play badminton");
    }

    // Sports kit bag beside the bench
    const bag = box(0.68, 0.38, 0.42, 1.38, 0.21, -0.32, teal, 0.06);
    interact(bag, "badminton", "Play badminton");
    box(0.28, 0.06, 0.38, 1.38, 0.42, -0.32, copper, 0.02);
  } else if (name === "gym") {
    shadow(0, 0, 5.2, 4.4);
    box(4.4, 0.035, 3.7, 0, 0.018, 0, dark, 0.03);
    for (const x of [-1.05, 1.05]) {
      box(0.075, 2.15, 0.075, x, 1.08, -0.92, steel);
      box(0.65, 0.07, 1.25, x, 0.06, -0.92, steel);
      box(0.18, 0.06, 0.18, x, 1.36, -0.86, steel);
    }
    box(2.15, 0.075, 0.075, 0, 2.15, -0.92, steel);
    const bar = cylinder(0.024, 2.65, 0, 1.42, -0.86, steel);
    bar.rotation.z = Math.PI / 2;
    interact(bar, "gym-lift", "Try Heavy Press");
    for (const side of [-1, 1])
      for (let i = 0; i < 3; i++) {
        const plate = cylinder(
          0.24 - i * 0.02,
          0.055,
          side * (1.04 + i * 0.06),
          1.42,
          -0.86,
          i === 0 ? teal : dark,
        );
        plate.rotation.z = Math.PI / 2;
        interact(plate, "gym-lift", "Try Heavy Press");
      }
    const seat = box(0.62, 0.13, 1.38, 0, 0.54, 0.14, leather, 0.065);
    interact(seat, "gym-lift", "Try Heavy Press");
    const back = box(0.62, 0.13, 0.62, 0, 0.72, -0.86, leather, 0.06);
    back.rotation.x = -0.5;
    interact(back, "gym-lift", "Try Heavy Press");
    box(0.08, 0.28, 0.5, 0, 0.48, -0.86, steel, 0.015);
    for (const z of [-0.36, 0.66]) {
      box(0.085, 0.5, 0.085, 0, 0.25, z, steel);
      box(0.76, 0.07, 0.14, 0, 0.065, z, steel);
    }
    // Dumbbell rack + kettlebells
    box(0.62, 0.065, 1.85, 1.56, 0.68, 0.08, steel);
    for (const z of [-0.72, 0.84])
      box(0.07, 0.68, 0.07, 1.56, 0.34, z, steel);
    for (let i = 0; i < 4; i++) {
      const z = -0.56 + i * 0.4,
        grip = cylinder(0.018, 0.34, 1.56, 0.8, z, steel);
      grip.rotation.z = Math.PI / 2;
      for (const s of [-1, 1]) {
        const weight = cylinder(0.095, 0.09, 1.56 + s * 0.19, 0.8, z, dark);
        weight.rotation.z = Math.PI / 2;
      }
    }
    // Two kettlebells on the mat front-left
    for (const [kx, kz, r] of [
      [-1.55, 0.95, 0.15],
      [-1.15, 1.1, 0.12],
    ]) {
      const kb = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 18), dark);
      kb.position.set(kx, r + 0.03, kz);
      root.add(kb);
      interact(kb, "gym-lift", "Try Heavy Press");
      const handle = new THREE.Mesh(
        new THREE.TorusGeometry(r * 0.68, 0.024, 8, 18, Math.PI),
        steel,
      );
      handle.position.set(kx, r * 2 + 0.02, kz);
      root.add(handle);
    }
    // Folded linen towel
    box(0.28, 0.065, 0.4, 1.56, 0.76, 1.05, light, 0.025);
  } else if (name === "lounge") {
    shadow(0, 0, 5.4, 5.0);
    cylinder(0.56, 0.07, 0, 0.035, 0, walnut);
    cylinder(0.28, 0.74, 0, 0.4, 0, walnut);
    cylinder(1.08, 0.14, 0, 0.82, 0, walnut);
    cylinder(0.97, 0.03, 0, 0.89, 0, brass);
    const felt = cylinder(0.94, 0.024, 0, 0.902, 0, green);
    interact(felt, "poker", "Deal a hand");
    for (const angle of [-Math.PI / 2, Math.PI / 2, Math.PI]) {
      const x = Math.sin(angle) * 1.54,
        z = Math.cos(angle) * 1.54;
      const seat = box(0.6, 0.13, 0.6, x, 0.48, z, leather, 0.07);
      interact(seat, "poker", "Take a seat");
      const back = box(
        0.6,
        0.66,
        0.1,
        x + Math.sin(angle) * 0.26,
        0.85,
        z + Math.cos(angle) * 0.26,
        leather,
        0.05,
      );
      back.rotation.y = angle;
      interact(back, "poker", "Take a seat");
      for (const a of [-0.21, 0.21])
        for (const b of [-0.21, 0.21])
          box(0.045, 0.47, 0.045, x + a, 0.22, z + b, walnut, 0.01);
    }
    for (let i = 0; i < 5; i++) {
      const cardCanvas = document.createElement("canvas");
      cardCanvas.width = 64;
      cardCanvas.height = 96;
      const ctx = cardCanvas.getContext("2d"),
        rank = ["A", "K", "Q", "J", "10"][i],
        suit = ["♠", "♥", "♠", "♦", "♣"][i];
      ctx.fillStyle = "#fffdf2";
      ctx.fillRect(0, 0, 64, 96);
      ctx.fillStyle = i === 1 || i === 3 ? "#a7332d" : "#252b27";
      ctx.font = "bold 19px Arial";
      ctx.fillText(rank, 5, 23);
      ctx.font = "35px Arial";
      ctx.fillText(suit, 15, 65);
      const map = new THREE.CanvasTexture(cardCanvas);
      map.colorSpace = THREE.SRGBColorSpace;
      const card = new THREE.Mesh(
        new THREE.PlaneGeometry(0.12, 0.175),
        new THREE.MeshBasicMaterial({ map }),
      );
      card.position.set(
        -0.25 + i * 0.125,
        0.92,
        0.16 + Math.abs(i - 2) * 0.014,
      );
      card.rotation.x = -Math.PI / 2;
      card.rotation.z = (i - 2) * 0.08;
      root.add(card);
      interact(card, "poker", "Deal a hand");
    }
    // Colorful chip stacks
    for (const [x, z, col] of [
      [0.4, -0.3, copper],
      [0.29, -0.35, light],
      [-0.38, -0.22, dark],
      [-0.48, -0.15, copper],
    ])
      for (let i = 0; i < 6; i++)
        cylinder(0.038, 0.01, x, 0.92 + i * 0.01, z, i % 2 ? col : light);

    // Warm brass pendant lamp suspended gently above the poker table
    cylinder(0.012, 1.35, 0, 3.65, 0, dark);
    const shade = new THREE.Mesh(
      new THREE.ConeGeometry(0.46, 0.28, 32, 1, true),
      brass,
    );
    shade.position.set(0, 2.9, 0);
    root.add(shade);
    const glow = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 16, 16),
      new THREE.MeshBasicMaterial({ color: "#ffe5a8" }),
    );
    glow.position.set(0, 2.82, 0);
    root.add(glow);
  }
  return root;
}
