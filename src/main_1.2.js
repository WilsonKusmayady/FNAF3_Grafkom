import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { PointerLockControls } from "three/examples/jsm/controls/PointerLockControls.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { GlitchPass } from "three/examples/jsm/postprocessing/GlitchPass.js";

// --- IMPORTS ---
import { loadSpringtrap, updateSpringtrap, setSpringtrapVisible, startSpringtrapSequence, getWalkingModel, getBodyCollider } from "./Springtrap_walking_1.js";
import { setupCinematic, playCinematic, triggerScene7, resetScene7Trigger } from "./Cinematics_1.js";
import { CollisionSystem } from './player/Collision.js';
import { EnemyCollisionSystem } from './player/EnemyCollision.js';

// --- 1. GLOBAL VARIABLES & CONFIG ---
const clock = new THREE.Clock();
const rotatingStars = [];
let springtrapMixer; // Untuk animasi background (jika ada)
let springtrapModel = null;

// Physics Vars (System Kita)
const PLAYER_HEIGHT = 2.8; 
const GRAVITY = 40.0;
const JUMP_FORCE = 15.0;
let velocity = new THREE.Vector3(); 
let canJump = false;       

// System Vars
const collisionSystem = new CollisionSystem(new THREE.Scene()); 
const enemyCollision = new EnemyCollisionSystem(new THREE.Scene());
let isDebugMode = false;

// Game State
let gameState = "intro";
let currentCinematicScene = 0;
let sequenceActive = false;
let cinematicGlobalTimer = 0;
const introInstruction = document.getElementById("intro-instruction");

// CCTV Vars
let cctvBaseRotation = new THREE.Euler();
let cctvTimer = 0;
let autoCycleTimer = 0;
const CYCLE_DURATION = 5.0;
let currentCCTVIndex = -1;

const ID_SPRINGTRAP = 1;
const ID_HALLWAY = 2;

const INTRO_CAM_POS = new THREE.Vector3(8.61, 3.03, -0.66);
const INTRO_CAM_LOOK = new THREE.Vector3(6.8, 3.5, -5);

// CCTV Config
const cctvCameras = [
  { id: "CAM 01", label: "Main Hallway", pos: new THREE.Vector3(33.49, 6.99, -4.79), lookAt: new THREE.Vector3(30.17, 6.27, -14.2), fov: 20, axis: "y", speed: 0.5, range: 0.3 },
  { id: "CAM 02", label: "Storage A", pos: new THREE.Vector3(41.26, 7.0, -3.23), lookAt: new THREE.Vector3(43.0, 0.7, -10.8), fov: 20, axis: "x", speed: 0.3, range: 0.2 },
  { id: "CAM 03", label: "Storage B", pos: new THREE.Vector3(44.61, 6.86, -14.74), lookAt: new THREE.Vector3(43.2, 4.13, -24.26), fov: 20, axis: "y", speed: 0.6, range: 0.4 },
  { id: "CAM 04", label: "Arcade Hall", pos: new THREE.Vector3(30.84, 6.95, -52.19), lookAt: new THREE.Vector3(38.96, 4.4, -57.44), fov: 20, axis: "y", speed: 0.4, range: 0.3 },
  { id: "CAM 05", label: "Service Room", pos: new THREE.Vector3(9.42, 6.22, -51.89), lookAt: new THREE.Vector3(19.04, 5.06, -54.35), fov: 20, axis: "x", speed: 0.3, range: 0.15 },
];

let fpsLimit = 24;
let frameInterval = 1 / fpsLimit;
let renderDelta = 0;
const focalLengths = [12, 24, 35, 50, 85];
let currentFocalIndex = 0;

// --- 2. SETUP CORE (SCENE, CAMERA, RENDERER) ---
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x000000);
scene.fog = new THREE.FogExp2(0x000000, 0.025);

// Init Collision Scene
collisionSystem.scene = scene;
collisionSystem.arrows.forEach(a => scene.add(a));

// Init Enemy Collision Scene
enemyCollision.scene = scene;

const camera = new THREE.PerspectiveCamera(84, window.innerWidth / window.innerHeight, 0.1, 1000);
camera.position.copy(INTRO_CAM_POS);
camera.lookAt(INTRO_CAM_LOOK);
camera.setFocalLength(14);

const renderer = new THREE.WebGLRenderer({ antialias: false });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(1);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.body.appendChild(renderer.domElement);

// --- 3. POST PROCESSING (DEFINED EARLY TO AVOID ERROR) ---
const composer = new EffectComposer(renderer);
const renderPass = new RenderPass(scene, camera);
composer.addPass(renderPass);

const bloomPass = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 1.0, 0.4, 0.5);
bloomPass.threshold = 0.0;
bloomPass.strength = 0.0;
bloomPass.radius = 0.0;
composer.addPass(bloomPass);

const glitchPass = new GlitchPass();
glitchPass.enabled = true; // Default Intro
composer.addPass(glitchPass);
composer.addPass(new OutputPass());

// --- 4. LIGHTING ---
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

const cinematicCamLight = new THREE.PointLight(0xaaccff, 0, 8);
cinematicCamLight.position.set(0, 0.5, 0);
camera.add(cinematicCamLight);

const sunLight = new THREE.DirectionalLight(0xffffff, 0); 
sunLight.position.set(10, 20, 10);
scene.add(sunLight);

const ambientLight = new THREE.AmbientLight(0x404040, 0.5);
scene.add(ambientLight);
const hemiLight = new THREE.HemisphereLight(0xffffff, 0x080820, 0.05);
scene.add(hemiLight);

// --- 5. AUDIO ---
const listener = new THREE.AudioListener();
camera.add(listener);
const bgmSound = new THREE.Audio(listener);
const cinematicSound = new THREE.Audio(listener);
const audioLoader = new THREE.AudioLoader();

// Path Audio (Coba dua kemungkinan path untuk safety)
const bgmPath = "../assets/sound/bgm/ambience_1.mp3"; 
const voicePath = "../assets/sound/cinematic_audio/henry_speech_audio.mp3";

audioLoader.load(bgmPath, 
  (buffer) => {
    bgmSound.setBuffer(buffer);
    bgmSound.setLoop(true);
    bgmSound.setVolume(0);
  },
  undefined,
  (err) => console.warn("Audio BGM not found at: " + bgmPath)
);

audioLoader.load(voicePath, 
  (buffer) => {
    cinematicSound.setBuffer(buffer);
    cinematicSound.setLoop(false);
    cinematicSound.setVolume(1.0);
  },
  undefined,
  (err) => console.warn("Audio Voice not found at: " + voicePath)
);

// --- 6. LOADER & MAP LOGIC ---
const loader = new GLTFLoader();
const OBSTACLE_KEYWORDS = ['ARCADE', 'DESK', 'TABLE', 'CHAIR', 'CABINET', 'SHELF', 'EXIT', 'FAN', 'PIPE'];

loader.load("../assets/models/mapfnaf3_1.glb", (gltf) => {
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

        const name = child.name.toLowerCase();
        
        // --- LOGIKA COLLISION (KITA) ---
        const nameUpper = child.name.toUpperCase();
        const parentNameUpper = child.parent ? child.parent.name.toUpperCase() : "";
        const combinedName = nameUpper + "_" + parentNameUpper;

        let isSolid = false;
        let debugColor = 0xff0000;

        // 1. Lantai (Hijau)
        if (combinedName.includes("COL_FLOOR") || combinedName.includes("COL_MAIN_STRUCTURE")) {
            isSolid = true; debugColor = 0x00ff00; 
        }
        // 2. Atap (Ungu)
        else if (combinedName.includes("COL_ROOF") || combinedName.includes("CEILING")) {
            isSolid = true; debugColor = 0x800080; 
        }
        // 3. VENTILASI & KABEL (Orange) - [FIX DISINI]
        else if (combinedName.includes("COL_VENT") || combinedName.includes("COL_CABLE")) {
            isSolid = true; debugColor = 0xffa500; // Orange biar beda
            console.log("Vent/Cable Detected:", child.name); // Crosscheck di console
        }
        // 4. Dinding/Pintu (Merah)
        else if (combinedName.includes("COL_WALL") || combinedName.includes("COL_DOOR") || combinedName.includes("COL_FRAME")) {
            isSolid = true; debugColor = 0xff0000; 
        }
        // 5. Props (Kuning)
        else if (OBSTACLE_KEYWORDS.some(key => combinedName.includes(key))) {
            isSolid = true; debugColor = 0xffff00; 
        }
        // 6. Generic Collision (Biru)
        else if (nameUpper.includes("OBJECT") || nameUpper.includes("CUBE")) {
            isSolid = true; debugColor = 0x0000ff; 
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

        // --- LOGIKA VISUAL (TEMAN) ---
        if (name.includes("eyes")) {
          if (child.material) {
            child.material = child.material.clone();
            child.material.emissive = new THREE.Color(0xffffff);
            child.material.emissiveIntensity = 10.0;
            child.material.toneMapped = false;
            child.userData.originalMaterial = child.material.clone();
          }
        } else if (name.includes("exit_logo")) {
          const exitColor = 0xff0000;
          if (child.material) {
            child.material = child.material.clone();
            child.material.color = new THREE.Color(0x000000);
            child.material.emissive = new THREE.Color(exitColor);
            child.material.emissiveIntensity = 1.0;
            child.material.toneMapped = false;
            child.userData.originalMaterial = child.material.clone();
          }
          const spotLight = new THREE.SpotLight(exitColor, 35, 20, Math.PI / 4, 0.5);
          spotLight.position.set(0, 0, 0); spotLight.castShadow = false;
          const target = new THREE.Object3D(); target.position.set(0, -2, 2);
          child.add(target); spotLight.target = target; child.add(spotLight);
        } else if (name.includes("lamp") && !name.includes("spot")) {
          let lightColor = 0xffaa00; let intensity = 30; let distance = 15; let useShadow = false;
          if (name.includes("flicker")) { intensity = 60; distance = 80; useShadow = true; } 
          else if (name.includes("red")) { lightColor = 0xff0000; intensity = 50; distance = 25; useShadow = true; } 
          else if (name.includes("spawn")) { distance = 20; useShadow = false; } 
          else { distance = 12; }

          const light = new THREE.PointLight(lightColor, intensity, distance);
          light.position.set(0, 0, 0); light.castShadow = useShadow;
          if (useShadow) { light.shadow.bias = -0.0001; light.shadow.mapSize.width = 512; light.shadow.mapSize.height = 512; }
          child.add(light);
          if (child.material) {
            child.material = child.material.clone();
            child.material.emissive = new THREE.Color(lightColor);
            child.material.emissiveIntensity = 5.0;
            child.material.toneMapped = false;
            child.userData.originalMaterial = child.material.clone();
          }
        } else if (name.includes("star_group")) {
          rotatingStars.push(child);
          child.userData.rotationSpeed = Math.random() * 0.005 + 0.002;
          if (child.material) child.material.emissive = new THREE.Color(0x222222);
        } else if (name.includes("arcade_screen_1") || name.includes("arcade_screen_2")) {
          let intensity = 12; let distance = 20; let useShadow = true;
          let screenColor = 0xffffff; let emissiveInt = 5.0;
          if (name.includes("arcade_screen_2")) { intensity = 2; distance = 8; useShadow = false; screenColor = 0x666666; emissiveInt = 0.5; }
          if (child.material) {
            child.material = child.material.clone();
            child.material.color = new THREE.Color(screenColor);
            child.material.emissive = new THREE.Color(screenColor);
            child.material.emissiveIntensity = emissiveInt;
            child.material.roughness = 0.2;
            child.material.metalness = 0.5;
            child.material.toneMapped = false;
            child.userData.originalMaterial = child.material.clone();
          }
          const screenLight = new THREE.PointLight(screenColor, intensity, distance);
          screenLight.position.set(0, 0, 0); screenLight.castShadow = useShadow;
          if (useShadow) { screenLight.shadow.bias = -0.001; screenLight.shadow.normalBias = 0.05; screenLight.shadow.mapSize.width = 512; screenLight.shadow.mapSize.height = 512; }
          child.add(screenLight);
        } else {
          if (child.material) {
            child.material.roughness = 1;
            child.material.metalness = 0.2;
            child.userData.originalMaterial = child.material.clone();
          }
        }
      }
    });

    scene.add(map);
    const loadingScreen = document.getElementById("loading");
    if (loadingScreen) loadingScreen.style.display = "none";
    console.log(`Map Loaded. Collision Objects: ${collisionSystem.collidableMeshList.length}`);
}, (xhr) => console.log((xhr.loaded / xhr.total) * 100 + "% loaded"), (error) => console.error("Error loading map:", error));

// 7. LOAD SPRINGTRAP (BACKGROUND / IDLE)
loader.load("../assets/models/springtrap_animated.glb", (gltf) => {
    const model = gltf.scene;
    springtrapModel = model; // Global var reference
    
    const container = new THREE.Group();
    container.add(model);
    container.scale.set(3.5, 3.5, 3.5);
    container.position.set(5.5, 3, 0); // Posisi di depan Office
    
    // Reset transform model internal
    model.position.set(0, 0, 0); 
    model.rotation.set(0, 0, 0);

    // -------------------------------------------------------------
    // [FIX] MEMBUAT HITBOX FISIK MANUAL UNTUK SPRINGTRAP IDLE
    // -------------------------------------------------------------
    // Agar player tidak bisa menembus badannya
    const geometry = new THREE.BoxGeometry(0.6, 2.5, 0.6); // Ukuran badan
    const material = new THREE.MeshBasicMaterial({ 
        color: 0xff0000, 
        wireframe: true,
        visible: false // Sembunyikan (muncul kalau Tab ditekan)
    });
    
    const idleCollider = new THREE.Mesh(geometry, material);
    idleCollider.name = "COL_IdleBody";
    idleCollider.position.set(0, 1.25, 0); // Center di badan
    
    // Helper untuk debug toggle nanti
    idleCollider.userData.debugMaterial = new THREE.MeshBasicMaterial({ color: 0xff0000, wireframe: true });
    idleCollider.userData.originalMaterial = new THREE.MeshBasicMaterial({ visible: false });

    // Masukkan ke container & sistem collision
    container.add(idleCollider);
    collisionSystem.add(idleCollider); 
    // -------------------------------------------------------------

    scene.add(container);

    // [FIX] DAFTARKAN KILL ZONE (BOLA JUMPSCARE)
    // Radius 2.5 meter (Agak besar biar kerasa bahayanya)
    enemyCollision.addEnemy(container, 2.5, "Springtrap Idle (Window)");

    // Shadow & Material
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

    // Animasi Idle
    if (gltf.animations && gltf.animations.length > 0) {
      springtrapMixer = new THREE.AnimationMixer(model);
      const action = springtrapMixer.clipAction(gltf.animations[0]);
      action.play();
    }
    
    console.log("Springtrap Idle: Physics & Kill Zone Ready.");

  }, undefined, (error) => console.error("Error loading Springtrap BG:", error));

// Load Walking Springtrap Module
loadSpringtrap(scene);
// enemyCollision.addEnemy(springtrapModel, 2.0, "Springtrap Walking (Hallway)");

// 8. CONTROLS & FUNCTIONS
const controls = new PointerLockControls(camera, document.body);
let moveForward = false, moveBackward = false, moveLeft = false, moveRight = false, moveUp = false, moveDown = false;

document.addEventListener("click", () => {
  if (gameState === "freeroam") {
    controls.lock();
    if (listener.context.state === "suspended") listener.context.resume();
  }
});

function swapDebugMaterial(model, isDebug) {
    if (!model) return;
    
    model.traverse((child) => {
        if (child.isMesh) {
            // Setup material debug jika belum ada
            if (!child.userData.debugMaterial) {
                child.userData.originalMaterial = child.material.clone();
                child.userData.debugMaterial = new THREE.MeshBasicMaterial({
                    color: 0xff0000, // Merah untuk Musuh
                    wireframe: true,
                    wireframeLinewidth: 2
                });
            }

            // Swap
            if (isDebug) {
                child.material = child.userData.debugMaterial;
            } else {
                child.material = child.userData.originalMaterial;
            }
        }
    });
}

function toggleDebugMode() {
    isDebugMode = !isDebugMode;
    console.log("DEBUG:", isDebugMode);
    
    // 1. Toggle Collision Arrows & Kill Zones
    collisionSystem.setDebug(isDebugMode);
    if (typeof enemyCollision !== 'undefined') enemyCollision.setDebug(isDebugMode);

    // 2. Logic Lighting (Terang/Gelap)
    if (isDebugMode) {
        sunLight.intensity = 1.0; 
        ambientLight.intensity = 2.0;
        scene.fog.density = 0;
        glitchPass.enabled = false;
    } else {
        sunLight.intensity = 0;
        ambientLight.intensity = 0.5;
        scene.fog.density = 0.025;
        // Kembalikan glitch hanya jika bukan freeroam atau sesuai state
        if(gameState !== "freeroam") glitchPass.enabled = true;
        else glitchPass.enabled = false;
    }

    // 3. Toggle Wireframe MAP (Dinding/Lantai)
    collisionSystem.collidableMeshList.forEach(mesh => {
        if (isDebugMode) {
            if(mesh.userData.debugMaterial) mesh.material = mesh.userData.debugMaterial;
        } else {
            if(mesh.userData.originalMaterial) mesh.material = mesh.userData.originalMaterial;
        }
    });

    // 4. [BARU] Toggle Wireframe SPRINGTRAP (Background)
    if (springtrapModel) {
        swapDebugMaterial(springtrapModel, isDebugMode);
    }

    // 5. [BARU] Toggle Wireframe SPRINGTRAP (Walking/Hallway)
    const walkingSpringtrap = getWalkingModel(); // Ambil dari module
    if (walkingSpringtrap) {
        swapDebugMaterial(walkingSpringtrap, isDebugMode);
    }
}

const onKeyDown = (e) => {
  if (gameState === "intro") {
    if (e.code === "Digit1") {
      console.log("START GAME: Free Roam");
      gameState = "freeroam";
      fpsLimit = 60;
      frameInterval = 1 / fpsLimit;
      flashlight.intensity = 150;
      if (introInstruction) introInstruction.style.display = "none";
      glitchPass.enabled = false;
      
      // PHYSICS RESET
      camera.position.set(8.0, 3.0, 0.0); 
      velocity.set(0, 0, 0);
      
      controls.lock();
      if (listener.context.state === "suspended") listener.context.resume();
      if (bgmSound.buffer && !bgmSound.isPlaying) bgmSound.play();
      startSpringtrapSequence();
    } else if (e.code === "Digit2") {
      if (gameState === "cinematic") return;
      console.log("TRANSITION START: Glitch & Audio");
      if (introInstruction) introInstruction.style.display = "none";
      glitchPass.enabled = true;
      if (bgmSound.isPlaying) bgmSound.pause();
      if (cinematicSound.buffer && !cinematicSound.isPlaying) cinematicSound.play();
      setTimeout(() => {
        console.log("TRANSITION END: Entering Scene 1");
        glitchPass.enabled = false;
        gameState = "cinematic";
        currentCinematicScene = 1;
        setupCinematic(camera, currentCinematicScene);
      }, 550);
    }
    return;
  }

  // Debug Keys
  if (e.code === "Tab") { e.preventDefault(); toggleDebugMode(); return; }

  // Global Key C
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
      case "Space": if (canJump) { velocity.y = JUMP_FORCE; canJump = false; } break;
      case "KeyF": flashlight.intensity = flashlight.intensity > 0 ? 0 : 150; break;
      case "KeyG": glitchPass.enabled = !glitchPass.enabled; break;
    }
  }
};

const onKeyUp = (e) => {
  switch (e.code) {
    case "KeyW": moveForward = false; break;
    case "KeyA": moveLeft = false; break;
    case "KeyS": moveBackward = false; break;
    case "KeyD": moveRight = false; break;
    case "Space": moveUp = false; break;
    case "ShiftLeft": moveDown = false; break;
  }
};
document.addEventListener("keydown", onKeyDown);
document.addEventListener("keyup", onKeyUp);

// --- 9. FUNCTIONS (CINEMATIC & CCTV) ---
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

// --- 10. TITLE CARD UTILS ---
const text1 = "The past cannot be buried.";
const text2 = "Some horrors don't die.";
const titleText = "Five Nights at Freddy's 3";
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function typeWriter(text, elementId, speed = 80) {
  const element = document.getElementById(elementId);
  if (!element) return;
  element.classList.remove("hidden");
  element.classList.add("typing");
  for (let i = 0; i < text.length; i++) {
    element.textContent += text.charAt(i);
    await wait(speed + Math.random() * 50);
  }
  element.classList.remove("typing");
}

async function turnRed() {
  const container = document.querySelector(".terminal-container");
  const elements = document.querySelectorAll(".text-line");
  container.classList.add("glitch-effect");
  let flickerCount = 0;
  const flickerInterval = setInterval(() => {
    elements.forEach((el) => { el.classList.toggle("neon-green"); el.classList.toggle("neon-red"); });
    flickerCount++;
    if (flickerCount > 6) clearInterval(flickerInterval);
  }, 80);
  await wait(500);
  clearInterval(flickerInterval);
  container.classList.remove("glitch-effect");
  elements.forEach((el) => { el.classList.remove("neon-green"); el.classList.add("neon-red"); });
}

async function startTitleCardSequence() {
  const overlay = document.getElementById("title-card-overlay");
  if (overlay) overlay.style.display = "flex";
  await wait(1000);
  await typeWriter(text1, "line-1");
  await wait(1000);
  await typeWriter(text2, "line-2");
  await wait(1500);
  await typeWriter(titleText, "title-line");
  await wait(2000);
  await turnRed();
  await wait(3000);
  console.log("RESETTING GAME...");
  window.location.reload();
}

// --- 11. ANIMATION LOOP (SAFE) ---
function animate() {
  requestAnimationFrame(animate);
  const delta = clock.getDelta();
  renderDelta += delta;

  // Background Animations
  if (springtrapMixer) springtrapMixer.update(delta);
  updateSpringtrap(delta);
  if (rotatingStars.length > 0) rotatingStars.forEach((star) => { star.rotation.y += star.userData.rotationSpeed; });

  // State Logic
  if (gameState === "intro") {
    camera.position.copy(INTRO_CAM_POS);
    camera.lookAt(INTRO_CAM_LOOK);
  } 
  // --- FREEROAM DENGAN PHYSICS & ENEMY DETECTION ---
   else if (gameState === "freeroam") {
    // Pastikan visible
    setSpringtrapVisible(true);
    if (springtrapModel) springtrapModel.visible = true;
    cinematicCamLight.intensity = 0;

    if (controls.isLocked === true) {
      
      // =========================================================
      // [FIX] LOGIKA SPRINGTRAP WALKING (HALLWAY)
      // =========================================================
      
      // Daftarkan SEKALI SAJA saat objeknya sudah siap
      if (!window.hasRegisteredWalkingSpringtrap) {
          const walkingGroup = getWalkingModel(); // Container Utama (Posisi gerak)
          const physicalBox = getBodyCollider();  // Kotak Merah (Collision Tembok)

          // Pastikan keduanya ada sebelum didaftarkan
          if (walkingGroup && physicalBox) {
              
              // 1. KILL ZONE (BOLA MERAH)
              // Radius diperbesar jadi 2.2 meter agar tidak perlu "mencium" robot baru mati
              enemyCollision.addEnemy(walkingGroup, 2.2, "Springtrap Walking (Hallway)");
              
              // 2. PHYSICAL BODY (KOTAK MERAH)
              // Daftarkan ke sistem tembok agar player mandek
              collisionSystem.add(physicalBox);
              
              // Setup visual debug untuk kotak ini
              physicalBox.userData.debugMaterial = new THREE.MeshBasicMaterial({ color: 0xff0000, wireframe: true });
              physicalBox.userData.originalMaterial = new THREE.MeshBasicMaterial({ visible: false });

              window.hasRegisteredWalkingSpringtrap = true;
              console.log("Springtrap Walking: Physics & Kill Zone Registered!");
          }
      }

      // CEK KEMATIAN (JUMPSCARE CHECKER)
      if (enemyCollision.checkDeath(camera.position)) {
          console.log("💀 JUMPSCARE TRIGGERED!");
          
          // Efek Mati: Stop Gerak & Reset
          velocity.set(0, 0, 0);
          camera.position.set(8.0, 3.0, 0.0); 
          
          // TODO: Play Sound Jumpscare disini
      }
      // ---------------------------------------------------------


      // --- PHYSICS ENGINE (KITA) ---
      velocity.x -= velocity.x * 10.0 * delta;
      velocity.z -= velocity.z * 10.0 * delta;
      velocity.y -= GRAVITY * delta; 

      const direction = new THREE.Vector3();
      direction.z = Number(moveForward) - Number(moveBackward);
      direction.x = Number(moveRight) - Number(moveLeft);
      direction.normalize();

      const speed = 60.0;
      if (moveForward || moveBackward) velocity.z -= direction.z * speed * delta;
      if (moveLeft || moveRight) velocity.x -= direction.x * speed * delta;

      // 3. HORIZONTAL COLLISION (Wall Check)
      // Sekarang ini JUGA mengecek Hitbox Springtrap!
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
          
          // Jika nabrak tembok ATAU nabrak Springtrap
          if (!collisionSystem.checkWall(camera.position, moveDirNorm)) {
              controls.moveRight(-velocity.x * delta);
              controls.moveForward(-velocity.z * delta);
          } else {
              // Berhenti total
              velocity.x = 0; 
              velocity.z = 0;
          }
      }

      // 4. CHECK CEILING
      if (velocity.y > 0 && collisionSystem.checkCeiling(camera.position)) velocity.y = 0; 

      // 5. CHECK FLOOR
      const groundInfo = collisionSystem.getGroundHeight(camera.position);
      if (groundInfo) {
          const waistToFloorDist = groundInfo.distance;
          const distFeetToFloor = waistToFloorDist - 1.3; 
          if (distFeetToFloor <= 0.25 && velocity.y <= 0) {
              velocity.y = 0;
              camera.position.y = groundInfo.point.y + PLAYER_HEIGHT; 
              canJump = true;
          }
      }

      camera.position.y += velocity.y * delta;
      if (camera.position.y < -20) { velocity.y = 0; camera.position.set(8.0, 3.0, 0.0); }
    }
  }
  else if (gameState === "cinematic") {
    // Cinematic Logic (Teman)
    const isFinished = playCinematic(camera, currentCinematicScene, delta);

    if (currentCinematicScene === 9) {
      if (springtrapModel) springtrapModel.visible = false;
      setSpringtrapVisible(false);
    } else {
      if (springtrapModel) springtrapModel.visible = true;
      if (currentCinematicScene === 7 || currentCinematicScene === 8) setSpringtrapVisible(true);
      else setSpringtrapVisible(false);
    }

    if (currentCinematicScene === 8) {
      if (cinematicCamLight.intensity < 2.0) cinematicCamLight.intensity += delta * 2;
    } else {
      cinematicCamLight.intensity = 0;
    }

    if (triggerScene7) { startSpringtrapSequence(); resetScene7Trigger(); }

    if (isFinished) {
      console.log(`Scene ${currentCinematicScene} Selesai.`);
      currentCinematicScene++;
      const nextSceneExists = setupCinematic(camera, currentCinematicScene);
      if (!nextSceneExists) {
        console.log("=== SEMUA CINEMATIC SELESAI ===");
        startTitleCardSequence();
      }
    }
  }
  else if (gameState === "cctv") {
    // CCTV Logic (Teman)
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

  // Safety Check: Render only if composer exists
  if (composer && renderDelta > frameInterval) {
    composer.render();
    renderDelta %= frameInterval;
  }
}

// 12. WINDOW EVENTS
window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setSize(window.innerWidth, window.innerHeight);
});

animate();