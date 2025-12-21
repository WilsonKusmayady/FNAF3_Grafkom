import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { PointerLockControls } from 'three/examples/jsm/controls/PointerLockControls.js';

// Import Post-Processing
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { GlitchPass } from 'three/examples/jsm/postprocessing/GlitchPass.js'; // Efek Kamera Rusak FNAF

// 1. Scene Setup
let mixer;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x000000); // Black
scene.fog = new THREE.FogExp2(0x000000, 0.025); // Dark fog

const camera = new THREE.PerspectiveCamera(10, window.innerWidth / window.innerHeight, 0.1, 1000);
// Camera Reset
camera.position.set(6.52, 5, 3); 

// Flashlight Setup
// SpotLight(color, intensity, distance, angle, penumbra, decay)
// angle: Kerucut cahaya (semakin kecil, semakin sempit)
// penumbra: Kehalusan pinggiran cahaya
const flashlight = new THREE.SpotLight(0xffffff, 150, 40, Math.PI * 0.1, 0.25);
flashlight.castShadow = true;
// Flashlight target
// flashlight.target.position.set(0, 0, -1); 

// Attach to cam
camera.add(flashlight);
// camera.add(flashlight.target);
scene.add(flashlight.target);

// Add cam to scene
scene.add(camera); 
// --- AKHIR TAMBAHAN SENTER ---

const renderer = new THREE.WebGLRenderer({ antialias: false });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(1);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.8; // Darker tone
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.body.appendChild(renderer.domElement);

// 2. Lighting
// Ambient (Low)
const ambientLight = new THREE.AmbientLight(0x404040, 1.5);
scene.add(ambientLight);

// Lampu 1: Hijau kotor (CCTV / Mood)
// const greenLight = new THREE.PointLight(0x33ff33, 80, 25);
// greenLight.position.set(5, 4, 0); // (Posisi ini harus Anda cari nanti)
// greenLight.castShadow = true;
// scene.add(greenLight);

// Lampu 2: Merah darurat (Error / Bahaya)
// const redLight = new THREE.PointLight(0xff0000, 60, 20);
// redLight.position.set(0, 4, 5); // (Posisi ini juga harus Anda cari nanti)
// redLight.castShadow = true;
// scene.add(redLight);

// Ceiling Light
// PointLight(warna, intensitas, jarak, decay)
// Warna: 0xffaa00 (Kuning hangat ala lampu pijar lama)
// Intensitas: 50 - 100 (Harus tinggi karena kita pakai ToneMapping)
// Jarak: 10 - 20 meter
const ceilingLight = new THREE.PointLight(0xffaa00, 50, 20);

// Adjust position manually
ceilingLight.position.set(0, 4.5, 0); 

ceilingLight.castShadow = false; // Cast shadow
ceilingLight.shadow.bias = -0.0001; // Reduce artifact

scene.add(ceilingLight);

// Hemi Light
// HemisphereLight(warnaLangit, warnaTanah, intensitas)
// Warna: Abu-abu gelap (0x222222) supaya tetap seram, tapi detail atap terlihat.
// Intensitas: 0.2 (Jangan terlalu terang, nanti horornya hilang)
const hemiLight = new THREE.HemisphereLight(0xffffff, 0x080820, 0.05);
scene.add(hemiLight);

// Audio BGM

// 1. Listener
const listener = new THREE.AudioListener();
camera.add(listener);

// 2. Global Audio
const bgmSound = new THREE.Audio(listener);

// 3. Load Audio
const audioLoader = new THREE.AudioLoader();
audioLoader.load(
    '../assets/sound/bgm/ambience_3.mp3', // File path
    function(buffer) {
        bgmSound.setBuffer(buffer);
        bgmSound.setLoop(true);   // Loop
        bgmSound.setVolume(0.5);  // Volume
        
        // bgmSound.play(); // <-- Don't play here (browser policy)
    },
    // onProgress (opsional)
    function (xhr) {
        console.log((xhr.loaded / xhr.total * 100) + '% loaded audio');
    },
    // onError (opsional)
    function (err) {
        console.log('Error loading audio:', err);
    }
);

// 3. Load Map
const loader = new GLTFLoader();
loader.load(
    // '../assets/models/fnaf_3_map.glb', // File
    '../assets/models/non_fix_test.glb', // <-- NAMA FILE BARU

    (gltf) => {
        const map = gltf.scene;
        
        // Reset transform
        map.scale.set(1, 1, 1);
        map.position.set(0, 0, 0);

        // Fix texture & shadow
        map.traverse((child) => {
            if (child.isMesh) {
                child.castShadow = true;
                child.receiveShadow = true;
        // Fix reflections
                if (child.material) {
                    // 1. ROUGHNESS (Kekasaran)
                    // 0.0 = Licin banget (kayak kaca/keramik basah) -> Memantulkan cahaya tajam
                    // 1.0 = Kasar banget (kayak tembok semen/kain) -> Cahaya menyebar rata
                    // Ubah jadi 0.8 - 1.0 agar tembok terlihat tua dan kusam
                    child.material.roughness = 1.0; 

                    // 2. METALNESS (Logam)
                    // Jika tembok dianggap metal, dia akan memantulkan cahaya lebih keras.
                    // Set ke 0 (Bukan logam) atau angka kecil.
                    child.material.metalness = 0.0;

                    // Update mat
                    child.material.needsUpdate = true;
                }
                // --- AKHIR PERBAIKAN ---
            }
        });

        scene.add(map);
        
        const loadingScreen = document.getElementById('loading');
        if (loadingScreen) loadingScreen.style.display = 'none';
        console.log("FNAF 3 Map Loaded!");
    },
    (xhr) => {
        console.log((xhr.loaded / xhr.total * 100) + '% loaded');
    },
    (error) => {
        console.error('Error loading FNAF map:', error);
    }
);

// Load Springtrap
loader.load(
    '../assets/models/springtrap_animated.glb', 
    (gltf) => {
        const model = gltf.scene;

        // 1. Container
        const container = new THREE.Group();
        container.add(model);

        // 2. Container Transform
        container.scale.set(3.5, 3.5, 3.5); 
        container.position.set(5.5, 3, 0); 

        // Optional rotation
        // container.rotation.y = Math.PI; 

        // 3. Reset Model Local
        model.position.set(0, 0, 0);
        model.scale.set(1, 1, 1);
        model.rotation.set(0, 0, 0);

        // 4. Add to Scene
        scene.add(container);

        // 5. Shadow & Mat
        model.traverse((child) => {
            if (child.isMesh) {
                child.castShadow = true;
                child.receiveShadow = true;
                // Rough texture
                if(child.material) {
                    child.material.roughness = 0.8;
                    child.material.metalness = 0.1;
                }
            }
        });

        // 6. Animation
        if (gltf.animations && gltf.animations.length > 0) {
            mixer = new THREE.AnimationMixer(model); // Mixer on model

            // Debug anims
            console.log("Daftar Animasi Springtrap:", gltf.animations);

            // Change anim index here
            const action = mixer.clipAction(gltf.animations[0]); 
            
            action.play(); 
        }
    },
    undefined,
    (error) => console.error('Error loading Springtrap:', error)
);

// 4. CONTROLS (FPS) - Tidak ada perubahan
const controls = new PointerLockControls(camera, document.body);
document.addEventListener('click', () => {
    controls.lock()

    // --- TAMBAHAN UNTUK AUDIO ---
    // Cek apakah Audio Context dalam keadaan "Suspended" (Tertidur)?
    if (listener.context.state === 'suspended') {
        listener.context.resume(); // Bangunkan Audio Engine
    }

    // Cek apakah lagunya sudah diload tapi belum main?
    if (bgmSound.buffer && !bgmSound.isPlaying) {
        bgmSound.play(); // PUTAR MUSIKNYA SEKARANG
    }
});
// ... (Kode WASD tetap sama persis seperti sebelumnya) ...
let moveForward = false, moveBackward = false, moveLeft = false, moveRight = false;
let moveUp = false, moveDown = false;
const onKeyDown = (e) => {
    switch (e.code) {
        case 'KeyW': moveForward = true; break;
        case 'KeyA': moveLeft = true; break;
        case 'KeyS': moveBackward = true; break;
        case 'KeyD': moveRight = true; break;
        case 'Space': moveUp = true; break; 
        case 'ShiftLeft': moveDown = true; break;
    }
};
const onKeyUp = (e) => {
    switch (e.code) {
        case 'KeyW': moveForward = false; break;
        case 'KeyA': moveLeft = false; break;
        case 'KeyS': moveBackward = false; break;
        case 'KeyD': moveRight = false; break;
        case 'Space': moveUp = false; break;
        case 'ShiftLeft': moveDown = false; break;
    }
};
document.addEventListener('keydown', onKeyDown);
document.addEventListener('keyup', onKeyUp);
const velocity = new THREE.Vector3();
const direction = new THREE.Vector3();

// --- TAMBAHAN HELPER SENTER ---
const flashlightTargetPos = new THREE.Vector3();
const cameraWorldPos = new THREE.Vector3();
const cameraWorldDir = new THREE.Vector3();
// --- AKHIR TAMBAHAN ---

// 5. POST-PROCESSING (Bloom + Glitch)
const renderScene = new RenderPass(scene, camera);

// Bloom: Untuk mata animatronik & lampu error
// 1.0, 0.4, 0.5
const bloomPass = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.01, 0.04, 0.05);
// bloomPass.threshold = 0;
// bloomPass.strength = 0.2; 
// bloomPass.radius = 0.5;
// default 0.1, 0.2, 0.3

// Glitch: Efek kamera rusak
const glitchPass = new GlitchPass();
glitchPass.enabled = false; // Kita matikan dulu, nyalakan saat cutscene

const outputPass = new OutputPass();

const composer = new EffectComposer(renderer);
composer.addPass(renderScene);
composer.addPass(bloomPass);
composer.addPass(glitchPass); // Tambahkan GlitchPass
composer.addPass(outputPass);

// 6. ANIMATION LOOP
let prevTime = performance.now();
const fpsLimit = 45; // Ubah ke 60 jika 30 terasa terlalu patah
const interval = 1000 / fpsLimit;
let lastTimeFPS = 0;
function animate(currentTime) {
    requestAnimationFrame(animate);
    // --- LOGIKA PEMBATAS FPS ---
    // Pastikan currentTime ada (untuk safety browser lama)
    if (!currentTime) currentTime = performance.now();
    // Hitung selisih waktu
    const deltaFPS = currentTime - lastTimeFPS;

    // Jika belum waktunya render (belum sampai interval), STOP di sini.
    // GPU istirahat, Laptop dingin.
    if (deltaFPS < interval) return;

    // Update waktu terakhir (dikurangi sisa bagi agar timing akurat)
    lastTimeFPS = currentTime - (deltaFPS % interval);
    // ---------------------------
    const time = performance.now();
    const delta = (time - prevTime) / 1000; 

    if (mixer) {
        mixer.update(delta);
    }
    // --- PERBAIKAN LOGIKA SENTER (BAGIAN 2) ---
    // 1. Dapatkan posisi kamera di dunia
    camera.getWorldPosition(cameraWorldPos);
    // 2. Dapatkan arah pandangan kamera di dunia (termasuk atas/bawah)
    camera.getWorldDirection(cameraWorldDir);

    // 3. Hitung posisi baru untuk target: (Posisi Kamera) + (Arah Pandangan * 10 unit)
    flashlightTargetPos.copy(cameraWorldPos).add(cameraWorldDir.multiplyScalar(10));

    // 4. Update posisi target senter
    flashlight.target.position.copy(flashlightTargetPos);
    // --- AKHIR PERBAIKAN ---

    if (controls.isLocked === true) {
        velocity.x -= velocity.x * 10.0 * delta;
        velocity.z -= velocity.z * 10.0 * delta;
        velocity.y -= velocity.y * 10.0 * delta; // TAMBAHAN: Damping vertikal
        direction.z = Number(moveForward) - Number(moveBackward);
        direction.x = Number(moveRight) - Number(moveLeft);
        direction.normalize();

        const directionY = Number(moveUp) - Number(moveDown);

        const speed = 50.0; // Kecepatan jalan dikurangi, FNAF lorongnya sempit
        if (moveForward || moveBackward) velocity.z -= direction.z * speed * delta;
        if (moveLeft || moveRight) velocity.x -= direction.x * speed * delta;

        if (moveUp || moveDown) {
            velocity.y += directionY * speed * delta;
        }

        controls.moveRight(-velocity.x * delta);
        controls.moveForward(-velocity.z * delta);
        camera.position.y += velocity.y * delta;
    }
    prevTime = time;
    composer.render(); 
}
animate(0);

// 7. HELPER & RESIZE
window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    composer.setSize(window.innerWidth, window.innerHeight);
});

// DEBUG KOORDINAT (MASIH SANGAT PENTING!)
window.addEventListener('keydown', (event) => {
    if (event.code === 'KeyP') {
        console.log(`POSISI KAMERA: 
        x: ${camera.position.x.toFixed(2)}, 
        y: ${camera.position.y.toFixed(2)}, 
        z: ${camera.position.z.toFixed(2)}`);
    }
    // Debug untuk GlitchPass (Tekan G)
    if (event.code === 'KeyG') {
        glitchPass.enabled = !glitchPass.enabled;
        console.log("Glitch Pass Toggled:", glitchPass.enabled);
    }
    // --- TAMBAHAN SENTER (BAGIAN 3) ---
    // Toggle senter (Nyala/Mati) dengan tombol 'F'
    if (event.code === 'KeyF') {
        flashlight.visible = !flashlight.visible;
        console.log("Senter Nyala:", flashlight.visible);
    }
    // --- AKHIR TAMBAHAN SENTER ---
});