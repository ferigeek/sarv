package com.github.ferigeek.sarv.repository;

import com.github.ferigeek.sarv.entity.Media;
import com.github.ferigeek.sarv.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface MediaRepository extends JpaRepository<Media, Long> {

    Optional<Media> findBySha256AndOwner(String sha256, User owner);
}
