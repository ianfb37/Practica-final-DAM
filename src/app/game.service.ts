import { Injectable } from '@angular/core';
import {
  Building, City, Missile, Explosion, Particle, Star,
  GameState, GamePhase
} from './models/game.models';

@Injectable({ providedIn: 'root' })
export class GameService {
  private nextMissileId = 0;
  private canvasWidth = 0;
  private canvasHeight = 0;

  readonly countryLocations = [
    { name: 'N. America', x: 260, y: 280, color: '#00e5ff', accent: '#00b8d4' },
    { name: 'Eurasia', x: 880, y: 200, color: '#ff4081', accent: '#f50057' },
    { name: 'S. America', x: 380, y: 580, color: '#76ff03', accent: '#64dd17' },
    { name: 'Africa', x: 670, y: 600, color: '#ffab40', accent: '#ff9100' }
  ];

  initGame(canvasWidth: number, canvasHeight: number, players: any[]): GameState {
    this.canvasWidth = canvasWidth;
    this.canvasHeight = canvasHeight;
    this.nextMissileId = 0;

    const cities = this.createCities(players);
    const stars = this.createStars(canvasWidth, canvasHeight);

    return {
      cities,
      missiles: [],
      explosions: [],
      stars,
      currentPlayerIndex: 0,
      phase: 'aiming',
      winner: null,
      turnNumber: 1
    };
  }

  private createCities(players: any[]): City[] {
    const cities: City[] = [];

    for (let i = 0; i < players.length; i++) {
      const p = players[i];
      // Use chosen continent index, fallback to default sequence
      const continentIdx = (p.continentIndex != null && p.continentIndex >= 0) 
                           ? p.continentIndex 
                           : (i % this.countryLocations.length);
                           
      const loc = this.countryLocations[continentIdx];
      const buildings = this.createBuildings(loc.x, loc.y, i * 1000);
      const totalHealth = buildings.reduce((sum, b) => sum + (b.healthValue || 0), 0);
      cities.push({
        id: i,
        name: loc.name,
        x: loc.x,
        y: loc.y,
        health: totalHealth,
        maxHealth: totalHealth,
        color: loc.color,
        accentColor: loc.accent,
        buildings,
        isAlive: true,
        ammo: 50
      });
    }
    return cities;
  }

  private pseudoRand(seed: number): number {
    let x = Math.sin(seed) * 10000;
    return x - Math.floor(x);
  }

  private createBuildings(centerX: number, centerY: number, seedBase: number): Building[] {
    const buildings: Building[] = [];
    const buildingCount = 20;

    for (let i = 0; i < buildingCount; i++) {
      let sd = seedBase + i * 10;
      const radius = 25 + this.pseudoRand(sd) * 60; // Scatter between 25 and 85px away
      const angle = this.pseudoRand(sd + 1) * Math.PI * 2;
      
      const bx = centerX + Math.cos(angle) * radius;
      const by = centerY + Math.sin(angle) * radius;

      const hue = 200 + Math.floor(this.pseudoRand(sd + 3) * 60);
      const color = `hsl(${hue}, 80%, 60%)`;

      buildings.push({
        x: bx,
        y: by,
        width: 8,  // Flat radar dot width
        height: 8, // Flat radar dot height
        depth: 0,
        color,
        sideColor: color,
        topColor: color,
        healthValue: 25,
        windows: [],
        destroyed: false,
        type: 'base'
      });
    }
    return buildings;
  }

  private createStars(w: number, h: number): Star[] {
    const stars: Star[] = [];
    for (let i = 0; i < 150; i++) {
      stars.push({
        x: Math.random() * w,
        y: Math.random() * (h * 0.7),
        radius: Math.random() * 1.5 + 0.5,
        alpha: Math.random(),
        twinkleSpeed: 0.005 + Math.random() * 0.02
      });
    }
    return stars;
  }

  launchMissile(state: GameState, fromCityId: number, targetX: number, targetY: number): Missile | null {
    const city = state.cities[fromCityId];
    if (city.ammo <= 0) return null;
    
    city.ammo -= 1;

    const missile: Missile = {
      id: this.nextMissileId++,
      fromCityId,
      targetX,
      targetY,
      currentX: city.x,
      currentY: city.y - 40,
      startX: city.x,
      startY: city.y - 40,
      progress: 0,
      speed: 0.005, // Fixed, deterministic speed to guarantee sync
      color: city.color,
      trail: [],
      isDefensive: false,
      active: true
    };
    state.missiles.push(missile);
    return missile;
  }

  launchDefensiveMissile(state: GameState, fromCityId: number, targetMissileId: number): Missile | null {
    const city = state.cities[fromCityId];
    if (city.ammo < 2) return null;

    city.ammo -= 2;

    const targetMissile = state.missiles.find(m => m.id === targetMissileId);
    
    // Create the high-speed defensive laser that homes in
    const missile: Missile = {
      id: this.nextMissileId++,
      fromCityId,
      targetX: 0,
      targetY: 0,
      currentX: city.x,
      currentY: city.y - 40,
      startX: city.x,
      startY: city.y - 40,
      progress: 0,
      speed: 0, 
      color: '#ffffff',
      trail: [],
      isDefensive: true,
      targetMissileId: targetMissileId,
      active: true
    };
    state.missiles.push(missile);
    return missile;
  }

  updateMissiles(state: GameState): void {
    for (const missile of state.missiles) {
      if (!missile.active) continue;

      if (missile.isDefensive && missile.targetMissileId != null) {
        const target = state.missiles.find(m => m.id === missile.targetMissileId);
        if (target && target.active) {
          const dx = target.currentX - missile.currentX;
          const dy = target.currentY - missile.currentY;
          const dist = Math.hypot(dx, dy);

          if (dist < 30) {
            // Mid-air intercept successful!
            missile.active = false;
            target.active = false;
            this.createExplosion(state, target.currentX, target.currentY, '#ffffff', true);
          } else {
            // Home in at a constant fast velocity
            const step = 8;
            missile.currentX += (dx / dist) * step;
            missile.currentY += (dy / dist) * step;
            missile.trail.push({ x: missile.currentX, y: missile.currentY, alpha: 1 });
          }
        } else {
          // Target hit the ground before we could intercept it! Fail gracefully.
          missile.active = false;
          this.createExplosion(state, missile.currentX, missile.currentY, '#ffffff', true);
          
          // Use network latency buffer to magically undo the damage if we arrived "too late" due to ping
          const exp = state.explosions.find(e => e.missileId === missile.targetMissileId);
          if (exp) exp.wasIntercepted = true;
        }

        // Fade defensive trail
        for (const tp of missile.trail) {
          tp.alpha -= 0.015;
        }
        missile.trail = missile.trail.filter(tp => tp.alpha > 0);
        continue;
      }

      // Top-down flight logic for regular attacking missiles (straight line across 2D plane)
      missile.progress += missile.speed;
      
      const t = missile.progress;
      const dx = missile.targetX - missile.startX;
      const dy = missile.targetY - missile.startY;

      // Make it slightly arch back on the origin visually by simulating a Z coordinate if needed later, but straightforward here
      missile.currentX = missile.startX + dx * t;
      missile.currentY = missile.startY + dy * t;

      // Add trail
      missile.trail.push({
        x: missile.currentX,
        y: missile.currentY,
        alpha: 1
      });

      // Fade trail
      for (const tp of missile.trail) {
        tp.alpha -= 0.015;
      }
      missile.trail = missile.trail.filter(tp => tp.alpha > 0);

      // Check arrival
      if (missile.progress >= 1) {
        missile.active = false;
        this.createExplosion(state, missile.targetX, missile.targetY, missile.color, false, missile.id);
      }
    }

    // Clean up done missiles
    state.missiles = state.missiles.filter(m => m.active || m.trail.length > 0);
  }

  private createExplosion(state: GameState, x: number, y: number, color: string, isSmall: boolean, missileId?: number): void {
    const particles: Particle[] = [];
    const count = isSmall ? 15 : 30;
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count;
      const speed = 1 + Math.random() * 3;
      particles.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 1,
        radius: 1 + Math.random() * 3,
        alpha: 1,
        color
      });
    }

    state.explosions.push({
      x, y,
      radius: 0,
      maxRadius: isSmall ? 30 : 60,
      alpha: 1,
      color,
      particles,
      active: true,
      missileId,
      isCityImpact: !isSmall,
      wasIntercepted: false,
      damageApplied: false
    });
  }

  updateExplosions(state: GameState): void {
    for (const exp of state.explosions) {
      if (!exp.active) continue;
      exp.radius += 2;
      exp.alpha -= 0.02;

      // Apply network latency buffer (400ms grace period for retro interception)
      if (exp.isCityImpact && !exp.wasIntercepted && !exp.damageApplied && exp.alpha <= 0.6) {
        exp.damageApplied = true;
        this.applyDamage(state, exp.x, exp.y);
      }

      for (const p of exp.particles) {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.05;
        p.alpha -= 0.015;
      }
      exp.particles = exp.particles.filter(p => p.alpha > 0);

      if (exp.alpha <= 0 && exp.particles.length === 0) {
        exp.active = false;
      }
    }
    state.explosions = state.explosions.filter(e => e.active);
  }

  private applyDamage(state: GameState, hitX: number, hitY: number): void {
    const explosionRadius = 20; // Narrower due to wide city spread

    for (const city of state.cities) {
      if (!city.isAlive) continue;

      let damage = 0;

      // Check specific building collisions
      for (const b of city.buildings) {
        if (b.destroyed) continue;

        // Check if hitX, hitY is within the 2D radial bounding zone
        const hitRadius = 15;
        const bLeft = b.x - explosionRadius - hitRadius;
        const bRight = b.x + b.width + explosionRadius + hitRadius;
        const bTop = b.y - explosionRadius - hitRadius;
        const bBottom = b.y + b.height + explosionRadius + hitRadius;

        if (hitX >= bLeft && hitX <= bRight && hitY >= bTop && hitY <= bBottom) {
          b.destroyed = true;
          damage += b.healthValue || 0;
        }
      }

      // If no buildings destroyed, maybe they hit near the center?
      if (damage === 0) {
        const dist = Math.abs(hitX - city.x);
        if (dist < 30) damage = 10; // Splashed the ground
      }

      if (damage > 0) {
        city.health = Math.max(0, city.health - damage);
        if (city.health <= 0) {
          city.isAlive = false;
          this.destroyCityBuildings(city);
        } else {
          // Re-evaluate what buildings are left for visual consistency if needed,
          // but our logic above directly destroyed the hit buildings.
        }
      }
    }
  }

  private destroyCityBuildings(city: City): void {
    for (const b of city.buildings) {
      b.destroyed = true;
    }
  }

  checkWinCondition(state: GameState): City | null {
    const alive = state.cities.filter(c => c.isAlive);
    if (alive.length === 1) {
      return alive[0]; // Last man standing wins
    }
    
    if (alive.length === 0) {
      return null; // Draw
    }
    
    // Check if ALL alive players are out of ammo
    const totalAmmo = alive.reduce((acc, c) => acc + c.ammo, 0);
    if (totalAmmo === 0) {
      // Find the player with the most health
      let best = alive[0];
      for (const c of alive) {
        if (c.health > best.health) best = c;
      }
      return best;
    }

    return null; // Game continues
  }

  advanceTurn(state: GameState): void {
    // Move to next alive player who has ammo
    let next = (state.currentPlayerIndex + 1) % state.cities.length;
    let attempts = 0;
    while (attempts < state.cities.length) {
      const city = state.cities[next];
      if (city.isAlive && city.ammo > 0) {
        break;
      }
      next = (next + 1) % state.cities.length;
      attempts++;
    }
    
    state.currentPlayerIndex = next;
    state.turnNumber++;
    state.phase = 'aiming';
  }

  getTargetableCities(state: GameState): City[] {
    return state.cities.filter(
      c => c.isAlive && c.id !== state.cities[state.currentPlayerIndex].id
    );
  }

  getIncomingMissiles(state: GameState, cityId: number): Missile[] {
    const city = state.cities[cityId];
    return state.missiles.filter(m => {
      if (!m.active || m.isDefensive) return false;
      const dist = Math.abs(m.targetX - city.x);
      return dist < 100;
    });
  }
}
