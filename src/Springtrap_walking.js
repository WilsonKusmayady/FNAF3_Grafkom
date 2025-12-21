import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

// --- STATE INTERNAL ---
let container = null;
let mixer = null;
let isMoving = false; // [UBAH] Default False (Diam dulu)

// Konfigurasi Springtrap
const CONFIG = {
    path: '../assets/models/springtrap_spesial.glb', 
    scale: 1.75,
    startPos: new THREE.Vector3(-10, 0, -26.41),
    targetPos: new THREE.Vector3(11.46, 0, -23.60), 
    walkSpeed: 0.8,    
    animSpeed: 0.2,    
    stopDistance: 0.1  
};

// ... (Fungsi loadSpringtrap SAMA SEPERTI SEBELUMNYA) ...
export function loadSpringtrap(scene) {
    // ... (Isi loader sama, tidak ada perubahan) ...
    const loader = new GLTFLoader();
    loader.load(CONFIG.path, (gltf) => {
        // ... setup model, material, shadow ...
        const model = gltf.scene;
        container = new THREE.Group();
        container.add(model);
        container.scale.set(CONFIG.scale, CONFIG.scale, CONFIG.scale);
        container.position.copy(CONFIG.startPos); // Posisi awal

        model.position.set(0, 0, 0);
        model.rotation.set(0, Math.PI, 0); 
        scene.add(container);

        // ... setup material ...
        model.traverse((child) => {
            if (child.isMesh) { child.castShadow = true; child.receiveShadow = true; }
        });

        // Setup Animasi
        if (gltf.animations && gltf.animations.length > 0) {
            mixer = new THREE.AnimationMixer(model);
            const action = mixer.clipAction(gltf.animations[16]);
            action.timeScale = CONFIG.animSpeed; 
            action.play();
        }
        
        // [TAMBAHAN] Pastikan di awal dia visible tapi diam
        container.visible = true; 

    }, undefined, (error) => console.error(error));
}

// --- [BARU] FUNGSI MEMULAI JALAN (Dipanggil saat Scene 7) ---
export function startSpringtrapSequence() {
    if (container) {
        console.log("Springtrap: START WALKING!");
        // 1. Reset ke posisi start
        container.position.copy(CONFIG.startPos);
        // 2. Pastikan terlihat
        container.visible = true;
        // 3. Mulai bergerak
        isMoving = true; 
    }
}

// --- FUNGSI UPDATE ---
export function updateSpringtrap(delta) {
    if (mixer) mixer.update(delta);

    // Hanya jalan jika isMoving = true
    if (container && isMoving) {
        const currentPos = container.position;
        const target = CONFIG.targetPos;
        const distance = currentPos.distanceTo(target);

        if (distance > CONFIG.stopDistance) {
            const direction = new THREE.Vector3().subVectors(target, currentPos).normalize();
            container.lookAt(target.x, currentPos.y, target.z);
            container.position.add(direction.multiplyScalar(CONFIG.walkSpeed * delta));
        } else {
            // Looping Debug
            // console.log("Looping...");
            // container.position.copy(CONFIG.startPos);
            
            // ATAU: Stop di tujuan (Uncomment jika ingin sekali jalan)
             isMoving = false; 
        }
    }
}

// Fungsi helper visibility
export function setSpringtrapVisible(isVisible) {
    if (container) container.visible = isVisible;
}