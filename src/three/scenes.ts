import * as THREE from 'three';
import type { SceneBuilder } from './ThreeViewport';

function createOrbitRing(
  radius: number,
  tube: number,
  color: number,
  opacity = 0.45
): THREE.Mesh {
  const geo = new THREE.TorusGeometry(radius, tube, 12, 72);
  const mat = new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: 0.3,
    roughness: 0.35,
    metalness: 0.75,
    transparent: opacity < 1,
    opacity,
  });
  return new THREE.Mesh(geo, mat);
}

function createBeaconNode(
  position: [number, number, number],
  color: number,
  radius = 0.14
): THREE.Group {
  const nodeGroup = new THREE.Group();
  nodeGroup.position.set(position[0], position[1], position[2]);

  const core = new THREE.Mesh(
    new THREE.SphereGeometry(radius, 20, 20),
    new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: 0.9,
      roughness: 0.2,
      metalness: 0.4,
    })
  );
  nodeGroup.add(core);

  const halo = new THREE.Mesh(
    new THREE.TorusGeometry(radius * 1.65, radius * 0.18, 10, 32),
    new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.45,
    })
  );
  halo.rotation.x = Math.PI / 2;
  nodeGroup.add(halo);

  return nodeGroup;
}

export const buildHeroOrbScene: SceneBuilder = (scene) => {
  const root = new THREE.Group();
  root.rotation.set(-0.25, -0.4, 0);
  scene.add(root);

  // Inner metallic dark core
  const coreGeo = new THREE.IcosahedronGeometry(1.75, 4);
  const basePositions = new Float32Array(coreGeo.attributes.position.array);
  const coreMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b1128,
    roughness: 0.28,
    metalness: 0.72,
    clearcoat: 0.85,
    clearcoatRoughness: 0.18,
  });
  const coreMesh = new THREE.Mesh(coreGeo, coreMat);
  root.add(coreMesh);

  // Outer geodesic telemetry cage
  const cageMesh = new THREE.Mesh(
    new THREE.IcosahedronGeometry(2.15, 2),
    new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      wireframe: true,
      transparent: true,
      opacity: 0.22,
      roughness: 0.4,
      metalness: 0.5,
    })
  );
  root.add(cageMesh);

  // Equatorial and polar orbital tracks
  const eqRing = createOrbitRing(3.05, 0.022, 0x22d3ee, 0.38);
  eqRing.rotation.x = Math.PI / 2.2;
  root.add(eqRing);

  const tiltRing = createOrbitRing(3.35, 0.018, 0xa78bfa, 0.28);
  tiltRing.rotation.set(Math.PI / 3.4, Math.PI / 5, 0);
  root.add(tiltRing);

  // 4 Platform Signal Nodes
  const nodeGroup = new THREE.Group();
  const node1 = createBeaconNode([3.05, 0, 0], 0xff2d55, 0.24);
  const node2 = createBeaconNode([-3.05, 0, 0], 0xa78bfa, 0.24);
  const node3 = createBeaconNode([0, 2.85, 0.9], 0x34d399, 0.24);
  const node4 = createBeaconNode([0, -2.85, -0.9], 0x22d3ee, 0.24);
  nodeGroup.add(node1, node2, node3, node4);
  root.add(nodeGroup);

  // Ambient starfield using InstancedMesh
  const starCount = 140;
  const starMesh = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.028, 6, 6),
    new THREE.MeshBasicMaterial({ color: 0x94a3b8 }),
    starCount
  );
  const dummy = new THREE.Object3D();
  for (let i = 0; i < starCount; i++) {
    const r = 4.2 + ((i * 37) % 100) * 0.045;
    const theta = i * 2.399963;
    const phi = Math.acos(1 - (2 * (i + 0.5)) / starCount);
    dummy.position.set(
      r * Math.sin(phi) * Math.cos(theta),
      r * Math.sin(phi) * Math.sin(theta),
      r * Math.cos(phi)
    );
    const scale = 0.65 + (i % 5) * 0.18;
    dummy.scale.setScalar(scale);
    dummy.updateMatrix();
    starMesh.setMatrixAt(i, dummy.matrix);
  }
  starMesh.computeBoundingSphere();
  scene.add(starMesh);

  const posAttr = coreGeo.attributes.position as THREE.BufferAttribute;

  return {
    update(elapsed, delta) {
      // Gentle organic vertex ripple on inner core
      for (let i = 0; i < posAttr.count; i++) {
        const bx = basePositions[i * 3];
        const by = basePositions[i * 3 + 1];
        const bz = basePositions[i * 3 + 2];
        const wave =
          1 +
          0.065 * Math.sin(bx * 1.9 + elapsed * 0.9) *
            Math.cos(by * 1.7 - elapsed * 0.7);
        posAttr.setXYZ(i, bx * wave, by * wave, bz * wave);
      }
      posAttr.needsUpdate = true;
      coreGeo.computeVertexNormals();

      root.rotation.y += delta * 0.14;
      cageMesh.rotation.y -= delta * 0.18;
      cageMesh.rotation.x += delta * 0.06;
      nodeGroup.rotation.z += delta * 0.22;
      starMesh.rotation.y += delta * 0.025;
    },
  };
};

export const buildGlobeTrafficScene: SceneBuilder = (scene) => {
  const globeGroup = new THREE.Group();
  scene.add(globeGroup);

  // Inner solid ocean sphere
  const innerSphere = new THREE.Mesh(
    new THREE.SphereGeometry(0.94, 32, 32),
    new THREE.MeshStandardMaterial({
      color: 0x082f49,
      roughness: 0.45,
      metalness: 0.55,
      transparent: true,
      opacity: 0.72,
    })
  );
  globeGroup.add(innerSphere);

  // Outer cyan geodesic wireframe
  const wireGlobe = new THREE.Mesh(
    new THREE.SphereGeometry(1.02, 26, 26),
    new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      wireframe: true,
      roughness: 0.3,
      metalness: 0.6,
      transparent: true,
      opacity: 0.55,
    })
  );
  globeGroup.add(wireGlobe);

  // Equator & meridian accent rings
  const equator = createOrbitRing(1.18, 0.012, 0x38bdf8, 0.42);
  equator.rotation.x = Math.PI / 2;
  globeGroup.add(equator);

  const meridian = createOrbitRing(1.18, 0.01, 0x818cf8, 0.3);
  meridian.rotation.y = Math.PI / 4;
  globeGroup.add(meridian);

  // Regional traffic beacons on globe surface
  const beaconCoords: Array<{ pos: [number, number, number]; color: number }> = [
    { pos: [0.82, 0.48, 0.42], color: 0xff2d55 },
    { pos: [-0.82, -0.32, 0.48], color: 0x22d3ee },
    { pos: [0.32, -0.78, -0.58], color: 0xe1306c },
    { pos: [-0.36, 0.74, -0.58], color: 0x3b82f6 },
  ];

  const beacons: THREE.Group[] = [];
  beaconCoords.forEach(({ pos, color }) => {
    const b = createBeaconNode(pos, color, 0.075);
    globeGroup.add(b);
    beacons.push(b);
  });

  // Curved traffic arc connecting hubs
  for (let i = 0; i < beaconCoords.length; i++) {
    const start = new THREE.Vector3(...beaconCoords[i].pos);
    const end = new THREE.Vector3(...beaconCoords[(i + 1) % beaconCoords.length].pos);
    const mid = start.clone().add(end).multiplyScalar(0.5).normalize().multiplyScalar(1.42);
    const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
    const arcGeo = new THREE.TubeGeometry(curve, 24, 0.011, 6, false);
    const arcMat = new THREE.MeshBasicMaterial({
      color: beaconCoords[i].color,
      transparent: true,
      opacity: 0.65,
    });
    globeGroup.add(new THREE.Mesh(arcGeo, arcMat));
  }

  return {
    update(elapsed, delta) {
      globeGroup.rotation.y += delta * 0.32;
      beacons.forEach((b, idx) => {
        const s = 1 + 0.14 * Math.sin(elapsed * 2.5 + idx * 1.4);
        b.scale.setScalar(s);
      });
    },
  };
};

export const buildEngagementScene: SceneBuilder = (scene) => {
  const root = new THREE.Group();
  scene.add(root);

  // Outer retention lattice shell
  const lattice = new THREE.Mesh(
    new THREE.SphereGeometry(1.75, 24, 24),
    new THREE.MeshStandardMaterial({
      color: 0x334155,
      wireframe: true,
      roughness: 0.55,
      metalness: 0.45,
      side: THREE.DoubleSide,
    })
  );
  root.add(lattice);

  // Inner retention wave core
  const innerCore = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.85, 2),
    new THREE.MeshPhysicalMaterial({
      color: 0x0f172a,
      emissive: 0x10b981,
      emissiveIntensity: 0.22,
      roughness: 0.25,
      metalness: 0.75,
      clearcoat: 0.9,
    })
  );
  root.add(innerCore);

  // 3 orbital retention rings
  const ringA = createOrbitRing(1.95, 0.02, 0x34d399, 0.55);
  ringA.rotation.set(Math.PI / 3, 0.3, 0);
  const ringB = createOrbitRing(1.55, 0.018, 0xa78bfa, 0.48);
  ringB.rotation.set(-Math.PI / 4, 0.8, 0);
  root.add(ringA, ringB);

  const milestones = [
    createBeaconNode([1.45, 1.05, 0.45], 0x34d399, 0.15),
    createBeaconNode([-1.45, -1.05, -0.45], 0xa78bfa, 0.15),
    createBeaconNode([0.2, 1.55, -1.2], 0xf472b6, 0.15),
    createBeaconNode([-1.3, 0.45, 1.3], 0xfbbf24, 0.15),
  ];
  milestones.forEach((m) => root.add(m));

  return {
    update(_elapsed, delta) {
      root.rotation.y += delta * 0.26;
      innerCore.rotation.x += delta * 0.42;
      ringA.rotation.z += delta * 0.35;
      ringB.rotation.z -= delta * 0.28;
    },
  };
};

export const buildContentDNAScene: SceneBuilder = (scene) => {
  const root = new THREE.Group();
  scene.add(root);

  // Primary sculpted DNA manifold
  const dnaKnot = new THREE.Mesh(
    new THREE.TorusKnotGeometry(1.22, 0.28, 96, 20, 2, 3),
    new THREE.MeshPhysicalMaterial({
      color: 0x7c3aed,
      emissive: 0x3b0764,
      emissiveIntensity: 0.35,
      roughness: 0.25,
      metalness: 0.65,
      clearcoat: 0.9,
      side: THREE.DoubleSide,
    })
  );
  root.add(dnaKnot);

  // Secondary interwoven cyan filament
  const filament = new THREE.Mesh(
    new THREE.TorusKnotGeometry(1.22, 0.06, 80, 12, 3, 2),
    new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x0891b2,
      emissiveIntensity: 0.55,
      roughness: 0.2,
      metalness: 0.8,
    })
  );
  root.add(filament);

  const nodes = [
    createBeaconNode([-1.75, 1.35, 0], 0xff2d55, 0.2),
    createBeaconNode([1.75, -1.35, 0], 0x22d3ee, 0.2),
    createBeaconNode([0, 1.9, -1.15], 0xe1306c, 0.2),
    createBeaconNode([-1.65, -1.55, 1.1], 0x3b82f6, 0.2),
  ];
  nodes.forEach((n) => root.add(n));

  return {
    update(_elapsed, delta) {
      root.rotation.y += delta * 0.3;
      filament.rotation.z -= delta * 0.18;
    },
  };
};

export const buildGrowthRecommendationsScene: SceneBuilder = (scene) => {
  const root = new THREE.Group();
  scene.add(root);

  const manifold = new THREE.Mesh(
    new THREE.TorusKnotGeometry(1.12, 0.3, 84, 18),
    new THREE.MeshPhysicalMaterial({
      color: 0x0284c7,
      emissive: 0x0c4a6e,
      emissiveIntensity: 0.35,
      roughness: 0.24,
      metalness: 0.78,
      clearcoat: 0.8,
    })
  );
  root.add(manifold);

  const outerRing = createOrbitRing(1.92, 0.02, 0x38bdf8, 0.36);
  outerRing.rotation.x = Math.PI / 2.6;
  root.add(outerRing);

  const vectors = [
    createBeaconNode([0, 0, 0], 0x34d399, 0.22),
    createBeaconNode([1.65, 0.3, -1.35], 0xa78bfa, 0.18),
    createBeaconNode([-1.65, -0.3, 1.35], 0xf472b6, 0.18),
    createBeaconNode([0, 1.7, 0.2], 0xfbbf24, 0.18),
  ];
  vectors.forEach((v) => root.add(v));

  return {
    update(_elapsed, delta) {
      root.rotation.y += delta * 0.25;
      manifold.rotation.x += delta * 0.15;
      outerRing.rotation.z += delta * 0.3;
    },
  };
};

export const buildCreatorProfilesScene: SceneBuilder = (scene) => {
  const root = new THREE.Group();
  scene.add(root);

  const primaryTorus = new THREE.Mesh(
    new THREE.TorusGeometry(1.38, 0.32, 28, 64),
    new THREE.MeshPhysicalMaterial({
      color: 0x0f766e,
      emissive: 0x042f2e,
      emissiveIntensity: 0.3,
      roughness: 0.28,
      metalness: 0.72,
      clearcoat: 0.85,
    })
  );
  root.add(primaryTorus);

  const innerRing = createOrbitRing(0.85, 0.035, 0x2dd4bf, 0.7);
  innerRing.rotation.y = Math.PI / 3;
  root.add(innerRing);

  const nodeCoords: Array<{ pos: [number, number, number]; color: number }> = [
    { pos: [-1.7, 1.35, 0], color: 0xff2d55 },
    { pos: [1.7, -1.35, 0], color: 0x22d3ee },
    { pos: [0, 1.85, -1.1], color: 0xe1306c },
    { pos: [-1.75, -1.65, 1.05], color: 0x3b82f6 },
  ];

  nodeCoords.forEach(({ pos, color }) => {
    root.add(createBeaconNode(pos, color, 0.18));

    // Subtle spoke connecting archetype node to core
    const points = [new THREE.Vector3(0, 0, 0), new THREE.Vector3(...pos)];
    const spokeGeo = new THREE.BufferGeometry().setFromPoints(points);
    const spokeMat = new THREE.LineBasicMaterial({
      color,
      transparent: true,
      opacity: 0.35,
    });
    root.add(new THREE.Line(spokeGeo, spokeMat));
  });

  return {
    update(_elapsed, delta) {
      root.rotation.y += delta * 0.24;
      innerRing.rotation.x += delta * 0.38;
    },
  };
};
