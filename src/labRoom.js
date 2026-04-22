// ============================================================
// labRoom.js  –  Virtual Chemical Lab Room
// Usage:  import { createLabRoom } from "./labRoom.js";
//         createLabRoom(scene);
// Images must be in /public/:
//   periodic.jpg  einstein.jpg  curie.jpg  counter.jpg  cabinet.jpg
// ============================================================

import * as THREE from "three";

export function createLabRoom(scene) {

  // ── Texture Loader ──────────────────────────────────────────
  const loader = new THREE.TextureLoader();

  const periodicTex  = loader.load("/periodic.jpg");
  periodicTex.colorSpace = THREE.SRGBColorSpace;

  const photo1       = loader.load("/einstein.jpg");
  const photo2       = loader.load("/curie.jpg");
  const counterTex   = loader.load("/counter.jpg");
  const cabinetTex   = loader.load("/cabinet.jpg");

  photo1.colorSpace     = THREE.SRGBColorSpace;
  photo2.colorSpace     = THREE.SRGBColorSpace;
  counterTex.colorSpace = THREE.SRGBColorSpace;
  cabinetTex.colorSpace = THREE.SRGBColorSpace;

  // ── Lights ──────────────────────────────────────────────────
  const ambient = new THREE.AmbientLight(0xffffff, 2.2);
  scene.add(ambient);

  const mainLight = new THREE.DirectionalLight(0xffffff, 3);
  mainLight.position.set(8, 12, 7);
  mainLight.castShadow = true;
  mainLight.shadow.mapSize.set(2048, 2048);
  mainLight.shadow.camera.left   = -20;
  mainLight.shadow.camera.right  =  20;
  mainLight.shadow.camera.top    =  20;
  mainLight.shadow.camera.bottom = -20;
  mainLight.shadow.camera.near   =  1;
  mainLight.shadow.camera.far    =  50;
  scene.add(mainLight);

  const globalLight = new THREE.HemisphereLight(0xffffff, 0xffffff, 1.5);
  scene.add(globalLight);

  // Ceiling light panels
  function addCeilingPanel(x, z) {
    const panelMat = new THREE.MeshStandardMaterial({
      color: 0xffffff, emissive: 0xffffff,
      emissiveIntensity: 5, roughness: 0.2
    });
    const panel = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.08, 1.0), panelMat);
    panel.position.set(x, 9.25, z);
    scene.add(panel);

    const point = new THREE.PointLight(0xffffff, 2, 20);
    point.position.set(x, 8.9, z);
    scene.add(point);
  }

  addCeilingPanel(-5, -3);
  addCeilingPanel( 0, -3);
  addCeilingPanel( 5, -3);
  addCeilingPanel(-5,  2.5);
  addCeilingPanel( 0,  2.5);
  addCeilingPanel( 5,  2.5);

  // ── Materials ───────────────────────────────────────────────
  const wallMat = new THREE.MeshStandardMaterial({
    color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.15
  });

  const ceilingMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc, roughness: 0.96, metalness: 0.0
  });

  const counterMat = new THREE.MeshStandardMaterial({
    map: counterTex, color: 0xffffff, roughness: 0.52, metalness: 0.16
  });

  const cabinetMat = new THREE.MeshStandardMaterial({
    map: cabinetTex, color: 0xf7f7f7, roughness: 0.88, metalness: 0.02
  });

  const metalMat = new THREE.MeshStandardMaterial({
    color: 0xaab3bb, roughness: 0.28, metalness: 0.82
  });

  const darkMat = new THREE.MeshStandardMaterial({
    color: 0x1d2228, roughness: 0.8, metalness: 0.08
  });

  const screenMat = new THREE.MeshStandardMaterial({
    color: 0x132033, emissive: 0x08111c, emissiveIntensity: 0.65, roughness: 0.18
  });

  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x5a4632, roughness: 0.82
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xf5fbff, transparent: true, opacity: 0.16,
    transmission: 0.98, roughness: 0.01, metalness: 0.0, ior: 1.46, thickness: 0.2
  });

  const hoodGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0xf9fcff, transparent: true, opacity: 0.16,
    transmission: 0.98, roughness: 0.01, metalness: 0.0, ior: 1.46, thickness: 0.16
  });

  const hoodBodyMat  = new THREE.MeshStandardMaterial({ color: 0xf5f5f5, roughness: 0.88, metalness: 0.03 });
  const hoodTrimMat  = new THREE.MeshStandardMaterial({ color: 0xadb5bd, roughness: 0.3,  metalness: 0.82 });
  const hoodInnerMat = new THREE.MeshStandardMaterial({ color: 0x1c2127, roughness: 0.95, metalness: 0.02 });
  const redMat       = new THREE.MeshStandardMaterial({ color: 0xc84b4b, roughness: 0.62 });
  const trimMat      = new THREE.MeshStandardMaterial({ color: 0xd8dde3, roughness: 0.9 });

  const cupboardShellMat = new THREE.MeshStandardMaterial({ color: 0xf6f6f6, roughness: 0.65, metalness: 0.02 });
  const cupboardInnerMat = new THREE.MeshStandardMaterial({ color: 0xe8ebee, roughness: 0.98, metalness: 0.0 });

  // ── Helpers ─────────────────────────────────────────────────
  function box(w, h, d, mat) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.castShadow    = true;
    mesh.receiveShadow = true;
    return mesh;
  }

  function cyl(rt, rb, h, mat, seg = 24) {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
    mesh.castShadow    = true;
    mesh.receiveShadow = true;
    return mesh;
  }

  // ── Room Shell ──────────────────────────────────────────────
  const roomWidth  = 22;
  const roomHeight =  9.5;
  const roomDepth  = 18;

  const ceiling = box(roomWidth, 0.18, roomDepth, ceilingMat);
  ceiling.position.set(0, roomHeight, 0);
  scene.add(ceiling);

  const backWall = box(roomWidth, roomHeight, 0.2, wallMat);
  backWall.position.set(0, roomHeight / 2, -roomDepth / 2);
  scene.add(backWall);

  const leftWall = box(0.2, roomHeight, roomDepth, wallMat);
  leftWall.position.set(-roomWidth / 2, roomHeight / 2, 0);
  scene.add(leftWall);

  const rightWall = box(0.2, roomHeight, roomDepth, wallMat);
  rightWall.position.set(roomWidth / 2, roomHeight / 2, 0);
  scene.add(rightWall);

  // Periodic table poster (right wall)
  const periodic = new THREE.Mesh(
    new THREE.PlaneGeometry(12.0, 4.5),
    new THREE.MeshBasicMaterial({ map: periodicTex, side: THREE.DoubleSide })
  );
  periodic.position.set(10.85, 5.5, -1.7);
  periodic.rotation.y = -Math.PI / 2;
  scene.add(periodic);

  // Skirting trims
  const trim1 = box(roomWidth, 0.16, 0.08, trimMat);
  trim1.position.set(0, 0.08, -8.92);
  scene.add(trim1);

  const trim2 = box(0.08, 0.16, roomDepth, trimMat);
  trim2.position.set(-10.92, 0.08, 0);
  scene.add(trim2);

  const trim3 = box(0.08, 0.16, roomDepth, trimMat);
  trim3.position.set(10.92, 0.08, 0);
  scene.add(trim3);

  // ── Back Counter ────────────────────────────────────────────
  const backBase = box(10, 1.2, 1.0, cabinetMat);
  backBase.position.set(0, 0.6, -8);
  scene.add(backBase);

  const backTop = box(10.2, 0.12, 1.08, counterMat);
  backTop.position.set(0, 1.25, -8);
  scene.add(backTop);

  // Monitor
  const monitorStand = cyl(0.05, 0.06, 0.65, metalMat);
  monitorStand.position.set(0, 1.65, -7.55);
  scene.add(monitorStand);

  const monitorBase = box(0.8, 0.08, 0.35, metalMat);
  monitorBase.position.set(0, 1.28, -7.55);
  scene.add(monitorBase);

  const monitor = box(2.1, 1.2, 0.08, screenMat);
  monitor.position.set(0, 2.25, -7.6);
  scene.add(monitor);

  // ── Back-Left Cupboard ──────────────────────────────────────
  const cupboard = new THREE.Group();
  scene.add(cupboard);
  cupboard.position.set(-5.7, 0.0, -7.25);

  const CW = 3.0;   // cupboard width
  const CH = 4.9;   // cupboard height
  const CD = 0.95;  // cupboard depth

  const cupboardBack = box(CW, CH, 0.05, cupboardShellMat);
  cupboardBack.position.set(0, CH / 2, -CD / 2);
  cupboard.add(cupboardBack);

  const cupboardLeft = box(0.06, CH, CD, cupboardShellMat);
  cupboardLeft.position.set(-CW / 2, CH / 2, 0);
  cupboard.add(cupboardLeft);

  const cupboardRight = box(0.06, CH, CD, cupboardShellMat);
  cupboardRight.position.set(CW / 2, CH / 2, 0);
  cupboard.add(cupboardRight);

  const cupboardTop = box(CW, 0.06, CD, cupboardShellMat);
  cupboardTop.position.set(0, CH, 0);
  cupboard.add(cupboardTop);

  const cupboardBottom = box(CW, 0.08, CD, cupboardShellMat);
  cupboardBottom.position.set(0, 0, 0);
  cupboard.add(cupboardBottom);

  const cupboardInner = box(CW - 0.12, CH - 0.12, CD - 0.12, cupboardInnerMat);
  cupboardInner.position.set(0, CH / 2, -0.01);
  cupboard.add(cupboardInner);

  function createCupboardShelf(y) {
    const shelf = box(CW - 0.18, 0.04, CD - 0.16, cupboardShellMat);
    shelf.position.set(0, y, 0);
    cupboard.add(shelf);
  }
  createCupboardShelf(1.15);
  createCupboardShelf(2.3);
  createCupboardShelf(3.45);

  // Door pivots
  const leftPivot  = new THREE.Group();
  const rightPivot = new THREE.Group();
  cupboard.add(leftPivot);
  cupboard.add(rightPivot);
  leftPivot.position.set( -CW / 2, 0, CD / 2);
  rightPivot.position.set( CW / 2, 0, CD / 2);

  function createCupboardDoor(isLeft) {
    const doorGroup = new THREE.Group();

    const frameOuter = box(CW / 2, CH, 0.03, metalMat);
    frameOuter.position.set(isLeft ? CW / 4 : -CW / 4, CH / 2, 0);
    doorGroup.add(frameOuter);

    const glass = new THREE.Mesh(
      new THREE.BoxGeometry(CW / 2 - 0.16, CH - 0.18, 0.015),
      glassMat
    );
    glass.position.set(isLeft ? CW / 4 : -CW / 4, CH / 2, 0.015);
    glass.castShadow = glass.receiveShadow = true;
    doorGroup.add(glass);

    const handle = box(0.03, 0.42, 0.04, metalMat);
    handle.position.set(
      isLeft ? CW / 2 - 0.12 : -CW / 2 + 0.12,
      CH / 2,
      0.04
    );
    doorGroup.add(handle);

    return { doorGroup };
  }

  const leftDoorSet  = createCupboardDoor(true);
  const rightDoorSet = createCupboardDoor(false);
  leftPivot.add(leftDoorSet.doorGroup);
  rightPivot.add(rightDoorSet.doorGroup);

  // ── Dry Rack (right side) ───────────────────────────────────
  const dryRackPole1 = box(0.08, 1.8, 0.08, metalMat);
  dryRackPole1.position.set(7.3, 1.95, 2.6);
  scene.add(dryRackPole1);

  const dryRackPole2 = box(0.08, 1.8, 0.08, metalMat);
  dryRackPole2.position.set(9.8, 1.95, 2.6);
  scene.add(dryRackPole2);

  [1.4, 2.0, 2.6].forEach(y => {
    const s = box(2.7, 0.08, 0.65, cabinetMat);
    s.position.set(8.55, y, 2.6);
    scene.add(s);
  });

  // ── Fume Hood ───────────────────────────────────────────────
  const hoodGroup = new THREE.Group();
  scene.add(hoodGroup);
  hoodGroup.position.set(7.8, 0, -7.55);

  const hoodBody = box(2.7, 3.2, 1.45, hoodBodyMat);
  hoodBody.position.set(0, 1.6, 0);
  hoodGroup.add(hoodBody);

  const hoodInner = box(2.15, 1.9, 0.95, hoodInnerMat);
  hoodInner.position.set(0, 1.95, 0.12);
  hoodGroup.add(hoodInner);

  const hoodTopTrim = box(2.75, 0.08, 1.5, hoodTrimMat);
  hoodTopTrim.position.set(0, 3.18, 0);
  hoodGroup.add(hoodTopTrim);

  const hoodGlass = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.95, 0.03), hoodGlassMat);
  hoodGlass.position.set(0, 2.55, 0.72);
  hoodGlass.castShadow = hoodGlass.receiveShadow = true;
  hoodGroup.add(hoodGlass);

  const hoodFrontTrim = box(2.15, 0.05, 0.08, hoodTrimMat);
  hoodFrontTrim.position.set(0, 1.55, 0.68);
  hoodGroup.add(hoodFrontTrim);

  const hoodSideLeft = box(0.08, 1.2, 0.08, hoodTrimMat);
  hoodSideLeft.position.set(-1.04, 2.15, 0.68);
  hoodGroup.add(hoodSideLeft);

  const hoodSideRight = box(0.08, 1.2, 0.08, hoodTrimMat);
  hoodSideRight.position.set(1.04, 2.15, 0.68);
  hoodGroup.add(hoodSideRight);

  const hoodDuct = box(0.42, 1.0, 0.42, hoodTrimMat);
  hoodDuct.position.set(0, 4.1, 0);
  hoodGroup.add(hoodDuct);

  const ceilingDuct = box(0.62, 2.35, 0.62, hoodTrimMat);
  ceilingDuct.position.set(0, 6.55, 0);
  hoodGroup.add(ceilingDuct);

  // ── Safety Items ────────────────────────────────────────────
  const extinguisher = cyl(0.18, 0.18, 0.9, redMat);
  extinguisher.position.set(-9.7, 0.55, -4.8);
  scene.add(extinguisher);

  const extinguisherNeck = cyl(0.07, 0.07, 0.12, darkMat);
  extinguisherNeck.position.set(-9.7, 1.07, -4.8);
  scene.add(extinguisherNeck);

  const firstAid = box(0.82, 0.55, 0.15, cabinetMat);
  firstAid.position.set(9.7, 2.25, -2.5);
  scene.add(firstAid);

  const crossH = box(0.32, 0.09, 0.02, redMat);
  crossH.position.set(9.7, 2.25, -2.41);
  scene.add(crossH);

  const crossV = box(0.09, 0.32, 0.02, redMat);
  crossV.position.set(9.7, 2.25, -2.41);
  scene.add(crossV);

  // ── Photo Frames ────────────────────────────────────────────
  function createPhotoFrame(x, y, z, texture) {
    const frame = new THREE.Group();

    const outer = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.0, 0.08), frameMat);
    outer.castShadow = outer.receiveShadow = true;
    frame.add(outer);

    const photo = new THREE.Mesh(
      new THREE.PlaneGeometry(1.3, 1.7),
      new THREE.MeshStandardMaterial({ map: texture })
    );
    photo.position.z = 0.05;
    frame.add(photo);

    frame.position.set(x, y, z);
    scene.add(frame);
  }

  createPhotoFrame(-2.6, 4.1, -8.25, photo1);
  createPhotoFrame( 2.6, 4.1, -8.25, photo2);

  // ── Ceiling Fans ────────────────────────────────────────────
  function createRealisticFan(x, z) {
    const fan = new THREE.Group();

    const fanMetalMat = new THREE.MeshStandardMaterial({
      color: 0x626c75, roughness: 0.35, metalness: 0.85
    });
    const bladeMat = new THREE.MeshStandardMaterial({
      color: 0x2b3137, roughness: 0.55, metalness: 0.25
    });

    const cap = cyl(0.13, 0.13, 0.08, fanMetalMat, 24);
    cap.position.y = 0;
    fan.add(cap);

    const rod = cyl(0.028, 0.028, 0.55, fanMetalMat, 20);
    rod.position.y = -0.32;
    fan.add(rod);

    const motorTop = cyl(0.11, 0.14, 0.14, fanMetalMat, 28);
    motorTop.position.y = -0.63;
    fan.add(motorTop);

    const motorBottom = cyl(0.15, 0.11, 0.16, fanMetalMat, 28);
    motorBottom.position.y = -0.77;
    fan.add(motorBottom);

    function makeBlade(angle) {
      const bladeGroup = new THREE.Group();

      const arm = box(0.18, 0.025, 0.05, fanMetalMat);
      arm.position.set(0.15, -0.80, 0);
      bladeGroup.add(arm);

      const blade = new THREE.Mesh(
        new THREE.BoxGeometry(1.35, 0.018, 0.17),
        new THREE.MeshStandardMaterial({ color: 0x2b3137, roughness: 0.55, metalness: 0.25 })
      );
      blade.position.set(0.86, -0.81, 0);
      blade.rotation.z = -0.10;
      blade.castShadow = blade.receiveShadow = true;
      bladeGroup.add(blade);

      bladeGroup.rotation.y = angle;
      fan.add(bladeGroup);
    }

    makeBlade(0);
    makeBlade((Math.PI * 2) / 3);
    makeBlade((Math.PI * 4) / 3);

    fan.position.set(x, 9.28, z);
    scene.add(fan);
    return fan;
  }

  const fan1 = createRealisticFan(-3.6, -0.4);
  const fan2 = createRealisticFan( 3.6, -0.4);

  // ── Cupboard Door Interaction ────────────────────────────────
  // (Click on cupboard doors to open/close)
  const raycaster = new THREE.Raycaster();
  const mouse     = new THREE.Vector2();
  let leftOpen    = false;
  let rightOpen   = false;

  const leftTargets  = [];
  const rightTargets = [];

  leftDoorSet.doorGroup.traverse(o  => { if (o.isMesh) leftTargets.push(o); });
  rightDoorSet.doorGroup.traverse(o => { if (o.isMesh) rightTargets.push(o); });

  // We need the camera reference – it will be injected via the returned object
  let _camera = null;

  window.addEventListener("click", (e) => {
    if (!_camera) return;
    mouse.x = (e.clientX / window.innerWidth)  *  2 - 1;
    mouse.y = (e.clientY / window.innerHeight) * -2 + 1;
    raycaster.setFromCamera(mouse, _camera);

    if (raycaster.intersectObjects(leftTargets,  false).length > 0) leftOpen  = !leftOpen;
    if (raycaster.intersectObjects(rightTargets, false).length > 0) rightOpen = !rightOpen;
  });

  // ── Per-frame update (call from animate loop) ────────────────
  function update() {
    // Fans
    fan1.rotation.y += 0.022;
    fan2.rotation.y += 0.022;

    // Cupboard doors (smooth open/close)
    const leftTarget  = leftOpen  ? -Math.PI / 2.15 : 0;
    const rightTarget = rightOpen ?  Math.PI / 2.15 : 0;
    leftPivot.rotation.y  += (leftTarget  - leftPivot.rotation.y)  * 0.12;
    rightPivot.rotation.y += (rightTarget - rightPivot.rotation.y) * 0.12;
  }

  // Return helpers so main.js can drive the room
  return {
    /** Call once after camera is created: labRoom.setCamera(camera) */
    setCamera(cam) { _camera = cam; },
    /** Call every frame inside animate(): labRoom.update() */
    update
  };
}
