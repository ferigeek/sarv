package com.github.ferigeek.sarv.service;

import com.github.ferigeek.sarv.dto.response.StoredObject;
import com.github.ferigeek.sarv.exception.StorageException;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.Resource;
import org.springframework.core.io.UrlResource;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.nio.file.AtomicMoveNotSupportedException;
import java.nio.file.FileAlreadyExistsException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.nio.file.StandardOpenOption;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;

@Service
@Slf4j
public class LocalStorageService implements ObjectStorageService {

    private final Path storageDir;

    public LocalStorageService(@Value("${storage.local.dir:uploads}") String dir) {
        this.storageDir = Path.of(dir).toAbsolutePath().normalize();
        try {
            Files.createDirectories(this.storageDir);
        } catch (IOException e) {
            log.error("Could not create storage directory: {}", this.storageDir, e);
            throw new StorageException("Could not create storage directory: " + this.storageDir, e);
        }
    }

    @Override
    public StoredObject uploadObject(byte[] bytes, String mimeType) {
        String sha256 = sha256(bytes);
        Path filePath = storageDir.resolve(sha256);
        Path temporaryFile = null;

        try {
            temporaryFile = Files.createTempFile(storageDir, ".upload-", ".tmp");
            Files.write(temporaryFile, bytes, StandardOpenOption.TRUNCATE_EXISTING);
            moveIntoPlace(temporaryFile, filePath);
        } catch (FileAlreadyExistsException e) {
            log.debug("Storage deduplicated sha256={}", sha256);
        } catch (IOException e) {
            log.error("Failed to store file sha256={}", sha256, e);
            throw new StorageException("Failed to store file", e);
        } finally {
            deleteTemporaryFile(temporaryFile);
        }

        return new StoredObject(sha256, mimeType, bytes.length, sha256);
    }

    @Override
    public Resource download(String objectKey) {
        try {
            Path filePath = storageDir.resolve(objectKey).normalize();

            if (!filePath.startsWith(storageDir)) {
                log.warn("Rejected download with invalid object key");
                throw new StorageException("Invalid object key: " + objectKey);
            }

            Resource resource = new UrlResource(filePath.toUri());
            if (!resource.exists() || !resource.isReadable()) {
                log.warn("Storage file not found for download");
                throw new StorageException("File not found: " + objectKey);
            }
            return resource;
        } catch (IOException e) {
            log.error("Failed to read file from storage", e);
            throw new StorageException("Failed to read file: " + objectKey, e);
        }
    }

    @Override
    public void delete(String objectKey) {
        try {
            Path filePath = storageDir.resolve(objectKey).normalize();

            if (!filePath.startsWith(storageDir)) {
                log.warn("Rejected delete with invalid object key");
                throw new StorageException("Invalid object key: " + objectKey);
            }

            Files.deleteIfExists(filePath);
        } catch (IOException e) {
            log.error("Failed to delete file from storage", e);
            throw new StorageException("Failed to delete file: " + objectKey, e);
        }
    }

    private void moveIntoPlace(Path temporaryFile, Path filePath) throws IOException {
        try {
            Files.move(temporaryFile, filePath, StandardCopyOption.ATOMIC_MOVE);
        } catch (AtomicMoveNotSupportedException e) {
            Files.move(temporaryFile, filePath);
        }
    }

    private void deleteTemporaryFile(Path temporaryFile) {
        if (temporaryFile == null) {
            return;
        }
        try {
            Files.deleteIfExists(temporaryFile);
        } catch (IOException e) {
            log.warn("Failed to clean up temporary upload file {}", temporaryFile, e);
        }
    }

    private String sha256(byte[] bytes) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] hash = digest.digest(bytes);
            return HexFormat.of().formatHex(hash);
        } catch (NoSuchAlgorithmException e) {
            throw new StorageException("SHA-256 algorithm not available", e);
        }
    }
}
