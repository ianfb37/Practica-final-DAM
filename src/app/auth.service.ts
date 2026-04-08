import { Injectable, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';

export interface User {
  id?: number;
  username: string;
  wins: number;
}

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private apiUrl = 'http://localhost:8080/api';
  
  public currentUser = signal<string | null>(null);

  constructor(private http: HttpClient) {}

  async login(username: string, password: string):Promise<{success: boolean, message: string}> {
    try {
      const res: any = await firstValueFrom(this.http.post(`${this.apiUrl}/auth/login`, { username, password }));
      if (res.success) {
        this.currentUser.set(res.username);
      }
      return { success: res.success, message: res.message };
    } catch (err: any) {
      console.error('Login error detail:', err);
      return { success: false, message: err.error?.message || 'Login failed' };
    }
  }

  async register(username: string, password: string):Promise<{success: boolean, message: string}> {
    try {
      const res: any = await firstValueFrom(this.http.post(`${this.apiUrl}/auth/register`, { username, password }));
      if (res.success) {
        this.currentUser.set(res.username);
      }
      return { success: res.success, message: res.message };
    } catch (err: any) {
      console.error('Registration error detail:', err);
      return { success: false, message: err.error?.message || 'Registration failed' };
    }
  }
  
  logout() {
    this.currentUser.set(null);
  }

  async getLeaderboard(): Promise<User[]> {
    try {
      return await firstValueFrom(this.http.get<User[]>(`${this.apiUrl}/leaderboard`));
    } catch (err) {
      console.warn("Could not fetch leaderboard", err);
      return [];
    }
  }

  async recordWin(username: string) {
    try {
      await firstValueFrom(this.http.post(`${this.apiUrl}/leaderboard/win`, { username }));
    } catch (err) {
      console.warn("Could not record win", err);
    }
  }
}
