package com.certsniper.favorite;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.certsniper.favorite.dto.FavoriteResponse;
import com.certsniper.favorite.entity.Favorite;
import com.certsniper.favorite.repository.FavoriteRepository;
import com.certsniper.favorite.service.FavoriteService;
import com.certsniper.global.exception.BusinessException;
import com.certsniper.global.exception.ErrorCode;
import com.certsniper.qualification.dto.QualificationDetailResponse.QualificationInfo;
import com.certsniper.qualification.service.QualificationService;
import java.util.List;
import java.util.Set;
import org.junit.jupiter.api.Test;

class FavoriteServiceTest {

    private final FavoriteRepository repo = mock(FavoriteRepository.class);
    private final QualificationService qualificationService = mock(QualificationService.class);
    private final FavoriteService service = new FavoriteService(repo, qualificationService);

    @Test
    void 찜_등록() {
        service.addFavorite(1L, "1320");
        verify(qualificationService).getInfo("1320");
        verify(repo).save(any(Favorite.class));
    }

    @Test
    void 이미_찜했으면_DUPLICATE_저장_안_함() {
        when(repo.existsByUserIdAndJmcd(1L, "1320")).thenReturn(true);
        assertEquals(ErrorCode.DUPLICATE,
                assertThrows(BusinessException.class, () -> service.addFavorite(1L, "1320")).getErrorCode());
        verify(repo, never()).save(any());
    }

    @Test
    void 없는_종목이면_NOT_FOUND_저장_안_함() {
        when(qualificationService.getInfo("0000")).thenThrow(new BusinessException(ErrorCode.NOT_FOUND));
        assertEquals(ErrorCode.NOT_FOUND,
                assertThrows(BusinessException.class, () -> service.addFavorite(1L, "0000")).getErrorCode());
        verify(repo, never()).save(any());
    }

    @Test
    void 찜_해제는_찜하지_않은_종목이어도_오류_없음() {
        service.removeFavorite(1L, "1320");
        verify(repo).deleteByUserIdAndJmcd(1L, "1320");
    }

    @Test
    void 찜_목록은_저장소_순서대로_자격증_정보를_붙임() {
        QualificationInfo q = mock(QualificationInfo.class);
        when(q.jmfldnm()).thenReturn("정보처리기사");
        when(q.qualgbnm()).thenReturn("국가기술자격");
        when(repo.findByUserIdOrderByCreatedAtDesc(1L))
                .thenReturn(List.of(Favorite.of(1L, "1320"), Favorite.of(1L, "2290")));
        when(qualificationService.getInfo(any())).thenReturn(q);

        List<FavoriteResponse> result = service.getFavorites(1L);

        assertEquals(List.of("1320", "2290"), result.stream().map(FavoriteResponse::jmcd).toList());
        assertEquals("정보처리기사", result.get(0).jmfldnm());
    }

    @Test
    void 추천_카드용_찜_종목코드() {
        when(repo.findByUserId(1L)).thenReturn(List.of(Favorite.of(1L, "1320"), Favorite.of(1L, "2290")));
        assertEquals(Set.of("1320", "2290"), service.getFavoriteJmcds(1L));
    }

    @Test
    void 탈퇴_확정이면_찜_전체_삭제() {
        service.deleteAllByUser(1L);
        verify(repo).deleteByUserId(1L);
    }
}
