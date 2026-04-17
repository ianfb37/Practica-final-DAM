package com.example.demo;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/partidas")
public class PartidaController {

    @Autowired
    private PartidaRepository partidaRepository;
    
    @Autowired
    private UserRepository userRepository;

    @Autowired
    private ContinentRepository continentRepository;

    @PostMapping("/guardar")
    public ResponseEntity<?> guardar(@RequestBody Map<String, Object> body) {
        Partida p = new Partida();
        p.estado = "EN_CURSO";
        p.infoParticipantes = body.toString(); // simple mock
        return ResponseEntity.ok(partidaRepository.save(p));
    }

    @PostMapping("/finalizar")
    public ResponseEntity<?> finalizar(@RequestBody Map<String, Object> body) {
        // RF-07: Asignar 200 monedas al ganador y 50 al segundo
        try {
            if (body.containsKey("ganadorId")) {
                Long ganadorId = Long.parseLong(body.get("ganadorId").toString());
                userRepository.findById(ganadorId).ifPresent(u -> {
                    u.setCredits(u.getCredits() + 200);
                    u.setWins(u.getWins() + 1);
                    userRepository.save(u);
                });
            }
            if (body.containsKey("segundoId")) {
                Long segundoId = Long.parseLong(body.get("segundoId").toString());
                userRepository.findById(segundoId).ifPresent(u -> {
                    u.setCredits(u.getCredits() + 50);
                    userRepository.save(u);
                });
            }
        } catch (Exception e) {
            // Log error or handle
        }

        Partida p = new Partida();
        p.estado = "FINALIZADO";
        if (body.containsKey("numeroRonda")) {
            p.numeroRonda = Integer.parseInt(body.get("numeroRonda").toString());
        }
        p.infoParticipantes = body.toString();
        return ResponseEntity.ok(partidaRepository.save(p));
    }

    @PostMapping("/finalizar-con-posiciones")
    public ResponseEntity<?> finalizarConPos(@RequestBody List<Map<String, Object>> posiciones) {
        // Otorgar monedas según posición
        for (int i = 0; i < posiciones.size(); i++) {
            Map<String, Object> pos = posiciones.get(i);
            Long userId = Long.parseLong(pos.get("usuarioId").toString());
            int reward = 0;
            if (i == 0) reward = 200;
            else if (i == 1) reward = 50;

            if (reward > 0) {
                final int finalReward = reward;
                final int index = i;
                userRepository.findById(userId).ifPresent(u -> {
                    u.setCredits(u.getCredits() + finalReward);
                    if (index == 0) u.setWins(u.getWins() + 1);
                    userRepository.save(u);
                });
            }
        }

        Partida p = new Partida();
        p.estado = "FINALIZADO";
        p.infoParticipantes = posiciones.toString();
        return ResponseEntity.ok(partidaRepository.save(p));
    }

    @GetMapping
    public List<Partida> listPartidas() {
        return partidaRepository.findAll();
    }

    @GetMapping("/{id}")
    public ResponseEntity<?> getPartida(@PathVariable Long id) {
        return partidaRepository.findById(id).map(ResponseEntity::ok).orElse(ResponseEntity.notFound().build());
    }
}
