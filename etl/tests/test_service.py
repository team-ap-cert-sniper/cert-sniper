import json, unittest
from pathlib import Path
from jeogyeokjeung import JeogyeokjeungService, NotFoundError, ValidationError
from jeogyeokjeung.eligibility import grade_exam_window

ROOT = Path(__file__).resolve().parents[1]
# 기준 프로필: 백석대학교 첨단IT학부 빅데이터전공 4학년 (전공 맞춤 추천은 학교·학과·학년만 받음)
EXAMPLE = {'university_id': '084d0e1ab9bcfde8', 'major_id': '298669b03b67514f',
           'grade': '4', 'owned_jmcds': []}


class Service(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.s = JeogyeokjeungService()

    def test_major_path_and_no_school_info(self):
        major = self.s.recommend(EXAMPLE, today='2026-11-18')                       # ① 전공 맞춤
        self.assertTrue(major['recommended']); self.assertFalse(major['needs_school_info'])
        none = self.s.recommend({}, today='2026-11-18')                             # 학교 정보 없음 → 안내
        self.assertTrue(none['needs_school_info']); self.assertEqual((none['recommended'], none['items']), ([], []))
        self.assertTrue(all(b['factor'] not in ('JOB_CATEGORY', 'INTEREST_FIELD') for x in major['recommended'] for b in x['score_breakdown']))
        card = major['recommended'][0]['card']                                       # 카드 값 = 상세 화면 기준과 같음
        d = self.s.qualification_detail(major['recommended'][0]['jmcd'], today='2026-11-18')
        self.assertEqual(card['pass_rate_latest']['year'], d['pass_rate_latest']['year'])
        self.assertEqual((card['next_registration'] or {}).get('schedule_id'), d['next_schedule_id'])
        self.assertEqual((card['nearest_exam'] or {}).get('schedule_id'), (d['nearest_exam'] or {}).get('schedule_id'))
        self.assertTrue(card['summary'])

    def test_detail_display_order(self):
        d = self.s.qualification_detail('7910', today='2026-11-18')      # 한식조리기능사
        st = [x['exam_status'] for x in d['schedules_2026']]
        self.assertEqual(st, sorted(st, key=lambda v: v == 'ENDED'))      # 진행 중·예정 먼저, 종료는 뒤
        ended = [x['exam_start_date'] for x in d['schedules_2026'] if x['exam_status'] == 'ENDED']
        self.assertEqual(ended, sorted(ended, reverse=True))               # 종료는 최근 회차부터
        self.assertEqual(d['next_registration']['schedule_id'], d['next_schedule_id'])
        self.assertNotEqual(d['nearest_exam']['exam_status'], 'ENDED')
        self.assertEqual(d['pass_rate_latest']['year'], 2025)
        self.assertTrue(all(r['year'] == 2025 for r in d['pass_rate_latest']['items']))
        late = self.s.qualification_detail('7910', today='2027-01-15')    # 다음 연도 일정 공고 전
        self.assertIsNone(late['next_registration']); self.assertIsNone(late['nearest_exam'])

    def test_qualification_texts(self):
        q = self.s.qualification_detail('1320')['qualification']
        self.assertIn('소프트웨어', q['overview'])
        self.assertIn('소프트웨어', q['career_outlook'])
        self.assertEqual(sum(1 for r in self.s.db.qualifications.values() if r['overview']), 391)
        rows = self.s.db.qualifications.values()
        self.assertTrue(all(r['summary'].endswith('이에요.') for r in rows))       # 613종 모두 한 줄 소개
        self.assertEqual(sum(1 for r in rows if r['summary_basis'] == 'QNET_TEXT'), 389)

    def test_example_profile(self):
        r = self.s.recommend(EXAMPLE)
        json.dumps(r, ensure_ascii=False)  # JSON 직렬화 가능
        # 전공(정보처리기사) → 학부(첨단IT학부 다른 전공 절반 이상) → 전공과 같은 직무 분류 순.
        # 전공 연결인 사회조사분석사2급(경영)은 학과 계열(공학·자연과학)에 맞지 않아 맨 뒤라 5개 안에 못 듦
        self.assertEqual([(x['jmcd'], x['basis']) for x in r['items']],
                         [('1320', 'recommended'), ('2290', 'faculty_majors'), ('1998', 'same_job_category'),
                          ('6921', 'same_job_category'), ('2193', 'same_job_category')])
        self.assertEqual(r['items'][1]['score_breakdown'][0]['reason'], '같은 학부 학과 50%')

    def test_output_contract_keys(self):
        r = self.s.recommend(EXAMPLE)
        self.assertEqual(set(r), {'schema_version', 'qualification_scope', 'profile', 'recommendation_scope', 'recommended',
                                  'owned_excluded_count', 'grade_guidance', 'exam_window_basis',
                                  'personal_eligibility_verified', 'needs_school_info', 'score_basis_date',
                                  'items', 'result_limit'})
        self.assertEqual(set(self.s.recommend({})), set(r))                        # 학교 정보 없음도 같은 키
        self.assertEqual(r['result_limit'], 5)
        self.assertEqual(len(r['items']), min(5, len(r['recommended'])))
        self.assertLessEqual({x['jmcd'] for x in r['items']}, {x['jmcd'] for x in r['recommended']})
        self.assertEqual(set(r['recommended'][0]), {'jmcd', 'qualification_id', 'jmfldnm', 'basis', 'exam_window',
                                                    'personal_eligibility_verified', 'score', 'score_breakdown', 'card'})

    def test_owned_qualifications_are_excluded(self):
        r = self.s.recommend(dict(EXAMPLE, owned_jmcds=['1320']))
        self.assertNotIn('1320', [x['jmcd'] for x in r['recommended']])
        self.assertNotIn('2290', [x['jmcd'] for x in r['recommended']])   # 하위 등급 정보처리산업기사도 제외
        self.assertEqual(r['owned_excluded_count'], 2)

    def test_lower_levels_and_eligibility(self):
        # 보유 자격의 하위 등급(추천 제외 대상): 전기기능장 → 전기기사·전기산업기사·전기기능사, 1급 청소년지도사 → 2급·3급
        Q = self.s.db.qualifications
        self.assertEqual(self.s._lower_levels([Q['3380'], Q['9750']]), {'1150', '2140', '7780', '9751', '9752'})
        # 보유 기사 → 같은 직무분야(정보기술) 다른 기사·산업기사는 학년 무관 바로 응시
        from jeogyeokjeung.eligibility import grade_exam_window as gew
        w = gew(Q['1998'], '대학교', '1', [Q['1320']])
        self.assertEqual((w['status'], w['via_owned_qualification']), ('NOW', '1320'))
        # 유사 직무분야([별표 11의2]): 전기기사 → 소방설비산업기사(전기분야, 안전관리)·건축기사 가능 / 한식조리산업기사 → 전기기사 불가
        from jeogyeokjeung.eligibility import owned_route
        Q = self.s.db.qualifications
        self.assertEqual(owned_route(Q['2910'], [Q['1150']]), '1150')
        self.assertEqual(owned_route(Q['1630'], [Q['1150']]), '1150')                      # 건축기사: 건설 ↔ 전기·전자 유사
        self.assertIsNone(owned_route(Q['1150'], [q for q in Q.values() if q['name'] == '한식조리산업기사']))
        # 응시자격: 국가전문 '제한 없음' / 서비스분야 2급·1급 / 괄호 붙은 산업기사
        from jeogyeokjeung.eligibility import grade_exam_window, level
        Q = self.s.db.qualifications
        self.assertEqual(grade_exam_window(Q['9630'], '대학교', '1')['status'], 'NO_RESTRICTION')       # 공인중개사
        self.assertEqual(grade_exam_window(Q['9738'], '대학교', '4')['status'], 'CHECK_QUALIFICATION')  # 사회복지사 1급
        self.assertEqual(grade_exam_window(Q['9510'], '대학교', '4')['status'], 'AFTER_GRADUATION_EXPERIENCE')
        self.assertEqual(level(Q['2900']), '산업기사')                                                  # 소방설비산업기사(기계분야)
        # 국가전문 직무분야 보완: 관심분야 필터에 잡힘(영업·판매 → 공인중개사)
        self.assertEqual((Q['9630']['obligfldcd'], Q['9630']['qualgbnm']), ('10', '국가전문자격'))
        # 관련부처(Q-Net crf005): 613종 전부. 영문명·수수료·응시 조건
        self.assertEqual(self.s.qualification_detail('9630')['qualification']['related_ministry'], '국토교통부')
        self.assertEqual(sum(1 for q in Q.values() if q['related_ministry']), 613)
        self.assertEqual((Q['1320']['related_ministry'], Q['1320']['eng_name'], Q['1320']['fee_written']),
                         ('과학기술정보통신부', 'Engineer Information Processing', '19400'))
        self.assertEqual([Q[c]['eligibility_required'] for c in ('7910', '1320', '9630', '9738', '9511', '9510')],
                         ['N', 'Y', 'N', 'Y', 'N', 'Y'])                  # 한식조리기능사·정보처리기사·공인중개사·사회복지사1급·직업상담사2·1급
        self.assertEqual(self.s.trends('S', interest_field_code='10', limit=1, today='2026-11-11')['items'][0]['jmfldnm'], '공인중개사')

    def test_golden_cases(self):
        g = json.loads((ROOT / 'tests/golden_recommendations.json').read_text(encoding='utf-8'))
        for c in g['cases']:
            r = self.s.recommend(c['profile'], today=g['today'])
            self.assertEqual([[x['jmcd'], x['basis'], x['exam_window']['status'], x['score']] for x in r['items']],
                             c['items'], c['profile']['major_id'])

    def test_field_stage_fills_major_with_few_links(self):
        # 서울여대 AI뇌융합학습전공: 학과 자체 연결 없이 동계열 공통(직업상담사2급, 사회복지 분야)만 있던 학과.
        # 이름의 AI로 공학계열 → 공학계열에 맞지 않는 동계열 공통은 빼고, AI 학과들의 정보처리 자격과 같은 분류로 채움
        r = self.s.recommend({'university_id': 'aae7f26143f1a83f', 'major_id': '58811c5643560296', 'grade': '3'},
                             today='2026-11-11')
        self.assertEqual([(x['jmfldnm'], x['basis']) for x in r['items']],
                         [('정보처리산업기사', 'related_majors'), ('정보처리기사', 'related_majors'),
                          ('프로그래밍기능사', 'same_job_category'), ('정보기기운용기능사', 'same_job_category'),
                          ('사무자동화산업기사', 'same_job_category')])

    def test_field_group_filters_unrelated_job_fields(self):
        # 지리교육과는 사범(교육)이라 인문사회계열: 지리 학과에 붙은 측량·토목(건설)은 넣지 않는다
        self.assertEqual(self.s._groups('지리교육과'), {'인문사회계열'})
        self.assertEqual(self.s._groups('빅데이터전공'), {'공학계열', '자연과학계열'})
        self.assertEqual(self.s._groups('관현악과'), {'예체능계열'})
        self.assertEqual(self.s._groups('자유전공학부'), set())
        mid = next(m for m, row in self.s.db.majors.items()
                   if row['major_name'] == '지리교육과' and self.s.db.schools[row['school_id']]['school_name'] == '동국대학교')
        r = self.s.recommend({'university_id': self.s.db.majors[mid]['school_id'], 'major_id': mid, 'grade': '3'},
                             today='2026-11-11')
        self.assertTrue(r['items'])
        self.assertTrue(all(self.s.db.qualifications[x['jmcd']]['obligfldcd'] != '14' for x in r['items']))

    def test_items_limit_same_job_category(self):
        # 전공 단계 자격과 다른 직무 분류는 뒤 단계에서 2개까지. 전공과 같은 분류는 제한 없이 넣는다
        from jeogyeokjeung.service import CATEGORY_LIMIT, OFF_GROUP_STAGE
        cat = lambda x: self.s.db.qualifications[x['jmcd']]['mdobligfldcd']
        for mid, m in list(self.s.db.majors.items())[:2000]:
            r = self.s.recommend({'university_id': m['school_id'], 'major_id': mid, 'grade': '3'}, today='2026-11-11')
            groups = self.s._major_groups(mid)
            stage = lambda x: self.s._stage(x, groups)
            major_cats = {cat(x) for x in r['recommended'] if stage(x) == 0}
            cats = [cat(x) for x in r['items']]
            others = {cat(x) for x in r['recommended'] if stage(x) < OFF_GROUP_STAGE} - set(cats)
            if others:
                for c in set(cats) - major_cats - {''}:
                    later = sum(1 for x in r['items'] if cat(x) == c and 0 < stage(x) < OFF_GROUP_STAGE)
                    self.assertLessEqual(later, CATEGORY_LIMIT, m['major_name'])

    def test_unrelated_faculty_links_stay_out(self):
        # 백석대 핀테크전공(첨단IT학부): 학부의 다른 전공 한 곳에만 붙은 컴퓨터그래픽기능사·사회조사분석사2급과
        # 그 분류에서 넓혀진 컬러리스트기사는 들어오지 않고, 전공과 같은 정보기술 분류로 채운다
        for grade in ('1', '3', '4', 'GRADUATED'):
            r = self.s.recommend({'university_id': '084d0e1ab9bcfde8', 'major_id': 'c9ca3cb194f296fc', 'grade': grade},
                                 today='2026-12-08')
            self.assertEqual(len(r['items']), 5)
            self.assertEqual({self.s.db.qualifications[x['jmcd']]['mdobligfldnm'] for x in r['items']}, {'정보기술'}, grade)
            self.assertTrue({'7796', '9521', '1982'}.isdisjoint(x['jmcd'] for x in r['recommended']), grade)

    def test_major_group_falls_back_to_faculty(self):
        # 학과 이름에 계열 단어가 없으면 소속 학부 이름으로 계열을 정한다
        self.assertEqual(self.s._groups('AR·VR전공'), set())
        self.assertEqual(self.s._major_groups('fdd7d0dd91d77896'), {'공학계열'})          # 백석대 첨단IT학부
        self.assertEqual(self.s._major_groups('5ac7c879ad1bbfda'), {'공학계열'})          # 창원대 기계공학부 스마트제조융합전공

    def test_field_keywords_do_not_match_inside_other_words(self):
        self.assertEqual(self.s._keywords('자유전공학과(인문사회)'), ['인문'])            # 전공학의 '공학'은 계열 단어가 아님
        self.assertEqual(self.s._keywords('경찰과학수사학과'), ['경찰', '과학수사'])
        self.assertEqual(self.s._keywords('영어회화과'), ['영어회화'])
        self.assertEqual(self.s._groups('간호학과'), {'의약계열'})
        self.assertEqual(self.s._groups('핀테크전공'), {'공학계열', '인문사회계열'})

    def test_shared_links_need_share(self):
        # 학부 단계는 절반 이상, 계열 단계는 40% 이상이 연결한 자격만
        members = sorted(self.s.db.faculty_members[self.s.faculty_of['c9ca3cb194f296fc']] - {'c9ca3cb194f296fc'})
        for code, n in self.s._shared_links(members):
            self.assertGreaterEqual(n * 2, len(members), code)
        pool = sorted({m for k in self.s._keywords('정보보호학과') for m in self.s.keyword_majors[k]})
        for code, ratio in self.s._field_candidates('정보보호학과', []):
            self.assertGreaterEqual(round(ratio * len(pool)) * 5, len(pool) * 2, code)

    def test_off_group_links_go_last(self):
        # 빅데이터전공(공학·자연과학계열)에 직접 붙은 사회조사분석사2급(경영 분야)은 계열에 맞는 후보 뒤로
        r = self.s.recommend(EXAMPLE, today='2026-11-11')
        self.assertNotIn('9521', [x['jmcd'] for x in r['items']])
        self.assertGreater([x['jmcd'] for x in r['recommended']].index('9521'),
                           max(i for i, x in enumerate(r['recommended'])
                               if self.s._fits(x['jmcd'], self.s._groups('빅데이터전공'))))
        # 더 긴 계열 단어가 있으면 그 안의 짧은 단어는 쓰지 않는다
        self.assertEqual(self.s._groups('항공서비스학과'), {'인문사회계열'})
        self.assertEqual(self.s._groups('컴퓨터교육과'), {'인문사회계열', '공학계열'})

    def test_golden_condition_cases(self):
        g = json.loads((ROOT / 'tests/golden_condition_recommendations.json').read_text(encoding='utf-8'))
        for c in g['cases']:
            r = self.s.recommend_by_condition(c['conditions'], today=g['today'])
            self.assertEqual(r['total_candidates'], c['total_candidates'], c['conditions'])
            self.assertEqual([[x['jmcd'], x['score'], x['recent_examinees']['count']] for x in r['items']],
                             c['items'], c['conditions'])

    def test_golden_schedule_status(self):
        from datetime import date
        g = json.loads((ROOT / 'tests/golden_schedule_status.json').read_text(encoding='utf-8'))
        for c in g['cases']:
            r, = [x for x in self.s.db.schedules[c['jmcd']]
                  if (x['exam_round'], x['exam_stage']) == (c['exam_round'], c['exam_stage'])]
            st = self.s.schedule_status(r, date.fromisoformat(c['today']))
            self.assertEqual([st['exam_status'], st['registration_status'], st['dday_label']],
                             [c['exam_status'], c['registration_status'], c['dday_label']], c)

    def test_golden_qualification_details(self):
        g = json.loads((ROOT / 'tests/golden_qualification_details.json').read_text(encoding='utf-8'))
        for c in g['cases']:
            d = self.s.qualification_detail(c['jmcd'], today=c['today'])
            t, nxt = d['trend'], d['next_registration']
            self.assertEqual({
                'schedules': [[x['exam_round'], x['exam_stage'], x['exam_status'], x['registration_status']]
                              for x in d['schedules_2026']],
                'next_schedule': [nxt['exam_round'], nxt['exam_stage']] if nxt else None,
                'schedule_status': d['schedule_status'], 'pass_rate_years': d['pass_rate_years'],
                'pass_rates': [[r['year'], r['exam_stage'], r['examinees'], r['passers'], r['attendance_rate_percent'],
                                r['pass_rate_pct']] for r in d['pass_rates']],
                'pass_rate_status': d['pass_rate_status'],
                'trend': [t['rank_in_type'], t['type_total'], t['year'], t['examinees'], t['five_year_change_percent'],
                          t['trend']] if t else None,
            }, {k: v for k, v in c.items() if k not in ('jmcd', 'today')}, (c['jmcd'], c['today']))

    def test_not_found(self):
        with self.assertRaises(NotFoundError):
            self.s.qualification_detail('9999')

    def test_validation_errors(self):
        bad = [dict(EXAMPLE, grade='7'), dict(EXAMPLE, unknown=1), dict(EXAMPLE, major_id='nope'),
               dict(EXAMPLE, university_id=next(k for k in self.s.db.schools if k != EXAMPLE['university_id'])),
               dict(EXAMPLE, interest_field_codes=['21']), dict(EXAMPLE, job_category_codes=['211']),   # 직무·관심은 조건 추천에서만
               {'grade': '3'}, {'university_id': EXAMPLE['university_id'], 'major_id': EXAMPLE['major_id']},  # 대학교·전공·학년 묶음
               dict(EXAMPLE, owned_jmcds=['1320', '1320'])]
        for p in bad:
            with self.assertRaises(ValidationError, msg=str(p)):
                self.s.recommend(p)

    def test_same_subfield_bundle(self):
        # 동계열 공통 연결은 MANIFEST의 소계열 묶음 자격증에서만 나온다
        sets = json.loads((ROOT / 'data/MANIFEST.json').read_text(encoding='utf-8'))['same_subfield']['sets']
        bundle = {c for codes in sets.values() for c in codes}
        links = [l for ls in self.s.db.major_links.values() for l in ls if l['basis'] == 'same_subfield']
        self.assertGreater(len(links), 0)
        self.assertTrue(all(l['jmcd'] in bundle for l in links))
        self.assertNotIn('인문사회계열/사회과학/군사・국방・안보', sets)

    def test_faculty_name_major_aggregates_members(self):
        # 대학교 → 전공 흐름: 전공 목록의 학부 이름 항목(백석대 첨단IT학부)을 고르면 소속 전공 5개 합산
        items = self.s.options('majors', university_id=EXAMPLE['university_id'], query='첨단IT학부')['items']
        # 학부 이름으로 검색하면 학부 항목이 먼저, 그 아래 소속 전공(라벨 '전공 · 학부')
        self.assertEqual([(i['label'], i['scope']) for i in items],
                         [('첨단IT학부', 'FACULTY'), ('AR·VR전공 · 첨단IT학부', 'MAJOR'), ('IoT전공 · 첨단IT학부', 'MAJOR'),
                          ('빅데이터전공 · 첨단IT학부', 'MAJOR'), ('핀테크전공 · 첨단IT학부', 'MAJOR')])
        self.assertEqual([i['name'] for i in self.s.options('majors', university_id=EXAMPLE['university_id'], query='경상')['items']],
                         ['경상학부', '경영학', '회계학'])
        r = self.s.recommend({'university_id': EXAMPLE['university_id'], 'major_id': items[0]['id'], 'grade': '2'})
        self.assertEqual(r['recommendation_scope'], 'FACULTY')
        first = r['recommended'][0]
        self.assertEqual((first['basis'], first['faculty_share']), ('faculty_aggregate', {'majors': 5, 'of': 5}))
        self.assertEqual(r['items'], [x for x in r['recommended'] if x in r['items']])
        fs = self.s.major_faculty[items[0]['id']]
        union = {l['jmcd'] for m in self.s.db.faculty_members[fs] for l in self.s.db.major_links[m]}
        self.assertEqual({x['jmcd'] for x in r['recommended'] if x['basis'] == 'faculty_aggregate'}, union)
        self.assertEqual(self.s.recommend(EXAMPLE)['recommendation_scope'], 'MAJOR')   # 일반 전공은 전공 기준

    def test_major_options_cover_faculties_and_label_duplicates(self):
        # 학부 이름이 전공 목록에 없는 학부 24개 → '(학부 전체)' 항목으로 들어가 합산 추천
        self.assertEqual(len(self.s.faculty_items), 24)
        fs, f = next((k, v) for k, v in self.s.faculty_items.items() if v['faculty_name'] == '전기컴퓨터공학부')
        names = [i['name'] for i in self.s.options('majors', university_id=f['school_id'], query='전기컴퓨터', limit=100)['items']]
        self.assertIn('전기컴퓨터공학부 (학부 전체)', names)
        r = self.s.recommend({'university_id': f['school_id'], 'major_id': fs, 'grade': '1'})
        self.assertEqual(r['recommendation_scope'], 'FACULTY')
        self.assertTrue(r['recommended'])
        # 같은 학교 동명 전공은 소속 학부로 구분(금오공대 스마트모빌리티전공)
        sid = next(k for k, v in self.s.db.schools.items() if v['school_name'] == '국립금오공과대학교')
        labels = sorted(i['label'] for i in self.s.options('majors', university_id=sid, query='스마트모빌리티', limit=100)['items'])
        self.assertEqual(labels, ['스마트모빌리티전공 · 기계공학부', '스마트모빌리티전공 · 기계시스템공학부'])
        with self.assertRaises(ValidationError):   # 다른 학교 전공
            self.s.recommend({'university_id': sid, 'major_id': EXAMPLE['major_id'], 'grade': '1'})

    def test_score_ranking(self):
        r = self.s.recommend(EXAMPLE, today='2026-11-11')
        groups = self.s._groups('빅데이터전공')
        ranks = [(self.s._stage(x, groups), -x['score']) for x in r['recommended']]
        self.assertEqual(ranks, sorted(ranks))                                     # 단계순, 같은 단계는 점수순
        for x in r['recommended']:
            self.assertEqual(x['score'], sum(b['points'] for b in x['score_breakdown']))
        top = r['recommended'][0]
        self.assertEqual(top['jmfldnm'], '정보처리기사')
        self.assertTrue({b['factor'] for b in top['score_breakdown']} >= {'ACADEMIC_LINK', 'EXAM_WINDOW'})
        # 남은 시험 회차: 2026-11-11 기준 이후 시험이 있으면 +10, 연말이면 없음
        late = self.s.recommend(EXAMPLE, today='2026-12-31')
        self.assertFalse(any(b['factor'] == 'UPCOMING_2026' for x in late['recommended'] for b in x['score_breakdown']))
        self.assertEqual(r['score_basis_date'], '2026-11-11')
        # 재학생에게 기술사·기능장은 감점되어 같은 학과의 기사·산업기사보다 뒤
        for m in list(self.s.db.majors.values())[:3000]:
            rr = self.s.recommend({'university_id': m['school_id'], 'major_id': m['major_id'], 'grade': '3'}, today='2026-11-11')
            names = [(self.s.db.qualifications[x['jmcd']]['seriesnm'], x['score']) for x in rr['recommended']]
            pro = [sc for se, sc in names if se in ('기술사', '기능장')]
            eng = [sc for se, sc in names if se in ('기사', '기능사')]
            if pro and eng:
                self.assertLess(max(pro), max(eng), m['major_name'])

    def test_schedule_status_by_today(self):
        d = self.s.qualification_detail('1320', today='2026-11-11')
        st = [(x['exam_stage'], x['exam_status'], x['dday_label']) for x in d['schedules_2026']]
        self.assertEqual(st[0][1], 'IN_PROGRESS')                                   # 3회 실기 10-24~11-13 진행 중이 맨 앞
        self.assertTrue(all(x[1] == 'ENDED' and x[2] == '종료' for x in st[1:]))    # 지난 시험은 뒤에, 종료 표시
        self.assertIsNone(d['next_schedule_id'])                                    # 진행 중 회차는 접수 마감 → 새로 응시할 회차 없음
        self.assertIn('접수 가능한 남은 회차 없음', d['remaining_2026_note'])
        k = self.s.qualification_detail('7910', today='2026-11-11')                 # 한식조리기능사: 접수 중 회차가 다음 회차
        nxt = next(x for x in k['schedules_2026'] if x['schedule_id'] == k['next_schedule_id'])
        self.assertEqual(nxt['exam_status'], 'UPCOMING'); self.assertNotEqual(nxt['registration_status'], 'CLOSED')
        early = self.s.qualification_detail('1320', today='2026-01-01')
        self.assertEqual(early['schedules_2026'][0]['dday_label'], 'D-29')
        self.assertEqual(early['schedules_2026'][0]['registration_status'], 'NOT_OPEN')

    def test_trends_match_official_yearbook(self):
        # 2026 국가기술자격 통계연보(2025년 기준) 응시 상위 종목과 수치 일치(컴퓨터활용능력은 대한상의 시행이라 613 밖)
        r = self.s.trends('T', limit=5, today='2026-11-11')
        self.assertEqual(r['year'], 2025)
        self.assertEqual([(x['jmfldnm'], x['examinees']) for x in r['items']],
                         [('지게차운전기능사', 110316), ('산업안전기사', 90265), ('전기기능사', 67010),
                          ('정보처리기사', 66308), ('전기기사', 64080)])
        self.assertEqual([x['jmfldnm'] for x in self.s.trends('T', grade_level='기사', limit=2, today='2026-11-11')['items']],
                         ['산업안전기사', '정보처리기사'])
        self.assertEqual([x['jmfldnm'] for x in self.s.trends('T', grade_level='산업기사', limit=2, today='2026-11-11')['items']],
                         ['산업안전산업기사', '전기산업기사'])
        p = self.s.trends('S', limit=3, today='2026-11-11')
        self.assertTrue(all(x['qualgbcd'] == 'S' for x in p['items']))
        self.assertEqual(p['items'][0]['jmfldnm'], '공인중개사')
        f = self.s.trends('T', interest_field_code='21', limit=50, today='2026-11-11')
        self.assertTrue(all(x['interest_field_code'] == '21' for x in f['items']))
        ex = [x['examinees'] for x in f['items']]
        self.assertEqual(ex, sorted(ex, reverse=True))
        top = r['items'][0]
        self.assertEqual([y['year'] for y in top['five_year']], [2021, 2022, 2023, 2024, 2025])
        self.assertIn(top['trend'], ('UP', 'DOWN', 'STEADY'))
        welding = self.s.qualification_detail('0011', today='2026-11-11')['trend']
        self.assertEqual(welding['five_year_change_percent'], -20.9)
        self.assertEqual(welding['trend'], 'DOWN')
        self.assertIn('최근 5개 연도 중 첫해', r['trend_rule'])
        d = self.s.qualification_detail('1320', today='2026-11-11')['trend']
        self.assertEqual((d['rank_in_type'], d['examinees'], d['trend']), (4, 66308, 'UP'))
        self.assertEqual(r['year'], 2025)
        fire = [x['jmfldnm'] for x in self.s.trends('T', grade_level='산업기사', limit=100, today='2026-11-11')['items']]
        self.assertIn('소방설비산업기사(기계분야)', fire)          # 괄호 분야명이 붙은 산업기사도 산업기사
        counsel = self.s.trends('T', grade_level='서비스', limit=100, today='2026-11-11')['items']
        self.assertIn('직업상담사2급', [x['jmfldnm'] for x in counsel])
        self.assertEqual(self.s.qualification_detail('9511', today='2026-11-11')['grade_level'], '서비스')
        self.assertIsNone(self.s.qualification_detail('9630', today='2026-11-11')['grade_level'])   # 국가전문은 등급 없음
        with self.assertRaises(ValidationError):
            self.s.trends('S', grade_level='기사')
        with self.assertRaises(ValidationError):
            self.s.trends('X')

    def test_needs_school_info_without_school(self):
        r = self.s.recommend({'owned_jmcds': ['1320']})
        self.assertTrue(r['needs_school_info'])
        self.assertEqual(r['recommended'], [])

    def test_major_without_links_returns_empty_items(self):
        db = self.s.db
        mid = next(m for m, row in sorted(db.majors.items())
                   if not db.major_links.get(m) and m not in self.s.faculty_of and not self.s._keywords(row['major_name']))
        r = self.s.recommend({'university_id': db.majors[mid]['school_id'], 'major_id': mid, 'grade': '2'})
        self.assertFalse(r['needs_school_info'])
        self.assertEqual((r['recommended'], r['items']), ([], []))

    def test_options(self):
        o = self.s.options('universities', query='백석대학교')
        self.assertTrue(any(i['id'] == EXAMPLE['university_id'] for i in o['items']))
        m = self.s.options('majors', university_id=EXAMPLE['university_id'], limit=100)
        self.assertIn(EXAMPLE['major_id'], [i['id'] for i in m['items']])
        self.assertEqual(self.s.options('qualifications', limit=1)['total'], 613)
        # 자격증 검색 분류: 국가기술 513 / 국가전문 100, 항목에 구분·등급 표시
        tech = self.s.options('qualifications', qualgbcd='T', query='정보처리', limit=100)
        self.assertEqual(self.s.options('qualifications', qualgbcd='T', limit=1)['total'], 513)
        self.assertEqual(self.s.options('qualifications', qualgbcd='S', limit=1)['total'], 100)
        self.assertIn({'jmcd': '1320', 'jmfldnm': '정보처리기사', 'qualgbcd': 'T',
                       'qualgbnm': '국가기술자격', 'grade_level': '기사'}, tech['items'])
        pro = self.s.options('qualifications', qualgbcd='S', query='공인중개사')['items'][0]
        self.assertEqual((pro['qualgbcd'], pro['grade_level']), ('S', None))
        # 등급 필터(국가기술): 기사 109 / 산업기사 117, 정보처리 + 기사 → 정보처리기사만
        self.assertEqual(self.s.options('qualifications', grade_level='기사', limit=1)['total'], 109)
        self.assertEqual(self.s.options('qualifications', qualgbcd='T', grade_level='산업기사', limit=1)['total'], 117)
        self.assertEqual([i['jmfldnm'] for i in self.s.options('qualifications', grade_level='기사', query='정보처리')['items']], ['정보처리기사'])
        for bad in [dict(qualgbcd='X'), dict(grade_level='1급'), dict(qualgbcd='S', grade_level='기사')]:
            with self.assertRaises(ValidationError):
                self.s.options('qualifications', **bad)
        with self.assertRaises(ValidationError):
            self.s.options('majors')
        with self.assertRaises(ValidationError):
            self.s.options('universities', limit=101)

    def test_qualification_detail(self):
        d = self.s.qualification_detail('QNET:1320')
        self.assertEqual(d['qualification']['jmfldnm'], '정보처리기사')
        self.assertEqual(d['schedule_status'], 'AVAILABLE')
        self.assertTrue(all(r['examinees'] > 0 for r in d['pass_rates']))
        with self.assertRaises(ValidationError):
            self.s.qualification_detail('0000')

    def test_exam_window_rules(self):
        q = lambda name, series, gb='국가기술자격': {'name': name, 'seriesnm': series, 'qualgbnm': gb}
        self.assertEqual(grade_exam_window(q('컴퓨터활용능력', '기능사'), '대학교', '1')['status'], 'NO_RESTRICTION')
        self.assertEqual(grade_exam_window(q('정보처리산업기사', '기사'), '대학교', '3'), {'status': 'NOW', 'from_grade': 3, 'related_major_required': True})
        self.assertEqual(grade_exam_window(q('정보처리산업기사', '기사'), '대학교', '2')['status'], 'FROM_GRADE')
        self.assertEqual(grade_exam_window(q('정보처리기사', '기사'), '대학교', '3'), {'status': 'FROM_GRADE', 'from_grade': 4, 'related_major_required': True})
        self.assertEqual(grade_exam_window(q('정보처리기사', '기사'), '전문대학', '2')['status'], 'AFTER_GRADUATION_EXPERIENCE')
        self.assertEqual(grade_exam_window(q('정보처리산업기사', '기사'), '전문대학', '2')['status'], 'NOW')
        self.assertEqual(grade_exam_window(q('정보관리기술사', '기술사'), '대학교', '4')['status'], 'AFTER_GRADUATION_EXPERIENCE')
        self.assertEqual(grade_exam_window(q('감정평가사', '', '국가전문자격'), '대학교', '4')['status'], 'CHECK_QUALIFICATION')
        # 관련학과가 '모든 학과 응시가능'이면 관련학과 조건 없음
        allq = dict(q('정보처리기사', '기사'), related_majors='모든 학과 응시가능')
        self.assertEqual(grade_exam_window(allq, '대학교', '4'), {'status': 'NOW', 'from_grade': 4, 'related_major_required': False})

    def test_any_major_flag_from_data(self):
        r = self.s.recommend(EXAMPLE)
        info = {x['jmcd']: x['exam_window'] for x in r['recommended']}
        self.assertFalse(info['1320']['related_major_required'])   # 정보처리기사: 모든 학과
        self.assertEqual(info['9521']['status'], 'NO_RESTRICTION')   # 사회조사분석사2급: 서비스분야 2급 제한 없음(Q-Net)

    def test_qualification_text_split(self):
        q = self.s.qualification_detail('1320')['qualification']
        self.assertEqual(q['conducting_agency'], '한국산업인력공단')
        self.assertEqual(q['related_majors'], '모든 학과 응시가능')
        self.assertIn('소프트웨어설계', q['exam_subjects'])
        self.assertIn('객관식', q['exam_method'])
        self.assertIn('60점 이상', q['exam_standard'])
        q = self.s.qualification_detail('0011')['qualification']
        self.assertEqual(q['related_majors'], '대학의 기계공학, 금속공학 등 관련학과')
        q = self.s.qualification_detail('6012')['qualification']
        self.assertNotIn('실기시험 기본정보', q['exam_standard'])
        self.assertFalse(any('&middot;' in str(v) for v in q.values()))

    def test_pass_rate_stage_order(self):
        rates = self.s.qualification_detail('1320')['pass_rates']
        y2025 = [r['exam_stage'] for r in rates if r['year'] == 2025]
        self.assertEqual(y2025, ['필기', '실기'])
        years = [r['year'] for r in rates]
        self.assertEqual(years, sorted(years))
        y = [r['exam_stage'] for r in self.s.qualification_detail('9714')['pass_rates'] if r['year'] == 2024]
        self.assertEqual(y, ['1차', '2차', '3차'])


    def test_condition_mode(self):
        # 조건 선택 추천: 관심 분야·희망 직무·자격구분만, 학교·전공·학년은 받지 않음, 학과 연결·응시 시점·학년 점수 없음, 최대 5개
        r = self.s.recommend_by_condition({'interest_field_codes': ['21'], 'job_category_codes': ['211']}, today='2026-11-18')
        self.assertEqual(r['mode'], 'CONDITION')
        self.assertEqual(len(r['items']), 5)
        factors = {b['factor'] for x in r['items'] for b in x['score_breakdown']}
        self.assertLessEqual(factors, {'JOB_CATEGORY', 'INTEREST_FIELD', 'UPCOMING_2026', 'NO_ELIGIBILITY_REQUIRED'})
        keys = [(-x['score'], -x['recent_examinees']['count'], x['jmcd']) for x in r['items']]
        self.assertEqual(keys, sorted(keys))
        for bad in ({'university_id': EXAMPLE['university_id'], 'interest_field_codes': ['21']}, {'grade': '4', 'interest_field_codes': ['21']}, {}):
            with self.assertRaises(ValidationError):
                self.s.recommend_by_condition(bad)
        pro = self.s.recommend_by_condition({'interest_field_codes': ['10'], 'qualgbcd': 'S'}, today='2026-11-18')
        self.assertTrue(pro['items'] and all(self.s.db.qualifications[x['jmcd']]['qualgbcd'] == 'S' for x in pro['items']))
        own = self.s.recommend_by_condition({'interest_field_codes': ['21'], 'owned_jmcds': ['1320']}, today='2026-11-18')
        self.assertNotIn('1320', [x['jmcd'] for x in own['items']])

    def test_detail_new_fields(self):
        d = self.s.qualification_detail('1320', today='2026-01-24')
        self.assertTrue(d['eligibility']['required'])
        self.assertEqual(len(d['eligibility']['conditions']), 10)                       # 기사 법정 응시자격 10개
        self.assertFalse(self.s.qualification_detail('7910')['eligibility']['required'])   # 한식조리기능사
        first = d['schedules_2026'][0]
        self.assertEqual((first['registration_start_date'], first['registration_end_date'],
                          first['vacancy_registration_start_date'], first['registration_status']),
                         ('2026-01-12', '2026-01-15', '2026-01-24', 'VACANCY_OPEN'))
        y = [r for r in d['pass_rates'] if r['year'] == 2025 and r['exam_stage'] == '필기'][0]
        self.assertTrue(y['applicants'] and y['attendance_rate_percent'])               # 2021~2025 국가기술: 접수자·응시율
        self.assertIn(2001, d['pass_rate_years'])
        sub = self.s.options('job_categories', interest_field_code='21', limit=100)['items']   # 정보통신 아래 중직무분야만, 종목 0개 분야는 없음
        self.assertTrue(sub and all(o['count'] > 0 and o['code'].startswith('21') for o in sub))
        tree = self.s.options('qualifications', qualgbcd='T', interest_field_code='21', job_category_code='211', limit=100)
        self.assertIn('정보처리기사', [x['jmfldnm'] for x in tree['items']])

    def test_browse_reaches_every_qualification(self):   # 분야가 없는 종목도 기타로 들어가 613종 모두 탐색 가능
        for qualgbcd, total in (('T', 513), ('S', 100)):
            reached = []
            for f in self.s.options('interest_fields', qualgbcd=qualgbcd, include_etc=True, limit=100)['items']:
                jobs = self.s.options('job_categories', qualgbcd=qualgbcd, interest_field_code=f['code'],
                                      include_etc=True, limit=100)['items']
                self.assertEqual(sum(j['count'] for j in jobs), f['count'])
                for j in jobs:
                    rows = self.s.options('qualifications', qualgbcd=qualgbcd, interest_field_code=f['code'],
                                          job_category_code=j['code'], limit=100)
                    self.assertEqual(rows['total'], j['count'])
                    reached += [x['jmcd'] for x in rows['items']]
            self.assertEqual((len(reached), len(set(reached))), (total, total))
        for kind in ('interest_fields', 'job_categories'):   # 기본 목록(추천 조건)에는 기타가 없음
            self.assertNotIn('ETC', [x['code'] for x in self.s.options(kind, limit=100)['items']])
            self.assertEqual(self.s.options(kind, include_etc=True, limit=100)['items'][-1]['name'], '기타')

    def test_detail_keeps_every_exam_stage(self):    # 트렌드만 1차 기준, 상세 합격률·일정은 모든 단계
        it = self.s.qualification_detail('1320', today='2026-11-20')
        self.assertEqual({r['exam_stage'] for r in it['pass_rates']}, {'필기', '실기'})
        self.assertEqual({r['exam_stage'] for r in it['schedules_2026']}, {'필기', '실기'})
        labor = self.s.qualification_detail('9500', today='2026-11-20')
        self.assertTrue({'1차', '2차', '3차'} <= {r['exam_stage'] for r in labor['pass_rates']})
        self.assertEqual({r['exam_stage'] for r in labor['schedules_2026']}, {'1차', '2차', '3차'})

    def test_daily_idiom_cycles_in_order(self):      # 1~50번을 하루 1개씩 순서대로, 50일 주기
        first = self.s.daily_idiom('2026-01-01')
        self.assertEqual((first['display_order'], first['idiom'], first['cycle_days']), (1, '우공이산', 50))
        self.assertEqual(self.s.daily_idiom('2026-01-02')['display_order'], 2)
        self.assertEqual(self.s.daily_idiom('2026-02-19')['display_order'], 50)
        self.assertEqual(self.s.daily_idiom('2026-02-20')['display_order'], 1)
        self.assertEqual(self.s.daily_idiom('2025-12-31')['display_order'], 50)
        self.assertEqual(self.s.daily_idiom('2026-11-20'), self.s.daily_idiom('2026-11-20'))

if __name__ == '__main__':
    unittest.main()
