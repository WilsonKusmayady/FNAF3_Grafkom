// File: Cinematics.js
import * as THREE from 'three';

let progress = 0; // Progress animasi dari 0.0 ke 1.0

// --- KONFIGURASI SCENE ---
const SCENE_1 = {
    // 1. Titik Awal (Posisi dekat bintang)
    startPos: new THREE.Vector3(5.5, 4.0, -4.0), 
    
    // 2. Titik Akhir (Posisi berhenti setelah mundur)
    // Gunakan tombol 'P' di game untuk mencari koordinat ini
    endPos:   new THREE.Vector3(5.5, 4.0, 5.0), 
    
    // 3. Titik Fokus (Melihat Bintang)
    lookAt:   new THREE.Vector3(5.5, 4.0, -10.0), 
    
    // 4. Durasi (Berapa detik gerakan dari A ke B?)
    duration: 20.0, 
    
    // 5. Tilt (Miring)
    tilt: 0.2 
};

// Fungsi Setup: Dipanggil SEKALI saat tombol '2' ditekan
export function setupCinematic(camera, sceneNumber) {
    if (sceneNumber === 1) {
        console.log("Cinematics: Setup Scene 1 (Lerp Movement)");
        
        // Reset progress ke 0 setiap kali scene dimulai
        progress = 0; 

        // Set posisi awal dan arah pandang
        camera.position.copy(SCENE_1.startPos);
        camera.lookAt(SCENE_1.lookAt);
        camera.rotation.z = SCENE_1.tilt;
    }
}

// Fungsi Play: Dipanggil SETIAP FRAME di animate loop
export function playCinematic(camera, sceneNumber, delta) {
    if (sceneNumber === 1) {
        // Cek apakah animasi sudah selesai (progress >= 1.0)
        if (progress < 1.0) {
            
            // Tambahkan progress berdasarkan waktu (delta)
            // Rumus: delta / durasi total
            progress += delta / SCENE_1.duration;

            // Pastikan tidak lewat dari 1.0
            if (progress > 1.0) progress = 1.0;

            // --- INTI PERGERAKAN (LERP) ---
            // Menggerakkan kamera dari startPos ke endPos berdasarkan % progress
            camera.position.lerpVectors(SCENE_1.startPos, SCENE_1.endPos, progress);
            
            // Opsional: Jika ingin efek smooth (pelan di awal/akhir), gunakan ini:
            // let smoothProgress = progress * (2 - progress); // Ease-out
            // camera.position.lerpVectors(SCENE_1.startPos, SCENE_1.endPos, smoothProgress);
        } 
        else {
            // Jika progress sudah 1.0, kamera diam di tempat (Berhenti).
            // Anda bisa menambahkan logika lain di sini, misal pindah scene otomatis.
        }
    }
}