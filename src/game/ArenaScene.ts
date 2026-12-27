import {
  Color3,
  DirectionalLight,
  HemisphericLight,
  Mesh,
  MeshBuilder,
  PBRMaterial,
  Scene,
  Vector3
} from "@babylonjs/core";

export interface ArenaWorld {
  ground: Mesh;
  obstacles: Mesh[];
}

function makeMaterial(scene: Scene, name: string, color: Color3, roughness = 0.88): PBRMaterial {
  const material = new PBRMaterial(name, scene);
  material.albedoColor = color;
  material.metallic = 0.04;
  material.roughness = roughness;
  return material;
}

/** One shared greybox arena used by both mode selections. No mode rules live here. */
export function buildArena(scene: Scene): ArenaWorld {
  scene.collisionsEnabled = true;
  scene.gravity = new Vector3(0, -0.32, 0);
  scene.clearColor.set(0.035, 0.05, 0.043, 1);

  const ambient = new HemisphericLight("arena-ambient", new Vector3(0, 1, 0), scene);
  ambient.intensity = 0.72;
  ambient.diffuse = new Color3(0.72, 0.78, 0.7);
  ambient.groundColor = new Color3(0.18, 0.2, 0.17);

  const sun = new DirectionalLight("arena-key-light", new Vector3(-0.45, -1, 0.35), scene);
  sun.position = new Vector3(12, 22, -10);
  sun.intensity = 1.25;

  const groundMaterial = makeMaterial(scene, "arena-ground-pbr", new Color3(0.19, 0.23, 0.19));
  const concrete = makeMaterial(scene, "arena-concrete-pbr", new Color3(0.36, 0.39, 0.35));
  const darkConcrete = makeMaterial(scene, "arena-dark-pbr", new Color3(0.22, 0.27, 0.24));
  const accent = makeMaterial(scene, "arena-accent-pbr", new Color3(0.48, 0.37, 0.19), 0.55);

  const ground = MeshBuilder.CreateGround("arena-ground", { width: 54, height: 54, subdivisions: 8 }, scene);
  ground.material = groundMaterial;
  ground.checkCollisions = true;
  ground.receiveShadows = true;

  const obstacles: Mesh[] = [];
  const addBlock = (name: string, x: number, y: number, z: number, w: number, h: number, d: number, material = concrete) => {
    const block = MeshBuilder.CreateBox(name, { width: w, height: h, depth: d }, scene);
    block.position.set(x, y, z);
    block.material = material;
    block.checkCollisions = true;
    block.receiveShadows = true;
    obstacles.push(block);
    return block;
  };

  // Perimeter walls keep the first playable space contained.
  addBlock("north-boundary", 0, 2, 26, 54, 4, 1, darkConcrete);
  addBlock("south-boundary", 0, 2, -26, 54, 4, 1, darkConcrete);
  addBlock("east-boundary", 26, 2, 0, 1, 4, 54, darkConcrete);
  addBlock("west-boundary", -26, 2, 0, 1, 4, 54, darkConcrete);

  // Simple readable cover and traversal landmarks.
  addBlock("central-platform", 0, 0.55, 0, 8, 1.1, 8, darkConcrete);
  addBlock("west-cover-a", -11, 1.15, -7, 5, 2.3, 2);
  addBlock("west-cover-b", -13, 1.15, 8, 2, 2.3, 6);
  addBlock("east-cover-a", 11, 1.15, 7, 5, 2.3, 2);
  addBlock("east-cover-b", 13, 1.15, -8, 2, 2.3, 6);
  addBlock("north-cover-a", -3, 1.1, 15, 7, 2.2, 2, darkConcrete);
  addBlock("south-cover-a", 4, 1.1, -15, 7, 2.2, 2, darkConcrete);
  addBlock("west-pillar", -19, 1.8, 0, 2, 3.6, 2, accent);
  addBlock("east-pillar", 19, 1.8, 0, 2, 3.6, 2, accent);

  // Decorative, non-interactive beacon columns add scale and visual orientation.
  for (const [index, x] of [-22, 22].entries()) {
    const beacon = MeshBuilder.CreateCylinder(`arena-beacon-${index}`, { height: 4.5, diameter: 0.35, tessellation: 12 }, scene);
    beacon.position.set(x, 2.25, 20);
    beacon.material = accent;
  }

  return { ground, obstacles };
}
