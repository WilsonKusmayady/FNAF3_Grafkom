import * as THREE from "three";

let progress = 0;

// --- CONFIG SCENE ---
// --- KONFIGURASI SCENE ---

const SCENE_1 = {
  // 1. Titik Awal (Posisi dekat bintang)

  startPos: new THREE.Vector3(5.5, 4.0, -4.0),

  // 2. Titik Akhir (Posisi berhenti setelah mundur)

  // Gunakan tombol 'P' di game untuk mencari koordinat ini

  endPos: new THREE.Vector3(5.5, 4.0, 5.0),

  // 3. Titik Fokus (Melihat Bintang)

  lookAt: new THREE.Vector3(5.5, 4.0, -10.0),

  // 4. Durasi (Berapa detik gerakan dari A ke B?)

  duration: 20.0,

  // 5. Tilt (Miring)

  tilt: 0.2,
};

const SCENE_2 = {
  // HALLWAY WALK
  startPos: new THREE.Vector3(16.68, 0.81, -24.25),
  startLook: new THREE.Vector3(4.69, 1.27, -24.1),
  endPos: new THREE.Vector3(-9.59, 3.24, -23.79),
  endLook: new THREE.Vector3(-19.58, 3.31, -23.47),
  duration: 12.0,
  tilt: 0.0,
};

export function setupCinematic(camera, sceneNumber) {
  progress = 0;
  if (sceneNumber === 1) {
    console.log("Cinematics: Setup Springtrap");
    camera.position.copy(SCENE_1.startPos);
    camera.lookAt(SCENE_1.lookAt);
    camera.rotation.z = SCENE_1.tilt;
  } else if (sceneNumber === 2) {
    console.log("Cinematics: Setup Hallway");
    camera.position.copy(SCENE_2.startPos);
    camera.lookAt(SCENE_2.startLook);
    camera.rotation.z = SCENE_2.tilt;
  }
}

export function playCinematic(camera, sceneNumber, delta) {
  if (sceneNumber === 1) {
    // Springtrap
    if (progress < 1.0) {
      progress += delta / SCENE_1.duration;
      camera.position.lerpVectors(SCENE_1.startPos, SCENE_1.endPos, progress);
    }
  } else if (sceneNumber === 2) {
    // Hallway
    if (progress < 1.0) {
      progress += delta / SCENE_2.duration;
      const t = progress > 1 ? 1 : progress;
      const smoothT = t * t * (3 - 2 * t);
      camera.position.lerpVectors(SCENE_2.startPos, SCENE_2.endPos, smoothT);
      const currentLook = new THREE.Vector3().lerpVectors(SCENE_2.startLook, SCENE_2.endLook, smoothT);
      camera.lookAt(currentLook);
      const currentZoom = THREE.MathUtils.lerp(24, 60, smoothT);
      camera.setFocalLength(currentZoom);
    }
  }
}
