package com.certsniper.user.entity;

import com.certsniper.global.common.BaseTimeEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.LocalDateTime;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

/** 회원 (users) */
@Entity
@Table(name = "users")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class User extends BaseTimeEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "id", nullable = false)
    private Long id;

    @Column(name = "email", nullable = false, length = 254)
    private String email;

    @Column(name = "password", nullable = false, length = 100)
    private String password;

    @Column(name = "name", nullable = false, length = 4)
    private String name;

    @Column(name = "nickname", nullable = false, length = 10)
    private String nickname;

    @Column(name = "role", nullable = false, length = 10)
    private String role = "USER";

    @Column(name = "status", nullable = false, length = 20)
    private String status = "ACTIVE";

    @Column(name = "university_id")
    private Long universityId;

    @Column(name = "college_id")
    private Long collegeId;

    @Column(name = "major_id")
    private Long majorId;

    @Column(name = "grade", length = 15)
    private String grade;

    @Column(name = "confirmed_hidden_count", nullable = false)
    private Integer confirmedHiddenCount = 0;

    @Column(name = "suspended_until")
    private LocalDateTime suspendedUntil;

    @Column(name = "withdrawal_requested_at")
    private LocalDateTime withdrawalRequestedAt;

    public static User create(String email, String encodedPassword, String name, String nickname,
            Long universityId, Long collegeId, Long majorId, String grade) {
        User user = new User();
        user.email = email;
        user.password = encodedPassword;
        user.name = name;
        user.nickname = nickname;
        user.universityId = universityId;
        user.collegeId = collegeId;
        user.majorId = majorId;
        user.grade = grade;
        return user;
    }

    public void changePassword(String encodedPassword) {
        this.password = encodedPassword;
    }

    public void changeNickname(String nickname) {
        this.nickname = nickname;
    }

    public void changeName(String name) {
        this.name = name;
    }

    /** 학력은 묶음으로 바뀐다 (넷 다 null = 학교 정보 없음) */
    public void changeSchool(Long universityId, Long collegeId, Long majorId, String grade) {
        this.universityId = universityId;
        this.collegeId = collegeId;
        this.majorId = majorId;
        this.grade = grade;
    }

    public void addConfirmedHidden() {
        this.confirmedHiddenCount++;
    }

    public void subtractConfirmedHidden() {
        this.confirmedHiddenCount = Math.max(0, this.confirmedHiddenCount - 1);
    }

    public void suspend(LocalDateTime until) {
        this.status = "SUSPENDED";
        this.suspendedUntil = until;
    }

    public void activate() {
        this.status = "ACTIVE";
        this.suspendedUntil = null;
        this.withdrawalRequestedAt = null;
    }

    public void requestWithdrawal(LocalDateTime at) {
        this.status = "WITHDRAWAL_PENDING";
        this.withdrawalRequestedAt = at;
    }

    /**
     * 탈퇴 확정: 합격수기 작성자 표시용 닉네임만 남기고 개인정보를 지운다.
     * 행을 지우면 pass_stories가 ON DELETE CASCADE로 같이 사라지므로 행은 남긴다.
     * email UNIQUE·name 2~4자 CHECK를 지키는 자리값, 비밀번호는 BCrypt 형식이 아니라 어떤 입력과도 맞지 않는다.
     */
    public void withdraw() {
        this.status = "WITHDRAWN";
        this.email = "withdrawn-" + id + "@deleted";
        this.password = "WITHDRAWN";
        this.name = "탈퇴회원";
        this.universityId = null;
        this.collegeId = null;
        this.majorId = null;
        this.grade = null;
        this.suspendedUntil = null;
    }
}
