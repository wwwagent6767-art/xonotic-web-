# Xonotic Web

A browser-based 3D game foundation built with TypeScript, Vite, and Babylon.js.

## Rendering decision

- **Babylon.js** is the primary 3D framework. It provides a cohesive scene, camera, material, asset-loading, and engine lifecycle layer suited to a browser game.
- **WebGPU** is attempted first when the browser supports it.
- **WebGL 2** is the compatibility fallback through Babylon's standard Engine.
- **WebAssembly is not the renderer.** It is reserved for future isolated performance-critical modules only if profiling proves it useful.

## Current foundation

- Main menu with Play entry point.
- Four placeholder character selections.
- Four placeholder visual loadout selections.
- Mode selection for Team Deathmatch and Capture the Flag.
- A simple Babylon.js greybox map preview.
- No match rules, combat simulation, networking, or weapon behavior are implemented in this foundation.

## Run locally

```bash
npm install
npm run dev
```

Production build:

```bash
npm run build
```

The current scene is a blockout preview, not a finished realistic environment. High-end visual quality will require authored models, materials, lighting, animation, audio, optimization, and browser/device testing.
