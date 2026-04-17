import { Component, signal, output, input } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-auth',
  standalone: true,
  imports: [CommonModule],
  template: `
    <!-- Pantalla principal de autenticación -->
    <div class="auth-screen">
      <!-- Decorativos de fondo -->
      <div class="auth-bg-animation"></div>
      <div class="radar-sweep"></div>

      <!-- Tarjeta central de inicio de sesión/registro -->
      <div class="auth-card">
        <!-- Encabezado con título del juego -->
        <div class="auth-header">
          <h1 class="game-title glitch" data-text="W.A.R. NET">W.A.R. NET</h1>
          <h2 class="auth-subtitle">SISTEMA DE MANDO GLOBAL</h2>
          <div class="header-divider"></div>
        </div>

        <!-- Formulario de entrada -->
        <div class="auth-form">
          <!-- Campo de usuario -->
          <div class="input-container">
            <span class="input-icon">👤</span>
            <input type="text" [value]="username()" (input)="onUsernameChange($event)" required>
            <label>Username</label>
            <div class="input-highlight"></div>
          </div>

          <!-- Campo de contraseña -->
          <div class="input-container">
            <span class="input-icon">🔑</span>
            <input type="password" [value]="password()" (input)="onPasswordChange($event)" required>
            <label>Contraseña</label>
            <div class="input-highlight"></div>
          </div>

          <!-- Mensaje de error, si existe -->
          @if (error()) {
          <div class="auth-error pulse-danger">⚠️ {{ error() }}</div>
          }

          <!-- Botones de acción (Iniciar sesión / Registrarse) -->
          <div class="auth-actions">
            <!-- Emite el evento de login al hacer clic -->
            <button class="btn-cyber-primary" (click)="login.emit()" [disabled]="!username() || !password()">
              <span>Iniciar Sesión</span>
            </button>
            <!-- Emite el evento de registro al hacer clic -->
            <button class="btn-cyber-secondary" (click)="register.emit()" [disabled]="!username() || !password()">
              <span>Registrarse</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  `
})
export class AuthComponent {
  // Datos recibidos desde el componente padre (App)
  username = input<string>(''); // Nombre de usuario introducido
  password = input<string>(''); // Contraseña introducida
  error = input<string>('');    // Texto de error a mostrar si falla el login/registro

  // Eventos enviados al componente padre (App)
  usernameChange = output<string>(); // Avisa que el usuario ha cambiado el input de nombre
  passwordChange = output<string>(); // Avisa que el usuario ha cambiado el input de contraseña
  login = output<void>();            // Avisa que han pulsado el botón de "Iniciar Sesión"
  register = output<void>();         // Avisa que han pulsado el botón de "Registrarse"

  // Método que se llama al escribir en el campo "nombre de usuario"
  onUsernameChange(event: any) {
    this.usernameChange.emit(event.target.value);
  }

  // Método que se llama al escribir en el campo "contraseña"
  onPasswordChange(event: any) {
    this.passwordChange.emit(event.target.value);
  }
}
