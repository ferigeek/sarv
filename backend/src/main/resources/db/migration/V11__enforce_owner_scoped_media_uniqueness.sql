DROP INDEX idx_media_sha_owner;

ALTER TABLE media
    ADD CONSTRAINT uk_media_sha256_owner UNIQUE (sha_256, owner_id);
