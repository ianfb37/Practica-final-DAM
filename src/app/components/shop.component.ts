import { Component, inject, output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AuthService } from '../auth.service';

@Component({
  selector: 'app-shop',
  standalone: true,
  imports: [CommonModule],
  template: `
    <!-- Contenedor principal de la Armería (Tienda de mejoras) -->
    <div class="shop-container">
      <h1 class="game-title">🛠️ ARMERÍA ESTRATÉGICA</h1>
      <!-- Muestra el saldo actual disponible del jugador (CC = Monedas) -->
      <div class="credits-display">SALDO: <span class="cc-value">{{ authService.currentUserStats()?.credits }} CC</span></div>

      <!-- Cuadrícula con las opciones para comprar -->
      <div class="upgrade-grid">
        <!-- 1. Mejora de Vida -->
        <div class="upgrade-item">
          <div class="upgrade-info">
            <span class="upgrade-name">BLINDAJE DE TITANIO (VIDA)</span>
            <span class="upgrade-desc">Aumenta la vida máxima de la ciudad un 10% por nivel.</span>
          </div>
          <!-- Representación de niveles en forma de puntos (1 a 5) -->
          <div class="upgrade-progress">
            @for (dot of [1,2,3,4,5]; track dot) {
              <!-- Llena el punto si el nivel actual lo iguala o supera -->
              <div class="progress-dot" [class.filled]="(authService.currentUserStats()?.healthLevel || 0) >= dot"></div>
            }
          </div>
          <!-- Botón de compra / Mejora -->
          <button class="btn-shop" [disabled]="(authService.currentUserStats()?.healthLevel || 0) >= 5" (click)="buyUpgrade.emit('health')">
            MEJORAR ({{ ((authService.currentUserStats()?.healthLevel || 0) + 1) * 200 }} CC)
          </button>
        </div>

        <!-- 2. Mejora de Munición -->
        <div class="upgrade-item">
          <div class="upgrade-info">
            <span class="upgrade-name">SILOS AMPLIADOS (MUNICIÓN)</span>
            <span class="upgrade-desc">Empieza con +5 misiles extra por nivel.</span>
          </div>
          <div class="upgrade-progress">
            @for (dot of [1,2,3,4,5]; track dot) {
              <div class="progress-dot" [class.filled]="(authService.currentUserStats()?.ammoLevel || 0) >= dot"></div>
            }
          </div>
          <button class="btn-shop" [disabled]="(authService.currentUserStats()?.ammoLevel || 0) >= 5" (click)="buyUpgrade.emit('ammo')">
            MEJORAR ({{ ((authService.currentUserStats()?.ammoLevel || 0) + 1) * 200 }} CC)
          </button>
        </div>

        <!-- 3. Mejora de Velocidad -->
        <div class="upgrade-item">
          <div class="upgrade-info">
            <span class="upgrade-name">PROPULSIÓN DE PLASMA (VELOCIDAD)</span>
            <span class="upgrade-desc">Los misiles viajan un 10% más rápido por nivel.</span>
          </div>
          <div class="upgrade-progress">
            @for (dot of [1,2,3,4,5]; track dot) {
              <div class="progress-dot" [class.filled]="(authService.currentUserStats()?.speedLevel || 0) >= dot"></div>
            }
          </div>
          <button class="btn-shop" [disabled]="(authService.currentUserStats()?.speedLevel || 0) >= 5" (click)="buyUpgrade.emit('speed')">
            MEJORAR ({{ ((authService.currentUserStats()?.speedLevel || 0) + 1) * 200 }} CC)
          </button>
        </div>

        <!-- 4. Consumible: Apoyo Aliado (misil invencible usado durante partida) -->
        <div class="upgrade-item consumable">
          <div class="upgrade-info">
            <span class="upgrade-name">APOYO AÉREO ALIADO</span>
            <span class="upgrade-desc">Solicita un potente misil de la OTAN durante tu turno.</span>
          </div>
          <div class="upgrade-count">PROPIEDAD: {{ authService.currentUserStats()?.alliedSupportCount }}</div>
          <button class="btn-shop buy-btn" (click)="buySupport.emit()">COMPRAR 1 (150 CC)</button>
        </div>
      </div>
    </div>
  `
})
export class ShopComponent {
  // Servicio inyectado para consultar las monedas directamente
  public authService = inject(AuthService);
  
  // Eventos hacia fuera informando qué comprar
  buyUpgrade = output<string>();
  buySupport = output<void>();
}
