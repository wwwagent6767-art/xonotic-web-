import {
  Color3,
  DynamicTexture,
  Mesh,
  MeshBuilder,
  StandardMaterial,
  Scene,
  TransformNode,
  Vector3
} from "@babylonjs/core";

export type CharacterTeam = "blue" | "enemy";

export interface TacticalCharacter {
  root: TransformNode;
  rig: {
    torso: TransformNode;
    head: TransformNode;
    leftArm: TransformNode;
    rightArm: TransformNode;
    leftLeg: TransformNode;
    rightLeg: TransformNode;
  };
  dispose: () => void;
}

function makeCamouflage(scene: Scene, team: CharacterTeam): StandardMaterial {
  const texture = new DynamicTexture("uniform-camo-" + team, { width: 256, height: 256 }, scene, false);
  const ctx = texture.getContext();
  const base = team === "blue" ? "#172b49" : "#626044";
  const patches = team === "blue"
    ? ["#263f62", "#0c1c34", "#52718c", "#344b69"]
    : ["#3e4930", "#293326", "#9b8b61", "#77734f"];
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 256, 256);
  let seed = team === "blue" ? 731 : 1907;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 210; i++) {
    ctx.fillStyle = patches[Math.floor(random() * patches.length)];
    ctx.globalAlpha = 0.55 + random() * 0.35;
    ctx.beginPath();
    const x = random() * 256;
    const y = random() * 256;
    ctx.ellipse(x, y, 4 + random() * 13, 3 + random() * 9, random() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  texture.update();
  texture.uScale = 1;
  texture.vScale = 1;

  const material = new StandardMaterial("uniform-material-" + team, scene);
  material.diffuseTexture = texture;
  material.diffuseColor = Color3.White();
  material.specularColor = new Color3(0.12, 0.14, 0.16);
  material.roughness = 0.92;
  return material;
}

export function createTacticalCharacter(
  scene: Scene,
  team: CharacterTeam,
  name = team + "-operator"
): TacticalCharacter {
  const root = new TransformNode(name + "-root", scene);
  const torso = new TransformNode(name + "-torso-rig", scene);
  torso.parent = root;
  torso.position.y = 1.28;
  const head = new TransformNode(name + "-head-rig", scene);
  head.parent = torso;
  head.position.y = 0.91;
  const leftArm = new TransformNode(name + "-left-arm-rig", scene);
  leftArm.parent = torso;
  leftArm.position.set(-0.43, 0.2, 0);
  const rightArm = new TransformNode(name + "-right-arm-rig", scene);
  rightArm.parent = torso;
  rightArm.position.set(0.43, 0.2, 0);
  const leftLeg = new TransformNode(name + "-left-leg-rig", scene);
  leftLeg.parent = root;
  leftLeg.position.set(-0.2, 0.78, 0);
  const rightLeg = new TransformNode(name + "-right-leg-rig", scene);
  rightLeg.parent = root;
  rightLeg.position.set(0.2, 0.78, 0);

  const uniform = makeCamouflage(scene, team);
  const armor = new StandardMaterial(name + "-armor", scene);
  armor.diffuseColor = new Color3(0.075, 0.09, 0.105);
  armor.specularColor = new Color3(0.22, 0.24, 0.25);
  const dark = new StandardMaterial(name + "-dark-equipment", scene);
  dark.diffuseColor = new Color3(0.025, 0.032, 0.04);
  const helmet = new StandardMaterial(name + "-helmet", scene);
  helmet.diffuseColor = team === "blue" ? new Color3(0.035, 0.09, 0.17) : new Color3(0.075, 0.09, 0.065);
  const lens = new StandardMaterial(name + "-goggle-lens", scene);
  lens.diffuseColor = team === "blue" ? new Color3(0.08, 0.32, 0.58) : new Color3(0.12, 0.24, 0.16);
  lens.emissiveColor = team === "blue" ? new Color3(0.015, 0.07, 0.15) : new Color3(0.015, 0.045, 0.02);
  const accent = new StandardMaterial(name + "-team-accent", scene);
  accent.diffuseColor = team === "blue" ? new Color3(0.12, 0.42, 0.78) : new Color3(0.34, 0.43, 0.2);
  accent.emissiveColor = team === "blue" ? new Color3(0.015, 0.045, 0.11) : new Color3(0.025, 0.035, 0.01);

  const meshes: Mesh[] = [];
  const capsule = (part: string, parent: TransformNode, y: number, height: number, radius: number, material: StandardMaterial, x = 0, z = 0) => {
    const mesh = MeshBuilder.CreateCapsule(name + "-" + part, { height, radius, tessellation: 12, subdivisions: 4 }, scene);
    mesh.parent = parent;
    mesh.position.set(x, y, z);
    mesh.material = material;
    mesh.isPickable = false;
    meshes.push(mesh);
    return mesh;
  };
  const box = (part: string, parent: TransformNode, x: number, y: number, z: number, w: number, h: number, d: number, material: StandardMaterial) => {
    const mesh = MeshBuilder.CreateBox(name + "-" + part, { width: w, height: h, depth: d }, scene);
    mesh.parent = parent;
    mesh.position.set(x, y, z);
    mesh.material = material;
    mesh.isPickable = false;
    meshes.push(mesh);
    return mesh;
  };
  const sphere = (part: string, parent: TransformNode, x: number, y: number, z: number, sx: number, sy: number, sz: number, material: StandardMaterial) => {
    const mesh = MeshBuilder.CreateSphere(name + "-" + part, { diameter: 1, segments: 16 }, scene);
    mesh.parent = parent;
    mesh.position.set(x, y, z);
    mesh.scaling.set(sx, sy, sz);
    mesh.material = material;
    mesh.isPickable = false;
    meshes.push(mesh);
    return mesh;
  };

  // Torso, armored vest and utility equipment.
  capsule("uniform-torso", torso, 0, 1.08, 0.36, uniform);
  box("plate-carrier", torso, 0, 0.05, 0.285, 0.62, 0.68, 0.18, armor);
  box("front-armor-plate", torso, 0, 0.14, 0.39, 0.42, 0.42, 0.055, helmet);
  for (const side of [-1, 1]) {
    box("utility-pouch", torso, side * 0.24, -0.31, 0.31, 0.16, 0.2, 0.15, dark);
    box("shoulder-armor", torso, side * 0.43, 0.25, 0, 0.29, 0.24, 0.34, armor);
    box("vest-webbing", torso, side * 0.17, 0.03, 0.39, 0.055, 0.56, 0.035, dark);
  }
  box("belt", torso, 0, -0.49, 0, 0.72, 0.12, 0.42, dark);
  box("belt-buckle", torso, 0, -0.49, 0.22, 0.13, 0.1, 0.035, accent);

  // Head, balaclava, goggles and a layered military helmet.
  sphere("head", head, 0, 0.02, 0, 0.34, 0.42, 0.31, uniform);
  sphere("balaclava", head, 0, -0.11, 0.13, 0.31, 0.31, 0.25, dark);
  box("face-mask", head, 0, -0.17, 0.265, 0.43, 0.2, 0.12, armor);
  box("mask-filter-left", head, -0.13, -0.17, 0.33, 0.09, 0.1, 0.06, dark);
  box("mask-filter-right", head, 0.13, -0.17, 0.33, 0.09, 0.1, 0.06, dark);
  box("goggle-frame", head, 0, 0.12, 0.285, 0.57, 0.16, 0.09, dark);
  box("goggle-left-lens", head, -0.145, 0.12, 0.337, 0.22, 0.095, 0.025, lens);
  box("goggle-right-lens", head, 0.145, 0.12, 0.337, 0.22, 0.095, 0.025, lens);
  sphere("helmet-shell", head, 0, 0.34, -0.015, 0.78, 0.52, 0.72, helmet);
  box("helmet-front-rail", head, 0, 0.22, 0.29, 0.34, 0.07, 0.08, armor);
  for (const side of [-1, 1]) {
    box("helmet-side-rail", head, side * 0.31, 0.22, 0, 0.08, 0.12, 0.35, armor);
    box("headset-earcup", head, side * 0.34, 0.04, 0, 0.12, 0.22, 0.2, dark);
  }

  // Articulated arms, gloves and forearm protection.
  for (const [side, arm] of [[-1, leftArm], [1, rightArm]] as const) {
    capsule("upper-arm", arm, -0.24, 0.64, 0.145, uniform);
    capsule("forearm", arm, -0.72, 0.53, 0.12, uniform);
    box("forearm-guard", arm, side * -0.015, -0.69, 0.105, 0.2, 0.28, 0.09, armor);
    capsule("glove", arm, -1.02, 0.25, 0.115, dark);
    box("wrist-band", arm, 0, -0.9, 0, 0.25, 0.09, 0.25, armor);
  }

  // Camouflage trousers, knee guards and boots.
  for (const [side, leg] of [[-1, leftLeg], [1, rightLeg]] as const) {
    capsule("trouser-leg", leg, -0.28, 0.82, 0.17, uniform);
    box("knee-pad", leg, 0, -0.47, 0.145, 0.28, 0.24, 0.12, armor);
    box("shin-guard", leg, 0, -0.68, 0.105, 0.22, 0.25, 0.09, dark);
    capsule("combat-boot", leg, -0.86, 0.34, 0.16, dark, 0, 0.07);
    box("boot-sole", leg, 0, -1.015, 0.09, 0.31, 0.075, 0.42, armor);
    box("thigh-pocket", leg, side * -0.12, -0.18, 0.12, 0.12, 0.24, 0.07, armor);
  }

  // Team identifier on the upper chest.
  box("team-patch", torso, 0.22, 0.32, 0.405, 0.16, 0.1, 0.025, accent);

  return {
    root,
    rig: { torso, head, leftArm, rightArm, leftLeg, rightLeg },
    dispose: () => {
      root.dispose(false, true);
      uniform.dispose();
      armor.dispose();
      dark.dispose();
      helmet.dispose();
      lens.dispose();
      accent.dispose();
    }
  };
}
