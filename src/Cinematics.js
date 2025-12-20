import * as THREE from 'three';

// --- VARIABEL GLOBAL PROGRESS ---
let progress = 0; 
let isSceneFinished = false; // Penanda jika scene sudah kelar

// --- KONFIGURASI SCENE ---
const SCENE_1 = {
    // 1. Koordinat Awal (Start)
    startPos: new THREE.Vector3(8.43, 5.87, -25.62), 
    
    // 2. Koordinat Akhir (End)
    endPos:   new THREE.Vector3(8.97, 5.87, -25.55), 
    
    // 3. Titik Fokus (Arah Mesin Arcade/Bintang)
    lookAt:   new THREE.Vector3(-10.42, 3.03, -23.69),
    
    // 4. Durasi
    duration: 5.0, // 5 Detik
    
    // 5. Kemiringan (Tilt)
    tilt: 2.4, // Miring ekstrim sesuai request
    
    // 6. [PENTING] FOV / Lensa Kamera
    focalLength: 12 // 35mm (Cinematic Standard)
};

// Fungsi Setup: Dipanggil SEKALI saat masuk Scene 1
export function setupCinematic(camera, sceneNumber) {
    if (sceneNumber === 1) {
        console.log("Cinematics: Setup Scene 1 (Star Slide)");
        
        progress = 0; 
        isSceneFinished = false;

        // 1. Set Posisi & Rotasi
        camera.position.copy(SCENE_1.startPos);
        camera.lookAt(SCENE_1.lookAt);
        
        // Terapkan Tilt (Rotasi Z) setelah lookAt
        camera.rotation.z = SCENE_1.tilt;

        // 2. Set FOV (Lensa)
        if (camera.setFocalLength) {
            camera.setFocalLength(SCENE_1.focalLength);
        }
    }
}

// Fungsi Play: Dipanggil SETIAP FRAME
export function playCinematic(camera, sceneNumber, delta) {
    if (sceneNumber === 1) {
        // Jika animasi belum selesai
        if (progress < 1.0) {
            
            // Tambahkan progress
            progress += delta / SCENE_1.duration;

            // Cap di 1.0
            if (progress > 1.0) progress = 1.0;

            // Gerakkan kamera (Lerp)
            camera.position.lerpVectors(SCENE_1.startPos, SCENE_1.endPos, progress);
            
            // Opsional: Matikan lookAt di sini agar tilt tidak kereset
            // camera.lookAt(SCENE_1.lookAt); 
            
        } else {
            // --- JIKA WAKTU HABIS (5 DETIK LEWAT) ---
            if (!isSceneFinished) {
                console.log("Scene 1 Selesai. Menunggu Scene 2...");
                isSceneFinished = true;
                
                // Nanti di sini kita tambahkan logika transisi ke Scene 2
            }
        }
    }
}