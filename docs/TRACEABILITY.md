# 🔎 기능 추적표

* API는 백엔드 뼈대의 컨트롤러 경로와 같습니다(Swagger `/swagger-ui.html`에서 확인). 경로를 바꾸면 이 표도 같이 고칩니다. 추천·자격증 API 입출력은 [API_CONTRACT.md](API_CONTRACT.md)에 있습니다
* 테이블이 `(저장 없음)`이면 화면 동작이나 계산만 있는 기능입니다
* CF-00-04·CF-04-19는 사자성어 1~50번을 하루 1개씩 순서대로(50일 주기) 모든 사용자에게 같게 표시합니다.

| 기능 ID | 기능명 | 담당 | 화면 | 프론트 위치 (`frontend/src/`) | API | 백엔드 패키지 | 테이블 |
|---|---|---|---|---|---|---|---|
| AUTH-01 | 회원가입 및 온보딩 | 유다연 | VIEW-02 | pages/Auth | POST /api/v1/auth/register · GET /auth/nickname-check · POST /auth/email-code · /auth/email-verify | auth, user | users, user_certificates (인증코드는 백엔드 메모리) |
| AUTH-02 | 로그인 / 로그아웃 | 유다연 | VIEW-03 | pages/Auth | POST /api/v1/auth/login · /auth/token-refresh · /auth/logout | auth | users, user_tokens |
| AUTH-03 | 회원정보 조회·변경 | 최기완 | VIEW-11 | pages/MyPage | GET · PATCH /api/v1/users/me | user | users, user_certificates |
| AUTH-04 | 회원 탈퇴 (현재 비밀번호 확인 → 7일 유예, 유예 중 로그인하면 자동 철회(로그인 화면에서 철회 안내 팝업, 마이페이지 철회 버튼 없음). 7일 후 매일 04:00 정리: 합격수기와 닉네임만 남기고 찜·목표 자격증·플래너·메모·문의·보유 자격증 삭제, 이메일·이름·비밀번호·학력은 비식별) | 최기완 | VIEW-11 | pages/MyPage | POST · DELETE /api/v1/users/me/withdrawal | user, auth | users, account_status_histories, user_tokens, user_certificates, favorites, target_exams, planners, inquiries |
| AUTH-05 | 비밀번호 재설정 | 유다연 | VIEW-04 | pages/Auth | POST /api/v1/auth/email-code · /auth/email-verify · /auth/password-reset | auth | users (인증코드는 백엔드 메모리) |
| AUTH-06 | 비밀번호 변경(마이페이지) | 최기완 | VIEW-11 | pages/MyPage | POST /api/v1/auth/email-code · /auth/email-verify · PATCH /auth/password | auth | users (인증코드는 백엔드 메모리) |
| CF-00-01 | 공통 헤더 및 메뉴 이동 | 유다연 | 공통 | components/common, router | POST /api/v1/auth/logout | global/security | (저장 없음) |
| CF-00-02 | 초기 메인 화면 | 유다연 | VIEW-01 | pages/Main | GET /api/v1/trends | qualification | qualification_statistics_yearly |
| CF-00-03 | 비회원 회원 전용 기능 접근 | 유다연 | 공통 | components/common, router | (API 없음, 401 응답 → 로그인 필요 팝업) | global/security | (저장 없음) |
| CF-00-04 | 오늘의 일정 패널 | 유다연 | VIEW-01 | pages/Main | GET /api/v1/planner/today · GET /api/v1/daily-idiom | planner | planner_bars, daily_idioms |
| CF-01-01 | 대학교·전공 선택 | 이은아 | VIEW-02·05·11 | pages/Auth, pages/Recommend, pages/MyPage | GET /api/v1/options/universities · majors | option, university | universities, colleges, majors |
| CF-01-02 | 희망 직무·관심 분야 선택 (추천 페이지 조건 선택) | 이은아 | VIEW-05 | pages/Recommend | GET /api/v1/options/job_categories · interest_fields | option, job | job_categories, interest_fields |
| CF-01-03 | 추천 데이터 매칭 | 이은아 | VIEW-05 | pages/Recommend | POST /api/v1/recommendations | recommendation | user_certificates, major_qualification_links, qualifications |
| CF-01-04 | 추천 우선순위 산정 | 이은아 | VIEW-05 | pages/Recommend | POST /api/v1/recommendations | recommendation | (점수표는 백엔드 상수) |
| CF-01-05 | 추천 결과 조회 | 이은아 | VIEW-05 | pages/Recommend | POST /api/v1/recommendations | recommendation | (저장 안 함) |
| CF-01-06 | 자격증 상세 이동 | 이은아 | VIEW-05·06 | pages/Recommend, pages/QualificationDetail | GET /api/v1/qualifications/{jmcd} | qualification | (저장 없음) |
| CF-01-07 | 대학교·전공 목록 조회 | 이은아 | VIEW-02·05·11 | pages/Auth, pages/Recommend, pages/MyPage | GET /api/v1/options/universities · majors | option, university | universities, colleges, majors |
| CF-01-08 | 추천 근거 표시 | 이은아 | VIEW-05 | pages/Recommend | POST /api/v1/recommendations | recommendation | major_qualification_links |
| CF-01-09 | 추천 조건 선택 및 반영 | 이은아 | VIEW-05 | pages/Recommend | POST /api/v1/recommendations/conditions | recommendation | interest_fields, job_categories, qualifications |
| CF-01-10 | 추천 자격증 카드 | 이은아 | VIEW-05 | pages/Recommend | POST /api/v1/recommendations | recommendation | qualifications, qualification_statistics_yearly, qualification_exam_schedules |
| CF-01-11 | 카드에서 AI 플래너 생성하기 | 이은아 · 박준성 | VIEW-05·08 | pages/Recommend, pages/AiPlanner | (화면 이동 `/ai-planner?jmcd=`) | aiplanner | (저장 없음) |
| CF-01-12 | 추천 페이지 트렌드·합격수기 섹션 | 이은아 | VIEW-05 | pages/Recommend | GET /api/v1/trends · GET /api/v1/pass-stories | qualification, passstory | qualification_statistics_yearly, pass_stories |
| CF-02-01 | 자격증 기본정보 조회 | 이은아 | VIEW-06 | pages/QualificationDetail | GET /api/v1/qualifications/{jmcd} | qualification | qualifications |
| CF-02-02 | 시험과목 조회 | 이은아 | VIEW-06 | pages/QualificationDetail | GET /api/v1/qualifications/{jmcd} | qualification | qualifications |
| CF-02-03 | 응시자격 조회 | 이은아 | VIEW-06 | pages/QualificationDetail | GET /api/v1/qualifications/{jmcd} | qualification | qualifications, qualification_eligibility_rules |
| CF-02-04 | 합격률 조회 | 이은아 | VIEW-06 | pages/QualificationDetail | GET /api/v1/qualifications/{jmcd} | qualification | qualification_statistics_yearly |
| CF-02-05 | 합격률 그래프 | 이은아 | VIEW-06 | pages/QualificationDetail | GET /api/v1/qualifications/{jmcd} | qualification | qualification_statistics_yearly |
| CF-02-06 | 연도별 상세조회 | 이은아 | VIEW-06 | pages/QualificationDetail | GET /api/v1/qualifications/{jmcd} | qualification | qualification_statistics_yearly |
| CF-02-08 | 주목받는 자격증 트렌드 | 이은아 | VIEW-01·05 | pages/Main, pages/Recommend | GET /api/v1/trends | qualification | qualification_statistics_yearly |
| CF-02-09 | 자격증 검색 및 상세 첫 화면 | 이은아 | VIEW-06 | pages/QualificationDetail | GET /api/v1/options/qualifications · interest_fields · job_categories (`include_etc=true`) | option, qualification | qualifications, interest_fields, job_categories |
| CF-02-10 | 시험일정 조회 | 이은아 | VIEW-06 | pages/QualificationDetail | GET /api/v1/qualifications/{jmcd} | examschedule | qualification_exam_schedules |
| CF-03-01 | 찜 등록 | 이은아 | VIEW-05 | pages/Recommend | POST /api/v1/favorites/{jmcd} | favorite | favorites |
| CF-03-02 | 찜 해제 | 이은아 · 최기완 | VIEW-05·11 | pages/Recommend, pages/MyPage | DELETE /api/v1/favorites/{jmcd} | favorite | favorites |
| CF-03-03 | 목표 시험일 설정 | 박준성 | VIEW-07·08 | pages/Planner, pages/AiPlanner | POST /api/v1/target-exams · PATCH /target-exams/{id} | targetexam, examschedule | qualification_exam_schedules, target_exams |
| CF-03-04 | D-Day 계산 (목표 자격증 조회 응답의 `dday_label`) | 박준성 | VIEW-07 | pages/Planner | GET /api/v1/target-exams | targetexam, examschedule | target_exams |
| CF-03-09 | 관심 자격증 조회 및 AI 플래너 만들기 | 최기완 | VIEW-11 | pages/MyPage | GET /api/v1/favorites | favorite | favorites |
| CF-04-01 | 자격증별 메모 | 박준성 | VIEW-07 | pages/Planner | GET · PUT · DELETE /api/v1/target-exams/{id}/memo | memo | memos |
| CF-04-03 | 작은 캘린더 날짜 선택 (그날의 일정: 일정바 제목 + 그날 세부 일정, 목표 자격증 시험일 표시, 개인 일정 → 자격증 순(시험일인 자격증은 맨 위), 타임라인이 그 주로 이동) | 박준성 | VIEW-07 | pages/Planner, components/planner | GET /api/v1/planner?from=&to= · GET /planner/today | planner | planner_bars, planner_milestones |
| CF-04-04 | 목표 자격증 목록 | 박준성 | VIEW-07 | pages/Planner | GET /api/v1/target-exams | targetexam | target_exams |
| CF-04-05 | 시험 날짜 표시 | 박준성 | VIEW-07 | pages/Planner | GET /api/v1/target-exams | targetexam | target_exams |
| CF-04-06 | 시험 잔여기간(D-Day) (`dday_label`) | 박준성 | VIEW-07 | pages/Planner | GET /api/v1/target-exams | targetexam, examschedule | target_exams |
| CF-04-07 | 자격증 일정 수정·삭제 | 박준성 | VIEW-07 | pages/Planner | PATCH · DELETE /api/v1/planner/bars/{id} | planner | planner_bars |
| CF-04-08 | 메모 표시 (축소·확장 삭제, 항상 펼침·높이 고정) | 박준성 | VIEW-07 | pages/Planner | (API 없음, 화면 동작) | memo | memos |
| CF-04-09 | 목표 자격증 추가 | 박준성 | VIEW-07 | pages/Planner | POST /api/v1/target-exams | targetexam | target_exams |
| CF-04-10 | 목표 자격증 수정 (시험 회차·시험일·색, 자격증 자체는 못 바꿈) | 박준성 | VIEW-07 | pages/Planner | PATCH /api/v1/target-exams/{id} | targetexam | target_exams |
| CF-04-11 | 목표 자격증 삭제 | 박준성 | VIEW-07 | pages/Planner | DELETE /api/v1/target-exams/{id} | targetexam | target_exams |
| CF-04-12 | 플래너 모드 표시·전환 (삭제: 모드 구분 없이 항상 수정 가능. API·`planners.mode`는 남아 있으나 화면에서 사용 안 함) | 박준성 | VIEW-07 | (사용 안 함) | PATCH /api/v1/planner/mode | planner | planners |
| CF-04-13 | AI 일정 렌더링 (직접 만든 일정과 같은 자격증 줄에 함께 표시) | 박준성 | VIEW-07 | pages/Planner | GET /api/v1/planner | planner | planner_bars, planner_milestones |
| CF-04-14 | 자격증 일정 등록·수정 팝업 (일정명 30자 · 세부 일정 50자, 수정 중 글자 수 표시) | 박준성 | VIEW-07 | pages/Planner | POST /api/v1/planner/bars · PATCH /planner/bars/{id} · POST /planner/bars/{id}/milestones | planner | planner_bars, planner_milestones |
| CF-04-15 | 당일 일정(마일스톤) | 박준성 | VIEW-07 | pages/Planner | POST /api/v1/planner/bars/{id}/milestones · PATCH · DELETE /planner/milestones/{id} | planner | planner_milestones |
| CF-04-16 | 일정 개수 제한 (목표 자격증 5개 + 개인 일정 1개, 자격증마다 학습 과목 5개, 같은 자격증 안에서 기간 겹침 금지, 개인 일정은 같은 날 최대 5개까지 겹침 허용) | 박준성 | VIEW-07·08 | pages/Planner, pages/AiPlanner | (목표 자격증·개인 일정 추가 API에서 검사, 409 LIMIT_EXCEEDED. 기간 겹침·개인 일정 5개는 화면과 일정바 추가·수정 API 모두 검사(400 VALIDATION_ERROR), 과목 수는 화면에서 검사) | planner, targetexam | target_exams, personal_schedules, planner_bars |
| CF-04-17 | 메모 편집·서식 (팝업 없이 같은 칸에서 편집, 500자 · 30줄 초과 입력 차단, 완료를 눌러야 저장(저장 알림, 자동 저장 없음), 취소는 사라짐 확인 후 되돌림, 보기 중 삭제(확인), 수정 중 자격증 변경·메뉴 이동은 나가기 안내, 서식 단축키 맥 ⌘·윈도우 Ctrl, 줄 맨 앞 "- "·"* "·"1. " 입력 시 목록으로 자동 변환) | 박준성 | VIEW-07 | pages/Planner | PUT · DELETE /api/v1/target-exams/{id}/memo | memo | memos |
| CF-04-18 | 개인(일반) 일정 (회원당 1개, 타임라인 맨 위 한 줄, 겹치는 일정바는 위층으로 쌓음(최대 5층, 층마다 연하기를 섞어 구분, 일정 이름은 마우스를 올리면 표시). 개인 일정 삭제 API는 화면에서 사용 안 함, 일정바 삭제로 관리) | 박준성 | VIEW-07 | pages/Planner | POST /api/v1/planner/personal-schedules · PATCH /planner/personal-schedules/{id} | planner | personal_schedules |
| CF-04-19 | 타임라인·사자성어 표시 | 박준성 | VIEW-07 | pages/Planner | GET /api/v1/daily-idiom | planner | daily_idioms |
| CF-06-01 | AI 플래너 진입 (새 자격증이면 목표 자격증 5개 제한 검사) | 박준성 | VIEW-08 | pages/AiPlanner | GET /api/v1/target-exams · POST /api/v1/ai-planner | aiplanner, targetexam | target_exams |
| CF-06-02 | 설문 입력 (7항목을 한 화면에서, 나가기 버튼, 작성 중·생성 중 나가기 안내) | 박준성 | VIEW-08 | pages/AiPlanner | POST /api/v1/ai-planner | aiplanner | qualification_exam_schedules |
| CF-06-03 | AI 플랜 생성 요청 (Qwen2.5는 과목 초안만, 날짜는 서버가 공부하는 날 기준으로 배정, 같은 설문이면 같은 결과(seed 고정), 생성 중 단계 안내) | 박준성 | VIEW-08 | pages/AiPlanner | POST /api/v1/ai-planner | aiplanner | qualifications (시험과목) |
| CF-06-04 | AI 결과 검증 | 박준성 | VIEW-08 | pages/AiPlanner | POST /api/v1/ai-planner | aiplanner | (저장 없음) |
| CF-06-05 | 플랜 저장 및 다이어리 이동 (이미 목표면 확인 후 그 자격증 일정 전체 교체) | 박준성 | VIEW-08·07 | pages/AiPlanner, pages/Planner | POST /api/v1/ai-planner | aiplanner | target_exams, planner_bars, planner_milestones |
| CF-05-01 | 합격수기 목록 조회 | 최기완 | VIEW-09 | pages/PassStory | GET /api/v1/pass-stories | passstory | pass_stories |
| CF-05-02 | 합격수기 검색·정렬 (자격증 이름으로 검색, 내가 쓴 글에서도 검색, 최신순만) | 최기완 | VIEW-09·10 | pages/PassStory, components/passstory | GET /api/v1/pass-stories?keyword=&mine=&sort=LATEST | option, passstory | qualifications, pass_stories |
| CF-05-03 | 전체보기·내가 쓴 글 보기 | 최기완 | VIEW-09·11 | pages/PassStory, pages/MyPage | GET /api/v1/pass-stories?mine= | passstory | pass_stories |
| CF-05-04 | 저격 등급 대시보드 | 최기완 | VIEW-09 | pages/PassStory | GET /api/v1/ranks/me | rank | pass_stories, user_ranks |
| CF-05-05 | 카드·상세 조회 | 최기완 | VIEW-09·10 | pages/PassStory | GET /api/v1/pass-stories · /pass-stories/{id} | passstory | pass_stories |
| CF-05-06 | 합격수기 등록 (한 계정은 자격증마다 1개, 삭제한 글 제외. 중복이면 DUPLICATE) | 최기완 | VIEW-10 | pages/PassStory | POST /api/v1/pass-stories | passstory, rank | pass_stories (`ux_pass_stories_user_cert_active`), user_ranks |
| CF-05-07 | 합격수기 수정 | 최기완 | VIEW-10 | pages/PassStory | PUT /api/v1/pass-stories/{id} | passstory | pass_stories |
| CF-05-08 | 합격수기 삭제 | 최기완 | VIEW-09·10 | pages/PassStory | DELETE /api/v1/pass-stories/{id} | passstory | pass_stories |
| CF-05-09 | 합격수기 신고 | 최기완 | VIEW-10 | pages/PassStory | POST /api/v1/pass-stories/{id}/reports | report | pass_story_reports, pass_story_moderation_logs |
| CF-05-10 | 숨김 안내 및 수정 요청 (숨김 확정 글 수정 → 재검토 대기, 확정 전·재검토 대기는 수정 불가) | 최기완 | VIEW-09·10·11 | pages/PassStory, pages/MyPage | GET /api/v1/pass-stories?mine=true&hidden=true·false · /pass-stories/{id} · PUT /pass-stories/{id} | passstory, report | pass_stories, pass_story_moderation_logs |
| CF-05-11 | 페이지네이션 | 최기완 | VIEW-09 | pages/PassStory | GET /api/v1/pass-stories?page=&size= | passstory | (저장 없음) |
| CF-05-12 | 등급 승급 알림 팝업 | 최기완 | VIEW-09 | pages/PassStory | POST /api/v1/pass-stories (응답에 이전·새 등급) | rank | user_ranks (등록 응답의 이전·새 등급) |
| CF-05-13 | 내 신고내역 (숨김 확정 횟수, 숨김 확정 · 검토 중 목록. 삭제한 글은 숨김 확정 신고만 남김) | 최기완 | VIEW-11 | pages/MyPage | GET /api/v1/users/me/reports?status=CONFIRMED·PENDING | report | pass_story_reports, pass_stories |
| ADMIN-02 | 회원 목록·상세·정보 정정 | 황정규 | VIEW-15 | pages/Admin | GET /api/v1/admin/users · /admin/users/{id} · PATCH /admin/users/{id} | admin, user | users, admin_audit_logs |
| ADMIN-03 | 공지사항 관리 | 황정규 | VIEW-16 | pages/Admin | POST /api/v1/admin/notices · PUT · DELETE /admin/notices/{id} (목록·상세는 CS-02 API) | admin, support | notices, admin_audit_logs |
| ADMIN-04 | 1:1 문의 관리 | 황정규 | VIEW-17 | pages/Admin | GET /api/v1/admin/inquiries · /admin/inquiries/{id} · POST /admin/inquiries/{id}/answer | admin, support | inquiries, inquiry_answers, admin_audit_logs |
| ADMIN-05 | 신고 검토 및 숨김 확정·해제 | 황정규 | VIEW-18 | pages/Admin | GET /api/v1/admin/reports · PATCH /admin/reports/{id} · GET /admin/pass-stories/{id} | admin, report, passstory, user, rank | pass_story_reports, pass_stories, pass_story_moderation_logs, users, admin_audit_logs |
| ADMIN-06 | 재검토·숨김 기각·숨김 유지 | 황정규 | VIEW-18 | pages/Admin | PATCH /api/v1/admin/pass-stories/{id}/re-review · GET /admin/pass-stories/{id} | admin, report, passstory, rank | pass_stories, pass_story_moderation_logs, admin_audit_logs |
| ADMIN-07 | 계정 정지·해제 | 황정규 | VIEW-15 | pages/Admin | POST · DELETE /api/v1/admin/users/{id}/suspension | admin, user, auth | users, account_status_histories, user_tokens, admin_audit_logs |
| ADMIN-10 | 관리자 대시보드 | 황정규 | VIEW-14 | pages/Admin | GET /api/v1/admin/dashboard | admin, support, report, user, qualification | notices, inquiries, pass_story_reports, users, qualifications |
| ADMIN-11 | 저격왕 전체 글 보기(관리자) | 황정규 | VIEW-19 | pages/Admin | GET /api/v1/admin/pass-stories · /admin/pass-stories/{id} | admin, passstory | pass_stories |
| CS-01 | 고객센터 메인 | 황정규 | VIEW-12 | pages/Support | (API 없음) | support | (저장 없음) |
| CS-02 | 공지사항 | 황정규 | VIEW-12 | pages/Support | GET /api/v1/notices · /notices/{id} | support | notices |
| CS-03 | FAQ | 황정규 | VIEW-12 | pages/Support (faqData.js 화면 고정 문구) | (API 없음, `GET /api/v1/faqs`는 쓰지 않음) | (없음) | (저장 없음) |
| CS-04 | 1:1 문의하기 | 황정규 | VIEW-13 | pages/Support | POST /api/v1/inquiries | support | inquiries (유형 CHECK) |
| CS-05 | 나의 문의 내역 | 황정규 | VIEW-13 | pages/Support | GET /api/v1/inquiries · /inquiries/{id} | support | inquiries, inquiry_answers |
