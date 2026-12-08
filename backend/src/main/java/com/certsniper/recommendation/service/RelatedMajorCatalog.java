package com.certsniper.recommendation.service;

import static java.util.Map.entry;

import com.certsniper.global.util.LoadOnce;
import com.certsniper.qualification.entity.Qualification;
import com.certsniper.university.entity.Major;
import com.certsniper.university.service.UniversityCatalog;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.TreeSet;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.springframework.stereotype.Component;

/**
 * 학부·계열 단계 추천 후보. 같은 학부 다른 학과, 이름에 같은 계열 단어가 들어간 학과의 학과 자체 연결을 모으고,
 * 학과 계열에 맞는 직무분야인지 가린다.
 * 학과 이름·연결은 서비스 중 바뀌지 않아 단어별 학과 목록을 처음 조회할 때 한 번만 만든다.
 */
@Component
class RelatedMajorCatalog {

    private static final String H = "인문사회계열";
    private static final String N = "자연과학계열";
    private static final String E = "공학계열";
    private static final String M = "의약계열";
    private static final String A = "예체능계열";

    /**
     * 학과 계열(대학알리미 대계열) 단어 → 계열. 이름에 들어간 단어들의 계열을 모두 합치고,
     * 단어 하나가 두 계열에 걸칠 수 있다.
     * 예: 지리교육과 = 교육·지리 → 인문사회계열, 컴퓨터교육과 = 교육·컴퓨터 → 인문사회·공학계열
     */
    static final Map<String, List<String>> FIELD_KEYWORDS = Map.ofEntries(
            entry("교육", List.of(H)), entry("AI", List.of(E)), entry("IT", List.of(E)),
            entry("인공지능", List.of(E)), entry("데이터", List.of(E, N)), entry("컴퓨터", List.of(E)),
            entry("소프트웨어", List.of(E)), entry("정보보호", List.of(E)), entry("보안", List.of(E)),
            entry("정보통신", List.of(E)), entry("통신", List.of(E)), entry("전자", List.of(E)),
            entry("전기", List.of(E)), entry("반도체", List.of(E)), entry("디스플레이", List.of(E)),
            entry("로봇", List.of(E)), entry("기계", List.of(E)), entry("자동차", List.of(E)),
            entry("항공", List.of(E)), entry("항공서비스", List.of(H)), entry("조선", List.of(E)), entry("해양", List.of(E, N)),
            entry("수산", List.of(N)), entry("건축", List.of(E)), entry("토목", List.of(E)),
            entry("건설", List.of(E)), entry("도시", List.of(E)), entry("교통", List.of(E)),
            entry("부동산", List.of(H)), entry("환경", List.of(E, N)), entry("에너지", List.of(E)),
            entry("원자력", List.of(E)), entry("화학", List.of(N, E)), entry("화공", List.of(E)),
            entry("신소재", List.of(E)), entry("금속", List.of(E)), entry("고분자", List.of(E)),
            entry("섬유", List.of(E, N)), entry("생명", List.of(N)), entry("바이오", List.of(N, E)),
            entry("생물", List.of(N)), entry("미생물", List.of(N)), entry("식품", List.of(N)),
            entry("영양", List.of(N)), entry("조리", List.of(N)), entry("외식", List.of(N)),
            entry("제과", List.of(N)), entry("농업", List.of(N)), entry("원예", List.of(N)),
            entry("산림", List.of(N)), entry("조경", List.of(E, N)), entry("동물", List.of(N)),
            entry("축산", List.of(N)), entry("보건", List.of(M)), entry("의료", List.of(M)),
            entry("방사선", List.of(M)), entry("물리치료", List.of(M)), entry("재활", List.of(M)),
            entry("안경", List.of(M, E)), entry("광학", List.of(E)), entry("약학", List.of(M)), entry("뷰티", List.of(A, N)),
            entry("미용", List.of(A, N)), entry("피부", List.of(A, N)), entry("헤어", List.of(A, N)),
            entry("메이크업", List.of(A, N)), entry("패션", List.of(N, A)), entry("의류", List.of(N)),
            entry("디자인", List.of(A)), entry("실내", List.of(A, E)),
            entry("인테리어", List.of(A, E)), entry("공간", List.of(A, E)), entry("미술", List.of(A)), entry("공예", List.of(A)),
            entry("사진", List.of(A)), entry("영상", List.of(A)), entry("방송", List.of(H, A)),
            entry("미디어", List.of(H, A)), entry("게임", List.of(A, E)), entry("애니메이션", List.of(A)),
            entry("콘텐츠", List.of(A)), entry("음향", List.of(A)), entry("체육", List.of(A)),
            entry("스포츠", List.of(A)), entry("레저", List.of(A)), entry("경호", List.of(H)),
            entry("경찰", List.of(H)), entry("소방", List.of(E)), entry("안전", List.of(E)),
            entry("법학", List.of(H)), entry("행정", List.of(H)), entry("세무", List.of(H)),
            entry("회계", List.of(H)), entry("금융", List.of(H)), entry("경영", List.of(H)),
            entry("경제", List.of(H)), entry("무역", List.of(H)), entry("통상", List.of(H)),
            entry("물류", List.of(H)), entry("유통", List.of(H)), entry("마케팅", List.of(H)),
            entry("관광", List.of(H)), entry("호텔", List.of(H)), entry("비서", List.of(H)),
            entry("사회복지", List.of(H)), entry("복지", List.of(H)), entry("아동", List.of(H)),
            entry("유아", List.of(H)), entry("청소년", List.of(H)), entry("상담", List.of(H)),
            entry("심리", List.of(H)), entry("문헌정보", List.of(H)), entry("문화재", List.of(H, A)),
            entry("한국어", List.of(H)), entry("통계", List.of(N, H)), entry("지리", List.of(H)),
            entry("지질", List.of(N)), entry("기상", List.of(N)), entry("전지", List.of(E)),
            entry("공학", List.of(E)), entry("공과", List.of(E)), entry("ICT", List.of(E)),
            entry("메카트로닉스", List.of(E)), entry("모빌리티", List.of(E)), entry("재료", List.of(E)),
            entry("설비", List.of(E)), entry("자동화", List.of(E)), entry("의공", List.of(M, E)),
            entry("제약", List.of(M, E)), entry("화장품", List.of(N, E)), entry("스마트팜", List.of(N, E)),
            entry("핀테크", List.of(E, H)), entry("수학", List.of(N)), entry("물리", List.of(N, E)),
            entry("천문", List.of(N)), entry("자연과학", List.of(N)), entry("기초과학", List.of(N)),
            entry("식물", List.of(N)), entry("간호", List.of(M)), entry("치위생", List.of(M)),
            entry("치기공", List.of(M)), entry("응급구조", List.of(M)), entry("작업치료", List.of(M)),
            entry("임상병리", List.of(M)), entry("언어치료", List.of(M)), entry("의학", List.of(M)),
            entry("의예", List.of(M)), entry("치의", List.of(M)), entry("한의", List.of(M)),
            entry("수의", List.of(M)), entry("인문", List.of(H)), entry("어문", List.of(H)),
            entry("언어", List.of(H)), entry("외국어", List.of(H)), entry("영어", List.of(H)),
            entry("영어회화", List.of(H)), entry("영문", List.of(H)), entry("영미", List.of(H)),
            entry("국어", List.of(H)), entry("국문", List.of(H)), entry("한문", List.of(H)),
            entry("중어", List.of(H)), entry("중문", List.of(H)), entry("중국", List.of(H)),
            entry("일어", List.of(H)), entry("일문", List.of(H)), entry("일본", List.of(H)),
            entry("독어", List.of(H)), entry("독문", List.of(H)), entry("불어", List.of(H)),
            entry("불문", List.of(H)), entry("프랑스", List.of(H)), entry("노어", List.of(H)),
            entry("러시아", List.of(H)), entry("스페인", List.of(H)), entry("문예창작", List.of(H)),
            entry("사학", List.of(H, A)), entry("역사", List.of(H, A)), entry("국사", List.of(H, A)),
            entry("철학", List.of(H)), entry("정치", List.of(H)), entry("외교", List.of(H)),
            entry("국제", List.of(H)), entry("사회학", List.of(H)), entry("사회과학", List.of(H)),
            entry("인류", List.of(H, A)), entry("한국학", List.of(H, A)), entry("신학", List.of(H)),
            entry("기독교", List.of(H)), entry("불교", List.of(H)), entry("종교", List.of(H)),
            entry("군사", List.of(H)), entry("광고", List.of(H)), entry("홍보", List.of(H)),
            entry("언론", List.of(H, A)), entry("소비자", List.of(H)), entry("공공", List.of(H)),
            entry("경상", List.of(H)), entry("상경", List.of(H)), entry("비즈니스", List.of(H)),
            entry("음악", List.of(A)), entry("성악", List.of(A)), entry("작곡", List.of(A)),
            entry("피아노", List.of(A)), entry("관현악", List.of(A)), entry("기악", List.of(A)),
            entry("국악", List.of(A)), entry("무용", List.of(A)), entry("연극", List.of(A)),
            entry("연기", List.of(A)), entry("뮤지컬", List.of(A)), entry("공연", List.of(A)),
            entry("영화", List.of(A)), entry("회화", List.of(A)), entry("조소", List.of(A)),
            entry("서양화", List.of(A)), entry("동양화", List.of(A)), entry("한국화", List.of(A)),
            entry("조형", List.of(A)), entry("예술", List.of(A)), entry("웹툰", List.of(A)),
            entry("태권도", List.of(A)), entry("축구", List.of(A)), entry("골프", List.of(A)),
            entry("경기지도", List.of(A)), entry("운동", List.of(A)), entry("K-POP", List.of(A)),
            entry("드론", List.of(E)), entry("철도", List.of(E)), entry("헬리콥터", List.of(E)),
            entry("팩토리", List.of(E, H)), entry("제철", List.of(E)), entry("사물인터넷", List.of(E)),
            entry("정보과학", List.of(E)), entry("헬스케어", List.of(M, E)), entry("의과", List.of(M)),
            entry("수리과학", List.of(N)), entry("대기과학", List.of(N)), entry("생활과학", List.of(N)),
            entry("베이커리", List.of(N)), entry("카페", List.of(N)), entry("사범", List.of(H)),
            entry("법과", List.of(H)), entry("법정", List.of(H)), entry("안보", List.of(H)),
            entry("국방", List.of(H)), entry("독일", List.of(H)), entry("미국", List.of(H)),
            entry("유럽", List.of(H)), entry("아시아", List.of(H)), entry("문화유산", List.of(H, A)),
            entry("창업", List.of(H)), entry("컨설팅", List.of(H)), entry("커뮤니케이션", List.of(H, A)),
            entry("도예", List.of(A)), entry("댄스", List.of(A)), entry("무도", List.of(A, H)),
            entry("요가", List.of(A)), entry("과학수사", List.of(H)), entry("마사", List.of(N)));

    /** 계열 단어와 글자가 겹치는 다른 단어(문화학과의 '화학', 자유전공학과의 '공학') */
    private static final List<String> NAME_WORDS =
            Stream.concat(FIELD_KEYWORDS.keySet().stream(), Stream.of("문화", "전공")).toList();

    /** 계열별로 계열·같은 직무 분류 단계에 넣는 Q-Net 직무분야(대분류). "" = 직무분야 없는 국가전문자격 */
    private static final Map<String, Set<String>> GROUP_FIELDS = Map.of(
            H, Set.of("", "01", "02", "03", "04", "05", "07", "09", "10", "11", "12"),
            N, Set.of("04", "06", "12", "13", "15", "17", "18", "19", "22", "24", "26"),
            E, Set.of("01", "09", "14", "15", "16", "17", "18", "19", "20", "21", "23", "25", "26"),
            M, Set.of("06", "07"),
            A, Set.of("08", "12", "19", "21", "23"));

    /** 학부 단계: 같은 학부 학과 중 절반(1/2) 이상이 연결한 자격만 후보 */
    private static final int[] FACULTY_MIN_SHARE = {1, 2};
    /** 계열 단계: 이름 단어가 같은 학과 중 40%(2/5) 이상이 연결한 자격만 후보 */
    private static final int[] FIELD_MIN_SHARE = {2, 5};

    /** 연결된 학과 수 / 모은 학과 수 */
    record Shared(String jmcd, int majors, int of) {
        double ratio() {
            return (double) majors / of;
        }
    }

    private final UniversityCatalog universityCatalog;
    private final MajorLinkCatalog majorLinkCatalog;
    private final LoadOnce<Map<String, List<Long>>> keywordMajors;

    RelatedMajorCatalog(UniversityCatalog universityCatalog, MajorLinkCatalog majorLinkCatalog) {
        this.universityCatalog = universityCatalog;
        this.majorLinkCatalog = majorLinkCatalog;
        this.keywordMajors = new LoadOnce<>(() -> {
            Map<String, List<Long>> result = new LinkedHashMap<>();
            FIELD_KEYWORDS.keySet().forEach(k -> result.put(k, new ArrayList<>()));
            universityCatalog.majors().stream()
                    .filter(m -> !majorLinkCatalog.majorLinks(m.getId()).isEmpty())
                    .forEach(m -> keywords(m.getName()).forEach(k -> result.get(k).add(m.getId())));
            return result;
        });
    }

    /** 같은 학부 다른 학과의 공통 연결. 학부가 없으면 없음 */
    List<Shared> facultyLinks(Major major) {
        if (major.getCollegeId() == null) {
            return List.of();
        }
        List<Long> members = universityCatalog.majorsOfCollege(major.getCollegeId()).stream()
                .map(Major::getId)
                .filter(id -> !id.equals(major.getId()))
                .toList();
        return shared(members, FACULTY_MIN_SHARE);
    }

    /** 계열: 이름에 같은 계열 단어가 들어간 학과(exclude 제외)의 공통 연결 */
    List<Shared> fieldLinks(String name, Collection<Long> exclude) {
        Map<String, List<Long>> byKeyword = keywordMajors.get();
        Set<Long> pool = new TreeSet<>();
        keywords(name).forEach(k -> pool.addAll(byKeyword.get(k)));
        pool.removeAll(Set.copyOf(exclude));
        return shared(List.copyOf(pool), FIELD_MIN_SHARE);
    }

    /** 학과들의 학과 자체 연결 중 minShare(분자, 분모) 이상이 가진 자격 (연결 학과 많은 순 → 종목코드 순) */
    private List<Shared> shared(List<Long> majors, int[] minShare) {
        if (majors.isEmpty()) {
            return List.of();
        }
        Map<String, Integer> counts = new LinkedHashMap<>();
        majors.forEach(id -> majorLinkCatalog.majorLinks(id).forEach(link -> counts.merge(link.getJmcd(), 1, Integer::sum)));
        return counts.entrySet().stream()
                .filter(e -> e.getValue() * minShare[1] >= majors.size() * minShare[0])
                .map(e -> new Shared(e.getKey(), e.getValue(), majors.size()))
                .sorted(Comparator.comparingInt((Shared s) -> -s.majors()).thenComparing(Shared::jmcd))
                .toList();
    }

    /** 학과 계열: 이름에 들어간 계열 단어들의 계열을 합침. 단어가 없으면 빈 집합 */
    static Set<String> groups(String name) {
        return keywords(name).flatMap(k -> FIELD_KEYWORDS.get(k).stream()).collect(Collectors.toSet());
    }

    /** 계열에 맞는 직무분야 자격인지 (계열을 모르면 모두 맞음) */
    static boolean fits(Qualification q, Set<String> groups) {
        String field = Objects.requireNonNullElse(q.getObligfldcd(), "");
        return groups.isEmpty() || groups.stream().anyMatch(g -> GROUP_FIELDS.get(g).contains(field));
    }

    /**
     * 이름에 들어간 계열 단어. 앞에서부터 그 자리에서 가장 긴 단어를 잡고, 잡은 글자는 다시 쓰지 않는다
     * (항공서비스학과 → 항공서비스, 관광학과 → 관광, 문화학과 → 없음)
     */
    private static Stream<String> keywords(String name) {
        Set<String> found = new LinkedHashSet<>();
        int i = 0;
        while (i < name.length()) {
            int at = i;
            String word = NAME_WORDS.stream()
                    .filter(w -> name.startsWith(w, at))
                    .max(Comparator.comparingInt(String::length))
                    .orElse("");
            if (FIELD_KEYWORDS.containsKey(word)) {
                found.add(word);
            }
            i += word.isEmpty() ? 1 : word.length();
        }
        return found.stream();
    }
}
