package com.example.demo;

import jakarta.persistence.*;

@Entity
@Table(name = "partidas")
public class Partida {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;

    @Column
    public String estado = "EN_CURSO";

    @Column
    public int numeroRonda;

    // Solo un JSON string por lo de ahora para no complicarlo
    @Column(columnDefinition = "TEXT")
    public String infoParticipantes;

    public Partida() {}
}
