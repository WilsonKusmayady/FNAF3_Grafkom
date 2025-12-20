import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { PointerLockControls } from "three/examples/jsm/controls/PointerLockControls.js";

// Import Post-Processing
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { GlitchPass } from "three/examples/jsm/postprocessing/GlitchPass.js";

// Import Cinematics
import { setupCinematic, playCinematic } from "../src/Cinematics.js";

// --- VARIABEL GLOBAL ---
const clock = new THREE.Clock(); // PENTING: Untuk menghitung waktu & fisika stabil
let mixer;
let springtrapModel = null;
const rotatingStars = [];

const cctvCameras = [
  {
    id: "CAM 01",
    label: "Main Hallway",
    // Koordinat yang barusan kamu dapat dari debug "P"
    pos: new THREE.Vector3(33.49, 6.99, -4.79),
    lookAt: new THREE.Vector3(30.17, 6.27, -14.2),
    fov: 20, // CCTV biasanya wide angle, atau zoom tertentu
  },
  {
    id: "CAM 02",
    label: "Storage Room (Dummy)",
    // Contoh posisi dummy (nanti kamu ganti pakai debug 'P' lagi)
    pos: new THREE.Vector3(41.26, 7.0, -3.23),
    lookAt: new THREE.Vector3(43.0, 0.7, -10.8),
    fov: 20,
  },
  {
    id: "CAM 03",
    label: "Storage Room (Dummy)",
    // Contoh posisi dummy (nanti kamu ganti pakai debug 'P' lagi)
    pos: new THREE.Vector3(44.61, 6.86, -14.74),
    lookAt: new THREE.Vector3(43.2, 4.13, -24.26),
    fov: 20,
  },
  {
    id: "CAM 04",
    label: "Storage Room (Dummy)",
    // Contoh posisi dummy (nanti kamu ganti pakai debug 'P' lagi)
    pos: new THREE.Vector3(30.84, 6.95, -52.19),
    lookAt: new THREE.Vector3(38.96, 4.4, -57.44),
    fov: 20,
  },
  {
    id: "CAM 05",
    label: "Storage Room (Dummy)",
    // Contoh posisi dummy (nanti kamu ganti pakai debug 'P' lagi)
    pos: new THREE.Vector3(9.42, 6.22, -51.89),
    lookAt: new THREE.Vector3(19.04, 5.06, -54.35),
    fov: 20,
  },
  // Tambahkan CAM 03, 04, dst di sini nanti...
];

let currentCCTVIndex = -1; // -1 artinya sedang tidak mode CCTV

// --- [BARU] STATE & FPS SETTINGS ---
let gameState = "intro"; // Mulai dari 'intro'
let currentCinematicScene = 0; // Tidak ada cinematic aktif
const introInstruction = document.getElementById("intro-instruction");

// Posisi Kamera Intro (Di atas meja)
const INTRO_CAM_POS = new THREE.Vector3(8.61, 3.03, -0.66);
const INTRO_CAM_LOOK = new THREE.Vector3(6.8, 3.5, -5);

// Limit FPS ke 24 (Cinematic Feel)
let fpsLimit = 24;
let frameInterval = 1 / fpsLimit;
let renderDelta = 0;
const focalLengths = [12, 24, 35, 50, 85]; // Pilihan Lensa
let currentFocalIndex = 0; // Default index 0 (artinya 24mm)

// 1. SETUP SCENE (FNAF MOOD)
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x000000);
scene.fog = new THREE.FogExp2(0x000000, 0.025);

const camera = new THREE.PerspectiveCamera(84, window.innerWidth / window.innerHeight, 0.1, 1000);
camera.position.copy(INTRO_CAM_POS);
camera.lookAt(INTRO_CAM_LOOK);
camera.setFocalLength(12);
// camera.position.set(6.52, 5, 3);

// --- SETUP SENTER (FLASHLIGHT) ---
// SpotLight(color, intensity, distance, angle, penumbra, decay)
const flashlight = new THREE.SpotLight(0xffffff, 150, 40, Math.PI * 0.1, 0.5);
flashlight.castShadow = true;
flashlight.position.set(0.3, -0.2, 0); // Kanan Bawah
flashlight.target.position.set(0, 0, -5); // Target ke depan
flashlight.intensity = 0; // Default mati

camera.add(flashlight);
camera.add(flashlight.target);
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

// 2. PENCAHAYAAN GLOBAL (BASE LIGHTING)
const ambientLight = new THREE.AmbientLight(0x404040, 0.5);
scene.add(ambientLight);
// Lampu Atap Utama
// const ceilingLight = new THREE.PointLight(0xffaa00, 50, 100);
// ceilingLight.position.set(0, 4.5, 0);
// ceilingLight.castShadow = false;
// ceilingLight.frustumCulled = false;
// scene.add(ceilingLight);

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
    bgmSound.setVolume(1.0);
  },
  undefined,
  (err) => console.log("Error loading audio:", err)
);

// 4. LOAD MAP FNAF 3
const loader = new GLTFLoader();
loader.load(
  "../assets/models/non_fix.glb",
  (gltf) => {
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
        if (name.includes("eyes")) {
          if (child.material) {
            child.material = child.material.clone();
            child.material.emissive = new THREE.Color(0xffffff); // Putih
            child.material.emissiveIntensity = 10.0; // Bloom Effect
            child.material.toneMapped = false;
            child.material.needsUpdate = true;
          }
        }

        // --- KATEGORI 2: LAMPU PENERANG BIASA (PointLight) ---
        else if (name.includes("lamp") && !name.includes("spot")) {
          // 1. Setting Default (Untuk lampu biasa/kuning)
          let lightColor = 0xffaa00;
          let intensity = 30;

          // Jarak default diperkecil agar tidak bocor ke ruangan sebelah
          // karena lampu biasa TIDAK punya shadow (tembus tembok).
          let distance = 15;

          // Variabel penentu apakah lampu ini boleh punya bayangan
          let useShadow = false;

          // 2. Logika Khusus per Tipe Lampu
          if (name.includes("flicker")) {
            intensity = 60;
            distance = 80; // Jarak jauh oke karena dia punya shadow (terhalang tembok)
            useShadow = true; // AKTIFKAN SHADOW
          } else if (name.includes("red")) {
            lightColor = 0xff0000;
            intensity = 50;
            distance = 25;
            useShadow = true; // AKTIFKAN SHADOW
          } else if (name.includes("spawn")) {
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
        else if (name.includes("spot")) {
          console.log("Lampu Sorot (SpotLight): " + name);
          // 1. SETUP DEFAULT (Nilai standar jika tidak ada nama khusus)
          let intensity = 5; // Kekuatan cahaya
          let distance = 12; // Jarak jangkauan
          let angle = Math.PI / 2; // Lebar sorotan (PI/3 = 60 derajat)
          let penumbra = 0.5; // Kehalusan pinggiran (0=tajam, 1=halus)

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
        else if (name.includes("star_group")) {
          rotatingStars.push(child);
          child.userData.rotationSpeed = Math.random() * 0.005 + 0.002;
          if (child.material) child.material.emissive = new THREE.Color(0x222222);
        }

        // --- KATEGORI KHUSUS: ARCADE SCREEN ---
        else if (name.includes("arcade_screen_1") || name.includes("arcade_screen_2")) {
          console.log("Arcade Screen Ditemukan: " + name);

          // --- KONFIGURASI VARIABEL ---

          // A. Settingan Default (Untuk Screen 1 - Baru/Terang)
          let intensity = 15;
          let distance = 30;
          let useShadow = true;

          // Warna & Visual Layar Default
          let screenColor = 0xffffff; // Putih Bersih
          let emissiveInt = 5.0; // Sangat Silau

          // B. Settingan Khusus (Untuk Screen 2 - Tua/Redup)
          if (name.includes("arcade_screen_2")) {
            // SETTINGAN LAMPU (Penerangan ke lantai)
            intensity = 2; // Sangat lemah (hanya remang-remang)
            distance = 8; // Jarak pendek
            useShadow = false; // Shadow mati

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

// 5. LOAD SPRINGTRAP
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
      mixer = new THREE.AnimationMixer(model);
      const action = mixer.clipAction(gltf.animations[0]);
      action.play();
    }
  },
  undefined,
  (error) => console.error("Error loading Springtrap:", error)
);

// 6. CONTROLS & EVENTS
const controls = new PointerLockControls(camera, document.body);

// document.addEventListener('click', () => {
//     controls.lock();
//     if (listener.context.state === 'suspended') {
//         listener.context.resume();
//     }
//     if (bgmSound.buffer && !bgmSound.isPlaying) {
//         bgmSound.play();
//     }
// });

let moveForward = false,
  moveBackward = false,
  moveLeft = false,
  moveRight = false;
let moveUp = false,
  moveDown = false;

const onKeyDown = (e) => {
  // =================================================
  // 1. STATE: INTRO (Menu Awal)
  // =================================================
  if (gameState === "intro") {
    if (e.code === "Digit1") {
      // START GAME (Free Roam)
      console.log("START GAME: Free Roam (60 FPS)");
      gameState = "freeroam";
      fpsLimit = 60;
      frameInterval = 1 / fpsLimit;
      flashlight.intensity = 150;

      if (introInstruction) introInstruction.style.display = "none";
      glitchPass.enabled = false; // Matikan glitch intro

      controls.lock(); // Lock Mouse

      if (listener.context.state === "suspended") listener.context.resume();
      if (bgmSound.buffer && !bgmSound.isPlaying) bgmSound.play();
    } else if (e.code === "Digit2") {
      // START CINEMATIC
      console.log("START CINEMATIC");
      currentCinematicScene = 1;
      gameState = "cinematic";
      if (introInstruction) introInstruction.style.display = "none";
      glitchPass.enabled = true;
      setupCinematic(camera, currentCinematicScene);
    }
    return; // Stop disini agar logic bawah tidak jalan saat Intro
  }

  // =================================================
  // 2. GLOBAL SHORTCUTS (Bisa ditekan kapan saja)
  // =================================================

  // --- TOMBOL 'C': TOGGLE MODE CCTV ---
  if (e.code === "KeyC") {
    if (gameState === "cctv") {
      // KELUAR DARI CCTV -> KEMBALI KE BADAN PLAYER
      console.log("Exiting CCTV System...");
      gameState = "freeroam";

      controls.lock(); // Kunci mouse lagi
      glitchPass.enabled = false; // Matikan efek glitch
      camera.setFocalLength(24); // Reset lensa mata manusia

      // Note: Posisi kamera akan otomatis lanjut dari posisi terakhir controls
      // karena PointerLockControls menyimpan state posisinya.
    } else if (gameState === "freeroam") {
      // MASUK KE CCTV
      console.log("Accessing CCTV System...");
      switchCCTV(0); // Buka kamera pertama
    }
    return;
  }

  // --- TOMBOL 'P': DEBUG CAMERA POSITION ---
  if (e.code === "KeyP") {
    const pos = camera.position;
    const rot = camera.rotation;
    const dir = new THREE.Vector3();
    camera.getWorldDirection(dir);
    const target = new THREE.Vector3().copy(pos).add(dir.multiplyScalar(10));

    console.group("📸 CAMERA DEBUG INFO");
    console.log(`POS      : new THREE.Vector3(${pos.x.toFixed(2)}, ${pos.y.toFixed(2)}, ${pos.z.toFixed(2)})`);
    console.log(`LOOK AT  : new THREE.Vector3(${target.x.toFixed(2)}, ${target.y.toFixed(2)}, ${target.z.toFixed(2)})`);
    console.log("--------------------------------------------------");
    console.groupEnd();
    return;
  }

  // =================================================
  // 3. STATE: CCTV MODE
  // =================================================
  if (gameState === "cctv") {
    switch (e.code) {
      case "Digit1":
        switchCCTV(0);
        break;
      case "Digit2":
        switchCCTV(1);
        break;
      case "Digit3":
        switchCCTV(2);
        break;
      case "Digit4":
        switchCCTV(3);
        break;
      case "Digit5":
        switchCCTV(4);
        break;
      case "Tab":
        e.preventDefault();
        break; // Cegah ganti lensa saat di CCTV
    }
  }

  // =================================================
  // 4. STATE: FREE ROAM (Gameplay)
  // =================================================
  if (gameState === "freeroam") {
    switch (e.code) {
      // --- MOVEMENT ---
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

      // --- ALAT ---
      case "KeyF": // Flashlight
        flashlight.intensity = flashlight.intensity > 0 ? 0 : 150;
        break;

      case "KeyG": // Toggle Glitch Manual
        glitchPass.enabled = !glitchPass.enabled;
        break;

      case "Tab": // Ganti Lensa (Zoom Mata)
        e.preventDefault();
        currentFocalIndex = (currentFocalIndex + 1) % focalLengths.length;
        const newFocal = focalLengths[currentFocalIndex];
        camera.setFocalLength(newFocal);
        console.log(`Lensa Player: ${newFocal}mm`);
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
bloomPass.strength = 0.0; // Bloom dimatikan (sesuai request terakhir, atau naikkan jika perlu)
bloomPass.radius = 0.0;

const glitchPass = new GlitchPass();
glitchPass.enabled = true;

const outputPass = new OutputPass();

const composer = new EffectComposer(renderer);

composer.addPass(renderScene);
composer.addPass(bloomPass);
composer.addPass(glitchPass);
composer.addPass(outputPass);

function switchCCTV(index) {
  // Cek apakah index valid (ada di dalam array)
  if (index >= 0 && index < cctvCameras.length) {
    // 1. Set State & Matikan Kontrol Gerak
    gameState = "cctv";
    controls.unlock(); // Lepas mouse agar kursor muncul (opsional) atau biarkan lock

    // 2. Ambil data kamera
    const camData = cctvCameras[index];
    currentCCTVIndex = index;

    // 3. Pindahkan Kamera
    camera.position.copy(camData.pos);
    camera.lookAt(camData.lookAt);
    camera.setFocalLength(camData.fov); // Opsional: atur zoom per kamera

    // 4. Efek Visual (Glitch ala FNAF saat ganti kamera)
    glitchPass.enabled = true;
    glitchPass.goWild = true; // Efek rusak parah sebentar

    // Matikan efek glitch parah setelah 200ms
    setTimeout(() => {
      glitchPass.goWild = false;
      // Jika ingin glitch halus tetap nyala:
      // glitchPass.enabled = true;
    }, 200);

    console.log(`Switched to ${camData.id}: ${camData.label}`);
  }
}

// 8. ANIMATION LOOP (24 FPS + STATE LOGIC)
function animate() {
  requestAnimationFrame(animate);

  // 1. Akumulasi Waktu (Throttle FPS)
  const delta = clock.getDelta();
  renderDelta += delta;

  // 2. Update Background (Animasi Springtrap & Bintang selalu jalan)
  if (mixer) mixer.update(delta);

  if (rotatingStars.length > 0) {
    rotatingStars.forEach((star) => {
      star.rotation.y += star.userData.rotationSpeed;
    });
  }

  // 3. Logika Berdasarkan State
  if (gameState === "intro") {
    // KUNCI KAMERA DI POSISI MEJA
    camera.position.copy(INTRO_CAM_POS);
    camera.lookAt(INTRO_CAM_LOOK);

    // Pastikan mouse tidak menggerakkan kamera (jika pointer belum lock)
    // (PointerLockControls otomatis non-aktif jika tidak di-lock, jadi aman)
  } else if (gameState === "freeroam") {
    // LOGIKA FISIKA & PERGERAKAN HANYA DISINI
    if (controls.isLocked === true) {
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
    playCinematic(camera, currentCinematicScene, delta);
  }

  // 4. Render Throttle (Hanya render jika sudah waktunya frame baru / 24fps)
  if (renderDelta > frameInterval) {
    composer.render();
    renderDelta %= frameInterval; // Reset timer sisa
  }
}

// 9. RESIZE HANDLING
window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setSize(window.innerWidth, window.innerHeight);
});

// Mulai Loop
animate();
