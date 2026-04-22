import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import "https://cdn.jsdelivr.net/npm/@mediapipe/hands/hands.js";
import "https://cdn.jsdelivr.net/npm/@mediapipe/camera_utils/camera_utils.js";
import { PourSystem } from "./pourSystem.js";
import { LiquidSystem } from "./liquidSystem.js";
import { createGestureController } from "./gestureController.js";
import { initUI } from "./uiController.js";
// ── NEW: lab room ──────────────────────────────────────────────
import { createLabRoom } from "./labRoom.js";

// ─────────────────────────────────────────────────────────────
const INTRO_DURATION_MS      = 4000;
const INTRO_HIDE_DURATION_MS = 1000;

function showIntro() {
  const style = document.createElement("style");
  style.textContent = `
    body { margin: 0; overflow: hidden; font-family: "Trebuchet MS", sans-serif; }
    .intro {
      position: fixed; inset: 0; display: grid; place-items: center;
      background: rgba(7,12,18,0.92); z-index: 20;
    }
    .title {
      color: #f2f7ff; font-size: clamp(2rem,6vw,5rem); letter-spacing: .08em;
      text-transform: uppercase;
      text-shadow: 0 0 10px rgba(255,255,255,.65), 0 0 25px rgba(185,215,255,.45);
      opacity: 0; filter: blur(18px); transform: scale(1.08);
      animation: smokeIn 1.2s ease-out forwards;
    }
    .intro.hide .title { animation: smokeOut 1s ease-in forwards; }
    .intro.hide        { animation: overlayGone 1s ease forwards; }
    @keyframes smokeIn {
      0%   { opacity:0; filter:blur(18px); transform:scale(1.08) translateY(10px); }
      55%  { opacity:1; filter:blur(2px);  transform:scale(1.01) translateY(0); }
      100% { opacity:1; filter:blur(0);    transform:scale(1); }
    }
    @keyframes smokeOut {
      0%   { opacity:1; filter:blur(0);    transform:scale(1); }
      100% { opacity:0; filter:blur(22px); transform:scale(1.12) translateY(-12px); }
    }
    @keyframes overlayGone { to { opacity:0; visibility:hidden; } }
  `;
  document.head.appendChild(style);

  const intro = document.createElement("section");
  intro.className = "intro";
  intro.id = "intro";
  intro.innerHTML = `<h1 class="title">Virtual Chemical Lab</h1>`;
  document.body.appendChild(intro);

  setTimeout(() => intro.classList.add("hide"), INTRO_DURATION_MS);
  setTimeout(() => { intro.remove(); style.remove(); initLab(); },
    INTRO_DURATION_MS + INTRO_HIDE_DURATION_MS);
}

// ─────────────────────────────────────────────────────────────
function initLab() {

  // ── Scene / Renderer ──────────────────────────────────────────
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xf1f5f9);

  // ── Camera ────────────────────────────────────────────────────
  // Placed inside the lab room (centre, slightly above table level)
  const camera = new THREE.PerspectiveCamera(
    60,
    window.innerWidth / window.innerHeight,
    0.1,
    1000
  );
  camera.position.set(0, 3, 10);   // inside the room, looking toward the back wall

  // ── Renderer ─────────────────────────────────────────────────
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled       = true;
  renderer.localClippingEnabled    = true;   // required for clip-plane liquid
  renderer.outputColorSpace        = THREE.SRGBColorSpace;
  renderer.toneMapping             = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure     = 1.2;
  document.body.appendChild(renderer.domElement);

  // ── Lab Room ─────────────────────────────────────────────────
  // This builds all walls, lights, furniture, fans, cupboards etc.
  const labRoom = createLabRoom(scene);
  labRoom.setCamera(camera);   // gives the room click-raycaster access to the camera

  // ── HUD: fill level ───────────────────────────────────────────
  const fillLevelDiv = document.createElement("div");
  Object.assign(fillLevelDiv.style, {
    position:"fixed", bottom:"20px", right:"20px",
    background:"rgba(0,0,0,.85)", color:"#4ade80",
    padding:"15px 25px", borderRadius:"10px",
    fontFamily:"monospace", fontSize:"18px", fontWeight:"bold",
    zIndex:"100", borderLeft:"4px solid #4ade80",
    boxShadow:"0 0 20px rgba(0,0,0,.5)", backdropFilter:"blur(5px)"
  });
  document.body.appendChild(fillLevelDiv);

  // ── HUD: reaction alert ───────────────────────────────────────
  const reactionDiv = document.createElement("div");
  Object.assign(reactionDiv.style, {
    position:"fixed", top:"20px", left:"50%", transform:"translateX(-50%)",
    background:"rgba(0,0,0,.85)", color:"#fbbf24",
    padding:"12px 30px", borderRadius:"12px",
    fontFamily:"monospace", fontSize:"16px", fontWeight:"bold",
    zIndex:"100", boxShadow:"0 0 20px rgba(251,191,36,.4)",
    display:"none", transition:"opacity .3s"
  });
  document.body.appendChild(reactionDiv);

  function showReaction(text) {
    reactionDiv.textContent = "⚡ " + text + " ⚡";
    reactionDiv.style.display  = "block";
    reactionDiv.style.opacity  = "1";
    clearTimeout(reactionDiv._timer);
    reactionDiv._timer = setTimeout(() => {
      reactionDiv.style.opacity = "0";
      setTimeout(() => { reactionDiv.style.display = "none"; }, 300);
    }, 10000);
  }

  function updateFillHUD(pct) {
    const p = Math.floor(pct * 100);
    fillLevelDiv.textContent = `🧪 Flask Fill Level: ${p}%`;
    const c = p > 80 ? "#ef4444" : p > 50 ? "#f59e0b" : "#4ade80";
    fillLevelDiv.style.color          = c;
    fillLevelDiv.style.borderLeftColor = c;
  }
  updateFillHUD(0);

  // ── OrbitControls ─────────────────────────────────────────────
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.target.set(0, 1, 0);   // look roughly at table level inside the room
  // Limit how far out the user can zoom so they stay inside the room
  controls.maxDistance = 18;
  controls.minDistance = 1;

  // ── State ─────────────────────────────────────────────────────
  const tubes       = [];
  let flask         = null;
  let flaskLiquid   = null;
  let pourSystem    = null;
  const flaskContents = [];

  let activePourColor = 0x4ade80;
  let activePourChem  = null;

  // ── Hand tracking ─────────────────────────────────────────────
  let hand1 = { x:.5, y:.5, closed:false };
  let hand2 = { x:.5, y:.5, closed:false };
  function handsDetected() { return hand1.closed || hand2.closed; }

  const video = document.createElement("video");
  video.style.transform = "scaleX(-1)";
  video.style.display   = "none";
  document.body.appendChild(video);

  const handsModel = new Hands({
    locateFile: f => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${f}`
  });
  handsModel.setOptions({
    maxNumHands:2, modelComplexity:1,
    minDetectionConfidence:.7, minTrackingConfidence:.6
  });

  // Hand skeleton overlay canvas
  const overlay = document.createElement("canvas");
  Object.assign(overlay.style, {
    position:"fixed", top:0, left:0, pointerEvents:"none"
  });
  overlay.width  = window.innerWidth;
  overlay.height = window.innerHeight;
  document.body.appendChild(overlay);
  const ctx2d = overlay.getContext("2d");

  function drawHands(arr) {
    ctx2d.clearRect(0, 0, overlay.width, overlay.height);
    if (!arr) return;
    const con = [
      [0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],
      [0,9],[9,10],[10,11],[11,12],[0,13],[13,14],[14,15],[15,16],
      [0,17],[17,18],[18,19],[19,20]
    ];
    arr.forEach(lm => {
      lm.forEach(p => {
        ctx2d.beginPath();
        ctx2d.arc((1-p.x)*overlay.width, p.y*overlay.height, 5, 0, 2*Math.PI);
        ctx2d.fillStyle = "#00ff00"; ctx2d.fill();
      });
      con.forEach(([a,b]) => {
        ctx2d.beginPath();
        ctx2d.moveTo((1-lm[a].x)*overlay.width, lm[a].y*overlay.height);
        ctx2d.lineTo((1-lm[b].x)*overlay.width, lm[b].y*overlay.height);
        ctx2d.strokeStyle = "#00ff00"; ctx2d.lineWidth = 2; ctx2d.stroke();
      });
    });
  }

  function isHoldGesture(lm) {
    const tips = [8,12,16,20];
    return tips.filter(t => lm[t].y > lm[t-2].y).length >= 3;
  }

  handsModel.onResults(results => {
    drawHands(results.multiHandLandmarks);
    hand1.closed = false; hand2.closed = false;
    if (!results.multiHandLandmarks) return;
    results.multiHandLandmarks.forEach((lm, i) => {
      const label = results.multiHandedness[i].label;
      const depth = Math.hypot(lm[5].x-lm[17].x, lm[5].y-lm[17].y);
      const fist  = isHoldGesture(lm);
      if (label === "Left")  { hand1.x=1-lm[9].x; hand1.y=lm[9].y; hand1.z=depth; hand1.closed=fist; }
      if (label === "Right") { hand2.x=1-lm[9].x; hand2.y=lm[9].y; hand2.closed=fist; }
    });
  });

  const camFeed = new Camera(video, {
    onFrame: async () => { await handsModel.send({ image: video }); },
    width:640, height:480
  });
  camFeed.start();

  // ── Floor & Lab Table ─────────────────────────────────────────
  // The lab room module creates walls/ceiling but NOT the experiment
  // table so we keep it here (the table the tubes/flask sit on).
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(30, 30),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: .9 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -1.5;
  floor.receiveShadow = true;
  scene.add(floor);

  const table = new THREE.Mesh(
    new THREE.BoxGeometry(14, .4, 6),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .6 })
  );
  table.position.y = -1.8;
  table.receiveShadow = true;
  scene.add(table);

  window.tubesGlobal       = tubes;
  window.flaskContentsGlobal = flaskContents;

  // ── Load Flask ────────────────────────────────────────────────
  const gltfLoader = new GLTFLoader();
  gltfLoader.load("/models/flask.glb", gltf => {
    flask = gltf.scene;
    flask.scale.set(1.3, 1.3, 1.3);
    flask.position.set(0, -1.9, 0);
    flask.traverse(child => {
      if (!child.isMesh) return;
      child.castShadow = child.receiveShadow = true;
      child.renderOrder = 1;
      child.material = new THREE.MeshPhysicalMaterial({
        transmission:0.95, roughness:0.1, thickness:0.3,
        ior:1.45, clearcoat:1,
        transparent:true, opacity:0.35,
        color:0xaaccff,
        depthWrite:false,
        side: THREE.DoubleSide
      });
    });
    scene.add(flask);

    flaskLiquid = new LiquidSystem(scene, flask, {
      fillSpeed : 0.02,
      smoothness: 0.10
    });
    pourSystem = new PourSystem(scene, { debug:false, streamWidth:0.1 });

    console.log("✅ Flask + LiquidSystem ready");

    initUI({
      flask,
      liquidSystem: flaskLiquid,
      setFlaskFillLevel: (v) => updateFillHUD(v)
    });
  });

  // ── Chemical definitions ──────────────────────────────────────
  const chemicals = [
    { formula:"HCl",  name:"Hydrochloric Acid", color:0x4ade80 },
    { formula:"NaOH", name:"Sodium Hydroxide",  color:0x60a5fa }
  ];

  const reactions = {
    "Hydrochloric Acid + Sodium Hydroxide": { label:"Neutralisation Reaction!", color:0x22c55e },
    "Sodium Hydroxide + Hydrochloric Acid": { label:"Neutralisation Reaction!", color:0x22c55e }
  };

  // ── Label helper ──────────────────────────────────────────────
  function createLabel(text, x, z) {
    const canvas = document.createElement("canvas");
    canvas.width = 512; canvas.height = 128;
    const c = canvas.getContext("2d");
    c.fillStyle = "white"; c.fillRect(0, 0, 512, 128);
    c.fillStyle = "#1e293b"; c.font = "bold 45px Arial";
    c.textAlign = "center"; c.fillText(text, 256, 70);
    const mat = new THREE.MeshBasicMaterial({
      map: new THREE.CanvasTexture(canvas), transparent: true
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 0.8), mat);
    mesh.position.set(x, -1.5, z);
    scene.add(mesh);
  }

  // ── Load Test Tubes ───────────────────────────────────────────
  const tubeLoader = new GLTFLoader();
  tubeLoader.load("/models/Testtube.glb", gltf => {
    const base = gltf.scene;
    const positions = [
      { x:-3.5, z:0, chemIndex:0 },
      { x: 3.5, z:0, chemIndex:1 }
    ];
    positions.forEach(pos => {
      const tube = base.clone(true);
      tube.scale.set(.15, .15, .15);
      tube.position.set(pos.x, -1.4, pos.z);
      tube.userData.initialPosition = tube.position.clone();

      const chem = chemicals[pos.chemIndex];
      tube.userData.chemical   = chem.name;
      tube.userData.chemColor  = chem.color;
      tube.userData.shouldPour = false;
      tube.userData.isPouring  = false;
      tube.userData.added      = false;

      createLabel(chem.name, pos.x, pos.z + 0.8);

      tube.traverse(child => {
        if (!child.isMesh) return;
        child.castShadow = child.receiveShadow = true;
        if (child.name.toLowerCase().includes("liquid")) {
          child.material = new THREE.MeshStandardMaterial({
            color:chem.color, roughness:.2, transparent:true, opacity:.95
          });
          child.renderOrder = 0;
        } else {
          child.material = new THREE.MeshPhysicalMaterial({
            transmission:1, transparent:true, opacity:.25,
            roughness:0, thickness:.4, ior:1.45, depthWrite:false
          });
          child.renderOrder = 1;
        }
      });

      scene.add(tube);
      tubes.push(tube);
    });
    console.log("✅ Tubes loaded");
  });

  // ── World position from hand ──────────────────────────────────
  function getHandWorldPosition() {
    const x = (hand1.x - .5) * 10;
    const y = (.5 - hand1.y) * 6;
    let   z = (hand1.z - .05) * 40;
    z = THREE.MathUtils.clamp(z, -5, 5);
    return new THREE.Vector3(x, y, z);
  }

  // ── Gesture controller ────────────────────────────────────────
  const gesture = createGestureController({
    tubes,
    getHandWorldPosition,
    checkTubeOverFlask: () => true,
    get hand1() { return hand1; },
    get hand2() { return hand2; },
    handsDetected,

    onPourStart: tube => {
      console.log("🔥 POUR START:", tube.userData.chemical);
      activePourColor = tube.userData.chemColor || 0x4ade80;
      activePourChem  = tube.userData.chemical;

      if (pourSystem && flask) {
        pourSystem.startPour(tube, flask, activePourColor);
      }

      if (flaskLiquid && !tube.userData.added) {
        const futureKey    = [...flaskContents, activePourChem].join(" + ");
        const reactionLabel = reactions[futureKey]
          ? reactions[futureKey].label
          : activePourChem;

        flaskLiquid.addLiquid(activePourColor, activePourChem, 1.0, reactionLabel);
        tube.userData.added = true;
        flaskContents.push(activePourChem);

        const key = flaskContents.join(" + ");
        if (reactions[key]) {
          showReaction(reactions[key].label);
          console.log("🌈 Reaction:", reactions[key].label);
        }
      }
    },

    onPourStop: tube => {
      console.log("⏹ POUR STOP:", tube.userData.chemical);
      activePourChem = null;
      if (pourSystem) pourSystem.stopPour(tube);
    },

    onTubeSelect:  tube => { console.log("📌 Picked:",    tube.userData.chemical); },
    onTubeRelease: tube => { console.log("📌 Released:", tube.userData.chemical); }
  });

  // ── Animation loop ────────────────────────────────────────────
  const clock = new THREE.Clock();

  function animate() {
    requestAnimationFrame(animate);
    const deltaTime = clock.getDelta();

    const isPouring = tubes.some(t => t.userData.shouldPour);

    if (flaskLiquid) {
      flaskLiquid.update(isPouring);
      updateFillHUD(flaskLiquid.getFillPercentage());
    }

    if (pourSystem) pourSystem.update(deltaTime);

    tubes.forEach(tube => {
      if (!tube.userData.shouldPour) {
        tube.quaternion.slerp(new THREE.Quaternion(), 0.08);
      }
      if (tube.userData.shouldPour) {
        tube.traverse(child => {
          if (child.isMesh && child.name.toLowerCase().includes("liquid")) {
            child.scale.y -= 0.008;
            if (child.scale.y < 0.05) child.scale.y = 0.05;
          }
        });
      }
    });

    gesture.update();

    // ── Update lab room (fans spin, cupboard doors animate) ───
    labRoom.update();

    controls.update();
    renderer.render(scene, camera);
  }

  animate();

  // ── Resize ────────────────────────────────────────────────────
  window.addEventListener("resize", () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    overlay.width  = window.innerWidth;
    overlay.height = window.innerHeight;
  });

  // ── Flask-level companion page API ────────────────────────────
  function syncLocalStorage() {
    if (!flaskLiquid) return;
    localStorage.setItem("flaskState", JSON.stringify({
      fillLevel : flaskLiquid.getFillPercentage(),
      chemicals : flaskLiquid.getContents(),
      isPouring : tubes.some(t => t.userData.shouldPour),
      reaction  : flaskContents.length >= 2 ? "Neutralisation Reaction! 🧪✨" : null
    }));
  }
  setInterval(syncLocalStorage, 500);
}

showIntro();