import * as THREE from 'three';

export class EnemyCollisionSystem {
    constructor(scene) {
        this.scene = scene;
        this.enemies = []; // { mesh, radius, debugMesh }
        this.debugMode = false;
    }

    // mesh: Object Container Springtrap
    // radius: Jarak Jumpscare (misal 2.0 meter)
    addEnemy(mesh, radius = 2.0, name = "Enemy") {
        if (!mesh) return;

        // Visual Debug Sphere (Bola Merah)
        const geometry = new THREE.SphereGeometry(radius, 16, 16);
        const material = new THREE.MeshBasicMaterial({ 
            color: 0xff0000, 
            wireframe: true,
            transparent: true,
            opacity: 0.2
        });
        const debugSphere = new THREE.Mesh(geometry, material);
        debugSphere.visible = false;
        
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
        this.enemies.forEach(e => e.debugMesh.visible = isActive);
    }

    checkDeath(playerPos) {
        let isDead = false;
        this.enemies.forEach(enemy => {
            if (!enemy.mesh.visible) return; // Kalau musuh hidden, aman

            // Update posisi bola debug
            if (this.debugMode) {
                enemy.debugMesh.position.copy(enemy.mesh.position);
                enemy.debugMesh.position.y += 1.5; // Center di dada
            }

            // Hitung Jarak 3D
            const dist = playerPos.distanceTo(enemy.mesh.position);
            
            // JIKA JARAK < RADIUS => MATI
            if (dist < enemy.radius) {
                console.warn(`💀 JUMPSCARE: ${enemy.name}`);
                isDead = true;
            }
        });
        return isDead;
    }
}