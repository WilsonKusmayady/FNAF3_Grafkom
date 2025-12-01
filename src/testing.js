import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { PointerLockControls } from 'three/examples/jsm/controls/PointerLockControls.js';

// Import Post-Processing
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { GlitchPass } from 'three/examples/jsm/postprocessing/GlitchPass.js';

// --- VARIABEL GLOBAL ---
let mixer;
let springtrapModel = null; // Untuk mengunci ukuran Springtrap
const rotatingStars = [];   // Hanya Bintang yang kita simpan

// 1. SETUP SCENE (FNAF MOOD)
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x000000); 
scene.fog = new THREE.FogExp2(0x000000, 0.025); 

const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 1000);
camera.position.set(6.52, 5, 3); 

// --- PERBAIKAN SENTER (FLASHLIGHT FIX) ---
// SpotLight(color, intensity, distance, angle, penumbra, decay)
const flashlight = new THREE.SpotLight(0xffffff, 150, 40, Math.PI * 0.1, 0.5);
flashlight.castShadow = true;

// A. Pindahkan posisi senter ke KANAN BAWAH (seperti dipegang tangan)
// X=0.3 (Kanan), Y=-0.2 (Bawah), Z=0 (Sejajar badan)
flashlight.position.set(0.3, -0.2, 0); 

// B. Atur Target Senter
// Targetnya kita taruh jauh di depan tengah layar (Z = -5)
flashlight.target.position.set(0, 0, -5);

// C. Tempelkan Keduanya ke Kamera
camera.add(flashlight);
camera.add(flashlight.target); // PENTING: Target harus ikut kamera!

scene.add(camera); 
// ------------------------------------------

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

// Cahaya Pengisi
const hemiLight = new THREE.HemisphereLight(0xffffff, 0x080820, 0.05);
scene.add(hemiLight);

// --- SETUP AUDIO BGM ---
const listener = new THREE.AudioListener();
camera.add(listener);

const bgmSound = new THREE.Audio(listener);
const audioLoader = new THREE.AudioLoader();
audioLoader.load(
    '../assets/sound/bgm/ambience_1.mp3', 
    function(buffer) {
        bgmSound.setBuffer(buffer);
        bgmSound.setLoop(true);   
        bgmSound.setVolume(0.5);  
    },
    undefined,
    function (err) {
        console.log('Error loading audio:', err);
    }
);

// 3. LOAD MAP FNAF 3 (MODIFIKASI: DENGAN LOGIKA LAMPU NORMAL)
const loader = new GLTFLoader();
loader.load(
    '../assets/models/non_fix.glb', 
    (gltf) => {
        const map = gltf.scene;
        map.scale.set(1, 1, 1);
        map.position.set(0, 0, 0);

        map.traverse((child) => {
            // 1. SETUP GLOBAL (Agar objek tidak hilang saat menoleh)
            if (child.isMesh || child.isLight) {
                child.frustumCulled = false; 
            }

            if (child.isMesh) {
                child.castShadow = true;
                child.receiveShadow = true;
                
                // Ambil nama dan ubah ke huruf kecil
                const name = child.name.toLowerCase();

                // --- KATEGORI 1: MATA ANIMATRONIK (Hanya Glow) ---
                // Menangani: chica_eyes, bunny_eyes, dll.
                if (name.includes('eyes')) {
                    console.log("Mata ditemukan: " + name);
                    if (child.material) {
                        child.material = child.material.clone(); // Clone agar unik
                        child.material.emissive = new THREE.Color(0xffffff); // PUTIH
                        child.material.emissiveIntensity = 10.0; // Sangat terang (Bloom effect)
                        child.material.toneMapped = false;
                        child.material.needsUpdate = true;
                    }
                }

                // --- KATEGORI 2: LAMPU PENERANG (Glow + Cahaya) ---
                // Menangani: spawn_lamp, red_lamp, normal_lamp
                else if (name.includes('lamp')) {
                    console.log("Lampu ditemukan: " + name);
                    
                    // A. Tentukan Warna Berdasarkan Nama
                    let lightColor = 0xffaa00; // Default: Kuning/Oranye (spawn_lamp/normal_lamp)
                    let intensity = 30;
                    let distance = 45;

                    if (name.includes('red')) {
                        lightColor = 0xff0000; // Merah
                        intensity = 50;        // Merah biasanya butuh lebih terang biar kelihatan
                        distance = 30;
                    }

                    // B. Buat Cahaya (PointLight)
                    // Karena Origin sudah diperbaiki di Blender, posisi cukup (0,0,0)
                    const light = new THREE.PointLight(lightColor, intensity, distance);
                    light.position.set(0, 0, 0); 
                    light.castShadow = true;
                    light.shadow.bias = -0.0001;
                    
                    child.add(light); // Tempelkan lampu ke Mesh

                    // C. Buat Fisik Bohlam Menyala (Emissive)
                    if (child.material) {
                        child.material = child.material.clone();
                        child.material.emissive = new THREE.Color(lightColor);
                        child.material.emissiveIntensity = 5.0; // Kekuatan Glow
                        child.material.toneMapped = false;
                        child.material.needsUpdate = true;
                    }
                }

                // --- CARA PAKAI: ---
                // 1. Di Blender, namai objek lampu dengan kata "spot" (misal: "spot_lamp_office")
                // 2. Masukkan blok if ini ke dalam map.traverse, sejajar dengan logika 'lamp' yang lain.

                else if (name.includes('spot')) { // <--- Trigger kata "spot"
                    console.log("🔦 Mengaktifkan Lampu Sorot (SpotLight) di: " + name);

                    // A. SETUP CAHAYA
                    // SpotLight(color, intensity, distance, angle, penumbra, decay)
                    const color = 0xffaa00; // Kuning Hangat
                    const intensity = 80;   // SpotLight butuh angka lebih besar dari PointLight
                    const distance = 20;    // Jarak jangkauan
                    const angle = Math.PI / 3; // Sudut lebar cahaya (sekitar 60 derajat)
                    const penumbra = 0.5;   // Kehalusan pinggiran cahaya (0=tajam, 1=kabur)

                    const spotLight = new THREE.SpotLight(color, intensity, distance, angle, penumbra, 1);
                    
                    spotLight.position.set(0, 0, 0); // Posisi di tengah mesh
                    spotLight.castShadow = true;
                    spotLight.shadow.bias = -0.0001;
                    
                    // PENTING: TARGET ARAH CAHAYA
                    // Kita bikin objek dummy agar lampu selalu sorot lurus ke bawah
                    const target = new THREE.Object3D();
                    target.position.set(0, -1, 0); // Target berada 1 meter di bawah lampu
                    child.add(target); // Masukkan target ke dalam grup lampu
                    
                    spotLight.target = target; // Kunci arah lampu ke target
                    
                    child.add(spotLight); // Tempelkan lampu ke mesh

                    // B. SETUP VISUAL BOHLAM (Agar tetap terlihat menyala)
                    if (child.material) {
                        child.material = child.material.clone();
                        child.material.emissive = new THREE.Color(color);
                        child.material.emissiveIntensity = 5.0; // Tetap kasih efek Bloom
                        child.material.toneMapped = false;
                        child.material.needsUpdate = true;
                    }
                }

                // --- KATEGORI 3: LOGIKA KHUSUS LAINNYA ---
                else if (name.includes('star_group')) {
                    rotatingStars.push(child);
                    child.userData.rotationSpeed = (Math.random() * 0.005) + 0.002;
                    if(child.material) child.material.emissive = new THREE.Color(0x222222);
                }
                
                // --- KATEGORI 4: MATERIAL DINDING/LANTAI (SISA) ---
                else {
                    if (child.material) {
                        child.material.roughness = 0.8;
                        child.material.metalness = 0.1;
                        child.material.needsUpdate = true;
                    }
                }
            }
        });

        scene.add(map);
        
        const loadingScreen = document.getElementById('loading');
        if (loadingScreen) loadingScreen.style.display = 'none';
        console.log("FNAF Map Loaded with Normal Lamps");
    },
    (xhr) => {
        console.log((xhr.loaded / xhr.total * 100) + '% loaded');
    },
    (error) => {
        console.error('Error loading FNAF map:', error);
    }
);

// 4. LOAD SPRINGTRAP (DENGAN CONTAINER FIX)
loader.load(
    '../assets/models/springtrap_animated.glb', 
    (gltf) => {
        const model = gltf.scene;
        springtrapModel = model; // Simpan global

        // Container Group
        const container = new THREE.Group();
        container.add(model);

        // Setting Ukuran & Posisi Container
        container.scale.set(3.5, 3.5, 3.5); 
        container.position.set(5.5, 3, 0); 

        // Reset Model Asli
        model.position.set(0, 0, 0);
        model.scale.set(1, 1, 1);
        model.rotation.set(0, 0, 0);

        scene.add(container);

        // Material Springtrap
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

        // Animasi Springtrap
        if (gltf.animations && gltf.animations.length > 0) {
            mixer = new THREE.AnimationMixer(model); 
            // Ganti angka [0] sesuai keinginan
            const action = mixer.clipAction(gltf.animations[0]); 
            action.play(); 
        }
    },
    undefined,
    (error) => console.error('Error loading Springtrap:', error)
);

// 5. CONTROLS & EVENTS
const controls = new PointerLockControls(camera, document.body);
document.addEventListener('click', () => {
    controls.lock()
    if (listener.context.state === 'suspended') {
        listener.context.resume(); 
    }
    if (bgmSound.buffer && !bgmSound.isPlaying) {
        bgmSound.play(); 
    }
});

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

// 6. POST-PROCESSING
const renderScene = new RenderPass(scene, camera);
const bloomPass = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 1.0, 0.4, 0.5);
bloomPass.threshold = 0.0;
bloomPass.strength = 0.0; 
bloomPass.radius = 0.0;

const glitchPass = new GlitchPass();
glitchPass.enabled = false; 

const outputPass = new OutputPass();

const composer = new EffectComposer(renderer);
composer.addPass(renderScene);
composer.addPass(bloomPass);
composer.addPass(glitchPass); 
composer.addPass(outputPass);

// 7. ANIMATION LOOP
let prevTime = performance.now();
const fpsLimit = 24; 
const interval = 1000 / fpsLimit;
let lastTimeFPS = 0;

function animate(currentTime) {
    requestAnimationFrame(animate);
    
    if (!currentTime) currentTime = performance.now();
    const deltaFPS = currentTime - lastTimeFPS;

    if (deltaFPS < interval) return;

    lastTimeFPS = currentTime - (deltaFPS % interval);
    const time = performance.now();
    const delta = (time - prevTime) / 1000; 

    // --- A. SPRINGTRAP LOCK ---
    if (mixer) {
        mixer.update(delta);
        if (springtrapModel) {
            springtrapModel.scale.set(1, 1, 1);
            springtrapModel.position.set(0, 0, 0);
        }
    }

    // --- B. ROTASI BINTANG ---
    if (rotatingStars.length > 0) {
        rotatingStars.forEach((star) => {
            star.rotation.y += star.userData.rotationSpeed; 
        });
    }

    // --- C. CONTROLS ---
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
    prevTime = time;
    composer.render(); 
}
animate(0);

// 8. WINDOW RESIZE & DEBUG
window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    composer.setSize(window.innerWidth, window.innerHeight);
});

window.addEventListener('keydown', (event) => {
    if (event.code === 'KeyP') {
        console.log(`POSISI KAMERA: 
        x: ${camera.position.x.toFixed(2)}, 
        y: ${camera.position.y.toFixed(2)}, 
        z: ${camera.position.z.toFixed(2)}`);
    }
    if (event.code === 'KeyG') {
        glitchPass.enabled = !glitchPass.enabled;
        console.log("Glitch Pass Toggled:", glitchPass.enabled);
    }
    if (event.code === 'KeyF') {
        flashlight.visible = !flashlight.visible;
        console.log("Senter Nyala:", flashlight.visible);
    }
});