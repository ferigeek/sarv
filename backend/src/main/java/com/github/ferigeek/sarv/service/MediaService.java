package com.github.ferigeek.sarv.service;

import com.github.ferigeek.sarv.dto.response.MediaMetadataResponse;
import com.github.ferigeek.sarv.dto.response.MediaResponse;
import com.github.ferigeek.sarv.entity.Media;
import com.github.ferigeek.sarv.entity.User;
import com.github.ferigeek.sarv.exception.MediaNotFoundException;
import com.github.ferigeek.sarv.exception.StorageException;
import com.github.ferigeek.sarv.exception.UserNotFoundException;
import com.github.ferigeek.sarv.repository.MediaRepository;
import com.github.ferigeek.sarv.repository.UserRepository;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.core.io.Resource;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.file.Path;
import java.time.OffsetDateTime;

@Service
@Slf4j
public class MediaService {

    private final MediaRepository mediaRepository;
    private final ObjectStorageService objectStorageService;
    private final UserRepository userRepository;

    @Autowired
    public MediaService(MediaRepository mediaRepository, ObjectStorageService objectStorageService, UserRepository userRepository) {
        this.mediaRepository = mediaRepository;
        this.objectStorageService = objectStorageService;
        this.userRepository = userRepository;
    }

    public MediaResponse uploadMedia(MultipartFile file, String username) {
        try {
            byte[] bytes = file.getBytes();
            String mimeType = file.getContentType();
            String originalName = file.getOriginalFilename();
            MediaContentValidator.validate(bytes, mimeType);

            User owner = userRepository.findByUsername(username)
                    .orElseThrow(() -> new UserNotFoundException(
                            "User not found with username: %s".formatted(username))
                    );

            var stored = objectStorageService.uploadObject(bytes, mimeType);

            // Files are content-addressed, but metadata is scoped to its owner.
            // One user can never reuse another user's media through an ID guess.
            var existing = mediaRepository.findBySha256AndOwner(stored.sha256(), owner);
            if (existing.isPresent()) {
                Media hit = existing.get();
                log.debug("Media upload deduplicated sha256={} returning ID={}", stored.sha256(), hit.getId());
                return new MediaResponse(hit.getId(), "/api/media/" + hit.getId());
            }

            Media media = new Media();
            media.setSize(stored.size());
            media.setName(safeName(originalName));
            media.setMimeType(mimeType);
            media.setSha256(stored.sha256());
            media.setCreatedAt(OffsetDateTime.now());
            media.setOwner(owner);

            try {
                media = mediaRepository.save(media);
            } catch (DataIntegrityViolationException e) {
                // Lost a race with a concurrent upload of the same content:
                // the winner's row is now visible, return it instead of 500.
                log.debug("Media upload race on sha256={} resolving to winner", stored.sha256());
                return mediaRepository.findBySha256AndOwner(stored.sha256(), owner)
                        .map(winner -> new MediaResponse(winner.getId(), "/api/media/" + winner.getId()))
                        .orElseThrow(() -> e);
            }
            log.info("Media uploaded ID={} by username={} size={}", media.getId(), username, media.getSize());
            return new MediaResponse(media.getId(), "/api/media/" + media.getId());
        } catch (IOException e) {
            throw new StorageException("Failed to read uploaded file", e);
        }
    }

    public Resource downloadMedia(Long mediaId) {
        Media media = getMediaEntity(mediaId);
        return objectStorageService.download(media.getSha256());
    }

    public Media getMediaEntity(Long mediaId) {
        return mediaRepository.findById(mediaId)
                .orElseThrow(() -> new MediaNotFoundException(mediaId));
    }

    public MediaMetadataResponse getMediaMetadata(Long mediaId) {
        Media media = getMediaEntity(mediaId);
        return new MediaMetadataResponse(media);
    }

    private String safeName(String originalName) {
        if (originalName == null || originalName.isBlank()) {
            return "unknown";
        }
        String name = Path.of(originalName).getFileName().toString();
        return name.length() <= 255 ? name : name.substring(0, 255);
    }
}
