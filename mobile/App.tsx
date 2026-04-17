import React, { useState, useEffect, useCallback } from 'react';
import { 
  StyleSheet, Text, View, TextInput, TouchableOpacity, 
  Dimensions, ImageBackground, StatusBar, Animated 
} from 'react-native';
import * as ScreenOrientation from 'expo-screen-orientation';
import { useOrientation } from './src/hooks/useOrientation';
import { useWebsocket } from './src/services/websocket';
import { RotateCw, Shield, Zap, Globe } from 'lucide-react-native';

const { width, height } = Dimensions.get('window');

export default function App() {
  const [phase, setPhase] = useState<'auth' | 'lobby' | 'game'>('auth');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [serverIp, setServerIp] = useState('192.168.1.'); // Pre-fill for convenience
  const { isPortrait } = useOrientation();
  
  // Animation for the warning
  const warningOpacity = React.useRef(new Animated.Value(0)).current;

  const onMessage = useCallback((type: string, data: any) => {
    console.log("DEBUG: Mobile received", type, data);
    // TODO: Handle game state updates here
  }, []);

  const { connect, send, connected } = useWebsocket(onMessage);

  useEffect(() => {
    // Lock to landscape by default, but show warning if user hasn't rotated
    ScreenOrientation.unlockAsync(); 
  }, []);

  useEffect(() => {
    if (isPortrait) {
      Animated.timing(warningOpacity, {
        toValue: 1,
        duration: 500,
        useNativeDriver: true,
      }).start();
    } else {
      Animated.timing(warningOpacity, {
        toValue: 0,
        duration: 500,
        useNativeDriver: true,
      }).start();
    }
  }, [isPortrait]);

  const handleLogin = async () => {
    if (!serverIp.includes('.')) {
      setError('IP del servidor no válida');
      return;
    }
    
    try {
      const response = await fetch(`http://${serverIp}:8080/api/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });
      const data = await response.json();
      if (data.success) {
        connect(`ws://${serverIp}:8080/game`);
        setPhase('lobby');
      } else {
        setError(data.message || 'Error al iniciar sesión');
      }
    } catch (e) {
      setError('No se pudo conectar con el servidor');
    }
  };

  return (
    <View style={styles.container}>
      <StatusBar hidden />
      
      {/* 1. AUTH SCREEN */}
      {phase === 'auth' && (
        <View style={styles.authContainer}>
          <View style={styles.authCard}>
            <Text style={styles.title}>W.A.R. NET</Text>
            <Text style={styles.subtitle}>MOBILE COMMAND UNIT</Text>
            
            <View style={styles.inputGroup}>
              <Text style={styles.label}>NÚMERO DE IP DEL SERVIDOR</Text>
              <TextInput 
                style={styles.input} 
                value={serverIp} 
                onChangeText={setServerIp} 
                keyboardType="numeric"
                placeholder="192.168.1.XX"
                placeholderTextColor="#333"
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>AGENTE</Text>
              <TextInput 
                style={styles.input} 
                value={username} 
                onChangeText={setUsername} 
                autoCapitalize="none"
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>CLAVE SECRETA</Text>
              <TextInput 
                style={styles.input} 
                value={password} 
                onChangeText={setPassword} 
                secureTextEntry 
              />
            </View>

            {error ? <Text style={styles.errorText}>⚠️ {error}</Text> : null}

            <TouchableOpacity style={styles.primaryBtn} onPress={handleLogin}>
              <Text style={styles.btnText}>ENLAZAR SISTEMAS</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* 2. LOBBY/ROOM SCREEN (Placeholder) */}
      {phase === 'lobby' && (
        <View style={styles.center}>
          <Globe color="#00e5ff" size={60} />
          <Text style={styles.title}>CONEXIÓN ESTABLECIDA</Text>
          <Text style={styles.status}>Esperando despliegue de mapa...</Text>
          <Text style={[styles.status, {color: connected ? '#00ff88' : '#ff4444'}]}>
             {connected ? 'Sincronizado' : 'Conectando WebSocket...'}
          </Text>
        </View>
      )}

      {/* OVERLAY WARNING: WRONG ORIENTATION */}
      {isPortrait && (
        <Animated.View style={[styles.warningOverlay, { opacity: warningOpacity }]}>
          <View style={styles.warningBox}>
            <RotateCw color="#00e5ff" size={80} strokeWidth={1} />
            <Text style={styles.warningTitle}>GIRA TU DISPOSITIVO</Text>
            <Text style={styles.warningText}>Ponlo en horizontal para acceder al mapa táctico</Text>
          </View>
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#050505',
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  authContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  authCard: {
    width: '100%',
    maxWidth: 500,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 20,
    padding: 30,
    borderWidth: 1,
    borderColor: 'rgba(0, 229, 255, 0.3)',
  },
  title: {
    fontSize: 42,
    fontWeight: '900',
    color: '#fff',
    textAlign: 'center',
    letterSpacing: 4,
    textShadowColor: 'rgba(0, 229, 255, 0.5)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 10,
  },
  subtitle: {
    fontSize: 14,
    color: '#00e5ff',
    textAlign: 'center',
    marginBottom: 30,
    letterSpacing: 2,
    fontWeight: 'bold',
  },
  inputGroup: {
    marginBottom: 20,
  },
  label: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: 11,
    marginBottom: 8,
    fontWeight: 'bold',
    letterSpacing: 1,
  },
  input: {
    backgroundColor: 'rgba(0,0,0,0.5)',
    borderRadius: 10,
    padding: 15,
    color: '#fff',
    fontSize: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  primaryBtn: {
    backgroundColor: '#00e5ff',
    padding: 20,
    borderRadius: 12,
    marginTop: 10,
    alignItems: 'center',
  },
  btnText: {
    color: '#000',
    fontWeight: '900',
    fontSize: 16,
    letterSpacing: 1,
  },
  errorText: {
    color: '#ff4444',
    textAlign: 'center',
    marginBottom: 15,
    fontWeight: 'bold',
  },
  status: {
    color: '#fff',
    marginTop: 20,
    fontSize: 18,
    textAlign: 'center',
  },
  warningOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(5, 5, 5, 0.95)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 9999,
  },
  warningBox: {
    alignItems: 'center',
    padding: 40,
  },
  warningTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#fff',
    marginTop: 30,
    letterSpacing: 2,
  },
  warningText: {
    fontSize: 16,
    color: 'rgba(255,255,255,0.7)',
    textAlign: 'center',
    marginTop: 10,
    lineHeight: 24,
  }
});
