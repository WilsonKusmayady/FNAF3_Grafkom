import * as THREE from 'three';

export class EnemyCollisionSystem {
    constructor(scene) {
        this.scene = scene;
        this.enemies = []; // Daftar musuh { mesh: Object3D, radius: number, name: string }
        this.debugMode = false;
    }

    // Daftarkan musuh baru
    // mesh: Object 3D Springtrap
    // radius: Jarak mematikan (misal 1.5 meter)
    addEnemy(mesh, radius = 1.5, name = "Unknown Enemy") {
        if (!mesh) return;

        // Buat Visualisasi Debug (Bola Merah)
        const geometry = new THREE.SphereGeometry(radius, 16, 16);
        const material = new THREE.MeshBasicMaterial({ 
            color: 0xff0000, 
            wireframe: true,
            transparent: true,
            opacity: 0.3
        });
        const debugSphere = new THREE.Mesh(geometry, material);
        debugSphere.visible = false;
        
        // Masukkan bola debug ke dalam scene (bukan ke dalam mesh musuh, biar skalanya aman)
        this.scene.add(debugSphere);

        this.enemies.push({
            mesh: mesh,
            radius: radius,
            name: name,
            debugMesh: debugSphere
        });
    }

    setDebug(isActive) {
        this.debugMode = isActive;
        this.enemies.forEach(enemy => {
            if (enemy.debugMesh) enemy.debugMesh.visible = isActive;
        });
    }

    // Cek apakah player terlalu dekat dengan salah satu musuh
    checkDeath(playerPos) {
        let isDead = false;

        this.enemies.forEach(enemy => {
            if (!enemy.mesh.visible) return; // Kalau musuh sembunyi, tidak bisa membunuh

            // Update posisi bola debug agar mengikuti musuh
            if (this.debugMode && enemy.debugMesh) {
                enemy.debugMesh.position.copy(enemy.mesh.position);
                // Koreksi tinggi sedikit (biar pas di badan, bukan di kaki)
                enemy.debugMesh.position.y += 1.5; 
            }

            // Hitung Jarak (Hanya X dan Z, abaikan tinggi Y biar adil)
            // Kita pakai distanceTo 3D saja biar kalau player di atas meja aman
            const dist = playerPos.distanceTo(enemy.mesh.position);

            if (dist < enemy.radius) {
                console.warn(`💀 JUMPSCARE TRIGGERED BY: ${enemy.name}`);
                isDead = true;
            }
        });

        return isDead;
    }
}