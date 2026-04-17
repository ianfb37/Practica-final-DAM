package com.example.demo;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.SignatureAlgorithm;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import javax.crypto.SecretKey;
import java.util.Date;

// Componente que asiste al servidor generando, leyendo y validando Tokens JWT (JSON Web Tokens)
@Component
public class JwtUtil {

    // Clave secreta en forma de Hash para firmar los tokens. Es vital que nadie más que el servidor la conozca.
    private final SecretKey key;

    // Tiempo de expiración de la sesión (por defecto 1 hora, en milisegundos)
    @Value("${jwt.expiration:3600000}")
    private long expiration;

    // Constructor que convierte nuestro texto secreto (string) a una Key válida para JWT HmacSha
    public JwtUtil(@Value("${jwt.secret:MI_CLAVE_SECRETA_JWT_MUY_LARGA_SOY_ADMIN_MIDDLEWARE_SECURE_TOKEN_12345}") String secret) {
        this.key = Keys.hmacShaKeyFor(secret.getBytes());
    }

    // Genera un token nuevo inyectándole el nombre de usuario (username) del cliente como "Subject".
    // La firma digital con la clave del servidor impide que el usuario (o hackers) modifiquen los datos del token por el camino.
    public String generateToken(String username) {
        return Jwts.builder()
                .setSubject(username)
                .setIssuedAt(new Date()) // Marca de fecha de inicio
                .setExpiration(new Date(System.currentTimeMillis() + expiration)) // Cuándo expira
                .signWith(key, SignatureAlgorithm.HS256) // Algoritmo de encriptación que cifra el contenido
                .compact(); // Devuelve el String gigante ("eyJh...") que ve el frontend
    }

    // Desencripta el token y obtiene de sus "Claims" (reivindicaciones) el usuario a quién le pertenece
    public String extractUsername(String token) {
        return getClaims(token).getSubject();
    }

    // Comprueba 2 cosas: 
    // 1. Que el token está firmado verdaderamente por nosotros (con nuestra secret key).
    // 2. Que no ha caducado por fecha (Expiration vs Date Actual).
    public boolean isTokenValid(String token) {
        try {
            return !getClaims(token).getExpiration().before(new Date());
        } catch (Exception e) {
            // Un token alterado en el Frontend fallará la desencriptación lanzando una excepción
            return false;
        }
    }

    // Método privado interno para leer la "carrocería" o contenido sellado (Claims) del Token.
    private Claims getClaims(String token) {
        return Jwts.parserBuilder()
                .setSigningKey(key)
                .build()
                .parseClaimsJws(token)
                .getBody();
    }
}
