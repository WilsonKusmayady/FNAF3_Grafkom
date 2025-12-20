import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { PointerLockControls } from "three/examples/jsm/controls/PointerLockControls.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { GlitchPass } from "three/examples/jsm/postprocessing/GlitchPass.js";
import { setupCinematic, playCinematic } from "../src/Cinematics.js";

// --- GLOBAL VARS ---
const clock = new THREE.Clock();
let mixer;
let springtrapModel = null;
const rotatingStars = [];

// CCTV & Sequence Vars
let cctvBaseRotation = new THREE.Euler();
let cctvTimer = 0;
let autoCycleTimer = 0;
const CYCLE_DURATION = 5.0;

// Flag Sequence & Timer
let sequenceActive = false;
let cinematicGlobalTimer = 0;

// ID CONSTANTS
const ID_SPRINGTRAP = 1;
const ID_HALLWAY = 2;

// --- CONFIG KAMERA ---
const cctvCameras = [
  { id: "CAM 01", label: "Main Hallway", pos: new THREE.Vector3(33.49, 6.99, -4.79), lookAt: new THREE.Vector3(30.17, 6.27, -14.2), fov: 20, axis: "y", speed: 0.5, range: 0.3 },
  { id: "CAM 02", label: "Storage A", pos: new THREE.Vector3(41.26, 7.0, -3.23), lookAt: new THREE.Vector3(43.0, 0.7, -10.8), fov: 20, axis: "x", speed: 0.3, range: 0.2 },
  { id: "CAM 03", label: "Storage B", pos: new THREE.Vector3(44.61, 6.86, -14.74), lookAt: new THREE.Vector3(43.2, 4.13, -24.26), fov: 20, axis: "y", speed: 0.6, range: 0.4 },
  { id: "CAM 04", label: "Arcade Hall", pos: new THREE.Vector3(30.84, 6.95, -52.19), lookAt: new THREE.Vector3(38.96, 4.4, -57.44), fov: 20, axis: "y", speed: 0.4, range: 0.3 },
  { id: "CAM 05", label: "Service Room", pos: new THREE.Vector3(9.42, 6.22, -51.89), lookAt: new THREE.Vector3(19.04, 5.06, -54.35), fov: 20, axis: "x", speed: 0.3, range: 0.15 },
];

let currentCCTVIndex = -1;

// --- STATE ---
let gameState = "intro";
let currentCinematicScene = 0;
const introInstruction = document.getElementById("intro-instruction");

const INTRO_CAM_POS = new THREE.Vector3(8.61, 3.03, -0.66);
const INTRO_CAM_LOOK = new THREE.Vector3(6.8, 3.5, -5);

let fpsLimit = 24;
let frameInterval = 1 / fpsLimit;
let renderDelta = 0;
const focalLengths = [12, 24, 35, 50, 85];
let currentFocalIndex = 0;

// 1. SETUP SCENE
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x000000);
scene.fog = new THREE.FogExp2(0x000000, 0.025);

const camera = new THREE.PerspectiveCamera(84, window.innerWidth / window.innerHeight, 0.1, 1000);
camera.position.copy(INTRO_CAM_POS);
camera.lookAt(INTRO_CAM_LOOK);
camera.setFocalLength(12);

// LIGHTING
const flashlight = new THREE.SpotLight(0xffffff, 150, 40, Math.PI * 0.1, 0.5);
flashlight.castShadow = true;
flashlight.position.set(0.3, -0.2, 0);
flashlight.target.position.set(0, 0, -5);
flashlight.intensity = 0;
camera.add(flashlight);
camera.add(flashlight.target);

const cctvLight = new THREE.PointLight(0xffffff, 0, 60);
camera.add(cctvLight);
scene.add(camera);

const renderer = new THREE.WebGLRenderer({ antialias: false });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(1);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.body.appendChild(renderer.domElement);

const ambientLight = new THREE.AmbientLight(0x404040, 0.5);
scene.add(ambientLight);
const hemiLight = new THREE.HemisphereLight(0xffffff, 0x080820, 0.05);
scene.add(hemiLight);

const listener = new THREE.AudioListener();
camera.add(listener);
const bgmSound = new THREE.Audio(listener);
const audioLoader = new THREE.AudioLoader();
audioLoader.load("../assets/sound/bgm/ambience_1.mp3", (buffer) => {
  bgmSound.setBuffer(buffer);
  bgmSound.setLoop(true);
  bgmSound.setVolume(1.0);
});

// LOAD ASSETS
const loader = new GLTFLoader();
loader.load("../assets/models/non_fix.glb", (gltf) => {
  const map = gltf.scene;
  map.traverse((child) => {
    if (child.isMesh || child.isLight) child.frustumCulled = true;
    if (child.isMesh) {
      child.castShadow = true;
      child.receiveShadow = true;
      const name = child.name.toLowerCase();
      if (name.includes("eyes")) {
        if (child.material) {
          child.material = child.material.clone();
          child.material.emissive = new THREE.Color(0xffffff);
          child.material.emissiveIntensity = 10.0;
          child.material.toneMapped = false;
        }
      } else if (name.includes("lamp") && !name.includes("spot")) {
        let lightColor = 0xffaa00,
          intensity = 30,
          distance = 15,
          useShadow = false;
        if (name.includes("flicker")) {
          intensity = 60;
          distance = 80;
          useShadow = true;
        } else if (name.includes("red")) {
          lightColor = 0xff0000;
          intensity = 50;
          distance = 25;
          useShadow = true;
        } else if (name.includes("spawn")) {
          distance = 20;
        }
        const light = new THREE.PointLight(lightColor, intensity, distance);
        light.castShadow = useShadow;
        if (useShadow) {
          light.shadow.bias = -0.0001;
          light.shadow.mapSize.set(512, 512);
        }
        child.add(light);
        if (child.material) {
          child.material = child.material.clone();
          child.material.emissive = new THREE.Color(lightColor);
          child.material.emissiveIntensity = 5.0;
          child.material.toneMapped = false;
        }
      } else if (name.includes("arcade_screen")) {
        let intensity = 15,
          distance = 30,
          useShadow = true,
          screenColor = 0xffffff,
          emissiveInt = 5.0;
        if (name.includes("arcade_screen_2")) {
          intensity = 2;
          distance = 8;
          useShadow = false;
          screenColor = 0x666666;
          emissiveInt = 0.5;
        }
        if (child.material) {
          child.material = child.material.clone();
          child.material.color = new THREE.Color(screenColor);
          child.material.emissive = new THREE.Color(screenColor);
          child.material.emissiveIntensity = emissiveInt;
          child.material.toneMapped = false;
        }
        const screenLight = new THREE.PointLight(screenColor, intensity, distance);
        screenLight.castShadow = useShadow;
        child.add(screenLight);
      } else {
        if (child.material) {
          child.material.roughness = 1;
          child.material.metalness = 0.2;
        }
      }
    }
  });
  scene.add(map);
  const loadingScreen = document.getElementById("loading");
  if (loadingScreen) loadingScreen.style.display = "none";
});

loader.load("../assets/models/springtrap_animated.glb", (gltf) => {
  const model = gltf.scene;
  springtrapModel = model;
  const container = new THREE.Group();
  container.add(model);
  container.scale.set(3.5, 3.5, 3.5);
  container.position.set(5.5, 3, 0);
  scene.add(container);
  model.traverse((child) => {
    if (child.isMesh) {
      child.castShadow = true;
      child.receiveShadow = true;
      if (child.material) {
        child.material.roughness = 0.8;
        child.material.metalness = 0.1;
      }
    }
  });
  if (gltf.animations.length > 0) {
    mixer = new THREE.AnimationMixer(model);
    mixer.clipAction(gltf.animations[0]).play();
  }
});

// --- HELPER FUNCTIONS ---
function startFreeRoam() {
  gameState = "freeroam";
  fpsLimit = 60;
  frameInterval = 1 / fpsLimit;
  flashlight.intensity = 150;
  cctvLight.intensity = 0;
  if (introInstruction) introInstruction.style.display = "none";
  glitchPass.enabled = false;
  controls.lock();
  if (listener.context.state === "suspended") listener.context.resume();
  if (bgmSound.buffer && !bgmSound.isPlaying) bgmSound.play();
}

function startCinematic(sceneId) {
  console.log("Playing Cinematic ID:", sceneId);
  gameState = "cinematic";
  currentCinematicScene = sceneId;
  cinematicGlobalTimer = 0;
  if (introInstruction) introInstruction.style.display = "none";
  glitchPass.enabled = true;

  flashlight.intensity = 0;

  // [UBAH DISINI] Logic Cahaya Hallway
  if (sceneId === ID_HALLWAY) {
    cctvLight.intensity = 15; // Ubah angka ini jika masih kurang terang (0-100)
  } else {
    cctvLight.intensity = 0;
  }

  setupCinematic(camera, sceneId);
}

function startCCTVSequence() {
  console.log("Starting CCTV Sequence...");
  gameState = "cctv";
  if (introInstruction) introInstruction.style.display = "none";
  autoCycleTimer = 0;
  switchCCTV(0);
}

function switchCCTV(index) {
  if (index >= 0 && index < cctvCameras.length) {
    gameState = "cctv";
    controls.unlock();
    autoCycleTimer = 0;
    const camData = cctvCameras[index];
    currentCCTVIndex = index;
    camera.position.copy(camData.pos);
    camera.lookAt(camData.lookAt);
    camera.updateMatrixWorld();
    cctvBaseRotation.copy(camera.rotation);
    cctvTimer = 0;
    camera.setFocalLength(camData.fov);

    flashlight.intensity = 0;
    cctvLight.intensity = 30; // Mode CCTV Redup

    glitchPass.enabled = true;
    glitchPass.goWild = true;
    setTimeout(() => {
      glitchPass.goWild = false;
    }, 200);
    console.log(`Switched to ${camData.id}: ${camData.label}`);
  }
}

// --- CONTROLS ---
const controls = new PointerLockControls(camera, document.body);
let moveForward = false,
  moveBackward = false,
  moveLeft = false,
  moveRight = false,
  moveUp = false,
  moveDown = false;

const onKeyDown = (e) => {
  if (gameState === "intro") {
    // [1] FREE ROAM
    if (e.code === "Digit1") {
      startFreeRoam();
    }

    // [2] HALLWAY ONLY
    else if (e.code === "Digit2") {
      sequenceActive = false; // Matikan mode urutan
      startCinematic(ID_HALLWAY);
    }

    // [3] CCTV ONLY
    else if (e.code === "Digit3") {
      sequenceActive = false;
      startCCTVSequence();
    }

    // [4] SPRINGTRAP ONLY
    else if (e.code === "Digit4") {
      sequenceActive = false;
      startCinematic(ID_SPRINGTRAP);
    }

    // [0] FULL MOVIE (Hallway -> CCTV -> Springtrap)
    else if (e.code === "Digit0") {
      console.log("=== STARTING FULL MOVIE SEQUENCE ===");
      sequenceActive = true;
      // STEP 1: HALLWAY
      startCinematic(ID_HALLWAY);
    }
    return;
  }

  // GLOBAL KEYS
  if (e.code === "KeyC") {
    // Manual Exit
    sequenceActive = false;
    if (gameState === "cctv") {
      gameState = "freeroam";
      controls.lock();
      glitchPass.enabled = false;
      cctvLight.intensity = 0;
      camera.setFocalLength(24);
    } else if (gameState === "freeroam") {
      autoCycleTimer = 0;
      switchCCTV(0);
    }
    return;
  }

  if (e.code === "KeyP") {
    // Debug
    const pos = camera.position;
    const dir = new THREE.Vector3();
    camera.getWorldDirection(dir);
    const target = new THREE.Vector3().copy(pos).add(dir.multiplyScalar(10));
    console.log(`pos: new THREE.Vector3(${pos.x.toFixed(2)}, ${pos.y.toFixed(2)}, ${pos.z.toFixed(2)}),`);
    console.log(`lookAt: new THREE.Vector3(${target.x.toFixed(2)}, ${target.y.toFixed(2)}, ${target.z.toFixed(2)}),`);
    return;
  }

  // MOVEMENT
  if (gameState === "freeroam") {
    switch (e.code) {
      case "KeyW":
        moveForward = true;
        break;
      case "KeyA":
        moveLeft = true;
        break;
      case "KeyS":
        moveBackward = true;
        break;
      case "KeyD":
        moveRight = true;
        break;
      case "Space":
        moveUp = true;
        break;
      case "ShiftLeft":
        moveDown = true;
        break;
      case "KeyF":
        flashlight.intensity = flashlight.intensity > 0 ? 0 : 150;
        break;
      case "KeyG":
        glitchPass.enabled = !glitchPass.enabled;
        break;
      case "Tab":
        e.preventDefault();
        currentFocalIndex = (currentFocalIndex + 1) % focalLengths.length;
        camera.setFocalLength(focalLengths[currentFocalIndex]);
        break;
    }
  }
};

const onKeyUp = (e) => {
  switch (e.code) {
    case "KeyW":
      moveForward = false;
      break;
    case "KeyA":
      moveLeft = false;
      break;
    case "KeyS":
      moveBackward = false;
      break;
    case "KeyD":
      moveRight = false;
      break;
    case "Space":
      moveUp = false;
      break;
    case "ShiftLeft":
      moveDown = false;
      break;
  }
};
document.addEventListener("keydown", onKeyDown);
document.addEventListener("keyup", onKeyUp);
const velocity = new THREE.Vector3();
const direction = new THREE.Vector3();

// POST PROCESSING
const renderScene = new RenderPass(scene, camera);
const bloomPass = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 1.0, 0.4, 0.5);
bloomPass.threshold = 0.0;
bloomPass.strength = 0.0;
bloomPass.radius = 0.0;
const glitchPass = new GlitchPass();
glitchPass.enabled = true;
const outputPass = new OutputPass();
const composer = new EffectComposer(renderer);
composer.addPass(renderScene);
composer.addPass(bloomPass);
composer.addPass(glitchPass);
composer.addPass(outputPass);

// --- ANIMATION LOOP ---
function animate() {
  requestAnimationFrame(animate);
  const delta = clock.getDelta();
  renderDelta += delta;

  if (mixer) mixer.update(delta);
  if (rotatingStars.length > 0) rotatingStars.forEach((star) => (star.rotation.y += star.userData.rotationSpeed));

  if (gameState === "intro") {
    camera.position.copy(INTRO_CAM_POS);
    camera.lookAt(INTRO_CAM_LOOK);
  } else if (gameState === "freeroam") {
    if (controls.isLocked === true) {
      velocity.x -= velocity.x * 10.0 * delta;
      velocity.z -= velocity.z * 10.0 * delta;
      velocity.y -= velocity.y * 10.0 * delta;
      direction.z = Number(moveForward) - Number(moveBackward);
      direction.x = Number(moveRight) - Number(moveLeft);
      direction.normalize();
      const speed = 50.0;
      if (moveForward || moveBackward) velocity.z -= direction.z * speed * delta;
      if (moveLeft || moveRight) velocity.x -= direction.x * speed * delta;
      if (moveUp || moveDown) velocity.y += (Number(moveUp) - Number(moveDown)) * speed * delta;
      controls.moveRight(-velocity.x * delta);
      controls.moveForward(-velocity.z * delta);
      camera.position.y += velocity.y * delta;
    }
  }

  // === 1. LOGIKA CINEMATIC (HALLWAY & SPRINGTRAP) ===
  else if (gameState === "cinematic") {
    playCinematic(camera, currentCinematicScene, delta);

    if (sequenceActive) {
      cinematicGlobalTimer += delta;

      // JIKA HALLWAY SELESAI (12 detik) -> PINDAH KE CCTV
      if (currentCinematicScene === ID_HALLWAY && cinematicGlobalTimer > 12.0) {
        console.log("Hallway Done. Switching to CCTV Sequence...");
        startCCTVSequence(); // Pindah State ke CCTV
      }

      // JIKA SPRINGTRAP SELESAI (20 detik) -> SELESAI MOVIE
      else if (currentCinematicScene === ID_SPRINGTRAP && cinematicGlobalTimer > 20.0) {
        console.log("Movie Done. Back to Intro.");
        sequenceActive = false;
        gameState = "intro";
        if (introInstruction) introInstruction.style.display = "block";
        glitchPass.enabled = false;
        camera.position.copy(INTRO_CAM_POS);
        camera.lookAt(INTRO_CAM_LOOK);
        camera.setFocalLength(12);
      }
    }
  }

  // === 2. LOGIKA CCTV ===
  else if (gameState === "cctv") {
    const camData = cctvCameras[currentCCTVIndex];
    cctvTimer += delta;
    const moveValue = Math.sin(cctvTimer * camData.speed) * camData.range;
    camera.rotation.copy(cctvBaseRotation);
    if (camData.axis === "x") camera.rotation.x += moveValue;
    else camera.rotation.y += moveValue;

    autoCycleTimer += delta;
    if (autoCycleTimer > CYCLE_DURATION) {
      // CEK SEQUENCE: Jika CCTV terakhir selesai -> Pindah ke Springtrap
      if (sequenceActive && currentCCTVIndex === cctvCameras.length - 1) {
        console.log("CCTV Done. Switching to Springtrap...");
        startCinematic(ID_SPRINGTRAP); // Pindah State ke Cinematic
      } else {
        const nextIndex = (currentCCTVIndex + 1) % cctvCameras.length;
        switchCCTV(nextIndex);
      }
    }
  }

  if (renderDelta > frameInterval) {
    composer.render();
    renderDelta %= frameInterval;
  }
}

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setSize(window.innerWidth, window.innerHeight);
});
animate();
