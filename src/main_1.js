import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { PointerLockControls } from "three/examples/jsm/controls/PointerLockControls.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { GlitchPass } from "three/examples/jsm/postprocessing/GlitchPass.js";
import { setupCinematic, playCinematic } from "./Cinematics_1.js"; 
import { CollisionSystem } from './player/Collision.js'; 

// --- GLOBAL VARS ---
const clock = new THREE.Clock();
let mixer;
let springtrapModel = null;
const rotatingStars = [];

// --- PHYSICS VARS ---
const PLAYER_HEIGHT = 2.8; 
const GRAVITY = 40.0;
const JUMP_FORCE = 15.0;
let velocity = new THREE.Vector3(); 
let canJump = false;     

// --- SYSTEM VARS ---
const collisionSystem = new CollisionSystem(new THREE.Scene()); 
let isDebugMode = false;

// CCTV & Sequence
let cctvBaseRotation = new THREE.Euler();
let cctvTimer = 0;
let autoCycleTimer = 0;
const CYCLE_DURATION = 5.0;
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

// Update Collision Scene
collisionSystem.scene = scene;
collisionSystem.arrows.forEach(a => scene.add(a)); 

const camera = new THREE.PerspectiveCamera(84, window.innerWidth / window.innerHeight, 0.1, 1000);
camera.position.copy(INTRO_CAM_POS);
camera.lookAt(INTRO_CAM_LOOK);
camera.setFocalLength(12);

// --- LIGHTING ---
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

// Debug Light
const sunLight = new THREE.DirectionalLight(0xffffff, 0); 
sunLight.position.set(10, 20, 10);
scene.add(sunLight);

const ambientLight = new THREE.AmbientLight(0x404040, 0.5); 
scene.add(ambientLight);

const hemiLight = new THREE.HemisphereLight(0xffffff, 0x080820, 0.05);
scene.add(hemiLight);

const renderer = new THREE.WebGLRenderer({ antialias: false });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(1);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.body.appendChild(renderer.domElement);

// --- AUDIO (PATH RELATIF) ---
const listener = new THREE.AudioListener();
camera.add(listener);
const bgmSound = new THREE.Audio(listener);
const audioLoader = new THREE.AudioLoader();

// Coba akses file langsung tanpa folder assets jika struktur vite flat
// Atau sesuaikan dengan struktur folder asli
audioLoader.load("ambience_1.mp3", 
    (buffer) => {
        bgmSound.setBuffer(buffer);
        bgmSound.setLoop(true);
        bgmSound.setVolume(1.0);
    },
    undefined,
    (err) => { 
        // Fallback jika path di atas gagal
        audioLoader.load("/assets/ambience_1.mp3", (buffer) => {
             bgmSound.setBuffer(buffer);
             bgmSound.setLoop(true);
             bgmSound.setVolume(1.0);
        });
    }
);

// --- POST PROCESSING ---
const composer = new EffectComposer(renderer);
const renderPass = new RenderPass(scene, camera);
composer.addPass(renderPass);
const bloomPass = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 1.0, 0.4, 0.5);
bloomPass.threshold = 0.0; bloomPass.strength = 0.0; bloomPass.radius = 0.0;
composer.addPass(bloomPass);
const glitchPass = new GlitchPass();
glitchPass.enabled = true;
composer.addPass(glitchPass);
composer.addPass(new OutputPass());

// --- LOADER ---
const loader = new GLTFLoader();
const OBSTACLE_KEYWORDS = ['ARCADE', 'DESK', 'TABLE', 'CHAIR', 'CABINET', 'SHELF', 'EXIT', 'FAN', 'PIPE'];

loader.load("/assets/models/mapfnaf3_1.glb", (gltf) => {
    const map = gltf.scene;
    map.scale.set(1, 1, 1);
    map.position.set(0, 0, 0);

    console.log("--- MAPPING WORLD ---");

    map.traverse((child) => {
        if (child.isMesh || child.isLight) child.frustumCulled = true;

        if (child.isMesh) {
            child.castShadow = true;
            child.receiveShadow = true;
            child.userData.originalMaterial = child.material.clone();

            const nameUpper = child.name.toUpperCase();
            const parentNameUpper = child.parent ? child.parent.name.toUpperCase() : "";
            const combinedName = nameUpper + "_" + parentNameUpper;

            let isSolid = false;
            let debugColor = 0xff0000;

            // --- FILTER COLLISION YANG LEBIH LUAS ---
            // Cek Lantai
            if (combinedName.includes("COL_FLOOR") || combinedName.includes("COL_MAIN_STRUCTURE") || combinedName.includes("FLOOR")) {
                isSolid = true; debugColor = 0x00ff00; // Hijau
            }
            // Cek Atap
            else if (combinedName.includes("COL_ROOF") || combinedName.includes("CEILING")) {
                isSolid = true; debugColor = 0x800080; // Ungu
            }
            // Cek Dinding/Pintu
            else if (combinedName.includes("COL_WALL") || combinedName.includes("COL_DOOR") || combinedName.includes("COL_FRAME") || combinedName.includes("WALL")) {
                isSolid = true; debugColor = 0xff0000; // Merah
            }
            // Cek Barang
            else if (OBSTACLE_KEYWORDS.some(key => combinedName.includes(key))) {
                isSolid = true; debugColor = 0xffff00; // Kuning
            }
            // Fallback Object
            else if (nameUpper.includes("OBJECT") || nameUpper.includes("CUBE")) {
                isSolid = true; debugColor = 0x0000ff; // Biru
            }

            if (isSolid) {
                collisionSystem.add(child);
                child.userData.debugMaterial = new THREE.MeshBasicMaterial({
                    color: debugColor,
                    wireframe: true,
                    transparent: true,
                    opacity: 0.3
                });
            }

            // --- VISUAL EXTRAS ---
            const name = child.name.toLowerCase();
            if (name.includes('eyes')) {
                if(child.material) {
                    child.material.emissive = new THREE.Color(0xffffff);
                    child.material.emissiveIntensity = 10.0;
                    child.material.toneMapped = false;
                    child.userData.originalMaterial = child.material.clone();
                }
            }
            // ... (Kode Lampu/Exit sama, disingkat) ...
            else if (name.includes('lamp') && !name.includes('spot')) {
                let intensity = 30; let distance = 15; let col = 0xffaa00;
                if(name.includes('flicker')) { intensity=60; distance=80; }
                if(name.includes('red')) { col=0xff0000; distance=25; }
                const light = new THREE.PointLight(col, intensity, distance);
                child.add(light);
                if(child.material) {
                    child.material.emissive = new THREE.Color(col);
                    child.material.emissiveIntensity = 5.0;
                    child.userData.originalMaterial = child.material.clone();
                }
            }
        }
    });

    scene.add(map);
    const loadingScreen = document.getElementById('loading');
    if (loadingScreen) loadingScreen.style.display = 'none';
}, undefined, (error) => { console.error('Error loading FNAF map:', error); });

// LOAD SPRINGTRAP (Fix Coordinate & Pose)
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
  
  // RESET POSISI (Aman)
  camera.position.set(8.0, 3.0, 0.0); 
  velocity.set(0,0,0);
  
  controls.lock();
  if (listener.context.state === "suspended") listener.context.resume();
  if (bgmSound.buffer && !bgmSound.isPlaying) bgmSound.play();
}

function startCinematic(sceneId) {
  gameState = "cinematic";
  currentCinematicScene = sceneId;
  cinematicGlobalTimer = 0;
  if (introInstruction) introInstruction.style.display = "none";
  glitchPass.enabled = true;
  flashlight.intensity = 0;
  if (sceneId === ID_HALLWAY) cctvLight.intensity = 15; 
  else cctvLight.intensity = 0;
  setupCinematic(camera, sceneId);
}

function startCCTVSequence() {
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
    cctvLight.intensity = 30; 
    glitchPass.enabled = true;
    glitchPass.goWild = true;
    setTimeout(() => { glitchPass.goWild = false; }, 200);
  }
}

// TOGGLE DEBUG
function toggleDebugMode() {
    isDebugMode = !isDebugMode;
    console.log("DEBUG:", isDebugMode);
    collisionSystem.setDebug(isDebugMode);

    if (isDebugMode) {
        sunLight.intensity = 1.0; 
        ambientLight.intensity = 2.0;
        scene.fog.density = 0;
        glitchPass.enabled = false;
        
        collisionSystem.collidableMeshList.forEach(mesh => {
            if(mesh.userData.debugMaterial) mesh.material = mesh.userData.debugMaterial;
        });
    } else {
        sunLight.intensity = 0;
        ambientLight.intensity = 0.5;
        scene.fog.density = 0.025;
        if(gameState === "freeroam") glitchPass.enabled = false;
        else glitchPass.enabled = true;

        collisionSystem.collidableMeshList.forEach(mesh => {
            if(mesh.userData.originalMaterial) mesh.material = mesh.userData.originalMaterial;
        });
    }
}

// --- CONTROLS ---
const controls = new PointerLockControls(camera, document.body);
let moveForward = false, moveBackward = false, moveLeft = false, moveRight = false, moveUp = false, moveDown = false;

const onKeyDown = (e) => {
  if (gameState === "intro") {
    if (e.code === "Digit1") startFreeRoam();
    else if (e.code === "Digit2") { sequenceActive = false; startCinematic(ID_HALLWAY); }
    else if (e.code === "Digit3") { sequenceActive = false; startCCTVSequence(); }
    else if (e.code === "Digit4") { sequenceActive = false; startCinematic(ID_SPRINGTRAP); }
    else if (e.code === "Digit0") { sequenceActive = true; startCinematic(ID_HALLWAY); }
    return;
  }

  if (e.code === "KeyC") { 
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

  if (gameState === "freeroam") {
    switch (e.code) {
      case "KeyW": moveForward = true; break;
      case "KeyA": moveLeft = true; break;
      case "KeyS": moveBackward = true; break;
      case "KeyD": moveRight = true; break;
      case "Space": 
        if (canJump) {
            velocity.y = JUMP_FORCE; 
            canJump = false;
        }
        break;
      case "KeyF": flashlight.intensity = flashlight.intensity > 0 ? 0 : 150; break;
      case "KeyG": glitchPass.enabled = !glitchPass.enabled; break;
      case "Tab": e.preventDefault(); toggleDebugMode(); break; 
    }
  }
};

const onKeyUp = (e) => {
  switch (e.code) {
    case "KeyW": moveForward = false; break;
    case "KeyA": moveLeft = false; break;
    case "KeyS": moveBackward = false; break;
    case "KeyD": moveRight = false; break;
  }
};
document.addEventListener("keydown", onKeyDown);
document.addEventListener("keyup", onKeyUp);

// --- ANIMATION LOOP (PHYSICS ENGINE) ---
function animate() {
  requestAnimationFrame(animate);
  const delta = clock.getDelta();
  renderDelta += delta;

  if (mixer) mixer.update(delta);
  if (rotatingStars.length > 0) rotatingStars.forEach((star) => (star.rotation.y += star.userData.rotationSpeed));

  if (gameState === "intro") {
    camera.position.copy(INTRO_CAM_POS);
    camera.lookAt(INTRO_CAM_LOOK);
  } else if (gameState === "freeroam" && controls.isLocked) {
      
      // 1. PHYSICS
      velocity.x -= velocity.x * 10.0 * delta;
      velocity.z -= velocity.z * 10.0 * delta;
      velocity.y -= GRAVITY * delta; 

      // 2. INPUT
      const direction = new THREE.Vector3();
      direction.z = Number(moveForward) - Number(moveBackward);
      direction.x = Number(moveRight) - Number(moveLeft);
      direction.normalize();

      const speed = 60.0;
      if (moveForward || moveBackward) velocity.z -= direction.z * speed * delta;
      if (moveLeft || moveRight) velocity.x -= direction.x * speed * delta;

      // 3. HORIZONTAL COLLISION (Wall)
      const camDir = new THREE.Vector3();
      camera.getWorldDirection(camDir);
      camDir.y = 0; camDir.normalize();
      const camRight = new THREE.Vector3();
      camRight.crossVectors(camDir, new THREE.Vector3(0, 1, 0)).normalize();

      const intendedMove = new THREE.Vector3();
      intendedMove.addScaledVector(camDir, -velocity.z * delta);
      intendedMove.addScaledVector(camRight, -velocity.x * delta);

      if (intendedMove.length() > 0) {
          const moveDirNorm = intendedMove.clone().normalize();
          if (!collisionSystem.checkWall(camera.position, moveDirNorm)) {
              controls.moveRight(-velocity.x * delta);
              controls.moveForward(-velocity.z * delta);
          } else {
              velocity.x = 0;
              velocity.z = 0;
          }
      }

      // 4. CEK ATAP (HEAD BUMP)
      if (velocity.y > 0) { 
          if (collisionSystem.checkCeiling(camera.position)) {
              velocity.y = 0; 
          }
      }

      // 5. CEK LANTAI (PERBAIKAN LOGIKA)
      const groundInfo = collisionSystem.getGroundHeight(camera.position);
      
      if (groundInfo) {
          // INFO: groundInfo.distance adalah jarak dari PINGGANG (Y-1.5) ke Lantai.
          // Jarak Pinggang ke Telapak Kaki = PLAYER_HEIGHT (2.8) - 1.5 = 1.3 meter
          const waistToFloorDist = groundInfo.distance;
          const distFeetToFloor = waistToFloorDist - 1.3; 

          // Logic Snap:
          // Toleransi diperketat (0.4) agar tidak teleport ke atas meja tinggi
          if (distFeetToFloor <= 0.4 && velocity.y <= 0) {
              velocity.y = 0;
              // Set posisi: Titik Lantai + Tinggi Mata
              camera.position.y = groundInfo.point.y + PLAYER_HEIGHT; 
              canJump = true;
          }
      }

      // Terapkan Gravitasi
      camera.position.y += velocity.y * delta;

      // Respawn jika jatuh ke void
      if (camera.position.y < -20) {
          velocity.y = 0;
          camera.position.set(8.0, 3.0, 0.0); 
      }
  }

  // CINEMATIC & CCTV LOGIC ... (Tidak berubah)
  else if (gameState === "cinematic") {
    playCinematic(camera, currentCinematicScene, delta);
    if (sequenceActive) {
      cinematicGlobalTimer += delta;
      if (currentCinematicScene === ID_HALLWAY && cinematicGlobalTimer > 12.0) startCCTVSequence();
      else if (currentCinematicScene === ID_SPRINGTRAP && cinematicGlobalTimer > 20.0) {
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
  else if (gameState === "cctv") {
    const camData = cctvCameras[currentCCTVIndex];
    cctvTimer += delta;
    const moveValue = Math.sin(cctvTimer * camData.speed) * camData.range;
    camera.rotation.copy(cctvBaseRotation);
    if (camData.axis === "x") camera.rotation.x += moveValue;
    else camera.rotation.y += moveValue;
    autoCycleTimer += delta;
    if (autoCycleTimer > CYCLE_DURATION) {
      if (sequenceActive && currentCCTVIndex === cctvCameras.length - 1) startCinematic(ID_SPRINGTRAP);
      else switchCCTV((currentCCTVIndex + 1) % cctvCameras.length);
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