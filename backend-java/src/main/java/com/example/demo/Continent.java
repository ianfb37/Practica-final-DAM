package com.example.demo;

import jakarta.persistence.*;
import com.fasterxml.jackson.annotation.JsonIgnore;

@Entity
@Table(name = "continentes")
public class Continent {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;

    @Column(nullable = false)
    public String nombre;

    @Column(nullable = false)
    public String tipo;

    @Column(nullable = false)
    public int vidas = 5;

    @Column(nullable = false)
    public int victorias = 0;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "usuario_id", nullable = true)
    @JsonIgnore
    public User propietario;

    public Continent() {}

    public Continent(String nombre, String tipo, User propietario) {
        this.nombre = nombre;
        this.tipo = tipo;
        this.propietario = propietario;
        this.vidas = 5;
        this.victorias = 0;
    }
}
