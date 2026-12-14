// Assembles one location: terrain, ocean, sky/day-night, resources and
// scatter. The home island uses its hand-made generator; the other islands
// and the city come from profiles (biomes.js). Only one location is loaded
// at a time: travelling disposes this world and builds the next one (the sky
// and the ocean are kept).
import * as THREE from 'three';
import { Terrain, terrainUniforms } from './terrain.js';
import { Water } from './water.js';
import { Sky } from './sky.js';
import { Resources } from './resources.js';
import { Vegetation } from './vegetation.js';
import { Landmarks } from './landmarks.js';
import { Life } from './life.js';
import { Dock } from './dock.js';
import { City } from './city.js';
import { LOCATIONS } from './biomes.js';
import { Colliders } from '../core/colliders.js';
import { windUniforms } from '../core/lowpoly.js';

export class World {
  constructor(scene, quality = 'high', locId = 'home', keep = null) {
    this.scene = scene;
    this.quality = quality;
    this.loc = locId;
    this.profile = LOCATIONS[locId];
    // everything this world adds to the scene is remembered for dispose()
    this.added = [];
    const add = scene.add.bind(scene);
    scene.add = (...objs) => { this.added.push(...objs); return add(...objs); };
    try {
      this.terrain = locId === 'home' ? new Terrain(1337) : new Terrain(0, this.profile);
      this.colliders = new Colliders(6);
      const sp = this.terrain.spawn;
      this.occupied = [{ x: sp.x, z: sp.z, r: 3.5 }];
      this.springs = [];
      // keep the pier and its approach free of trees and rocks
      const dk = this.terrain.dock;
      for (let d = -6; d <= 4; d += 2) this.occupied.push({ x: dk.land.x + Math.sin(dk.yaw) * d, z: dk.land.z + Math.cos(dk.yaw) * d, r: 3 });

      this.terrainMesh = this.terrain.buildMesh();
      scene.add(this.terrainMesh);

      if (keep) {
        this.water = keep.water;
        this.water.uniforms.uDepth.value.dispose();
        this.water.uniforms.uDepth.value = this.terrain.buildDepthTexture(256);
        this.sky = keep.sky;
      } else {
        this.water = new Water(this.terrain.buildDepthTexture(256));
        add(this.water.mesh);
        this.sky = new Sky(scene);
        this.added.length = 1; // the sky is shared between locations
      }
      if (this.profile && this.profile.kind === 'city') this.city = new City(this, scene);
      this.landmarks = new Landmarks(this, scene);
      this.resources = new Resources(this);
      scene.add(this.resources.group);
      this.vegetation = new Vegetation(this);
      scene.add(this.vegetation.group);
      this.life = new Life(this, scene, quality);
      this.dock = new Dock(this, scene, dk, false);
    } finally {
      scene.add = add;
    }
    this._c = new THREE.Color();
  }

  get spawn() { return this.terrain.spawn; }
  getHeight(x, z) { return this.terrain.getHeight(x, z); }

  // remove this location from the scene and free its GPU memory
  dispose() {
    const geos = new Set();
    for (const o of this.added) {
      this.scene.remove(o);
      o.traverse(n => { if (n.geometry && !n.geometry.userData.shared) geos.add(n.geometry); });
    }
    for (const g of geos) g.dispose();
    this.added = [];
  }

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
    if (this.city) this.city.update(dt, s.night);
  }
}
