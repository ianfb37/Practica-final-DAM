package com.example.demo;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface ContinentRepository extends JpaRepository<Continent, Long> {
    List<Continent> findByPropietarioId(Long usuarioId);
    List<Continent> findAllByOrderByVictoriasDesc();
}
