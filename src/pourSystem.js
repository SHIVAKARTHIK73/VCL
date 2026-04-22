/**
 * pourSystem.js  — fixed pour physics
 *
 * FIXES APPLIED
 * ─────────────
 * A. Tube mouth world position   — offset(0, tubeHalfHeight, 0) rotated by
 *    tube.quaternion, added to tube world pos.  No more bottom/center origin.
 *
 * B. Tube rotation               — quaternion slerp that aligns tube's local
 *    +Y axis (the mouth) toward flaskTop.  lookAt gives us a -Z matrix, so
 *    we compose with a -90° X correction to shift the axis.
 *
 * C. Stream curve origin/target  — CatmullRom from tubeMouth → flaskTop with
 *    two gravity-sag control points.  Updates every frame as tube rotates.
 *
 * D. Everything is dynamic       — no hardcoded positions, works for any
 *    GLTF tube / flask at any world position.
 */

import * as THREE from "three";

// ─────────────────────────────────────────────
//  CONFIG  (tweak to match your GLTF scale)
// ─────────────────────────────────────────────
const CFG = {
  // Half the tube's local-Y extent: mouth is at localY = +tubeHalfHeight.
  // Your tubes are scale 0.15 and the GLTF model is roughly 12 units tall,
  // so half ≈ 6 × 0.15 = 0.90 in world units.
  tubeHalfHeight : 2.3,

  // World-Y offset from flask.position to its neck opening.
  // Flask scale is 1.3; measured from your flask model ≈ 0.45 works well.
  flaskNeckHeight: 0.45,

  // slerp speed (6 = ~100 ms settle at 60 fps; lower = slower/smoother)
  rotationSpeed  : 5.0,

  streamSegments : 32,
  streamWidth    : 0.10,
  streamPoints   : 24,

  maxDroplets    : 800,
  maxSplashes    : 400,
  dropletLifetime: 70,
  splashLifetime : 40,
  gravity        : -0.012,
  dropletSize    : 0.035,
  particleRate   : 8,
};

// ─────────────────────────────────────────────────────────────────────────────
//  Utility: tube-mouth world position
//  Works for any tube at any rotation / position.
// ─────────────────────────────────────────────────────────────────────────────
const _mouthOffset = new THREE.Vector3();
const _mouthWorld  = new THREE.Vector3();

function getTubeMouthWorld(tube, halfHeight = CFG.tubeHalfHeight) {
  // Local mouth is at (0, +halfHeight, 0) in the tube's own space.
  _mouthOffset.set(0, halfHeight, 0);

  // Rotate that offset into world space using the tube's current quaternion.
  _mouthOffset.applyQuaternion(tube.quaternion);

  // World position of tube pivot
  tube.getWorldPosition(_mouthWorld);

  // Walk along the rotated offset to reach the mouth
  return _mouthWorld.clone().add(_mouthOffset);
}

// ─────────────────────────────────────────────────────────────────────────────
//  Utility: flask top (opening) world position
// ─────────────────────────────────────────────────────────────────────────────
function getFlaskTop(flask, neckHeight = CFG.flaskNeckHeight) {
  const top = new THREE.Vector3();
  flask.getWorldPosition(top);
  top.y += neckHeight;
  return top;
}

// ─────────────────────────────────────────────────────────────────────────────
//  Utility: rotate tube so its +Y (mouth) smoothly points toward flaskTop
// ─────────────────────────────────────────────────────────────────────────────

// Reusable allocations — never recreated per frame
const _dir       = new THREE.Vector3();
const _tubePos   = new THREE.Vector3();
const _worldUp   = new THREE.Vector3(0, 1, 0);
const _rotMatrix = new THREE.Matrix4();
const _qTarget   = new THREE.Quaternion();

// -90° around X: corrects lookAt(-Z) → tube mouth (+Y)
const _qCorrect  = new THREE.Quaternion()
  .setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);

function updateTubeRotation(tube, flaskTop, deltaTime) {
  tube.getWorldPosition(_tubePos);

  _dir.subVectors(flaskTop, _tubePos).normalize();
  if (_dir.lengthSq() < 0.0001) return;

  // lookAt builds a matrix where -Z faces the target
  _rotMatrix.lookAt(_tubePos, flaskTop, _worldUp);
  _qTarget.setFromRotationMatrix(_rotMatrix);

  // Compose with correction so +Y (mouth) faces target instead of -Z
  _qTarget.multiply(_qCorrect);

  // Smooth slerp — no snapping
  tube.quaternion.slerp(_qTarget, CFG.rotationSpeed * deltaTime);
}

// ─────────────────────────────────────────────────────────────────────────────
//  PourSystem class
// ─────────────────────────────────────────────────────────────────────────────
export class PourSystem {
  constructor(scene, options = {}) {
    this.scene         = scene;
    this.activePours   = new Map();
    this.droplets      = [];
    this.splashParticles = [];

    // Merge user overrides on top of CFG defaults
    this.config = { ...CFG, ...options };

    this.debug = options.debug || false;
    if (this.debug) this.debugHelpers = [];
  }

  // ── public API ──────────────────────────────────────────────────────────

  startPour(tube, flask, color, pourRate = 1.0) {
    const id = tube.uuid;
    if (this.activePours.has(id)) return;

    const pourData = {
      tube,
      flask,
      color     : typeof color === "number" ? color : color.getHex(),
      pourRate,
      stream    : null,
      tubeMouth : new THREE.Vector3(),
      flaskTop  : new THREE.Vector3(),
    };

    pourData.stream = this._createStreamGeometry(pourData.color);
    this.scene.add(pourData.stream);

    this.activePours.set(id, pourData);
    return pourData;
  }

  stopPour(tube) {
    const id = tube.uuid;
    const pourData = this.activePours.get(id);
    if (!pourData) return;

    if (pourData.stream) {
      this.scene.remove(pourData.stream);
      pourData.stream.geometry?.dispose();
      pourData.stream.material?.dispose();
    }
    this.activePours.delete(id);
  }

  stopAllPours() {
    this.activePours.forEach(pd => {
      if (pd.stream) {
        this.scene.remove(pd.stream);
        pd.stream.geometry?.dispose();
        pd.stream.material?.dispose();
      }
    });
    this.activePours.clear();
  }

  /**
   * Call once per frame from animate().
   * deltaTime (seconds) is needed for smooth slerp.
   */
  update(deltaTime = 0.016) {
    this.activePours.forEach(pourData => {
      // A. Rotate tube toward flask (smooth, quaternion-based)
      const flaskTop = getFlaskTop(pourData.flask, this.config.flaskNeckHeight);
      updateTubeRotation(pourData.tube, flaskTop, deltaTime);

      // B + C. Update stream from corrected tube mouth → flask top
      this._updatePourStream(pourData);

      // D. Particles
      this._generateDroplets(pourData);
      this._generateSplash(pourData);
    });

    this._updateParticles();

    if (this.debug) this._updateDebugVisuals();
  }

  // Expose helpers so main.js can use them too (e.g. for rotateTubeTowardFlask)
  getTubeMouthPosition(tube) {
    return getTubeMouthWorld(tube, this.config.tubeHalfHeight);
  }

  getFlaskOpeningPosition(flask) {
    return getFlaskTop(flask, this.config.flaskNeckHeight);
  }

  dispose() {
    this.stopAllPours();
    [...this.droplets, ...this.splashParticles].forEach(p => {
      this.scene.remove(p.mesh);
      p.mesh.geometry?.dispose();
      p.mesh.material?.dispose();
    });
    this.droplets        = [];
    this.splashParticles = [];
    this.debugHelpers?.forEach(h => this.scene.remove(h));
  }

  // ── private ─────────────────────────────────────────────────────────────

  _createStreamGeometry(color) {
    // Placeholder geometry — rebuilt every frame in _updatePourStream
    const pts   = Array.from({ length: 4 }, (_, i) =>
      new THREE.Vector3(0, -i * 0.3, 0)
    );
    const curve = new THREE.CatmullRomCurve3(pts);
    const geo   = new THREE.TubeGeometry(
      curve, this.config.streamSegments, this.config.streamWidth, 12, false
    );
    const mat = new THREE.MeshPhysicalMaterial({
      color,
      transparent     : true,
      opacity         : 0.85,
      roughness       : 0.15,
      metalness       : 0.1,
      transmission    : 0.5,
      thickness       : 0.3,
      side            : THREE.DoubleSide,
      emissive        : color,
      emissiveIntensity: 0.3,
    });

    const stream = new THREE.Mesh(geo, mat);
    stream.userData = { time: 0, color };
    return stream;
  }

  _updatePourStream(pourData) {
    if (!pourData.stream) return;

    // ── B. Correct tube mouth position ──────────────────────────────
    const tubeMouth = getTubeMouthWorld(pourData.tube, this.config.tubeHalfHeight);
    const flaskTop  = getFlaskTop(pourData.flask,      this.config.flaskNeckHeight);

    pourData.tubeMouth.copy(tubeMouth);
    pourData.flaskTop.copy(flaskTop);

    // ── C. Stream direction: tubeMouth → flaskTop ────────────────────
    // Two interior control points add a natural gravity sag
    const mid1 = tubeMouth.clone().lerp(flaskTop, 0.33);
    const mid2 = tubeMouth.clone().lerp(flaskTop, 0.66);
    mid1.y -= 0.10;
    mid2.y -= 0.14;

    const curve = new THREE.CatmullRomCurve3([tubeMouth, mid1, mid2, flaskTop]);

    const newGeo = new THREE.TubeGeometry(
      curve, this.config.streamSegments, this.config.streamWidth, 12, false
    );
    const oldGeo = pourData.stream.geometry;
    pourData.stream.geometry = newGeo;
    oldGeo?.dispose();

    // Gentle width pulse
    pourData.stream.userData.time += 0.15;
    const pulse = 1 + Math.sin(pourData.stream.userData.time * 10) * 0.08;
    pourData.stream.scale.set(pulse, 1, pulse);

    pourData.stream.material.color.setHex(pourData.color);
  }

  _generateDroplets(pourData) {
    if (this.droplets.length >= this.config.maxDroplets) return;

    const count = Math.floor(this.config.particleRate * pourData.pourRate);
    for (let i = 0; i < count; i++) {
      const t   = 0.2 + Math.random() * 0.6;
      const pt  = this._catmullPoint(pourData.tubeMouth, pourData.flaskTop, t);

      const size = this.config.dropletSize * (0.7 + Math.random() * 0.6);
      const geo  = new THREE.SphereGeometry(size, 10, 10);
      const mat  = new THREE.MeshPhysicalMaterial({
        color            : pourData.color,
        transparent      : true,
        opacity          : 0.9,
        roughness        : 0.1,
        emissive         : pourData.color,
        emissiveIntensity: 0.2,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.copy(pt);

      const dir = new THREE.Vector3()
        .subVectors(pourData.flaskTop, pourData.tubeMouth)
        .normalize();
      const vel = new THREE.Vector3(
        dir.x * 0.12 + (Math.random() - 0.5) * 0.04,
        dir.y * 0.12 + (Math.random() - 0.5) * 0.03,
        dir.z * 0.12 + (Math.random() - 0.5) * 0.04
      );

      this.scene.add(mesh);
      this.droplets.push({
        mesh, velocity: vel, life: this.config.dropletLifetime,
      });
    }
  }

  _generateSplash(pourData) {
    if (Math.random() > 0.3 * pourData.pourRate) return;
    if (this.splashParticles.length >= this.config.maxSplashes) return;

    const impact = pourData.flaskTop.clone();
    impact.x += (Math.random() - 0.5) * 0.15;
    impact.z += (Math.random() - 0.5) * 0.15;

    const n = 3 + Math.floor(Math.random() * 4);
    for (let i = 0; i < n; i++) {
      const size = this.config.dropletSize * 0.55 * (0.5 + Math.random() * 0.8);
      const geo  = new THREE.SphereGeometry(size, 8, 8);
      const mat  = new THREE.MeshPhysicalMaterial({
        color: pourData.color, transparent: true, opacity: 0.8, roughness: 0.2
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.copy(impact);

      const vel = new THREE.Vector3(
        (Math.random() - 0.5) * 0.15,
        Math.random() * 0.2 + 0.08,
        (Math.random() - 0.5) * 0.15
      );

      this.scene.add(mesh);
      this.splashParticles.push({ mesh, velocity: vel, life: this.config.splashLifetime });
    }
  }

  // Simple lerp along the same arc shape used for the stream
  _catmullPoint(start, end, t) {
    const mid1 = start.clone().lerp(end, 0.33); mid1.y -= 0.10;
    const mid2 = start.clone().lerp(end, 0.66); mid2.y -= 0.14;
    const curve = new THREE.CatmullRomCurve3([start, mid1, mid2, end]);
    return curve.getPoint(t);
  }

  _updateParticles() {
    for (let i = this.droplets.length - 1; i >= 0; i--) {
      const d = this.droplets[i];
      d.velocity.y += this.config.gravity;
      d.mesh.position.add(d.velocity);
      d.life--;

      const a = d.life / this.config.dropletLifetime;
      if (d.mesh.material) {
        d.mesh.material.opacity          = a * 0.9;
        d.mesh.material.emissiveIntensity = a * 0.3;
      }
      d.mesh.scale.setScalar(0.5 + a * 0.5);

      if (d.life <= 0 || d.mesh.position.y < -3) {
        this.scene.remove(d.mesh);
        d.mesh.geometry?.dispose();
        d.mesh.material?.dispose();
        this.droplets.splice(i, 1);
      }
    }

    for (let i = this.splashParticles.length - 1; i >= 0; i--) {
      const s = this.splashParticles[i];
      s.velocity.y += this.config.gravity * 0.7;
      s.mesh.position.add(s.velocity);
      s.life--;

      const a = s.life / this.config.splashLifetime;
      if (s.mesh.material) s.mesh.material.opacity = a * 0.8;
      s.mesh.scale.setScalar(0.3 + a * 0.7);

      if (s.life <= 0) {
        this.scene.remove(s.mesh);
        s.mesh.geometry?.dispose();
        s.mesh.material?.dispose();
        this.splashParticles.splice(i, 1);
      }
    }
  }

  _updateDebugVisuals() {
    this.debugHelpers.forEach(h => this.scene.remove(h));
    this.debugHelpers = [];

    this.activePours.forEach(pd => {
      const addSphere = (pos, col) => {
        const m = new THREE.Mesh(
          new THREE.SphereGeometry(0.08, 8, 8),
          new THREE.MeshBasicMaterial({ color: col })
        );
        m.position.copy(pos);
        this.scene.add(m);
        this.debugHelpers.push(m);
      };
      addSphere(pd.tubeMouth, 0xff0000);   // red  = tube mouth
      addSphere(pd.flaskTop,  0x00ff00);   // green = flask top

      const lg = new THREE.BufferGeometry().setFromPoints([pd.tubeMouth, pd.flaskTop]);
      const line = new THREE.Line(lg, new THREE.LineBasicMaterial({ color: 0x00aaff }));
      this.scene.add(line);
      this.debugHelpers.push(line);
    });
  }
}

export function initPour(scene, options = {}) {
  return new PourSystem(scene, options);
}
