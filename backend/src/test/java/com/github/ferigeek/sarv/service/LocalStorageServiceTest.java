package com.github.ferigeek.sarv.service;

import com.github.ferigeek.sarv.dto.response.StoredObject;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import static org.assertj.core.api.Assertions.assertThat;

@DisplayName("LocalStorageService")
class LocalStorageServiceTest {

    @TempDir
    Path tempDir;

    @Test
    @DisplayName("stores content-addressed bytes and leaves no temporary files")
    void storesFileAndCleansTemporaryFile() throws Exception {
        LocalStorageService storage = new LocalStorageService(tempDir.toString());
        byte[] content = "image-content".getBytes();

        StoredObject stored = storage.uploadObject(content, "image/png");

        Path storedFile = tempDir.resolve(stored.sha256());
        assertThat(Files.readAllBytes(storedFile)).isEqualTo(content);
        try (var files = Files.list(tempDir)) {
            assertThat(files.toList()).containsExactly(storedFile);
        }
    }

    @Test
    @DisplayName("handles concurrent uploads of identical content")
    void handlesConcurrentIdenticalUploads() throws Exception {
        LocalStorageService storage = new LocalStorageService(tempDir.toString());
        byte[] content = "same-image".getBytes();
        ExecutorService executor = Executors.newFixedThreadPool(8);
        List<Callable<StoredObject>> uploads = new ArrayList<>();
        for (int i = 0; i < 20; i++) {
            uploads.add(() -> storage.uploadObject(content, "image/png"));
        }

        try {
            List<Future<StoredObject>> results = executor.invokeAll(uploads);
            for (Future<StoredObject> result : results) {
                assertThat(result.get().sha256()).isEqualTo(results.getFirst().get().sha256());
            }
        } finally {
            executor.shutdownNow();
        }

        try (var files = Files.list(tempDir)) {
            List<Path> persisted = files.toList();
            assertThat(persisted).hasSize(1);
            assertThat(Files.readAllBytes(persisted.getFirst())).isEqualTo(content);
        }
    }
}
