package com.certsniper.auth.repository;

import com.certsniper.auth.entity.UserToken;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface UserTokenRepository extends JpaRepository<UserToken, Long> {

    Optional<UserToken> findByTokenHash(String tokenHash);

    /** 그 회원의 로그인 토큰 전부 (폐기 전에 family를 모아 Access Token도 막으려고) */
    List<UserToken> findByUserId(Long userId);

    /** 이미 쓴 Refresh Token이 다시 들어왔을 때 그 로그인 전체 폐기 */
    void deleteByTokenFamily(String tokenFamily);

    /** 탈퇴·비밀번호 재설정·정지 시 그 회원의 로그인 토큰 전부 폐기 */
    void deleteByUserId(Long userId);
}