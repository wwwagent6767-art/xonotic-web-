# Xonotic Web

A browser-based 3D game foundation built with TypeScript, Vite, and Babylon.js.

## Rendering decision

- **Babylon.js 8** is the primary 3D framework.
- **WebGPU** is attempted first when the browser supports it.
- **WebGL 2** is the compatibility fallback through Babylon's standard Engine.
- **WebAssembly is not the renderer.** It is reserved for future isolated performance-critical modules only if profiling proves it useful.

## Current foundation

- Main menu with Play entry point.
- Four placeholder character selections.
- Four placeholder visual loadout selections.
- Mode selection for Team Deathmatch and Capture the Flag.
- One shared greybox arena for both mode selections.
- Local first-person free-roam controller with keyboard movement, mouse look, sprint, jump impulse, gravity, and built-in camera collision.
- PBR material setup and basic arena lighting.
- Minimal in-game HUD and control hints.

## Explicitly not implemented yet

- Multiplayer, servers, matchmaking, replication, or accounts.
- Bots or bot intelligence. A future user-provided framework will guide this work.
- Team Deathmatch or Capture the Flag rules, scoring, objectives, or round lifecycle.
- Combat, weapon behavior, damage, or inventory logic.
- Authored character models, rigged skeletal animation, final art assets, or production map art.

The current character motion is a first-person camera/controller prototype with a subtle movement effect. It is not a finished third-person character animation system. The arena is a collision-enabled greybox, not a final realistic map.

## Run locally

```bash
npm install
npm run dev
```

Production build:

```bash
npm run build
```

## Next engineering milestones

1. Validate the current build in Chromium, Firefox, and WebKit where available.
2. Replace greybox geometry with optimized modular environment assets and PBR texture sets.
3. Add a proper character rig, animation state machine, and animation blending.
4. Add measured physics tuning and performance budgets for desktop and mobile browsers.
5. Add mode-specific rules only after the shared gameplay foundation is stable.
6. Add bot intelligence only after the user supplies the intended framework.
