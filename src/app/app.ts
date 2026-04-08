import {
  Component, ViewChild, ElementRef, signal, computed,
  AfterViewInit, OnDestroy, NgZone, HostListener, OnInit, inject
} from '@angular/core';
import { GameService } from './game.service';
import { GameState, City, Missile, GamePhase } from './models/game.models';
import { WebsocketService, RoomPlayer } from './websocket.service';
import { AuthService, User as AuthUser } from './auth.service';

@Component({
  selector: 'app-root',
  imports: [],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App implements OnInit, AfterViewInit, OnDestroy {
  public gameService = inject(GameService);
  private wsService = inject(WebsocketService);
  public authService = inject(AuthService);

  @ViewChild('gameCanvas') canvasRef!: ElementRef<HTMLCanvasElement>;
  private ctx!: CanvasRenderingContext2D;
  private animFrameId = 0;
  private state!: GameState;

  // Lobby State
  playerName = signal('');
  joinRoomId = signal('');
  currentRoomId = signal('');
  inRoom = signal(false);
  roomPlayers = signal<RoomPlayer[]>([]);
  myCityId = signal(-1);

  // Game signals
  gamePhase = signal<GamePhase>('auth');
  turnNumber = signal(1);
  cities = signal<City[]>([]);
  winner = signal<City | null>(null);
  canDefend = signal<boolean>(false);
  
  private mouseX = 0;
  private mouseY = 0;
  private worldMapPath: Path2D | null = null;
  private defenseUsed = false;
  private firingComplete = false;
  private defenseTimeout: any = null;

  // Auth & Leaderboard State
  authUsername = signal('');
  authPassword = signal('');
  authError = signal('');
  leaderboardRows = signal<AuthUser[]>([]);

  currentPlayerName = computed(() => {
    const c = this.cities();
    if (!this.state || c.length === 0) return '';
    const idx = this.state.currentPlayerIndex;
    return c[idx]?.name ?? '';
  });

  currentPlayerColor = computed(() => {
    const c = this.cities();
    if (!this.state || c.length === 0) return '#fff';
    const idx = this.state.currentPlayerIndex;
    return c[idx]?.color ?? '#fff';
  });

  myContinentIndex = computed(() => {
    const me = this.roomPlayers().find(p => p.name === this.authService.currentUser());
    return me ? me.continentIndex : -1;
  });

  allPlayersReady = computed(() => {
    const players = this.roomPlayers();
    return players.length >= 2 && players.every(p => p.continentIndex >= 0);
  });

  isContinentTaken(index: number): boolean {
    return this.roomPlayers().some(p => p.continentIndex === index);
  }

  selectContinent(index: number) {
    if (this.isContinentTaken(index) && this.myContinentIndex() !== index) return;
    this.wsService.chooseContinent(this.currentRoomId(), index);
  }

  isMyTurn() {
    if (!this.state) return false;
    return this.state.currentPlayerIndex === this.myCityId();
  }

  constructor(
    private ngZone: NgZone
  ) { }

  ngOnInit(): void {
    this.wsService.connect();

    this.wsService.roomUpdate$.subscribe(players => {
      this.roomPlayers.set(players);
    });

    this.wsService.gameStarted$.subscribe(data => {
      this.gamePhase.set('aiming');
      setTimeout(() => this.initCanvas(data.players), 50);
    });

    this.wsService.missileLaunched$.subscribe(data => {
      this.state.phase = 'defending';
      this.canDefend.set(true);
      this.defenseUsed = false;
      this.firingComplete = false;
      this.gameService.launchMissile(this.state, data.fromCityId, data.targetX, data.targetY);
      this.syncSignals();
    });

    this.wsService.defenseLaunched$.subscribe(data => {
      this.gameService.launchDefensiveMissile(this.state, data.fromCityId, data.targetMissileId);
      this.syncSignals();
    });

    this.wsService.turnAdvanced$.subscribe(data => {
      this.gameService.advanceTurn(this.state);
      this.syncSignals();
    });
  }

  ngAfterViewInit(): void {}

  ngOnDestroy(): void {
    if (this.animFrameId) cancelAnimationFrame(this.animFrameId);
    if (this.defenseTimeout) clearTimeout(this.defenseTimeout);
  }

  @HostListener('window:resize')
  onResize(): void {
    if (this.canvasRef && this.gamePhase() !== 'setup' && this.gamePhase() !== 'auth') {
      this.resizeCanvas();
    }
  }

  // --- AUTH ACTIONS ---
  async doLogin() {
    this.authError.set('');
    const res = await this.authService.login(this.authUsername(), this.authPassword());
    if (res.success) {
      this.playerName.set(this.authUsername());
      this.gamePhase.set('setup');
      this.refreshLeaderboard();
    } else {
      this.authError.set(res.message);
    }
  }

  async doRegister() {
    this.authError.set('');
    const res = await this.authService.register(this.authUsername(), this.authPassword());
    if (res.success) {
      this.playerName.set(this.authUsername());
      this.gamePhase.set('setup');
      this.refreshLeaderboard();
    } else {
      this.authError.set(res.message);
    }
  }

  async refreshLeaderboard() {
    const list = await this.authService.getLeaderboard();
    this.leaderboardRows.set(list);
  }

  updateAuthUser(event: Event) { 
    this.authUsername.set((event.target as HTMLInputElement).value); 
  }
  updateAuthPass(event: Event) { 
    this.authPassword.set((event.target as HTMLInputElement).value); 
  }

  // --- LOBBY ACTIONS ---
  updatePlayerName(event: Event): void {
    this.playerName.set((event.target as HTMLInputElement).value);
  }

  // --- ROOM ACTIONS ---
  updateJoinRoomId(event: Event) {
    this.joinRoomId.set((event.target as HTMLInputElement).value.toUpperCase());
  }

  async createRoom(): Promise<void> {
    const res = await this.wsService.createRoom(this.playerName().trim());
    if (res.success && res.roomId) {
      this.currentRoomId.set(res.roomId);
      this.myCityId.set(res.cityId);
      this.inRoom.set(true);
    }
  }

  async joinRoom(): Promise<void> {
    const res = await this.wsService.joinRoom(this.joinRoomId(), this.playerName().trim());
    if (res.success && res.roomId) {
      this.currentRoomId.set(res.roomId);
      this.myCityId.set(res.cityId);
      this.inRoom.set(true);
    } else {
      alert(res.error || 'Failed to join room');
    }
  }

  startGame(): void {
    this.wsService.startGame(this.currentRoomId());
  }

  private initCanvas(players: RoomPlayer[]): void {
    const canvas = this.canvasRef.nativeElement;
    this.ctx = canvas.getContext('2d')!;
    this.resizeCanvas();
    this.loadGeoJson();

    this.state = this.gameService.initGame(canvas.width, canvas.height, players);
    this.syncSignals();
    this.gameLoop();
  }

  private resizeCanvas(): void {
    const canvas = this.canvasRef.nativeElement;
    canvas.width = 1200;
    canvas.height = 800;
  }

  private async loadGeoJson() {
    if (this.worldMapPath) return;
    try {
      const res = await fetch('/assets/world.geojson');
      const data = await res.json();
      
      const path = new Path2D();
      const project = (lng: number, lat: number) => {
        const x = (lng + 180) * (1200 / 360);
        const y = (90 - lat) * (800 / 180);
        return [x, y];
      };

      data.features.forEach((feature: any) => {
        if (feature.geometry.type === 'Polygon') {
          feature.geometry.coordinates.forEach((ring: any) => {
            for (let i = 0; i < ring.length; i++) {
              const [px, py] = project(ring[i][0], ring[i][1]);
              if (i === 0) path.moveTo(px, py);
              else path.lineTo(px, py);
            }
          });
        } else if (feature.geometry.type === 'MultiPolygon') {
          feature.geometry.coordinates.forEach((polygon: any) => {
            polygon.forEach((ring: any) => {
              for (let i = 0; i < ring.length; i++) {
                const [px, py] = project(ring[i][0], ring[i][1]);
                if (i === 0) path.moveTo(px, py);
                else path.lineTo(px, py);
              }
            });
          });
        }
      });
      this.worldMapPath = path;
    } catch (e) {
      console.warn("Could not load world map geojson", e);
    }
  }

  private syncSignals(): void {
    if (!this.state) return;
    this.cities.set([...this.state.cities]);
    this.gamePhase.set(this.state.phase);
    this.turnNumber.set(this.state.turnNumber);
    this.winner.set(this.state.winner);
  }

  resetGame(): void {
    if (this.animFrameId) cancelAnimationFrame(this.animFrameId);
    this.gamePhase.set('setup');
    this.inRoom.set(false);
    this.currentRoomId.set('');
    this.myCityId.set(-1);
    this.winner.set(null);
  }

  onCanvasClick(event: MouseEvent): void {
    const canvas = this.canvasRef.nativeElement;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    
    const x = (event.clientX - rect.left) * scaleX;
    const y = (event.clientY - rect.top) * scaleY;

    if (this.state.phase === 'aiming' && this.isMyTurn()) {
      this.handleAimClick(x, y);
    } else if (this.state.phase === 'defending' && !this.isMyTurn()) {
      this.handleDefenseClick(x, y);
    }
  }

  onCanvasMouseMove(event: MouseEvent): void {
    if (!this.canvasRef) return;
    const canvas = this.canvasRef.nativeElement;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    
    const x = (event.clientX - rect.left) * scaleX;
    const y = (event.clientY - rect.top) * scaleY;
    
    this.mouseX = x;
    this.mouseY = y;
  }

  private handleAimClick(x: number, y: number): void {
    const groundY = this.canvasRef.nativeElement.height - 60;
    if (y > groundY) return;

    const currentCity = this.state.cities[this.myCityId()];
    if (!currentCity || currentCity.ammo <= 0) return;

    const dist = Math.abs(x - currentCity.x);
    if (dist < 80) return;

    this.wsService.launchMissile(this.currentRoomId(), this.myCityId(), x, y);
  }

  private handleDefenseClick(x: number, y: number): void {
    if (this.defenseUsed) return;
    
    const myCity = this.state.cities[this.myCityId()];
    if (!myCity.isAlive || myCity.ammo < 2) return;

    const incomingMissiles = this.state.missiles.filter(m => m.active && !m.isDefensive);
    let closest: Missile | null = null;
    let closestDist = Infinity;

    for (const m of incomingMissiles) {
      const d = Math.hypot(m.currentX - x, m.currentY - y);
      if (d < closestDist && d < 100) {
        closest = m;
        closestDist = d;
      }
    }

    if (closest) {
      this.wsService.launchDefense(this.currentRoomId(), this.myCityId(), closest.id);
      this.defenseUsed = true;
    }
  }

  skipDefense(): void {
    if (this.defenseTimeout) clearTimeout(this.defenseTimeout);
    this.endDefensePhase();
  }

  private endDefensePhase(): void {
    this.canDefend.set(false);

    const checkDefense = () => {
      const defensiveMissiles = this.state.missiles.filter(m => m.active && m.isDefensive);
      if (defensiveMissiles.length > 0) {
        setTimeout(checkDefense, 100);
      } else {
        this.afterTurnResolve();
      }
    };
    checkDefense();
  }

  private afterTurnResolve(): void {
    const waitForSettle = () => {
      const active = this.state.missiles.some(m => m.active);
      const exploding = this.state.explosions.some(e => e.active);
      if (active || exploding) {
        setTimeout(waitForSettle, 100);
        return;
      }

      // Check win condition
      const aliveCities = this.state.cities.filter(c => c.isAlive);
      const aliveWithAmmo = aliveCities.filter(c => c.ammo > 0 || this.state.missiles.some(m => m.fromCityId === c.id));
      
      if (aliveCities.length <= 1 || aliveWithAmmo.length === 0) {
        this.state.phase = 'gameover';
        let winnerCity = null;
        
        if (aliveCities.length === 1) {
          winnerCity = aliveCities[0];
        } else if (aliveWithAmmo.length === 0) {
             let maxH = -1;
             for (const c of aliveCities) {
                if (c.health > maxH) { maxH = c.health; winnerCity = c; }
                else if (c.health === maxH) winnerCity = null; // draw
             }
        }
        
        this.winner.set(winnerCity);
        
        // Trigger WIN recording via host
        if (winnerCity && this.myCityId() === 0) {
           const winnerRoomPlayer = this.roomPlayers().find(p => p.cityId === winnerCity!.id);
           if (winnerRoomPlayer) {
              this.authService.recordWin(winnerRoomPlayer.name);
           }
        }
        
        this.syncSignals();
        return;
      }

      // Only Host triggers the turn advance
      if (this.myCityId() === 0) {
         const currentTurnIdx = this.state.currentPlayerIndex;
         let next = (currentTurnIdx + 1) % this.state.cities.length;
         let attempts = 0;
         while (attempts < this.state.cities.length) {
            const city = this.state.cities[next];
            if (city.isAlive && city.ammo > 0) break;
            next = (next + 1) % this.state.cities.length;
            attempts++;
         }
         this.wsService.advanceTurn(this.currentRoomId(), next);
      }
    };

    setTimeout(waitForSettle, 500);
  }

  // ===== Game Loop =====
  private gameLoop = (): void => {
    this.update();
    this.render();
    this.animFrameId = requestAnimationFrame(this.gameLoop);
  };

  private update(): void {
    for (const star of this.state.stars) {
      star.alpha = 0.3 + 0.7 * Math.abs(Math.sin(Date.now() * star.twinkleSpeed));
    }

    const hadActiveMissiles = this.state.missiles.some(m => m.active && !m.isDefensive);
    this.gameService.updateMissiles(this.state);
    this.gameService.updateExplosions(this.state);
    const hasActiveMissiles = this.state.missiles.some(m => m.active && !m.isDefensive);

    if (this.state.phase === 'defending' && hadActiveMissiles && !hasActiveMissiles) {
      this.state.phase = 'result';
      this.canDefend.set(false);
      this.ngZone.run(() => {
        this.syncSignals();
        this.afterTurnResolve();
      });
    }
  }

  // ===== Rendering =====
  private render(): void {
    if (!this.canvasRef || !this.ctx) return;
    const canvas = this.canvasRef.nativeElement;
    const ctx = this.ctx;
    const w = canvas.width;
    const h = canvas.height;

    ctx.fillStyle = '#0a0a14'; // Dark ocean background
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.save();
    for (const star of this.state.stars) {
      ctx.globalAlpha = star.alpha;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Map aesthetic
    if (this.worldMapPath) {
      ctx.strokeStyle = 'rgba(0, 150, 255, 0.4)';
      ctx.lineWidth = 1.5;
      ctx.fillStyle = 'rgba(10, 40, 80, 0.6)';
      ctx.fill(this.worldMapPath);
      ctx.stroke(this.worldMapPath);
    }
    
    // Scanlines
    ctx.fillStyle = 'rgba(0, 255, 100, 0.02)';
    for (let i = 0; i < canvas.height; i += 4) {
      ctx.fillRect(0, i, canvas.width, 1);
    }

    this.renderGround(ctx, w, h);
    this.renderCities(ctx);
    this.renderMissiles(ctx);
    this.renderExplosions(ctx);
    this.renderCrosshair(ctx);
    this.renderDamageZones(ctx);
  }

  private renderGround(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const groundY = h - 60;
    const grd = ctx.createLinearGradient(0, groundY, 0, h);
    grd.addColorStop(0, '#1a1a3a');
    grd.addColorStop(1, '#0f0f2a');
    ctx.fillStyle = grd;
    ctx.fillRect(0, groundY, w, 60);

    ctx.strokeStyle = 'rgba(100, 100, 255, 0.2)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, groundY);
    ctx.lineTo(w, groundY);
    ctx.stroke();
  }

  private renderCities(ctx: CanvasRenderingContext2D): void {
    for (const city of this.state.cities) {
      for (const base of city.buildings) {
        if (base.destroyed) {
          ctx.fillStyle = 'rgba(80, 20, 20, 0.8)';
          ctx.beginPath();
          ctx.arc(base.x, base.y, 4, 0, Math.PI * 2);
          ctx.fill();
          
          ctx.strokeStyle = 'rgba(255, 50, 50, 0.3)';
          ctx.beginPath();
          ctx.arc(base.x, base.y, 6, 0, Math.PI * 2);
          ctx.stroke();
          continue;
        }

        // Alive base marker
        ctx.fillStyle = base.color;
        ctx.beginPath();
        ctx.arc(base.x, base.y, 4, 0, Math.PI * 2);
        ctx.fill();

        // Pulsing radar ring
        ctx.beginPath();
        const pulse = 8 + Math.sin(Date.now() * 0.005 + base.x) * 2;
        ctx.arc(base.x, base.y, pulse, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(0, 255, 150, ${0.2 + Math.random() * 0.1})`;
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      if (city.isAlive) {
        // Country HUD Background
        ctx.fillStyle = 'rgba(0, 20, 40, 0.6)';
        const hudW = 90;
        const hudH = 35;
        const hudX = city.x - hudW / 2;
        const hudY = city.y - 45;
        
        ctx.strokeStyle = city.color;
        ctx.lineWidth = 1;
        ctx.fillRect(hudX, hudY, hudW, hudH);
        ctx.strokeRect(hudX, hudY, hudW, hudH);

        // Name
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 11px "Inter", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(city.name, city.x, hudY + 12);

        // Health Bar
        const barW = 80;
        const barH = 4;
        const barX = city.x - barW / 2;
        const barY = hudY + 22;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
        ctx.fillRect(barX, barY, barW, barH);
        const healthRatio = city.health / city.maxHealth;
        ctx.fillStyle = healthRatio > 0.3 ? city.color : '#ff1744';
        ctx.fillRect(barX, barY, barW * healthRatio, barH);
      }

      if (city.id === this.state.cities[this.state.currentPlayerIndex]?.id &&
        city.isAlive && this.state.phase === 'aiming') {
        const bounce = Math.sin(Date.now() * 0.005) * 4;
        ctx.font = '16px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#ffffff';
        ctx.fillText('▼', city.x, city.y - 65 + bounce);
      }
    }
  }

  private renderMissiles(ctx: CanvasRenderingContext2D): void {
    for (const missile of this.state.missiles) {
      for (const tp of missile.trail) {
        ctx.beginPath();
        ctx.arc(tp.x, tp.y, 2, 0, Math.PI * 2);
        ctx.fillStyle = missile.isDefensive
          ? `rgba(255, 255, 255, ${tp.alpha * 0.6})`
          : `rgba(255, 100, 50, ${tp.alpha * 0.5})`;
        ctx.fill();
      }

      if (!missile.active) continue;

      ctx.beginPath();
      ctx.arc(missile.currentX, missile.currentY, missile.isDefensive ? 3 : 4, 0, Math.PI * 2);
      ctx.fillStyle = missile.color;
      ctx.fill();

      ctx.beginPath();
      ctx.arc(missile.currentX, missile.currentY, missile.isDefensive ? 8 : 12, 0, Math.PI * 2);
      const grad = ctx.createRadialGradient(
        missile.currentX, missile.currentY, 0,
        missile.currentX, missile.currentY, missile.isDefensive ? 8 : 12
      );
      grad.addColorStop(0, missile.isDefensive ? 'rgba(255,255,255,0.4)' : 'rgba(255,100,50,0.4)');
      grad.addColorStop(1, 'transparent');
      ctx.fillStyle = grad;
      ctx.fill();
    }
  }

  private renderExplosions(ctx: CanvasRenderingContext2D): void {
    for (const exp of this.state.explosions) {
      if (exp.alpha > 0) {
        ctx.beginPath();
        ctx.arc(exp.x, exp.y, exp.radius, 0, Math.PI * 2);
        const grad = ctx.createRadialGradient(
          exp.x, exp.y, 0, exp.x, exp.y, exp.radius
        );
        if (exp.color === '#0061ff') {
          grad.addColorStop(0, `rgba(0, 150, 255, ${exp.alpha * 0.8})`);
          grad.addColorStop(0.5, `rgba(0, 50, 200, ${exp.alpha * 0.4})`);
        } else if (exp.color === '#ff9100') {
          grad.addColorStop(0, `rgba(255, 200, 0, ${exp.alpha * 0.8})`);
          grad.addColorStop(0.5, `rgba(255, 100, 0, ${exp.alpha * 0.4})`);
        } else {
          grad.addColorStop(0, `rgba(255, 200, 100, ${exp.alpha * 0.8})`);
          grad.addColorStop(0.5, `rgba(255, 80, 30, ${exp.alpha * 0.4})`);
        }
        grad.addColorStop(1, 'transparent');
        ctx.fillStyle = grad;
        ctx.fill();
      }

      for (const p of exp.particles) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        
        if (exp.color === '#0061ff') {
          ctx.fillStyle = `rgba(0, ${100 + Math.random()*155}, 255, ${p.alpha})`;
        } else if (exp.color === '#ff9100') {
          ctx.fillStyle = `rgba(255, ${150 + Math.random()*105}, 0, ${p.alpha})`;
        } else {
          ctx.fillStyle = `rgba(255, ${Math.floor(100 + Math.random() * 100)}, 50, ${p.alpha})`;
        }
        
        ctx.fill();
      }
    }
  }

  private renderCrosshair(ctx: CanvasRenderingContext2D): void {
    if (this.state.phase !== 'aiming' || !this.isMyTurn()) return;

    const currentCity = this.state.cities[this.myCityId()];
    if (!currentCity) return;
    
    const distFromCenter = Math.hypot(this.mouseX - currentCity.x, this.mouseY - currentCity.y);
    if (distFromCenter < 80) return;

    ctx.strokeStyle = 'rgba(255, 50, 50, 0.6)';
    ctx.lineWidth = 1;
    const size = 15;

    ctx.beginPath();
    ctx.moveTo(this.mouseX - size, this.mouseY);
    ctx.lineTo(this.mouseX + size, this.mouseY);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(this.mouseX, this.mouseY - size);
    ctx.lineTo(this.mouseX, this.mouseY + size);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(this.mouseX, this.mouseY, 10, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 100, 50, 0.2)';
    ctx.setLineDash([4, 6]);
    ctx.beginPath();
    const startX = currentCity.x;
    const startY = currentCity.y;
    const dx = this.mouseX - startX;
    const dy = this.mouseY - startY;

    for (let t = 0; t <= 1; t += 0.05) {
      const px = startX + dx * t;
      const py = startY + dy * t;
      if (t === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.setLineDash([]);
  }

  private renderDamageZones(ctx: CanvasRenderingContext2D): void {
    if (this.state.phase !== 'aiming' || !this.isMyTurn()) return;

    for (const city of this.state.cities) {
      if (!city.isAlive || city.id === this.myCityId()) continue;
      
      const distFromCity = Math.hypot(this.mouseX - city.x, this.mouseY - city.y);
      if (distFromCity > 200) continue;

      for (const b of city.buildings) {
        if (b.destroyed) continue;
        
        const bLeft = b.x - 12;
        const bRight = b.x + 12;
        const bTop = b.y - 12;
        const bBottom = b.y + 12;
        
        if (this.mouseX >= bLeft && this.mouseX <= bRight && this.mouseY >= bTop && this.mouseY <= bBottom) {
          ctx.strokeStyle = 'rgba(255, 100, 100, 0.8)';
          ctx.lineWidth = 1;
          ctx.setLineDash([4, 4]);
          ctx.beginPath();
          ctx.arc(b.x, b.y, 10, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
          
          let dmgText = '25 DMG';
          ctx.font = '600 9px "Inter", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillStyle = ctx.strokeStyle;
          ctx.fillText(dmgText, b.x, b.y - 15);
        }
      }
    }
  }
}
