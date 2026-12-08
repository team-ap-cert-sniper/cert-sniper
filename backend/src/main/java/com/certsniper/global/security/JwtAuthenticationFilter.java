package com.certsniper.global.security;

import com.certsniper.global.exception.BusinessException;
import com.certsniper.global.exception.ErrorCode;
import com.certsniper.global.util.DateUtils;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Authorization: Bearer 토큰을 확인해 로그인 회원을 등록한다.
 * 토큰이 잘못되면 비회원으로 처리하고, 회원 전용 API 에서 INVALID_TOKEN(401)으로 응답한다.
 * 정지 기간 중인 계정은 403(ACCOUNT_SUSPENDED). 끊은 로그인(TokenRevocationStore)의 토큰도 잘못된 토큰으로 본다.
 */
@RequiredArgsConstructor
public class JwtAuthenticationFilter extends OncePerRequestFilter {

    public static final String INVALID_TOKEN_ATTRIBUTE = "jwt.invalid";
    private static final String BEARER = "Bearer ";

    private final JwtTokenProvider jwtTokenProvider;
    private final LoginUserCache loginUserCache;
    private final TokenRevocationStore tokenRevocationStore;
    private final SecurityErrorHandler securityErrorHandler;

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        String header = request.getHeader(HttpHeaders.AUTHORIZATION);
        if (header != null && header.startsWith(BEARER)) {
            try {
                JwtTokenProvider.TokenInfo info = jwtTokenProvider.parse(header.substring(BEARER.length()));
                LoginUserCache.Account account = loginUserCache.get(info.userId());
                // 로그아웃·비밀번호 변경 등으로 끊은 로그인의 토큰은 만료 전이어도 막음
                if (account == null || account.isWithdrawn() || tokenRevocationStore.isRevoked(info.family())) {
                    request.setAttribute(INVALID_TOKEN_ATTRIBUTE, true);
                } else if (account.isSuspended(DateUtils.now())) {
                    securityErrorHandler.write(response, ErrorCode.ACCOUNT_SUSPENDED);
                    return;
                } else {
                    UsernamePasswordAuthenticationToken authentication = new UsernamePasswordAuthenticationToken(
                            info.userId(), null, List.of(new SimpleGrantedAuthority("ROLE_" + account.role())));
                    SecurityContextHolder.getContext().setAuthentication(authentication);
                }
            } catch (BusinessException e) {
                request.setAttribute(INVALID_TOKEN_ATTRIBUTE, true);
            }
        }
        chain.doFilter(request, response);
    }
}
