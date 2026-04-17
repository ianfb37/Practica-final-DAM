import { useState, useCallback, useEffect } from 'react';

export interface RoomPlayer {
  id: string;
  name: string;
  cityId: number;
  continentIndex: number;
  isBot?: boolean;
}

export const useWebsocket = (onMessage: (type: string, data: any) => void) => {
  const [socket, setSocket] = useState<WebSocket | null>(null);
  const [connected, setConnected] = useState(false);
  const reconnectInterval = 3000;

  const connect = useCallback((url: string) => {
    console.log("DEBUG: Connecting to:", url);
    const ws = new WebSocket(url);

    ws.onopen = () => {
      console.log("DEBUG: Connected ✅");
      setConnected(true);
    };

    ws.onclose = () => {
      console.warn("DEBUG: Disconnected ❌. Retrying...");
      setConnected(false);
      setTimeout(() => connect(url), reconnectInterval);
    };

    ws.onmessage = (event) => {
      const payload = JSON.parse(event.data);
      if (payload.type) {
        onMessage(payload.type, payload.data);
      }
    };

    setSocket(ws);
  }, [onMessage]);

  const send = useCallback((type: string, data: any) => {
    if (socket && socket.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify({ type, data }));
    } else {
      console.warn("DEBUG: Socket not open. Retrying send:", type);
      setTimeout(() => send(type, data), 500);
    }
  }, [socket]);

  return { connected, send, connect };
};
