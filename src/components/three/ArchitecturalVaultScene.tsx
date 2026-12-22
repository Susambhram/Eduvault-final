import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

interface ArchitecturalVaultSceneProps {
  reducedMotion?: boolean;
  scrollProgress?: number;
}

// Pre-allocated math helpers outside render loop (Zero GC)
const _targetVec = new THREE.Vector3();
const _cursorLightGoal = new THREE.Vector3();

function createRadialShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 124);
    grad.addColorStop(0, 'rgba(6, 9, 7, 0.72)');
    grad.addColorStop(0.55, 'rgba(10, 14, 11, 0.34)');
    grad.addColorStop(1, 'rgba(23, 28, 25, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createParticleTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    grad.addColorStop(0, 'rgba(215, 243, 107, 1)');
    grad.addColorStop(0.4, 'rgba(215, 243, 107, 0.42)');
    grad.addColorStop(1, 'rgba(215, 243, 107, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBrushedMetalRoughnessMap(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#555555';
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 2) {
      const shade = 68 + ((y * 37) % 58);
      ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
      ctx.fillRect(0, y, 256, 1);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.anisotropy = maxAniso;
  return tex;
}

function createArchitecturalBumpMap(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 1800; i++) {
      const x = (i * 73) % 256;
      const y = (i * 137) % 256;
      const v = 96 + (i % 64);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(x, y, 2, 2);
    }
    ctx.strokeStyle = 'rgba(200,200,200,0.22)';
    ctx.lineWidth = 1;
    for (let g = 0; g <= 256; g += 32) {
      ctx.beginPath();
      ctx.moveTo(g, 0);
      ctx.lineTo(g, 256);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, g);
      ctx.lineTo(256, g);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.anisotropy = maxAniso;
  return tex;
}

function createOctagonShape(radius: number): THREE.Shape {
  const shape = new THREE.Shape();
  const sides = 8;
  for (let i = 0; i < sides; i++) {
    const angle = (i / sides) * Math.PI * 2 + Math.PI / 8;
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  return shape;
}

function createRingFrameShape(outerR: number, innerR: number): THREE.Shape {
  const outer = createOctagonShape(outerR);
  const hole = new THREE.Path();
  const sides = 8;
  for (let i = sides - 1; i >= 0; i--) {
    const angle = (i / sides) * Math.PI * 2 + Math.PI / 8;
    const x = Math.cos(angle) * innerR;
    const y = Math.sin(angle) * innerR;
    if (i === sides - 1) hole.moveTo(x, y);
    else hole.lineTo(x, y);
  }
  hole.closePath();
  outer.holes.push(hole);
  return outer;
}

export const ArchitecturalVaultScene: React.FC<ArchitecturalVaultSceneProps> = ({
  reducedMotion = false,
  scrollProgress = 0,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);

  const propsRef = useRef({ reducedMotion, scrollProgress });
  propsRef.current = { reducedMotion, scrollProgress };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      try {
        const probeCanvas = document.createElement('canvas');
        const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param) || '');
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    const width = container.clientWidth || 1280;
    const height = container.clientHeight || 680;

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';

    container.appendChild(renderer.domElement);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setWebglFailed(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x171c19);
    scene.fog = new THREE.FogExp2(0x171c19, 0.036);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
    const desktopOffset = width >= 960 ? 2.15 : 0;
    camera.position.set(desktopOffset * 0.35 + 0.5, 2.0, 8.8);

    // Damped OrbitControls (scroll zoom disabled so page scroll stays effortless)
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableZoom = false;
    controls.enablePan = false;
    controls.enableDamping = !isSoftwareGl && !propsRef.current.reducedMotion;
    controls.dampingFactor = 0.06;
    controls.maxPolarAngle = Math.PI * 0.62;
    controls.minPolarAngle = Math.PI * 0.25;
    controls.target.set(desktopOffset * 0.45, 0.12, 0);

    let userInteracted = false;
    let pointerDownPos = { x: 0, y: 0 };
    let impulseVelocity = 0;

    const onControlStart = () => {
      userInteracted = true;
    };
    controls.addEventListener('start', onControlStart);

    // 3-point warm/cool architectural lighting + interactive cursor spotlight
    const hemiLight = new THREE.HemisphereLight(0xdbe8ef, 0x171c19, 0.8);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xffe7cf, 2.3);
    keyLight.position.set(6.5, 8.5, 5.5);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 24;
    keyLight.shadow.camera.left = -6;
    keyLight.shadow.camera.right = 6;
    keyLight.shadow.camera.top = 6;
    keyLight.shadow.camera.bottom = -6;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xd7f36b, 1.45);
    rimLight.position.set(-5.0, 4.2, -4.5);
    scene.add(rimLight);

    const coreAccentLight = new THREE.PointLight(0xd7f36b, 2.4, 10, 2);
    coreAccentLight.position.set(desktopOffset, 0.4, 0);
    scene.add(coreAccentLight);

    const cursorLight = new THREE.PointLight(0xffdfb8, 1.9, 8.5, 2);
    cursorLight.position.set(desktopOffset + 1.2, 1.4, 3.2);
    scene.add(cursorLight);

    // Procedural linear surface maps with max anisotropy
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const brushedRoughTex = createBrushedMetalRoughnessMap(maxAniso);
    const slateBumpTex = createArchitecturalBumpMap(maxAniso);

    // Shared PBR Materials with deliberate roughness/metalness contrast
    const graphiteMat = new THREE.MeshStandardMaterial({
      color: 0x1d2420,
      roughness: 0.78,
      metalness: 0.22,
      bumpMap: slateBumpTex,
      bumpScale: 0.015,
    });
    const darkSteelMat = new THREE.MeshStandardMaterial({
      color: 0x2a332d,
      roughness: 0.34,
      metalness: 0.86,
      roughnessMap: brushedRoughTex,
    });
    const copperMat = new THREE.MeshStandardMaterial({
      color: 0xc47c51,
      roughness: 0.24,
      metalness: 0.92,
      roughnessMap: brushedRoughTex,
    });
    const forestMat = new THREE.MeshStandardMaterial({
      color: 0x315747,
      roughness: 0.52,
      metalness: 0.35,
    });
    const ivoryMat = new THREE.MeshStandardMaterial({
      color: 0xf3f0e6,
      roughness: 0.48,
      metalness: 0.1,
    });
    const limeEmissiveMat = new THREE.MeshStandardMaterial({
      color: 0xd7f36b,
      emissive: 0xd7f36b,
      emissiveIntensity: 1.35,
      roughness: 0.22,
      metalness: 0.12,
    });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xeaf2e3,
      metalness: 0.0,
      roughness: 0.08,
      transmission: isSoftwareGl ? 0 : 0.88,
      transparent: true,
      opacity: isSoftwareGl ? 0.38 : 1,
      ior: 1.55,
      thickness: 1.1,
      clearcoat: 1.0,
    });

    // Ground Contact Shadow Plane
    const shadowTex = createRadialShadowTexture();
    const shadowPlaneGeo = new THREE.PlaneGeometry(9.6, 9.6);
    const shadowPlaneMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.56,
    });
    const shadowPlane = new THREE.Mesh(shadowPlaneGeo, shadowPlaneMat);
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.set(desktopOffset, -2.25, 0);
    scene.add(shadowPlane);

    const vaultRoot = new THREE.Group();
    vaultRoot.position.set(desktopOffset, 0.15, 0);
    scene.add(vaultRoot);

    const geometriesToDispose: THREE.BufferGeometry[] = [shadowPlaneGeo];

    // 1. Stepped Octagonal Architectural Plinth + Turned LatheGeometry Spindle Pedestal
    const plinthGroup = new THREE.Group();
    const baseShape1 = createOctagonShape(2.85);
    const baseGeo1 = new THREE.ExtrudeGeometry(baseShape1, {
      depth: 0.22,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.04,
      bevelSegments: 2,
    });
    baseGeo1.rotateX(-Math.PI / 2);
    geometriesToDispose.push(baseGeo1);
    const baseMesh1 = new THREE.Mesh(baseGeo1, graphiteMat);
    baseMesh1.position.y = -2.2;
    baseMesh1.receiveShadow = true;
    plinthGroup.add(baseMesh1);

    const baseShape2 = createOctagonShape(2.15);
    const baseGeo2 = new THREE.ExtrudeGeometry(baseShape2, {
      depth: 0.16,
      bevelEnabled: true,
      bevelThickness: 0.03,
      bevelSize: 0.03,
      bevelSegments: 2,
    });
    baseGeo2.rotateX(-Math.PI / 2);
    geometriesToDispose.push(baseGeo2);
    const baseMesh2 = new THREE.Mesh(baseGeo2, darkSteelMat);
    baseMesh2.position.y = -1.96;
    baseMesh2.receiveShadow = true;
    plinthGroup.add(baseMesh2);

    const spindlePoints = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.58, 0.0),
      new THREE.Vector2(0.54, 0.12),
      new THREE.Vector2(0.28, 0.24),
      new THREE.Vector2(0.22, 0.62),
      new THREE.Vector2(0.42, 0.74),
      new THREE.Vector2(0.46, 0.84),
      new THREE.Vector2(0.0, 0.84),
    ];
    const spindleGeo = new THREE.LatheGeometry(spindlePoints, 28);
    geometriesToDispose.push(spindleGeo);
    const spindleMesh = new THREE.Mesh(spindleGeo, copperMat);
    spindleMesh.position.y = -1.78;
    spindleMesh.castShadow = !isSoftwareGl;
    spindleMesh.receiveShadow = !isSoftwareGl;
    plinthGroup.add(spindleMesh);

    const collarGeo = new THREE.TorusGeometry(1.75, 0.025, 12, 48);
    collarGeo.rotateX(Math.PI / 2);
    geometriesToDispose.push(collarGeo);
    const collarMesh = new THREE.Mesh(collarGeo, copperMat);
    collarMesh.position.y = -1.78;
    plinthGroup.add(collarMesh);
    vaultRoot.add(plinthGroup);

    // 2. Twelve Radial Archive Monolith Ribs (InstancedMesh)
    const ribCount = 12;
    const ribGeo = new THREE.BoxGeometry(0.14, 2.8, 0.34);
    geometriesToDispose.push(ribGeo);
    const ribInstanced = new THREE.InstancedMesh(ribGeo, forestMat, ribCount);
    ribInstanced.castShadow = !isSoftwareGl;
    ribInstanced.receiveShadow = !isSoftwareGl;
    const dummy = new THREE.Object3D();
    const ribColor = new THREE.Color();
    for (let i = 0; i < ribCount; i++) {
      const angle = (i / ribCount) * Math.PI * 2;
      const radius = 2.38;
      dummy.position.set(Math.cos(angle) * radius, -0.35, Math.sin(angle) * radius);
      dummy.rotation.set(0, -angle, 0);
      const scaleY = 0.88 + (i % 3) * 0.12;
      dummy.scale.set(1, scaleY, 1);
      dummy.updateMatrix();
      ribInstanced.setMatrixAt(i, dummy.matrix);
      ribColor.setHex(i % 2 === 0 ? 0x315747 : 0x26322b);
      ribInstanced.setColorAt(i, ribColor);
    }
    ribInstanced.instanceMatrix.needsUpdate = true;
    if (ribInstanced.instanceColor) ribInstanced.instanceColor.needsUpdate = true;
    ribInstanced.computeBoundingSphere();
    vaultRoot.add(ribInstanced);

    // 3. Outer Architectural Portal Frame
    const outerFrameGroup = new THREE.Group();
    const outerFrameShape = createRingFrameShape(2.45, 2.08);
    const outerFrameGeo = new THREE.ExtrudeGeometry(outerFrameShape, {
      depth: 0.22,
      bevelEnabled: true,
      bevelThickness: 0.035,
      bevelSize: 0.035,
      bevelSegments: 2,
    });
    outerFrameGeo.center();
    geometriesToDispose.push(outerFrameGeo);
    const outerFrameMesh = new THREE.Mesh(outerFrameGeo, darkSteelMat);
    outerFrameMesh.castShadow = !isSoftwareGl;
    outerFrameGroup.add(outerFrameMesh);

    const bracketGeo = new THREE.BoxGeometry(0.28, 0.14, 0.32);
    geometriesToDispose.push(bracketGeo);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const b = new THREE.Mesh(bracketGeo, copperMat);
      b.position.set(Math.cos(a) * 2.26, Math.sin(a) * 2.26, 0);
      b.rotation.z = a;
      outerFrameGroup.add(b);
    }
    vaultRoot.add(outerFrameGroup);

    // 4. Middle Gimbal Calibration Ring
    const midRingGroup = new THREE.Group();
    const midRingGeo = new THREE.TorusGeometry(1.62, 0.055, 18, 64);
    geometriesToDispose.push(midRingGeo);
    const midRingMesh = new THREE.Mesh(midRingGeo, copperMat);
    midRingMesh.castShadow = !isSoftwareGl;
    midRingGroup.add(midRingMesh);

    const innerLimeTrackGeo = new THREE.TorusGeometry(1.48, 0.016, 10, 64);
    geometriesToDispose.push(innerLimeTrackGeo);
    const innerLimeTrack = new THREE.Mesh(innerLimeTrackGeo, limeEmissiveMat);
    midRingGroup.add(innerLimeTrack);
    midRingGroup.rotation.set(0.32, 0.45, 0);
    vaultRoot.add(midRingGroup);

    // 5. Central Knowledge Prism Core
    const coreGroup = new THREE.Group();
    const crystalGeo = new THREE.OctahedronGeometry(0.86, 0);
    geometriesToDispose.push(crystalGeo);
    const crystalShell = new THREE.Mesh(crystalGeo, glassMat);
    crystalShell.renderOrder = 2;
    coreGroup.add(crystalShell);

    const innerCoreGeo = new THREE.IcosahedronGeometry(0.42, 0);
    geometriesToDispose.push(innerCoreGeo);
    const innerCore = new THREE.Mesh(innerCoreGeo, limeEmissiveMat);
    coreGroup.add(innerCore);

    const wireSourceGeo = new THREE.OctahedronGeometry(0.92, 0);
    const coreWireGeo = new THREE.EdgesGeometry(wireSourceGeo);
    wireSourceGeo.dispose();
    geometriesToDispose.push(coreWireGeo);
    const coreWireMat = new THREE.LineBasicMaterial({
      color: 0xd7f36b,
      transparent: true,
      opacity: 0.72,
    });
    const coreWire = new THREE.LineSegments(coreWireGeo, coreWireMat);
    coreGroup.add(coreWire);
    vaultRoot.add(coreGroup);

    // 6. Four Orbital Architectural Folios
    const folioGroup = new THREE.Group();
    const folioPlateGeo = new THREE.BoxGeometry(0.56, 0.74, 0.06);
    const folioSpineGeo = new THREE.BoxGeometry(0.08, 0.76, 0.08);
    const folioIndexGeo = new THREE.BoxGeometry(0.34, 0.04, 0.075);
    geometriesToDispose.push(folioPlateGeo, folioSpineGeo, folioIndexGeo);

    const folios: THREE.Group[] = [];
    for (let i = 0; i < 4; i++) {
      const f = new THREE.Group();
      const plate = new THREE.Mesh(folioPlateGeo, i % 2 === 0 ? ivoryMat : darkSteelMat);
      plate.castShadow = !isSoftwareGl;
      const spine = new THREE.Mesh(folioSpineGeo, copperMat);
      spine.position.x = -0.26;
      const indexBar = new THREE.Mesh(folioIndexGeo, limeEmissiveMat);
      indexBar.position.set(0.04, 0.22, 0);
      f.add(plate, spine, indexBar);

      const angle = (i / 4) * Math.PI * 2;
      f.position.set(Math.cos(angle) * 2.05, i % 2 === 0 ? 0.38 : -0.32, Math.sin(angle) * 1.45);
      f.rotation.y = -angle + Math.PI / 4;
      folios.push(f);
      folioGroup.add(f);
    }
    vaultRoot.add(folioGroup);

    // 7. Illuminated Geometric Pathways (TubeGeometry)
    const pathwayGroup = new THREE.Group();
    const pathwayMat = new THREE.MeshStandardMaterial({
      color: 0xd7f36b,
      emissive: 0xd7f36b,
      emissiveIntensity: 0.75,
      roughness: 0.3,
      metalness: 0.2,
    });
    for (let i = 0; i < 4; i++) {
      const angle = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(Math.cos(angle) * 2.3, -1.35, Math.sin(angle) * 2.3),
        new THREE.Vector3(Math.cos(angle) * 1.4, -0.45, Math.sin(angle) * 1.4),
        new THREE.Vector3(Math.cos(angle) * 0.55, 0.05, Math.sin(angle) * 0.55),
      ]);
      const tubeGeo = new THREE.TubeGeometry(curve, 24, 0.014, 6, false);
      geometriesToDispose.push(tubeGeo);
      pathwayGroup.add(new THREE.Mesh(tubeGeo, pathwayMat));
    }
    vaultRoot.add(pathwayGroup);

    // 8. Atmospheric Dust Motes spanning across the full hero width
    const moteCount = isSoftwareGl ? 65 : 170;
    const motePos = new Float32Array(moteCount * 3);
    for (let i = 0; i < moteCount; i++) {
      motePos[i * 3] = (Math.random() - 0.5) * 16.0;
      motePos[i * 3 + 1] = (Math.random() - 0.5) * 7.2;
      motePos[i * 3 + 2] = (Math.random() - 0.5) * 8.5;
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
    geometriesToDispose.push(moteGeo);
    const moteTex = createParticleTexture();
    const moteMat = new THREE.PointsMaterial({
      size: 0.085,
      map: moteTex,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const motes = new THREE.Points(moteGeo, moteMat);
    scene.add(motes);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    let pointerX = 0;
    let pointerY = 0;
    let currentOffset = desktopOffset;

    const onPointerMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      pointerX = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      pointerY = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    };
    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };
    const onPointerUp = (e: PointerEvent) => {
      const dx = e.clientX - pointerDownPos.x;
      const dy = e.clientY - pointerDownPos.y;
      if (dx * dx + dy * dy < 36 && !propsRef.current.reducedMotion) {
        // Gentle kinetic spin impulse on click
        impulseVelocity = Math.min(impulseVelocity + 2.4, 4.2);
      }
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    renderer.domElement.addEventListener('pointerdown', onPointerDown, { passive: true });
    renderer.domElement.addEventListener('pointerup', onPointerUp, { passive: true });

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (w <= 0 || h <= 0) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const ro = new ResizeObserver(handleResize);
    ro.observe(container);

    let frameId = 0;
    let disposed = false;
    let accumulatedSpin = 0;
    let lastTime = performance.now();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick(now: number) {
      if (disposed) return;
      const dt = Math.min((now - lastTime) / 1000, 0.1);
      lastTime = now;
      const elapsed = now * 0.001;
      const { reducedMotion: rm, scrollProgress: sp } = propsRef.current;

      controls.enableDamping = !isSoftwareGl && !rm;

      // Keep centerpiece nicely positioned right of copy on desktop
      const targetOffset = (container?.clientWidth || 1280) >= 960 ? 2.15 : 0;
      currentOffset = THREE.MathUtils.damp(currentOffset, targetOffset, 5, dt);
      vaultRoot.position.x = currentOffset;
      shadowPlane.position.x = currentOffset;
      coreAccentLight.position.x = currentOffset;

      // Damped kinetic spin impulse from click interaction
      impulseVelocity = THREE.MathUtils.damp(impulseVelocity, 0, 2.8, dt);
      accumulatedSpin += impulseVelocity * dt;
      limeEmissiveMat.emissiveIntensity = 1.35 + impulseVelocity * 0.35;
      coreAccentLight.intensity = 2.4 + impulseVelocity * 0.9;

      // Smooth cursor-tracking specular spotlight across metallic & crystal edges
      _cursorLightGoal.set(
        currentOffset + pointerX * 3.2,
        1.1 - pointerY * 2.2,
        3.4,
      );
      cursorLight.position.lerp(_cursorLightGoal, 1 - Math.exp(-6 * dt));

      // Subtle scroll depth separation
      outerFrameGroup.position.z = THREE.MathUtils.damp(outerFrameGroup.position.z, -sp * 0.95, 5, dt);
      midRingGroup.position.z = THREE.MathUtils.damp(midRingGroup.position.z, sp * 0.55, 5, dt);
      coreGroup.position.y = THREE.MathUtils.damp(coreGroup.position.y, sp * 0.45, 5, dt);

      if (!rm) {
        outerFrameGroup.rotation.z = elapsed * 0.07 + accumulatedSpin * 0.25 + sp * 0.45;
        midRingGroup.rotation.y = elapsed * 0.18 + accumulatedSpin * 0.85;
        midRingGroup.rotation.x = 0.32 + Math.sin(elapsed * 0.4) * 0.08;
        coreGroup.rotation.y = -elapsed * 0.28 - accumulatedSpin * 1.1;
        coreGroup.rotation.x = Math.sin(elapsed * 0.5) * 0.12;
        folioGroup.rotation.y = elapsed * 0.14 + accumulatedSpin * 0.35;
        motes.rotation.y = elapsed * 0.025;
        // Magnetic gentle tilt following pointer
        vaultRoot.rotation.x = THREE.MathUtils.damp(vaultRoot.rotation.x, pointerY * 0.08, 4.5, dt);
        vaultRoot.rotation.z = THREE.MathUtils.damp(vaultRoot.rotation.z, -pointerX * 0.06, 4.5, dt);
      } else {
        midRingGroup.rotation.y = 0.45;
      }

      folios.forEach((f, idx) => {
        const baseAngle = (idx / 4) * Math.PI * 2;
        const r = 2.05 + sp * 0.42;
        const yOffset = idx % 2 === 0 ? 0.38 : -0.32;
        const bob = rm ? 0 : Math.sin(elapsed * 1.2 + idx * 1.4) * 0.09;
        f.position.x = Math.cos(baseAngle) * r;
        f.position.z = Math.sin(baseAngle) * (1.45 + sp * 0.3);
        f.position.y = yOffset + bob;
      });

      if (!userInteracted) {
        const targetCamX = currentOffset * 0.35 + 0.5 + pointerX * 0.42;
        const targetCamY = 2.0 - pointerY * 0.28 - sp * 0.65;
        const targetCamZ = 8.8 - sp * 0.6;
        camera.position.x = THREE.MathUtils.damp(camera.position.x, targetCamX, 4.5, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, targetCamY, 4.5, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, targetCamZ, 4.5, dt);
        _targetVec.set(currentOffset * 0.45, 0.12 - sp * 0.2, 0);
        controls.target.lerp(_targetVec, 1 - Math.exp(-4.5 * dt));
      }

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(() => tick(performance.now()));
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    frameId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      ro.disconnect();
      controls.removeEventListener('start', onControlStart);
      controls.dispose();
      window.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      geometriesToDispose.forEach((g) => g.dispose());
      [
        graphiteMat,
        darkSteelMat,
        copperMat,
        forestMat,
        ivoryMat,
        limeEmissiveMat,
        glassMat,
        shadowPlaneMat,
        pathwayMat,
        moteMat,
        coreWireMat,
      ].forEach((m) => m.dispose());
      shadowTex.dispose();
      moteTex.dispose();
      brushedRoughTex.dispose();
      slateBumpTex.dispose();
      envTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  if (webglFailed) {
    return (
      <div className="relative w-full h-full flex items-center justify-end pr-12 bg-[#171C19] overflow-hidden">
        <svg viewBox="0 0 600 500" className="w-full max-w-xl h-auto opacity-85" aria-hidden="true">
          <polygon points="300,60 470,158 470,354 300,452 130,354 130,158" fill="none" stroke="#315747" strokeWidth="2" />
          <polygon points="300,108 428,182 428,330 300,404 172,330 172,182" fill="none" stroke="#C47C51" strokeWidth="1.5" />
          <circle cx="300" cy="256" r="88" fill="none" stroke="#D7F36B" strokeWidth="1.5" strokeDasharray="6 6" />
          <polygon points="300,186 360,256 300,326 240,256" fill="#315747" fillOpacity="0.35" stroke="#D7F36B" strokeWidth="2" />
        </svg>
      </div>
    );
  }

  return (
    <div
      ref={mountRef}
      className="w-full h-full cursor-grab active:cursor-grabbing"
      aria-hidden="true"
    />
  );
};
