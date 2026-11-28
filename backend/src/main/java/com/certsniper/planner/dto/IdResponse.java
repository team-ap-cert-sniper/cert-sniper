package com.certsniper.planner.dto;

import io.swagger.v3.oas.annotations.media.Schema;

@Schema(description = "새로 만든 항목의 ID")
public record IdResponse(@Schema(description = "ID") Long id) {}
