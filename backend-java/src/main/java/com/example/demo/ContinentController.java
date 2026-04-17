package com.example.demo;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.Optional;

@RestController
@RequestMapping("/api")
public class ContinentController {

    @Autowired
    private ContinentRepository continentRepository;

    @Autowired
    private UserRepository userRepository;

    // RF-08 Consultar Planetas(Continentes) del Usuario
    @GetMapping("/usuarios/{id}/continentes")
    public List<Continent> getContinentesByUsuario(@PathVariable Long id) {
        return continentRepository.findByPropietarioId(id);
    }

    // RF-09 Comprar
    @PostMapping("/usuarios/{id}/comprar-continente")
    public ResponseEntity<?> comprarContinente(@PathVariable Long id, @RequestBody Map<String, String> body) {
        Optional<User> uOpt = userRepository.findById(id);
        if (uOpt.isEmpty()) return ResponseEntity.notFound().build();
        User u = uOpt.get();

        String nombre = body.get("nombre");
        String tipo = body.get("tipo");
        int coste = 200;
        if ("Fuego".equalsIgnoreCase(tipo) || "Agua".equalsIgnoreCase(tipo) || "Planta".equalsIgnoreCase(tipo)) coste = 300;
        else if ("Aire".equalsIgnoreCase(tipo)) coste = 350;
        else if ("Roca".equalsIgnoreCase(tipo)) coste = 500;

        if (u.getCredits() < coste) {
            return ResponseEntity.badRequest().body("No tienes monedas suficientes");
        }
        u.setCredits(u.getCredits() - coste);
        userRepository.save(u);

        Continent c = new Continent(nombre, tipo, u);
        continentRepository.save(c);

        return ResponseEntity.ok(c);
    }

    // RF-10
    @PostMapping("/continentes")
    public ResponseEntity<?> crearContinente(@RequestBody Map<String, Object> body) {
        Long usuarioId = Long.parseLong(body.get("usuarioId").toString());
        String nombre = body.get("nombre").toString();
        String tipo = body.get("tipo").toString();

        User u = userRepository.findById(usuarioId).orElse(null);
        Continent c = new Continent(nombre, tipo, u);
        return ResponseEntity.ok(continentRepository.save(c));
    }

    // RF-11
    @GetMapping("/continentes")
    public List<Continent> listarContinentes() {
        return continentRepository.findAll();
    }

    // RF-12
    @GetMapping("/continentes/ranking")
    public List<Continent> rankingContinentes() {
        return continentRepository.findAllByOrderByVictoriasDesc();
    }

    // RF-13
    @PutMapping("/continentes/{id}")
    public ResponseEntity<?> actualizarContinente(@PathVariable Long id, @RequestBody Continent updates) {
        return continentRepository.findById(id).map(c -> {
            if (updates.nombre != null) c.nombre = updates.nombre;
            if (updates.tipo != null) c.tipo = updates.tipo;
            c.vidas = updates.vidas;
            c.victorias = updates.victorias;
            return ResponseEntity.ok(continentRepository.save(c));
        }).orElse(ResponseEntity.notFound().build());
    }

    // RF-14
    @DeleteMapping("/continentes/{id}")
    public ResponseEntity<?> eliminarContinente(@PathVariable Long id) {
        continentRepository.deleteById(id);
        return ResponseEntity.ok().build();
    }
}
