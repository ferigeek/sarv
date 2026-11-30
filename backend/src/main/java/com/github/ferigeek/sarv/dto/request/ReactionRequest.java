package com.github.ferigeek.sarv.dto.request;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
public class ReactionRequest {

    @NotNull
    @Min(-1)
    @Max(1)
    private Short reactionType;
}
