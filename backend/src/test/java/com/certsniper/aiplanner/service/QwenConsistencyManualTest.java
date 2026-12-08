package com.certsniper.aiplanner.service;

import com.certsniper.aiplanner.dto.AiDraft;
import com.certsniper.aiplanner.dto.SurveyRequest;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.DayOfWeek;
import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.stream.Collectors;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.web.client.RestClient;

/**
 * 같은 설문으로 AI 초안을 여러 번 받아서 결과가 바뀌는지 비교하는 수동 테스트 (강사님 피드백 6·7).
 * 실제 Ollama(Qwen2.5)를 부르므로 평소 테스트·CI에서는 건너뛰고, AI_MANUAL=true일 때만 돈다.
 *
 * 실행: (backend 폴더에서, Ollama가 켜져 있어야 함)
 *   AI_MANUAL=true ./gradlew test --tests "com.certsniper.aiplanner.service.QwenConsistencyManualTest"
 * 결과: backend/build/reports/ai-consistency.md
 *
 * seed 없이 N번 · seed 고정(실제 서비스와 같은 방식)으로 N번 받아서, 일정바 제목·일수·주제가 매번 같은지 적는다.
 * 횟수는 AI_RUNS(기본 3), 모델·주소는 AI_MODEL·AI_BASE_URL(기본 qwen2.5 · localhost:11434)로 바꿀 수 있다.
 */
@EnabledIfEnvironmentVariable(named = "AI_MANUAL", matches = "true")
class QwenConsistencyManualTest {

    @Test
    void 같은_설문으로_여러_번_만들면_결과가_같은지_비교() throws IOException {
        String baseUrl = env("AI_BASE_URL", "http://localhost:11434");
        String model = env("AI_MODEL", "qwen2.5");
        int runs = Integer.parseInt(env("AI_RUNS", "3"));

        SimpleClientHttpRequestFactory requestFactory = new SimpleClientHttpRequestFactory();
        requestFactory.setConnectTimeout(Duration.ofSeconds(5));
        requestFactory.setReadTimeout(Duration.ofMinutes(5));
        RestClient restClient = RestClient.builder().baseUrl(baseUrl).requestFactory(requestFactory).build();
        QwenClient qwenClient = new QwenClient(restClient, new ObjectMapper(), model);

        // 화면에서 정보처리기사를 고르고 기본값으로 설문을 낸 것과 비슷한 질문
        SurveyRequest survey = new SurveyRequest("1320", 1L, LocalDate.of(2027, 3, 1), LocalDate.of(2026, 12, 7),
                "처음 공부", 2, List.of(DayOfWeek.MONDAY, DayOfWeek.TUESDAY, DayOfWeek.WEDNESDAY,
                        DayOfWeek.THURSDAY, DayOfWeek.FRIDAY), 50);
        String prompt = QwenClient.buildPrompt("정보처리기사", "기사",
                "소프트웨어 설계, 소프트웨어 개발, 데이터베이스 구축, 프로그래밍 언어 활용, 정보시스템 구축 관리",
                survey, 84, 60);

        StringBuilder report = new StringBuilder()
                .append("# AI 플래너 결과 일관성 테스트\n\n")
                .append("- 실행: ").append(LocalDateTime.now().withNano(0)).append('\n')
                .append("- 모델: ").append(model).append(", temperature ").append(QwenClient.TEMPERATURE)
                .append(", 같은 설문으로 각 ").append(runs).append("번\n\n");
        report.append(compare("seed 없음 (바꾸기 전)", qwenClient, prompt, null, runs));
        report.append(compare("seed 고정 = " + QwenClient.seedOf(prompt) + " (바꾼 뒤, 실제 서비스와 같은 방식)",
                qwenClient, prompt, QwenClient.seedOf(prompt), runs));

        Path out = Path.of("build", "reports", "ai-consistency.md");
        Files.createDirectories(out.getParent());
        Files.writeString(out, report.toString());
        System.out.println(report);
    }

    /** 같은 질문을 runs번 보내서 결과를 한 줄씩 적고, 모두 같은지 표시한다 */
    private static String compare(String title, QwenClient qwenClient, String prompt, Integer seed, int runs) {
        List<String> results = new ArrayList<>();
        StringBuilder section = new StringBuilder("## ").append(title).append("\n\n");
        for (int i = 1; i <= runs; i++) {
            long started = System.currentTimeMillis();
            AiDraft draft = qwenClient.requestDraft(prompt, seed);
            String summary = draft.bars().stream()
                    .map(bar -> bar.title() + "(" + bar.days() + "일: "
                            + String.join("·", bar.topics() == null ? List.of() : bar.topics()) + ")")
                    .collect(Collectors.joining(" → "));
            results.add(summary);
            section.append(i).append("회 (").append((System.currentTimeMillis() - started) / 1000).append("초): ")
                    .append(summary).append("\n\n");
        }
        long distinct = results.stream().distinct().count();
        section.append("**결과: ").append(distinct == 1 ? "모두 같음" : runs + "번 중 서로 다른 결과 " + distinct + "가지")
                .append("**\n\n");
        return section.toString();
    }

    private static String env(String name, String fallback) {
        String value = System.getenv(name);
        return value == null || value.isBlank() ? fallback : value;
    }
}
