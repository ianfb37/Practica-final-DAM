package com.example.demo;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Optional;

@RestController
@RequestMapping("/api/auth")
@CrossOrigin(origins = "*")
public class AuthController {

    @Autowired
    private UserRepository userRepository;

    public static class AuthRequest {
        public String username;
        public String password;
    }

    public static class AuthResponse {
        public boolean success;
        public String message;
        public String username;
        
        public AuthResponse(boolean success, String message, String username) {
            this.success = success;
            this.message = message;
            this.username = username;
        }
    }

    @PostMapping("/register")
    public ResponseEntity<AuthResponse> register(@RequestBody AuthRequest request) {
        if (request.username == null || request.username.trim().isEmpty() || request.password == null) {
            return ResponseEntity.badRequest().body(new AuthResponse(false, "Invalid data", null));
        }
        
        Optional<User> existing = userRepository.findByUsername(request.username);
        if (existing.isPresent()) {
            return ResponseEntity.badRequest().body(new AuthResponse(false, "Username already exists", null));
        }

        User newUser = new User(request.username, request.password);
        userRepository.save(newUser);
        return ResponseEntity.ok(new AuthResponse(true, "Registered successfully", newUser.getUsername()));
    }

    @PostMapping("/login")
    public ResponseEntity<AuthResponse> login(@RequestBody AuthRequest request) {
        Optional<User> user = userRepository.findByUsername(request.username);
        
        if (user.isEmpty() || !user.get().getPassword().equals(request.password)) {
            return ResponseEntity.status(401).body(new AuthResponse(false, "Invalid credentials", null));
        }

        return ResponseEntity.ok(new AuthResponse(true, "Login successful", user.get().getUsername()));
    }
}
