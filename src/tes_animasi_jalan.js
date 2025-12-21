import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { PointerLockControls } from 'three/examples/jsm/controls/PointerLockControls.js';

// Import Post-Processing
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { GlitchPass } from 'three/examples/jsm/postprocessing/GlitchPass.js';

// Import fungsi load dan update dari file baru
import { loadSpringtrap, updateSpringtrap, setSpringtrapVisible, startSpringtrapSequence } from './Springtrap_walking.js';
import { setupCinematic, playCinematic, triggerScene7, resetScene7Trigger } from './Cinematics.js';

// --- VARIABEL GLOBAL ---
const clock = new THREE.Clock(); // PENTING: Untuk menghitung waktu & fisika stabil
let springtrapMixer;
let springtrapModel = null;
const rotatingStars = [];

// [BARU] Variable untuk Scrap Baby
let scrapBabyMixer; 
let scrapBabyModel = null;

// --- [BARU] STATE & FPS SETTINGS ---
let gameState = 'intro'; // Mulai dari 'intro'
let currentCinematicScene = 0; // Tidak ada cinematic aktif
const introInstruction = document.getElementById('intro-instruction');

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
camera.setFocalLength(14);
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
    '../assets/sound/bgm/ambience_1.mp3', 
    function(buffer) {
        bgmSound.setBuffer(buffer);
        bgmSound.setLoop(true);   
        bgmSound.setVolume(0);  
    },
    undefined,
    (err) => console.log('Error loading audio:', err)
);

// SETUP AUDIO CINEMATIC (Henry Speech)
const cinematicSound = new THREE.Audio(listener); // Pakai listener yang sama dengan BGM

audioLoader.load(
    '../assets/sound/cinematic_audio/henry_speech_audio.mp3', // Pastikan path ini benar
    function(buffer) {
        cinematicSound.setBuffer(buffer);
        cinematicSound.setLoop(false); // Pidato jangan di-loop
        cinematicSound.setVolume(1.0); // Volume penuh agar terdengar jelas
    },
    undefined,
    (err) => console.log('Error loading cinematic audio:', err)
);

// 4. LOAD MAP FNAF 3
const loader = new GLTFLoader();
loader.load(
    '../assets/models/Axel_Request.glb', 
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
                    useShadow = true;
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
                    let intensity = 2;        // Kekuatan cahaya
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
    (error) => { console.error('Error loading FNAF map:', error); }
);

// 5. LOAD SPRINGTRAP
loader.load(
    '../assets/models/springtrap_animated.glb', 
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
                if(child.material) {
                    child.material.roughness = 0.8;
                    child.material.metalness = 0.1;
                }
            }
        });

        if (gltf.animations && gltf.animations.length > 0) {
            springtrapMixer = new THREE.AnimationMixer(model); 
            const action = springtrapMixer.clipAction(gltf.animations[0]); 
            // 0 idle animation, 1 active animation, 2 Kejang kejang, 3 shutdown, 4 Mati Static, 5 Hidup static, 6 Kejang kejang 2, 8 Jump scare?, 9 Shutdown animation final
            // Kalau pakai animation 9 ubah container scale nya menjadi 1.5-2.5 dan position set disesuaikan
            action.play(); 
        }
    },
    undefined,
    (error) => console.error('Error loading Springtrap:', error)
);

loadSpringtrap(scene);

// 6. [BARU] LOAD SCRAP BABY
// loader.load(
//     '../assets/models/scrap_baby.glb', 
//     (gltf) => {
//         const model = gltf.scene;
//         scrapBabyModel = model;

//         // [BARU] LOGIKA RESET PIVOT KE TENGAH
//         // 1. Hitung kotak pembungkus (Bounding Box) model
//         const box = new THREE.Box3().setFromObject(model);
//         const center = box.getCenter(new THREE.Vector3());

//         // 2. Geser model berlawanan arah dari pusatnya supaya jadi di (0,0,0)
//         model.position.sub(center); 

//         // 3. Masukkan ke Container
//         const container = new THREE.Group();
//         container.add(model);

//         // --- KONFIGURASI POSISI & ROTASI ---
//         container.scale.set(2.0, 2.0, 2.0); 
//         // container.position.set(-0.55, -1.0, -26.0); 
//         container.position.set(-9.15, -1.0, -23.65);

//         // Sekarang aman untuk diputar, dia akan berputar di tempat (tidak mengayun)
//         container.rotation.y = Math.PI; // Menghadap Depan
//         // atau
//         // container.rotation.y = -Math.PI / 2; // Menghadap Samping

//         scene.add(container);

//         // [DEBUG] BANTUAN VISUAL (Hapus jika sudah ketemu)
//         // Ini akan memunculkan kotak merah di sekitar model, jadi kelihatan dia ada di mana
//         const helper = new THREE.BoxHelper(container, 0xff0000);
//         scene.add(helper);

//         // Setup Animasi (Jika modelnya punya animasi)
//         if (gltf.animations && gltf.animations.length > 0) {
//             scrapBabyMixer = new THREE.AnimationMixer(model);
            
//             // Mainkan animasi pertama (biasanya Idle/Walk)
//             const action = scrapBabyMixer.clipAction(gltf.animations[3]);
//             action.play();
            
//             console.log("Scrap Baby Animation Loaded");
//         }
        
//         console.log("Scrap Baby Loaded Successfully");
        
//     },
// );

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

let moveForward = false, moveBackward = false, moveLeft = false, moveRight = false;
let moveUp = false, moveDown = false;

// --- FITUR RESUME (KLIK UNTUK BALIK KE GAME) ---
document.addEventListener('click', () => {
    // Hanya kunci mouse jika kita memang sedang di mode freeroam
    if (gameState === 'freeroam') {
        controls.lock(); 
        
        // Opsional: Pastikan audio nyala lagi jika sempat mati
        if (listener.context.state === 'suspended') {
            listener.context.resume();
        }
    }
});

const onKeyDown = (e) => {
    // --- 1. LOGIKA SAAT INTRO SCENE ---
    if (gameState === 'intro') {
        if (e.code === 'Digit1') { // Tombol Angka 1
            console.log("START GAME: Free Roam (60 FPS)");
            gameState = 'freeroam';
            
            // 1. UBAH FPS KE 60 (Agar gameplay lancar)
            fpsLimit = 60;
            frameInterval = 1 / fpsLimit;

            // 2. NYALAKAN SENTER (Agar bisa melihat jalan)
            flashlight.intensity = 150;

            // 3. Matikan UI & Glitch
            if (introInstruction) introInstruction.style.display = 'none';
            glitchPass.enabled = false; 
            
            // 4. Lock Mouse & Audio
            controls.lock();
            if (listener.context.state === 'suspended') listener.context.resume();
            if (bgmSound.buffer && !bgmSound.isPlaying) bgmSound.play();
        }
        else if (e.code === 'Digit2') { 
            // Cegah tombol ditekan double jika transisi sedang berjalan
            if (gameState === 'cinematic') return;

            console.log("TRANSITION START: Glitch & Audio");

            // 1. HILANGKAN UI
            if (introInstruction) introInstruction.style.display = 'none';

            // 2. NYALAKAN GLITCH (Sebagai Transisi)
            glitchPass.enabled = true; 

            // 3. AUDIO START (Langsung mainkan audio Henry)
            // Matikan BGM dulu
            if (bgmSound.isPlaying) {
                bgmSound.pause(); 
            }
            // Mainkan suara (Intro telepon 1 detik akan terdengar pas glitch)
            if (cinematicSound.buffer && !cinematicSound.isPlaying) {
                cinematicSound.play();
            }

            // 4. DELAY 1 DETIK (1000ms) SEBELUM PINDAH KAMERA
            setTimeout(() => {
                console.log("TRANSITION END: Entering Scene 1");
                
                // A. Matikan Glitch (Agar cinematic bersih)
                glitchPass.enabled = false; 

                // B. Pindah State ke Cinematic
                gameState = 'cinematic';
                currentCinematicScene = 1; 

                // C. Setup Kamera Cinematic
                setupCinematic(camera, currentCinematicScene);

            }, 550); // <-- Angka 1000 ini adalah durasi delay (1 detik)
        }
        return; // Stop agar tombol lain (WASD) tidak jalan di intro
    }

    // --- 2. LOGIKA SAAT FREE ROAM (Gameplay) ---
    if (gameState === 'freeroam') {
        if (e.code === "KeyP") {
            // Debug
            const pos = camera.position;
            const dir = new THREE.Vector3();
            camera.getWorldDirection(dir);
            const target = new THREE.Vector3().copy(pos).add(dir.multiplyScalar(10));
            console.log(`pos: new THREE.Vector3(${pos.x.toFixed(2)}, ${pos.y.toFixed(2)}, ${pos.z.toFixed(2)})`);
            console.log(`lookAt: new THREE.Vector3(${target.x.toFixed(2)}, ${target.y.toFixed(2)}, ${target.z.toFixed(2)})`);
            return;
        }
        switch (e.code) {
            case 'KeyW': moveForward = true; break;
            case 'KeyA': moveLeft = true; break;
            case 'KeyS': moveBackward = true; break;
            case 'KeyD': moveRight = true; break;
            case 'Space': moveUp = true; break; 
            case 'ShiftLeft': moveDown = true; break;
            
            case 'KeyF':
                if (flashlight.intensity > 0) { flashlight.intensity = 0; } 
                else { flashlight.intensity = 150; }
                break;

            case 'KeyG':
                glitchPass.enabled = !glitchPass.enabled;
                break;

            // case 'KeyP':
            //     console.log(`POSISI: x:${camera.position.x.toFixed(2)}, y:${camera.position.y.toFixed(2)}, z:${camera.position.z.toFixed(2)}`);
            //     break;

            // --- [BARU] GANTI LENSA (FOV) DENGAN TAB ---
            case 'Tab':
                e.preventDefault(); // Mencegah Tab pindah fokus ke browser address bar
                
                // 1. Pindah ke index lensa berikutnya (Looping)
                currentFocalIndex = (currentFocalIndex + 1) % focalLengths.length;
                
                // 2. Ambil nilai mm baru
                const newFocalLength = focalLengths[currentFocalIndex];
                
                // 3. Terapkan ke kamera
                camera.setFocalLength(newFocalLength);
                
                // 4. Debugging (Cek console)
                console.log(`Lensa diganti ke: ${newFocalLength}mm`);
                break;
        }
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

// 8. ANIMATION LOOP (24 FPS + STATE LOGIC)
function animate() {
    requestAnimationFrame(animate);

    // 1. Akumulasi Waktu (Throttle FPS)
    const delta = clock.getDelta();
    renderDelta += delta;

    // 2. Update Background (Animasi Springtrap & Bintang selalu jalan)
    if (springtrapMixer) springtrapMixer.update(delta);
    updateSpringtrap(delta);

    // if (scrapBabyMixer) scrapBabyMixer.update(delta);
    
    if (rotatingStars.length > 0) {
        rotatingStars.forEach((star) => {
            star.rotation.y += star.userData.rotationSpeed; 
        });
    }

    // 3. Logika Berdasarkan State
    if (gameState === 'intro') {
        // KUNCI KAMERA DI POSISI MEJA
        camera.position.copy(INTRO_CAM_POS);
        camera.lookAt(INTRO_CAM_LOOK);
        
        // Pastikan mouse tidak menggerakkan kamera (jika pointer belum lock)
        // (PointerLockControls otomatis non-aktif jika tidak di-lock, jadi aman)
    }
    else if (gameState === 'freeroam') {
        setSpringtrapVisible(true);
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
    }

    else if (gameState === 'cinematic') {
        // 1. Jalankan Scene
        const isFinished = playCinematic(camera, currentCinematicScene, delta);
        
        // 2. [LOGIKA VISIBILITY]
        // Defaultnya sembunyikan Springtrap saat cinematic...
        // KECUALI jika ini adalah Scene 7!
        if (currentCinematicScene === 7) {
            setSpringtrapVisible(true); // Wajib terlihat di Scene 7
        } else {
            setSpringtrapVisible(false); // Sembunyi di scene lain (Intro, CCTV, dll)
        }

        // 3. [CEK TRIGGER SCENE 7]
        if (triggerScene7) {
            // Panggil fungsi Start di Springtrap.js
            startSpringtrapSequence(); 
            
            // Matikan trigger agar tidak dipanggil berkali-kali setiap frame
            resetScene7Trigger(); 
        }

        // 4. Logika Pindah Scene (Sama seperti sebelumnya)
        if (isFinished) {
            console.log(`Scene ${currentCinematicScene} Selesai.`);
            currentCinematicScene++; 
            const nextSceneExists = setupCinematic(camera, currentCinematicScene);
            if (!nextSceneExists) {
                console.log("=== SEMUA CINEMATIC SELESAI ===");
                // Opsional: Balik ke intro
                // gameState = 'intro';
            }
        }
    }

    // 4. Render Throttle (Hanya render jika sudah waktunya frame baru / 24fps)
    if (renderDelta > frameInterval) {
        composer.render(); 
        renderDelta %= frameInterval; // Reset timer sisa
    }
}

// 9. RESIZE HANDLING
window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    composer.setSize(window.innerWidth, window.innerHeight);
});

// Mulai Loop
animate();