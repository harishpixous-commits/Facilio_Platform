import { Injectable, inject, signal, OnDestroy, NgZone } from '@angular/core';
import { HubConnectionBuilder, HubConnection, HubConnectionState, LogLevel } from '@microsoft/signalr';
import { readApiToken } from '../api/api.config';
import { SessionService } from '../auth/session.service';
import { NotificationsApi } from '../notifications/notifications.api';
import { Subject } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class SignalRService implements OnDestroy {
  private readonly session = inject(SessionService);
  private readonly zone = inject(NgZone);
  private connection: HubConnection | null = null;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;

  readonly unreadCount = signal(0);
  readonly dashboardRefresh = new Subject<void>();
  readonly notification = new Subject<{ title: string; body?: string; entityType?: string; entityId?: string }>();

  connect(): void {
    if (this.connection?.state === HubConnectionState.Connected) return;
    this.dispose();

    const token = readApiToken();
    if (!token) return;

    this.connection = new HubConnectionBuilder()
      .withUrl('/hub/notifications', { accessTokenFactory: () => readApiToken() ?? '' })
      .withAutomaticReconnect([0, 2000, 5000, 10000, 30000])
      .configureLogging(LogLevel.Warning)
      .build();

    this.connection.on('Notification', (data: { title: string; body?: string; entityType?: string; entityId?: string }) => {
      this.zone.run(() => this.notification.next(data));
    });

    this.connection.on('BadgeCount', (count: number) => {
      this.zone.run(() => this.unreadCount.set(count));
    });

    this.connection.on('DashboardRefresh', () => {
      this.zone.run(() => this.dashboardRefresh.next());
    });

    this.connection.onclose(() => {
      if (this.session.signedIn()) this.scheduleReconnect();
    });

    this.connection.start().catch(() => this.scheduleReconnect());
  }

  disconnect(): void {
    this.dispose();
  }

  ngOnDestroy(): void {
    this.dispose();
  }

  private dispose(): void {
    if (this.reconnectTimer) { clearTimeout(this.reconnectTimer); this.reconnectTimer = null; }
    if (this.connection) { this.connection.stop().catch(() => {}); this.connection = null; }
  }

  private scheduleReconnect(): void {
    if (this.reconnectTimer) return;
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      if (this.session.signedIn()) this.connect();
    }, 15000);
  }
}
