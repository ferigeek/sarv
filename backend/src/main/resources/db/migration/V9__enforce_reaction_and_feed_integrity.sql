ALTER TABLE reactions
    ADD CONSTRAINT chk_reactions_reaction_type
    CHECK (reaction_type IN (-1, 1));

ALTER TABLE posts
    ADD CONSTRAINT chk_posts_view_count_nonnegative CHECK (view_count >= 0),
    ADD CONSTRAINT chk_posts_like_count_nonnegative CHECK (like_count >= 0),
    ADD CONSTRAINT chk_posts_dislike_count_nonnegative CHECK (dislike_count >= 0),
    ADD CONSTRAINT chk_posts_comment_count_nonnegative CHECK (comment_count >= 0);

CREATE INDEX idx_posts_visible_created_at
    ON posts (created_at DESC, id DESC)
    WHERE deleted_at IS NULL;

ALTER TYPE event_type ADD VALUE 'FEED_DWELL';
