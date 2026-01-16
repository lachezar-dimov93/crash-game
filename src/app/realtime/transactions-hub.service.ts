import { Injectable } from '@angular/core';
import * as signalR from '@microsoft/signalr';
import { BehaviorSubject } from 'rxjs';
import {
  IActiveRoundState,
  IBetsAcceptedMessage,
  IGameBetStateTransactionData,
} from '../types/models';
import { Logger } from '../shared/logger.service';

export type ConnectionStatus = 'Connected' | 'Reconnecting' | 'Offline';

@Injectable({ providedIn: 'root' })
export class TransactionsHubService {
  private hubConnection?: signalR.HubConnection;

  public activeRound$ = new BehaviorSubject<IActiveRoundState | null>(null);
  public creditResult$ = new BehaviorSubject<IGameBetStateTransactionData | null>(null);
  public debitResult$ = new BehaviorSubject<IGameBetStateTransactionData | null>(null);

  public connectionStatus$ = new BehaviorSubject<ConnectionStatus>('Offline');

  constructor(private logger: Logger) {}
  connect(sessionToken: string, hubUrl: string): void {
    // If connect is called multiple times, stop previous connection first.
    this.disconnect();

    this.hubConnection = new signalR.HubConnectionBuilder()
      .withUrl(hubUrl, {
        accessTokenFactory: () => sessionToken,
        transport: signalR.HttpTransportType.WebSockets,
      })
      .withAutomaticReconnect([0, 1000, 3000, 8000, 15000, 30000])
      .configureLogging(signalR.LogLevel.Information)
      .build();

    this.hubConnection.serverTimeoutInMilliseconds = 60_000; // default is 30s
    this.hubConnection.keepAliveIntervalInMilliseconds = 15_000;

    this.setupSignalRListeners();

    this.hubConnection.onclose((error) => {
      this.logger.warn('[SignalR] closed:', error?.message);
      this.connectionStatus$.next('Offline');

      // Fallback: attempt reconnect after a short delay
      setTimeout(() => {
        this.startConnection();
      }, 2000);
    });

    this.hubConnection.onreconnecting((error) => {
      this.logger.warn('[SignalR] reconnecting:', error?.message);
      this.connectionStatus$.next('Reconnecting');
    });

    this.hubConnection.onreconnected((connectionId) => {
      this.logger.info('[SignalR] reconnected:', connectionId);
      this.connectionStatus$.next('Connected');
    });

    this.hubConnection.on('betsaccepted', (payload: IBetsAcceptedMessage) => {
      // Optional broadcast event handled only to avoid "No client method" console warnings.
      this.logger.info('[Hub] betsaccepted', payload);
    });

    void this.startConnection();
  }

  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;

  private async startConnection(): Promise<void> {
    if (!this.hubConnection) return;

    try {
      await this.hubConnection.start();
      this.logger.info('[SignalR] connected');
      this.connectionStatus$.next('Connected');
    } catch (error) {
      this.logger.error('[SignalR] start failed:', error);
      this.connectionStatus$.next('Offline');

      // Minimal retry loop for cases where initial connect fails or reconnect gets stuck
      if (!this.reconnectTimer) {
        this.reconnectTimer = setTimeout(() => {
          this.reconnectTimer = null;
          this.startConnection();
        }, 3000);
      }
    }
  }

  private setupSignalRListeners(): void {
    if (!this.hubConnection) return;

    this.hubConnection.on('roundUpdate', (data: IActiveRoundState) => {
      this.logger.debug('[Hub] roundUpdate', data);
      this.activeRound$.next(data);
    });

    this.hubConnection.on('creditResult', (data: IGameBetStateTransactionData) => {
      this.logger.debug('[Hub] creditResult', data);
      this.creditResult$.next(data);
    });
    this.hubConnection.on('debitResult', (data: IGameBetStateTransactionData) => {
      this.logger.debug('[Hub] debitResult', data);
      this.debitResult$.next(data);
    });

    this.hubConnection.on('betsaccepted', (data: IBetsAcceptedMessage) => {
      this.logger.debug('[Hub] betsaccepted', data);
    });

    this.hubConnection.on('betsAccepted', (data: IBetsAcceptedMessage) => {
      this.logger.debug('[Hub] betsAccepted', data);
    });
  }

  disconnect(): void {
    if (this.hubConnection) {
      void this.hubConnection.stop();
      this.hubConnection = undefined;
      this.connectionStatus$.next('Offline');
    }
  }
}
