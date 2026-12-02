type WebSocketCallback = (data: any) => void;

function resolveWebSocketBaseUrl(): string {
  const explicitWs = (import.meta.env.VITE_WS_URL || '').trim().replace(/\/+$/, '');
  if (explicitWs) {
    return explicitWs;
  }

  const rawApi = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '');
  if (rawApi && /^https?:\/\//i.test(rawApi)) {
    const withoutApiPrefix = rawApi.replace(/\/api\/v1$/i, '');
    return withoutApiPrefix.replace(/^http:/i, 'ws:').replace(/^https:/i, 'wss:');
  }

  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const host = window.location.port === '5173' ? '127.0.0.1:8000' : window.location.host;
  return `${protocol}//${host}`;
}

class WebSocketClient {
  private socket: WebSocket | null = null;
  private userId: number | null = null;
  private listeners: Set<WebSocketCallback> = new Set();
  private reconnectTimeout: any = null;
  private currentProjectId: number | null = null;

  connect(userId: number) {
    if (this.socket && this.socket.readyState === WebSocket.OPEN && this.userId === userId) {
      return;
    }

    const token = localStorage.getItem('teamflow_token');
    if (!token) {
      return;
    }

    this.userId = userId;
    const baseUrl = resolveWebSocketBaseUrl();
    const wsUrl = `${baseUrl}/ws/${userId}?token=${encodeURIComponent(token)}`;
    this.socket = new WebSocket(wsUrl);

    this.socket.onopen = () => {
      if (this.currentProjectId) {
        this.joinProject(this.currentProjectId);
      }
    };

    this.socket.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        this.listeners.forEach((callback) => callback(data));
      } catch (err) {
        console.error('WebSocket parse error:', err);
      }
    };

    this.socket.onclose = () => {
      this.reconnectTimeout = setTimeout(() => {
        if (this.userId && localStorage.getItem('teamflow_token')) {
          this.connect(this.userId);
        }
      }, 3000);
    };

    this.socket.onerror = () => {
      this.socket?.close();
    };
  }

  joinProject(projectId: number) {
    this.currentProjectId = projectId;
    if (this.socket && this.socket.readyState === WebSocket.OPEN) {
      this.socket.send(
        JSON.stringify({
          action: 'join_project',
          project_id: projectId,
        })
      );
    }
  }

  leaveProject(projectId: number) {
    if (this.socket && this.socket.readyState === WebSocket.OPEN) {
      this.socket.send(
        JSON.stringify({
          action: 'leave_project',
          project_id: projectId,
        })
      );
    }
    if (this.currentProjectId === projectId) {
      this.currentProjectId = null;
    }
  }

  addListener(callback: WebSocketCallback) {
    this.listeners.add(callback);
    return () => this.listeners.delete(callback);
  }

  disconnect() {
    clearTimeout(this.reconnectTimeout);
    this.userId = null;
    this.socket?.close();
    this.socket = null;
  }
}

export const wsClient = new WebSocketClient();
