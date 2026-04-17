package com.example.demo;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

@Document(collection = "partidas_stats")
public class PartidaMongo {
    @Id
    public String _id;
    
    public Long partidaIdSql;
    public String estado;
    public int numeroRonda;
    public String infoParticipantes;

    public PartidaMongo() {}
}
