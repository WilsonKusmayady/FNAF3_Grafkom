import * as THREE from "three";
import { getSpringtrapPosition } from "./Springtrap_walking.js";

// --- VARIABEL GLOBAL PROGRESS ---
let progress = 0;
let isSceneFinished = false;

// --- VARIABEL CCTV ---
let cctvIndex = 0;
let cctvAnimTimer = 0;
let cctvCycleTimer = 0;
let cctvBaseRotation = new THREE.Euler();
export let cctvJustSwitched = false;

export function resetCCTVFlag() {
  cctvJustSwitched = false;
}

// CCTV CAMERA CONFIGURATION
const CCTV_CAMERAS = [
  { label: "Arcade Hall", pos: new THREE.Vector3(30.84, 6.95, -52.19), lookAt: new THREE.Vector3(38.96, 4.4, -57.44), fov: 20, axis: "y", speed: 0.2, range: 0.3, duration: 2.0 },
  { label: "Main Hallway", pos: new THREE.Vector3(33.49, 6.99, -4.79), lookAt: new THREE.Vector3(30.17, 5.87, -14.2), fov: 14, axis: "y", speed: 0.5, range: 0.3, duration: 1.9 },
  { label: "Service Room", pos: new THREE.Vector3(9.42, 6.22, -51.89), lookAt: new THREE.Vector3(19.04, 5.06, -58.35), fov: 24, axis: "x", speed: 0.3, range: 0.15, duration: 2.8 },
];

// --- HELPER INTERNAL ---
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

// --- KONFIGURASI SCENE ---

const SCENE_1 = {
  startPos: new THREE.Vector3(8.43, 5.87, -25.62),
  endPos: new THREE.Vector3(8.97, 5.87, -25.55),
  lookAt: new THREE.Vector3(-10.42, 3.03, -23.69),
  duration: 5.7,
  
  startTilt: 2.2, 
  endTilt: 2.3,   
  
  // [UBAH BAGIAN INI UNTUK DOLLY ZOOM]
  startFocal: 12, // Awal: Wide (Lebar)
  endFocal: 18,   // Akhir: Zoomed In (Lebih dekat/Tele)
  // Semakin besar angka endFocal, semakin kuat efek zoom-nya
};

const SCENE_2 = {
  startPos: new THREE.Vector3(16.68, 0.81, -24.25),
  startLook: new THREE.Vector3(4.69, 1.27, -24.1),
  endPos: new THREE.Vector3(-9.59, 3.24, -23.79),
  endLook: new THREE.Vector3(-19.58, 3.31, -23.47),
  duration: 11.95,
  tilt: 0.0,
  focalLength: 24,
};

const SCENE_3 = {
  startPos: new THREE.Vector3(44.38, 3.36, -12.46),
  endPos: new THREE.Vector3(44.38, 3.36, -16.46),
  lookAt: new THREE.Vector3(44.38, 3.36, -5.46),
  duration: 6.3,
  tilt: 0,
  focalLength: 8,
};

const SCENE_5 = {
  startPos: new THREE.Vector3(26.71, 6.53, -20.03),
  endPos: new THREE.Vector3(26.71, 4.53, -20.03),
  lookAt: new THREE.Vector3(29.99, 6.53, -29.03),
  duration: 3.05,
  tilt: 0.0,
  focalLength: 35,
};

let scene6Curve = null;
const SCENE_6 = {
    // POSISI KAMERA
    startPos: new THREE.Vector3(-8.69, 0.91, -38.40),
    endPos:   new THREE.Vector3(-6.62, 0.91, -35.86),
    
    // TITIK KONTROL (Titik ini tidak akan dilewati, tapi membuat jalur melengkung)
    // Saya taruh agak ke kiri (-9.5) supaya jalurnya melengkung keluar
    controlPoint: new THREE.Vector3(-9.5, 0.91, -36.5), 

    // ARAH PANDANG (DINAMIS)
    // Kita pakai Start & End LookAt agar kamera melakukan panning (Yaw) halus
    startLook: new THREE.Vector3(1.02, 1.52, -40.71),
    endLook:   new THREE.Vector3(2.47, 1.68, -39.96),

    duration: 8.0, // Durasi agak lama biar smooth
    focalLength: 24
};

export let triggerScene7 = false;

export function resetScene7Trigger() {
  triggerScene7 = false;
}

const SCENE_7 = {
startPos: new THREE.Vector3(-4.66, 0.46, -23.02), 
endPos: new THREE.Vector3(-7.17, 0.46, -23.83),
lookAt:   new THREE.Vector3(-8.15, 3.14, -14.29),
  duration: 7.0,
  tilt: Math.PI,
  focalLength: 24,
};

const SCENE_8 = {
  duration: 12.0,
  orbitRadius: 2.3,
  startHeight: 0.8,
  endHeight: 3.8,
  focalLength: 28,
};

// --- [BARU] SCENE 9: POV SPRINGTRAP ANIMATED ---
const SCENE_9 = {
  // Posisi Kamera (Di dalam kepala Springtrap)
  pos: new THREE.Vector3(5.93, 5.2, -6.02),

  // Daftar titik lihat berurutan
  lookPoints: [
    new THREE.Vector3(9.43, 5.12, 3.35), // 1
    new THREE.Vector3(9.88, 7.23, 2.94), // 2
    new THREE.Vector3(2.35, 7.71, 2.97), // 3
    new THREE.Vector3(1.66, 4.6, 3.0), // 4
    new THREE.Vector3(5.11, 6.06, 3.91), // 5 (Akhir)
  ],
  duration: 10.0, // Agak lambat biar terasa berat
  focalLength: 16, // Wide angle (Efek mata robot)
};

// --- SCENE 10 (Dulu Scene 9/8 Star Backward) ---
const SCENE_10 = {
  // Posisi bergerak MAJU (Dari Z=5.0 ke Z=-4.0)
  startPos:   new THREE.Vector3(5.5, 4.0, 5.0),
  endPos:     new THREE.Vector3(5.5, 4.5, -4.0),
  lookAt:     new THREE.Vector3(6, 5.25, -14.5),
  duration: 14.0,
  
  startTilt: 0.0, 
  endTilt: 0.2,   
  
  // [DOLLY ZOOM SETUP: Move Forward + Zoom Out]
  startFocal: 35, // Awal: Zoomed In (Telephoto/Dekat)
  endFocal: 24,   // Akhir: Wide Angle (Lebar/Jauh)
};

// --- FUNGSI SETUP ---
export function setupCinematic(camera, sceneNumber) {
  progress = 0;
  isSceneFinished = false;

  if (sceneNumber === 1) {
    console.log("Cinematics: Setup Scene 1 (Star Slide + Dolly Zoom)");
    camera.position.copy(SCENE_1.startPos);
    camera.lookAt(SCENE_1.lookAt);
    camera.rotation.z = SCENE_1.startTilt;
    
    // UBAH BARIS INI: Gunakan startFocal
    if (camera.setFocalLength) camera.setFocalLength(SCENE_1.startFocal);
    
    return true;
  } else if (sceneNumber === 2) {
    console.log("Cinematics: Setup Scene 2 (Hallway Walk)");
    camera.position.copy(SCENE_2.startPos);
    camera.lookAt(SCENE_2.startLook);
    camera.rotation.z = SCENE_2.tilt;
    if (camera.setFocalLength) camera.setFocalLength(SCENE_2.focalLength);
    return true;
  } else if (sceneNumber === 3) {
    console.log("Cinematics: Setup Scene 3 (Manual Rotation)");
    camera.position.copy(SCENE_3.startPos);
    camera.rotation.set(0, Math.PI, 0);
    if (camera.setFocalLength) camera.setFocalLength(SCENE_3.focalLength);
    return true;
  } else if (sceneNumber === 4) {
    console.log("Cinematics: Setup Scene 4 (CCTV Sequence)");
    cctvIndex = 0;
    setupIndividualCCTV(camera, cctvIndex);
    return true;
  } else if (sceneNumber === 5) {
    camera.position.copy(SCENE_5.startPos);
    camera.lookAt(SCENE_5.lookAt);
    camera.rotation.z = SCENE_5.tilt;
    if (camera.setFocalLength) camera.setFocalLength(SCENE_5.focalLength);
    return true;
  } else if (sceneNumber === 6) {
        console.log("Cinematics: Setup Scene 6 (Curved Path)");
        // 1. Buat Jalur Melengkung (Bezier)
        // Menggunakan Start, Control Point, dan End
        scene6Curve = new THREE.QuadraticBezierCurve3(
            SCENE_6.startPos,
            SCENE_6.controlPoint,
            SCENE_6.endPos
        );
        // 2. Set Posisi Awal
        camera.position.copy(SCENE_6.startPos);
        // 3. Set Pandangan Awal
        camera.lookAt(SCENE_6.startLook);
        // Reset rotasi Z (biar tidak miring/terbalik)
        camera.rotation.z = 0; 
        if (camera.setFocalLength) camera.setFocalLength(SCENE_6.focalLength);
        return true;
    } else if (sceneNumber === 7) {
    console.log("Cinematics: Setup Scene 7 (Springtrap Walk Start)");
    camera.position.copy(SCENE_7.startPos);
    camera.lookAt(SCENE_7.lookAt);
    camera.rotation.z = SCENE_7.tilt;
    if (camera.setFocalLength) camera.setFocalLength(SCENE_7.focalLength);
    triggerScene7 = true;
    return true;
  } else if (sceneNumber === 8) {
    console.log("Cinematics: Setup Scene 8 (Spiral Orbit)");
    if (camera.setFocalLength) camera.setFocalLength(SCENE_8.focalLength);
    camera.rotation.z = 0;
    return true;
  }
  // --- SETUP SCENE 9 (POV) ---
  else if (sceneNumber === 9) {
    console.log("Cinematics: Setup Scene 9 (POV Springtrap)");
    camera.position.copy(SCENE_9.pos); // Posisi diam di kepala

    // Mulai lihat ke titik pertama
    camera.lookAt(SCENE_9.lookPoints[0]);

    if (camera.setFocalLength) camera.setFocalLength(SCENE_9.focalLength);
    camera.rotation.z = 0;
    return true;
  }
    // --- SETUP SCENE 10 ---
  else if (sceneNumber === 10) {
      console.log("Cinematics: Setup Scene 10 (Forward Dolly Zoom)");
      camera.position.copy(SCENE_10.startPos);
      camera.lookAt(SCENE_10.lookAt);
      camera.rotation.z = SCENE_10.startTilt; 
      
      if (camera.setFocalLength) camera.setFocalLength(SCENE_10.startFocal);
      
      return true;
  }

  console.log(`Cinematics: Scene ${sceneNumber} tidak ditemukan. Movie Selesai.`);
  return false;
}

// --- FUNGSI PLAY (LOOP) ---
export function playCinematic(camera, sceneNumber, delta) {
  if (sceneNumber === 1) {
        if (progress < 1.0) {
            progress += delta / SCENE_1.duration;
            if (progress > 1.0) progress = 1.0;
            
            // 1. Gerakan Posisi (Mundur)
            camera.position.lerpVectors(SCENE_1.startPos, SCENE_1.endPos, progress);
            
            // 2. Rotasi Miring (Tilt)
            const currentTilt = THREE.MathUtils.lerp(SCENE_1.startTilt, SCENE_1.endTilt, progress);
            camera.rotation.z = currentTilt;

            // 3. [BARU] DOLLY ZOOM (Perubahan Focal Length)
            // Mengubah lensa dari 12mm ke 35mm secara halus
            const currentFocal = THREE.MathUtils.lerp(SCENE_1.startFocal, SCENE_1.endFocal, progress);
            if (camera.setFocalLength) camera.setFocalLength(currentFocal);

        } else {
            return true; // Selesai
        }
    } else if (sceneNumber === 2) {
    if (progress < 1.0) {
      progress += delta / SCENE_2.duration;
      if (progress > 1.0) progress = 1.0;
      camera.position.lerpVectors(SCENE_2.startPos, SCENE_2.endPos, progress);
      const currentLook = new THREE.Vector3().lerpVectors(SCENE_2.startLook, SCENE_2.endLook, progress);
      camera.lookAt(currentLook);
    } else return true;
  } else if (sceneNumber === 3) {
    if (progress < 1.0) {
      progress += delta / SCENE_3.duration;
      if (progress > 1.0) progress = 1.0;
      camera.position.lerpVectors(SCENE_3.startPos, SCENE_3.endPos, progress);
    } else return true;
  } else if (sceneNumber === 4) {
    const camData = CCTV_CAMERAS[cctvIndex];
    cctvAnimTimer += delta;
    const moveValue = Math.sin(cctvAnimTimer * camData.speed) * camData.range;
    camera.rotation.copy(cctvBaseRotation);
    if (camData.axis === "x") camera.rotation.x += moveValue;
    else camera.rotation.y += moveValue;

    cctvCycleTimer += delta;
    if (cctvCycleTimer > camData.duration) {
      const nextIndex = cctvIndex + 1;
      if (nextIndex < CCTV_CAMERAS.length) {
        cctvIndex = nextIndex;
        setupIndividualCCTV(camera, cctvIndex);
        cctvJustSwitched = true;
      } else return true;
    }
  } else if (sceneNumber === 5) {
    if (progress < 1.0) {
      progress += delta / SCENE_5.duration;
      if (progress > 1.0) progress = 1.0;
      camera.position.lerpVectors(SCENE_5.startPos, SCENE_5.endPos, progress);
    } else return true;
  } else if (sceneNumber === 6) {
        if (progress < 1.0) {
            progress += delta / SCENE_6.duration;
            if (progress > 1.0) progress = 1.0;

            // 1. GERAKAN MELENGKUNG (POSISI)
            // Ambil titik koordinat di kurva berdasarkan progress (0.0 - 1.0)
            if (scene6Curve) {
                const pointOnCurve = scene6Curve.getPoint(progress);
                camera.position.copy(pointOnCurve);
            }

            // 2. GERAKAN MEMUTAR/YAW (LOOKAT)
            // Interpolasi dari StartLook ke EndLook agar kepala menoleh halus
            const currentLook = new THREE.Vector3().lerpVectors(SCENE_6.startLook, SCENE_6.endLook, progress);
            camera.lookAt(currentLook);

        } else {
            return true; // Scene Selesai
        }
    } else if (sceneNumber === 7) {
    if (progress < 1.0) {
      progress += delta / SCENE_7.duration;
      if (progress > 1.0) progress = 1.0;
      camera.position.lerpVectors(SCENE_7.startPos, SCENE_7.endPos, progress);
    } else return true;
  } else if (sceneNumber === 8) {
    if (progress < 1.0) {
      progress += delta / SCENE_8.duration;
      if (progress > 1.0) progress = 1.0;

      const targetPos = getSpringtrapPosition();
      const startAngle = Math.PI;
      const endAngle = 0;
      const currentAngle = THREE.MathUtils.lerp(startAngle, endAngle, progress);
      const currentHeight = THREE.MathUtils.lerp(SCENE_8.startHeight, SCENE_8.endHeight, progress);

      const offsetX = Math.cos(currentAngle) * SCENE_8.orbitRadius;
      const offsetZ = Math.sin(currentAngle) * SCENE_8.orbitRadius;

      camera.position.set(targetPos.x - offsetX, targetPos.y + currentHeight, targetPos.z + offsetZ);
      camera.lookAt(targetPos.x, targetPos.y + 1.5, targetPos.z);
    } else return true;
  }

  // --- [BARU] LOGIKA SCENE 9: POV SEQUENCE ---
  else if (sceneNumber === 9) {
    if (progress < 1.0) {
      progress += delta / SCENE_9.duration;
      if (progress > 1.0) progress = 1.0;

      // Kamera diam di posisi kepala
      camera.position.copy(SCENE_9.pos);

      // Logika Multi-Point Interpolation
      const points = SCENE_9.lookPoints;
      const totalSegments = points.length - 1; // Ada 4 segmen antar 5 titik

      // Hitung kita sedang di segmen mana (0, 1, 2, atau 3)
      // Math.min menjaga agar tidak out of bound saat progress = 1.0
      const segmentIndex = Math.min(Math.floor(progress * totalSegments), totalSegments - 1);

      // Hitung progress lokal (0.0 - 1.0) di dalam segmen tersebut
      const segmentProgress = progress * totalSegments - segmentIndex;

      // Ambil titik Awal dan Akhir untuk segmen ini
      const p1 = points[segmentIndex];
      const p2 = points[segmentIndex + 1];

      // Lerp arah pandang
      const currentLook = new THREE.Vector3().lerpVectors(p1, p2, segmentProgress);
      camera.lookAt(currentLook);
    } else return true;
  }

    // --- SCENE 10 (Dulu 9) ---
else if (sceneNumber === 10) {
        if (progress < 1.0) {
            progress += delta / SCENE_10.duration;
            if (progress > 1.0) progress = 1.0;

            camera.position.lerpVectors(SCENE_10.startPos, SCENE_10.endPos, progress);
            
            const currentTilt = THREE.MathUtils.lerp(SCENE_10.startTilt, SCENE_10.endTilt, progress);
            camera.rotation.z = currentTilt;

            const currentFocal = THREE.MathUtils.lerp(SCENE_10.startFocal, SCENE_10.endFocal, progress);
            if (camera.setFocalLength) camera.setFocalLength(currentFocal);

        } else {
            return true; 
        }
    }

  return false;
}
