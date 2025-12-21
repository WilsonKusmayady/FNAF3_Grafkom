import * as THREE from 'three';

export class CollisionSystem {
    constructor(scene) {
        this.scene = scene;
        this.raycaster = new THREE.Raycaster();
        this.downRaycaster = new THREE.Raycaster();
        this.upRaycaster = new THREE.Raycaster();
        this.collidableMeshList = []; 
        this.debugMode = false;
        
        // Visualisasi Debug (3 Panah Bahu + 1 Bawah + 1 Atas)
        this.arrows = [];
        // 0-2: Bahu, 3: Bawah, 4: Atas
        const colors = [0xff0000, 0xffff00, 0xff0000, 0x00ff00, 0x0000ff]; 
        for(let i=0; i<5; i++) {
            const arrow = new THREE.ArrowHelper(new THREE.Vector3(0,0,-1), new THREE.Vector3(0,0,0), 1, colors[i]);
            arrow.visible = false;
            this.scene.add(arrow);
            this.arrows.push(arrow);
        }
    }

    add(mesh) {
        this.collidableMeshList.push(mesh);
    }

    setDebug(isActive) {
        this.debugMode = isActive;
        this.arrows.forEach(a => a.visible = isActive);
    }

    // --- 1. CEK TEMBOK (HORIZONTAL - 3 RAY) ---
    checkWall(originPoint, directionVector) {
        const rightVec = new THREE.Vector3().crossVectors(directionVector, new THREE.Vector3(0, 1, 0)).normalize();
        const shoulderOffset = 0.35; 

        const origins = [
            originPoint.clone(), // Tengah
            originPoint.clone().addScaledVector(rightVec, shoulderOffset), // Kanan
            originPoint.clone().addScaledVector(rightVec, -shoulderOffset) // Kiri
        ];

        for (let i = 0; i < 3; i++) {
            this.raycaster.set(origins[i], directionVector);
            
            if (this.debugMode) {
                this.arrows[i].position.copy(origins[i]);
                this.arrows[i].setDirection(directionVector);
                this.arrows[i].setLength(1.5);
            }

            const intersections = this.raycaster.intersectObjects(this.collidableMeshList, true);
            // Jarak deteksi tembok = 1.0 meter
            if (intersections.length > 0 && intersections[0].distance < 1.0) {
                return true; 
            }
        }
        return false; 
    }

    // --- 2. CEK LANTAI (VERTIKAL BAWAH) ---
    getGroundHeight(originPoint) {
        // PERBAIKAN: Karena player tinggi (2.8), pinggangnya ada di sekitar 1.5 ke bawah.
        // Kita tembak dari Y - 1.5
        const startPoint = new THREE.Vector3(originPoint.x, originPoint.y - 1.5, originPoint.z);
        
        this.downRaycaster.set(startPoint, new THREE.Vector3(0, -1, 0));

        // PERBAIKAN: Perpanjang jarak deteksi ke bawah
        // Agar kalau lari menuruni tangga, kaki tetap "mencapai" lantai
        this.downRaycaster.far = 3.5; 

        if (this.debugMode) {
            this.arrows[3].position.copy(startPoint);
            this.arrows[3].setDirection(new THREE.Vector3(0, -1, 0));
            this.arrows[3].setLength(2.5); 
        }
        
        const intersections = this.downRaycaster.intersectObjects(this.collidableMeshList, true);

        if (intersections.length > 0) {
            const hit = intersections[0];
            
            // Filter Normal Vector (Agar tidak memanjat dinding vertikal)
            if (hit.face && hit.face.normal.y > 0.5) {
                return {
                    point: hit.point,
                    distance: hit.distance, 
                    object: hit.object
                };
            }
        }
        return null; 
    }

    // --- 3. CEK ATAP (VERTIKAL ATAS) ---
    checkCeiling(originPoint) {
        this.upRaycaster.set(originPoint, new THREE.Vector3(0, 1, 0));
        
        if (this.debugMode) {
            this.arrows[4].position.copy(originPoint);
            this.arrows[4].setDirection(new THREE.Vector3(0, 1, 0));
            this.arrows[4].setLength(2.0);
        }

        const intersections = this.upRaycaster.intersectObjects(this.collidableMeshList, true);
        
        // Jika ada atap dalam jarak 1 meter di atas kepala
        if (intersections.length > 0 && intersections[0].distance < 1.0) {
            return true;
        }
        return false;
    }
}