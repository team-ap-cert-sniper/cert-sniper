package com.certsniper.planner.service;

import com.certsniper.global.exception.BusinessException;
import com.certsniper.global.exception.ErrorCode;
import com.certsniper.global.util.DateUtils;
import com.certsniper.global.util.LoadOnce;
import com.certsniper.planner.dto.DailyIdiomResponse;
import com.certsniper.planner.entity.DailyIdiom;
import com.certsniper.planner.repository.DailyIdiomRepository;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.List;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;

@Service
public class DailyIdiomService {

    /**
     * 사자성어 50개는 서비스 중 바뀌지 않는 고정 데이터라 처음 한 번만 읽어 메모리에 둔다 (요청마다 원격 DB를 읽지 않게).
     * 아직 데이터가 없으면(null) 기억하지 않고 다음 요청에서 다시 읽는다
     */
    private final LoadOnce<List<DailyIdiom>> idioms;

    @Value("${app.idiom.base-date}")
    private LocalDate baseDate;

    public DailyIdiomService(DailyIdiomRepository dailyIdiomRepository) {
        this.idioms = new LoadOnce<>(() -> {
            List<DailyIdiom> loaded = dailyIdiomRepository.findAll(Sort.by("displayOrder"));
            return loaded.isEmpty() ? null : List.copyOf(loaded);
        });
    }

    /** 기준일에 1번, 다음 날 2번 … 하루 1개씩 순환 (etl daily_idiom과 같은 결과) */
    public DailyIdiomResponse getDailyIdiom() {
        List<DailyIdiom> all = idioms.get();
        if (all == null) {
            throw new BusinessException(ErrorCode.NOT_FOUND);
        }
        LocalDate today = DateUtils.today();
        long days = ChronoUnit.DAYS.between(baseDate, today);
        int index = (int) Math.floorMod(days, (long) all.size());
        DailyIdiom idiom = all.get(index);
        return new DailyIdiomResponse(today, idiom.getDisplayOrder(), idiom.getIdiom(),
                idiom.getHanja(), idiom.getMeaning(), all.size());
    }
}
