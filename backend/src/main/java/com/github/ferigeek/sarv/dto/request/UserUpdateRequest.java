package com.github.ferigeek.sarv.dto.request;

import com.github.ferigeek.sarv.entity.type.Gender;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class UserUpdateRequest {

    @NotBlank
    @Size(min = 2, max = 50)
    private String displayName;

    @Size(max = 255)
    @Pattern(regexp = "(?s)^$|^.{2,255}$", message = "must be empty or between 2 and 255 characters")
    private String bio;

    @Size(max = 30)
    @Pattern(regexp = "(?s)^$|^.{2,30}$", message = "must be empty or between 2 and 30 characters")
    private String location;

    @Positive
    private Long profilePictureId;

    @NotNull
    private Gender gender;
}
