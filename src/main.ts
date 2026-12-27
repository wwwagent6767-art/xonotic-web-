import {
  ArcRotateCamera,
  Color3,
  DirectionalLight,
  Engine,
  HemisphericLight,
  MeshBuilder,
  Scene,
  StandardMaterial,
  Vector3,
  WebGPUEngine
} from "@babylonjs/core";
import "./style.css";

type Screen = "home" | "modes" | "preview";

const app = document.querySelector<HTMLDivElement>("#app");
if (!app) throw new Error("Application root #app was not found.");

const characters = ["FIELD OPERATIVE", "RECON SPECIALIST", "ARCTIC UNIT", "DESERT UNIT"];
const loadouts = ["CARBINE", "COMPACT", "MARKSMAN", "SUPPORT"];
let selectedCharacter = 0;
let selectedLoadout = 0;
let selectedMode = "TEAM DEATHMATCH";
let currentScreen: Screen = "home";
let scene: Scene | null = null;
let engine: Engine | WebGPUEngine | null = null;

app.innerHTML = `
  <main class="shell">
    <header class="topbar">
      <a class="brand" href="#" aria-label="Xonotic Web home"><span class="brand-mark">X</span><span>XONOTIC<span class="brand-light"> WEB</span></span></a>
      <div class="top-meta"><span class="status-dot"></span> FOUNDATION BUILD <span class="version">0.1.0</span></div>
    </header>

    <section id="home-screen" class="screen active">
      <div class="hero">
        <div class="eyebrow">BROWSER-BASED 3D EXPERIENCE</div>
        <h1>ENTER THE<br><span>OPERATION.</span></h1>
        <p class="hero-copy">A new tactical game foundation. Choose your operator, configure a visual loadout, and select a mode.</p>
        <button id="play-button" class="primary-button">PLAY <span>↗</span></button>
      </div>

      <div class="customize">
        <section class="selection-panel">
          <div class="section-heading"><div><span class="eyebrow">01 / IDENTITY</span><h2>CHARACTER SELECT</h2></div><span class="counter">04 OPTIONS</span></div>
          <div id="character-grid" class="character-grid">
            ${characters.map((name, i) => `<button class="character-card ${i === 0 ? "selected" : ""}" data-character="${i}" aria-pressed="${i === 0}"><span class="character-swatch swatch-${i}"><i></i></span><span class="card-index">0${i + 1}</span><strong>${name}</strong><small>OPERATOR PROFILE</small></button>`).join("")}
          </div>
        </section>
        <section class="selection-panel loadout-panel">
          <div class="section-heading"><div><span class="eyebrow">02 / CONFIGURATION</span><h2>VISUAL LOADOUT</h2></div><span class="counter">04 OPTIONS</span></div>
          <div id="loadout-grid" class="loadout-grid">
            ${loadouts.map((name, i) => `<button class="loadout-card ${i === 0 ? "selected" : ""}" data-loadout="${i}" aria-pressed="${i === 0}"><span class="loadout-shape shape-${i}"></span><strong>${name}</strong><small>DISPLAY PLACEHOLDER</small></button>`).join("")}
          </div>
        </section>
      </div>
      <footer class="footer"><span>XONOTIC WEB / EARLY FOUNDATION</span><span>GRAPHICS PIPELINE INITIALIZING</span></footer>
    </section>

    <section id="modes-screen" class="screen">
      <div class="subpage-head"><button class="back-button" data-back="home">← BACK</button><div class="eyebrow">SELECT YOUR EXPERIENCE</div><h1>CHOOSE A <span>MODE.</span></h1><p>Mode selection is ready. Match rules and networking are intentionally not part of this foundation build.</p></div>
      <div class="mode-grid">
        <button class="mode-card" data-mode="TEAM DEATHMATCH"><span class="mode-number">MODE 01</span><span class="mode-art art-tDM"><i></i><i></i><i></i></span><strong>TEAM DEATHMATCH</strong><small>TEAM-BASED ARENA MODE</small><span class="mode-action">SELECT MODE ↗</span></button>
        <button class="mode-card" data-mode="CAPTURE THE FLAG"><span class="mode-number">MODE 02</span><span class="mode-art art-ctf"><i></i><i></i></span><strong>CAPTURE THE FLAG</strong><small>OBJECTIVE-BASED TEAM MODE</small><span class="mode-action">SELECT MODE ↗</span></button>
      </div>
      <footer class="footer"><span>XONOTIC WEB / MODE SELECT</span><span>02 MODES AVAILABLE</span></footer>
    </section>

    <section id="preview-screen" class="screen">
      <div class="preview-head"><button class="back-button" data-back="modes">← MODES</button><div><div class="eyebrow">SCENE FOUNDATION / NO MATCH LOGIC</div><h2 id="preview-title">TEAM DEATHMATCH</h2></div><span class="preview-tag">MAP 01 / BLOCKOUT</span></div>
      <div class="scene-frame"><canvas id="scene-canvas" aria-label="Simple 3D greybox map preview"></canvas><div class="scene-overlay"><span>GREYBOX ENVIRONMENT</span><span>3D SCENE PREVIEW</span></div></div>
      <div class="preview-note"><span class="status-dot"></span> MAP PLACEHOLDER READY <span>•</span> CHARACTER: <b id="chosen-character">FIELD OPERATIVE</b> <span>•</span> LOADOUT: <b id="chosen-loadout">CARBINE</b></div>
      <footer class="footer"><span>XONOTIC WEB / SCENE BLOCKOUT</span><span>GAMEPLAY SYSTEMS NOT CONNECTED</span></footer>
    </section>
  </main>
`;

function showScreen(next: Screen): void {
  currentScreen = next;
  document.querySelectorAll<HTMLElement>(".screen").forEach((screen) => screen.classList.remove("active"));
  document.querySelector<HTMLElement>(`#${next}-screen`)?.classList.add("active");
  if (next === "preview") {
    document.querySelector("#preview-title")!.textContent = selectedMode;
    document.querySelector("#chosen-character")!.textContent = characters[selectedCharacter];
    document.querySelector("#chosen-loadout")!.textContent = loadouts[selectedLoadout];
    void initializeScene();
  } else {
    disposeScene();
  }
}

document.querySelector("#play-button")?.addEventListener("click", () => showScreen("modes"));
document.querySelectorAll<HTMLButtonElement>("[data-back]").forEach((button) => {
  button.addEventListener("click", () => showScreen(button.dataset.back as Screen));
});

document.querySelectorAll<HTMLButtonElement>("[data-character]").forEach((button) => {
  button.addEventListener("click", () => {
    selectedCharacter = Number(button.dataset.character);
    document.querySelectorAll("[data-character]").forEach((card) => {
      const active = card === button;
      card.classList.toggle("selected", active);
      card.setAttribute("aria-pressed", String(active));
    });
  });
});

document.querySelectorAll<HTMLButtonElement>("[data-loadout]").forEach((button) => {
  button.addEventListener("click", () => {
    selectedLoadout = Number(button.dataset.loadout);
    document.querySelectorAll("[data-loadout]").forEach((card) => {
      const active = card === button;
      card.classList.toggle("selected", active);
      card.setAttribute("aria-pressed", String(active));
    });
  });
});

document.querySelectorAll<HTMLButtonElement>("[data-mode]").forEach((button) => {
  button.addEventListener("click", () => {
    selectedMode = button.dataset.mode ?? "TEAM DEATHMATCH";
    showScreen("preview");
  });
});

async function initializeScene(): Promise<void> {
  const canvas = document.querySelector<HTMLCanvasElement>("#scene-canvas");
  if (!canvas || scene) return;

  try {
    if (await WebGPUEngine.IsSupportedAsync) {
      const webgpu = new WebGPUEngine(canvas, { antialias: true });
      await webgpu.initAsync();
      engine = webgpu;
    } else {
      engine = new Engine(canvas, true, { preserveDrawingBuffer: true, stencil: true });
    }

    scene = new Scene(engine);
    scene.clearColor.set(0.055, 0.075, 0.065, 1);

    const camera = new ArcRotateCamera("preview-camera", -Math.PI / 3, Math.PI / 3, 25, new Vector3(0, 0, 0), scene);
    camera.attachControl(canvas, true);
    camera.lowerRadiusLimit = 14;
    camera.upperRadiusLimit = 34;
    camera.wheelDeltaPercentage = 0.01;

    new HemisphericLight("ambient", new Vector3(0, 1, 0), scene).intensity = 0.8;
    const keyLight = new DirectionalLight("key-light", new Vector3(-0.5, -1, 0.4), scene);
    keyLight.position = new Vector3(10, 18, -8);
    keyLight.intensity = 1.1;

    const groundMat = new StandardMaterial("ground-material", scene);
    groundMat.diffuseColor = new Color3(0.22, 0.26, 0.23);
    groundMat.specularColor = new Color3(0.08, 0.08, 0.08);
    const ground = MeshBuilder.CreateGround("blockout-ground", { width: 34, height: 34, subdivisions: 2 }, scene);
    ground.material = groundMat;

    const wallMat = new StandardMaterial("wall-material", scene);
    wallMat.diffuseColor = new Color3(0.36, 0.39, 0.35);
    const accentMat = new StandardMaterial("accent-material", scene);
    accentMat.diffuseColor = new Color3(0.48, 0.34, 0.16);

    const blocks: Array<[number, number, number, number, number, number]> = [
      [-9, 1.5, -5, 5, 3, 2], [8, 1.5, -7, 6, 3, 2], [-7, 1.5, 8, 3, 3, 6],
      [8, 1.5, 7, 5, 3, 3], [0, 1, -11, 7, 2, 2], [0, 1, 11, 7, 2, 2],
      [-1, 0.65, 0, 3, 1.3, 3]
    ];
    blocks.forEach(([x, y, z, w, h, d], i) => {
      const block = MeshBuilder.CreateBox(`blockout-cover-${i}`, { width: w, height: h, depth: d }, scene!);
      block.position.set(x, y, z);
      block.material = i === blocks.length - 1 ? accentMat : wallMat;
    });

    engine.runRenderLoop(() => scene?.render());
    window.addEventListener("resize", resizeScene);
  } catch (error) {
    console.error("3D preview initialization failed:", error);
    const frame = document.querySelector(".scene-frame");
    if (frame) frame.classList.add("scene-fallback");
  }
}

function resizeScene(): void {
  engine?.resize();
}

function disposeScene(): void {
  window.removeEventListener("resize", resizeScene);
  scene?.dispose();
  engine?.dispose();
  scene = null;
  engine = null;
}

window.addEventListener("beforeunload", disposeScene);
