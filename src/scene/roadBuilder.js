import * as THREE from 'three';
import { sampleRoadElevation } from '../sim/roadModel.js';

/**
 * Builds an animated contoured engineering test road whose surface geometry
 * matches sampleRoadElevation(xWorld, bumpIntensity) EXACTLY underneath the truck tires.
 */
export function createRoad(materials) {
  const group = new THREE.Group();
  const roadLength = 16.0;
  const roadWidth = 4.2;
  const segX = 128;
  const segZ = 4;

  const geo = new THREE.PlaneGeometry(roadLength, roadWidth, segX, segZ);
  geo.rotateX(-Math.PI / 2);

  const mesh = new THREE.Mesh(geo, materials.road);
  mesh.receiveShadow = true;
  group.add(mesh);

  // Subtle side curb rails framing the test rig roadbed
  const curbGeo = new THREE.BoxGeometry(roadLength, 0.04, 0.10);
  const curbMat = new THREE.MeshStandardMaterial({ color: 0x354050, metalness: 0.4, roughness: 0.6 });
  const curbL = new THREE.Mesh(curbGeo, curbMat);
  curbL.position.set(0, -0.02, -roadWidth * 0.5 - 0.05);
  const curbR = new THREE.Mesh(curbGeo, curbMat);
  curbR.position.set(0, -0.02, roadWidth * 0.5 + 0.05);
  group.add(curbL, curbR);

  // Subtle studio reference grid below road level
  const grid = new THREE.GridHelper(32, 32, 0x26354d, 0x1a2436);
  grid.position.y = -0.14;
  group.add(grid);

  const posAttr = geo.attributes.position;
  const baseX = new Float32Array(posAttr.count);
  for (let i = 0; i < posAttr.count; i++) {
    baseX[i] = posAttr.getX(i);
  }

  function update(xTruck, bumpIntensity) {
    // Scroll asphalt UV texture synchronously with truck world travel
    materials.textures.asphaltTex.offset.x = (xTruck / roadLength) * 3.0;

    // Deform road surface height so bumps visually roll beneath wheels
    for (let i = 0; i < posAttr.count; i++) {
      const lx = baseX[i];
      const y = sampleRoadElevation(xTruck + lx, bumpIntensity);
      posAttr.setY(i, y);
    }
    posAttr.needsUpdate = true;
    geo.computeVertexNormals();
  }

  return { group, update };
}
