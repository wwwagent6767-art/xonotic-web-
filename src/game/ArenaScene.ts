import {
  Color3,
  DirectionalLight,
  DynamicTexture,
  HemisphericLight,
  Mesh,
  MeshBuilder,
  PBRMaterial,
  PointLight,
  Scene,
  Texture,
  Vector3
} from "@babylonjs/core";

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

/**
 * Build a deterministic, tileable surface from canvas pixels. Keeping these
 * textures procedural avoids external asset requests and keeps the arena
 * self-contained in the browser build.
 */
function makeSurfaceMaterial(
  scene: Scene,
  name: string,
  palette: SurfacePalette
): PBRMaterial {
  const size = 512;
  const albedo = new DynamicTexture(`${name}-albedo`, { width: size, height: size }, scene, false);
  const height = new DynamicTexture(`${name}-height`, { width: size, height: size }, scene, false);
  const colorContext = albedo.getContext();
  const heightContext = height.getContext();

  colorContext.fillStyle = palette.base;
  colorContext.fillRect(0, 0, size, size);
  heightContext.fillStyle = "#808080";
  heightContext.fillRect(0, 0, size, size);

  // Stable pseudo-random aggregate, pitting and subtle surface variation.
  let seed = name.split("").reduce((value, character) => value + character.charCodeAt(0), 9173);
  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (let i = 0; i < 14500; i++) {
    const x = random() * size;
    const y = random() * size;
    const radius = 0.35 + random() * 2.2;
    const shade = random();
    colorContext.fillStyle = shade > 0.52 ? palette.high : palette.low;
    colorContext.globalAlpha = 0.035 + random() * 0.12;
    colorContext.beginPath();
    colorContext.arc(x, y, radius, 0, Math.PI * 2);
    colorContext.fill();
    heightContext.globalAlpha = 0.08 + random() * 0.22;
    heightContext.fillStyle = shade > 0.5 ? "#eeeeee" : "#303030";
    heightContext.fillRect(x, y, radius * 1.4, radius * 1.4);
  }
  colorContext.globalAlpha = 1;
  heightContext.globalAlpha = 1;

  // Large construction joints make the scale of the architecture readable.
  colorContext.strokeStyle = palette.seam;
  colorContext.lineWidth = 3;
  heightContext.strokeStyle = "#555555";
  heightContext.lineWidth = 5;
  for (let p = 0; p <= size; p += 128) {
    colorContext.beginPath();
    colorContext.moveTo(p, 0);
    colorContext.lineTo(p, size);
    colorContext.stroke();
    colorContext.beginPath();
    colorContext.moveTo(0, p);
    colorContext.lineTo(size, p);
    colorContext.stroke();
    heightContext.beginPath();
    heightContext.moveTo(p, 0);
    heightContext.lineTo(p, size);
    heightContext.stroke();
    heightContext.beginPath();
    heightContext.moveTo(0, p);
    heightContext.lineTo(size, p);
    heightContext.stroke();
  }

  // Fine scratches and chipped edges catch the grazing key light.
  for (let i = 0; i < 190; i++) {
    const x = random() * size;
    const y = random() * size;
    const length = 4 + random() * 34;
    colorContext.strokeStyle = random() > 0.5 ? palette.high : palette.low;
    colorContext.globalAlpha = 0.12 + random() * 0.18;
    colorContext.lineWidth = 0.5 + random() * 1.4;
    colorContext.beginPath();
    colorContext.moveTo(x, y);
    colorContext.lineTo(x + length, y + (random() - 0.5) * 5);
    colorContext.stroke();
  }
  colorContext.globalAlpha = 1;

  albedo.update(false);
  height.update(false);
  for (const texture of [albedo, height]) {
    texture.wrapU = Texture.WRAP_ADDRESSMODE;
    texture.wrapV = Texture.WRAP_ADDRESSMODE;
    texture.anisotropicFilteringLevel = 8;
  }
  albedo.uScale = palette.repeat;
  albedo.vScale = palette.repeat;
  height.uScale = palette.repeat;
  height.vScale = palette.repeat;

  const material = new PBRMaterial(name, scene);
  material.albedoTexture = albedo;
  material.bumpTexture = height;
  material.bumpTexture.level = 0.22;
  material.metallic = 0.08;
  material.roughness = palette.roughness;
  return material;
}

function makeSolidMaterial(scene: Scene, name: string, color: Color3, roughness = 0.72): PBRMaterial {
  const material = new PBRMaterial(name, scene);
  material.albedoColor = color;
  material.metallic = 0.28;
  material.roughness = roughness;
  return material;
}

/** One shared greybox arena, upgraded with a procedural industrial surface pass. */
export function buildArena(scene: Scene): ArenaWorld {
  scene.collisionsEnabled = true;
  scene.gravity = new Vector3(0, -0.32, 0);
  scene.clearColor.set(0.018, 0.027, 0.024, 1);
  scene.environmentIntensity = 0.55;

  const ambient = new HemisphericLight("arena-ambient", new Vector3(0, 1, 0), scene);
  ambient.intensity = 0.78;
  ambient.diffuse = new Color3(0.76, 0.82, 0.77);
  ambient.groundColor = new Color3(0.12, 0.15, 0.13);

  const sun = new DirectionalLight("arena-key-light", new Vector3(-0.45, -1, 0.35), scene);
  sun.position = new Vector3(12, 22, -10);
  sun.intensity = 1.55;

  // Cool architectural fill and restrained warm practical lighting.
  const coolFill = new PointLight("arena-cool-fill", new Vector3(-15, 7, 10), scene);
  coolFill.diffuse = new Color3(0.34, 0.55, 0.68);
  coolFill.intensity = 0.65;
  coolFill.range = 30;
  const warmFill = new PointLight("arena-warm-fill", new Vector3(15, 6, -12), scene);
  warmFill.diffuse = new Color3(0.8, 0.48, 0.23);
  warmFill.intensity = 0.5;
  warmFill.range = 28;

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

  // Preserve the original arena footprint, cover positions and collision blocks.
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

  // Structural reveals, armor bands and vertical ribs give the perimeter depth.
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

  // Floor inlays, maintenance strips and central platform edge lighting.
  for (const x of [-24, 24]) {
    addDetail("floor-service-inlay", x, 0.012, 0, 0.11, 0.018, 47, metal);
  }
  for (const z of [-24, 24]) {
    addDetail("floor-service-inlay", 0, 0.012, z, 47, 0.018, 0.11, metal);
  }
  for (const x of [-3.9, 3.9]) {
    addDetail("platform-edge-trim", x, 0.58, 0, 0.12, 0.08, 7.8, amber);
  }
  for (const z of [-3.9, 3.9]) {
    addDetail("platform-edge-trim", 0, 0.58, z, 7.8, 0.08, 0.12, amber);
  }
  addDetail("platform-light-front", 0, 0.18, -4.06, 6.2, 0.055, 0.035, glow);
  addDetail("platform-light-back", 0, 0.18, 4.06, 6.2, 0.055, 0.035, glow);

  // Raised metal service panels on cover blocks; these are visual-only details.
  for (const [index, x] of [-11, 11].entries()) {
    addDetail("cover-face-panel", x, 1.18, index === 0 ? -5.96 : 8.04, 2.8, 1.35, 0.055, metal);
    addDetail("cover-panel-marker", x, 1.18, index === 0 ? -5.91 : 7.99, 1.1, 0.045, 0.035, amber);
  }

  // Non-colliding beacon columns and their luminous crowns.
  for (const [index, x] of [-22, 22].entries()) {
    const beacon = MeshBuilder.CreateCylinder(`arena-beacon-${index}`, {
      height: 4.5, diameter: 0.35, tessellation: 16
    }, scene);
    beacon.position.set(x, 2.25, 20);
    beacon.material = metal;
    beacon.checkCollisions = false;
    const crown = MeshBuilder.CreateCylinder(`arena-beacon-crown-${index}`, {
      height: 0.16, diameter: 0.62, tessellation: 16
    }, scene);
    crown.position.set(x, 4.45, 20);
    crown.material = glow;
    crown.checkCollisions = false;
  }

  return { ground, obstacles };
}
