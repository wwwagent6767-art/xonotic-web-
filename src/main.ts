import { Engine, Scene, WebGPUEngine } from "@babylonjs/core";
import { buildArena, configureArenaRendering } from "./game/ArenaScene";
import { createPlayerController, type PlayerController } from "./game/PlayerController";
import { mountArmory } from "./game/Armory";
import "./style.css";

type Screen = "home" | "modes" | "preview";

const app = document.querySelector<HTMLDivElement>("#app");
if (!app) throw new Error("Application root #app was not found.");

const characters = ["FIELD OPERATIVE", "RECON SPECIALIST", "ARCTIC UNIT", "DESERT UNIT"];
const loadouts = ["ASSAULT RIFLE", "PISTOL", "SHOTGUN"];
let selectedCharacter = 0;
let selectedLoadout = 0;
let selectedMode = "TEAM DEATHMATCH";
let scene: Scene | null = null;
let engine: Engine | WebGPUEngine | null = null;
let player: PlayerController | null = null;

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

    <section id="preview-screen" class="screen game-screen">
      <div class="preview-head"><button class="back-button" data-back="modes">← MODES</button><div><div class="eyebrow">LOCAL MOVEMENT PROTOTYPE / NO MATCH LOGIC</div><h2 id="preview-title">TEAM DEATHMATCH</h2></div><span class="preview-tag">SHARED MAP 01</span></div>
      <div class="scene-frame game-frame"><canvas id="scene-canvas" aria-label="Playable 3D arena movement prototype"></canvas>
        <div class="scene-overlay"><span>INDUSTRIAL FACILITY / ENVIRONMENT TEST</span><span>LOCAL FREE-ROAM</span></div>
        <div class="game-crosshair" aria-hidden="true"><i></i><b></b></div>
        <div class="game-hud"><span class="hud-label">XONOTIC / FIELD TEST</span><span class="hud-value">OFFLINE PROTOTYPE</span></div>
        <div class="game-help"><b>MOVE</b> W A S D <span>•</span> <b>LOOK</b> MOUSE <span>•</span> <b>SPRINT</b> SHIFT <span>•</span> <b>JUMP</b> SPACE <span>•</span> <b>VIEW</b> V <span>•</span> <b>ZOOM</b> Z</div>
      </div>
      <div class="preview-note"><span class="status-dot"></span> ONE SHARED MAP <span>•</span> CHARACTER: <b id="chosen-character">FIELD OPERATIVE</b> <span>•</span> LOADOUT: <b id="chosen-loadout">ASSAULT RIFLE</b> <span>•</span> NO BOTS / NO NETWORK</div>
      <div class="game-controls"><button id="armory-toggle" class="back-button">OPEN ARMORY</button><span>V: VIEW MODE · Z: ZOOM</span></div>
      <div id="armory-root" hidden></div>
      <footer class="footer"><span>XONOTIC WEB / GAMEPLAY FOUNDATION</span><span>PHYSICS + MOVEMENT PROTOTYPE</span></footer>
    </section>
  </main>
`;

function showScreen(next: Screen): void {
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

document.querySelector("#armory-toggle")?.addEventListener("click", () => {
  const root = document.querySelector<HTMLElement>("#armory-root");
  if (!root) return;
  if (!root.dataset.mounted) { mountArmory(root); root.dataset.mounted = "true"; }
  root.hidden = !root.hidden;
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
      try {
        const webgpu = new WebGPUEngine(canvas, { antialias: true });
        await webgpu.initAsync();
        engine = webgpu;
      } catch (webgpuError) {
        console.warn("WebGPU initialization failed; falling back to WebGL 2.", webgpuError);
        engine = new Engine(canvas, true, { preserveDrawingBuffer: true, stencil: true });
      }
    } else {
      engine = new Engine(canvas, true, { preserveDrawingBuffer: true, stencil: true });
    }

    scene = new Scene(engine);
    buildArena(scene);
    player = createPlayerController(scene, canvas);
    configureArenaRendering(scene, player.camera);

    engine.runRenderLoop(() => scene?.render());
    window.addEventListener("resize", resizeScene);
    canvas.addEventListener("click", () => {
      if (document.pointerLockElement !== canvas) void canvas.requestPointerLock?.();
    });
  } catch (error) {
    console.error("3D gameplay foundation failed:", error);
    const frame = document.querySelector(".scene-frame");
    if (frame) frame.classList.add("scene-fallback");
  }
}

function resizeScene(): void {
  engine?.resize();
}

function disposeScene(): void {
  window.removeEventListener("resize", resizeScene);
  player?.dispose();
  player = null;
  scene?.dispose();
  engine?.dispose();
  scene = null;
  engine = null;
}

window.addEventListener("beforeunload", disposeScene);
