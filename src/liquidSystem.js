/**
 * liquidSystem.js  –  v2  (clipping-plane fill + reaction FX)
 *
 * HOW IT WORKS
 * ─────────────
 * 1. We build a "liquid blob" that is slightly smaller than the flask interior
 *    using a LatheGeometry that mirrors the Erlenmeyer shape.
 * 2. A single horizontal THREE.Plane clips everything above the current fill height.
 *    renderer.localClippingEnabled = true  (already set in main.js).
 * 3. Fill rises by moving the clip plane upward each frame.
 * 4. When a second chemical is added we:
 *    – blend the two colours with THREE.Color.lerp
 *    – spawn upward bubble particles inside the flask
 *    – add a point-light glow that pulses then fades
 */

import * as THREE from "three";

// ─────────────────────────────────────────────
//  Helper: blend two hex colours 50/50
// ─────────────────────────────────────────────
function blendColors(hexA, hexB, t = 0.5) {
  const a = new THREE.Color(hexA);
  const b = new THREE.Color(hexB);
  return a.lerp(b, t).getHex();
}

// ─────────────────────────────────────────────
//  ReactionFX  –  smoke + bubbles + glow + floating label
// ─────────────────────────────────────────────
class ReactionFX {
  constructor(scene) {
    this.scene    = scene;
    this.particles = [];   // both bubbles and smoke puffs
    this.active   = false;
    this.duration = 0;
    this.origin   = new THREE.Vector3();
    this.color    = 0xffffff;

    // Pulsing point light
    this.glow = new THREE.PointLight(0xffffff, 0, 6);
    this.scene.add(this.glow);

    // Floating label (created on trigger, removed when done)
    this._label = null;
    this._labelLife = 0;
    this._labelMaxLife = 0;
  }

  // ── public ──────────────────────────────────

  trigger(worldOrigin, color, reactionName = "Chemical Reaction!", durationFrames = 240) {
    this.active    = true;
    this.duration  = durationFrames;
    this.origin.copy(worldOrigin);
    this.color     = color;

    this.glow.color.setHex(color);
    this.glow.position.copy(worldOrigin);
    this.glow.distance = 8;

    // Burst of immediate particles
    for (let i = 0; i < 18; i++) this._spawnBubble(true);
    for (let i = 0; i < 6;  i++) this._spawnSmoke(true);

    // Floating 3-D label above the flask
    this._spawnLabel(worldOrigin, reactionName, color);
  }

  update() {
    const now = Date.now();

    // ── Spawn continuously while active ──
    if (this.active && this.duration > 0) {
      this.duration--;

      if (Math.random() < 0.55) this._spawnBubble(false);
      if (Math.random() < 0.22) this._spawnSmoke(false);

      // Pulsing glow — brightest at start, fades out
      const t = this.duration / 240;
      this.glow.intensity = 5 * t * (0.7 + 0.3 * Math.sin(now * 0.015));

      if (this.duration === 0) {
        this.active = false;
        this.glow.intensity = 0;
      }
    }

    // ── Update particles ──
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life--;

      p.mesh.position.x += p.vx;
      p.mesh.position.y += p.vy;
      p.mesh.position.z += p.vz;

      const alpha = p.life / p.maxLife;

      if (p.type === 'bubble') {
        p.mesh.material.opacity = alpha * 0.82;
        p.mesh.scale.setScalar(0.6 + (1 - alpha) * 0.6);
      } else {
        // smoke: starts small, expands, fades
        const growPhase = Math.min(1, (p.maxLife - p.life) / (p.maxLife * 0.3));
        p.mesh.material.opacity = alpha * 0.18 * growPhase;
        p.mesh.scale.setScalar(1 + (1 - alpha) * 3.5);
      }

      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        p.mesh.geometry.dispose();
        p.mesh.material.dispose();
        this.particles.splice(i, 1);
      }
    }


  }

  dispose() {
    this.particles.forEach(p => {
      this.scene.remove(p.mesh);
      p.mesh.geometry.dispose();
      p.mesh.material.dispose();
    });
    this.particles = [];
    this.scene.remove(this.glow);
    if (this._label) {
      this.scene.remove(this._label);
      this._label.geometry.dispose();
      this._label.material.dispose();
      this._label = null;
    }
  }

  // ── private ─────────────────────────────────

  _spawnBubble(burst) {
    const r   = 0.03 + Math.random() * 0.07;
    const geo = new THREE.SphereGeometry(r, 10, 10);
    const col = new THREE.Color(this.color).lerp(new THREE.Color(0xffffff), 0.4);
    const mat = new THREE.MeshPhysicalMaterial({
      color       : col,
      transparent : true,
      opacity     : 0.8,
      roughness   : 0.05,
      transmission: 0.4,
      depthWrite  : false,
    });
    const mesh = new THREE.Mesh(geo, mat);

    const spread = burst ? 0.5 : 0.28;
    mesh.position.set(
      this.origin.x + (Math.random() - 0.5) * spread,
      this.origin.y + Math.random() * (burst ? 0.4 : 0.15),
      this.origin.z + (Math.random() - 0.5) * spread
    );
    this.scene.add(mesh);

    const life = 35 + Math.floor(Math.random() * 50);
    this.particles.push({
      mesh, type: 'bubble',
      vx: (Math.random() - 0.5) * (burst ? 0.025 : 0.008),
      vy: 0.018 + Math.random() * 0.025,
      vz: (Math.random() - 0.5) * (burst ? 0.025 : 0.008),
      life, maxLife: life
    });
  }

  _spawnSmoke(burst) {
    const r   = 0.12 + Math.random() * 0.10;
    const geo = new THREE.SphereGeometry(r, 10, 10);
    // Smoke is white/grey, slightly tinted with reaction colour
const smokeCol = new THREE.Color(0xffffff).lerp(new THREE.Color(this.color), 0.15);
    const mat = new THREE.MeshStandardMaterial({
      color      : smokeCol,
      transparent: true,
      opacity    : 1,
      roughness  : 1,
      depthWrite : false,
    });
    const mesh = new THREE.Mesh(geo, mat);

    const spread = burst ? 0.4 : 0.22;
    mesh.position.set(
      this.origin.x + (Math.random() - 0.5) * spread,
      this.origin.y + 0.1 + Math.random() * (burst ? 0.5 : 0.2),
      this.origin.z + (Math.random() - 0.5) * spread
    );
    this.scene.add(mesh);

    const life = 70 + Math.floor(Math.random() * 80);
    this.particles.push({
      mesh, type: 'smoke',
      vx: (Math.random() - 0.5) * 0.006,
      vy: 0.008 + Math.random() * 0.010,
      vz: (Math.random() - 0.5) * 0.006,
      life, maxLife: life
    });
  }

  _spawnLabel(worldOrigin, text, color) {
    // Remove any previous label
    if (this._label) {
      this.scene.remove(this._label);
      this._label.geometry.dispose();
      this._label.material.map.dispose();
      this._label.material.dispose();
      this._label = null;
    }

    // Draw text onto a canvas
    const W = 640, H = 160;
    const canvas  = document.createElement('canvas');
    canvas.width  = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');

    // Background pill
    const hexStr = '#' + new THREE.Color(color).getHexString();
    ctx.clearRect(0, 0, W, H);
    ctx.beginPath();
    ctx.roundRect(8, 8, W - 16, H - 16, 28);
    ctx.fillStyle = 'rgba(0,0,0,0.62)';
    ctx.fill();
    ctx.strokeStyle = hexStr;
    ctx.lineWidth   = 4;
    ctx.stroke();

    // ⚗ icon
    ctx.font      = 'bold 52px serif';
    ctx.textAlign = 'left';
    ctx.fillStyle = hexStr;
    ctx.fillText('⚗', 22, 105);

    // Reaction name
    ctx.font      = 'bold 42px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    // glow
    ctx.shadowColor = hexStr;
    ctx.shadowBlur  = 18;
    ctx.fillText(text, W / 2 + 20, 102);
    ctx.shadowBlur = 0;

    const texture  = new THREE.CanvasTexture(canvas);
    const geo      = new THREE.PlaneGeometry(3.2, 0.8);
    const mat      = new THREE.MeshBasicMaterial({
      map        : texture,
      transparent: true,
      opacity    : 0,
      depthWrite : false,
      side       : THREE.DoubleSide,
    });

    this._label = new THREE.Mesh(geo, mat);
    this._label.position.set(
      worldOrigin.x,
      worldOrigin.y + 1.2,   // float above flask opening
      worldOrigin.z + 0.5    // slightly toward camera
    );
    this._label.renderOrder = 999;
    this.scene.add(this._label);


  }
}

// ─────────────────────────────────────────────
//  LiquidSystem  –  main export
// ─────────────────────────────────────────────
export class LiquidSystem {
  /**
   * @param {THREE.Scene}  scene
   * @param {THREE.Object3D} flask   – the loaded GLTF flask group
   * @param {object} options
   */
  constructor(scene, flask, options = {}) {
    this.scene  = scene;
    this.flask  = flask;

    this.currentFillLevel = 0;   // 0 – 1
    this.targetFillLevel  = 0;
    this.maxFillLevel     = 0.92;

    this.liquidColor    = 0x4ade80;
    this.liquidContents = [];     // chemical names

    this.config = {
      fillSpeed  : 0.018,   // fill added per frame while pouring
      smoothness : 0.08,    // lerp factor for smooth rise
      ...options
    };

    // Clip plane — normal points DOWN (0,-1,0).
    // Three.js KEEPS fragments where: dot(normal, p) + constant >= 0
    //   → dot((0,-1,0), p) + constant >= 0
    //   → -y + constant >= 0
    //   → y <= constant
    // So setting constant = worldFillHeight keeps every fragment
    // whose world-Y is AT OR BELOW the fill line.  ✓ gravity-correct.
    // At fill=0 constant = _liquidBottom  → nothing above the base is kept.
    // At fill=1 constant = _liquidTop     → entire flask interior is kept.
    this.clipPlane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0);

    this._liquidMesh   = null;
    this._liquidBottom = 0;   // world-y of flask base interior
    this._liquidTop    = 0;   // world-y of flask neck (100 % fill)

    this._reactionFX = new ReactionFX(scene);

    this._build();
  }

  // ── public API ────────────────────────────────

  /** Call every time a pour starts (or continuously while pouring) */
  addLiquid(hexColor, chemicalName = null, amount = 1.0, reactionName = null) {
    const isNewChemical =
      chemicalName && !this.liquidContents.includes(chemicalName);

    // colour blend
    if (isNewChemical && this.liquidContents.length > 0) {
      this.liquidColor = blendColors(this.liquidColor, hexColor, 0.5);
    } else if (this.liquidContents.length === 0) {
      this.liquidColor = hexColor;
    }

    if (isNewChemical) {
      this.liquidContents.push(chemicalName);

      // trigger reaction effect on 2nd+ chemical
      if (this.liquidContents.length >= 2) {
        const worldPos = new THREE.Vector3(
  this.flask.position.x,
  this._liquidTop - 0.05,
  this.flask.position.z
);
        const label = reactionName || (this.liquidContents.join(' + '));
        this._reactionFX.trigger(worldPos, this.liquidColor, label, 240);
      }
    }

    this.targetFillLevel = Math.min(
      this.targetFillLevel + amount * this.config.fillSpeed,
      this.maxFillLevel
    );

    this._updateMaterialColor();
    return this.currentFillLevel;
  }

  /** Call once per frame from animate() */
  update(isPouring = false) {
    if (!this._liquidMesh) return this.currentFillLevel;

    if (isPouring) {
      this.targetFillLevel = Math.min(
        this.targetFillLevel + this.config.fillSpeed,
        this.maxFillLevel
      );
      // Make liquid visible when pouring starts
      if (this.targetFillLevel > 0.01) {
        this._liquidMesh.visible = true;
      }
    }

    // smooth lerp
    this.currentFillLevel +=
      (this.targetFillLevel - this.currentFillLevel) * this.config.smoothness;
    this.currentFillLevel = THREE.MathUtils.clamp(
      this.currentFillLevel, 0, this.maxFillLevel
    );

    this._applyClipPlane();
    this._reactionFX.update();

    return this.currentFillLevel;
  }

  getColor()          { return this.liquidColor; }
  getContents()       { return [...this.liquidContents]; }
  getFillPercentage() { return this.currentFillLevel; }
  hasLiquid()         { return this.currentFillLevel > 0.02; }

  // ✅ NEW RESET METHOD - Fixes Issue 1
  reset() {
    console.log("🧹 Resetting LiquidSystem...");
    
    // 1. Reset fill levels
    this.currentFillLevel = 0;
    this.targetFillLevel = 0;
    
    // 2. Clear chemical contents
    this.liquidContents = [];
    
    // 3. Reset color to default (green)
    this.liquidColor = 0x4ade80;
    
    // 4. Update material color
    this._updateMaterialColor();
    
    // 5. Apply clip plane to hide liquid
    this._applyClipPlane();
    
    // 6. Hide liquid mesh if fill level is zero
    if (this._liquidMesh) {
      this._liquidMesh.visible = false;
      // Force material update
      this._liquidMesh.material.needsUpdate = true;
    }
    
    // 7. Clear any active reaction effects
    if (this._reactionFX) {
      this._reactionFX.dispose();
      // Re-initialize reaction FX
      this._reactionFX = new ReactionFX(this.scene);
    }
    
    console.log("✅ LiquidSystem reset complete - Flask is empty");
  }

  clear() {
    this.targetFillLevel  = 0;
    this.currentFillLevel = 0;
    this.liquidContents   = [];
    this.liquidColor      = 0x4ade80;
    this._applyClipPlane();
    this._updateMaterialColor();
  }

  dispose() {
    if (this._liquidMesh) {
      this.flask.remove(this._liquidMesh);
      this._liquidMesh.geometry.dispose();
      this._liquidMesh.material.dispose();
    }
    this._reactionFX.dispose();
  }

  // ── private ───────────────────────────────────

  /**
   * Clone the actual flask mesh geometry so the liquid perfectly
   * matches the inner shape of the glass. Scale slightly inward (0.92)
   * so it sits just inside the glass walls.
   * Clip plane logic, fill system, and reaction system are untouched.
   */
  _build() {
    if (!this.flask) return;

    this.flask.updateWorldMatrix(true, true);

    // ── 1. Find the largest mesh on the flask (the body) ─────────
    let flaskMesh   = null;
    let largestVol  = -Infinity;

    this.flask.traverse(child => {
      if (!child.isMesh || !child.geometry) return;
      child.geometry.computeBoundingBox();
      const s   = child.geometry.boundingBox.getSize(new THREE.Vector3());
      const vol = s.x * s.y * s.z;
      if (vol > largestVol) { largestVol = vol; flaskMesh = child; }
    });

    if (!flaskMesh) {
      console.warn("LiquidSystem: no mesh found on flask");
      return;
    }

    // ── 2. Measure combined bounding box in flask-local space ─────
    // (used only to confirm the traverse found geometry; actual world
    //  bounds are derived from the liquid mesh after it is added)
    const localBox = new THREE.Box3();
    this.flask.traverse(child => {
      if (!child.isMesh || !child.geometry) return;
      child.geometry.computeBoundingBox();
      const childBox = child.geometry.boundingBox.clone();
      child.updateWorldMatrix(true, false);
      const m = new THREE.Matrix4()
        .copy(this.flask.matrixWorld).invert()
        .multiply(child.matrixWorld);
      childBox.applyMatrix4(m);
      localBox.union(childBox);
    });

    // ── 3. Clone geometry directly from the real flask mesh ───────
    const geo = flaskMesh.geometry.clone();
    geo.computeVertexNormals();

    // ── 4. Liquid material — clippingPlanes untouched ─────────────
    const mat = new THREE.MeshPhysicalMaterial({
      color         : this.liquidColor,
      transparent   : true,
      opacity       : 0.75,
      transmission  : 0.05,
      roughness     : 0.10,
      thickness     : 0.3,
      ior           : 1.33,
      side          : THREE.DoubleSide,
      depthWrite    : false,
      clippingPlanes: [this.clipPlane],
      clipShadows   : true,
    });

    // ── 5. Match position + rotation of source mesh exactly ───────
    this._liquidMesh = new THREE.Mesh(geo, mat);
    this._liquidMesh.position.copy(flaskMesh.position);
    this._liquidMesh.rotation.copy(flaskMesh.rotation);
    this._liquidMesh.quaternion.copy(flaskMesh.quaternion);

    // Scale slightly inward — liquid sits inside the glass, not on it
    this._liquidMesh.scale.copy(flaskMesh.scale).multiplyScalar(0.92);

    this._liquidMesh.renderOrder = 2;

    // ── 6. Add to flask group ─────────────────────────────────────
    this.flask.add(this._liquidMesh);

    // Force matrices so world positions are accurate immediately
    this.flask.updateWorldMatrix(true, true);

    // ── 7. Derive world-Y bounds FROM the liquid mesh itself ──────
    // This is the only reliable way: bake the mesh's own geometry
    // bbox through its full world transform.  Avoids every local/world
    // mismatch between the flask group bbox and the child mesh offset.
    geo.computeBoundingBox();
    const meshBox = geo.boundingBox.clone();

    // geo bbox is in the mesh's LOCAL space — push it to world space
    meshBox.applyMatrix4(this._liquidMesh.matrixWorld);

    this._liquidBottom = meshBox.min.y;   // world-Y of mesh bottom
    this._liquidTop    = meshBox.max.y;   // world-Y of mesh top

    // Initialise clip plane (fill = 0 → nothing visible)
    this._applyClipPlane();

    console.log(
      `✅ LiquidSystem: cloned geometry | bottom=${this._liquidBottom.toFixed(3)} top=${this._liquidTop.toFixed(3)}`
    );
  }

  /** Convert local baseY / topY to world Y, storing for clip-plane use */
  _buildFlaskWorldBounds(localBaseY, localTopY) {
    const wp = new THREE.Vector3();

    // base
    wp.set(0, localBaseY, 0);
    this.flask.localToWorld(wp);
    this._liquidBottom = wp.y;

    // top
    wp.set(0, localTopY, 0);
    this.flask.localToWorld(wp);
    this._liquidTop = wp.y;
  }

  /**
   * Moves the clip plane so liquid is visible from _liquidBottom up to
   * the current fill fraction of the range [_liquidBottom, _liquidTop].
   *
   * Plane: normal=(0,-1,0), keeps fragments where  y <= constant.
   * → constant = worldFillHeight  keeps everything at or below that Y. ✓
   *
   * At fill=0 : constant = _liquidBottom → only the very base passes
   * At fill=1 : constant = _liquidTop   → full interior passes
   */
  _applyClipPlane() {
    const worldFillHeight =
      this._liquidBottom +
      (this._liquidTop - this._liquidBottom) * this.currentFillLevel;

    this.clipPlane.constant = worldFillHeight;   // positive world-Y value

    if (this._liquidMesh) {
      this._liquidMesh.visible = this.currentFillLevel > 0.005;
    }
  }

  _updateMaterialColor() {
    if (this._liquidMesh) {
      this._liquidMesh.material.color.setHex(this.liquidColor);
      this._liquidMesh.material.emissive =
        new THREE.Color(this.liquidColor).multiplyScalar(0.08);
    }
  }

  /** World position of current liquid surface (for bubble origin) */
  _getLiquidSurfaceWorld() {
    return new THREE.Vector3(
      this.flask.position.x,
      this._liquidBottom +
        (this._liquidTop - this._liquidBottom) * this.currentFillLevel,
      this.flask.position.z
    );
  }
}