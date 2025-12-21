import * as THREE from 'three';

// --- VARIABEL GLOBAL PROGRESS ---
let progress = 0; 
let isSceneFinished = false; 

// --- VARIABEL CCTV ---
let cctvIndex = 0;
let cctvAnimTimer = 0;   // Timer untuk animasi geleng-geleng (sine wave)
let cctvCycleTimer = 0;  // Timer untuk ganti kamera (durasi 5 detik)
let cctvBaseRotation = new THREE.Euler(); // Simpan rotasi asli agar tidak drifting
export let cctvJustSwitched = false;

// Fungsi untuk mereset flag tersebut setelah glitch selesai
export function resetCCTVFlag() {
    cctvJustSwitched = false;
}

// CCTV CAMERA CONFIGURATION
// [BARU] Tambahkan properti 'duration' (detik) di setiap kamera
const CCTV_CAMERAS = [
    { label: "Arcade Hall",  pos: new THREE.Vector3(30.84, 6.95, -52.19), lookAt: new THREE.Vector3(38.96, 4.4, -57.44), fov: 20, axis: "y", speed: 0.2, range: 0.3, duration: 2.0 },

    { label: "Main Hallway", pos: new THREE.Vector3(33.49, 6.99, -4.79), lookAt: new THREE.Vector3(30.17, 5.87, -14.2), fov: 14, axis: "y", speed: 0.5, range: 0.3, duration: 1.9 },
    
    { label: "Service Room", pos: new THREE.Vector3(9.42, 6.22, -51.89), lookAt: new THREE.Vector3(19.04, 5.06, -58.35), fov: 24, axis: "x", speed: 0.3, range: 0.15, duration: 2.8 },
];

// --- HELPER INTERNAL: Setup 1 Kamera CCTV ---
// Fungsi ini dipanggil setiap kali kamera berganti (misal dari CAM 1 ke CAM 2)
function setupIndividualCCTV(camera, index) {
    const data = CCTV_CAMERAS[index];
    console.log(`CCTV [${index + 1}/${CCTV_CAMERAS.length}]: ${data.label} (Durasi: ${data.duration}s)`);
    
    camera.position.copy(data.pos);
    camera.lookAt(data.lookAt);
    camera.rotation.z = 0; 
    cctvBaseRotation.copy(camera.rotation);
    if (camera.setFocalLength) camera.setFocalLength(data.fov);

    cctvAnimTimer = 0;
    cctvCycleTimer = 0;
}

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
    focalLength: 8
}

const SCENE_5 = {
    // x:33.33, y:6.75, z:-20.96
    // startPos: new THREE.Vector3(33.33, 6.75, -20.96),
    // endPos:   new THREE.Vector3(33.33, 3.75, -20.96),
    // // x:31.22, y:4.45, z:-27.49
    // lookAt:   new THREE.Vector3(31.22, 4.45, -27.49),

    // x:26.71, y:6.53, z:-20.03
    startPos: new THREE.Vector3(26.71, 6.53, -20.03),
    endPos:   new THREE.Vector3(26.71, 4.53, -20.03),
    // x:28.99, y:4.33, z:-25.91
    lookAt:   new THREE.Vector3(29.99, 6.53, -29.03),
    duration: 3.05,
    tilt: 0.0,
    focalLength: 35
}

const SCENE_6 = {
    // x:-17.95, y:6.01, z:-28.76
    startPos: new THREE.Vector3(-17.95, 6.01, -28.76),
    endPos:   new THREE.Vector3(-17.95, 3.56, -28.76),
    lookAt:   new THREE.Vector3(-40.0, 6.01, 14.0),
    duration: 5.7,
    tilt: 0.0,
    focalLength: 24
}

export let triggerScene7 = false; // Sinyal untuk Scene 7

export function resetScene7Trigger() {
    triggerScene7 = false;
}

const SCENE_7 = {
    // pos: new THREE.Vector3(-7.17, 1.41, -23.83) tes_animasi_jalan.js:594:21
    // lookAt: new THREE.Vector3(-7.55, 1.63, -13.84)
    startPos: new THREE.Vector3(-7.17, 1.41, -23.83),
    endPos:   new THREE.Vector3(-7.17, 1.41, -23.83),
    lookAt:   new THREE.Vector3(-7.55, 1.63, -13.84),
    duration: 7.0,
    tilt: Math.PI,
    focalLength: 12
}


const SCENE_8 = {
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
    tilt: 0.2,
    focalLength: 24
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
        // (x=0, y=180 derajat, z=0)
        camera.rotation.set(0, Math.PI, 0);

        // Set Lensa
        if (camera.setFocalLength) camera.setFocalLength(SCENE_3.focalLength);
        return true;
    }

    // --- SCENE 4: CCTV SEQUENCE ---
    else if (sceneNumber === 4) {
        console.log("Cinematics: Setup Scene 4 (CCTV Sequence)");
        cctvIndex = 0; 
        setupIndividualCCTV(camera, cctvIndex);
        // Kita tidak perlu menyalakan flag di awal setup, karena main file biasanya sudah melakukan glitch saat transisi antar scene besar.
        return true;
    }

    // --- SCENE 5 ---
    else if (sceneNumber === 5) {
        camera.position.copy(SCENE_5.startPos);
        camera.lookAt(SCENE_5.lookAt);
        camera.rotation.z = SCENE_5.tilt;
        if (camera.setFocalLength) camera.setFocalLength(SCENE_5.focalLength);
        return true;
    }

    // --- SCENE 6 ---
    else if (sceneNumber === 6) {
        camera.position.copy(SCENE_6.startPos);
        camera.lookAt(SCENE_6.lookAt);
        camera.rotation.z = Math.PI;
        if (camera.setFocalLength) camera.setFocalLength(SCENE_6.focalLength);
        return true;
    }

    // --- SCENE 7 (UPDATE) ---
    else if (sceneNumber === 7) {
        console.log("Cinematics: Setup Scene 7 (Springtrap Walk)");
        camera.position.copy(SCENE_7.startPos);
        camera.lookAt(SCENE_7.lookAt);
        camera.rotation.z = SCENE_7.tilt;
        if (camera.setFocalLength) camera.setFocalLength(SCENE_7.focalLength);
        
        // [PENTING] NYALAKAN SINYAL
        triggerScene7 = true; 
        
        return true;
    }

    // --- SCENE 8 ---
    else if (sceneNumber === 8) {
        console.log("Cinematics: Setup Scene 8 (Star Backward)");
        camera.position.copy(SCENE_8.startPos);
        camera.lookAt(SCENE_8.lookAt);
        camera.rotation.z = SCENE_8.tilt;
        if (camera.setFocalLength) camera.setFocalLength(SCENE_8.focalLength);
        return true; // Berhasil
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

    // --- LOGIKA SCENE 4: CCTV (UPDATED) ---
    else if (sceneNumber === 4) {
        const camData = CCTV_CAMERAS[cctvIndex];
        
        // 1. Animasi Geleng-Geleng
        cctvAnimTimer += delta;
        const moveValue = Math.sin(cctvAnimTimer * camData.speed) * camData.range;
        camera.rotation.copy(cctvBaseRotation);
        if (camData.axis === 'x') camera.rotation.x += moveValue;
        else camera.rotation.y += moveValue;

        // 2. Logika Auto Switch (Menggunakan Durasi Kustom)
        cctvCycleTimer += delta;
        
        // [BARU] Cek terhadap durasi spesifik kamera tersebut (camData.duration)
        if (cctvCycleTimer > camData.duration) {
            const nextIndex = cctvIndex + 1;

            if (nextIndex < CCTV_CAMERAS.length) {
                // Pindah ke kamera berikutnya
                cctvIndex = nextIndex;
                setupIndividualCCTV(camera, cctvIndex);
                
                // [BARU] Angkat bendera sinyal: "Saya baru saja pindah!"
                cctvJustSwitched = true; 

            } else {
                // Sequence Selesai
                return true; 
            }
        }
    }

    else if (sceneNumber === 5) {
        if (progress < 1.0) {
            progress += delta / SCENE_5.duration;
            if (progress > 1.0) progress = 1.0;
            // Gerak Posisi
            camera.position.lerpVectors(SCENE_5.startPos, SCENE_5.endPos, progress);
        } else {
            return true; // Tandanya Scene 5 Selesai
        }
    }

    else if (sceneNumber === 6) {
        if (progress < 1.0) {
            progress += delta / SCENE_6.duration;
            if (progress > 1.0) progress = 1.0;
            // Gerak Posisi
            camera.position.lerpVectors(SCENE_6.startPos, SCENE_6.endPos, progress);
        } else {
            return true; // Tandanya Scene 6 Selesai
        }
    }

    else if (sceneNumber === 7) {
        if (progress < 1.0) {
            progress += delta / SCENE_7.duration;
            if (progress > 1.0) progress = 1.0;
            // Gerak Posisi
            camera.position.lerpVectors(SCENE_7.startPos, SCENE_7.endPos, progress);
        } else {
            return true; // Tandanya Scene 7 Selesai
        }
    }

    else if (sceneNumber === 8) {
        if (progress < 1.0) {
            progress += delta / SCENE_8.duration;
            if (progress > 1.0) progress = 1.0;
            // Gerak Posisi
            camera.position.lerpVectors(SCENE_8.startPos, SCENE_8.endPos, progress);
        } else {
            return true; // Tandanya Scene 8 Selesai
        }
    }

    return false; // Scene masih berjalan
}