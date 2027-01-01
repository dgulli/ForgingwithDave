/* ============================================================
   FORGING WITH DAVE // Operating Console Three.js Engine
   Presets: forge-grid, ssm-mcp, zero-point, my-ai-team, gemma-local, gcp-quota-reporter, ai-patterns
   - GemBuddy-inspired slate (#050608 / #2d333b) + acid yellow (#d4ff00) + amber (#fbbf24)
   - Lightweight pointer-drag orbit (no scroll-wheel hijacking)
   - Persistent [ 3D: ON / OFF ] toggle via localStorage("forging_3d")
   - Auto-pauses off-screen / hidden tabs, respects reduced motion
   ============================================================ */
import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js";

const STORAGE_KEY = "forging_3d";
const COLOR = {
  bg: 0x050608,
  green: 0xd4ff00,
  greenMid: 0xa3c900,
  greenDim: 0x2d333b,
  amber: 0xfbbf24,
  red: 0xf87171,
};

const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const instances = [];

function readEnabledPref() {
  try {
    const val = localStorage.getItem(STORAGE_KEY);
    return val === "off" ? false : true;
  } catch (_) {
    return true;
  }
}

function writeEnabledPref(enabled) {
  try {
    localStorage.setItem(STORAGE_KEY, enabled ? "on" : "off");
  } catch (_) {}
}

let globalEnabled = readEnabledPref();
document.documentElement.dataset.forge3d = globalEnabled ? "on" : "off";

/* ---------- Geometry helpers ---------- */
function wireBox(w, h, d, color, opacity = 0.85) {
  const geo = new THREE.EdgesGeometry(new THREE.BoxGeometry(w, h, d));
  const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity });
  return new THREE.LineSegments(geo, mat);
}

function wirePoly(geo, color, opacity = 0.85) {
  const edges = new THREE.EdgesGeometry(geo);
  const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity });
  return new THREE.LineSegments(edges, mat);
}

function lineSegment(a, b, color, opacity = 0.45) {
  const geo = new THREE.BufferGeometry().setFromPoints([a, b]);
  const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity });
  return new THREE.Line(geo, mat);
}

function makePackets(parent, paths, count, color, size = 0.065) {
  const geo = new THREE.OctahedronGeometry(size, 0);
  const mat = new THREE.MeshBasicMaterial({ color });
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  const items = [];
  for (let i = 0; i < count; i++) {
    items.push({
      pathIdx: i % paths.length,
      t: (i / count) % 1,
      speed: 0.32 + (i % 5) * 0.06,
    });
  }
  parent.add(mesh);

  const tmp = new THREE.Vector3();
  const dummy = new THREE.Object3D();
  return function update(dt) {
    for (let i = 0; i < count; i++) {
      const p = items[i];
      p.t = (p.t + dt * p.speed) % 1;
      const [start, end] = paths[p.pathIdx];
      tmp.lerpVectors(start, end, p.t);
      dummy.position.copy(tmp);
      const s = 0.75 + Math.sin(p.t * Math.PI) * 0.5;
      dummy.scale.setScalar(s);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  };
}

/* ============================================================
   Scene Presets
   ============================================================ */
function buildForgeGrid(root) {
  const group = new THREE.Group();
  root.add(group);

  // Perspective CRT floor grid
  const gridA = new THREE.GridHelper(26, 26, COLOR.green, COLOR.greenDim);
  gridA.position.y = -1.65;
  gridA.material.transparent = true;
  gridA.material.opacity = 0.45;
  group.add(gridA);

  // Central wireframe forge core
  const coreGroup = new THREE.Group();
  coreGroup.position.set(0, 0.25, 0);
  group.add(coreGroup);

  const outerCore = wirePoly(new THREE.DodecahedronGeometry(1.18, 0), COLOR.green, 0.92);
  coreGroup.add(outerCore);

  const innerCore = wirePoly(new THREE.OctahedronGeometry(0.62, 0), COLOR.amber, 0.9);
  coreGroup.add(innerCore);

  const solidCore = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.54, 0),
    new THREE.MeshBasicMaterial({ color: COLOR.green, transparent: true, opacity: 0.08 })
  );
  coreGroup.add(solidCore);

  // Two orbital rings
  const ring1 = new THREE.Mesh(
    new THREE.TorusGeometry(1.85, 0.012, 8, 84),
    new THREE.MeshBasicMaterial({ color: COLOR.green, transparent: true, opacity: 0.55 })
  );
  ring1.rotation.set(Math.PI * 0.42, 0.2, 0);
  coreGroup.add(ring1);

  const ring2 = new THREE.Mesh(
    new THREE.TorusGeometry(2.35, 0.009, 8, 96),
    new THREE.MeshBasicMaterial({ color: COLOR.amber, transparent: true, opacity: 0.42 })
  );
  ring2.rotation.set(Math.PI * 0.58, -0.35, 0.2);
  coreGroup.add(ring2);

  // 10 orbiting repo/entry nodes connected to core
  const satNodes = [];
  const paths = [];
  const origin = new THREE.Vector3(0, 0.25, 0);
  for (let i = 0; i < 10; i++) {
    const angle = (i / 10) * Math.PI * 2;
    const pos = new THREE.Vector3(Math.cos(angle) * 3.1, 0.25 + Math.sin(angle * 2) * 0.45, Math.sin(angle) * 2.1);
    const node = wireBox(0.32, 0.32, 0.32, i % 2 === 0 ? COLOR.green : COLOR.amber, 0.9);
    node.position.copy(pos);
    group.add(node);
    group.add(lineSegment(origin, pos, COLOR.greenDim, 0.7));
    satNodes.push(node);
    paths.push([origin, pos]);
    paths.push([pos, origin]);
  }

  const updatePackets = makePackets(group, paths, 14, COLOR.amber, 0.06);

  return {
    cameraPos: new THREE.Vector3(0, 1.35, 6.4),
    lookAt: new THREE.Vector3(0, 0.05, 0),
    fogDensity: 0.065,
    update(dt, t) {
      gridA.position.z = (t * 0.75) % 1.0;
      outerCore.rotation.y = t * 0.32;
      outerCore.rotation.x = Math.sin(t * 0.25) * 0.2;
      innerCore.rotation.y = -t * 0.55;
      innerCore.rotation.z = t * 0.35;
      solidCore.rotation.copy(innerCore.rotation);
      ring1.rotation.z = t * 0.28;
      ring2.rotation.z = -t * 0.2;
      satNodes.forEach((n, idx) => {
        n.rotation.y = t * 0.6 + idx;
        n.rotation.x = t * 0.35;
      });
      updatePackets(dt);
    },
  };
}

function buildSsmMcp(root) {
  const group = new THREE.Group();
  root.add(group);

  const floor = new THREE.GridHelper(18, 18, COLOR.greenDim, COLOR.greenDim);
  floor.position.y = -1.7;
  floor.material.transparent = true;
  floor.material.opacity = 0.28;
  group.add(floor);

  // Stage 1: Developer Gemini CLI node (left)
  const cliPos = new THREE.Vector3(-3.2, 0, 0);
  const cliNode = wireBox(0.95, 0.72, 0.72, COLOR.green, 0.95);
  cliNode.position.copy(cliPos);
  group.add(cliNode);

  // Stage 2: FastMCP 2.0 Streamable HTTP Hub (center-left)
  const hubPos = new THREE.Vector3(-0.95, 0, 0);
  const hubOuter = wirePoly(new THREE.OctahedronGeometry(0.82, 0), COLOR.green, 0.95);
  hubOuter.position.copy(hubPos);
  group.add(hubOuter);

  const hubRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.08, 0.014, 8, 64),
    new THREE.MeshBasicMaterial({ color: COLOR.amber, transparent: true, opacity: 0.75 })
  );
  hubRing.position.copy(hubPos);
  hubRing.rotation.y = Math.PI * 0.5;
  group.add(hubRing);

  // Stage 3: 4 Auth Gates (ADC primary, OAuth, SA, IAP)
  const authGates = [];
  const authPositions = [];
  const authY = [0.95, 0.32, -0.32, -0.95];
  authY.forEach((y, idx) => {
    const pos = new THREE.Vector3(1.15, y, 0);
    authPositions.push(pos);
    const isPrimary = idx === 0; // ADC local-first primary
    const gate = wireBox(0.55, 0.34, 0.55, isPrimary ? COLOR.amber : COLOR.green, isPrimary ? 1.0 : 0.55);
    gate.position.copy(pos);
    group.add(gate);
    authGates.push(gate);
    group.add(lineSegment(hubPos, pos, isPrimary ? COLOR.amber : COLOR.greenDim, isPrimary ? 0.85 : 0.45));
  });

  // Stage 4: Secure Source Manager 52-tool ring (right)
  const ssmCenter = new THREE.Vector3(3.15, 0, 0);
  const toolRing = new THREE.Group();
  toolRing.position.copy(ssmCenter);
  group.add(toolRing);

  const ssmCore = wirePoly(new THREE.IcosahedronGeometry(0.56, 0), COLOR.green, 0.9);
  toolRing.add(ssmCore);

  const toolNodes = [];
  const paths = [
    [cliPos, hubPos],
    [hubPos, cliPos],
    [hubPos, authPositions[0]],
    [authPositions[0], ssmCenter],
    [ssmCenter, authPositions[0]],
    [hubPos, authPositions[1]],
    [authPositions[1], ssmCenter],
  ];

  // 7 tool category nodes orbiting SSM core
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const local = new THREE.Vector3(0, Math.cos(a) * 1.18, Math.sin(a) * 1.18);
    const tNode = wireBox(0.24, 0.24, 0.24, i % 2 === 0 ? COLOR.green : COLOR.amber, 0.85);
    tNode.position.copy(local);
    toolRing.add(tNode);
    toolRing.add(lineSegment(new THREE.Vector3(0, 0, 0), local, COLOR.greenDim, 0.65));
    toolNodes.push(tNode);
  }

  group.add(lineSegment(cliPos, hubPos, COLOR.green, 0.75));
  authPositions.forEach((p, idx) => {
    group.add(lineSegment(p, ssmCenter, idx === 0 ? COLOR.amber : COLOR.greenDim, idx === 0 ? 0.85 : 0.4));
  });

  const updateGreenPackets = makePackets(group, paths, 12, COLOR.green, 0.065);
  const updateAmberPackets = makePackets(group, [[cliPos, hubPos], [hubPos, authPositions[0]], [authPositions[0], ssmCenter]], 6, COLOR.amber, 0.075);

  return {
    cameraPos: new THREE.Vector3(0, 1.0, 7.2),
    lookAt: new THREE.Vector3(0, 0, 0),
    fogDensity: 0.045,
    update(dt, t) {
      cliNode.rotation.y = Math.sin(t * 0.7) * 0.22;
      hubOuter.rotation.y = t * 0.5;
      hubOuter.rotation.x = t * 0.25;
      hubRing.rotation.x = t * 0.8;
      authGates.forEach((g, idx) => {
        g.rotation.y = t * (idx === 0 ? 0.85 : 0.35);
      });
      toolRing.rotation.x = t * 0.32;
      ssmCore.rotation.y = -t * 0.5;
      updateGreenPackets(dt);
      updateAmberPackets(dt);
    },
  };
}

function buildZeroPoint(root) {
  const group = new THREE.Group();
  root.add(group);

  const floor = new THREE.GridHelper(18, 18, COLOR.greenDim, COLOR.greenDim);
  floor.position.y = -1.75;
  floor.material.transparent = true;
  floor.material.opacity = 0.28;
  group.add(floor);

  const origin = new THREE.Vector3(0, 0.15, 0);

  // Source-of-truth cube
  const sotCube = wireBox(1.05, 1.05, 1.05, COLOR.green, 1.0);
  sotCube.position.copy(origin);
  group.add(sotCube);

  const sotInner = wirePoly(new THREE.OctahedronGeometry(0.45, 0), COLOR.amber, 0.95);
  sotInner.position.copy(origin);
  group.add(sotInner);

  // Expanding sync shockwaves
  const waves = [];
  for (let i = 0; i < 3; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: COLOR.green,
      transparent: true,
      opacity: 0.6,
      side: THREE.DoubleSide,
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.65, 0.7, 48), mat);
    ring.rotation.x = -Math.PI * 0.5;
    ring.position.copy(origin);
    group.add(ring);
    waves.push({ mesh: ring, mat, phase: i / 3 });
  }

  // 4 workspace pyramids synced via /zeropoint
  const wsPositions = [];
  const wsNodes = [];
  const paths = [];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
    const pos = new THREE.Vector3(Math.cos(a) * 2.55, -0.1, Math.sin(a) * 2.25);
    wsPositions.push(pos);
    const ws = wirePoly(new THREE.ConeGeometry(0.42, 0.72, 4), COLOR.amber, 0.9);
    ws.position.copy(pos);
    group.add(ws);
    group.add(lineSegment(origin, pos, COLOR.green, 0.65));
    wsNodes.push(ws);
    paths.push([origin, pos]);
  }

  // 17 contextual .agent/rules nodes around outer shell
  const ruleNodes = [];
  for (let i = 0; i < 17; i++) {
    const a = (i / 17) * Math.PI * 2;
    const r = 3.55 + (i % 2) * 0.35;
    const y = Math.sin(i * 1.3) * 0.95 + 0.1;
    const pos = new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r * 0.75);
    const mat = new THREE.LineBasicMaterial({ color: COLOR.greenDim, transparent: true, opacity: 0.4 });
    const mesh = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(0.22, 0.22, 0.22)), mat);
    mesh.position.copy(pos);
    group.add(mesh);

    // Connect each rule to its nearest workspace
    const wsTarget = wsPositions[i % wsPositions.length];
    const linkMat = new THREE.LineBasicMaterial({ color: COLOR.greenDim, transparent: true, opacity: 0.25 });
    const link = new THREE.Line(new THREE.BufferGeometry().setFromPoints([wsTarget, pos]), linkMat);
    group.add(link);

    ruleNodes.push({ mesh, mat, linkMat, domain: i % 4 });
  }

  const updatePackets = makePackets(group, paths, 10, COLOR.amber, 0.07);

  return {
    cameraPos: new THREE.Vector3(0, 2.2, 6.8),
    lookAt: new THREE.Vector3(0, 0, 0),
    fogDensity: 0.042,
    update(dt, t) {
      sotCube.rotation.y = t * 0.35;
      sotCube.rotation.x = Math.sin(t * 0.22) * 0.18;
      sotInner.rotation.y = -t * 0.65;
      sotInner.rotation.z = t * 0.4;

      waves.forEach((w) => {
        const p = (t * 0.32 + w.phase) % 1;
        const s = 1 + p * 4.4;
        w.mesh.scale.set(s, s, 1);
        w.mat.opacity = (1 - p) * 0.55;
      });

      wsNodes.forEach((ws, idx) => {
        ws.rotation.y = t * 0.5 + idx;
      });

      // Highlight one active domain cluster of rules at a time (contextual loading)
      const activeDomain = Math.floor(t * 0.55) % 4;
      ruleNodes.forEach((r, idx) => {
        const active = r.domain === activeDomain;
        r.mesh.rotation.y = t * 0.7 + idx;
        r.mat.color.setHex(active ? COLOR.green : COLOR.greenDim);
        r.mat.opacity = active ? 0.98 : 0.35;
        r.linkMat.color.setHex(active ? COLOR.amber : COLOR.greenDim);
        r.linkMat.opacity = active ? 0.72 : 0.16;
      });

      updatePackets(dt);
    },
  };
}

function buildMyAiTeam(root) {
  const group = new THREE.Group();
  root.add(group);

  const floor = new THREE.GridHelper(18, 18, COLOR.greenDim, COLOR.greenDim);
  floor.position.y = -1.75;
  floor.material.transparent = true;
  floor.material.opacity = 0.28;
  group.add(floor);

  const center = new THREE.Vector3(0, 0.1, 0);
  const specCore = wirePoly(new THREE.OctahedronGeometry(0.58, 0), COLOR.green, 0.95);
  specCore.position.copy(center);
  group.add(specCore);

  // Inner Builder Ring (6 specialist agents)
  const builderRing = new THREE.Group();
  builderRing.position.copy(center);
  group.add(builderRing);

  const builderTrack = new THREE.Mesh(
    new THREE.TorusGeometry(1.65, 0.012, 8, 72),
    new THREE.MeshBasicMaterial({ color: COLOR.green, transparent: true, opacity: 0.55 })
  );
  builderTrack.rotation.x = Math.PI * 0.5;
  builderRing.add(builderTrack);

  const builderPositions = [];
  const builders = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const p = new THREE.Vector3(Math.cos(a) * 1.65, 0, Math.sin(a) * 1.65);
    builderPositions.push(p);
    const b = wireBox(0.36, 0.48, 0.36, COLOR.green, 0.95);
    b.position.copy(p);
    builderRing.add(b);
    builderRing.add(lineSegment(new THREE.Vector3(0, 0, 0), p, COLOR.greenDim, 0.5));
    builders.push(b);
  }

  // Outer Adversarial QA Shield Ring (4 auditors: jenny, karen, validator, code-quality)
  const qaRing = new THREE.Group();
  qaRing.position.copy(center);
  group.add(qaRing);

  const qaTrack = new THREE.Mesh(
    new THREE.TorusGeometry(3.05, 0.015, 8, 96),
    new THREE.MeshBasicMaterial({ color: COLOR.amber, transparent: true, opacity: 0.65 })
  );
  qaTrack.rotation.x = Math.PI * 0.5;
  qaRing.add(qaTrack);

  const qaNodes = [];
  const qaWorldPaths = [];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
    const p = new THREE.Vector3(Math.cos(a) * 3.05, 0.15, Math.sin(a) * 3.05);
    const shield = wirePoly(new THREE.CylinderGeometry(0.36, 0.24, 0.65, 6), COLOR.amber, 0.98);
    shield.position.copy(p);
    qaRing.add(shield);
    qaNodes.push(shield);

    // Static feedback bridge paths between inner and outer radii
    const innerEdge = new THREE.Vector3(Math.cos(a) * 1.65, 0.1, Math.sin(a) * 1.65);
    const outerEdge = new THREE.Vector3(Math.cos(a) * 3.05, 0.25, Math.sin(a) * 3.05);
    qaWorldPaths.push([innerEdge, outerEdge]);
    qaWorldPaths.push([outerEdge, innerEdge]);
  }

  const updateApproval = makePackets(group, qaWorldPaths.filter((_, i) => i % 2 === 0), 8, COLOR.green, 0.07);
  const updateRework = makePackets(group, qaWorldPaths.filter((_, i) => i % 2 === 1), 6, COLOR.amber, 0.075);

  return {
    cameraPos: new THREE.Vector3(0, 2.65, 6.7),
    lookAt: new THREE.Vector3(0, 0, 0),
    fogDensity: 0.042,
    update(dt, t) {
      specCore.rotation.y = t * 0.55;
      specCore.rotation.x = Math.sin(t * 0.35) * 0.2;
      builderRing.rotation.y = t * 0.28;
      qaRing.rotation.y = -t * 0.18;
      builders.forEach((b, idx) => {
        b.rotation.y = t * 0.6 + idx;
      });
      qaNodes.forEach((q, idx) => {
        q.rotation.y = -t * 0.7 + idx;
      });
      updateApproval(dt);
      updateRework(dt);
    },
  };
}

function buildGemmaLocal(root) {
  const group = new THREE.Group();
  root.add(group);

  const floor = new THREE.GridHelper(18, 18, COLOR.greenDim, COLOR.greenDim);
  floor.position.y = -1.78;
  floor.material.transparent = true;
  floor.material.opacity = 0.28;
  group.add(floor);

  // Left: OpenCode TUI + 3 MCP sidecars
  const ocPos = new THREE.Vector3(-2.95, 0.1, 0);
  const ocBox = wireBox(1.05, 0.85, 0.72, COLOR.green, 0.95);
  ocBox.position.copy(ocPos);
  group.add(ocBox);

  const mcpNodes = [];
  const mcpOffsets = [
    new THREE.Vector3(-3.3, 1.35, 0.65),
    new THREE.Vector3(-3.45, -1.05, 0.55),
    new THREE.Vector3(-2.45, 1.2, -0.95),
  ];
  const paths = [];
  mcpOffsets.forEach((p) => {
    const m = wirePoly(new THREE.OctahedronGeometry(0.24, 0), COLOR.amber, 0.9);
    m.position.copy(p);
    group.add(m);
    group.add(lineSegment(ocPos, p, COLOR.greenDim, 0.65));
    mcpNodes.push(m);
    paths.push([ocPos, p], [p, ocPos]);
  });

  // Center: Ollama local gateway (:11434/v1)
  const ollamaPos = new THREE.Vector3(-0.35, 0.1, 0);
  const ollamaTorus = new THREE.Mesh(
    new THREE.TorusGeometry(0.68, 0.02, 8, 48),
    new THREE.MeshBasicMaterial({ color: COLOR.amber, transparent: true, opacity: 0.85 })
  );
  ollamaTorus.position.copy(ollamaPos);
  ollamaTorus.rotation.y = Math.PI * 0.5;
  group.add(ollamaTorus);

  const ollamaCore = wirePoly(new THREE.IcosahedronGeometry(0.36, 0), COLOR.green, 0.9);
  ollamaCore.position.copy(ollamaPos);
  group.add(ollamaCore);

  // Right: RX 9060 XT (RDNA4) 35-Layer Vulkan VRAM Tower
  const gpuX = 2.45;
  const gpuFrame = wireBox(1.85, 2.95, 1.25, COLOR.greenDim, 0.7);
  gpuFrame.position.set(gpuX, 0.1, 0);
  group.add(gpuFrame);

  const LAYER_COUNT = 35;
  const layers = [];
  const layerGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(1.52, 0.042, 0.92));
  for (let i = 0; i < LAYER_COUNT; i++) {
    const y = -1.24 + (i / (LAYER_COUNT - 1)) * 2.68;
    const mat = new THREE.LineBasicMaterial({ color: COLOR.green, transparent: true, opacity: 0.65 });
    const slab = new THREE.LineSegments(layerGeo, mat);
    slab.position.set(gpuX, y, 0);
    group.add(slab);
    layers.push({ slab, mat, idx: i });
  }

  const gpuEntry = new THREE.Vector3(gpuX - 0.95, 0.1, 0);
  group.add(lineSegment(ocPos, ollamaPos, COLOR.green, 0.8));
  group.add(lineSegment(ollamaPos, gpuEntry, COLOR.amber, 0.9));
  paths.push([ocPos, ollamaPos], [ollamaPos, gpuEntry], [gpuEntry, ollamaPos], [ollamaPos, ocPos]);

  const updatePackets = makePackets(group, paths, 12, COLOR.amber, 0.068);

  return {
    cameraPos: new THREE.Vector3(0.1, 1.15, 7.1),
    lookAt: new THREE.Vector3(0.15, 0.1, 0),
    fogDensity: 0.042,
    update(dt, t) {
      ocBox.rotation.y = Math.sin(t * 0.55) * 0.2;
      ollamaTorus.rotation.x = t * 0.85;
      ollamaCore.rotation.y = -t * 0.6;
      mcpNodes.forEach((m, idx) => {
        m.rotation.y = t * 0.9 + idx;
        m.rotation.x = t * 0.4;
      });

      // Sweep active MoE expert wave up the 35 Vulkan GPU layers
      const waveIdx = (t * 14) % LAYER_COUNT;
      layers.forEach((l) => {
        const dist = Math.abs(l.idx - waveIdx);
        const activeExpert = dist < 2.2;
        l.mat.color.setHex(activeExpert ? COLOR.amber : COLOR.green);
        l.mat.opacity = activeExpert ? 1.0 : 0.42;
      });

      updatePackets(dt);
    },
  };
}

function buildGcpQuotaReporter(root) {
  const group = new THREE.Group();
  root.add(group);

  const floor = new THREE.GridHelper(18, 18, COLOR.greenDim, COLOR.greenDim);
  floor.position.y = -1.75;
  floor.material.transparent = true;
  floor.material.opacity = 0.28;
  group.add(floor);

  const paths = [];
  const alertPaths = [];

  // Left: Org root pyramid fanning into 4 discovered GCP project cubes
  const orgPos = new THREE.Vector3(-3.35, 1.05, 0);
  const orgNode = wirePoly(new THREE.ConeGeometry(0.45, 0.68, 4), COLOR.green, 0.95);
  orgNode.position.copy(orgPos);
  group.add(orgNode);

  const projNodes = [];
  const projOffsets = [
    new THREE.Vector3(-3.65, -0.55, 0.75),
    new THREE.Vector3(-3.05, -0.55, 0.45),
    new THREE.Vector3(-3.65, -0.55, -0.65),
    new THREE.Vector3(-2.95, -0.55, -0.55),
  ];
  const centerHub = new THREE.Vector3(0, 0.05, 0);
  projOffsets.forEach((p) => {
    const box = wireBox(0.32, 0.32, 0.32, COLOR.green, 0.85);
    box.position.copy(p);
    group.add(box);
    group.add(lineSegment(orgPos, p, COLOR.greenDim, 0.65));
    group.add(lineSegment(p, centerHub, COLOR.greenDim, 0.55));
    projNodes.push(box);
    paths.push([orgPos, p], [p, centerHub]);
  });

  // Center: Quota Gauge Cylinder + 70% Warning & 90% Critical Threshold Rings + 5 Live/Simulated Bars
  const gaugeGroup = new THREE.Group();
  gaugeGroup.position.set(0, -1.25, 0);
  group.add(gaugeGroup);

  const gaugeShell = wirePoly(new THREE.CylinderGeometry(1.38, 1.38, 2.55, 16, 1, true), COLOR.greenDim, 0.45);
  gaugeShell.position.y = 1.28;
  gaugeGroup.add(gaugeShell);

  // 70% warning ring (amber)
  const warnRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.42, 0.014, 8, 64),
    new THREE.MeshBasicMaterial({ color: COLOR.amber, transparent: true, opacity: 0.85 })
  );
  warnRing.rotation.x = Math.PI * 0.5;
  warnRing.position.y = 1.78;
  gaugeGroup.add(warnRing);

  // 90% critical ring (red)
  const critRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.44, 0.016, 8, 64),
    new THREE.MeshBasicMaterial({ color: COLOR.red, transparent: true, opacity: 0.9 })
  );
  critRing.rotation.x = Math.PI * 0.5;
  critRing.position.y = 2.28;
  gaugeGroup.add(critRing);

  // 5 quota utilization bars pulsing through normal -> warning -> critical simulation
  const bars = [];
  const barCoords = [
    [-0.65, 0],
    [-0.32, 0.48],
    [0.0, -0.42],
    [0.36, 0.38],
    [0.68, -0.1],
  ];
  barCoords.forEach(([bx, bz], idx) => {
    const mat = new THREE.LineBasicMaterial({ color: COLOR.green, transparent: true, opacity: 0.92 });
    const bar = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(0.24, 1.0, 0.24)), mat);
    bar.position.set(bx, 0.5, bz);
    gaugeGroup.add(bar);
    bars.push({ bar, mat, phase: idx * 1.15, baseH: 0.95 + (idx % 3) * 0.35 });
  });

  // Right: FastAPI/CLI OIDC Gate (top), Pub/Sub Alert Beacon (middle), GKE Discovery Sandbox (bottom)
  const apiPos = new THREE.Vector3(3.15, 0.95, 0);
  const apiNode = wireBox(0.82, 0.52, 0.56, COLOR.green, 0.95);
  apiNode.position.copy(apiPos);
  group.add(apiNode);

  const pubsubPos = new THREE.Vector3(3.25, -0.05, 0.55);
  const pubsubNode = wirePoly(new THREE.OctahedronGeometry(0.36, 0), COLOR.amber, 0.95);
  pubsubNode.position.copy(pubsubPos);
  group.add(pubsubNode);

  const gkePos = new THREE.Vector3(3.05, -1.0, -0.45);
  const gkeNode = wirePoly(new THREE.DodecahedronGeometry(0.42, 0), COLOR.amber, 0.85);
  gkeNode.position.copy(gkePos);
  group.add(gkeNode);

  group.add(lineSegment(centerHub, apiPos, COLOR.green, 0.72));
  group.add(lineSegment(centerHub, pubsubPos, COLOR.amber, 0.78));
  group.add(lineSegment(gkePos, centerHub, COLOR.greenDim, 0.65));

  paths.push([centerHub, apiPos], [gkePos, centerHub]);
  alertPaths.push([centerHub, pubsubPos]);

  const updateTelemetry = makePackets(group, paths, 12, COLOR.green, 0.062);
  const updateAlerts = makePackets(group, alertPaths, 4, COLOR.amber, 0.078);

  return {
    cameraPos: new THREE.Vector3(0.05, 1.25, 7.2),
    lookAt: new THREE.Vector3(0, 0.05, 0),
    fogDensity: 0.042,
    update(dt, t) {
      orgNode.rotation.y = t * 0.45;
      projNodes.forEach((p, idx) => {
        p.rotation.y = t * 0.55 + idx;
      });
      gaugeShell.rotation.y = t * 0.18;
      apiNode.rotation.y = Math.sin(t * 0.6) * 0.25;
      pubsubNode.rotation.y = -t * 0.9;
      pubsubNode.rotation.x = t * 0.45;
      gkeNode.rotation.y = t * 0.5;
      gkeNode.rotation.z = t * 0.25;

      // Animate simulated quota utilization bars crossing 70% (amber) and 90% (red)
      bars.forEach((b) => {
        const h = b.baseH + (Math.sin(t * 1.15 + b.phase) * 0.5 + 0.5) * 1.12;
        b.bar.scale.y = h;
        b.bar.position.y = h * 0.5;
        if (h >= 2.22) {
          b.mat.color.setHex(COLOR.red);
        } else if (h >= 1.72) {
          b.mat.color.setHex(COLOR.amber);
        } else {
          b.mat.color.setHex(COLOR.green);
        }
      });

      updateTelemetry(dt);
      updateAlerts(dt);
    },
  };
}

function buildAiPatterns(root) {
  const group = new THREE.Group();
  root.add(group);

  const floor = new THREE.GridHelper(20, 20, COLOR.greenDim, COLOR.greenDim);
  floor.position.y = -1.75;
  floor.material.transparent = true;
  floor.material.opacity = 0.32;
  group.add(floor);

  const paths = [];
  const govPaths = [];

  // Layer 1 (left): 3 User/Client entry points (Gemini Enterprise, Generic UI, Headless FastAPI)
  const clientNodes = [];
  const clientPositions = [
    new THREE.Vector3(-3.55, 0.85, 0.3),
    new THREE.Vector3(-3.55, 0.0, -0.2),
    new THREE.Vector3(-3.55, -0.85, 0.3),
  ];
  clientPositions.forEach((p) => {
    const n = wireBox(0.42, 0.34, 0.34, COLOR.green, 0.9);
    n.position.copy(p);
    group.add(n);
    clientNodes.push(n);
  });

  // Layer 2 (mid-left): Agent Gateway + Model Armor Shield Ring
  const gwPos = new THREE.Vector3(-1.65, 0, 0);
  const gwPrism = wirePoly(new THREE.OctahedronGeometry(0.66, 0), COLOR.amber, 0.95);
  gwPrism.position.copy(gwPos);
  group.add(gwPrism);

  const maRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.98, 0.015, 8, 64),
    new THREE.MeshBasicMaterial({ color: COLOR.amber, transparent: true, opacity: 0.78 })
  );
  maRing.position.copy(gwPos);
  maRing.rotation.y = Math.PI * 0.5;
  group.add(maRing);

  clientPositions.forEach((p) => {
    group.add(lineSegment(p, gwPos, COLOR.greenDim, 0.65));
    govPaths.push([p, gwPos]);
  });

  // Layer 3 (center-right): VPC-SC Perimeter Cage containing 5 Reference Agent Archetypes
  const vpcCenter = new THREE.Vector3(0.75, 0.05, 0);
  const vpcCage = wireBox(2.45, 2.35, 2.1, COLOR.greenDim, 0.85);
  vpcCage.position.copy(vpcCenter);
  group.add(vpcCage);

  const spiffeRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.15, 0.012, 8, 72),
    new THREE.MeshBasicMaterial({ color: COLOR.green, transparent: true, opacity: 0.55 })
  );
  spiffeRing.position.copy(vpcCenter);
  spiffeRing.rotation.x = Math.PI * 0.5;
  group.add(spiffeRing);

  const archetypeGroup = new THREE.Group();
  archetypeGroup.position.copy(vpcCenter);
  group.add(archetypeGroup);

  const archetypes = [];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const local = new THREE.Vector3(Math.cos(a) * 0.78, Math.sin(a * 2) * 0.38, Math.sin(a) * 0.72);
    const node = wireBox(0.28, 0.28, 0.28, COLOR.green, 0.96);
    node.position.copy(local);
    archetypeGroup.add(node);
    archetypeGroup.add(lineSegment(new THREE.Vector3(0, 0, 0), local, COLOR.greenDim, 0.5));
    archetypes.push(node);
  }

  group.add(lineSegment(gwPos, vpcCenter, COLOR.amber, 0.88));
  govPaths.push([gwPos, vpcCenter]);

  // Layer 4 (far right): Pattern C Tools (Cloud Run SharePoint MCP, Vertex AI Search, Google Search)
  const toolNodes = [];
  const toolPositions = [
    new THREE.Vector3(3.35, 0.85, 0.25),
    new THREE.Vector3(3.35, 0.0, -0.35),
    new THREE.Vector3(3.35, -0.85, 0.25),
  ];
  toolPositions.forEach((p, idx) => {
    const node = wirePoly(
      idx === 0 ? new THREE.DodecahedronGeometry(0.32, 0) : new THREE.OctahedronGeometry(0.28, 0),
      idx === 0 ? COLOR.amber : COLOR.green,
      0.92
    );
    node.position.copy(p);
    group.add(node);
    group.add(lineSegment(vpcCenter, p, COLOR.green, 0.65));
    toolNodes.push(node);
    paths.push([vpcCenter, p], [p, vpcCenter]);
  });

  const updateToolPackets = makePackets(group, paths, 10, COLOR.green, 0.062);
  const updateGovPackets = makePackets(group, govPaths, 8, COLOR.amber, 0.07);

  return {
    cameraPos: new THREE.Vector3(0, 1.35, 7.6),
    lookAt: new THREE.Vector3(0, 0, 0),
    fogDensity: 0.04,
    update(dt, t) {
      clientNodes.forEach((c, idx) => {
        c.rotation.y = Math.sin(t * 0.6 + idx) * 0.25;
      });
      gwPrism.rotation.y = t * 0.55;
      gwPrism.rotation.x = t * 0.25;
      maRing.rotation.x = t * 0.75;
      archetypeGroup.rotation.y = t * 0.3;
      spiffeRing.rotation.z = -t * 0.25;
      archetypes.forEach((n, idx) => {
        n.rotation.y = t * 0.7 + idx;
      });
      toolNodes.forEach((n, idx) => {
        n.rotation.y = -t * 0.6 + idx;
        n.rotation.x = t * 0.3;
      });
      updateToolPackets(dt);
      updateGovPackets(dt);
    },
  };
}

function buildAdkVsAgy(root) {
  const group = new THREE.Group();
  root.add(group);

  const floor = new THREE.GridHelper(18, 18, COLOR.greenDim, COLOR.greenDim);
  floor.position.y = -1.75;
  floor.material.transparent = true;
  floor.material.opacity = 0.28;
  group.add(floor);

  const adkPaths = [];
  const agyPaths = [];

  // Center: Shared Vertex AI gemini-3.8-flash core
  const vertexPos = new THREE.Vector3(0, 0.1, 0);
  const vertexCore = wirePoly(new THREE.IcosahedronGeometry(0.66, 0), COLOR.amber, 0.96);
  vertexCore.position.copy(vertexPos);
  group.add(vertexCore);

  const vertexHalo = new THREE.Mesh(
    new THREE.TorusGeometry(0.98, 0.014, 8, 64),
    new THREE.MeshBasicMaterial({ color: COLOR.green, transparent: true, opacity: 0.65 })
  );
  vertexHalo.position.copy(vertexPos);
  vertexHalo.rotation.x = Math.PI * 0.42;
  group.add(vertexHalo);

  // Left lane: Google ADK in-process Python + managed cloud platform satellites
  const adkPos = new THREE.Vector3(-2.65, 0.1, 0);
  const adkBox = wireBox(1.15, 0.92, 0.86, COLOR.green, 0.95);
  adkBox.position.copy(adkPos);
  group.add(adkBox);

  const adkRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.95, 0.012, 8, 56),
    new THREE.MeshBasicMaterial({ color: COLOR.green, transparent: true, opacity: 0.5 })
  );
  adkRing.position.copy(adkPos);
  adkRing.rotation.y = Math.PI * 0.5;
  group.add(adkRing);

  const adkSats = [];
  const adkOffsets = [
    new THREE.Vector3(-3.35, 1.25, 0.55),
    new THREE.Vector3(-3.35, -1.05, 0.55),
    new THREE.Vector3(-2.15, 1.2, -0.85),
  ];
  adkOffsets.forEach((p) => {
    const sat = wirePoly(new THREE.OctahedronGeometry(0.22, 0), COLOR.green, 0.88);
    sat.position.copy(p);
    group.add(sat);
    group.add(lineSegment(adkPos, p, COLOR.greenDim, 0.65));
    adkSats.push(sat);
    adkPaths.push([adkPos, p], [p, adkPos]);
  });

  group.add(lineSegment(adkPos, vertexPos, COLOR.green, 0.9));
  adkPaths.push([adkPos, vertexPos], [vertexPos, adkPos]);

  // Right lane: Antigravity SDK Go localharness subprocess + policy/stop-hook shields
  const agyPos = new THREE.Vector3(2.65, 0.1, 0);
  const agyCage = wireBox(1.48, 1.25, 1.12, COLOR.amber, 0.92);
  agyCage.position.copy(agyPos);
  group.add(agyCage);

  const agyCore = wirePoly(new THREE.DodecahedronGeometry(0.42, 0), COLOR.green, 0.95);
  agyCore.position.copy(agyPos);
  group.add(agyCore);

  const policyRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.06, 0.015, 8, 64),
    new THREE.MeshBasicMaterial({ color: COLOR.amber, transparent: true, opacity: 0.78 })
  );
  policyRing.position.copy(agyPos);
  policyRing.rotation.x = Math.PI * 0.5;
  group.add(policyRing);

  const agySats = [];
  const agyOffsets = [
    new THREE.Vector3(3.4, 1.25, -0.55),
    new THREE.Vector3(3.4, -1.05, -0.55),
    new THREE.Vector3(2.1, -1.1, 0.85),
  ];
  agyOffsets.forEach((p) => {
    const sat = wireBox(0.28, 0.28, 0.28, COLOR.amber, 0.9);
    sat.position.copy(p);
    group.add(sat);
    group.add(lineSegment(agyPos, p, COLOR.greenDim, 0.65));
    agySats.push(sat);
    agyPaths.push([agyPos, p], [p, agyPos]);
  });

  group.add(lineSegment(agyPos, vertexPos, COLOR.amber, 0.9));
  agyPaths.push([agyPos, vertexPos], [vertexPos, agyPos]);

  const updateAdkPackets = makePackets(group, adkPaths, 10, COLOR.green, 0.062);
  const updateAgyPackets = makePackets(group, agyPaths, 10, COLOR.amber, 0.068);

  return {
    cameraPos: new THREE.Vector3(0, 1.35, 7.6),
    lookAt: new THREE.Vector3(0, 0.05, 0),
    fogDensity: 0.04,
    update(dt, t) {
      vertexCore.rotation.y = t * 0.45;
      vertexCore.rotation.x = t * 0.22;
      vertexHalo.rotation.z = -t * 0.35;
      adkBox.rotation.y = Math.sin(t * 0.5) * 0.2;
      adkRing.rotation.x = t * 0.6;
      agyCage.rotation.y = -Math.sin(t * 0.45) * 0.18;
      agyCore.rotation.y = -t * 0.7;
      policyRing.rotation.z = t * 0.55;
      adkSats.forEach((s, idx) => { s.rotation.y = t * 0.8 + idx; });
      agySats.forEach((s, idx) => { s.rotation.y = -t * 0.75 + idx; });
      updateAdkPackets(dt);
      updateAgyPackets(dt);
    },
  };
}

const PRESETS = {
  "forge-grid": buildForgeGrid,
  "ssm-mcp": buildSsmMcp,
  "zero-point": buildZeroPoint,
  "my-ai-team": buildMyAiTeam,
  "gemma-local": buildGemmaLocal,
  "gcp-quota-reporter": buildGcpQuotaReporter,
  "ai-patterns": buildAiPatterns,
  "adk-vs-agy": buildAdkVsAgy,
};

/* ============================================================
   Mount each canvas on the page
   ============================================================ */
function mountCanvas(canvas) {
  const presetName = canvas.dataset.forgeScene;
  const builder = PRESETS[presetName];
  if (!builder) return null;

  const viewport = canvas.closest("[data-forge-viewport]") || canvas.parentElement;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: "high-performance",
    });
  } catch (_) {
    if (viewport) viewport.classList.add("is-fallback");
    return null;
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(COLOR.bg, 1);

  const scene = new THREE.Scene();
  const root = new THREE.Group();
  scene.add(root);

  const config = builder(root);
  scene.fog = new THREE.FogExp2(COLOR.bg, config.fogDensity || 0.05);

  const camera = new THREE.PerspectiveCamera(42, 16 / 9, 0.1, 80);
  camera.position.copy(config.cameraPos);
  camera.lookAt(config.lookAt);

  // Orbit drag state (no scroll wheel hijacking)
  const orbit = {
    rotY: 0,
    rotX: 0,
    targetY: 0,
    targetX: 0,
    dragging: false,
    lastX: 0,
    lastY: 0,
  };

  const interactive = canvas.dataset.forgeInteractive !== "false";
  if (interactive) {
    canvas.addEventListener("pointerdown", (e) => {
      orbit.dragging = true;
      orbit.lastX = e.clientX;
      orbit.lastY = e.clientY;
      try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
    });
    canvas.addEventListener("pointermove", (e) => {
      if (orbit.dragging) {
        const dx = e.clientX - orbit.lastX;
        const dy = e.clientY - orbit.lastY;
        orbit.lastX = e.clientX;
        orbit.lastY = e.clientY;
        orbit.targetY += dx * 0.008;
        orbit.targetX = Math.max(-0.55, Math.min(0.55, orbit.targetX + dy * 0.006));
      } else if (presetName === "forge-grid" && !reduceMotion) {
        const r = canvas.getBoundingClientRect();
        orbit.targetY = ((e.clientX - r.left) / r.width - 0.5) * 0.35;
        orbit.targetX = ((e.clientY - r.top) / r.height - 0.5) * 0.18;
      }
    });
    const endDrag = () => { orbit.dragging = false; };
    canvas.addEventListener("pointerup", endDrag);
    canvas.addEventListener("pointercancel", endDrag);
    canvas.addEventListener("pointerleave", () => {
      orbit.dragging = false;
      if (presetName === "forge-grid") {
        orbit.targetX = 0;
        orbit.targetY = 0;
      }
    });
  }

  function resize() {
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(1, Math.floor(rect.width));
    const h = Math.max(1, Math.floor(rect.height));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    if (!globalEnabled) return;
    renderer.render(scene, camera);
  }

  if ("ResizeObserver" in window) {
    new ResizeObserver(resize).observe(canvas);
  } else {
    window.addEventListener("resize", resize);
  }

  let paused = reduceMotion;
  let visible = true;
  let rafId = 0;
  let lastTime = performance.now();
  let elapsed = 0;

  // Wire optional viewport action buttons ([ PAUSE ] and [ RESET ])
  const pane = canvas.closest(".pane") || viewport;
  if (pane) {
    const pauseBtn = pane.querySelector('[data-forge-action="pause"]');
    const resetBtn = pane.querySelector('[data-forge-action="reset"]');
    if (pauseBtn) {
      pauseBtn.textContent = paused ? "[ PLAY ]" : "[ PAUSE ]";
      pauseBtn.addEventListener("click", () => {
        paused = !paused;
        pauseBtn.textContent = paused ? "[ PLAY ]" : "[ PAUSE ]";
        if (!paused) start();
      });
    }
    if (resetBtn) {
      resetBtn.addEventListener("click", () => {
        orbit.targetX = 0;
        orbit.targetY = 0;
        if (paused) {
          orbit.rotX = 0;
          orbit.rotY = 0;
          root.rotation.set(0, 0, 0);
          renderer.render(scene, camera);
        }
      });
    }
  }

  function step(now) {
    if (!globalEnabled || !visible || document.hidden || paused) {
      rafId = 0;
      return;
    }
    rafId = requestAnimationFrame(step);

    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;
    elapsed += dt;

    orbit.rotY += (orbit.targetY - orbit.rotY) * 0.1;
    orbit.rotX += (orbit.targetX - orbit.rotX) * 0.1;
    root.rotation.y = orbit.rotY;
    root.rotation.x = orbit.rotX;

    config.update(dt, elapsed);
    renderer.render(scene, camera);
  }

  function start() {
    if (!globalEnabled || paused || !visible || document.hidden || rafId) return;
    lastTime = performance.now();
    rafId = requestAnimationFrame(step);
  }

  function stop() {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  }

  function syncGlobal() {
    if (viewport) viewport.classList.toggle("is-disabled", !globalEnabled);
    if (globalEnabled) {
      resize();
      config.update(0.016, elapsed);
      renderer.render(scene, camera);
      start();
    } else {
      stop();
    }
  }

  if ("IntersectionObserver" in window) {
    new IntersectionObserver(
      (entries) => {
        visible = entries[0].isIntersecting;
        if (visible) start();
        else stop();
      },
      { threshold: 0.05 }
    ).observe(canvas);
  }

  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) start();
    else stop();
  });

  // Render initial frame
  config.update(0.016, 0.4);
  resize();
  syncGlobal();

  const inst = { start, stop, syncGlobal };
  instances.push(inst);
  return inst;
}

/* ---------- Global Toggle API ---------- */
function updateToggleButtons() {
  document.querySelectorAll("[data-forge-toggle]").forEach((btn) => {
    btn.textContent = globalEnabled ? "[ 3D: ON ]" : "[ 3D: OFF ]";
    btn.classList.toggle("is-active", globalEnabled);
    btn.setAttribute("aria-pressed", String(globalEnabled));
  });
}

function setEnabled(enabled) {
  globalEnabled = Boolean(enabled);
  writeEnabledPref(globalEnabled);
  document.documentElement.dataset.forge3d = globalEnabled ? "on" : "off";
  updateToggleButtons();
  instances.forEach((inst) => inst.syncGlobal());
  window.dispatchEvent(new CustomEvent("forge3d:change", { detail: { enabled: globalEnabled } }));
}

window.FORGE_3D = {
  isEnabled: () => globalEnabled,
  setEnabled,
  toggle: () => setEnabled(!globalEnabled),
};

document.querySelectorAll("[data-forge-toggle]").forEach((btn) => {
  btn.addEventListener("click", () => window.FORGE_3D.toggle());
});
updateToggleButtons();

document.querySelectorAll("canvas[data-forge-scene]").forEach(mountCanvas);
