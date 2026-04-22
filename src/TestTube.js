import * as THREE from "three";

export function createTestTube(baseTube, position, chemical) {

    const tube = baseTube.clone(true);

    tube.scale.set(0.15,0.15,0.15);

    tube.position.set(
        position[0],
        position[1],
        position[2]
    );

    /* GLASS MATERIAL */

    tube.traverse((child)=>{
        if(child.isMesh){

            child.material = new THREE.MeshPhysicalMaterial({
                color:0xffffff,
                transparent:true,
                opacity:0.25,
                transmission:1,
                roughness:0,
                thickness:0.5,
                ior:1.45,
                depthWrite:false
            });

        }
    });

    /* LIQUID */

    const liquidGeo = new THREE.CylinderGeometry(0.15,0.15,0.9,32);

    const liquidMat = new THREE.MeshStandardMaterial({
        color: chemical.color,
        transparent:true,
        opacity:0.95
    });

    const liquid = new THREE.Mesh(liquidGeo,liquidMat);

    liquid.position.set(0,-0.2,0);

    tube.add(liquid);

    return tube;
}