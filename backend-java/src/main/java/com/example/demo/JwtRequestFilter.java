package com.example.demo;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.Collections;

// Este componente es un Filtro interceptor (Interceptor). 
// Todo tráfico HTTP que pase por el servidor, entra por este embudo antes de llegar a los controladores de Spring (Auth o Game).
@Component
public class JwtRequestFilter extends OncePerRequestFilter {

    @Autowired
    private JwtUtil jwtUtil;

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {

        // Extrae la cabecera 'Authorization' enviada vía HTTP desde LocalStorage de Angular
        final String authorizationHeader = request.getHeader("Authorization");

        String username = null;
        String jwt = null;

        // Si la cabecera existe y arranca con la palabra "Bearer" (Portador del Token):
        if (authorizationHeader != null && authorizationHeader.startsWith("Bearer ")) {
            jwt = authorizationHeader.substring(7); // Toma del char 7 en adelante para omitir "Bearer "
            try {
                // El filtro intenta abrir el token y extraer a quién pertenece.
                // Si el token fue hackeado o modificado, "extractUsername()" reventará rompiendo la lógica.
                username = jwtUtil.extractUsername(jwt);
            } catch (Exception e) {
                // Fallo al procesar el Token (Expirado, firmas rotas, etc.)
            }
        }

        // Si logramos sacar el nombre del token y en el Contexto Global de Spring todavía nadie se ha logueado
        if (username != null && SecurityContextHolder.getContext().getAuthentication() == null) {
            // Nota: Aquí se está forzando a que la URL del Endpoint REST acepte solo "middleware_admin". 
            // Para un sistema con DB real habría qué cargar la DB y mirar o simplemente validar un token sin ser Hardcodeado.
            // Puesto que el WebSocker está exento de esto por el SecurityConfig y la app es por Websocket, no rompe nada crucial, 
            // pero deberíamos validar contra BBDD de ser estrictos en una REST API común.
            if (jwtUtil.isTokenValid(jwt) && "middleware_admin".equals(username)) {
                // Creamos un Pasaporte (Token) nativo de Spring y le decimos a SecurityHolder: 
                // "Adelante, este usuario es real, déjalo pasar."
                UsernamePasswordAuthenticationToken authToken = new UsernamePasswordAuthenticationToken(
                        username, null, Collections.emptyList());
                SecurityContextHolder.getContext().setAuthentication(authToken);
            }
        }
        
        // Continua dejando pasar el tráfico y yéndonos al Controller solicitado originalmente
        chain.doFilter(request, response);
    }
}
