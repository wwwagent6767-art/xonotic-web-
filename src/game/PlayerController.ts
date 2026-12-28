import {
  FreeCamera,
  KeyboardEventTypes,
  Scene,
  Vector3
} from "@babylonjs/core";
import { createTacticalCharacter, type TacticalCharacter } from "./CharacterFactory";

export type CameraViewMode = "first-person" | "third-person";

export interface PlayerController {
  camera: FreeCamera;
  character: TacticalCharacter;
  viewMode: CameraViewMode;
  toggleViewMode: () => CameraViewMode;
  toggleZoom: (enabled?: boolean) => boolean;
  dispose: () => void;
}

/**
 * Local exploration controller with a procedural blue-team character.
 * The first-person view hides the body to keep the camera unobstructed;
 * third-person displays the character's articulated transform hierarchy.
 */
export function createPlayerController(scene: Scene, canvas: HTMLCanvasElement): PlayerController {
  const camera = new FreeCamera("player-camera", new Vector3(0, 2, -20), scene);
  camera.setTarget(new Vector3(0, 1.6, 0));
  camera.attachControl(canvas, true);
  camera.speed = 0.18;
  camera.angularSensibility = 3200;
  camera.inertia = 0.72;
  camera.checkCollisions = true;
  camera.applyGravity = true;
  camera.ellipsoid = new Vector3(0.42, 0.9, 0.42);
  camera.ellipsoidOffset = new Vector3(0, -0.85, 0);
  camera.keysUp = [87, 38];
  camera.keysDown = [83, 40];
  camera.keysLeft = [65, 37];
  camera.keysRight = [68, 39];

  const character = createTacticalCharacter(scene, "blue", "player-blue-operator");
  character.root.setEnabled(false);

  let viewMode: CameraViewMode = "first-person";
  let zoomed = false;
  const baseFov = camera.fov;
  const pressed = new Set<string>();

  const toggleViewMode = (): CameraViewMode => {
    const forward = camera.getDirection(Vector3.Forward()).normalize();
    if (viewMode === "first-person") {
      camera.position.addInPlace(forward.scale(-4.2));
      camera.position.y += 1.15;
      camera.setTarget(camera.position.add(forward.scale(4.2)).add(new Vector3(0, -1.15, 0)));
      viewMode = "third-person";
    } else {
      camera.position.addInPlace(forward.scale(4.2));
      camera.position.y -= 1.15;
      camera.setTarget(camera.position.add(forward.scale(4.2)));
      viewMode = "first-person";
    }
    character.root.setEnabled(viewMode === "third-person");
    return viewMode;
  };

  const toggleZoom = (enabled = !zoomed): boolean => {
    zoomed = enabled;
    camera.fov = zoomed ? baseFov * 0.72 : baseFov;
    return zoomed;
  };

  const onKeyDown = (event: KeyboardEvent) => {
    pressed.add(event.code);
    if (event.code === "ShiftLeft" || event.code === "ShiftRight") camera.speed = 0.3;
    if (event.code === "KeyV" && !event.repeat) toggleViewMode();
    if (event.code === "KeyZ" && !event.repeat) toggleZoom();
  };
  const onKeyUp = (event: KeyboardEvent) => {
    pressed.delete(event.code);
    if (event.code === "ShiftLeft" || event.code === "ShiftRight") camera.speed = 0.18;
  };
  const onBlur = () => {
    pressed.clear();
    camera.speed = 0.18;
    toggleZoom(false);
  };
  const keyboardObserver = scene.onKeyboardObservable.add((info) => {
    if (info.type === KeyboardEventTypes.KEYDOWN && info.event.code === "Space") {
      if (camera.position.y < 2.25) camera.cameraDirection.y = 0.16;
    }
  });

  let bobTime = 0;
  let previousX = camera.position.x;
  let previousZ = camera.position.z;
  const renderObserver = scene.onBeforeRenderObservable.add(() => {
    const delta = Math.min(scene.getEngine().getDeltaTime() / 1000, 0.05);
    const moved = Math.abs(camera.position.x - previousX) + Math.abs(camera.position.z - previousZ);
    if (moved > 0.001 && camera.position.y < 2.2) bobTime += delta * (camera.speed > 0.2 ? 13 : 9);
    previousX = camera.position.x;
    previousZ = camera.position.z;

    if (viewMode === "third-person") {
      const forward = camera.getDirection(Vector3.Forward());
      const flatForward = new Vector3(forward.x, 0, forward.z).normalize();
      character.root.position.set(
        camera.position.x + flatForward.x * 4.2,
        0,
        camera.position.z + flatForward.z * 4.2
      );
      character.root.rotation.y = camera.rotation.y;
      const gait = moved > 0.001 ? Math.sin(bobTime) : 0;
      character.rig.leftArm.rotation.x = gait * 0.24;
      character.rig.rightArm.rotation.x = -gait * 0.24;
      character.rig.leftLeg.rotation.x = -gait * 0.2;
      character.rig.rightLeg.rotation.x = gait * 0.2;
      character.rig.torso.rotation.z = moved > 0.001 ? Math.sin(bobTime * 0.5) * 0.018 : 0;
    }

    if (viewMode === "first-person" && moved > 0.001 && camera.position.y < 2.2) camera.rotation.z = Math.sin(bobTime) * 0.003;
    if (moved <= 0.001) camera.rotation.z *= 0.82;
    if (!pressed.has("ShiftLeft") && !pressed.has("ShiftRight") && camera.speed !== 0.18) camera.speed = 0.18;
  });

  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  window.addEventListener("blur", onBlur);

  return {
    camera,
    character,
    get viewMode() { return viewMode; },
    toggleViewMode,
    toggleZoom,
    dispose: () => {
      scene.onKeyboardObservable.remove(keyboardObserver);
      scene.onBeforeRenderObservable.remove(renderObserver);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
      camera.detachControl();
      camera.dispose();
      character.dispose();
    }
  };
}
