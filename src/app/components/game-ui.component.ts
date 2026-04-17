import { Component, input, output, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { GameService } from '../game.service';
import { AuthService } from '../auth.service';
import { GamePhase, City, GameState } from '../models/game.models';

@Component({
  selector: 'app-game-ui',
  standalone: true,
  imports: [CommonModule],
  template: `
    <!-- Contenedor general superpuesto en Canvas -->
    <div class="hud-overlay">
      
      <!-- 1. BARRA SUPERIOR (Info del Turno, Botín y Alertas) -->
      <div class="top-bar">
        <!-- Parte Izquierda: Información básica del turno -->
        <div class="turn-info">
          <span class="turn-label">TURNO {{ turnNumber() }}</span>
          <span class="phase-label" [style.color]="currentPlayerColor()">
            Turno de {{ currentPlayerName() }}
          </span>
          <!-- Temporizador si estamos en fase de apuntado -->
          @if (phase() === 'aiming') {
            <div class="turn-timer" [class.warning]="turnTimer() <= 10">
              ⏳ {{ Math.ceil(turnTimer()) }}s
            </div>
          }
        </div>

        <!-- Parte Central: Botín acumulado en tiempo real (destrucción de edificios) -->
        <div class="live-loot">
          <span class="loot-icon">💰</span>
          <span class="loot-value">{{ state()?.lootEarned || 0 }} CC Obtenidos</span>
        </div>

        <!-- Habilidad consumible: Aparece solo si es tu turno y posees apoyo aéreo en el inventario -->
        @if (isMyTurn() && phase() === 'aiming' && (authService.currentUserStats()?.alliedSupportCount || 0) > 0) {
          <button class="btn-ally pulse" (click)="callAlliedSupport.emit()">
            📞 LLAMAR ALIADOS ({{ authService.currentUserStats()?.alliedSupportCount }})
          </button>
        }

        <!-- Parte Derecha: Indicadores interactivos sobre QUÉ debes hacer -->
        <div class="phase-indicator">
          @if (isMyTurn()) {
            @if (phase() === 'aiming') {
              <span class="phase-text pulse">🎯 TU TURNO: SELECCIONA OBJETIVO</span>
            }
            @if (phase() === 'defending' || phase() === 'firing') {
              <span class="phase-text">🚀 MISIL EN VUELO</span>
            }
          } @else {
            @if (phase() === 'defending' && canDefend()) {
              <span class="phase-text pulse">🛡️ ¡DEFIENDE! Haz clic en los misiles enemigos</span>
            } @else {
              <span class="phase-text">⏳ Esperando a {{ currentPlayerName() }}...</span>
            }
          }
        </div>
      </div>

      <!-- 2. BARRAS DE VIDA INFERIORES (Estadísticas de cada Ciudad/Facción) -->
      <div class="health-bars">
        @for (city of cities(); track city.id) {
          <div class="city-health" [class.dead]="!city.isAlive">
            <!-- Nombre de la ciudad / Muestra '[BOT]' si ha entrado AFK -->
            <span class="city-name" [style.color]="city.color">
              {{ city.name }}
              @if (city.isBot) {
                <span style="color: #ef4444; font-size: 0.7em;">[BOT]</span>
              }
            </span>
            <!-- Contenedor progreso barra de vida (Ancho animado via style.width) -->
            <div class="health-bar-bg">
              <div class="health-bar-fill" [style.width.%]="city.health" [style.background]="city.color"
                [class.low-health]="city.health <= 30"></div>
            </div>
            <!-- Valores numéricos Vida / Misiles en reserva -->
            <div class="stats-row">
              <span class="health-text">{{ city.health }}%</span>
              <span class="ammo-text">🧨 Misil: {{ city.ammo }}</span>
            </div>

            <!-- Visualizador etiquetas habilidades activadas en la fracción -->
            <div class="active-skills">
              @for (skill of city.activeSkills; track skill) {
                <span class="skill-badge" [class]="skill">{{ skill.toUpperCase() }}</span>
              }
            </div>
          </div>
        }
      </div>
    </div>

    <!-- 3. MODAL DE ROULETTE (Caja Sorpresa Aleatoria) -->
    @if (rouletteVisible()) {
      <div class="roulette-overlay">
        <div class="roulette-modal">
          <div class="roulette-header">🎲 ADQUISICIÓN TÁCTICA</div>
          <div class="roulette-player">Objetivo: <span [style.color]="'#00e5ff'">{{ roulettePlayer() }}</span></div>
          <!-- Animación simulando giro tragaperras -->
          <div class="roulette-spinner">
            <div class="spinner-window">
              <div class="spinner-text pulse">{{ rouletteDisplaySkill() }}</div>
            </div>
          </div>
          <!-- Descripción de la habilidad resuelta una vez que se detiene (tarda unos segs) -->
          @if (rouletteSkillDescription()) {
            <div class="roulette-description pulse" style="margin-top: 15px; font-size: 1rem; color: #00e5ff; text-align: center; border-top: 1px solid rgba(255,255,255,0.1); padding-top: 15px;">
              {{ rouletteSkillDescription() }}
            </div>
          }
          <div class="roulette-glow"></div>
        </div>
      </div>
    }

    <!-- 4. MODAL GLOBAL DE FIN DE PARTIDA / OVER SCREEN -->
    @if (phase() === 'gameover') {
      <div class="gameover-overlay">
        <div class="gameover-card reward-card">
          <div class="terminal-header">COMBATE FINALIZADO</div>

          <!-- Si hubo ganador indiscutible -->
          @if (winner()) {
            <h2 class="winner-text" [style.color]="winner()!.color">
              🏆 {{ winner()!.name }} HA DOMINADO 🏆
            </h2>
          } @else {
            <!-- Si todos murieron o fue empate a stats al no quedar balas -->
            <h2 class="winner-text">💀 ANIQUILACIÓN MUTUA 💀</h2>
          }

          <!-- Desglose de ganancia obtenida -->
          <div class="reward-summary">
            <h3>GANANCIAS DE COMBATE:</h3>
            <div class="reward-row">
              <span>BONO DE VICTORIA</span>
              <span class="reward-value">{{ winBonus() }} CC</span>
            </div>
            <div class="reward-row">
              <span>BOTÍN DE DESTRUCCIÓN</span>
              <span class="reward-value">{{ state()?.lootEarned || 0 }} CC</span>
            </div>
            <div class="reward-divider"></div>
            <div class="reward-total">
              <span>TOTAL</span>
              <span class="reward-value gold">{{ totalEarnings() }} CC</span>
            </div>
          </div>

          <button class="btn-primary" (click)="resetGame.emit()">VOLVER AL INICIO</button>
        </div>
      </div>
    }
  `
})
export class GameUIComponent {
  public authService = inject(AuthService);
  Math = Math;

  // Variables inyectadas por app.ts para mostrar estados core de la lógica del juego
  phase = input<GamePhase>('aiming');        // Fases: aiming, firing, defending, result, gameover
  turnNumber = input<number>(1);             // Ronda actual
  turnTimer = input<number>(30);             // Tiempo cuenta atrás (para inactividad)
  cities = input<City[]>([]);                // Las ciudades jugadoras con su info (vida, ammo, stats)
  winner = input<City | null>(null);         // Ciudad ganadora (null si estamos en curso)
  canDefend = input<boolean>(false);         // ¿Puede este cliente disparar un anti-misil (fase defending)? 
  state = input<GameState | null>(null);     // Estado puro inyectado para sacar `lootEarned`
  isMyTurn = input<boolean>(false);          // Control boleano para mostrar interfaz apropiada
  currentPlayerName = input<string>('');     // Nombre string
  currentPlayerColor = input<string>('');    // Color del actual para headers

  // Roulette inputs - Control visual modal Ruleta de Sorpresas (skill-roulette)
  rouletteVisible = input<boolean>(false);
  roulettePlayer = input<string>('');
  rouletteDisplaySkill = input<string>('');
  rouletteSkillDescription = input<string>('');

  // Rewards inputs (Resultado Final)
  winBonus = input<number>(0);
  totalEarnings = input<number>(0);

  // Botones y outputs directos
  callAlliedSupport = output<void>(); // Se emite indicando Uso del Item Botón Arriba a Izq
  resetGame = output<void>();         // Abandonar match en OverScreen y volver Lobby
}
