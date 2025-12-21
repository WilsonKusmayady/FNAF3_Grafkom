import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

// --- STATE INTERNAL ---
let container = null;
let mixer = null;
let isMoving = true;

// Konfigurasi Springtrap
const CONFIG = {
    path: '../assets/models/springtrap_spesial.glb', // Pastikan path sesuai
    scale: 1.75,
    startPos: new THREE.Vector3(-10, 0, -26.41),
    targetPos: new THREE.Vector3(11.46, 0, -23.60), // Target tujuan Anda
    walkSpeed: 0.8,    // Kecepatan fisik (meter per detik)
    animSpeed: 0.2,    // Kecepatan animasi (timeScale)
    stopDistance: 0.1  // Jarak toleransi berhenti
};

// --- FUNGSI LOAD ---
export function loadSpringtrap(scene) {
    const loader = new GLTFLoader();

    loader.load(CONFIG.path, (gltf) => {
        const model = gltf.scene;

        // 1. Setup Container
        container = new THREE.Group();
        container.add(model);
        container.scale.set(CONFIG.scale, CONFIG.scale, CONFIG.scale);
        container.position.copy(CONFIG.startPos);

        // 2. Reset Rotasi Model Internal
        model.position.set(0, 0, 0);
        model.rotation.set(0, Math.PI, 0); // Reset rotasi internal agar lookAt akurat

        scene.add(container);

        // 3. Setup Material & Shadow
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

        // 4. Setup Animasi
        if (gltf.animations && gltf.animations.length > 0) {
            mixer = new THREE.AnimationMixer(model);
            // Animasi Walk (Index 16 sesuai kode Anda)
            const action = mixer.clipAction(gltf.animations[16]);
            action.timeScale = CONFIG.animSpeed; 
            action.play();
        }

        console.log("Springtrap Module Loaded & Walking to Target.");

    }, undefined, (error) => console.error('Error loading Springtrap:', error));
}

// --- FUNGSI UPDATE (Panggil ini di animate loop) ---
// --- FUNGSI UPDATE ---
export function updateSpringtrap(delta) {
    // 1. Update Mixer Animasi
    if (mixer) mixer.update(delta);

    // 2. Logika Pergerakan Fisik
    if (container && isMoving) {
        const currentPos = container.position;
        const target = CONFIG.targetPos;
        
        // Hitung jarak
        const distance = currentPos.distanceTo(target);

        // Jika belum sampai (jarak > 0.1)
        if (distance > CONFIG.stopDistance) {
            // A. Hitung Arah
            const direction = new THREE.Vector3().subVectors(target, currentPos).normalize();

            // B. Putar badan ke arah target
            container.lookAt(target.x, currentPos.y, target.z);

            // C. Geser Posisi
            container.position.add(direction.multiplyScalar(CONFIG.walkSpeed * delta));
        } 
        
        // [MODIFIKASI DEBUGGING: LOOPING]
        else {
            console.log("Looping: Teleport back to start...");
            
            // Bukannya stop (isMoving = false), kita reset posisinya ke awal
            container.position.copy(CONFIG.startPos);
            
            // isMoving tetap TRUE, jadi dia akan langsung jalan lagi
        }
    }
}