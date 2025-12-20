import * as THREE from 'three';

// --- VARIABEL GLOBAL PROGRESS ---
let progress = 0; 
let isSceneFinished = false; 

// --- KONFIGURASI SCENE 1 (STAR SLIDE) ---
const SCENE_1 = {
    startPos: new THREE.Vector3(8.43, 5.87, -25.62), 
    endPos:   new THREE.Vector3(8.97, 5.87, -25.55), 
    lookAt:   new THREE.Vector3(-10.42, 3.03, -23.69),
    duration: 5.7, 
    tilt: 2.4, 
    focalLength: 12 
};

// --- KONFIGURASI SCENE 2 (HALLWAY WALK) ---
const SCENE_2 = {
    startPos:  new THREE.Vector3(16.68, 0.81, -24.25),
    startLook: new THREE.Vector3(4.69, 1.27, -24.1), // Titik lihat awal
    
    endPos:    new THREE.Vector3(-9.59, 3.24, -23.79),
    endLook:   new THREE.Vector3(-19.58, 3.31, -23.47), // Titik lihat akhir
    
    duration: 11.95,
    tilt: 0.0,
    focalLength: 24 // Saya set 24mm (wide) agar lorong terlihat panjang
};

const SCENE_3 = {
    // x:44.38, y:3.36, z:-12.46
    startPos: new THREE.Vector3(44.38, 3.36, -12.46),
    endPos:   new THREE.Vector3(44.38, 3.36, -16.46),
    // x:31.22, y:4.45, z:-27.49
    lookAt:   new THREE.Vector3(44.38, 3.36, -5.46),
    duration: 6.3,
    tilt: 0,
    focalLength: 12
}

const SCENE_ = {
    // x:33.33, y:6.75, z:-20.96
    startPos: new THREE.Vector3(33.33, 6.75, -20.96),
    endPos:   new THREE.Vector3(33.33, 3.75, -20.96),
    // x:31.22, y:4.45, z:-27.49
    lookAt:   new THREE.Vector3(31.22, 4.45, -27.49),
    duration: 6.3,
    tilt: 0.0,
    focalLength: 12
}

// --- FUNGSI SETUP ---
// Mengembalikan TRUE jika scene ditemukan, FALSE jika tidak ada (habis)
export function setupCinematic(camera, sceneNumber) {
    // Reset Progress
    progress = 0; 
    isSceneFinished = false;

    // --- SETUP SCENE 1 ---
    if (sceneNumber === 1) {
        console.log("Cinematics: Setup Scene 1 (Star Slide)");
        camera.position.copy(SCENE_1.startPos);
        camera.lookAt(SCENE_1.lookAt);
        camera.rotation.z = SCENE_1.tilt;
        if (camera.setFocalLength) camera.setFocalLength(SCENE_1.focalLength);
        return true; // Berhasil
    } 
    
    // --- SETUP SCENE 2 ---
    else if (sceneNumber === 2) {
        console.log("Cinematics: Setup Scene 2 (Hallway Walk)");
        camera.position.copy(SCENE_2.startPos);
        camera.lookAt(SCENE_2.startLook);
        camera.rotation.z = SCENE_2.tilt;
        if (camera.setFocalLength) camera.setFocalLength(SCENE_2.focalLength);
        return true; // Berhasil
    }

else if (sceneNumber === 3) {
        console.log("Cinematics: Setup Scene 3 (Manual Rotation)");

        // 1. Set Posisi Awal
        camera.position.copy(SCENE_3.startPos);

        // 2. [PERBAIKAN ALT] JANGAN PAKAI lookAt.
        // camera.lookAt(SCENE_3.lookAt); <-- Hapus atau komentar baris ini

        // Set rotasi manual agar menghadap ke belakang.
        // (x=0, y=180 derajat, z=0)
        camera.rotation.set(0, Math.PI, 0);

        // Set Lensa
        if (camera.setFocalLength) camera.setFocalLength(SCENE_3.focalLength);
        return true;
    }

    // --- JIKA SCENE TIDAK DITEMUKAN (Nomor 3, 4, dst belum dibuat) ---
    console.log(`Cinematics: Scene ${sceneNumber} tidak ditemukan. Movie Selesai.`);
    return false; // Gagal / Habis
}

// --- FUNGSI PLAY (LOOP) ---
// Return value: boolean (True = Scene Selesai, False = Scene Masih Jalan)
export function playCinematic(camera, sceneNumber, delta) {
    
    // --- LOGIKA SCENE 1 ---
    if (sceneNumber === 1) {
        if (progress < 1.0) {
            progress += delta / SCENE_1.duration;
            if (progress > 1.0) progress = 1.0;

            // Gerak Posisi
            camera.position.lerpVectors(SCENE_1.startPos, SCENE_1.endPos, progress);
        } else {
            return true; // Tandanya Scene 1 Selesai
        }
    }

    // --- LOGIKA SCENE 2 [BARU] ---
    else if (sceneNumber === 2) {
        if (progress < 1.0) {
            progress += delta / SCENE_2.duration;
            if (progress > 1.0) progress = 1.0;

            // 1. Interpolasi POSISI (Jalan)
            camera.position.lerpVectors(SCENE_2.startPos, SCENE_2.endPos, progress);

            // 2. Interpolasi PANDANGAN (Menoleh)
            // Kita hitung titik tengah antara startLook dan endLook
            const currentLook = new THREE.Vector3().lerpVectors(SCENE_2.startLook, SCENE_2.endLook, progress);
            camera.lookAt(currentLook);

        } else {
            return true; // Tandanya Scene 2 Selesai
        }
    }

    else if (sceneNumber === 3) {
        if (progress < 1.0) {
            progress += delta / SCENE_3.duration;
            if (progress > 1.0) progress = 1.0;

            // Gerak Posisi
            camera.position.lerpVectors(SCENE_3.startPos, SCENE_3.endPos, progress);
        } else {
            return true; // Tandanya Scene 1 Selesai
        }
    }
    return false; // Scene masih berjalan
}