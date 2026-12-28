export interface GunItem {
  id: string;
  name: string;
  category: string;
  price: number;
  defaultUnlocked?: boolean;
  modelFile: string;
}

export const GUNS: GunItem[] = [
  { id: "assault-rifle", name: "Assault Rifle", category: "RIFLE", price: 0, defaultUnlocked: true, modelFile: "AssaultRifle_4.fbx" },
  { id: "pistol", name: "Pistol", category: "SIDEARM", price: 0, defaultUnlocked: true, modelFile: "Pistol_1.fbx" },
  { id: "shotgun", name: "Shotgun", category: "SHOTGUN", price: 0, defaultUnlocked: true, modelFile: "Shotgun_2.fbx" },
  { id: "assault-rifle-2", name: "Assault Rifle Variant", category: "RIFLE", price: 450, modelFile: "AssaultRifle2_1.fbx" },
  { id: "assault-rifle-3", name: "Assault Rifle Variant 2", category: "RIFLE", price: 500, modelFile: "AssaultRifle_2.fbx" },
  { id: "bullpup", name: "Bullpup", category: "RIFLE", price: 550, modelFile: "Bullpup_1.fbx" },
  { id: "pistol-2", name: "Pistol Variant 2", category: "SIDEARM", price: 250, modelFile: "Pistol_3.fbx" },
  { id: "pistol-3", name: "Pistol Variant 3", category: "SIDEARM", price: 300, modelFile: "Pistol_5.fbx" },
  { id: "pistol-4", name: "Pistol Variant 4", category: "SIDEARM", price: 350, modelFile: "Pistol_6.fbx" },
  { id: "revolver", name: "Revolver", category: "SIDEARM", price: 400, modelFile: "Revolver_1.fbx" },
  { id: "revolver-2", name: "Revolver Variant 2", category: "SIDEARM", price: 450, modelFile: "Revolver_3.fbx" },
  { id: "revolver-3", name: "Revolver Variant 3", category: "SIDEARM", price: 500, modelFile: "Revolver_5.fbx" },
  { id: "shotgun-2", name: "Shotgun Variant 2", category: "SHOTGUN", price: 500, modelFile: "Shotgun_3.fbx" },
  { id: "shotgun-sawed", name: "Sawed-off Variant", category: "SHOTGUN", price: 550, modelFile: "Shotgun_SawedOff.fbx" },
  { id: "shotgun-short", name: "Short-stock Variant", category: "SHOTGUN", price: 600, modelFile: "Shotgun_ShortStock.fbx" },
  { id: "sniper-1", name: "Marksman Rifle", category: "PRECISION", price: 700, modelFile: "SniperRifle_1.fbx" },
  { id: "sniper-2", name: "Marksman Rifle Variant 2", category: "PRECISION", price: 750, modelFile: "SniperRifle_3.fbx" },
  { id: "sniper-3", name: "Marksman Rifle Variant 3", category: "PRECISION", price: 800, modelFile: "SniperRifle_4.fbx" },
  { id: "sniper-4", name: "Marksman Rifle Variant 4", category: "PRECISION", price: 850, modelFile: "SniperRifle_5.fbx" },
  { id: "smg-1", name: "Compact SMG", category: "COMPACT", price: 450, modelFile: "SubmachineGun_2.fbx" },
  { id: "smg-2", name: "Compact SMG Variant", category: "COMPACT", price: 500, modelFile: "SubmachineGun_3.fbx" }
];

export const ACCESSORIES = ["Bayonet.fbx", "Bipod.fbx", "Scope_2.fbx", "Tripod.fbx"];

interface SaveData {
  coins: number;
  unlocked: string[];
  selected: string;
}

const SAVE_KEY = "xonotic-web-armory-v1";
const DEFAULT_SAVE: SaveData = {
  coins: 0,
  unlocked: GUNS.filter((gun) => gun.defaultUnlocked).map((gun) => gun.id),
  selected: "assault-rifle"
};

function readSave(): SaveData {
  try {
    const parsed = JSON.parse(localStorage.getItem(SAVE_KEY) ?? "null") as Partial<SaveData> | null;
    if (!parsed || !Array.isArray(parsed.unlocked)) return { ...DEFAULT_SAVE, unlocked: [...DEFAULT_SAVE.unlocked] };
    return {
      coins: Math.max(0, Number(parsed.coins) || 0),
      unlocked: [...new Set([...DEFAULT_SAVE.unlocked, ...parsed.unlocked.filter((id): id is string => typeof id === "string")])],
      selected: GUNS.some((gun) => gun.id === parsed.selected && (parsed.unlocked ?? []).includes(gun.id)) ? parsed.selected! : DEFAULT_SAVE.selected
    };
  } catch {
    return { ...DEFAULT_SAVE, unlocked: [...DEFAULT_SAVE.unlocked] };
  }
}

function writeSave(save: SaveData): void {
  localStorage.setItem(SAVE_KEY, JSON.stringify(save));
}

/** Called by the future match manager only after a complete match. Never called for an elimination. */
export function awardMatchCompletion(coins: number): void {
  const save = readSave();
  save.coins += Math.max(0, Math.floor(coins));
  writeSave(save);
}

export function mountArmory(root: HTMLElement): void {
  let save = readSave();
  root.innerHTML = `
    <section class="armory-panel">
      <div class="armory-heading"><div><span class="eyebrow">LOADOUT ECONOMY</span><h2>FIELD ARMORY</h2></div><div class="coin-wallet">◈ <b id="armory-coins"></b> COINS</div></div>
      <p class="armory-copy">Three starter choices are unlocked. Earn coins when a complete match ends, then unlock the other free-pack models.</p>
      <div id="armory-grid" class="armory-grid"></div>
      <div class="armory-extras"><b>ATTACHMENTS</b><span>Bayonet · Bipod · Scope · Tripod</span><small>Separate attachment support is not active yet.</small></div>
      <div class="designer-store"><b>DESIGNER COLLECTION</b><span>Premium store framework reserved for a future release.</span><small>Designer items are not included in the free-coin shop.</small></div>
    </section>`;

  const coins = root.querySelector<HTMLElement>("#armory-coins")!;
  const grid = root.querySelector<HTMLElement>("#armory-grid")!;

  const render = () => {
    coins.textContent = String(save.coins);
    grid.innerHTML = GUNS.map((gun) => {
      const unlocked = save.unlocked.includes(gun.id);
      const selected = save.selected === gun.id;
      const action = selected ? "EQUIPPED" : unlocked ? "EQUIP" : `UNLOCK · ◈ ${gun.price}`;
      return `<article class="armory-card ${selected ? "is-selected" : ""}">
        <div class="armory-model-mark">▰</div>
        <div class="armory-card-info"><b>${gun.name}</b><small>${gun.category} · ${gun.modelFile}</small></div>
        <button class="armory-action" data-gun="${gun.id}" ${selected ? "disabled" : ""}>${action}</button>
      </article>`;
    }).join("");
  };

  grid.addEventListener("click", (event) => {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>("[data-gun]");
    if (!button) return;
    const gun = GUNS.find((item) => item.id === button.dataset.gun);
    if (!gun) return;
    if (!save.unlocked.includes(gun.id)) {
      if (save.coins < gun.price) {
        button.textContent = "NOT ENOUGH COINS";
        return;
      }
      save.coins -= gun.price;
      save.unlocked.push(gun.id);
    }
    save.selected = gun.id;
    writeSave(save);
    render();
  });

  render();
}
