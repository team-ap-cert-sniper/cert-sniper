# 🖥 backend (Spring Boot)

패키지 하나가 기능 하나입니다. 엔티티·리포지토리·DTO·컨트롤러 URL·서비스 메서드 이름까지 만들어져 있고, 담당자는 서비스 메서드 안을 채웁니다. [← 처음으로](../README.md)

* 테이블 정의: [docs/ERD.md](../docs/ERD.md)
* 기능 ID → 화면 → API → 패키지 → 테이블: [docs/TRACEABILITY.md](../docs/TRACEABILITY.md)
* 화면 흐름: [docs/FLOWCHART.md](../docs/FLOWCHART.md)
* 표시: `★` 뼈대에서 동작하게 만들어 둔 공통 파일, `[이름]` 패키지 담당, 오른쪽 끝은 기능 ID / 테이블

## 👤 패키지 담당

| 담당 | 패키지 | 맡는 화면 |
|---|---|---|
| 유다연 | `auth` | 초기 메인(VIEW-01), 회원가입·로그인·비밀번호 재설정(VIEW-02~04) |
| 이은아 | `option` · `university` · `job` · `recommendation` · `qualification` · `examschedule` | 자격증 추천(VIEW-05), 자격증 상세(VIEW-06) |
| 이은아 | `global` · `CertSniperApplication` · `resources` | 모든 화면 (공통 설정·보안·오류 응답) |
| 박준성 | `targetexam` · `planner` · `memo` · `aiplanner` | 플래너 다이어리(VIEW-07), AI 플래너(VIEW-08) |
| 최기완 | `user` · `favorite` · `passstory` · `report` · `rank` | 저격왕(VIEW-09·10), 마이페이지(VIEW-11) |
| 황정규 | `support` · `admin` | 고객센터(VIEW-12·13), 관리자(VIEW-14~19) |

> `global`을 고쳐야 하면 이슈로 요청합니다. 담당이 바뀌면 이 표와 [CODEOWNERS](../.github/CODEOWNERS)를 같이 고칩니다.

## 📁 파일 트리

### 1. 프로젝트 설정

```
📁 backend/
├─ 📄 README.md                         (있음) 패키지 구조·이름 규칙
├─ 📄 build.gradle                    ★ Spring Boot 3.5.16 · Java 21. 의존성: web, data-jpa, security, validation, mail, mysql, jjwt, springdoc, jsoup, lombok
├─ 📄 settings.gradle                 ★ rootProject.name = 'cert-sniper'
├─ 📄 gradlew · gradlew.bat           ★ Gradle 래퍼 (Spring Initializr가 만들어 줌)
├─ 📁 gradle/wrapper/                 ★ gradle-wrapper.jar · gradle-wrapper.properties
└─ 📁 src/
   ├─ 📁 main/
   │  ├─ 📁 java/com/certsniper/        → 2 ~ 4번
   │  └─ 📁 resources/
   │     └─ 📄 application.yml        ★ 공통 설정. 비밀값은 레포 루트 `.env`에서 읽음
   └─ 📁 test/java/com/certsniper/      → 5번
```

### 2. 앱 시작 + global 공통

```
📁 java/com/certsniper/
├─ 📄 CertSniperApplication.java      ★ 앱 시작 (@SpringBootApplication, @EnableScheduling)
└─ 📁 global/                       [이은아]
   ├─ 📁 config/
   │  ├─ 📄 SecurityConfig.java       ★ URL별 권한 (GUEST·USER·ADMIN), JWT 필터 등록          CF-00-03
   │  ├─ 📄 WebConfig.java            ★ CORS (프론트 주소 허용)
   │  ├─ 📄 SwaggerConfig.java        ★ Swagger 문서 (/swagger-ui.html), JWT 인증 버튼
   │  ├─ 📄 JpaConfig.java            ★ 생성·수정 시각 자동 기록 (@EnableJpaAuditing)
   │  └─ 📄 AiClientConfig.java       ★ Qwen2.5(Ollama) 호출 RestClient, 읽기 타임아웃 180초     CF-06-03
   ├─ 📁 security/
   │  ├─ 📄 JwtTokenProvider.java     ★ Access·Refresh 토큰 발급·검증                           AUTH-02
   │  ├─ 📄 JwtAuthenticationFilter.java ★ 요청마다 토큰 확인, 정지 계정 차단                  AUTH-02, ADMIN-07
   │  ├─ 📄 LoginUserCache.java       ★ 토큰 확인용 회원 권한·상태 메모리 보관 (최대 1분)
   │  ├─ 📄 UserChangeListener.java   ★ 회원 정보 수정·삭제 커밋 후 LoginUserCache에서 제거
   │  ├─ 📄 LoginUser.java            ★ @LoginUser Long userId (컨트롤러에서 로그인 회원 받기)
   │  ├─ 📄 LoginUserArgumentResolver.java ★ @LoginUser 값 채우기
   │  └─ 📄 SecurityErrorHandler.java ★ 401(미인증)·403(권한 없음) JSON 응답                    CF-00-03
   ├─ 📁 exception/
   │  ├─ 📄 ErrorCode.java            ★ VALIDATION_ERROR · LOGIN_FAILED · FORBIDDEN · NOT_FOUND · DUPLICATE · ALREADY_HIDDEN · LIMIT_EXCEEDED · TOO_MANY_REQUESTS …
   │  ├─ 📄 BusinessException.java    ★ 서비스에서 던지는 예외 (ErrorCode 포함)
   │  ├─ 📄 ErrorResponse.java        ★ 공통 오류 본문 {code, message, timestamp}
   │  └─ 📄 GlobalExceptionHandler.java ★ 예외 → 400·401·403·404·409·429·500, 구현 전 501
   ├─ 📁 common/
   │  ├─ 📄 HealthController.java     ★ GET /api/v1/health 서버 상태 확인
   │  ├─ 📄 BaseTimeEntity.java       ★ created_at (가입·작성·등록 일시가 있는 엔티티가 상속, updated_at 없음)
   │  └─ 📄 PageResponse.java         ★ 목록 응답 {items, total, page, size}
   └─ 📁 util/
      ├─ 📄 DateUtils.java            ★ 오늘 날짜(Asia/Seoul), LocalDate 변환                   CF-03-04
      ├─ 📄 LoadOnce.java             ★ 기준 데이터를 처음 쓸 때 한 번만 읽어 두기 (원격 DB 왕복 줄이기)
      ├─ 📄 PercentUtils.java         ★ 비율(%) 계산                                        CF-01-10, CF-02-04·08
      └─ 📄 HtmlSanitizer.java        ★ 메모·게시글 허용 태그만 남기기 (XSS 방지)               CF-04-17, CF-05-06
```

### 3. 기능 패키지 (회원 · 추천 · 자격증)

```
📁 auth/  [유다연]                         회원가입·로그인·이메일 인증·비밀번호            AUTH-01·02·05·06
├─ 📁 controller/
│  └─ 📄 AuthController.java              /api/v1/auth/** (register, nickname-check, email-code, email-verify, login, token-refresh, logout, password-reset, password)
├─ 📁 service/
│  ├─ 📄 AuthService.java                 가입·로그인·로그아웃·토큰 재발급. 탈퇴 대기 중 로그인하면 탈퇴 신청이 자동 철회됨 (UserService.cancelWithdrawal 호출)
│  ├─ 📄 AuthRules.java                   이메일(허용 도메인 9개)·비밀번호·닉네임 공통 규칙과 안내 문구 (가입·재설정·변경에서 같이 사용)
│  ├─ 📄 EmailVerificationService.java    6자리 코드 발급·검증 (3분 유효, 5회 틀리면 무효, 하루 최대 10회 발송)
│  ├─ 📄 EmailCodeStore.java              인증코드·인증 완료·실패 제한 메모리 저장 (ConcurrentHashMap, 키 = 용도:이메일, DB 저장 없음)
│  ├─ 📄 MailService.java                 인증 메일 발송
│  └─ 📄 PasswordService.java             비밀번호 재설정(로그인 전)·변경(마이페이지)
├─ 📁 repository/
│  └─ 📄 UserTokenRepository.java
├─ 📁 entity/
│  └─ 📄 UserToken.java                   user_tokens (로그인 Refresh Token)
└─ 📁 dto/
   ├─ 📄 RegisterRequest.java
   ├─ 📄 LoginRequest.java
   ├─ 📄 LoginResponse.java
   ├─ 📄 TokenRefreshRequest.java
   ├─ 📄 EmailCodeRequest.java
   ├─ 📄 EmailVerifyRequest.java
   ├─ 📄 PasswordResetRequest.java
   ├─ 📄 PasswordChangeRequest.java
   └─ 📄 NicknameCheckResponse.java

📁 user/  [최기완]                         회원정보 조회·변경, 탈퇴                           AUTH-03·04
├─ 📁 controller/
│  └─ 📄 UserController.java              /api/v1/users/me (조회·수정·탈퇴 신청·철회)
├─ 📁 service/
│  ├─ 📄 UserService.java                 회원정보 조회·수정·재검증
│  └─ 📄 WithdrawalService.java           탈퇴 대기·철회 (현재 비밀번호 확인, 모든 기기 로그아웃)·유예 끝난 계정 정리
├─ 📁 scheduler/
│  └─ 📄 WithdrawalCleanupScheduler.java  매일 04:00 실행. 7일 유예 끝난 계정 정리 (합격수기·닉네임만 남기고 개인 데이터 삭제·개인정보 비식별)
├─ 📁 repository/
│  ├─ 📄 UserRepository.java
│  ├─ 📄 UserCertificateRepository.java
│  └─ 📄 AccountStatusHistoryRepository.java
├─ 📁 entity/
│  ├─ 📄 User.java                        users
│  ├─ 📄 UserCertificate.java             user_certificates (보유 자격증)
│  └─ 📄 AccountStatusHistory.java        account_status_histories (탈퇴·정지 이력)
└─ 📁 dto/
   ├─ 📄 UserProfileResponse.java
   ├─ 📄 UserUpdateRequest.java
   └─ 📄 WithdrawRequest.java

📁 option/  [이은아]                       드롭다운·검색 목록 (엔티티 없음)                CF-01-01·02·07, CF-02-09
├─ 📁 controller/
│  └─ 📄 OptionController.java            GET /api/v1/options/{kind} (universities, majors, job_categories, interest_fields, qualifications, grades)
├─ 📁 service/
│  └─ 📄 OptionService.java               부분 일치·가나다순·페이지. include_etc=true면 분야 없는 종목을 기타(ETC)로 묶음
└─ 📁 dto/
   ├─ 📄 OptionItem.java
   ├─ 📄 OptionResponse.java
   └─ 📄 SchoolInfoResponse.java

📁 university/  [이은아]                   대학·학부·전공 (조회 전용, ETL 적재)           CF-01-01·07
├─ 📁 service/
│  └─ 📄 UniversityCatalog.java           대학·학부·전공 (처음 조회할 때 한 번만 읽음)
├─ 📁 repository/
│  ├─ 📄 UniversityRepository.java
│  ├─ 📄 CollegeRepository.java
│  └─ 📄 MajorRepository.java
└─ 📁 entity/
   ├─ 📄 University.java                  universities (학교 유형 = 학위 과정)
   ├─ 📄 College.java                     colleges
   └─ 📄 Major.java                       majors

📁 job/  [이은아]                          희망 직무·관심 분야 (조회 전용, ETL 적재)       CF-01-02
├─ 📁 repository/
│  ├─ 📄 JobCategoryRepository.java
│  └─ 📄 InterestFieldRepository.java
└─ 📁 entity/
   ├─ 📄 JobCategory.java                 job_categories (중직무분야 50, PK = Q-Net 코드)
   └─ 📄 InterestField.java               interest_fields (대직무분야 23, PK = Q-Net 코드)

📁 recommendation/  [이은아]               자격증 추천 (전공 맞춤 · 조건 선택)            CF-01-03~12
├─ 📁 controller/
│  └─ 📄 RecommendationController.java    POST /api/v1/recommendations(전공 맞춤) · /recommendations/conditions(조건 선택)
├─ 📁 service/
│  ├─ 📄 RecommendationService.java       전공 맞춤 추천(대학교·전공·학년): 전공 → 학부 → 계열 → 같은 직무 분류 단계순·최대 5개, 0개면 needs_school_info로 안내 구분  CF-01-05
│  ├─ 📄 ConditionRecommendationService.java 조건 선택 추천(학교·전공·학년 제외)        CF-01-09
│  ├─ 📄 ExamWindowRules.java             응시 시점 판정·학년 시작 등급·하위 등급 (etl eligibility.py와 같은 규칙)  CF-01-04
│  ├─ 📄 RecommendationCards.java         카드 정보 (한 줄 소개·최근 합격률·다음 접수·시험일·찜)  CF-01-10
│  ├─ 📄 MajorLinkCatalog.java            학과-자격증 연결 (처음 조회할 때 한 번만 읽음)
│  └─ 📄 RelatedMajorCatalog.java         학부·계열 단계 후보(같은 학부 학과·같은 계열 학과)·학과 계열에 맞는 직무분야 판정  CF-01-03
├─ 📁 repository/
│  └─ 📄 MajorQualificationLinkRepository.java
├─ 📁 entity/
│  └─ 📄 MajorQualificationLink.java      major_qualification_links
└─ 📁 dto/
   ├─ 📄 RecommendationRequest.java
   ├─ 📄 ConditionRecommendationRequest.java 자격 구분·관심 분야·희망 직무
   ├─ 📄 RecommendationResponse.java      items 최대 5개(후보가 적으면 그 수만큼)
   ├─ 📄 RecommendationItem.java
   ├─ 📄 ScoreBreakdown.java              {factor, points, reason}                  CF-01-08
   └─ 📄 CardInfo.java

📁 qualification/  [이은아]                자격증 상세·합격률·트렌드                      CF-02-01~06·08·09, CF-00-02
├─ 📁 controller/
│  ├─ 📄 QualificationController.java     GET /api/v1/qualifications/{jmcd}
│  └─ 📄 TrendController.java             GET /api/v1/trends
├─ 📁 service/
│  ├─ 📄 QualificationCatalog.java        자격증 613종·직무분야 이름 (처음 조회할 때 한 번만 읽음)
│  ├─ 📄 QualificationStatisticsCatalog.java 연도별 시험 통계 (처음 조회할 때 한 번만 읽음)
│  ├─ 📄 QualificationService.java        기본정보·시험과목·응시자격·합격률
│  └─ 📄 TrendService.java                최근 완결 연도 1차 응시자 순위·5년 증감
├─ 📁 repository/
│  ├─ 📄 QualificationRepository.java
│  ├─ 📄 QualificationStatisticsYearlyRepository.java
│  └─ 📄 QualificationEligibilityRuleRepository.java
├─ 📁 entity/
│  ├─ 📄 Qualification.java               qualifications (자격구분 T/S, 등급 grade_level, 직무분야는 코드만)
│  ├─ 📄 QualificationStatisticsYearly.java qualification_statistics_yearly (접수자·응시자·합격자)
│  └─ 📄 QualificationEligibilityRule.java qualification_eligibility_rules (응시 조건 목록)
└─ 📁 dto/
   ├─ 📄 QualificationDetailResponse.java
   ├─ 📄 EligibilityResponse.java         응시 조건 필요/없음 + 조건 목록          CF-02-03
   ├─ 📄 PassRateResponse.java
   └─ 📄 TrendResponse.java

📁 examschedule/  [이은아]                 시험일정·회차 상태·D-Day 계산                   CF-02-10, CF-03-04
├─ 📁 service/
│  ├─ 📄 ExamScheduleCatalog.java         시험일정 (처음 조회할 때 한 번만 읽음)
│  ├─ 📄 ExamScheduleService.java         회차 상태(정기·빈자리 접수 포함)·다음 회차
│  └─ 📄 DdayCalculator.java              D-n · D-Day · 종료 (planner·targetexam도 사용)
├─ 📁 repository/
│  └─ 📄 QualificationExamScheduleRepository.java
├─ 📁 entity/
│  └─ 📄 QualificationExamSchedule.java   qualification_exam_schedules (정기·빈자리 접수)
└─ 📁 dto/
   └─ 📄 ExamScheduleResponse.java
```

### 4. 기능 패키지 (개인화 · 저격왕 · 고객센터 · 관리자)

```
📁 favorite/  [최기완]                     찜·관심 자격증                                  CF-03-01·02·09
├─ 📁 controller/  📄 FavoriteController.java       /api/v1/favorites
├─ 📁 service/     📄 FavoriteService.java
├─ 📁 repository/  📄 FavoriteRepository.java
├─ 📁 entity/      📄 Favorite.java                 favorites
└─ 📁 dto/         📄 FavoriteResponse.java

📁 targetexam/  [박준성]                   목표 자격증·목표 시험일                         CF-03-03, CF-04-04~06·09~11
├─ 📁 controller/  📄 TargetExamController.java     /api/v1/target-exams
├─ 📁 service/     📄 TargetExamService.java        추가·수정(시험 회차·시험일·색상, 색은 다른 목표·개인 일정과 중복 금지, 중복·색·개수는 목록을 한 번 읽어 메모리에서 검사)·삭제(일정·메모 같이)·AI 플랜용 목표 자동 추가(안 쓰는 색)
├─ 📁 repository/  📄 TargetExamRepository.java
├─ 📁 entity/      📄 TargetExam.java               target_exams
└─ 📁 dto/
   ├─ 📄 TargetExamRequest.java
   └─ 📄 TargetExamResponse.java

📁 planner/  [박준성]                      플래너 다이어리                                 CF-04-03·07·12~16·18·19
├─ 📁 controller/
│  ├─ 📄 PlannerController.java           /api/v1/planner (타임라인 조회·일정바·당일 일정·세부 일정·개인 일정, 모드 전환 API는 화면에서 사용 안 함)
│  ├─ 📄 TodayScheduleController.java     GET /api/v1/planner/today (플래너 사이드바 그날의 일정)
│  └─ 📄 DailyIdiomController.java        GET /api/v1/daily-idiom (오늘의 사자성어, 로그인 무관)  CF-04-19
├─ 📁 service/
│  ├─ 📄 PlannerService.java              타임라인 조회·일정바·세부 일정·개인 일정 등록·수정·삭제(같은 자격증 기간 겹침 금지·개인 일정 같은 날 5개까지), 그날의 일정(일정바 제목 + 그날 세부 일정, 목표 자격증 시험일 표시, 개인 일정 → 자격증 순·시험일 자격증 맨 위), AI 플랜 저장(그 자격증 일정 전체 교체)
│  ├─ 📄 ScheduleLimitValidator.java      목표 자격증 최대 5개 + 개인 일정 1개 (targetexam도 사용, 이미 읽은 개수로도 검사)  CF-04-16
│  └─ 📄 DailyIdiomService.java           오늘의 사자성어 (기준일부터 1~50번 하루 1개씩 순환, etl daily_idiom 이식, 처음 한 번만 읽어 메모리에 둠)  CF-04-19
├─ 📁 repository/
│  ├─ 📄 PlannerRepository.java
│  ├─ 📄 PersonalScheduleRepository.java
│  ├─ 📄 PlannerBarRepository.java
│  ├─ 📄 PlannerMilestoneRepository.java
│  └─ 📄 DailyIdiomRepository.java
├─ 📁 entity/
│  ├─ 📄 Planner.java                     planners (모드 칸은 화면에서 사용 안 함)
│  ├─ 📄 PersonalSchedule.java            personal_schedules
│  ├─ 📄 PlannerBar.java                  planner_bars (일정바·당일 일정)
│  ├─ 📄 PlannerMilestone.java            planner_milestones (세부 일정·AI 일일 항목·공부하지 않는 날 표시)
│  └─ 📄 DailyIdiom.java                  daily_idioms (사자성어 50개, display_order 순서로 순환)
└─ 📁 dto/
   ├─ 📄 PlannerResponse.java
   ├─ 📄 BarRequest.java
   ├─ 📄 MilestoneRequest.java
   ├─ 📄 PersonalScheduleRequest.java
   ├─ 📄 IdResponse.java                  새로 만든 일정바·개인 일정 ID
   ├─ 📄 TodayScheduleResponse.java
   └─ 📄 DailyIdiomResponse.java

📁 memo/  [박준성]                         자격증별 메모                                   CF-04-01·08·17
├─ 📁 controller/  📄 MemoController.java           /api/v1/target-exams/{id}/memo
├─ 📁 service/     📄 MemoService.java              500자·30줄·서식 검증
├─ 📁 repository/  📄 MemoRepository.java
├─ 📁 entity/      📄 Memo.java                     memos (목표당 1개)
└─ 📁 dto/
   ├─ 📄 MemoRequest.java
   └─ 📄 MemoResponse.java

📁 aiplanner/  [박준성]                    AI 플래너 (엔티티 없음)                         CF-06-01~05
├─ 📁 controller/  📄 AiPlannerController.java      POST /api/v1/ai-planner
├─ 📁 service/
│  ├─ 📄 AiPlannerService.java            진입 검사·Qwen 초안 요청·저장(그 자격증 일정 전체 교체), 과목 최대 5개
│  ├─ 📄 QwenClient.java                  Qwen2.5(Ollama) 호출·프롬프트 (과목 초안: 제목·일수·주제, 같은 설문이면 같은 결과가 나오게 프롬프트로 seed 고정)
│  ├─ 📄 DailyPointPlanner.java           과목 기간을 공부하는 날 기준으로 나눠 날짜 배정, 날마다 주제·복습 (공부하지 않는 날은 휴식 표시)
│  └─ 📄 AiPlanValidator.java             설문 검사·AI 초안 다듬기(과목 최대 5개)·서버 플랜 검증(기간·연속성)
└─ 📁 dto/
   ├─ 📄 SurveyRequest.java               설문 7항목
   ├─ 📄 AiDraft.java                     Qwen 초안 (과목 제목·일수·주제)
   └─ 📄 AiPlanResponse.java              meta · timelineBars · dailyPoints

📁 passstory/  [최기완]                    저격왕 합격수기                                 CF-05-01~08·10·11
├─ 📁 controller/  📄 PassStoryController.java      /api/v1/pass-stories (?jmcds= 종목별 공개 글: 추천 미리보기, ?keyword= 자격증 이름 검색, ?mine=true 내 글(keyword와 함께 가능), &hidden=true 숨김·재검토 대기 / false 공개만)
├─ 📁 service/     📄 PassStoryService.java         목록·상세·등록·수정(재검토 대기)·Soft Delete, 자격증별 1개 제한(삭제 글 제외)
├─ 📁 repository/  📄 PassStoryRepository.java
├─ 📁 entity/      📄 PassStory.java                   pass_stories
└─ 📁 dto/
   ├─ 📄 PassStoryRequest.java
   ├─ 📄 PassStoryCardResponse.java
   └─ 📄 PassStoryDetailResponse.java

📁 report/  [최기완]                       신고·즉시 숨김·내 신고내역                      CF-05-09·13
├─ 📁 controller/  📄 ReportController.java         /api/v1/pass-stories/{id}/reports, /api/v1/users/me/reports (?status=PENDING·CONFIRMED·DISMISSED, 비우면 전부)
├─ 📁 service/     📄 ReportService.java            공개 글만 신고(숨김·재검토 대기 글은 ALREADY_HIDDEN), 기각된 신고는 재신고 시 검토 대기로
├─ 📁 repository/
│  ├─ 📄 PassStoryReportRepository.java
│  └─ 📄 PassStoryModerationLogRepository.java
├─ 📁 entity/
│  ├─ 📄 PassStoryReport.java             pass_story_reports
│  └─ 📄 PassStoryModerationLog.java      pass_story_moderation_logs
└─ 📁 dto/
   ├─ 📄 ReportRequest.java
   └─ 📄 MyReportResponse.java

📁 rank/  [최기완]                         저격 등급·승급 알림                              CF-05-04·12
├─ 📁 controller/  📄 RankController.java           GET /api/v1/ranks/me
├─ 📁 service/     📄 RankService.java              등급 자동 계산 (passstory·admin도 사용), 승급이면 등록 응답에 이전·새 등급
├─ 📁 repository/  📄 UserRankRepository.java
├─ 📁 entity/      📄 UserRank.java                    user_ranks
└─ 📁 dto/
   ├─ 📄 RankResponse.java
   └─ 📄 RankUpResponse.java

📁 support/  [황정규]                      고객센터                                         CS-01~05
├─ 📁 controller/
│  ├─ 📄 NoticeController.java            /api/v1/notices
│  ├─ 📄 FaqController.java               /api/v1/faqs
│  └─ 📄 InquiryController.java           /api/v1/inquiries (등록·나의 문의 내역)
├─ 📁 service/
│  ├─ 📄 NoticeService.java
│  ├─ 📄 FaqService.java
│  └─ 📄 InquiryService.java
├─ 📁 repository/
│  ├─ 📄 NoticeRepository.java
│  ├─ 📄 FaqRepository.java
│  ├─ 📄 InquiryRepository.java
│  └─ 📄 InquiryAnswerRepository.java
├─ 📁 entity/
│  ├─ 📄 Notice.java                      notices
│  ├─ 📄 Faq.java                         faqs
│  ├─ 📄 Inquiry.java                     inquiries
│  └─ 📄 InquiryAnswer.java               inquiry_answers
├─ 📁 enums/       📄 InquiryType.java              문의 유형 5개(표시명 포함, DB CHECK와 같은 값)   CS-04
└─ 📁 dto/
   ├─ 📄 NoticeResponse.java
   ├─ 📄 FaqResponse.java
   ├─ 📄 InquiryRequest.java
   └─ 📄 InquiryResponse.java

📁 admin/  [황정규]                        관리자 (/api/v1/admin/**, ADMIN 재확인)         ADMIN-02~11
├─ 📁 controller/
│  ├─ 📄 AdminDashboardController.java    대시보드 건수                             ADMIN-10
│  ├─ 📄 AdminUserController.java         회원 목록·상세·정정·정지  ADMIN-02·07
│  ├─ 📄 AdminNoticeController.java       공지 등록·수정·삭제                       ADMIN-03
│  ├─ 📄 AdminInquiryController.java      문의 답변                                 ADMIN-04
│  ├─ 📄 AdminReportController.java       신고 검토·재검토                          ADMIN-05·06
│  └─ 📄 AdminPassStoryController.java    저격왕 전체 글                            ADMIN-11
├─ 📁 service/
│  ├─ 📄 AdminDashboardService.java
│  ├─ 📄 AdminUserService.java
│  ├─ 📄 AdminReportService.java
│  └─ 📄 AuditLogService.java             변경 전·후·관리자·시각 기록
├─ 📁 repository/  📄 AdminAuditLogRepository.java
├─ 📁 entity/      📄 AdminAuditLog.java            admin_audit_logs
└─ 📁 dto/
   ├─ 📄 DashboardResponse.java
   ├─ 📄 AdminUserDetailResponse.java
   ├─ 📄 ProfileCorrectionRequest.java
   ├─ 📄 SuspendRequest.java
   ├─ 📄 ReviewRequest.java
   ├─ 📄 InquiryAnswerRequest.java
   ├─ 📄 NoticeRequest.java
   └─ 📄 AdminReportResponse.java
```

### 5. 테스트

기능을 구현하면서 담당자가 추가합니다.

```
📁 test/java/com/certsniper/
├─ 📁 auth/  [유다연]
│  └─ 📄 PasswordServiceTest.java          비밀번호 변경 규칙·현재 비밀번호 확인·같은 비밀번호 거절·변경 후 모든 기기 로그아웃
├─ 📁 global/security/  [이은아]
│  ├─ 📄 LoginUserCacheTest.java           회원 상태 한 번만 조회·변경 시 다시 조회·정지 기간
│  └─ 📄 TokenRevocationStoreTest.java     끊은 로그인의 Access Token 차단·재사용된 Refresh Token 감지
├─ 📁 global/util/  [이은아]
│  └─ 📄 PercentUtilsTest.java             비율 반올림
├─ 📁 qualification/  [이은아]
│  ├─ 📄 dto/PassRateResponseTest.java     상세 합격률·응시율 계산
│  └─ 📄 service/QualificationServiceTest.java  etl 기준 사례와 일정·합격률·트렌드 비교
├─ 📁 examschedule/dto/  [이은아]
│  └─ 📄 ExamScheduleResponseTest.java     etl 기준 사례와 일정 상태 비교
├─ 📁 recommendation/service/  [이은아]
│  ├─ 📄 ConditionRecommendationServiceTest.java  조건 선택 추천 기준 사례 77개 (후보 수·종목·점수·순서)
│  ├─ 📄 EtlData.java                      etl CSV를 읽는 테스트 데이터
│  ├─ 📄 ExamWindowRulesTest.java          학년·보유 자격별 응시 시점
│  ├─ 📄 RecommendationCardsTest.java      추천 카드 합격률
│  └─ 📄 RecommendationServiceTest.java    기준 사례 30개·보유 자격·학부 합산·계열 단계·계열에 맞지 않는 연결 뒤로
├─ 📁 user/  [최기완]
│  ├─ 📄 UserServiceTest.java              정지 자동 해제·정지 검증·닉네임 중복
│  └─ 📄 WithdrawalServiceTest.java        탈퇴 신청(비밀번호·대기·토큰 폐기)·중복·철회·유예 끝난 계정 정리
├─ 📁 favorite/  [최기완]
│  └─ 📄 FavoriteServiceTest.java          찜 등록·중복·없는 종목·해제·목록·추천 카드용 코드·탈퇴 시 전체 삭제
├─ 📁 passstory/  [최기완]
│  ├─ 📄 PassStoryRequestValidationTest.java  합격 점수·응시일 입력 검증
│  └─ 📄 PassStoryServiceTest.java         수정 잠금·재검토 대기·권한·삭제·숨김 글 조회·자격증별 1개·관리자 상태 변경
├─ 📁 report/  [최기완]
│  └─ 📄 ReportServiceTest.java            본인 글·중복·기각 후 재신고·즉시 숨김·숨김 글 신고 불가
├─ 📁 rank/  [최기완]
│  └─ 📄 RankServiceTest.java              자격증 수별 등급 경계·승급 판정
├─ 📁 targetexam/  [박준성]
│  └─ 📄 TargetExamServiceTest.java        추가·수정(시험일·색)·삭제·색 중복(대소문자 무시)·5개 제한·AI 플랜용 자동 추가, 검사용 조회 횟수
├─ 📁 planner/  [박준성]
│  ├─ 📄 PlannerServiceTest.java           일정바·세부 일정·개인 일정, 기간 겹침·개인 일정 5개 제한, AI 플랜 저장(전체 교체), 그날의 일정(일정바별 세부 일정·휴식 제외·시험일·순서)
│  ├─ 📄 ScheduleLimitValidatorTest.java   목표 자격증 5개·개인 일정 1개 제한
│  └─ 📄 DailyIdiomServiceTest.java        사자성어 순환, 처음 한 번만 DB에서 읽기, 데이터 없으면 404
├─ 📁 memo/  [박준성]
│  └─ 📄 MemoServiceTest.java              500자·30줄·서식 정리·버전 충돌·삭제 후 다시 쓰기·권한
├─ 📁 aiplanner/service/  [박준성]
│  ├─ 📄 AiPlannerServiceTest.java         생성·저장, AI 실패 시 저장 안 함, 중복 요청 429
│  ├─ 📄 AiPlanValidatorTest.java          설문 날짜·요일, 초안 다듬기(최대 5과목), 플랜 연속성
│  ├─ 📄 DailyPointPlannerTest.java        공부하는 날 기준 기간 배분·휴식·복습 반복
│  ├─ 📄 QwenClientTest.java               응답 JSON 읽기·프롬프트·seed
│  └─ 📄 QwenConsistencyManualTest.java    같은 설문으로 여러 번 생성해 결과 비교 (실제 AI 호출, AI_MANUAL=true일 때만 실행)
└─ 📁 (각 패키지)/                          담당자가 같은 구조로 추가 (예: planner/ScheduleLimitValidatorTest.java)
```

추천 테스트는 DB 없이 `etl/data`와 `etl/tests/golden_recommendations.json`을 바로 읽습니다. etl 규칙이나 데이터를 바꾸면 `./gradlew test`로 Java 결과도 확인합니다.

> 엔티티 31개 = auth 1 · user 3 · university 3 · job 2 · recommendation 1 · qualification 3 · examschedule 1 · favorite 1 · targetexam 1 · planner 5 · memo 1 · passstory 1 · report 2 · rank 1 · support 4 · admin 1

## 🧱 global 공통을 쓰는 곳

| 공통 | 쓰는 패키지 |
|---|---|
| `@LoginUser`, `SecurityConfig` | 회원 전용 API 전부 (CF-00-03) |
| `ErrorResponse`, `GlobalExceptionHandler` | 전부 (오류 응답 `code`·`message`·`timestamp`) |
| `BaseTimeEntity` | user, favorite, targetexam, planner, passstory, report, support, admin (created_at이 있는 테이블) |
| `PageResponse` | passstory, report, support, admin |
| `DateUtils` | examschedule(D-Day·회차 상태), planner(오늘의 일정·사자성어), recommendation(남은 시험), qualification(최근 완결 연도), auth(토큰 만료), user(정지·탈퇴 신청), passstory(숨김 확정 일시), targetexam(시험일 검증·D-Day), aiplanner(학습 시작일 검증) |
| `PercentUtils` | qualification, recommendation |
| `HtmlSanitizer` | memo, passstory, support(공지사항) |
| `spring.mail` (application.yml, JavaMailSender 자동 설정) | auth |
| `AiClientConfig` | aiplanner |

## 🔗 패키지끼리 부르는 곳

다른 패키지는 **아래 메서드만 호출**합니다. 구현은 그 패키지 담당이 하고, 더 필요하면 이슈로 요청합니다.

| 부르는 쪽 | 부르는 메서드 (담당) | 이유 | 기능 ID |
|---|---|---|---|
| auth | `UserService.createUser` · `findByEmail` · `updatePassword` · `isNicknameAvailable` (최기완) | 가입 저장, 로그인·재설정 회원 조회, 비밀번호 저장, 닉네임 중복 | AUTH-01·02·05·06 |
| auth | `EmailVerificationService.checkVerified` (유다연) | 가입·재설정·변경 전 이메일 인증 완료 확인 | AUTH-01·05·06 |
| auth, user | `OptionService.validateSchoolInfo` (이은아) | 대학·학부·전공·학년 묶음 검증 | CF-01-01 |
| auth | `QualificationCatalog.owned` (이은아) | 가입할 때 보유 자격 검증 | AUTH-01 |
| global/security | `UserRepository` (최기완) | 정지·탈퇴 계정 차단 (필터에서 직접 조회) | AUTH-02, ADMIN-07 |
| user | `RankService.getCurrentRank` (최기완) | 회원정보의 저격 등급 | AUTH-03 |
| user, report | `QualificationService.getInfo` (이은아) | 보유 자격증·신고내역의 자격증 이름 | AUTH-03, CF-05-13 |
| option | `UniversityCatalog`, `QualificationCatalog.all` · `interestFields` · `jobCategories` (이은아) | 선택 목록 | CF-01-01·02·07, CF-02-09 |
| recommendation | `OptionService.validateSchoolInfo` (이은아) | 학력 묶음 검증 | CF-01-03 |
| recommendation | `QualificationCatalog.all` · `owned` · `interestFieldName` · `jobCategoryName`, `TrendService.latestYear` · `firstStageExaminees`, `UniversityCatalog`, `ExamScheduleCatalog`, `QualificationStatisticsCatalog` (이은아) | 보유 자격 검증, 후보·점수·카드 정보 | CF-01-03~10 |
| recommendation | `FavoriteRepository.findByUserId` (최기완) | 카드의 찜 상태 | CF-03-01·02 |
| qualification | `ExamScheduleService.getSchedules`, `QualificationStatisticsCatalog` (이은아) | 상세의 시험일정, 직무분야 이름 | CF-02-01·10 |
| favorite, passstory, aiplanner | `QualificationService.getInfo` (이은아) | 자격증 이름·등급·한 줄 소개·시험과목 | CF-03-09, CF-05-06, CF-06-02 |
| targetexam | `QualificationService.getInfo` (이은아) | 종목 확인·자격증 이름 | CF-03-03, CF-04-04·09·10, CF-06-05 |
| targetexam | `ExamScheduleService.getSchedules`, `DdayCalculator.label` (이은아) | 시험일 회차 선택·D-Day | CF-03-03·04, CF-04-05·06, CF-06-02 |
| targetexam, planner | `ScheduleLimitValidator.validateCanAddTargetExam` · `validateCanAddPersonalSchedule` (박준성) | 목표 자격증 5개 · 개인 일정 1개 제한 (AI 플랜으로 새 목표를 만들 때도 targetexam이 검사) | CF-04-16, CF-06-01 |
| aiplanner | `TargetExamService.validateBeforeAiPlan` · `getOrCreateTargetExam`, `PlannerService.replaceAiSchedule` (박준성) | AI 부르기 전 검사, 플랜 저장 (그 자격증 일정 전체 교체) | CF-06-01·05 |
| auth | `MailService.sendVerificationCode` (유다연) | 인증 메일 발송 | AUTH-01·05·06 |
| passstory, admin | `RankService.recalculate` (최기완) | 등록·삭제·숨김 확정·재검토 후 등급 계산·승급 알림 | CF-05-06·12 |
| report | `PassStoryService.hideByReport` (최기완) | 신고 즉시 숨김 | CF-05-09 |
| admin | `PassStoryService.changeStatus` · `getPassStoryForAdmin` · `getPassStoriesForAdmin`, `UserService.getUser` (최기완) | 신고 검토·재검토, 숨김·삭제 글 상세·전체 글 목록, 회원 상세 | ADMIN-02·05·06·07·11 |
| admin | `UserService.countUsers`, `ReportService.countPending` (최기완), `NoticeService.countNotices`, `InquiryService.countUnanswered` (황정규), `QualificationService.countQualifications` (이은아) | 대시보드 건수 | ADMIN-10 |
| admin | `AuditLogService.record` (황정규) | 관리자 변경 이력 | ADMIN-02~07 |
| auth 로그인·토큰 재발급 | `UserService.releaseExpiredSuspension` (최기완) | 정지 기간이 끝난 계정 되돌리기 | AUTH-02, ADMIN-07 |
| auth 로그인 | `UserService.cancelWithdrawal` (최기완) | 탈퇴 대기 계정이 로그인하면 자동 철회 | AUTH-02·04 |
| auth 토큰 재발급·비밀번호 변경 | `UserService.getUser` (최기완) | 회원 조회 (변경은 현재 비밀번호 확인) | AUTH-02·06 |
| user 탈퇴·비밀번호 변경, admin 정지 | `AuthService.revokeAllTokens` (유다연) | 로그인 토큰 전체 폐기 | AUTH-04·05·06, ADMIN-07 |
| user 탈퇴 확정 (매일 04:00 스케줄러) | `FavoriteService.deleteAllByUser` (최기완), `TargetExamService.deleteAllByUser` · `PlannerService.deleteAllByUser` (박준성), `InquiryService.deleteAllByUser` (황정규) | 개인 데이터 삭제 (회원 행은 닉네임만 남기고 비식별 처리, 합격수기·신고 이력·저격 등급은 남음) | AUTH-04 |
| user 회원정보 | `OptionService.getSchoolNames` (이은아) | 대학·학부·학과 표시명 | AUTH-03 |
| planner, memo | `TargetExamService.validateOwner` (박준성) | 내 목표 자격증인지 확인 | CF-04-01·07·14 |
| planner (`ScheduleLimitValidator`) | `TargetExamRepository.countByUserId` (박준성) | 목표 자격증 5개 제한 계산 | CF-04-16 |
| passstory, support 목록 | `UserService.getNicknames` (최기완), `RankService.getCurrentRanks` (최기완, passstory만) | 작성자 닉네임·등급 한 번에 조회 (admin 전체 글은 `getPassStoriesForAdmin`이 채움) | CF-05-01·05, ADMIN-04·11 |
| passstory, admin | `ReportService.recordModeration` (최기완) | 수정·삭제·숨김·재검토 상태 변경 이력 | CF-05-07·08·10, ADMIN-05·06 |
| admin | `ReportService.getReportsForAdmin` · `getReport` · `resolve` (최기완), `UserService.addConfirmedHidden` · `searchUsers` · `correctProfile` · `suspend` · `unsuspend` (최기완) | 신고 목록·상세·처리, 누적 숨김 횟수 증가(정지는 관리자가 직접), 회원 관리 | ADMIN-02·05·07 |
| admin 재검토 숨김 기각 | `ReportService.dismissLatestConfirmed`, `UserService.subtractConfirmedHidden` (최기완) | 마지막 숨김 확정 신고를 기각으로 바꾸고 누적 숨김 −1 (마이페이지 숨김 확정 횟수와 맞춤) | ADMIN-06, CF-05-13 |

## 이름 규칙

| 대상 | 규칙 | 예시 |
|---|---|---|
| 패키지 | 소문자 한 단어 | `recommendation`, `passstory` |
| 클래스 | 대문자로 시작, 역할을 뒤에 붙임 | `PassStoryController`, `PassStoryService` |
| 엔티티 | 테이블 이름의 단수형 | `pass_stories` → `PassStory` |
| DTO | 요청 `~Request`, 응답 `~Response` | `RegisterRequest`, `RecommendationResponse` |
| API 경로 | `/api/v1/` + 복수형 소문자, 단어 사이 `-` | `/api/v1/pass-stories`, `/api/v1/target-exams` |

## 뼈대 사용법

1. DB는 팀 공용 DB를 씁니다. 따로 설치·실행하지 않습니다
2. 백엔드 설정은 레포 루트 `.env`를 그대로 읽습니다. 따로 만들 설정 파일은 없습니다

   | `.env` 칸 | 넣을 값 |
   |---|---|
   | `DB_HOST` · `DB_PORT` · `DB_NAME` · `DB_USERNAME` · `DB_PASSWORD` | 공용 DB 접속 정보 (카톡으로 받음). 비어 있으면 백엔드가 실행되지 않습니다 |
   | `JWT_SECRET` | 카톡으로 받음 |
   | `MAIL_USERNAME` · `MAIL_PASSWORD` | 팀 프로젝트용 Gmail 계정·앱 비밀번호 (카톡으로 받음). 비워 두면 인증 메일만 안 가고 나머지는 실행됩니다 |
3. `./gradlew bootRun` (Windows `gradlew.bat bootRun`) → http://localhost:8080/swagger-ui.html 에서 전체 API 확인
4. 각자 `feature/{파트}/{작업}` 브랜치에서 자기 서비스 메서드의 `throw new BusinessException(ErrorCode.NOT_IMPLEMENTED)`를 지우고 구현합니다. 구현 전 API는 501 `NOT_IMPLEMENTED`로 응답합니다

| 정해진 것 | 내용 |
|---|---|
| 엔티티 | 테이블과 1:1, 컬럼 이름·타입 그대로 (`ddl-auto: validate`). 다른 테이블은 객체 대신 ID(`Long userId`)로 가집니다. 생성자·변경 메서드는 담당자가 엔티티 안에 추가합니다 |
| 로그인 회원 | 컨트롤러 파라미터 `@LoginUser Long userId` (비로그인이면 401). 정지 계정은 필터에서 403 `ACCOUNT_SUSPENDED` |
| JSON 이름 | 요청·응답 모두 snake_case (`spring.jackson.property-naming-strategy`). DTO는 camelCase로 쓰면 자동 변환됩니다 |
| 목록 응답 | `PageResponse.of(page)` → `{items, total, page, size}` |
| 오류 | `throw new BusinessException(ErrorCode.XXX)` → `{code, message, timestamp}`. 코드가 더 필요하면 `ErrorCode`에 추가하고 PR에 적습니다 |
| 날짜 | 오늘·지금은 `DateUtils.today()`·`DateUtils.now()` (Asia/Seoul) |
| 상태 코드 | 조회·수정 결과 반환 200, 등록 201, 반환값 없는 수정·삭제 204 |

## 지켜 주세요

* 다른 기능 패키지의 클래스를 고치지 않습니다. 여러 기능이 같이 쓰는 것은 `global/`에 둡니다
* DB 구조는 DB 관리자(이은아)만 공용 DB에 반영합니다. 엔티티는 테이블에 맞추고(`ddl-auto: validate`), 컬럼이 필요하면 이슈로 요청합니다
* DB 비밀번호·JWT 키·SMTP 앱 비밀번호·AI API 키는 루트 `.env`에 둡니다 (커밋 금지)
* 추천·자격증 로직(`recommendation`, `qualification`, `examschedule`)의 기준 구현은 [etl/](../etl/README.md)에 있습니다. 같은 입력에 같은 결과가 나와야 합니다
