import { Component, input, output, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { GameService } from '../game.service';
import { AuthService } from '../auth.service';
import { RoomPlayer } from '../websocket.service';

@Component({
  selector: 'app-lobby',
  standalone: true,
  imports: [CommonModule],
  template: `
    <!-- Mostrar opciones si NO estamos dentro de una sala -->
    @if (!inRoom()) {
      <div class="lobby-controls">
        <div class="action-buttons">
          <!-- Botón para crear una sala nueva -->
          <button class="btn-primary" (click)="createRoom.emit()">CREAR CANAL SEGURO</button>
        </div>
        <div class="divider">O</div>
        <div class="input-group">
          <label>CÓDIGO DE CANAL (6 DÍGITOS)</label>
          <div style="display: flex; gap: 10px;">
            <!-- Input para introducir un código y unirse -->
            <input type="text" [value]="joinRoomId()" (input)="onJoinRoomIdChange($event)"
              placeholder="Introducir Código..." maxlength="6" style="flex: 1">
            <button class="btn-secondary" (click)="joinRoom.emit()" [disabled]="joinRoomId().length < 4">UNIRSE</button>
          </div>
        </div>
      </div>
    } @else {
      <!-- Interfaz uuna vez dentro de la sala -->
      <div class="room-waiting">
        <!-- Encabezado con información del código de la sala y botón regresar -->
        <h2 style="display: flex; align-items: center; gap: 15px;">
          <button class="btn-secondary" style="padding: 8px 12px; font-size: 1.2rem; line-height: 1;" (click)="leaveRoom.emit()" title="Volver al Menú">⬅️</button>
          CANAL: <span class="room-code">{{ currentRoomId() }}</span>
          <!-- Botón para copiar código portapapeles -->
          <button class="btn-copy" (click)="copyCode.emit()" [title]="copyStatus()">
            @if (copyStatus() === 'Copiado!') { ✅ } @else { 📋 }
          </button>
        </h2>

        <!-- Lista de jugadores conectados a la sala -->
        <div class="players-list">
          @for (player of roomPlayers(); track player.id) {
            <div class="player-item">
              <!-- Punto de color según el continente elegido -->
              <span class="color-dot"
                [style.background]="player.continentIndex >= 0 ? gameService.countryLocations[player.continentIndex].color : '#555'"></span>
              <span class="player-name">{{ player.name }}</span>
              <!-- Si el jugador ya ha elegido ubicación, vemos cuál es -->
              @if (player.continentIndex >= 0) {
                <span class="badge" style="background: rgba(255,255,255,0.1)">{{
                  gameService.countryLocations[player.continentIndex].name }}</span>
              }
              <!-- Distintivo si el jugador somos 'TÚ' -->
              @if (player.name === authService.currentUser()) {
                <span class="badge" style="border-color: #00e5ff; color: #00e5ff">TÚ</span>
              }
            </div>
          }
        </div>

        <!-- Opciones para elegir un sector/continente antes de empezar la partida -->
        <div class="continent-selector">
          <h3>SELECCIONA TU SECTOR:</h3>
          <div class="continent-grid">
            <!-- Recorrer continentes disponibles en GameService -->
            @for (loc of gameService.countryLocations; track loc.name; let i = $index) {
              <div class="continent-card" [class.selected]="myContinentIndex() === i"
                [class.taken]="isContinentTaken(i) && myContinentIndex() !== i" (click)="selectContinent.emit(i)">
                <!-- SVG map silhouette -->
                <div class="continent-drawing">
                  <svg viewBox="0 0 100 100" class="tactical-map">
                    @if (loc.name === 'Norteamérica') {
                    <path d="M20,10 L40,8 L55,15 L60,30 L55,40 L45,45 L40,60 L30,45 L15,40 L10,25 Z" fill="currentColor"
                      opacity="0.4" stroke="currentColor" stroke-width="1.5" />
                    }
                    @if (loc.name === 'Eurasia') {
                    <path d="M10,20 L30,15 L50,10 L70,8 L90,15 L95,35 L80,45 L60,50 L40,45 L20,40 Z" fill="currentColor"
                      opacity="0.4" stroke="currentColor" stroke-width="1.5" />
                    }
                    @if (loc.name === 'Sudamérica') {
                    <path d="M30,10 L50,15 L55,30 L45,60 L35,85 L25,60 L20,30 Z" fill="currentColor" opacity="0.4"
                      stroke="currentColor" stroke-width="1.5" />
                    }
                    @if (loc.name === 'África') {
                    <path d="M25,15 L50,10 L75,20 L80,45 L65,70 L50,85 L35,65 L20,45 L20,25 Z" fill="currentColor"
                      opacity="0.4" stroke="currentColor" stroke-width="1.5" />
                    }
                  </svg>
                </div>
                <div class="continent-name">{{ loc.name }}</div>
              </div>
            }
          </div>
        </div>

        <!-- Botón de Iniciar partida o mensajitos de espera -->
        <div style="margin-top: 30px;">
          @if (roomPlayers().length >= 2) {
            <!-- Solo el jugador creador de la sala tiene botón -->
            @if (myCityId() === 0) {
              <button class="btn-primary pulse" (click)="startGame.emit()" [disabled]="!allPlayersReady()">INICIAR GUERRA MUNDIAL</button>
            } @else {
              <div class="waiting-spinner">Esperando Autorización del Host...</div>
            }
          } @else {
            <div class="waiting-spinner">Reclutando más Operadores... ({{ roomPlayers().length }}/4)</div>
          }
        </div>
      </div>
    }
  `
})
export class LobbyComponent {
  // Inyección de servicios para obtener colores, continentes y el usuario actual
  public gameService = inject(GameService);
  public authService = inject(AuthService);

  // Propiedades recibidas (Inputs)
  inRoom = input<boolean>(false);
  joinRoomId = input<string>('');
  currentRoomId = input<string>('');
  roomPlayers = input<RoomPlayer[]>([]);
  myContinentIndex = input<number>(-1);
  myCityId = input<number>(-1);
  allPlayersReady = input<boolean>(false);
  copyStatus = input<string>('');

  // Eventos emitidos (Outputs)
  createRoom = output<void>();
  joinRoom = output<void>();
  leaveRoom = output<void>();
  startGame = output<void>();
  selectContinent = output<number>();
  copyCode = output<void>();
  joinRoomIdChange = output<string>();

  // Devuelve si ya otro jugador ocupó el continente "index"
  isContinentTaken(index: number): boolean {
    return this.roomPlayers().some(p => p.continentIndex === index);
  }

  // Notifica la escritura en el input del código
  onJoinRoomIdChange(event: any) {
    this.joinRoomIdChange.emit(event.target.value.toUpperCase());
  }
}
