package com.example.demo;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/estadisticas")
public class EstadisticasController {

    @Autowired
    private PartidaRepository partidaSqlRepository;

    @Autowired
    private PartidaMongoRepository partidaMongoRepository;

    @PostMapping("/copiar")
    public ResponseEntity<?> copiarPartidas() {
        List<Partida> partidasSql = partidaSqlRepository.findAll();
        for (Partida p : partidasSql) {
            PartidaMongo pm = new PartidaMongo();
            pm.partidaIdSql = p.id;
            pm.estado = p.estado;
            pm.numeroRonda = p.numeroRonda;
            pm.infoPart icipantes = p.infoParticipantes;
            partidaMongoRepository.save(pm);
        }
        return ResponseEntity.ok("Copiadas " + partidasSql.size() + " partidas a MongoDB Atlas");
    }

    @GetMapping("/partidas")
    public List<PartidaMongo> listPartidasMongo() {
        return partidaMongoRepository.findAll();
    }

    @GetMapping("/usuario-top")
    public ResponseEntity<?> usuarioTop() {
        return ResponseEntity.ok("Usuario con más victorias (lógica a implementar agregando logs)");
    }

    @GetMapping("/tipo-continente-top")
    public ResponseEntity<?> tipoContinenteTop() {
        return ResponseEntity.ok("Tipo de continente con más victorias (lógica a implementar)");
    }

    @GetMapping("/ranking-usuarios")
    public ResponseEntity<?> rankingUsuarios() {
        return ResponseEntity.ok("Ranking de usuarios (lógica a implementar)");
    }

    @GetMapping("/ranking-tipos-continente")
    public ResponseEntity<?> rankingTiposContinente() {
        return ResponseEntity.ok("Ranking tipos continente (lógica a implementar)");
    }
}
