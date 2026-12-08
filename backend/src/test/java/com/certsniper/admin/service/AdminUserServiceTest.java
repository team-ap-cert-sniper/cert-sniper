package com.certsniper.admin.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import com.certsniper.admin.dto.AdminUserDetailResponse;
import com.certsniper.admin.dto.ProfileCorrectionRequest;
import com.certsniper.admin.dto.SuspendRequest;
import com.certsniper.auth.service.AuthService;
import com.certsniper.global.common.PageResponse;
import com.certsniper.global.exception.BusinessException;
import com.certsniper.global.exception.ErrorCode;
import com.certsniper.user.entity.User;
import com.certsniper.user.service.UserService;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.LocalDateTime;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InOrder;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.Spy;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.test.util.ReflectionTestUtils;

@ExtendWith(MockitoExtension.class)
class AdminUserServiceTest {

    private static final Long ADMIN_ID = 1L;
    private static final Long TARGET_ID = 7L;

    @Mock
    private UserService userService;

    @Mock
    private AuthService authService;

    @Mock
    private AuditLogService auditLogService;

    @Spy
    private ObjectMapper objectMapper = new ObjectMapper();

    @InjectMocks
    private AdminUserService adminUserService;

    @Test
    void 회원_목록은_최신_가입순으로_조회한다() {
        when(userService.searchUsers(eq("hong"), eq("ACTIVE"), any(Pageable.class)))
                .thenAnswer(invocation -> new PageImpl<>(List.of(user("USER", "ACTIVE")), invocation.getArgument(2), 1));

        PageResponse<AdminUserDetailResponse> result = adminUserService.getUsers("hong", "ACTIVE", 0, 10);

        assertThat(result.items()).singleElement().satisfies(item -> {
            assertThat(item.id()).isEqualTo(TARGET_ID);
            assertThat(item.email()).isEqualTo("hong@example.com");
        });
        ArgumentCaptor<Pageable> pageable = ArgumentCaptor.forClass(Pageable.class);
        verify(userService).searchUsers(eq("hong"), eq("ACTIVE"), pageable.capture());
        assertThat(pageable.getValue().getSort().toString()).isEqualTo("createdAt: DESC,id: DESC");
    }

    @Test
    void 빈_상태값은_조건_없이_조회한다() {
        when(userService.searchUsers(eq(null), eq(null), any(Pageable.class)))
                .thenAnswer(invocation -> new PageImpl<>(List.of(), invocation.getArgument(2), 0));

        assertThat(adminUserService.getUsers(null, " ", 0, 10).total()).isZero();
    }

    @Test
    void 목록_조건이_잘못되면_입력_오류() {
        assertErrorCode(() -> adminUserService.getUsers(null, "DELETED", 0, 10), ErrorCode.VALIDATION_ERROR);
        assertErrorCode(() -> adminUserService.getUsers(null, null, -1, 10), ErrorCode.VALIDATION_ERROR);
        assertErrorCode(() -> adminUserService.getUsers(null, null, 0, 101), ErrorCode.VALIDATION_ERROR);
        verifyNoInteractions(userService);
    }

    @Test
    void 정보_정정은_변경_전후와_사유를_기록한다() {
        User target = user("USER", "ACTIVE");
        when(userService.getUser(TARGET_ID)).thenReturn(target);
        doAnswer(invocation -> {
            target.changeNickname("새닉네임");
            return null;
        }).when(userService).correctProfile(TARGET_ID, "홍길동", "새닉네임", 1L, null, 2L, "3");

        adminUserService.correctUser(ADMIN_ID, TARGET_ID,
                new ProfileCorrectionRequest("홍길동", "새닉네임", 1L, null, 2L, "3", "본인 요청"));

        ArgumentCaptor<String> before = ArgumentCaptor.forClass(String.class);
        ArgumentCaptor<String> after = ArgumentCaptor.forClass(String.class);
        verify(auditLogService).record(eq(ADMIN_ID), eq(TARGET_ID), eq("UPDATE_PROFILE"), eq("users"), eq("7"),
                before.capture(), after.capture(), eq("본인 요청"));
        assertThat(before.getValue()).contains("\"nickname\":\"길동이\"").doesNotContain("email");
        assertThat(after.getValue()).contains("\"nickname\":\"새닉네임\"");
    }

    @Test
    void 정지는_토큰을_폐기하고_사유와_함께_기록한다() {
        when(userService.getUser(TARGET_ID)).thenReturn(user("USER", "ACTIVE"));
        LocalDateTime until = LocalDateTime.of(2026, 12, 10, 0, 0);

        adminUserService.suspendUser(ADMIN_ID, TARGET_ID, new SuspendRequest(until, "욕설 반복"));

        InOrder order = inOrder(userService, authService, auditLogService);
        order.verify(userService).suspend(TARGET_ID, until, "욕설 반복", ADMIN_ID);
        order.verify(authService).revokeAllTokens(TARGET_ID);
        order.verify(auditLogService).record(eq(ADMIN_ID), eq(TARGET_ID), eq("SUSPEND"), eq("users"), eq("7"),
                anyString(), anyString(), eq("욕설 반복"));
    }

    @Test
    void 관리자_계정은_정지하지_않는다() {
        when(userService.getUser(TARGET_ID)).thenReturn(user("ADMIN", "ACTIVE"));

        assertErrorCode(() -> adminUserService.suspendUser(ADMIN_ID, TARGET_ID,
                new SuspendRequest(LocalDateTime.of(2026, 12, 10, 0, 0), "사유")), ErrorCode.FORBIDDEN);
        verify(userService, never()).suspend(anyLong(), any(), anyString(), anyLong());
        verifyNoInteractions(authService, auditLogService);
    }

    @Test
    void 정지_해제는_고정_사유로_기록한다() {
        when(userService.getUser(TARGET_ID)).thenReturn(user("USER", "SUSPENDED"));

        adminUserService.unsuspendUser(ADMIN_ID, TARGET_ID);

        verify(userService).unsuspend(TARGET_ID, ADMIN_ID);
        verify(auditLogService).record(eq(ADMIN_ID), eq(TARGET_ID), eq("UNSUSPEND"), eq("users"), eq("7"),
                anyString(), anyString(), eq("관리자 정지 해제"));
    }

    @Test
    void 없는_회원이면_UserService의_404를_그대로_전달한다() {
        when(userService.getUser(TARGET_ID)).thenThrow(new BusinessException(ErrorCode.NOT_FOUND));

        assertErrorCode(() -> adminUserService.getUser(TARGET_ID), ErrorCode.NOT_FOUND);
    }

    private static User user(String role, String status) {
        User user = User.create("hong@example.com", "encoded", "홍길동", "길동이", 1L, null, 2L, "3");
        ReflectionTestUtils.setField(user, "id", TARGET_ID);
        ReflectionTestUtils.setField(user, "role", role);
        ReflectionTestUtils.setField(user, "status", status);
        return user;
    }

    private static void assertErrorCode(Runnable action, ErrorCode errorCode) {
        assertThatThrownBy(action::run)
                .isInstanceOf(BusinessException.class)
                .extracting("errorCode")
                .isEqualTo(errorCode);
    }
}
