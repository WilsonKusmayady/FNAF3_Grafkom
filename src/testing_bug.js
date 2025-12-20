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
loader.load("../assets/models/Axel_Request.glb", (gltf) => {
        const map = gltf.scene;
        map.scale.set(1, 1, 1);
        map.position.set(0, 0, 0);

        map.traverse((child) => {
            // A. PENCEGAHAN CULLING (Supaya objek tidak hilang saat menoleh)
            if (child.isMesh || child.isLight) {
                child.frustumCulled = true; 
            }

            if (child.isMesh) {
                child.castShadow = true;
                child.receiveShadow = true;
                
                const name = child.name.toLowerCase();

                // --- KATEGORI 1: MATA ANIMATRONIK (Hanya Glow, Tanpa Lampu) ---
                if (name.includes('eyes')) {
                    if (child.material) {
                        child.material = child.material.clone();
                        child.material.emissive = new THREE.Color(0xffffff); // Putih
                        child.material.emissiveIntensity = 10.0; // Bloom Effect
                        child.material.toneMapped = false;
                        child.material.needsUpdate = true;
                    }
                }

            // --- KATEGORI KHUSUS: EXIT LOGO (Glowing & Spotlight) ---
            else if (name.includes('exit_logo')) {
                console.log("Exit Sign Ditemukan: " + name);

                // Konfigurasi Warna (Merah Khas Exit)
                const exitColor = 0xff0000; // Merah

                // const exitColor = 0x00ff00; // Hijau (Opsional)

                // 1. VISUAL: Bikin Tulisannya Menyala (Neon)
                if (child.material) {
                    child.material = child.material.clone();
                    child.material.color = new THREE.Color(0x000000); // Base hitam biar kontras
                    child.material.emissive = new THREE.Color(exitColor);
                    child.material.emissiveIntensity = 1.0; // Terang biar kena efek Bloom
                    child.material.toneMapped = false;      // Agar warnanya tajam
                    child.material.needsUpdate = true;
                }

                // 2. LIGHTING: Bikin Sorotan Lampu (Spotlight)
                // SpotLight(color, intensity, distance, angle, penumbra, decay)
                const spotLight = new THREE.SpotLight(exitColor, 35, 20, Math.PI / 4, 0.5);
                
                // Posisikan lampu tepat di tengah objek logo
                spotLight.position.set(0, 0, 0); 
                
                spotLight.castShadow = false;
                spotLight.shadow.bias = -0.0001;

                // --- PENTING: MENGARAHKAN SOROTAN ---
                // Kita perlu target dummy agar lampu menyorot ke DEPAN logo, bukan ke bawah.
                // Asumsinya sumbu Z adalah depan. Jika nanti sorotannya miring,
                // ubah angka di target.position.set(x, y, z)
                const target = new THREE.Object3D();
                target.position.set(0, -2, 2); // Menyorot 5 meter ke depan (Z)
                
                child.add(target);          // Masukkan target ke dalam grup logo
                spotLight.target = target;  // Kunci spotlight ke target tersebut
                
                child.add(spotLight);       // Masukkan lampu ke dalam grup logo
            }

            // --- KATEGORI 2: LAMPU PENERANG BIASA (PointLight) ---
            else if (name.includes('lamp') && !name.includes('spot')) {
                
                // 1. Setting Default (Untuk lampu biasa/kuning)
                let lightColor = 0xffaa00; 
                let intensity = 30;
                
                // Jarak default diperkecil agar tidak bocor ke ruangan sebelah
                // karena lampu biasa TIDAK punya shadow (tembus tembok).
                let distance = 15; 

                // Variabel penentu apakah lampu ini boleh punya bayangan
                let useShadow = false; 

                // 2. Logika Khusus per Tipe Lampu
                if (name.includes('flicker')) {
                    intensity = 60;        
                    distance = 80; // Jarak jauh oke karena dia punya shadow (terhalang tembok)
                    useShadow = true; // AKTIFKAN SHADOW
                }

                else if (name.includes('red')) {
                    lightColor = 0xff0000; 
                    intensity = 50;        
                    distance = 25;
                    useShadow = true; // AKTIFKAN SHADOW
                }

                else if (name.includes('spawn')) {
                    distance = 20;
                    // useShadow = true;
                }
                
                // Jika lampu biasa (bukan flicker/red), pastikan jaraknya tidak tembus
                else {
                    // Opsional: Anda bisa hardcode jarak aman di sini
                    distance = 12; // Cukup untuk menerangi sekitar bohlam saja
                }

                // 3. Buat PointLight
                const light = new THREE.PointLight(lightColor, intensity, distance);
                light.position.set(0, 0, 0); 
                
                // TERAPKAN LOGIKA SELECTIVE SHADOW
                light.castShadow = useShadow; 
                
                if (useShadow) {
                    // Bias ini penting untuk mencegah "shadow acne" (garis-garis aneh di dinding)
                    light.shadow.bias = -0.0001; 
                    
                    // Optimasi resolusi shadow map (turunkan jika masih berat)
                    // Default biasanya 512x512. Jika flickering light hanya sebentar, 
                    // resolusi rendah (256) seringkali tidak terlihat bedanya tapi jauh lebih ringan.
                    light.shadow.mapSize.width = 512; 
                    light.shadow.mapSize.height = 512;
                }

                child.add(light);

                // 4. Setup Visual Bohlam (Emissive)
                if (child.material) {
                    child.material = child.material.clone();
                    child.material.emissive = new THREE.Color(lightColor);
                    child.material.emissiveIntensity = 5.0; 
                    // Biarkan toneMapped true agar warnanya tidak terlalu "datar" saat kena bloom
                    child.material.toneMapped = false; 
                    child.material.needsUpdate = true;
                }
            }

                // --- KATEGORI 3: LAMPU SOROT / SPOTLIGHT (Untuk Masa Depan) ---
                // Gunakan nama "spot" di Blender untuk memicu ini
                else if (name.includes('spot')) { 
                    console.log("Lampu Sorot (SpotLight): " + name);
                    // 1. SETUP DEFAULT (Nilai standar jika tidak ada nama khusus)
                    let intensity = 5;        // Kekuatan cahaya
                    let distance = 12;         // Jarak jangkauan
                    let angle = Math.PI / 2;   // Lebar sorotan (PI/3 = 60 derajat)
                    let penumbra = 0.5;        // Kehalusan pinggiran (0=tajam, 1=halus)

                    const color = 0xffaa00;
                    const spotLight = new THREE.SpotLight(color, intensity, distance, angle, penumbra, 1);
                    spotLight.position.set(0, 0, 0); 
                    spotLight.castShadow = false;
                    spotLight.shadow.bias = -0.0001;
                    
                    // Target dummy agar lampu selalu sorot ke bawah
                    const target = new THREE.Object3D();
                    target.position.set(0, -1, 0); 
                    child.castShadow = true;
                    child.add(target); 
                    spotLight.target = target; 
                    
                    child.add(spotLight); 

                    // Visual Bohlam
                    if (child.material) {
                        child.material = child.material.clone();
                        child.material.emissive = new THREE.Color(color);
                        child.material.emissiveIntensity = 5.0;
                        child.material.toneMapped = false;
                        child.material.needsUpdate = true;
                    }
                }

                // --- KATEGORI 4: BINTANG BERPUTAR ---
                else if (name.includes('star_group')) {
                    rotatingStars.push(child);
                    child.userData.rotationSpeed = (Math.random() * 0.005) + 0.002;
                    if(child.material) child.material.emissive = new THREE.Color(0x222222);
                }

                // --- KATEGORI KHUSUS: ARCADE SCREEN ---
                else if (name.includes('arcade_screen_1') || name.includes('arcade_screen_2')) {
                    console.log("Arcade Screen Ditemukan: " + name);

                    // --- KONFIGURASI VARIABEL ---
                    
                    // A. Settingan Default (Untuk Screen 1 - Baru/Terang)
                    let intensity = 12;
                    let distance = 20;
                    let useShadow = true;
                    
                    // Warna & Visual Layar Default
                    let screenColor = 0xffffff;      // Putih Bersih
                    let emissiveInt = 5.0;           // Sangat Silau
                    
                    // B. Settingan Khusus (Untuk Screen 2 - Tua/Redup)
                    if (name.includes('arcade_screen_2')) {
                        // SETTINGAN LAMPU (Penerangan ke lantai)
                        intensity = 2;       // Sangat lemah (hanya remang-remang)
                        distance = 8;        // Jarak pendek
                        useShadow = false;   // Shadow mati
                        
                        // SETTINGAN VISUAL (Warna Layar)
                        // Gunakan Abu-abu Gelap (0x444444) atau Putih Kotor (0x666666)
                        screenColor = 0x666666; 
                        
                        // Emissive rendah agar tidak glowing parah, cuma "menyala dikit"
                        emissiveInt = 0.5;   
                    }

                    // 1. TERAPKAN VISUAL LAYAR
                    if (child.material) {
                        child.material = child.material.clone();
                        
                        // Gunakan variabel warna yang sudah kita tentukan di atas
                        child.material.color = new THREE.Color(screenColor); 
                        child.material.emissive = new THREE.Color(screenColor);
                        child.material.emissiveIntensity = emissiveInt; 
                        
                        child.material.roughness = 0.2;
                        child.material.metalness = 0.5;
                        child.material.toneMapped = false;
                        child.material.needsUpdate = true;
                    }

                    // 2. PEMBUATAN LAMPU
                    const screenLight = new THREE.PointLight(screenColor, intensity, distance); 
                    
                    // Posisi Lampu
                    if (useShadow) {
                        screenLight.position.set(0, 0, 0); 
                    } else {
                        screenLight.position.set(0, 0, 0); 
                    }

                    screenLight.castShadow = useShadow; 

                    // Setting Shadow (Hanya jika aktif)
                    if (useShadow) {
                        screenLight.shadow.bias = -0.001;     
                        screenLight.shadow.normalBias = 0.05; 
                        screenLight.shadow.camera.near = 0.01; 
                        screenLight.shadow.mapSize.width = 512;
                        screenLight.shadow.mapSize.height = 512;
                    }

                    child.add(screenLight);
                }
                
                // --- KATEGORI 5: MATERIAL UMUM (Dinding/Lantai) ---
                else {
                    if (child.material) {
                        child.material.roughness = 1;
                        child.material.metalness = 0.2;
                        child.material.needsUpdate = true;
                    }
                }
            }
        });

        scene.add(map);
        
        const loadingScreen = document.getElementById('loading');
        if (loadingScreen) loadingScreen.style.display = 'none';
        console.log("FNAF Map Loaded Successfully");
    },
    (xhr) => { console.log((xhr.loaded / xhr.total * 100) + '% loaded'); },
    (error) => { console.error('Error loading FNAF map:', error); 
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
