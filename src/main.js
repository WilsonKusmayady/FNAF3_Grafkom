import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { PointerLockControls } from "three/examples/jsm/controls/PointerLockControls.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { GlitchPass } from "three/examples/jsm/postprocessing/GlitchPass.js";

// Import fungsi load dan update
import { loadSpringtrap, updateSpringtrap, setSpringtrapVisible, startSpringtrapSequence } from "./Springtrap_walking.js";
import { setupCinematic, playCinematic, triggerScene7, resetScene7Trigger } from "./Cinematics.js";

// --- VARIABEL GLOBAL ---
const clock = new THREE.Clock();
let springtrapMixer;
let springtrapModel = null;
const rotatingStars = [];

const flickeringScreens = []; // Array untuk menyimpan layar yang akan berkedip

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
camera.setFocalLength(14);

// --- SETUP FLASHLIGHT (UNTUK GAMEPLAY) ---
const flashlight = new THREE.SpotLight(0xffffff, 150, 40, Math.PI * 0.1, 0.5);
flashlight.castShadow = true;
flashlight.position.set(0.3, -0.2, 0);
flashlight.target.position.set(0, 0, -5);
flashlight.intensity = 0;
camera.add(flashlight);
camera.add(flashlight.target);

// --- SETUP CINEMATIC LIGHT (UNTUK SCENE 8) ---
const cinematicCamLight = new THREE.PointLight(0xaaccff, 0, 8);
cinematicCamLight.position.set(0, 0.5, 0);
camera.add(cinematicCamLight);

scene.add(camera);

// --- RENDERER ---
const renderer = new THREE.WebGLRenderer({ antialias: false });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(1);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.body.appendChild(renderer.domElement);

// 2. PENCAHAYAAN GLOBAL
const ambientLight = new THREE.AmbientLight(0x404040, 0.5);
scene.add(ambientLight);
const hemiLight = new THREE.HemisphereLight(0xffffff, 0x080820, 0.05);
scene.add(hemiLight);

// 3. AUDIO BGM
const listener = new THREE.AudioListener();
camera.add(listener);

const bgmSound = new THREE.Audio(listener);
const audioLoader = new THREE.AudioLoader();
audioLoader.load(
  "../assets/sound/bgm/ambience_1.mp3",
  function (buffer) {
    bgmSound.setBuffer(buffer);
    bgmSound.setLoop(true);
    bgmSound.setVolume(0);
  },
  undefined,
  (err) => console.log("Error loading audio:", err)
);

const cinematicSound = new THREE.Audio(listener);
audioLoader.load(
  "../assets/sound/cinematic_audio/henry_speech_audio.mp3",
  function (buffer) {
    cinematicSound.setBuffer(buffer);
    cinematicSound.setLoop(false);
    cinematicSound.setVolume(1.0);
  },
  undefined,
  (err) => console.log("Error loading cinematic audio:", err)
);

// 4. LOAD MAP FNAF 3
const loader = new GLTFLoader();
loader.load(
  "../assets/models/Axel_Request.glb",
  (gltf) => {
    const map = gltf.scene;
    map.scale.set(1, 1, 1);
    map.position.set(0, 0, 0);

    map.traverse((child) => {
      if (child.isMesh || child.isLight) {
        child.frustumCulled = true;
      }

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
            child.material.needsUpdate = true;
          }
        } else if (name.includes("exit_logo")) {
          const exitColor = 0xff0000;
          if (child.material) {
            child.material = child.material.clone();
            child.material.color = new THREE.Color(0x000000);
            child.material.emissive = new THREE.Color(exitColor);
            child.material.emissiveIntensity = 1.0;
            child.material.toneMapped = false;
            child.material.needsUpdate = true;
          }
          const spotLight = new THREE.SpotLight(exitColor, 35, 20, Math.PI / 4, 0.5);
          spotLight.position.set(0, 0, 0);
          spotLight.castShadow = false;
          spotLight.shadow.bias = -0.0001;
          const target = new THREE.Object3D();
          target.position.set(0, -2, 2);
          child.add(target);
          spotLight.target = target;
          child.add(spotLight);
        } else if (name.includes("lamp") && !name.includes("spot")) {
          let lightColor = 0xffaa00;
          let intensity = 30;
          let distance = 15;
          let useShadow = false;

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
            useShadow = false;
          } else {
            distance = 12;
          }

          const light = new THREE.PointLight(lightColor, intensity, distance);
          light.position.set(0, 0, 0);
          light.castShadow = useShadow;
          if (useShadow) {
            light.shadow.bias = -0.0001;
            light.shadow.mapSize.width = 512;
            light.shadow.mapSize.height = 512;
          }
          child.add(light);
          if (child.material) {
            child.material = child.material.clone();
            child.material.emissive = new THREE.Color(lightColor);
            child.material.emissiveIntensity = 5.0;
            child.material.toneMapped = false;
            child.material.needsUpdate = true;
          }
        } else if (name.includes("spot")) {
          let intensity = 2;
          let distance = 12;
          let angle = Math.PI / 2;
          let penumbra = 0.5;

          const color = 0xffaa00;
          const spotLight = new THREE.SpotLight(color, intensity, distance, angle, penumbra, 1);
          spotLight.position.set(0, 0, 0);
          spotLight.castShadow = false;
          spotLight.shadow.bias = -0.0001;
          const target = new THREE.Object3D();
          target.position.set(0, -1, 0);
          child.castShadow = true;
          child.add(target);
          spotLight.target = target;
          child.add(spotLight);
          if (child.material) {
            child.material = child.material.clone();
            child.material.emissive = new THREE.Color(color);
            child.material.emissiveIntensity = 5.0;
            child.material.toneMapped = false;
            child.material.needsUpdate = true;
          }
        } else if (name.includes("star_group")) {
          rotatingStars.push(child);
          child.userData.rotationSpeed = Math.random() * 0.005 + 0.002;
          if (child.material) child.material.emissive = new THREE.Color(0x222222);
        } else if (name.includes("arcade_screen_1") || name.includes("arcade_screen_2")) {
          let intensity = 12;
          let distance = 20;
          let useShadow = true;
          let screenColor = 0xffffff;
          let emissiveInt = 5.0;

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
            child.material.roughness = 0.2;
            child.material.metalness = 0.5;
            child.material.toneMapped = false;
            child.material.needsUpdate = true;
          }
          const screenLight = new THREE.PointLight(screenColor, intensity, distance);
          screenLight.position.set(0, 0, 0);
          screenLight.castShadow = useShadow;
          if (useShadow) {
            screenLight.shadow.bias = -0.001;
            screenLight.shadow.normalBias = 0.05;
            screenLight.shadow.camera.near = 0.01;
            screenLight.shadow.mapSize.width = 512;
            screenLight.shadow.mapSize.height = 512;
          }
          child.add(screenLight);
          // [BARU] 3. Masukkan ke Array Flickering (KHUSUS SCREEN 1)
          // Kita hanya bikin Screen 1 yang flicker smooth (karena screen 2 settingannya udah mati suri)
          if (name.includes("arcade_screen_1")) {
              flickeringScreens.push({
                  light: screenLight,           // Lampunya
                  material: child.material,     // Material layarnya (biar ikut redup)
                  baseLightInt: intensity,      // Kekuatan awal lampu (12)
                  baseEmissiveInt: emissiveInt, // Kekuatan awal glow (5.0)
                  speed: Math.random() * 5 + 2, // Kecepatan flicker beda-beda tiap mesin
                  offset: Math.random() * 100,   // Waktu mulai beda-beda biar gak barengan
                  // [BARU] LOGIKA TIMER
                  timer: 0, 
                  // Tentukan kapan dia akan kedip pertama kali (antara 2 sampai 5 detik dari sekarang)
                  nextFlickerTime: (Math.random() * 3) + 2, 
                  // Durasi kedipnya (0.1 sampai 0.3 detik saja, cepat)
                  glitchDuration: (Math.random() * 0.2) + 0.1,
                  isGlitching: false
              });
          }
        } else {
          if (child.material) {
            child.material.roughness = 1;
            child.material.metalness = 0.2;
            child.material.needsUpdate = true;
          }
        }
      }
    });

    scene.add(map);
    const loadingScreen = document.getElementById("loading");
    if (loadingScreen) loadingScreen.style.display = "none";
    console.log("FNAF Map Loaded Successfully");
  },
  (xhr) => {
    console.log((xhr.loaded / xhr.total) * 100 + "% loaded");
  },
  (error) => {
    console.error("Error loading FNAF map:", error);
  }
);

// 5. LOAD SPRINGTRAP (Background Animation)
loader.load(
  "../assets/models/springtrap_animated.glb",
  (gltf) => {
    const model = gltf.scene;
    springtrapModel = model;

    const container = new THREE.Group();
    container.add(model);
    container.scale.set(3.5, 3.5, 3.5);
    container.position.set(5.5, 3, 0);

    model.position.set(0, 0, 0);
    model.scale.set(1, 1, 1);
    model.rotation.set(0, 0, 0);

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

    if (gltf.animations && gltf.animations.length > 0) {
      springtrapMixer = new THREE.AnimationMixer(model);
      const action = springtrapMixer.clipAction(gltf.animations[0]);
      action.play();
    }
  },
  undefined,
  (error) => console.error("Error loading Springtrap:", error)
);

// Load Walking Springtrap
loadSpringtrap(scene);

// 6. CONTROLS & EVENTS
const controls = new PointerLockControls(camera, document.body);

let moveForward = false,
  moveBackward = false,
  moveLeft = false,
  moveRight = false;
let moveUp = false,
  moveDown = false;

document.addEventListener("click", () => {
  if (gameState === "freeroam") {
    controls.lock();
    if (listener.context.state === "suspended") {
      listener.context.resume();
    }
  }
});

const onKeyDown = (e) => {
  if (gameState === "intro") {
    if (e.code === "Digit1") {
      console.log("START GAME: Free Roam (60 FPS)");
      gameState = "freeroam";
      fpsLimit = 60;
      frameInterval = 1 / fpsLimit;
      flashlight.intensity = 150;
      if (introInstruction) introInstruction.style.display = "none";
      glitchPass.enabled = false;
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

  if (gameState === "freeroam") {
    // --- [BARU] FITUR CEK POSISI (DEBUG) ---
    // Tekan 'P' untuk print koordinat ke Console
    if (e.code === "KeyP") {
      const pos = camera.position;
      const dir = new THREE.Vector3();
      camera.getWorldDirection(dir);
      // Hitung target lookAt (10 unit ke depan)
      const target = new THREE.Vector3().copy(pos).add(dir.multiplyScalar(10));

      console.log("--- COPIED COORDINATES ---");
      console.log(`startPos: new THREE.Vector3(${pos.x.toFixed(2)}, ${pos.y.toFixed(2)}, ${pos.z.toFixed(2)}),`);
      console.log(`lookAt:   new THREE.Vector3(${target.x.toFixed(2)}, ${target.y.toFixed(2)}, ${target.z.toFixed(2)}),`);
      return;
    }
    // ----------------------------------------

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
        const newFocalLength = focalLengths[currentFocalIndex];
        camera.setFocalLength(newFocalLength);
        console.log(`Lensa diganti ke: ${newFocalLength}mm`);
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

// 7. POST-PROCESSING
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

// 8. ANIMATION LOOP
// ... (Bagian atas kode sama) ...

// 8. ANIMATION LOOP
function animate() {
  requestAnimationFrame(animate);

  const delta = clock.getDelta();
  const time = clock.getElapsedTime(); // Butuh waktu total untuk gelombang sinus
  renderDelta += delta;

  if (springtrapMixer) springtrapMixer.update(delta);
  updateSpringtrap(delta);

// [BARU] Update Flickering Arcade Screens (Logika Jeda Detik)
  if (flickeringScreens.length > 0) {
    flickeringScreens.forEach((screen) => {
        // Tambahkan waktu berjalan ke timer layar ini
        screen.timer += delta;

        let currentFactor = 1.0; // Default: Nyala Normal

        // Cek apakah sudah waktunya untuk flickering?
        if (screen.timer >= screen.nextFlickerTime) {
            
            // Masuk Mode Glitch
            screen.isGlitching = true;

            // Selama glitch, acak cahayanya secara ekstrim (Mati-Hidup-Redup)
            // Math.random() < 0.5 artinya 50% kemungkinan mati total
            if (Math.random() < 0.3) {
                currentFactor = 0.1; // Hampir mati
            } else if (Math.random() < 0.6) {
                currentFactor = 0.5; // Redup setengah
            } else {
                currentFactor = 1.2; // Lonjakan arus (lebih terang dikit)
            }

            // Cek apakah durasi glitch sudah habis?
            // Jika Timer sudah melewati (Waktu Mulai + Durasi Glitch)
            if (screen.timer >= screen.nextFlickerTime + screen.glitchDuration) {
                // RESET KEMBALI KE MODE TENANG
                screen.isGlitching = false;
                screen.timer = 0; // Reset hitungan detik
                
                // Tentukan jadwal flickering berikutnya (Random antara 3 sampai 7 detik lagi)
                // Ubah angka 3 dan 7 ini sesuai keinginan Anda
                screen.nextFlickerTime = (Math.random() * 4) + 3; 
            }

        } else {
            // MODE TENANG (STABIL)
            // Kita beri sedikit getaran sangat halus biar gak kaku kayak gambar tempel (0.95 - 1.0)
            currentFactor = 0.95 + (Math.random() * 0.05);
        }

        // Terapkan ke Lampu & Material
        screen.light.intensity = screen.baseLightInt * currentFactor;
        screen.material.emissiveIntensity = screen.baseEmissiveInt * currentFactor;
    });
  }

  if (rotatingStars.length > 0) {
    rotatingStars.forEach((star) => {
      star.rotation.y += star.userData.rotationSpeed;
    });
  }

  if (gameState === "intro") {
    camera.position.copy(INTRO_CAM_POS);
    camera.lookAt(INTRO_CAM_LOOK);
  } else if (gameState === "freeroam") {
    setSpringtrapVisible(true);
    // Pastikan background model visible saat main
    if (springtrapModel) springtrapModel.visible = true;
    cinematicCamLight.intensity = 0;

    if (controls.isLocked === true) {
      // ... (Logika jalan player sama) ...
      velocity.x -= velocity.x * 10.0 * delta;
      velocity.z -= velocity.z * 10.0 * delta;
      velocity.y -= velocity.y * 10.0 * delta;

      direction.z = Number(moveForward) - Number(moveBackward);
      direction.x = Number(moveRight) - Number(moveLeft);
      direction.normalize();

      const directionY = Number(moveUp) - Number(moveDown);
      const speed = 50.0;

      if (moveForward || moveBackward) velocity.z -= direction.z * speed * delta;
      if (moveLeft || moveRight) velocity.x -= direction.x * speed * delta;
      if (moveUp || moveDown) velocity.y += directionY * speed * delta;

      controls.moveRight(-velocity.x * delta);
      controls.moveForward(-velocity.z * delta);
      camera.position.y += velocity.y * delta;
    }
  } else if (gameState === "cinematic") {
    // 1. Jalankan Scene
    const isFinished = playCinematic(camera, currentCinematicScene, delta);

    // 2. [LOGIKA VISIBILITY & LIGHTING]

    // --- [BARU] LOGIKA HIDE SPRINGTRAP DI SCENE 9 (POV) ---
    if (currentCinematicScene === 9) {
      // Matikan Springtrap Background agar kamera tidak terhalang (karena POV dari kepala)
      if (springtrapModel) springtrapModel.visible = false;
      setSpringtrapVisible(false); // Matikan juga yang jalan
    } else {
      // Di Scene lain, Springtrap Background harus NYALA (kecuali scene tertentu)
      if (springtrapModel) springtrapModel.visible = true;

      // Logika Springtrap Jalan (Hanya di scene 7 dan 8)
      if (currentCinematicScene === 7 || currentCinematicScene === 8) {
        setSpringtrapVisible(true);
      } else {
        setSpringtrapVisible(false);
      }
    }

    // 3. Logika Lampu Sinematik (Hanya nyala di Scene 8 Orbit)
    if (currentCinematicScene === 8) {
      if (cinematicCamLight.intensity < 2.0) cinematicCamLight.intensity += delta * 2;
    } else {
      cinematicCamLight.intensity = 0;
    }

    // 4. [CEK TRIGGER SCENE 7]
    if (triggerScene7) {
      startSpringtrapSequence();
      resetScene7Trigger();
    }

    // 5. Logika Pindah Scene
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

  if (renderDelta > frameInterval) {
    composer.render();
    renderDelta %= frameInterval;
  }
}

// ... (Bagian bawah resize handling sama) ...

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setSize(window.innerWidth, window.innerHeight);
});

animate();

// ==========================================
// --- FUNGSI TITLE CARD & RESET LOGIC ---
// ==========================================

const text1 = "The past cannot be buried.";
const text2 = "Some horrors don't die.";
const titleText = "Five Nights at Freddy's 3";
const typeSpeed = 80;
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Fungsi Efek Mengetik
async function typeWriter(text, elementId) {
  const element = document.getElementById(elementId);
  if (!element) return;
  element.classList.remove("hidden");
  element.classList.add("typing");

  for (let i = 0; i < text.length; i++) {
    element.textContent += text.charAt(i);
    // Random speed dikit biar organik
    await wait(typeSpeed + Math.random() * 50);
  }
  element.classList.remove("typing");
}

// Fungsi Efek Glitch ke Merah
async function turnRed() {
  const container = document.querySelector(".terminal-container");
  const elements = document.querySelectorAll(".text-line");

  container.classList.add("glitch-effect");

  let flickerCount = 0;
  const flickerInterval = setInterval(() => {
    elements.forEach((el) => {
      el.classList.toggle("neon-green");
      el.classList.toggle("neon-red");
    });
    flickerCount++;
    if (flickerCount > 6) clearInterval(flickerInterval);
  }, 80);

  await wait(500); // Durasi Glitch

  clearInterval(flickerInterval);
  container.classList.remove("glitch-effect");
  elements.forEach((el) => {
    el.classList.remove("neon-green");
    el.classList.add("neon-red");
  });
}

// --- FUNGSI UTAMA: SEQUENCE TITLE CARD ---
async function startTitleCardSequence() {
  // 1. Munculkan Overlay Hitam (Menutup 3D tapi audio tetap jalan)
  const overlay = document.getElementById("title-card-overlay");
  if (overlay) overlay.style.display = "flex";

  await wait(1000);

  // 2. Animasi Teks
  await typeWriter(text1, "line-1");
  await wait(500);

  await typeWriter(text2, "line-2");
  await wait(1000);

  await typeWriter(titleText, "title-line");
  await wait(1500); // Biarkan penonton membaca judul

  // 3. Glitch Merah (Jumpscare Visual)
  await turnRed();

  // 4. Tahan sebentar di layar merah
  await wait(3000);

  // 5. RESET GAME (Kembali ke Tampilan Awal)
  console.log("RESETTING GAME...");
  window.location.reload(); // <--- INI KUNCI RESETNYA
}
