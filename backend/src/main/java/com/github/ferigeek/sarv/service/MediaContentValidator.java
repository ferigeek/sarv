package com.github.ferigeek.sarv.service;

import java.nio.charset.StandardCharsets;
import java.util.Map;

final class MediaContentValidator {

    private static final Map<String, byte[][]> SIGNATURES = Map.of(
            "image/jpeg", new byte[][]{{(byte) 0xff, (byte) 0xd8, (byte) 0xff}},
            "image/png", new byte[][]{{(byte) 0x89, 'P', 'N', 'G', 0x0d, 0x0a, 0x1a, 0x0a}},
            "image/gif", new byte[][]{"GIF87a".getBytes(StandardCharsets.US_ASCII), "GIF89a".getBytes(StandardCharsets.US_ASCII)},
            "video/webm", new byte[][]{{0x1a, 0x45, (byte) 0xdf, (byte) 0xa3}}
    );

    private MediaContentValidator() {
    }

    static void validate(byte[] content, String mimeType) {
        if (content == null || content.length == 0) {
            throw new IllegalArgumentException("Uploaded media must not be empty");
        }
        if (mimeType == null || mimeType.isBlank()) {
            throw new IllegalArgumentException("Media content type is required");
        }

        String normalized = mimeType.toLowerCase();
        if ("video/mp4".equals(normalized)) {
            if (content.length < 12
                    || content[4] != 'f'
                    || content[5] != 't'
                    || content[6] != 'y'
                    || content[7] != 'p') {
                throw new IllegalArgumentException("Uploaded content does not match video/mp4");
            }
            return;
        }
        if ("image/webp".equals(normalized)) {
            if (content.length < 12
                    || !matches(content, 0, "RIFF".getBytes(StandardCharsets.US_ASCII))
                    || !matches(content, 8, "WEBP".getBytes(StandardCharsets.US_ASCII))) {
                throw new IllegalArgumentException("Uploaded content does not match image/webp");
            }
            return;
        }

        byte[][] signatures = SIGNATURES.get(normalized);
        if (signatures == null) {
            throw new IllegalArgumentException(
                    "Unsupported media type: %s".formatted(mimeType));
        }
        for (byte[] signature : signatures) {
            if (matches(content, 0, signature)) {
                return;
            }
        }
        throw new IllegalArgumentException(
                "Uploaded content does not match %s".formatted(mimeType));
    }

    private static boolean matches(byte[] content, int offset, byte[] signature) {
        if (content.length < offset + signature.length) {
            return false;
        }
        for (int i = 0; i < signature.length; i++) {
            if (content[offset + i] != signature[i]) {
                return false;
            }
        }
        return true;
    }
}
