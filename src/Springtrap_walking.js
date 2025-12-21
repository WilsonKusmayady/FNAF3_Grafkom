import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

// --- STATE INTERNAL ---
let container = null;
let mixer = null;
let isMoving = false;
let bodyMesh = null; // Referensi ke Object_8 asli

// Konfigurasi Springtrap
const CONFIG = {
  path: "../assets/models/springtrap_spesial.glb",
  scale: 1.75,
  startPos: new THREE.Vector3(-10, 0, -26.41),
  targetPos: new THREE.Vector3(11.46, 0, -23.6),
  walkSpeed: 0.8,
  animSpeed: 0.2,
  stopDistance: 0.1,
};

// --- GETTERS ---
export function getWalkingModel() { return container; }
export function getBodyMesh() { return bodyMesh; } 

// --- [BARU] FUNGSI GETTER POSISI ---
// Agar Cinematics.js bisa tahu posisi Springtrap secara realtime
export function getSpringtrapPosition() {
  if (container) return container.position.clone();
  return new THREE.Vector3(0, 0, 0); // Fallback
}

export function loadSpringtrap(scene) {
  const loader = new GLTFLoader();
  loader.load(
    CONFIG.path,
    (gltf) => {
      const model = gltf.scene;
      container = new THREE.Group();
      container.add(model);
      container.scale.set(CONFIG.scale, CONFIG.scale, CONFIG.scale);
      container.position.copy(CONFIG.startPos);

      model.position.set(0, 0, 0);
      model.rotation.set(0, Math.PI, 0);
      
      // -----------------------------------------------------------
      // [LOGIKA BARU] SIAPKAN OBJECT_8 SEBAGAI COLLISION
      // -----------------------------------------------------------
      model.traverse((child) => {
        if (child.isMesh) {
            child.castShadow = true;
            child.receiveShadow = true;
            
            // Simpan material asli dulu (Penting untuk toggle debug)
            if(child.material) {
                child.userData.originalMaterial = child.material.clone();
            }

            // Cek apakah ini BODY UTAMA (Object_8)
            if (child.name === "Object_8") {
                bodyMesh = child; // Simpan referensi
                
                // Siapkan Material Debug (Wireframe Merah) mirip Map
                child.userData.debugMaterial = new THREE.MeshBasicMaterial({ 
                    color: 0xff0000, 
                    wireframe: true,
                    transparent: true,
                    opacity: 0.5
                });
                
                console.log("Springtrap Walking: Object_8 Found & Prepared for Collision.");
            }
        }
      });
      // -----------------------------------------------------------

      scene.add(container);

      if (gltf.animations && gltf.animations.length > 0) {
        mixer = new THREE.AnimationMixer(model);
        const action = mixer.clipAction(gltf.animations[16]);
        action.timeScale = CONFIG.animSpeed;
        action.play();
      }
      container.visible = true;
    },
    undefined,
    (error) => console.error(error)
  );
}

export function startSpringtrapSequence() {
  if (container) {
    console.log("Springtrap: START WALKING!");
    container.position.copy(CONFIG.startPos);
    container.visible = true;
    isMoving = true;
  }
}

export function updateSpringtrap(delta) {
  if (mixer) mixer.update(delta);

  if (container && isMoving) {
    const currentPos = container.position;
    const target = CONFIG.targetPos;
    const distance = currentPos.distanceTo(target);

    if (distance > CONFIG.stopDistance) {
      const direction = new THREE.Vector3().subVectors(target, currentPos).normalize();
      container.lookAt(target.x, currentPos.y, target.z);
      container.position.add(direction.multiplyScalar(CONFIG.walkSpeed * delta));
    } else {
      container.position.copy(CONFIG.startPos); // Opsional: Loop balik
      // isMoving = false; // Atau stop
    }
  }
}

export function setSpringtrapVisible(isVisible) {
  if (container) container.visible = isVisible;
}
