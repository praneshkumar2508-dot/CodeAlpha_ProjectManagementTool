type WebSocketCallback = (data: any) => void;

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

    this.userId = userId;
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const host = window.location.port === '5173' ? '127.0.0.1:8000' : window.location.host;
    const wsUrl = `${protocol}//${host}/ws/${userId}`;
    this.socket = new WebSocket(wsUrl);

    this.socket.onopen = () => {
      console.log('🟢 WebSocket connected to TeamFlow AI real-time server');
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
      console.log('🟡 WebSocket disconnected, attempting reconnect...');
      this.reconnectTimeout = setTimeout(() => {
        if (this.userId) {
          this.connect(this.userId);
        }
      }, 3000);
    };

    this.socket.onerror = (err) => {
      console.error('WebSocket error:', err);
      this.socket?.close();
    };
  }

  joinProject(projectId: number) {
    this.currentProjectId = projectId;
    if (this.socket && this.socket.readyState === WebSocket.OPEN) {
      this.socket.send(JSON.stringify({
        action: 'join_project',
        project_id: projectId
      }));
    }
  }

  leaveProject(projectId: number) {
    if (this.socket && this.socket.readyState === WebSocket.OPEN) {
      this.socket.send(JSON.stringify({
        action: 'leave_project',
        project_id: projectId
      }));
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

