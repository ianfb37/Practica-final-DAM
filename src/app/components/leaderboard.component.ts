import { Component, input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { User } from '../auth.service';

@Component({
  selector: 'app-leaderboard',
  standalone: true,
  imports: [CommonModule],
  template: `
    <!-- Panel del ranking global situado al costado derecho del lobby -->
    <div class="leaderboard-panel">
      <h3>🏆 ÉLITE GLOBAL</h3>
      <div class="ranking-table">
        <!-- Renderiza iterativamente cada usuario en el Top 10 -->
        @for (top of players(); track top.username; let i = $index) {
          <div class="rank-row">
            <span>{{ i + 1 }}. {{ top.username }}</span>
            <span>{{ top.wins }} VICTORIAS</span>
          </div>
        }
      </div>
    </div>
  `
})
export class LeaderboardComponent {
  // Array que contiene el Top de jugadores con más victorias
  players = input<User[]>([]);
}
