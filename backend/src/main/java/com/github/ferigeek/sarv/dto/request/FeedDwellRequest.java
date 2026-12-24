package com.github.ferigeek.sarv.dto.request;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.UUID;

@Data
@NoArgsConstructor
public class FeedDwellRequest {

    @Min(1)
    @Max(1_800_000)
    private long durationMs;

    @NotBlank
    @Pattern(regexp = "chronological|recommended|following")
    private String feedType;

    private UUID sessionId;
}
