ALTER TABLE media
    DROP CONSTRAINT media_sha_256_key;

CREATE INDEX idx_media_sha_owner
    ON media (sha_256, owner_id);
