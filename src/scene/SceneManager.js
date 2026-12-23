import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { CAMERA_PRESETS, DEFAULT_PARAMS } from '../config/constants.js';
import { SimulationEngine } from '../sim/simulationEngine.js';
import { createMaterials } from './materials.js';
import { createRoad } from './roadBuilder.js';
import { createTruck } from './truckBuilder.js';
import { createTengAssembly } from './tengBuilder.js';
import { createSuspensionGenAssembly } from './suspensionGenBuilder.js';
import { createEngineGenAssembly } from './engineGenBuilder.js';

export class SceneManager {
  constructor(container, callbacks = {}) {
    this.container = container;
    this.callbacks = callbacks;
    this.params = { ...DEFAULT_PARAMS };
    this.sim = new SimulationEngine();

    // Renderer
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    container.appendChild(this.renderer.domElement);

    // Scene & calibrated engineering studio backdrop
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0f1622);
    this.scene.fog = new THREE.Fog(0x0f1622, 16, 38);

    // Subtle procedural IBL reflections so steel, chrome, and copper gleam authentically
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRT.texture;
    pmrem.dispose();

    // Camera & OrbitControls
    const w = Math.max(container.clientWidth, 1);
    const h = Math.max(container.clientHeight, 1);
    this.camera = new THREE.PerspectiveCamera(40, w / h, 0.05, 80);
    const init = CAMERA_PRESETS.truck;
    this.camera.position.set(...init.pos);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(...init.target);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.07;
    this.controls.minDistance = 0.65;
    this.controls.maxDistance = 18;
    this.controls.maxPolarAngle = Math.PI * 0.495;
    this.controls.update();

    // Camera transition state (immediately yields on user drag/zoom!)
    this.camGoalPos = null;
    this.camGoalTarget = null;
    this.controls.addEventListener('start', () => {
      this.camGoalPos = null;
      this.camGoalTarget = null;
    });

    // 3-point + hemisphere CAD studio lighting
    const hemi = new THREE.HemisphereLight(0xcbe2ff, 0x263140, 0.95);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff5e8, 2.2);
    keyLight.position.set(7, 11, 8);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 26;
    const d = 5.5;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    this.scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0x8ec5ff, 0.9);
    fillLight.position.set(-7, 5, 5);
    this.scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0x9bd7ff, 1.05);
    rimLight.position.set(-4, 6, -8);
    this.scene.add(rimLight);

    // Build modular 3D assemblies
    this.materials = createMaterials();
    this.road = createRoad(this.materials);
    this.scene.add(this.road.group);

    this.truck = createTruck(this.materials);
    this.scene.add(this.truck.root);

    // System 1: Chassis DIV-TENG (child of sprung chassisGroup)
    this.tengAsm = createTengAssembly(this.materials);
    this.truck.chassisGroup.add(this.tengAsm.root);

    // System 2: Direct Linear EM Suspension Generator (world pin-to-pin!)
    this.suspAsm = createSuspensionGenAssembly(this.materials);
    this.scene.add(this.suspAsm.root);

    // System 3: Engine Spring-Mass EM Harvester (child of diesel engine!)
    this.engineAsm = createEngineGenAssembly(this.materials);
    this.truck.engine.add(this.engineAsm.root);

    // Pre-warm visual transforms at neutral
    this._syncVisuals(0.016);

    // Sizing
    this._onResize = () => this.resize();
    window.addEventListener('resize', this._onResize);
    this.resize();

    // Animation loop
    this._lastTime = performance.now();
    this._hudAcc = 0;
    this._rafId = 0;
    this._tmpV = new THREE.Vector3();
    this._disposed = false;
    this._tick = this._tick.bind(this);
    this._rafId = requestAnimationFrame(this._tick);
  }

  resize() {
    const w = Math.max(this.container.clientWidth, 1);
    const h = Math.max(this.container.clientHeight, 1);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  }

  setParams(next) {
    this.params = { ...this.params, ...next };
    this.truck.setTransparent(this.params.transparentEnclosures);
    this.tengAsm.setTransparent(this.params.transparentEnclosures);
    this.suspAsm.setTransparent(this.params.transparentEnclosures);
    this.engineAsm.setTransparent(this.params.transparentEnclosures);
  }

  reset() {
    this.sim.reset();
    this._syncVisuals(0.016);
    this._emitHud();
  }

  focusCamera(presetKey) {
    const p = CAMERA_PRESETS[presetKey];
    if (!p) return;
    this.camGoalPos = new THREE.Vector3(...p.pos);
    this.camGoalTarget = new THREE.Vector3(...p.target);
  }

  getWaveforms() {
    const ch = this.sim.electrical.channels;
    const unpack = (c) => {
      const len = c.waveform.length;
      const out = new Float32Array(len);
      for (let i = 0; i < len; i++) {
        out[i] = c.waveform[(c.waveHead + i) % len];
      }
      return out;
    };
    return {
      teng: unpack(ch.teng),
      suspension: unpack(ch.suspension),
      engine: unpack(ch.engine),
    };
  }

  _syncVisuals(dt) {
    const bumpVisual = this.params.suspensionEnabled
      ? this.params.roadBumpIntensity * this.params.suspensionDispScale
      : 0;
    this.road.update(this.sim.xTruck, bumpVisual);
    this.truck.update(this.sim, this.params.running ? dt * this.params.speedMultiplier : 0);
    this.tengAsm.update(this.sim.teng, dt, this.params);
    this.suspAsm.update(this.sim.suspension, dt, this.params);
    this.engineAsm.update(this.sim.engine, dt, this.params);
  }

  _projectCallout(worldVec) {
    this._tmpV.copy(worldVec).project(this.camera);
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    const visible = this._tmpV.z >= -1 && this._tmpV.z <= 1;
    return {
      x: (this._tmpV.x * 0.5 + 0.5) * w,
      y: (-this._tmpV.y * 0.5 + 0.5) * h,
      visible,
    };
  }

  _emitHud() {
    if (!this.callbacks.onSnapshot) return;

    const callouts = {};
    if (this.params.showCallouts) {
      const wpTeng = new THREE.Vector3();
      this.tengAsm.root.getWorldPosition(wpTeng);
      wpTeng.y += 0.28;
      callouts.teng = this._projectCallout(wpTeng);

      const u = this.sim.suspension.upperPinWorld;
      const l = this.sim.suspension.lowerPinWorld;
      callouts.suspension = this._projectCallout(
        new THREE.Vector3(u.x, (u.y + l.y) * 0.5 + 0.14, u.z + 0.11)
      );

      const wpEng = new THREE.Vector3();
      this.engineAsm.root.getWorldPosition(wpEng);
      wpEng.y += 0.24;
      callouts.engine = this._projectCallout(wpEng);
    }

    this.callbacks.onSnapshot({
      snapshot: this.sim.getSnapshot(),
      waveforms: this.getWaveforms(),
      callouts,
    });
  }

  _tick(now) {
    if (this._disposed) return;
    this._rafId = requestAnimationFrame(this._tick);

    const realDt = Math.min(0.05, Math.max(0.001, (now - this._lastTime) * 0.001));
    this._lastTime = now;

    // Step physics engine
    this.sim.step(realDt, this.params);
    this._syncVisuals(realDt);

    // Smooth camera preset easing
    if (this.camGoalPos && this.camGoalTarget) {
      const k = 1 - Math.exp(-realDt * 6.5);
      this.camera.position.lerp(this.camGoalPos, k);
      this.controls.target.lerp(this.camGoalTarget, k);
      if (this.camera.position.distanceTo(this.camGoalPos) < 0.02) {
        this.camGoalPos = null;
        this.camGoalTarget = null;
      }
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);

    // Throttled HUD update (~20 Hz)
    this._hudAcc += realDt;
    if (this._hudAcc >= 0.05) {
      this._hudAcc = 0;
      this._emitHud();
    }
  }

  dispose() {
    this._disposed = true;
    cancelAnimationFrame(this._rafId);
    window.removeEventListener('resize', this._onResize);
    this.controls.dispose();
    this.envRT.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
