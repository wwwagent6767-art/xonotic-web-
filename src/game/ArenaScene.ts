import {
  Color3,
  DefaultRenderingPipeline,
  DirectionalLight,
  DynamicTexture,
  HemisphericLight,
  Mesh,
  MeshBuilder,
  PBRMaterial,
  PointLight,
  Scene,
  StandardMaterial,
  Texture,
  Vector3
} from "@babylonjs/core";
import { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator";
import type { Camera } from "@babylonjs/core/Cameras/camera";

export interface ArenaWorld {
  ground: Mesh;
  obstacles: Mesh[];
}

interface SurfacePalette {
  base: string;
  low: string;
  high: string;
  seam: string;
  roughness: number;
  repeat: number;
}

function makeSurfaceMaterial(scene: Scene, name: string, palette: SurfacePalette): PBRMaterial {
  const size = 512;
  const albedo = new DynamicTexture(name + "-albedo", { width: size, height: size }, scene, false);
  const height = new DynamicTexture(name + "-height", { width: size, height: size }, scene, false);
  const albedoContext = albedo.getContext();
  const heightContext = height.getContext();

  albedoContext.fillStyle = palette.base;
  albedoContext.fillRect(0, 0, size, size);
  heightContext.fillStyle = "#808080";
  heightContext.fillRect(0, 0, size, size);

  let seed = name.split("").reduce((value, character) => value + character.charCodeAt(0), 9173);
  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  // Layered aggregate, pores and subtle discoloration.
  for (let i = 0; i < 18500; i++) {
    const x = random() * size;
    const y = random() * size;
    const radius = 0.35 + random() * 2.7;
    const shade = random();
    albedoContext.fillStyle = shade > 0.52 ? palette.high : palette.low;
    albedoContext.globalAlpha = 0.025 + random() * 0.13;
    albedoContext.beginPath();
    albedoContext.arc(x, y, radius, 0, Math.PI * 2);
    albedoContext.fill();

    heightContext.globalAlpha = 0.08 + random() * 0.25;
    heightContext.fillStyle = shade > 0.5 ? "#eeeeee" : "#303030";
    heightContext.fillRect(x, y, radius * 1.5, radius * 1.5);
  }
  albedoContext.globalAlpha = 1;
  heightContext.globalAlpha = 1;

  // Construction joints and broad panel seams.
  albedoContext.strokeStyle = palette.seam;
  albedoContext.lineWidth = 3;
  heightContext.strokeStyle = "#555555";
  heightContext.lineWidth = 5;
  for (let p = 0; p <= size; p += 128) {
    albedoContext.beginPath();
    albedoContext.moveTo(p, 0);
    albedoContext.lineTo(p, size);
    albedoContext.stroke();
    albedoContext.beginPath();
    albedoContext.moveTo(0, p);
    albedoContext.lineTo(size, p);
    albedoContext.stroke();

    heightContext.beginPath();
    heightContext.moveTo(p, 0);
    heightContext.lineTo(p, size);
    heightContext.stroke();
    heightContext.beginPath();
    heightContext.moveTo(0, p);
    heightContext.lineTo(size, p);
    heightContext.stroke();
  }

  // Long abrasion marks break up the procedural noise.
  for (let i = 0; i < 260; i++) {
    const x = random() * size;
    const y = random() * size;
    const length = 5 + random() * 42;
    albedoContext.strokeStyle = random() > 0.5 ? palette.high : palette.low;
    albedoContext.globalAlpha = 0.1 + random() * 0.2;
    albedoContext.lineWidth = 0.5 + random() * 1.6;
    albedoContext.beginPath();
    albedoContext.moveTo(x, y);
    albedoContext.lineTo(x + length, y + (random() - 0.5) * 6);
    albedoContext.stroke();
  }
  albedoContext.globalAlpha = 1;

  // Babylon bumpTexture expects tangent-space normals, not a grayscale height map.
  const normal = new DynamicTexture(name + "-normal", { width: size, height: size }, scene, false);
  const normalContext = normal.getContext();
  const heightPixels = heightContext.getImageData(0, 0, size, size).data;
  const normalPixels = normalContext.createImageData(size, size);
  const sample = (x: number, y: number) => heightPixels[(y * size + x) * 4];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const left = sample(Math.max(0, x - 1), y);
      const right = sample(Math.min(size - 1, x + 1), y);
      const up = sample(x, Math.max(0, y - 1));
      const down = sample(x, Math.min(size - 1, y + 1));
      const nx = (left - right) / 255 * 2.4;
      const ny = (up - down) / 255 * 2.4;
      const length = Math.sqrt(nx * nx + ny * ny + 1);
      const offset = (y * size + x) * 4;
      normalPixels.data[offset] = Math.round((nx / length * 0.5 + 0.5) * 255);
      normalPixels.data[offset + 1] = Math.round((ny / length * 0.5 + 0.5) * 255);
      normalPixels.data[offset + 2] = Math.round((1 / length * 0.5 + 0.5) * 255);
      normalPixels.data[offset + 3] = 255;
    }
  }
  normalContext.putImageData(normalPixels, 0, 0);

  for (const texture of [albedo, normal]) {
    texture.wrapU = Texture.WRAP_ADDRESSMODE;
    texture.wrapV = Texture.WRAP_ADDRESSMODE;
    texture.anisotropicFilteringLevel = 8;
    texture.update(false);
  }
  albedo.uScale = palette.repeat;
  albedo.vScale = palette.repeat;
  normal.uScale = palette.repeat;
  normal.vScale = palette.repeat;

  const material = new PBRMaterial(name, scene);
  material.albedoTexture = albedo;
  material.bumpTexture = normal;
  material.bumpTexture.level = 0.38;
  material.metallic = 0.08;
  material.roughness = palette.roughness;
  material.environmentIntensity = 0.8;
  return material;
}

function makeSolidMaterial(scene: Scene, name: string, color: Color3, roughness = 0.72): PBRMaterial {
  const material = new PBRMaterial(name, scene);
  material.albedoColor = color;
  material.metallic = 0.28;
  material.roughness = roughness;
  return material;
}

function makeSkyDome(scene: Scene): Mesh {
  const texture = new DynamicTexture("arena-sky-gradient", { width: 1024, height: 512 }, scene, false);
  const context = texture.getContext();
  const gradient = context.createLinearGradient(0, 0, 0, 512);
  gradient.addColorStop(0, "#111c29");
  gradient.addColorStop(0.48, "#35464a");
  gradient.addColorStop(0.78, "#879083");
  gradient.addColorStop(1, "#c18b5d");
  context.fillStyle = gradient;
  context.fillRect(0, 0, 1024, 512);

  let seed = 4471;
  const random = () => {
    seed = (seed * 1103515245 + 12345) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 95; i++) {
    const x = random() * 1024;
    const y = 90 + random() * 220;
    const radius = 18 + random() * 70;
    const cloud = context.createRadialGradient(x, y, 1, x, y, radius);
    cloud.addColorStop(0, "rgba(205,211,196,0.10)");
    cloud.addColorStop(1, "rgba(205,211,196,0)");
    context.fillStyle = cloud;
    context.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }
  texture.update(false);

  const sky = MeshBuilder.CreateSphere("arena-sky-dome", {
    diameter: 220,
    segments: 32,
    sideOrientation: Mesh.BACKSIDE
  }, scene);
  const material = new StandardMaterial("arena-sky-material", scene);
  material.disableLighting = true;
  material.emissiveTexture = texture;
  material.diffuseColor = Color3.Black();
  material.specularColor = Color3.Black();
  material.backFaceCulling = false;
  sky.material = material;
  sky.infiniteDistance = true;
  sky.isPickable = false;
  sky.checkCollisions = false;
  sky.applyFog = false;
  return sky;
}

function addSign(scene: Scene, name: string, text: string, position: Vector3): Mesh {
  const texture = new DynamicTexture(name + "-texture", { width: 768, height: 192 }, scene, false);
  const context = texture.getContext();
  context.fillStyle = "#111b17";
  context.fillRect(0, 0, 768, 192);
  context.strokeStyle = "#9aa98b";
  context.lineWidth = 8;
  context.strokeRect(8, 8, 752, 176);
  context.fillStyle = "#c7e68a";
  context.font = "bold 66px Arial";
  context.fillText(text, 34, 119);
  context.fillStyle = "#aab6a8";
  context.font = "22px monospace";
  context.fillText("FACILITY  /  ACCESS CONTROL", 36, 158);
  texture.update(false);

  const material = new PBRMaterial(name + "-material", scene);
  material.albedoTexture = texture;
  material.emissiveTexture = texture;
  material.emissiveColor = new Color3(0.34, 0.42, 0.28);
  material.roughness = 0.7;
  material.metallic = 0.1;
  const sign = MeshBuilder.CreatePlane(name, { width: 4.2, height: 1.05, sideOrientation: Mesh.DOUBLESIDE }, scene);
  sign.position.copyFrom(position);
  sign.material = material;
  sign.isPickable = false;
  sign.checkCollisions = false;
  return sign;
}

/** Adds a restrained cinematic post-process stack to the local arena camera. */
export function configureArenaRendering(scene: Scene, camera: Camera): DefaultRenderingPipeline {
  const pipeline = new DefaultRenderingPipeline("arena-render-pipeline", true, scene, [camera]);
  pipeline.samples = 1;
  pipeline.fxaaEnabled = true;
  pipeline.bloomEnabled = true;
  pipeline.bloomThreshold = 0.86;
  pipeline.bloomWeight = 0.16;
  pipeline.bloomKernel = 48;
  pipeline.imageProcessingEnabled = true;
  pipeline.imageProcessing.contrast = 1.16;
  pipeline.imageProcessing.exposure = 1.08;
  return pipeline;
}

/** One shared industrial arena with procedural PBR surfaces and layered lighting. */
export function buildArena(scene: Scene): ArenaWorld {
  scene.collisionsEnabled = true;
  scene.gravity = new Vector3(0, -0.32, 0);
  scene.clearColor.set(0.018, 0.027, 0.024, 1);
  scene.environmentIntensity = 0.72;
  scene.fogMode = Scene.FOGMODE_EXP2;
  scene.fogDensity = 0.0028;
  scene.fogColor = new Color3(0.19, 0.24, 0.22);

  makeSkyDome(scene);

  const ambient = new HemisphericLight("arena-ambient", new Vector3(0, 1, 0), scene);
  ambient.intensity = 0.82;
  ambient.diffuse = new Color3(0.76, 0.82, 0.77);
  ambient.groundColor = new Color3(0.12, 0.15, 0.13);

  const sun = new DirectionalLight("arena-key-light", new Vector3(-0.45, -1, 0.35), scene);
  sun.position = new Vector3(12, 22, -10);
  sun.intensity = 1.9;
  sun.shadowMinZ = 1;
  sun.shadowMaxZ = 90;

  const shadows = new ShadowGenerator(2048, sun);
  shadows.useBlurExponentialShadowMap = true;
  shadows.blurKernel = 24;
  shadows.bias = 0.0005;
  shadows.normalBias = 0.025;
  shadows.setDarkness(0.28);

  const coolFill = new PointLight("arena-cool-fill", new Vector3(-15, 7, 10), scene);
  coolFill.diffuse = new Color3(0.34, 0.55, 0.68);
  coolFill.intensity = 0.72;
  coolFill.range = 34;
  const warmFill = new PointLight("arena-warm-fill", new Vector3(15, 6, -12), scene);
  warmFill.diffuse = new Color3(0.8, 0.48, 0.23);
  warmFill.intensity = 0.58;
  warmFill.range = 30;
  const overheadFill = new PointLight("arena-overhead-fill", new Vector3(0, 9, 0), scene);
  overheadFill.diffuse = new Color3(0.68, 0.76, 0.65);
  overheadFill.intensity = 0.5;
  overheadFill.range = 48;

  const groundMaterial = makeSurfaceMaterial(scene, "arena-asphalt-composite", {
    base: "#343b35", low: "#171e1a", high: "#778078", seam: "#202923",
    roughness: 0.96, repeat: 9
  });
  const concrete = makeSurfaceMaterial(scene, "arena-weathered-concrete", {
    base: "#737970", low: "#343b36", high: "#c0c3b8", seam: "#424a43",
    roughness: 0.91, repeat: 3
  });
  const darkConcrete = makeSurfaceMaterial(scene, "arena-armored-concrete", {
    base: "#343d38", low: "#151e1a", high: "#788078", seam: "#202923",
    roughness: 0.82, repeat: 3
  });
  const metal = makeSurfaceMaterial(scene, "arena-brushed-metal", {
    base: "#59635e", low: "#202a28", high: "#b0b8ad", seam: "#303a37",
    roughness: 0.48, repeat: 2
  });
  const trim = makeSolidMaterial(scene, "arena-structural-trim", new Color3(0.19, 0.25, 0.22), 0.52);
  const amber = makeSolidMaterial(scene, "arena-safety-amber", new Color3(0.82, 0.42, 0.12), 0.58);
  const glow = makeSolidMaterial(scene, "arena-cyan-emissive", new Color3(0.025, 0.18, 0.22), 0.3);
  glow.emissiveColor = new Color3(0.025, 0.32, 0.42);

  const ground = MeshBuilder.CreateGround("arena-ground", { width: 54, height: 54, subdivisions: 8 }, scene);
  ground.material = groundMaterial;
  ground.checkCollisions = true;
  ground.receiveShadows = true;

  const obstacles: Mesh[] = [];
  const addBlock = (
    name: string, x: number, y: number, z: number,
    w: number, h: number, d: number, material = concrete
  ) => {
    const block = MeshBuilder.CreateBox(name, { width: w, height: h, depth: d }, scene);
    block.position.set(x, y, z);
    block.material = material;
    block.checkCollisions = true;
    block.receiveShadows = true;
    shadows.addShadowCaster(block);
    obstacles.push(block);
    return block;
  };

  const addDetail = (
    name: string, x: number, y: number, z: number,
    w: number, h: number, d: number, material: PBRMaterial
  ) => {
    const detail = MeshBuilder.CreateBox(name, { width: w, height: h, depth: d }, scene);
    detail.position.set(x, y, z);
    detail.material = material;
    detail.isPickable = false;
    detail.checkCollisions = false;
    detail.receiveShadows = true;
    return detail;
  };

  // Original footprint and cover layout remain unchanged for future mode reuse.
  addBlock("north-boundary", 0, 2, 26, 54, 4, 1, darkConcrete);
  addBlock("south-boundary", 0, 2, -26, 54, 4, 1, darkConcrete);
  addBlock("east-boundary", 26, 2, 0, 1, 4, 54, darkConcrete);
  addBlock("west-boundary", -26, 2, 0, 1, 4, 54, darkConcrete);
  addBlock("central-platform", 0, 0.55, 0, 8, 1.1, 8, darkConcrete);
  addBlock("west-cover-a", -11, 1.15, -7, 5, 2.3, 2);
  addBlock("west-cover-b", -13, 1.15, 8, 2, 2.3, 6);
  addBlock("east-cover-a", 11, 1.15, 7, 5, 2.3, 2);
  addBlock("east-cover-b", 13, 1.15, -8, 2, 2.3, 6);
  addBlock("north-cover-a", -3, 1.1, 15, 7, 2.2, 2, darkConcrete);
  addBlock("south-cover-a", 4, 1.1, -15, 7, 2.2, 2, darkConcrete);
  addBlock("west-pillar", -19, 1.8, 0, 2, 3.6, 2, metal);
  addBlock("east-pillar", 19, 1.8, 0, 2, 3.6, 2, metal);

  // Deep wall reveals, reinforcement ribs and maintenance conduits.
  for (const z of [-26.55, 25.45]) {
    addDetail("wall-upper-armor-band", 0, 3.72, z, 53.2, 0.16, 0.12, trim);
    addDetail("wall-lower-armor-band", 0, 0.34, z, 53.2, 0.18, 0.12, metal);
    for (let x = -23; x <= 23; x += 4) {
      addDetail("wall-expansion-rib", x, 2, z, 0.13, 3.1, 0.13, metal);
    }
  }
  for (const x of [-26.55, 25.45]) {
    addDetail("wall-upper-armor-band", x, 3.72, 0, 0.12, 0.16, 53.2, trim);
    addDetail("wall-lower-armor-band", x, 0.34, 0, 0.12, 0.18, 53.2, metal);
    for (let z = -23; z <= 23; z += 4) {
      addDetail("wall-expansion-rib", x, 2, z, 0.13, 3.1, 0.13, metal);
    }
  }

  // Raised service deck, overhead trusses and industrial ceiling framework.
  for (const z of [-15, 0, 15]) {
    addDetail("overhead-cross-truss", 0, 8.4, z, 54, 0.48, 0.62, darkConcrete);
    addDetail("overhead-truss-highlight", 0, 8.13, z, 54, 0.08, 0.12, amber);
  }
  for (const x of [-22, 22]) {
    addDetail("catwalk-spine", x, 5.1, 0, 0.42, 0.36, 48, metal);
    addDetail("catwalk-rail-upper", x, 5.85, 0, 0.12, 0.12, 48, trim);
    for (let z = -22; z <= 22; z += 4) {
      addDetail("catwalk-rail-post", x, 5.48, z, 0.1, 0.72, 0.1, metal);
    }
  }

  // Large-diameter utility pipes and repeated support collars.
  for (const x of [-23.2, 23.2]) {
    const pipe = MeshBuilder.CreateCylinder("facility-utility-pipe", {
      height: 48, diameter: 0.32, tessellation: 20
    }, scene);
    pipe.position.set(x, 3.2, 0);
    pipe.rotation.x = Math.PI / 2;
    pipe.material = metal;
    pipe.isPickable = false;
    pipe.checkCollisions = false;
    for (let z = -20; z <= 20; z += 8) {
      addDetail("pipe-support-collar", x, 3.2, z, 0.58, 0.14, 0.14, trim);
    }
  }

  // Floor inlays, grated maintenance strips and segmented hazard markings.
  for (const x of [-24, 24]) {
    addDetail("floor-service-inlay", x, 0.012, 0, 0.11, 0.018, 47, metal);
  }
  for (const z of [-24, 24]) {
    addDetail("floor-service-inlay", 0, 0.012, z, 47, 0.018, 0.11, metal);
  }
  for (let i = -5; i <= 5; i++) {
    addDetail("floor-grate-rib", i * 0.34, 0.018, -10, 0.045, 0.025, 4.4, metal);
    addDetail("floor-grate-rib", i * 0.34, 0.018, 10, 0.045, 0.025, 4.4, metal);
  }
  for (let i = 0; i < 18; i++) {
    const stripe = addDetail("floor-hazard-segment", -4.2 + i * 0.5, 0.025, -4.25, 0.28, 0.035, 0.12, i % 2 ? amber : trim);
    stripe.rotation.y = 0;
  }
  for (const x of [-3.9, 3.9]) {
    addDetail("platform-edge-trim", x, 0.58, 0, 0.12, 0.08, 7.8, amber);
  }
  for (const z of [-3.9, 3.9]) {
    addDetail("platform-edge-trim", 0, 0.58, z, 7.8, 0.08, 0.12, amber);
  }
  addDetail("platform-light-front", 0, 0.18, -4.06, 6.2, 0.055, 0.035, glow);
  addDetail("platform-light-back", 0, 0.18, 4.06, 6.2, 0.055, 0.035, glow);

  // Visual-only access panels and readable facility signage.
  for (const [index, x] of [-11, 11].entries()) {
    addDetail("cover-face-panel", x, 1.18, index === 0 ? -5.96 : 8.04, 2.8, 1.35, 0.055, metal);
    addDetail("cover-panel-marker", x, 1.18, index === 0 ? -5.91 : 7.99, 1.1, 0.045, 0.035, amber);
  }
  addSign(scene, "north-sector-sign", "SECTOR 04", new Vector3(0, 3.15, 25.38));
  addSign(scene, "west-sector-sign", "SERVICE BAY", new Vector3(-25.38, 3.15, 0)).rotation.y = Math.PI / 2;

  // Luminous practical fixtures add depth without washing out the materials.
  for (const z of [-15, 0, 15]) {
    addDetail("ceiling-light-fixture", 0, 8.05, z, 5.5, 0.12, 0.48, glow);
    const light = new PointLight("ceiling-practical-light", new Vector3(0, 7.5, z), scene);
    light.diffuse = new Color3(0.63, 0.78, 0.7);
    light.intensity = 0.42;
    light.range = 18;
  }

  // Non-colliding beacon columns and luminous crowns.
  for (const [index, x] of [-22, 22].entries()) {
    const beacon = MeshBuilder.CreateCylinder("arena-beacon-" + index, {
      height: 4.5, diameter: 0.35, tessellation: 16
    }, scene);
    beacon.position.set(x, 2.25, 20);
    beacon.material = metal;
    beacon.checkCollisions = false;
    const crown = MeshBuilder.CreateCylinder("arena-beacon-crown-" + index, {
      height: 0.16, diameter: 0.62, tessellation: 16
    }, scene);
    crown.position.set(x, 4.45, 20);
    crown.material = glow;
    crown.checkCollisions = false;
  }


  // Extra industrial dressing: modular service cabinets, ventilation banks and conduit runs.
  const rustedMetal = makeSurfaceMaterial(scene, "arena-oxidized-metal", {
    base: "#655044", low: "#2b2925", high: "#a98b70", seam: "#342d28",
    roughness: 0.76, repeat: 2
  });
  const cabinetMaterial = makeSolidMaterial(scene, "arena-equipment-enamel", new Color3(0.16, 0.22, 0.19), 0.66);
  const waterMaterial = new PBRMaterial("arena-shallow-water", scene);
  waterMaterial.albedoColor = new Color3(0.12, 0.19, 0.19);
  waterMaterial.metallic = 0.62;
  waterMaterial.roughness = 0.16;
  waterMaterial.alpha = 0.58;
  waterMaterial.backFaceCulling = false;

  // Wall-mounted HVAC and electrical cabinets, with individually modelled vent slats.
  for (const side of [-1, 1]) {
    for (const z of [-16, 16]) {
      const x = side * 24.9;
      addDetail("hvac-cabinet-shell", x, 1.55, z, 0.72, 1.75, 3.2, cabinetMaterial);
      addDetail("hvac-cabinet-top-cap", x, 2.47, z, 0.84, 0.1, 3.32, metal);
      for (let fin = 0; fin < 9; fin++) {
        addDetail("hvac-vent-fin", x - side * 0.38, 1.25 + fin * 0.075, z, 0.055, 0.035, 2.45, metal);
      }
      addDetail("hvac-status-light", x - side * 0.42, 2.15, z - 1.18, 0.045, 0.12, 0.08, glow);
      addDetail("hvac-warning-mark", x - side * 0.42, 2.15, z + 1.18, 0.045, 0.12, 0.08, amber);
    }
  }

  // Cable trays and smaller conduits add a second layer of overhead silhouettes.
  for (const z of [-20, -10, 10, 20]) {
    addDetail("overhead-cable-tray", 0, 7.72, z, 48, 0.12, 0.58, metal);
    for (let x = -22; x <= 22; x += 2) {
      addDetail("cable-tray-crossbar", x, 7.64, z, 0.07, 0.08, 0.72, trim);
    }
  }
  for (const side of [-1, 1]) {
    const conduit = MeshBuilder.CreateCylinder("vertical-service-conduit", {
      height: 5.6, diameter: 0.12, tessellation: 12
    }, scene);
    conduit.position.set(side * 24.1, 2.8, -4);
    conduit.material = rustedMetal;
    conduit.isPickable = false;
    conduit.checkCollisions = false;
    shadows.addShadowCaster(conduit);
  }

  // Drainage channels with repeated metal bars and subtle wet patches.
  for (const z of [-20, 20]) {
    addDetail("drainage-channel-bed", 0, 0.026, z, 18, 0.035, 0.72, darkConcrete);
    for (let x = -8.5; x <= 8.5; x += 0.42) {
      addDetail("drainage-grate-bar", x, 0.052, z, 0.055, 0.035, 0.68, metal);
    }
  }
  const puddlePositions: Array<[number, number, number]> = [
    [-17, 0.035, -17], [16, 0.036, -17], [-17, 0.034, 17], [17, 0.035, 16],
    [-7, 0.034, 21], [8, 0.034, -21], [-20, 0.034, 5], [20, 0.034, -5]
  ];
  puddlePositions.forEach(([x, y, z], index) => {
    const puddle = MeshBuilder.CreateDisc("floor-water-sheen-" + index, {
      radius: 1.2 + (index % 3) * 0.42, tessellation: 40
    }, scene);
    puddle.position.set(x, y, z);
    puddle.rotation.x = Math.PI / 2;
    puddle.scaling.x = 1.35 + (index % 2) * 0.3;
    puddle.material = waterMaterial;
    puddle.isPickable = false;
    puddle.checkCollisions = false;
  });

  // Low-profile equipment crates and service drums. These are scenery, not gameplay objects.
  const crateSpots: Array<[number, number, number, number]> = [
    [-18, 0.8, -12, 0], [18, 0.8, 12, 1], [-18, 0.8, 12, 2], [18, 0.8, -12, 3],
    [-8, 0.65, 22, 0], [8, 0.65, -22, 1]
  ];
  crateSpots.forEach(([x, y, z, variant], index) => {
    const crate = addBlock("facility-storage-crate-" + index, x, y, z,
      variant % 2 ? 2.1 : 1.6, y * 2, variant % 2 ? 1.6 : 2.1, variant === 2 ? rustedMetal : cabinetMaterial);
    crate.receiveShadows = true;
    addDetail("crate-front-reinforcement", x, y, z - 0.82, 1.5, 0.12, 0.08, metal);
    addDetail("crate-side-reinforcement", x + 0.82, y, z, 0.08, 0.12, 1.5, metal);
    addDetail("crate-identification-tab", x, y + 0.32, z - 0.87, 0.48, 0.18, 0.035, amber);
  });

  for (const [index, x] of [-20, 20].entries()) {
    const drum = MeshBuilder.CreateCylinder("service-drum-" + index, {
      height: 1.15, diameter: 0.72, tessellation: 24
    }, scene);
    drum.position.set(x, 0.58, index === 0 ? 9 : -9);
    drum.material = index === 0 ? rustedMetal : cabinetMaterial;
    drum.checkCollisions = true;
    drum.receiveShadows = true;
    shadows.addShadowCaster(drum);
    obstacles.push(drum);
    for (const y of [0.22, 0.92]) {
      const rim = MeshBuilder.CreateTorus("service-drum-rim", {
        diameter: 0.74, thickness: 0.055, tessellation: 24
      }, scene);
      rim.position.set(x, y, index === 0 ? 9 : -9);
      rim.material = metal;
      rim.isPickable = false;
      rim.checkCollisions = false;
    }
  }

  // Additional warning stripes around service thresholds and platform approaches.
  for (let i = 0; i < 12; i++) {
    const stripe = addDetail("service-threshold-warning", -3.3 + i * 0.6, 0.035, 18.7,
      0.28, 0.025, 0.12, i % 2 === 0 ? amber : trim);
    stripe.rotation.y = 0;
  }
  for (const x of [-25.1, 25.1]) {
    addDetail("corner-impact-guard", x, 0.95, 0, 0.34, 1.9, 0.34, rustedMetal);
    addDetail("corner-impact-guard-cap", x, 1.94, 0, 0.46, 0.08, 0.46, amber);
  }

  // Give selected structural pieces crisp silhouette shadows.
  scene.meshes
    .filter((mesh) => mesh.name.startsWith("hvac-") || mesh.name.startsWith("facility-storage-crate"))
    .forEach((mesh) => shadows.addShadowCaster(mesh));

  return { ground, obstacles };
}
