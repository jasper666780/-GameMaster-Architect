// Assembles the island: terrain, ocean, sky/day-night, resources and scatter.
import * as THREE from 'three';
import { Terrain, terrainUniforms } from './terrain.js';
import { Water } from './water.js';
import { Sky } from './sky.js';
import { Resources } from './resources.js';
import { Vegetation } from './vegetation.js';
import { Landmarks } from './landmarks.js';
import { Life } from './life.js';
import { Colliders } from '../core/colliders.js';
import { windUniforms } from '../core/lowpoly.js';

export class World {
  constructor(scene, quality = 'high') {
    this.scene = scene;
    this.quality = quality;
    this.terrain = new Terrain(1337);
    this.colliders = new Colliders(6);
    const sp = this.terrain.spawn;
    this.occupied = [{ x: sp.x, z: sp.z, r: 3.5 }];

    this.terrainMesh = this.terrain.buildMesh();
    scene.add(this.terrainMesh);

    this.water = new Water(this.terrain.buildDepthTexture(256));
    scene.add(this.water.mesh);

    this.sky = new Sky(scene);
    this.landmarks = new Landmarks(this, scene);
    this.resources = new Resources(this);
    scene.add(this.resources.group);
    this.vegetation = new Vegetation(this);
    scene.add(this.vegetation.group);
    this.life = new Life(this, scene, quality);
    this._c = new THREE.Color();
  }

  get spawn() { return this.terrain.spawn; }
  getHeight(x, z) { return this.terrain.getHeight(x, z); }

  update(dt, camera, focus, elapsed, events) {
    windUniforms.uTime.value = elapsed;
    this.sky.update(dt, camera, focus, elapsed);
    const s = this.sky.state;
    const u = this.water.uniforms;
    u.uTime.value = elapsed;
    u.uSunDir.value.copy(s.lightDir);
    u.uSunColor.value.copy(s.light).multiplyScalar(Math.min(1.25, s.intensity * 0.45));
    u.uSkyColor.value.copy(s.zenith);
    u.uHorizon.value.copy(s.horizon);
    u.uAmbient.value.copy(s.hemiSky).multiplyScalar(s.hemiI * 0.55);
    u.uFogColor.value.copy(this.scene.fog.color);
    u.uFogNear.value = this.scene.fog.near;
    u.uFogFar.value = this.scene.fog.far * 1.6;
    u.uNight.value = s.night;
    terrainUniforms.uTime.value = elapsed;
    terrainUniforms.uCaustic.value = Math.max(0.12, s.daylight) * Math.min(1, s.intensity / 2.2 + 0.25);
    this.resources.update(dt, events);
    this.landmarks.update(dt, s.night, elapsed);
    this.life.update(dt, camera, focus, s, elapsed);
  }
}
