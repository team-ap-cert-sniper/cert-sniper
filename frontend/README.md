# 🎨 frontend (React + Vite)

화면 하나가 `pages/` 폴더 하나입니다. 공통 파일(★)은 동작하고, 화면은 자기 컴포넌트을 불러 둔 빈 틀, API 파일은 함수 이름·경로까지 만들어져 있습니다. [← 처음으로](../README.md)

* 기능 ID → 화면 → API → 테이블: [docs/TRACEABILITY.md](../docs/TRACEABILITY.md)
* 화면 흐름: [docs/FLOWCHART.md](../docs/FLOWCHART.md)
* 표시: `★` 뼈대에서 동작하게 만들어 둔 공통 파일, `[이름]` 담당, 오른쪽 끝은 기능 ID

## 👤 화면 담당

| 담당 | 화면 (`pages/`) | 컴포넌트 (`components/`) | API 파일 (`api/`) |
|---|---|---|---|
| 유다연 | `Main/` VIEW-01, `Auth/` VIEW-02~04 | `common/` Header · Footer · LoginRequiredModal · ConfirmModal · AlertModal · PopupModal · ScrollProgressBar · EmailVerifyField · FieldError, `styles/` | `authApi.js` |
| 이은아 | `Recommend/` VIEW-05, `QualificationDetail/` VIEW-06 | `qualification/`, `common/` SearchSelect · ChipSelect · EmptyState | `optionApi.js` · `recommendationApi.js` · `qualificationApi.js` · `examScheduleApi.js` |
| 박준성 | `Planner/` VIEW-07, `AiPlanner/` VIEW-08 | `planner/`, `common/` Loading | `targetExamApi.js` · `plannerApi.js` · `memoApi.js` · `aiPlannerApi.js` |
| 최기완 | `PassStory/` VIEW-09·10, `MyPage/` VIEW-11 | `passstory/`, `common/` Pagination | `userApi.js` · `favoriteApi.js` · `passStoryApi.js` · `reportApi.js` · `rankApi.js` |
| 황정규 | `Support/` VIEW-12·13, `Admin/` VIEW-14~19 (`AdminLayout` 포함) | — | `supportApi.js` · `adminApi.js` |
| 이은아 (뼈대) | `main.jsx` · `App.jsx` · `router/` · `store/` · `hooks/` · `utils/` · `constants/` | — | `client.js` |

* 여러 화면이 같이 쓰는 컴포넌트은 그 컴포넌트을 쓰는 화면 담당이 만들고 고칩니다. 다른 사람 컴포넌트은 가져다 쓰기만 하고, 바꿀 일이 있으면 담당에게 요청합니다
* `router/index.jsx`에 경로를 더하거나 `constants/`에 값을 더할 때는 자기 화면 것만 추가하고 PR에 적습니다

## 📁 파일 트리

### 1. 프로젝트 설정 + 공통

```
📁 frontend/
├─ 📄 README.md                         (있음) 화면 구조·경로·이름 규칙
├─ 📄 package.json                    ★ react, react-router-dom, axios, chart.js, react-chartjs-2 (Node 24)
├─ 📄 package-lock.json               ★ 설치 버전 고정 (npm install이 갱신)
├─ 📄 .nvmrc                          ★ Node 24
├─ 📄 eslint.config.js                ★ 코드 규칙 (`npm run lint`)
├─ 📄 .prettierrc                     ★ 코드 모양 (`npm run format`)
├─ 📄 vite.config.js                  ★ 개발 서버 프록시 (/api → 백엔드), 경로 별칭 `@` = `src/`
├─ 📄 index.html                      ★
├─ 📄 .env.example                    ★ VITE_API_BASE_URL
├─ 📁 public/
│  └─ 📁 images/
│     └─ 📄 logo-footer.png             푸터 로고 [유다연]
└─ 📁 src/
   ├─ 📄 main.jsx                     ★ 앱 시작
   ├─ 📄 App.jsx                      ★ 공통 헤더·스크롤 진행 바·푸터 + 라우터, 사이트 전체 조준선 커서(cursor.css)
   ├─ 📁 api/
   │  └─ 📄 client.js                 ★ Axios: 주소(.env), 토큰 첨부·재발급, 401 → 로그인 필요 팝업
   ├─ 📁 router/
   │  ├─ 📄 index.jsx                 ★ 전체 경로
   │  ├─ 📄 ProtectedRoute.jsx        ★ 비회원이면 로그인 필요 팝업                      CF-00-03
   │  └─ 📄 AdminRoute.jsx            ★ /admin/** 보호: 비회원은 로그인 필요 팝업, 일반 회원은 권한 없음 안내 후 메인
   ├─ 📁 store/
   │  └─ 📄 authStore.js              ★ 로그인 회원 정보·토큰. 로그인 상태 유지 체크 시 localStorage, 미체크 시 sessionStorage에 저장
   ├─ 📁 hooks/
   │  ├─ 📄 useAuth.js                ★
   │  ├─ 📄 useDebounce.js            ★ 검색 입력 지연
   │  ├─ 📄 useHideOnScroll.js        아래로 스크롤하면 헤더 숨김, 위로 스크롤하면 다시 보임 [유다연]
   │  ├─ 📄 useOptions.js             선택 목록 조회 [이은아]
   │  ├─ 📄 useScrollScene.js         스크롤 진행도를 CSS 변수(--enter·--exit)로 넣어 줌 (메인 장면 전환) [유다연]
   │  └─ 📄 useScrollToTop.js         페이지 이동 시 맨 위부터 표시 (뒤로 가기·같은 경로 이동은 제외) [이은아]
   ├─ 📁 utils/
   │  ├─ 📄 authRules.js              이메일(허용 도메인 9개)·비밀번호·닉네임 입력 규칙과 안내 문구 (백엔드 AuthRules.java와 같은 기준) [유다연]
   │  ├─ 📄 color.js                  차트에 쓸 CSS 색 값 읽기 [이은아]
   │  ├─ 📄 date.js                   ★ 날짜 형식·D-Day 문자열
   │  └─ 📄 format.js                 ★ 숫자·% 형식
   ├─ 📁 constants/
   │  ├─ 📄 grades.js                 ★ 학년 (1~6학년·졸업·비재학)
   │  ├─ 📄 qualification.js          ★ 자격구분·등급
   │  ├─ 📄 rank.js                   ★ 저격 등급·아이콘 (사용 안 함: 등급 이름은 `components/passstory/labels.js`)
   │  ├─ 📄 report.js                 ★ 신고 사유 5개
   │  └─ 📄 inquiry.js                ★ 문의 유형 5개
   ├─ 📁 styles/                      [유다연]
   │  ├─ 📄 global.css                ★
   │  ├─ 📄 variables.css             ★ 색·글꼴·간격
   │  ├─ 📄 header.css · footer.css · popup.css · scroll-progress.css · cursor.css  공통 헤더·푸터·완료 팝업·스크롤 진행 바·조준선 커서
   │  ├─ 📄 main.css · hero-intro.css · main-showcase.css · showcase-demos.css  메인 화면 (히어로·인트로·기능 소개 애니메이션)  VIEW-01
   │  ├─ 📄 auth.css · register.css  로그인·비밀번호 재설정 · 회원가입  VIEW-02~04
   │  ├─ 📄 recommend.css · trend.css · qualification-detail.css  [이은아]
   │  ├─ 📄 passstory.css · mypage.css  저격왕·마이페이지 화면 [최기완]                     CF-05-01~13, AUTH-03·04·06
   │  ├─ 📄 planner.css · ai-planner.css · mini-calendar.css · day-schedule.css  플래너·AI 플래너·작은 캘린더·그날의 일정 [박준성]  CF-04-01~19, CF-06-01~05
   │  └─ 📄 support.css               고객센터 화면 (.support 아래로 범위 지정) [황정규]          CS-01~05
   └─ 📁 components/common/           [컴포넌트마다 담당]
      ├─ 📄 Header.jsx             [유다연] ★ 로고·메뉴·로그인/마이페이지·로그아웃 확인, ADMIN이면 마이페이지 옆 관리자 페이지 버튼        CF-00-01
      ├─ 📄 Footer.jsx             [유다연] ★ 고객센터·1:1 문의 바로가기
      ├─ 📄 LoginRequiredModal.jsx [유다연] ★ 로그인 필요 팝업                                 CF-00-03
      ├─ 📄 ConfirmModal.jsx       [유다연] ★ 로그아웃·삭제·작성 취소 확인
      ├─ 📄 AlertModal.jsx         [유다연] ★ 완료·안내 팝업 (가입 완료·비밀번호 변경·탈퇴 완료 → 버튼으로 이동)  AUTH-01·04·05·06
      ├─ 📄 PopupModal.jsx         [유다연]   회원가입·비밀번호 재설정 완료 팝업                     AUTH-01·05
      ├─ 📄 ScrollProgressBar.jsx  [유다연]   헤더 바로 밑 스크롤 진행 바 (스크롤할 내용이 없으면 안 그림)
      ├─ 📄 SearchSelect.jsx       [이은아] ★ 검색 + 선택 (대학교·전공·자격증)                 CF-01-01
      ├─ 📄 ChipSelect.jsx         [이은아] ★ 최대 5개 칩 (추천 조건의 희망 직무·관심 분야)     CF-01-02
      ├─ 📄 EmailVerifyField.jsx   [유다연] ★ 이메일 + 인증코드 + 3분 카운트다운 (현재 마이페이지 비밀번호 변경에서만 사용)  AUTH-06
      ├─ 📄 Pagination.jsx         [최기완] ★ 5개 단위 페이지 블록                             CF-05-11
      ├─ 📄 FieldError.jsx         [유다연] ★ 입력칸 오류 문구
      ├─ 📄 EmptyState.jsx         [이은아] ★ 0건 안내 (추천: 학교 정보 없음 · 학과 연결 없음 · 조건 결과 없음)
      └─ 📄 Loading.jsx            [박준성] ★ 로딩
```

### 2. API 파일 (backend 패키지 하나에 하나)

```
📁 src/api/
├─ 📄 authApi.js                        auth  [유다연]
├─ 📄 userApi.js                        user  [최기완]
├─ 📄 optionApi.js                      option  [이은아]
├─ 📄 recommendationApi.js              recommendation  [이은아]
├─ 📄 qualificationApi.js               qualification (상세·트렌드)  [이은아]
├─ 📄 examScheduleApi.js                examschedule  [이은아]
├─ 📄 favoriteApi.js                    favorite  [최기완]
├─ 📄 targetExamApi.js                  targetexam  [박준성]
├─ 📄 plannerApi.js                     planner  [박준성]
├─ 📄 memoApi.js                        memo  [박준성]
├─ 📄 aiPlannerApi.js                   aiplanner  [박준성]
├─ 📄 passStoryApi.js                   passstory  [최기완]
├─ 📄 reportApi.js                      report  [최기완]
├─ 📄 rankApi.js                        rank  [최기완]
├─ 📄 supportApi.js                     support  [황정규]
└─ 📄 adminApi.js                       admin  [황정규]
```

### 3. 화면 (pages)

화면 파일은 `pages/화면/`, 그 화면에서만 쓰는 컴포넌트은 `pages/화면/components/`에 둡니다.

```
📁 src/pages/
├─ 📁 Main/ [유다연]                       VIEW-01  /
│  ├─ 📄 MainPage.jsx                     히어로 인트로 → 기능 소개 스크롤 애니메이션 → 인기 자격증(TrendList) → 푸터  CF-00-02, CF-02-08
│  └─ 📁 components/
│     ├─ 📄 HeroIntro.jsx                 히어로 조준경 인트로 (들어올 때 한 번 재생, 재생 중 스크롤 막음)
│     ├─ 📄 ScrollShowcase.jsx            기능 소개 스크롤 애니메이션 (카드 → 추천·플래너·합격수기)  CF-00-02
│     └─ 📄 ShowcaseDemos.jsx             기능 소개 안의 추천·플래너·합격수기 미리보기 그림
├─ 📁 Auth/ [유다연]                       VIEW-02~04
│  ├─ 📄 RegisterPage.jsx                 /register  ① 이메일·인증·비밀번호 → ② 이름·닉네임 → ③ 학력(없으면 비활성)·보유 자격증(선택)  AUTH-01
│  ├─ 📄 LoginPage.jsx                    /login                                        AUTH-02
│  └─ 📄 PasswordResetPage.jsx            /password-reset                               AUTH-05
├─ 📁 Recommend/ [이은아]                  VIEW-05  /recommend
│  ├─ 📄 RecommendPage.jsx                조건 바·추천 캐러셀(최대 5개)·트렌드 1~3위(자격구분 전환)·합격수기 최신순, 새로고침 시 전공 맞춤  CF-01-01~12
│  └─ 📁 components/
│     ├─ 📄 ConditionBar.jsx              현재 선택 조건 바(회원정보 표시 + 조건 선택)       CF-01-09
│     ├─ 📄 RecommendCarousel.jsx         추천 카드 캐러셀(최대 5개, 후보가 적으면 그 수만큼, 1개면 화살표 숨김)  CF-01-05
│     ├─ 📄 RecommendCard.jsx             카드 (찜·상세·AI 플래너 버튼)                    CF-01-10·11
│     ├─ 📄 PassStoryPreview.jsx          합격수기 최신순 3개 미리보기                      CF-01-12
│     └─ 📄 ScoreReason.jsx               추천 근거·항목별 점수                            CF-01-08
├─ 📁 QualificationDetail/ [이은아]        VIEW-06  /qualifications · /qualifications/:jmcd
│  ├─ 📄 QualificationDetailPage.jsx      검색 첫 화면 / 선택 자격증 상세                  CF-02-01~06·08~10
│  └─ 📁 components/
│     ├─ 📄 QualificationSearchModal.jsx  종목명 검색 팝업·자격구분·등급 필터·더 보기         CF-02-09
│     ├─ 📄 QualificationBrowser.jsx      자격구분 → 직무분야 → 분류 → 종목 탐색 (없는 값은 기타)  CF-02-09
│     ├─ 📄 QualificationInfo.jsx         기본정보·자격증 소개(한 줄 소개·개요·수행직무)·시험과목  CF-02-01~02
│     ├─ 📄 EligibilityInfo.jsx           수수료·응시자격 요약·조건 목록                    CF-02-03
│     ├─ 📄 PassRateChart.jsx             연도 선택 막대 차트(접수자·응시자·합격자)·합격률   CF-02-05
│     ├─ 📄 PassRateTrendChart.jsx        단계별 합격률 추이 꺾은선 차트                    CF-02-05
│     ├─ 📄 PassRateTable.jsx             연도별 상세·종목별 검정현황 표                     CF-02-06
│     └─ 📄 ExamScheduleTable.jsx         회차·단계별 일정(정기·빈자리 접수)·상태·상시 안내  CF-02-10
├─ 📁 Planner/ [박준성]                    VIEW-07  /planner
│  ├─ 📄 PlannerPage.jsx                  상단 바(드롭다운·시험일·D-Day)·메모·타임라인·사이드바(작은 캘린더·그날의 일정), 불러오는 동안 스켈레톤  CF-04-01~19
│  ├─ 📄 leaveGuardContext.js             수정 중 나가기 안내 연결 (useLeaveGuard · useConfirmLeave)   CF-04-14·17
│  ├─ 📄 personalLanes.js                 개인 일정 층 나누기(겹치면 위층, 최대 5층)·같은 날 겹친 수 검사   CF-04-16·18
│  ├─ 📄 plannerColors.js                 일정 색 8가지(앞 6색은 AI 자동 색과 같음)·일정바 70% 투명도·개인 일정 층별 색   CF-04-10·14·18
│  ├─ 📄 plannerDate.js                   날짜 계산 (7일 보기·일요일 시작, AI 플래너도 사용)            CF-04-03·19
│  └─ 📁 components/
│     ├─ 📄 TargetExamDropdown.jsx        목표 자격증 선택·추가·삭제 (고르면 시험일·D-Day·메모만 바뀜)  CF-04-04·09·11
│     ├─ 📄 DdayBadge.jsx                 시험일·D-Day 표시                                CF-04-05·06
│     ├─ 📄 MemoPanel.jsx                 자격증별 메모 (항상 펼침, 500자·30줄 초과 입력 차단, 완료 시 저장·알림(자동 저장 없음), 취소 확인, 보기 중 삭제, 서식 단축키 맥 ⌘·윈도우 Ctrl, 줄 맨 앞 "- "·"1. " 자동 목록, 버튼 말풍선)  CF-04-01·08·17
│     ├─ 📄 Timeline.jsx                  타임라인 (맨 위 개인 일정 한 줄(겹치면 최대 5층으로 쌓음) + 목표 자격증마다 한 줄, 이름 칸 누르면 그 자격증 선택 + 첫 일정바 시작일로 이동, 시험일 '시험' 표시, 끌기·스크롤한 자리에 멈춤, ‹ › 7일 이동, 불러온 개인 일정 색을 플래너 화면에 전달)  CF-04-03·13·19
│     ├─ 📄 TimelineBar.jsx               일정바·세부 일정 ◆·말풍선 (당일 일정은 ◆만, 자격증 줄은 바 위에 이름 10자까지)     CF-04-13·15
│     ├─ 📄 ScheduleModal.jsx             일정 관리 창 (목표 자격증 추가·자격증 일정·개인 일정, 시험일 변경·색·기간 겹침 검사, 개인 일정은 같은 날 5개까지 겹침 허용, 날짜 자동 채움·기간 줄이면 삭제 확인·나가기 안내)  CF-04-07·09·10·14·15·16·18
│     ├─ 📄 PlannerLeaveGuard.jsx         플래너 나가기 안내 (메모·일정 관리 창 수정 중 메뉴 이동·뒤로가기·자격증 변경·새로고침, 공통 팝업)  CF-04-14·17
│     ├─ 📄 ExamRoundPicker.jsx           시험 회차·시험일 선택 (남은 회차만, 공통 드롭박스)  CF-03-03, CF-04-09·10
│     ├─ 📄 PlannerIcons.jsx              수정(연필)·삭제(휴지통)·완료(체크) 선 아이콘     CF-04-11·14·15
│     ├─ 📄 Milestone.jsx                 사용 안 함 (빈 파일, 세부 일정 ◆는 TimelineBar)
│     ├─ 📄 PersonalScheduleModal.jsx     사용 안 함 (빈 파일, 개인 일정은 ScheduleModal)
│     ├─ 📄 TargetExamSearchModal.jsx     사용 안 함 (빈 파일, 목표 자격증 추가는 ScheduleModal)
│     └─ 📄 MemoModal.jsx                 사용 안 함 (빈 파일, 메모는 MemoPanel)
├─ 📁 AiPlanner/ [박준성]                  VIEW-08  /ai-planner?jmcd=
│  ├─ 📄 AiPlannerPage.jsx                설문 7항목(한 화면)·진입 검사·다시 만들기 확인·로딩(단계 안내)·저장 후 이동, 직접 플래너 생성하기, 나가기 버튼·작성 중 나가기 안내, 진입 검사 동안 설문 전체·회차 불러오는 동안 스켈레톤  CF-06-01~05
│  └─ 📁 components/
│     ├─ 📄 SurveyStep.jsx                설문 한 항목 (7항목 공통 틀)                     CF-06-02
│     └─ 📄 AiPlannerSkeleton.jsx         설문 화면 전체 스켈레톤 (제목·1~7번·생성 버튼)    CF-06-01
├─ 📁 PassStory/ [최기완]                  VIEW-09~10
│  ├─ 📄 PassStoryListPage.jsx            /pass-stories?mine=&q=&page=  등급 대시보드·목록·자격증 이름 검색·내 글  CF-05-01~04·11·12
│  ├─ 📄 PassStoryDetailPage.jsx          /pass-stories/:id  상세·옆 목록(보던 목록 유지)·신고(타인 공개 글)·수정·삭제  CF-05-05·08·09
│  ├─ 📄 PassStoryFormPage.jsx            /pass-stories/new · /:id/edit  자격증별 1개(중복이면 안내)  CF-05-06·07
│  └─ 📁 components/
│     ├─ 📄 RankDashboard.jsx             등급 대시보드                                    CF-05-04
│     ├─ 📄 RankUpModal.jsx               승급 팝업                                        CF-05-12
│     ├─ 📄 DeleteModal.jsx               삭제 확인 팝업                                   CF-05-08
│     └─ 📄 ReportModal.jsx               신고 팝업                                        CF-05-09
├─ 📁 MyPage/ [최기완]                     VIEW-11  /mypage?tab=
│  ├─ 📄 MyPage.jsx                       왼쪽 메뉴(회원정보·자격증·활동·계정 관리)·닉네임·이메일, 경로 표시, `?tab=` 전환
│  └─ 📁 components/
│     ├─ 📄 ProfileTab.jsx                회원정보 조회·수정(학력·보유 자격증, 직무·관심 없음)  AUTH-03
│     ├─ 📄 PasswordTab.jsx               비밀번호 변경 (이메일 인증 + 현재 비밀번호)       AUTH-06
│     ├─ 📄 FavoriteTab.jsx               관심 자격증·AI 플래너 만들기                      CF-03-02·09
│     ├─ 📄 MyPostTab.jsx                 내 작성글: 공개 중인 글 · 숨김 처리된 글(숨김·재검토 대기) 전환, 숨김 안내  CF-05-03·10
│     ├─ 📄 MyReportTab.jsx               신고내역: 숨김 확정 횟수·제재 기준, 숨김 확정 · 검토 중(숨김) 목록  CF-05-13
│     └─ 📄 WithdrawTab.jsx               탈퇴·철회                                         AUTH-04
├─ 📁 Support/ [황정규]                    VIEW-12~13  /support?menu=
│  ├─ 📄 SupportPage.jsx                  왼쪽 메뉴 틀                                      CS-01
│  ├─ 📄 supportShared.js                 고객센터 공통 문구·날짜·번호·페이지 값 도우미
│  ├─ 📄 faqData.js                       FAQ 질문·답변 (화면 고정 문구, 서버 저장 없음)    CS-03
│  ├─ 📁 assets/                          고객센터 아이콘 (svg)
│  └─ 📁 components/
│     ├─ 📄 SupportParts.jsx              경로 표시·제목 영역 (고객센터 화면 공용)
│     ├─ 📄 NoticeSection.jsx             공지 목록·상세                                    CS-02
│     ├─ 📄 FaqSection.jsx                질문·답변 펼치기                                  CS-03
│     ├─ 📄 InquiryFormSection.jsx        1:1 문의 (회원)                                   CS-04
│     └─ 📄 MyInquirySection.jsx          나의 문의 내역·상세 (회원)                        CS-05
└─ 📁 Admin/ [황정규]                      VIEW-14~19  /admin/**  (관리자 화면 CSS는 구현 전)
   ├─ 📄 AdminLayout.jsx                  관리자 전용 레이아웃: 왼쪽 메뉴 · 사이트로 이동 · 로그아웃
   ├─ 📄 AdminDashboardPage.jsx           VIEW-14  건수 카드 5개                          ADMIN-10
   ├─ 📄 AdminUserPage.jsx                VIEW-15  목록·상세·정정·정지                    ADMIN-02·07
   ├─ 📄 AdminNoticePage.jsx              VIEW-16  목록·등록·수정·삭제                    ADMIN-03
   ├─ 📄 AdminInquiryPage.jsx             VIEW-17  목록·상세·답변 (유형 필터는 구현 전)    ADMIN-04
   ├─ 📄 AdminReportPage.jsx              VIEW-18  신고 검토·재검토 (수정 전·후 비교는 구현 전)  ADMIN-05·06
   ├─ 📄 AdminPassStoryPage.jsx           VIEW-19  목록·상세                              ADMIN-11
   ├─ 📄 adminShared.js                   관리자 화면 공통 값·도우미
   └─ 📁 components/
      ├─ 📄 NoticeEditor.jsx              공지 본문 서식 버튼 (굵게·기울임·밑줄·목록)     ADMIN-03
      └─ 📄 StoryDetail.jsx               글 상세 (숨김·삭제 글 본문 포함, 신고·전체 글 공용)  ADMIN-05·11
```

### 4. 여러 화면이 같이 쓰는 컴포넌트 (components)

두 화면 이상에서 쓰는 컴포넌트만 둡니다.

```
📁 src/components/
├─ 📁 common/                          [컴포넌트마다 담당]  → 1번 트리 참고
├─ 📁 qualification/ [이은아]
│  └─ 📄 TrendList.jsx                    주목받는 자격증 (메인 · 추천 1~3위)  CF-02-08
├─ 📁 planner/ [박준성]
│  ├─ 📄 TodaySchedulePanel.jsx           사용 안 함 (메인 사이드바 제거, CF-00-04 삭제)
│  ├─ 📄 MiniCalendar.jsx                 작은 캘린더 (플래너 사이드바, 오늘 버튼, 목표 자격증 시험일 색 테두리, 불러오는 동안 스켈레톤)  CF-04-03
│  ├─ 📄 DaySchedule.jsx                  그날의 일정 (GET /api/v1/planner/today, 자격증·개인 일정별, 일정바 제목 아래 세부 일정, 시험일 표시)  CF-04-03
│  └─ 📄 DailyQuote.jsx                   오늘의 사자성어 (GET /api/v1/daily-idiom, 한국시간 기준 공통)          CF-04-19
└─ 📁 passstory/ [최기완]
   ├─ 📄 PassStoryCard.jsx                카드 (저격왕 목록·상세 옆 목록 · 마이페이지 내 작성글)  CF-05-03·05
   ├─ 📄 RankBadge.jsx                    닉네임 옆 등급 아이콘 (저격왕 · 마이페이지 회원정보 · 추천 미리보기 · 관리자)  CF-05-04, CF-01-12
   ├─ 📄 HiddenNotice.jsx                 숨김 안내 (저격왕 상세·수정 · 마이페이지 내 작성글)  CF-05-10
   ├─ 📄 fetchStories.js                  목록·상세 옆 목록 공용 조회 (자격증 이름 → 종목코드 → `?jmcds=`)  CF-05-01·02
   ├─ 📄 labels.js                        등급·글 상태·신고 사유·신고 처리 상태·입력 항목 표시 이름 (저격왕 · 마이페이지 · 추천 · 관리자)
   └─ 📄 utils.js                         API 오류 문구 `errorMessage`, 본문 줄바꿈 ↔ HTML 변환 (오류 문구는 추천·자격증 상세·마이페이지에서도 사용)
```

## 🧩 다른 담당의 컴포넌트·API를 쓰는 곳

| 쓰는 화면 (담당) | 가져다 쓰는 것 (담당) | 기능 ID |
|---|---|---|
| Main (유다연) | `qualification/TrendList` (이은아) | CF-02-08 |
| Auth 회원가입 (유다연) | `optionApi` 대학교·전공·자격증 목록 (이은아), `common/SearchSelect` (이은아) | AUTH-01, CF-01-01·07 |
| Recommend (이은아) | `passstory/RankBadge`, `userApi` 회원정보, `favoriteApi` 찜, `passStoryApi` 미리보기 (최기완), `common/AlertModal` (유다연) | CF-01-05·10·12, CF-03-01·02 |
| Recommend · QualificationDetail · TrendList (이은아) | `passstory/utils`의 오류 문구 함수 (최기완), `common/Loading` (박준성) | CF-01-05, CF-02-01·08 |
| Planner (박준성) | `optionApi` 종목명 검색(`hooks/useOptions`) · `qualificationApi` 시험 회차 (이은아), `common/ConfirmModal` (유다연), `utils/date` | CF-03-03, CF-04-09·10·11 |
| AiPlanner (박준성) | `optionApi` 종목명 검색(`hooks/useOptions`) · `qualificationApi` 시험 회차·자격증명 (이은아), `common/ConfirmModal` (유다연) | CF-06-01·02 |
| PassStory (최기완) | `optionApi` 자격증 검색, `common/SearchSelect`·`EmptyState` (이은아), `common/AlertModal`·`ConfirmModal`·`FieldError` (유다연), `common/Loading` (박준성), `constants/report`·`utils/date` | CF-05-02·05·06·09 |
| MyPage (최기완) | `authApi` 비밀번호 변경, `common/EmailVerifyField`·`AlertModal`·`ConfirmModal`·`FieldError`, `utils/authRules` (유다연), `optionApi` 학력·자격증, `common/SearchSelect`·`EmptyState`, `Recommend/components/RecommendCard`의 `BookmarkIcon`·`recommend.css` (이은아), `common/Loading` (박준성), `constants/grades`·`utils/date`·`store/authStore` | AUTH-03·04·06, CF-03-09 |
| Support (황정규) | `common/Pagination` (최기완), `common/AlertModal`·`FieldError` (유다연), `common/EmptyState` (이은아), `common/Loading` (박준성), `constants/inquiry`·`utils/date` | CS-02·04·05 |
| Admin (황정규) | `passstory/RankBadge`·`labels` (최기완), `common/Pagination` (최기완), `common/ConfirmModal`·`AlertModal`·`FieldError` · `authApi` 로그아웃 (유다연), `common/EmptyState` (이은아), `common/Loading` (박준성), `supportApi` 공지 목록·상세, `constants/inquiry`·`grades`·`utils/date` | ADMIN-02~07·10·11 |

## 🧭 화면 경로

| 경로 | 화면 | 접근 | 담당 |
|---|---|---|---|
| `/` | VIEW-01 초기 메인 (로그인 전·후) | 전체 | 유다연 |
| `/register` · `/login` · `/password-reset` | VIEW-02 · 03 · 04 | 비회원 | 유다연 |
| `/recommend` | VIEW-05 자격증 추천 | 회원 | 이은아 |
| `/qualifications` · `/qualifications/:jmcd` | VIEW-06 상세 첫 화면 · 특정 자격증 상세 | 회원 | 이은아 |
| `/planner` | VIEW-07 플래너 다이어리 | 회원 | 박준성 |
| `/ai-planner?jmcd=` | VIEW-08 AI 플래너 설문 | 회원 | 박준성 |
| `/pass-stories` · `/pass-stories/:id` · `/pass-stories/new` · `/pass-stories/:id/edit` | VIEW-09 · 10 | 회원 | 최기완 |
| `/mypage?tab=profile·password·favorites·posts·reports·withdraw` | VIEW-11 마이페이지 탭 6개 | 회원 | 최기완 |
| `/support?menu=notices·faq` · `/support?menu=inquiry·my-inquiries` (목록 페이지는 `&page=`, 상세는 `&id=`, FAQ 펼칠 질문은 `&faq=`) | VIEW-12 · 13 | 회원 | 황정규 |
| `/admin` · `/admin/users?keyword=&status=&page=&id=` · `/admin/notices?page=&mode=new·edit&id=` · `/admin/inquiries?status=&user_id=&page=` · `/admin/reports?status=&page=` · `/admin/pass-stories?nickname=&status=&page=&id=` (`page`는 0부터, 상세는 `&id=`) | VIEW-14~19 | 관리자 | 황정규 |

## 🔀 화면 이동 (전체)

바꾸면 [플로우차트](../docs/FLOWCHART.md)도 같이 고칩니다.

| 화면 | 누르는 곳 | 가는 곳 | 기능 ID |
|---|---|---|---|
| 공통 헤더 | 로고 | `/` | CF-00-01 |
| 공통 헤더 | 자격증 상세 · 자격증 추천 · 플래너 다이어리 · 저격왕 | `/qualifications` · `/recommend` · `/planner` · `/pass-stories` | CF-00-01 |
| 공통 헤더 | 로그인 · 회원가입 (비회원) | `/login` · `/register` | CF-00-01 |
| 공통 헤더 | 마이페이지 (회원) | `/mypage` | CF-00-01 |
| 공통 헤더 | 로그아웃 → 확인 팝업 | `/` | CF-00-01, AUTH-02 |
| 공통 헤더 | 관리자 버튼 (ADMIN) | `/admin` (헤더 마이페이지 옆, ADMIN만 보임) | ADMIN-10 |
| 공통 | 비회원이 회원 전용 메뉴·버튼·URL | 로그인 필요 팝업 → 로그인하러 가기 `/login` · 취소하기 제자리 | CF-00-03 |
| 공통 푸터 | 고객센터 바로가기 · 1:1 문의하기 | `/support` · `/support?menu=inquiry` (비회원은 로그인 필요 팝업) | CF-00-02, CS-04 |
| VIEW-01 | 기능 소개 애니메이션 카드 (맞춤 자격증 추천 · 플래너 다이어리 · 합격수기) | `/recommend` · `/planner` · `/pass-stories` | CF-00-02 |
| VIEW-01 | 인기 자격증 카드 · 전체 자격증 보기 | `/qualifications/:jmcd` · `/qualifications` | CF-02-08 |
| VIEW-02 | 회원가입 완료 팝업 로그인하러 가기 | `/login` | AUTH-01 |
| VIEW-03 | 비밀번호 재설정 | `/password-reset` | AUTH-05 |
| VIEW-03 | 로그인 성공 | 들어오려던 화면(`location.state.from`), 없으면 `/` | AUTH-02 |
| VIEW-04 | 비밀번호 변경 완료 팝업 로그인하러 가기 | `/login` | AUTH-05 |
| VIEW-05 | 카드 자격증 상세보기 | `/qualifications/:jmcd` | CF-01-06 |
| VIEW-05 | 카드 찜하기 (책갈피) | 이동 없음, 찜 등록·해제 → 마이페이지 관심 자격증 | CF-03-01·02 |
| VIEW-05 | 카드 AI 플래너 생성하기 | `/ai-planner?jmcd=` | CF-01-11 |
| VIEW-05 | 트렌드 국가기술자격 · 국가전문자격 | 이동 없음, 순위만 바뀜 | CF-01-12, CF-02-08 |
| VIEW-05 | 트렌드 카드 · 전체 자격증 보기 | `/qualifications/:jmcd` · `/qualifications` | CF-01-12, CF-02-08 |
| VIEW-05 | 합격수기 카드 · 합격수기 보러 가기 | `/pass-stories/:id` · `/pass-stories` | CF-01-12 |
| VIEW-05 | 페이지를 나갔다 오기 · 새로고침 | 같은 화면, 전공 맞춤 추천으로 처음부터 (고른 조건 저장 안 함) | CF-01-05 |
| VIEW-05 | 학교 정보 없는 회원 진입 | 같은 화면, 관심 분야·희망 직무 선택 안내 + 조건 검색창 펼침 | CF-01-05 |
| VIEW-05 | 전공 맞춤 결과 0개 (학과 연결 자격 없음) | 같은 화면, 관심 분야·희망 직무로 찾아보기 안내 + 조건 검색창 펼침 | CF-01-05 |
| VIEW-05 | 조건 선택 결과 0개 | 같은 화면, 조건 변경 안내 (고른 조건 유지) | CF-01-05, CF-01-09 |
| VIEW-06 | 검색하기 → 결과 팝업에서 선택 · 탐색 목록 종목 선택 | 같은 화면 아래 상세 (`/qualifications/:jmcd`) | CF-02-09 |
| VIEW-06 | Q-Net 응시자격 자가진단 확인 | Q-Net (새 창) | CF-02-03 |
| VIEW-07 | 목표 자격증 추가 (드롭다운 · 타임라인 빈 줄 +) · 자격증 줄 연필 · 개인 일정 연필 | 같은 화면 팝업 (메모는 팝업 없이 화면에서 바로 수정) | CF-04-01·07·09·10·14·17·18 |
| VIEW-07 | 목표 자격증 휴지통 (드롭다운 · 자격증 줄) | 확인 팝업 → 일정·메모 같이 삭제 | CF-04-11 |
| VIEW-07 | AI 플래너 생성하기 | `/ai-planner?jmcd=` (고른 목표 자격증) | CF-06-01 |
| VIEW-08 | 목표 자격증 5개가 다 찬 상태에서 새 자격증으로 생성 | 같은 화면, 안내 문구 (생성 안 함) | CF-06-01 |
| VIEW-08 | 이미 목표인 자격증으로 생성 | 확인 팝업 (그 자격증 일정 전체 교체) → 생성 | CF-06-05 |
| VIEW-08 | 직접 플래너 생성하기 | `/planner` (고른 자격증을 목표에 추가·선택, 시험일 미정) | CF-04-09 |
| VIEW-08 | 설문 중 나가기 | 이전 화면 (입력 내용 저장 안 함, 나가기 확인 팝업은 구현 전) | CF-06-02 |
| VIEW-08 | 플랜 저장 완료 | `/planner` (만든 자격증 선택) | CF-06-05 |
| VIEW-09 | 카드 | `/pass-stories/:id` | CF-05-05 |
| VIEW-09 | 글쓰기 | `/pass-stories/new` (목록 오른쪽 위 버튼) | CF-05-06 |
| VIEW-09 | 전체보기 · 내가 쓴 글 보기 | 같은 화면 목록 전환 | CF-05-03 |
| VIEW-09 | 등록 후 등급이 오르면 | 승급 팝업 → 확인 | CF-05-12 |
| VIEW-10 | 상세 수정 (본인, 공개 글·숨김 확정 글만) · 삭제 (본인) | `/pass-stories/:id/edit` · 삭제 확인 팝업 → `/pass-stories` | CF-05-07·08 |
| VIEW-10 | 상세 신고하기 (타인 공개 글만) | 신고 팝업 → 즉시 숨김 (이미 신고·숨김 글이면 안내 팝업) | CF-05-09 |
| VIEW-10 | 상세 옆 목록 카드 | 그 글 상세 (보던 목록의 검색·내 글·쪽 유지) | CF-05-05 |
| VIEW-10 | 목록으로 · 작성 취소 확인 | 보던 목록 `/pass-stories?mine=&q=&page=` · 이전 화면 | CF-05-05·06·07 |
| VIEW-10 | 등록 완료 (같은 자격증 글이 있으면 등록 안 되고 안내) | `/pass-stories` (승급이면 승급 팝업) | CF-05-06·12 |
| VIEW-10 | 수정 완료 | 그 글 상세 `/pass-stories/:id` | CF-05-07 |
| VIEW-11 | 회원정보 보유 자격증 | `/qualifications/:jmcd` | AUTH-03 |
| VIEW-11 | 관심 자격증 상세보기 · AI 플래너 만들기 | `/qualifications/:jmcd` · `/ai-planner?jmcd=` | CF-03-09 |
| VIEW-11 | 왼쪽 메뉴 | 같은 화면 탭 전환 (`/mypage?tab=`) | AUTH-03 |
| VIEW-11 | 내 작성글 공개 중인 글 · 숨김 처리된 글 | 같은 화면 목록 전환 (1쪽부터) | CF-05-03·10 |
| VIEW-11 | 내 작성글 카드 · 글이 없을 때 합격수기 쓰러 가기 | `/pass-stories/:id` (숨김 확정 글은 상세에서 수정) · `/pass-stories/new` | CF-05-03·10 |
| VIEW-11 | 신고내역 자격증 이름 | `/pass-stories/:id` | CF-05-13 |
| VIEW-11 | 관심 자격증이 없을 때 자격증 추천 받으러 가기 | `/recommend` | CF-03-09 |
| VIEW-11 | 회원정보 수정 저장 · 탈퇴 철회 | 같은 화면 + 완료 안내 | AUTH-03·04 |
| VIEW-11 | 비밀번호 변경 완료 팝업 | 로그아웃 → `/login` (모든 기기 로그인 해제) | AUTH-06 |
| VIEW-11 | 회원 탈퇴 완료 팝업 | 로그아웃 → `/` | AUTH-04 |
| VIEW-12 | 왼쪽 메뉴 공지사항 · FAQ · 1:1 문의하기 · 나의 문의 내역 | 같은 화면 내용 전환 (문의 메뉴는 비회원이면 로그인 필요 팝업) | CS-01 |
| VIEW-12 | 공지 제목 · FAQ 질문 | 공지 상세(`?menu=notices&id=`) · 답변 펼침 | CS-02·03 |
| VIEW-12 | 공지 상세 목록으로 | 공지 목록 (보던 페이지 번호 유지, 브라우저 뒤로가기 아님) | CS-02 |
| VIEW-13 | 문의 접수 | 고객센터 공지사항 `/support?menu=notices` | CS-04 |
| VIEW-13 | 문의 제목 · 목록으로 | 문의 상세(`?menu=my-inquiries&id=`) · 나의 문의 목록 (보던 페이지 번호 유지, 브라우저 뒤로가기 아님) | CS-05 |
| VIEW-14 | 공지 · 미답변 문의 · 미처리 신고 · 전체 회원 카드 | `/admin/notices` · `/admin/inquiries` · `/admin/reports` · `/admin/users` | ADMIN-10 |
| VIEW-14 | 등록 자격증 카드 | 이동 없음 (숫자만 표시) | ADMIN-10 |
| VIEW-15 | 회원 상세 작성 글 조회 · 1:1 문의 조회 | `/admin/pass-stories?nickname=` · `/admin/inquiries?user_id=` | ADMIN-02 |
| VIEW-15 | 회원 이메일 | 같은 화면 회원 상세 (`?id=`, 목록 검색 조건·페이지 유지) | ADMIN-02 |
| VIEW-15 | 정지 · 해제 · 정보 정정 저장 | 같은 화면 확인 팝업 → 완료 안내 → 같은 회원 상세 | ADMIN-02·07 |
| VIEW-16 | 공지 등록 · 수정 | 같은 화면 작성 폼 (`?mode=new` · `?mode=edit&id=`) | ADMIN-03 |
| VIEW-16 | 공지 등록 · 수정 · 삭제 완료 | 완료 안내 → 공지 관리 목록 (등록은 첫 페이지, 수정·삭제는 보던 페이지) | ADMIN-03 |
| VIEW-17 | 문의 제목 | 같은 화면 목록 아래 문의 상세 (본문 · 등록된 답변, 대기 중이면 답변 작성) | ADMIN-04 |
| VIEW-17 | 답변 저장 | 완료 안내 → 문의 목록 새로 불러옴 (답변완료) | ADMIN-04 |
| VIEW-18 | 신고 목록 · 재검토 대기 글의 글 번호 | 같은 화면 상세 (숨김·삭제 글 본문 포함, 목록으로 버튼) | ADMIN-05·06 |
| VIEW-18 | 신고 상세 숨김 확정 · 기각 / 재검토 숨김 기각 · 숨김 유지 | 사유 입력 팝업 → 완료 안내 → 신고 목록 (보던 탭·페이지 유지) | ADMIN-05·06 |
| VIEW-19 | 글 번호 | 같은 화면 상세 (`?id=`, 숨김·삭제 글 본문 포함, 일반 상세 페이지로 이동 안 함). 재검토 대기 글은 신고 관리로 이동 링크 | ADMIN-11 |

## 뼈대 사용법

* 실행: Node 24 → `npm install` → `npm run dev` (http://localhost:5173, `/api`는 백엔드 8080으로 전달)
* PR 올리기 전: `npm run format`으로 코드 모양을 맞추고 `npm run lint`가 오류 없이 끝나는지 확인합니다 (PR에서 자동 검사)
* API는 `src/api/○○Api.js`의 함수를 부릅니다. 요청·응답 JSON 이름은 snake_case(`university_id`)입니다
* 토큰 첨부·재발급, 401이면 로그인 필요 팝업은 `api/client.js`가 처리합니다. 화면에서 따로 처리하지 않습니다
* 로그인 회원 정보는 `useAuth()` (`user`, `isLoggedIn`, `isAdmin`)로 읽습니다
* 회원 전용 경로는 `router/index.jsx`의 `ProtectedRoute` 아래, 관리자 경로는 `AdminRoute` 아래에 둡니다

## 이름 규칙

| 대상 | 규칙 | 예시 |
|---|---|---|
| 화면 폴더 | 대문자로 시작 | `Recommend/`, `PassStory/` |
| 화면 파일 | `~Page.jsx` | `RecommendPage.jsx` |
| 컴포넌트 파일 | 대문자로 시작, 역할이 보이게 | `PassRateChart.jsx` |
| 컴포넌트 위치 | 한 화면 전용은 `pages/화면/components/`, 두 화면 이상이면 `components/담당영역/`, 디자인 공통은 `components/common/` | `pages/Recommend/components/RecommendCard.jsx` |
| import 경로 | `@/`로 시작 (`../../` 대신) | `import TrendList from '@/components/qualification/TrendList'` |
| API 파일 | 소문자로 시작, `~Api.js` | `qualificationApi.js` |
| 훅 | `use`로 시작 | `useAuth.js` |
| 경로 | 소문자, 단어 사이 `-` | `/pass-stories`, `/ai-planner` |

## 지켜 주세요

* 다른 기능의 화면·컴포넌트을 고치지 않습니다. 공통 컴포넌트이 필요하면 `components/common/`에 새로 만들고 PR에 적어 주세요
* 내 화면 전용 컴포넌트을 다른 화면에서도 쓰게 되면 `components/담당영역/`으로 옮기고 PR에 적어 주세요
* 폴더마다 `index.js`로 다시 내보내기(re-export)는 하지 않습니다 (순환 참조·빌드 속도 문제)
* 백엔드 주소 같은 설정은 `.env`에 두고, 공유할 예시는 `.env.example`로 올립니다
