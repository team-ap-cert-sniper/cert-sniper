"""추천·선택목록·자격증 상세·트렌드·오늘의 사자성어. 모든 반환값은 json.dumps 가능한 dict다."""
from __future__ import annotations
import json
from decimal import Decimal, ROUND_HALF_UP
from datetime import date
import re
from .eligibility import EXAM_WINDOW_SOURCE, start_level, LEVELS, base_name, grade_exam_window, level
from .store import DataStore, DEFAULT_DATA_DIR


def percent(part, whole, places=2):
    """part ÷ whole × 100을 소수 places자리에서 반올림(사사오입, MySQL ROUND와 같음). whole이 0이면 None."""
    if not whole:
        return None
    q = Decimal(1).scaleb(-places)
    return float((Decimal(part) * 100 / Decimal(whole)).quantize(q, rounding=ROUND_HALF_UP))


class ValidationError(ValueError):
    """잘못된 입력. 백엔드에서는 HTTP 400 VALIDATION_ERROR 로 매핑한다."""


class NotFoundError(ValidationError):
    """없는 종목코드. 백엔드에서는 HTTP 404 NOT_FOUND 로 매핑한다."""


IDIOM_CYCLE_START = date(2026, 1, 1)   # 사자성어 순환 기준일: 이날이 1번
GRADES = ('1', '2', '3', '4', '5', '6', 'GRADUATED', 'NOT_ENROLLED')
GRADE_NAMES = {**{g: g + '학년' for g in GRADES[:6]}, 'GRADUATED': '졸업', 'NOT_ENROLLED': '비재학'}   # 학년 선택 목록 표시명
PROFILE_KEYS = {'university_id', 'major_id', 'grade', 'owned_jmcds'}   # 전공 맞춤 추천: 학교·학과·학년·보유 자격
# 같은 해 안에서 단계 표시 순서 (필기→실기, 1차→2차→3차→면접)
STAGE_ORDER = {'필기': 0, '1차': 1, '2차': 2, '3차': 3, '실기': 4, '면접': 5, '시험': 6}
# 추천 순위 점수표. 항목별 점수와 이유를 score_breakdown 으로 함께 돌려준다.
SCORE = {
    'JOB_CATEGORY': 30, 'INTEREST_FIELD': 20,
    'existing_direct_links': 40, 'recommended': 35, 'faculty_aggregate': 40,
    'faculty_majors': 25, 'same_subfield': 10, 'related_majors': 15, 'same_job_category': 3,
    'NOW': 20, 'NO_RESTRICTION': 20, 'FROM_GRADE_NEXT': 10, 'FROM_GRADE_LATER': 5, 'CHECK_QUALIFICATION': 5,
    'AFTER_GRADUATION_EXPERIENCE': 0, 'UPCOMING_2026': 10, 'LEVEL_FIT': 5, 'LEVEL_UNFIT': -20,
    'NO_ELIGIBILITY_REQUIRED': 5,
}
RESULT_LIMIT = 5                                  # 추천 화면 최대 개수(후보가 적으면 그 수만큼)
CONDITION_KEYS = {'qualgbcd', 'job_category_codes', 'interest_field_codes', 'owned_jmcds'}
BASIS_LABEL = {'existing_direct_links': '학과 직접 연결', 'recommended': '전공 연관', 'same_subfield': '동계열 공통',
               'faculty_aggregate': '학부 소속 학과 합산', 'faculty_majors': '같은 학부 학과',
               'related_majors': '같은 계열 학과', 'same_job_category': '같은 직무 분류'}
SHARE_BASES = ('faculty_aggregate', 'faculty_majors', 'related_majors')   # 연결된 학과 비율만큼 점수
MAJOR_BASES = ('existing_direct_links', 'recommended')   # 학과 자체 연결(same_subfield 는 계열 단계)
MIN_SHARE = (1, 2)                                # 학부 단계: 같은 학부 학과 중 절반 이상이 연결한 자격만 후보
FIELD_MIN_SHARE = (2, 5)                          # 계열 단계: 이름 단어가 같은 학과 중 40% 이상이 연결한 자격만 후보
CATEGORY_LIMIT = 2                                # 추천 결과에서 같은 직무 분류(중분류) 최대 개수
# 추천 단계: 전공 → 학부 → 계열 → 같은 직무 분류(보충). 앞 단계부터 고르고 보여줌(같은 단계는 점수순)
STAGE = {'existing_direct_links': 0, 'recommended': 0, 'faculty_aggregate': 0, 'faculty_majors': 1,
         'same_subfield': 2, 'related_majors': 2, 'same_job_category': 3}
OFF_GROUP_STAGE = 4                               # 학과 계열에 맞지 않는 전공·학부 연결은 맨 뒤
# 학과 계열(대학알리미 대계열): 학과·학부 이름에 들어간 계열 단어들의 계열을 모두 합친다. 단어 하나가 두 계열에 걸칠 수 있다.
# 예: 지리교육과 = 교육·지리 → 인문사회계열, 컴퓨터교육과 = 교육·컴퓨터 → 인문사회·공학계열
H, N, E, M, A = '인문사회계열', '자연과학계열', '공학계열', '의약계열', '예체능계열'
FIELD_KEYWORDS = {
    '교육': (H,), 'AI': (E,), 'IT': (E,), '인공지능': (E,), '데이터': (E, N), '컴퓨터': (E,), '소프트웨어': (E,),
    '정보보호': (E,), '보안': (E,), '정보통신': (E,), '통신': (E,), '전자': (E,), '전기': (E,), '반도체': (E,),
    '디스플레이': (E,), '로봇': (E,), '기계': (E,), '자동차': (E,), '항공': (E,), '항공서비스': (H,), '조선': (E,), '해양': (E, N),
    '수산': (N,), '건축': (E,), '토목': (E,), '건설': (E,), '도시': (E,), '교통': (E,), '부동산': (H,),
    '환경': (E, N), '에너지': (E,), '원자력': (E,), '화학': (N, E), '화공': (E,), '신소재': (E,), '금속': (E,),
    '고분자': (E,), '섬유': (E, N), '생명': (N,), '바이오': (N, E), '생물': (N,), '미생물': (N,), '식품': (N,),
    '영양': (N,), '조리': (N,), '외식': (N,), '제과': (N,), '농업': (N,), '원예': (N,), '산림': (N,), '조경': (E, N),
    '동물': (N,), '축산': (N,), '보건': (M,), '의료': (M,), '방사선': (M,), '물리치료': (M,), '재활': (M,),
    '안경': (M, E), '광학': (E,), '약학': (M,), '뷰티': (A, N), '미용': (A, N), '피부': (A, N), '헤어': (A, N), '메이크업': (A, N),
    '패션': (N, A), '의류': (N,), '디자인': (A,), '실내': (A, E), '인테리어': (A, E), '공간': (A, E), '미술': (A,), '공예': (A,), '사진': (A,), '영상': (A,),
    '방송': (H, A), '미디어': (H, A), '게임': (A, E), '애니메이션': (A,), '콘텐츠': (A,), '음향': (A,), '체육': (A,),
    '스포츠': (A,), '레저': (A,), '경호': (H,), '경찰': (H,), '소방': (E,), '안전': (E,), '법학': (H,), '행정': (H,),
    '세무': (H,), '회계': (H,), '금융': (H,), '경영': (H,), '경제': (H,), '무역': (H,), '통상': (H,), '물류': (H,),
    '유통': (H,), '마케팅': (H,), '관광': (H,), '호텔': (H,), '비서': (H,), '사회복지': (H,), '복지': (H,),
    '아동': (H,), '유아': (H,), '청소년': (H,), '상담': (H,), '심리': (H,), '문헌정보': (H,), '문화재': (H, A),
    '한국어': (H,), '통계': (N, H), '지리': (H,), '지질': (N,), '기상': (N,), '전지': (E,),
    '공학': (E,), '공과': (E,), 'ICT': (E,), '메카트로닉스': (E,), '모빌리티': (E,), '재료': (E,), '설비': (E,),
    '자동화': (E,), '의공': (M, E), '제약': (M, E), '화장품': (N, E), '스마트팜': (N, E), '핀테크': (E, H),
    '수학': (N,), '물리': (N, E), '천문': (N,), '자연과학': (N,), '기초과학': (N,), '식물': (N,),
    '간호': (M,), '치위생': (M,), '치기공': (M,), '응급구조': (M,), '작업치료': (M,), '임상병리': (M,),
    '언어치료': (M,), '의학': (M,), '의예': (M,), '치의': (M,), '한의': (M,), '수의': (M,),
    '인문': (H,), '어문': (H,), '언어': (H,), '외국어': (H,), '영어': (H,), '영어회화': (H,), '영문': (H,), '영미': (H,),
    '국어': (H,), '국문': (H,), '한문': (H,), '중어': (H,), '중문': (H,), '중국': (H,), '일어': (H,), '일문': (H,),
    '일본': (H,), '독어': (H,), '독문': (H,), '불어': (H,), '불문': (H,), '프랑스': (H,), '노어': (H,), '러시아': (H,),
    '스페인': (H,), '문예창작': (H,), '사학': (H, A), '역사': (H, A), '국사': (H, A), '철학': (H,), '정치': (H,),
    '외교': (H,), '국제': (H,), '사회학': (H,), '사회과학': (H,), '인류': (H, A), '한국학': (H, A), '신학': (H,),
    '기독교': (H,), '불교': (H,), '종교': (H,), '군사': (H,), '광고': (H,), '홍보': (H,), '언론': (H, A),
    '소비자': (H,), '공공': (H,), '경상': (H,), '상경': (H,), '비즈니스': (H,),
    '음악': (A,), '성악': (A,), '작곡': (A,), '피아노': (A,), '관현악': (A,), '기악': (A,), '국악': (A,),
    '무용': (A,), '연극': (A,), '연기': (A,), '뮤지컬': (A,), '공연': (A,), '영화': (A,), '회화': (A,),
    '조소': (A,), '서양화': (A,), '동양화': (A,), '한국화': (A,), '조형': (A,), '예술': (A,), '웹툰': (A,),
    '태권도': (A,), '축구': (A,), '골프': (A,), '경기지도': (A,), '운동': (A,), 'K-POP': (A,),
    '드론': (E,), '철도': (E,), '헬리콥터': (E,), '팩토리': (E, H), '제철': (E,), '사물인터넷': (E,), '정보과학': (E,),
    '헬스케어': (M, E), '의과': (M,), '수리과학': (N,), '대기과학': (N,), '생활과학': (N,), '베이커리': (N,), '카페': (N,),
    '사범': (H,), '법과': (H,), '법정': (H,), '안보': (H,), '국방': (H,), '독일': (H,), '미국': (H,), '유럽': (H,),
    '아시아': (H,), '문화유산': (H, A), '창업': (H,), '컨설팅': (H,), '커뮤니케이션': (H, A),
    '도예': (A,), '댄스': (A,), '무도': (A, H), '요가': (A,), '과학수사': (H,), '마사': (N,),
}
# 계열 단어와 글자가 겹치는 다른 단어(문화학과의 '화학', 자유전공학과의 '공학')
NAME_WORDS = (*FIELD_KEYWORDS, '문화', '전공')
# 계열별로 계열·같은 직무 분류 단계에 넣는 Q-Net 직무분야(대분류). '' = 직무분야 없는 국가전문자격
GROUP_FIELDS = {
    H: ('', '01', '02', '03', '04', '05', '07', '09', '10', '11', '12'),
    N: ('04', '06', '12', '13', '15', '17', '18', '19', '22', '24', '26'),
    E: ('01', '09', '14', '15', '16', '17', '18', '19', '20', '21', '23', '25', '26'),
    M: ('06', '07'),
    A: ('08', '12', '19', '21', '23'),
}
# 트렌드: 최근 완결 연도의 1차(필기·1차·단일시험) 응시자 수 순위. 국가기술·국가전문 분리.
FIRST_STAGES = ('필기', '1차', '시험')
QUALGB = {'T': '국가기술자격', 'S': '국가전문자격'}   # qualgbcd → 자격구분명
TREND_YEARS, TREND_THRESHOLD = 5, 10.0      # 5년(기준연도 포함) 응시자 증감률 ±10% 넘으면 증가/감소
GRADE_NUM = re.compile(r'\s*\d급\s*')             # 국가전문 급수(1급 청소년지도사, 정수시설운영관리사2급)
GRADE_LEVELS = ('기능사', '산업기사', '기사', '기능장', '기술사', '서비스')   # grade_level 필터(국가기술)
ETC = {'code': 'ETC', 'name': '기타'}             # 직무분야(대·중)가 없는 종목 묶음
OPTION_KINDS = ('universities', 'majors', 'grades', 'job_categories', 'interest_fields', 'qualifications')


class JeogyeokjeungService:
    def __init__(self, data_dir=DEFAULT_DATA_DIR, store: DataStore | None = None):
        self.db = store or DataStore(data_dir)
        q = self.db.qualifications.values()
        self.interest_fields = {r['obligfldcd']: r['obligfldnm'] for r in q if r['obligfldcd']}   # 관심분야 = Q-Net 직무분야(대)
        self.job_categories = {r['mdobligfldcd']: r['mdobligfldnm'] for r in q if r['mdobligfldcd']}   # 희망직무 = Q-Net 직무분야(중)
        # 입력 흐름: 대학교 → 전공. 학부는 별도 입력 단계가 아니다.
        #  - 전공 목록의 학부 이름 항목(예: 첨단IT학부)을 고르면 그 학부 소속 전공 합산 추천(major_faculty)
        #  - 학부 이름이 전공 목록에 없는 학부는 '(학부 전체)' 항목으로 전공 목록에 넣는다(faculty_scope_id 를 major_id 로 받음)
        by_name = {(m['school_id'], m['major_name']): mid for mid, m in sorted(self.db.majors.items())}
        self.major_faculty, self.faculty_items = {}, {}
        for fs, f in sorted(self.db.faculties.items()):
            members = self.db.faculty_members[fs]
            mid = by_name.get((f['school_id'], f['faculty_name']))
            if mid and members - {mid}:
                self.major_faculty.setdefault(mid, fs)
            elif not mid and members:
                self.faculty_items[fs] = f
        self.faculty_of = {m: fs for fs, members in self.db.faculty_members.items() for m in members}
        # 계열 단어 → 그 단어가 이름에 들어간 학과(학과 자체 연결이 있는 학과만)
        self.keyword_majors = {k: [] for k in FIELD_KEYWORDS}
        for mid, m in sorted(self.db.majors.items()):
            if self._major_links(mid):
                for k in self._keywords(m['major_name']):
                    self.keyword_majors[k].append(mid)

    def _major_links(self, major_id):
        return [l for l in self.db.major_links.get(major_id, []) if l['basis'] in MAJOR_BASES]

    @staticmethod
    def _keywords(name):
        """이름에 들어간 계열 단어. 앞에서부터 그 자리에서 가장 긴 단어를 잡고, 잡은 글자는 다시 쓰지 않는다
        (항공서비스학과 → 항공서비스, 관광학과 → 관광, 문화학과 → 없음)"""
        found, i = [], 0
        while i < len(name):
            word = max((w for w in NAME_WORDS if name.startswith(w, i)), key=len, default='')
            if word in FIELD_KEYWORDS and word not in found:
                found.append(word)
            i += len(word) or 1
        return found

    def _groups(self, name):
        """학과 계열: 이름에 들어간 계열 단어들의 계열을 합침. 단어가 없으면 빈 집합"""
        return {g for k in self._keywords(name) for g in FIELD_KEYWORDS[k]}

    def _major_groups(self, major_id):
        """학과 계열: 학과 이름에 계열 단어가 없으면 소속 학부 이름으로 정한다(핀테크전공 → 첨단IT학부 → 공학계열)"""
        faculty = self.faculty_of.get(major_id)
        groups = self._groups(self.db.majors[major_id]['major_name'])
        if not groups and faculty:
            groups = self._groups(self.db.faculties[faculty]['faculty_name'])
        return groups

    def _fits(self, code, groups):
        """계열에 맞는 직무분야 자격인지 (계열을 모르면 모두 맞음)"""
        return not groups or any(self.db.qualifications[code]['obligfldcd'] in GROUP_FIELDS[g] for g in groups)

    def _shared_links(self, majors, share=MIN_SHARE):
        """학과들의 학과 자체 연결을 모아 share(분자, 분모) 이상 연결된 자격: (종목코드, 연결 학과 수) 많은 순 → 종목코드 순"""
        counts = {}
        for mid in majors:
            for link in self._major_links(mid):
                counts[link['jmcd']] = counts.get(link['jmcd'], 0) + 1
        return sorted(((k, n) for k, n in counts.items() if n * share[1] >= len(majors) * share[0]), key=lambda t: (-t[1], t[0]))

    def _field_candidates(self, name, exclude):
        """계열 단계: 이름 단어가 같은 학과(exclude 제외)의 공통 연결"""
        pool = sorted({mid for k in self._keywords(name) for mid in self.keyword_majors[k]} - set(exclude))
        return [(code, n / len(pool)) for code, n in self._shared_links(pool, FIELD_MIN_SHARE)] if pool else []

    def _job_category_candidates(self, codes, year):
        """후보 자격과 같은 직무 분류(중분류)의 다른 자격: 후보 순서대로 분류를 열고,
        분류 안은 최근 연도 1차 응시자 많은 순 → 종목코드 순"""
        seen, result = set(), []
        for code in codes:
            category = self.db.qualifications[code]['mdobligfldcd']
            if category and category not in seen:
                seen.add(category)
                result += sorted((k for k, q in self.db.qualifications.items() if q['mdobligfldcd'] == category),
                                 key=lambda k: (-self._first_stage_counts(k).get(year, (0,))[0], k))
        return result

    def _stage(self, v, groups):
        """추천 단계. 학과 계열에 맞지 않는 직무분야 자격은 근거와 상관없이 맨 뒤"""
        return STAGE[v['basis']] if self._fits(v['jmcd'], groups) else OFF_GROUP_STAGE

    def _diverse(self, ranked, groups):
        """단계순(같은 단계는 점수순) 목록에서 RESULT_LIMIT개를 고름: 전공 단계는 그대로 넣고, 그 뒤 단계는
        전공 단계 자격과 다른 직무 분류만 CATEGORY_LIMIT개까지(전공과 같은 분류는 제한 없음).
        모자라면 남은 계열 맞는 자격, 그다음 계열에 맞지 않는 자격 순으로 채움.
        고른 결과도 단계순"""
        picked, rest, off, per = [], [], [], {}
        major_categories = {self.db.qualifications[v['jmcd']]['mdobligfldcd'] for v in ranked if self._stage(v, groups) == 0}
        for v in ranked:
            stage = self._stage(v, groups)
            category = self.db.qualifications[v['jmcd']]['mdobligfldcd']
            if stage == OFF_GROUP_STAGE:
                off.append(v)
            elif len(picked) < RESULT_LIMIT and (stage == 0 or not category or category in major_categories
                                                  or per.get(category, 0) < CATEGORY_LIMIT):
                picked.append(v)
                per[category] = per.get(category, 0) + 1
            else:
                rest.append(v)
        picked += (rest + off)[:RESULT_LIMIT - len(picked)]
        order = {v['jmcd']: i for i, v in enumerate(ranked)}
        return sorted(picked, key=lambda v: order[v['jmcd']])

    # ---------- 입력 검증 ----------
    def _check_codes(self, p: dict, keys) -> None:
        """선택 코드 목록 검증: 중복 없음, 목록에 있는 코드, 최대 개수(직무·관심 5개)."""
        catalogs = {'job_category_codes': (self.job_categories, 5), 'interest_field_codes': (self.interest_fields, 5),
                    'owned_jmcds': (self.db.qualifications, len(self.db.qualifications))}
        for key in keys:
            catalog, maximum = catalogs[key]
            values = p.get(key, [])
            if (not isinstance(values, list) or len(values) > maximum
                    or any(not isinstance(v, str) or v not in catalog for v in values)
                    or len(set(values)) != len(values)):
                raise ValidationError(key + ': 유효한 고유 선택 코드 필요')
            p[key] = values

    def validate(self, profile: dict) -> dict:
        """전공 맞춤 추천 입력. 대학교·전공·학년은 함께 입력하거나 모두 비운다(학교 정보 없음)."""
        if not isinstance(profile, dict) or set(profile) - PROFILE_KEYS:
            raise ValidationError('알 수 없는 추천 입력 필드')
        p = dict(profile)
        for key in ('university_id', 'major_id', 'grade'):
            p[key] = p.get(key) or None
        filled = [p[k] is not None for k in ('university_id', 'major_id', 'grade')]
        if any(filled) and not all(filled):
            raise ValidationError('대학교·전공·학년은 함께 입력하거나 모두 비워 둠')
        if p['grade'] is not None and (not isinstance(p['grade'], str) or p['grade'] not in GRADES):
            raise ValidationError('grade 선택값 필요')
        self._check_codes(p, ('owned_jmcds',))
        for key, catalog in [('university_id', self.db.schools), ('major_id', {**self.db.majors, **self.faculty_items})]:
            value = p[key]
            if value is not None and (not isinstance(value, str) or value not in catalog):
                raise ValidationError(key + ': 유효하지 않거나 서비스 제외된 선택')
        major = p['major_id']
        if major and (self.db.majors.get(major) or self.faculty_items.get(major))['school_id'] != p['university_id']:
            raise ValidationError('학교·캠퍼스와 전공 불일치')
        return p

    # ---------- 선택 목록(회원가입 드롭다운) ----------
    def options(self, kind, university_id=None, query='', offset=0, limit=50, qualgbcd=None, grade_level=None,
                interest_field_code=None, job_category_code=None, include_etc=False) -> dict:
        qualgbcd, grade_level = qualgbcd or None, grade_level or None
        # 빈 조건(None)은 전체, ETC('')는 분야가 없는 종목
        field_code = '' if interest_field_code == ETC['code'] else interest_field_code or None
        job_code = '' if job_category_code == ETC['code'] else job_category_code or None
        etc = None
        if type(offset) is not int or type(limit) is not int or offset < 0 or not 1 <= limit <= 100:
            raise ValidationError('offset >= 0, 1 <= limit <= 100 필요')
        if not isinstance(query, str):
            raise ValidationError('검색어는 문자열')
        if university_id is not None and (not isinstance(university_id, str) or university_id not in self.db.schools):
            raise ValidationError('university_id: 유효하지 않거나 서비스 제외된 선택')
        if qualgbcd is not None and qualgbcd not in QUALGB:
            raise ValidationError('qualgbcd 는 T 또는 S')
        if kind == 'universities':
            # label = '학교 (캠퍼스)'. 검색은 학교 이름과 캠퍼스 이름 둘 다
            values = [{'id': s['school_id'], 'name': s['school_name'], 'campus_name': s['campus'],
                       'school_type': s['school_type'],
                       'label': f"{s['school_name']} ({s['campus']})" if s['campus'].strip() else s['school_name']}
                      for s in self.db.schools.values()]
        elif kind == 'majors':
            if not university_id:
                raise ValidationError('대학교 선택 필요')
            # 전공 + 학부 전체 항목. scope: MAJOR(전공 기준) | FACULTY(소속 전공 합산).
            # label = '전공 · 소속 학부'. 검색은 전공 이름과 소속 학부 이름 둘 다(경상 → 경상학부·회계학·경영학).
            # 정렬은 학부별로 묶어 학부 항목 먼저, 그 아래 소속 전공 가나다순.
            values = [{'id': mid, 'name': m['major_name'], 'parent_name': m['parent_name'] or m['college_name'],
                       'scope': 'FACULTY' if mid in self.major_faculty else 'MAJOR'}
                      for mid, m in self.db.majors.items() if m['school_id'] == university_id]
            values += [{'id': fs, 'name': f['faculty_name'] + ' (학부 전체)', 'parent_name': '', 'scope': 'FACULTY',
                        'group': f['faculty_name']} for fs, f in self.faculty_items.items() if f['school_id'] == university_id]
            for v in values:
                v['label'] = f"{v['name']} · {v['parent_name']}" if v['parent_name'] else v['name']
                v.setdefault('group', v['parent_name'] or v['name'])
        elif kind in ('job_categories', 'interest_fields'):
            # 자격증 상세 탐색(자격구분 → 대직무분야 → 중직무분야 → 종목)에도 쓴다. count = 조건에 맞는 종목 수(0이면 제외)
            pool = [q for q in self.db.qualifications.values()
                    if (qualgbcd is None or q['qualgbcd'] == qualgbcd)
                    and (kind == 'interest_fields' or field_code is None or q['obligfldcd'] == field_code)]
            key = 'mdobligfldcd' if kind == 'job_categories' else 'obligfldcd'
            catalog = self.job_categories if kind == 'job_categories' else self.interest_fields
            counts = {}
            for q in pool:
                counts[q[key]] = counts.get(q[key], 0) + 1
            values = [{'code': k, 'name': v, 'count': counts[k]} for k, v in catalog.items() if k in counts]
            if include_etc and '' in counts:
                etc = {**ETC, 'count': counts['']}
        elif kind == 'qualifications':
            # 자격증 검색: 국가기술(T) / 국가전문(S). 없으면 613종 전체
            if grade_level is not None and (grade_level not in GRADE_LEVELS or qualgbcd == 'S'):
                raise ValidationError('grade_level 은 국가기술 등급(' + ' / '.join(GRADE_LEVELS) + ')')
            values = [{'jmcd': k, 'jmfldnm': q['name'], 'qualgbcd': q['qualgbcd'], 'qualgbnm': q['qualgbnm'],
                       'grade_level': self._grade_level(q)}
                      for k, q in self.db.qualifications.items()
                      if (qualgbcd is None or q['qualgbcd'] == qualgbcd)
                      and (grade_level is None or self._grade_level(q) == grade_level)
                      and (field_code is None or q['obligfldcd'] == field_code)
                      and (job_code is None or q['mdobligfldcd'] == job_code)]
        elif kind == 'grades':
            values = [{'id': g, 'name': GRADE_NAMES[g]} for g in GRADES]
        else:
            raise ValidationError('알 수 없는 선택 목록: ' + str(kind))
        q = query.strip().casefold()
        label = lambda v: v.get('name', v.get('jmfldnm', ''))
        ident = lambda v: str(v.get('id', v.get('code', v.get('jmcd', ''))))
        hit = lambda v: q in label(v).casefold() or q in v.get('group', '').casefold() or q in v.get('campus_name', '').casefold()
        values = [v for v in values if hit(v)]
        if kind != 'grades':                       # 학년은 1~6학년 · 졸업 · 비재학 고정 순서
            values = sorted(values,
                            key=lambda v: (v.get('group', ''), label(v) != v.get('group') and not ident(v).startswith('FS:'), label(v),
                                           json.dumps(v, sort_keys=True, ensure_ascii=False)))
        if etc and hit(etc):                       # 기타는 항상 맨 뒤
            values.append(etc)
        for v in values:
            v.pop('group', None)
        return {'kind': kind, 'items': values[offset:offset + limit], 'total': len(values),
                'offset': offset, 'limit': limit}

    # ---------- 추천 ----------
    def recommend(self, profile: dict, today: str | None = None) -> dict:
        """전공 맞춤 추천: 대학교·전공·학년(+보유 자격)만 쓴다. 희망 직무·관심 분야는 받지 않는다.
        후보 = 전공(학과 자체 연결) → 학부(같은 학부 다른 학과 공통) → 계열(동계열 공통·이름 단어가 같은 학과 공통) → 같은 직무 분류.
        점수 = 연결 근거 + 응시 시점 + 올해 남은 시험 + 시작 등급 / 재학 중 응시 불가 등급 감점.
        학과 계열(이름으로 정한 대계열)에 맞지 않는 직무분야 자격은 전공·학부 연결이어도 맨 뒤 단계.
        recommended = 단계순(같은 단계는 점수순) 전체, items = 그중 앞에서부터 같은 직무 분류 2개까지 최대 5개.
        학교 정보가 없으면 결과 없이 needs_school_info=True (화면은 관심 분야·희망 직무 선택 안내).
        학교 정보는 있는데 학과 연결 자격이 없으면 needs_school_info=False, items=[] (화면은 학과 연결 없음 안내).
        today: 'YYYY-MM-DD'(남은 시험 회차 계산 기준). 없으면 오늘 날짜."""
        p = self.validate(profile)
        current = date.fromisoformat(today) if today else date.today()
        if not p['major_id']:
            return {'schema_version': '3', 'qualification_scope': 'QNET_MASTER_613', 'profile': p,
                    'recommendation_scope': 'NONE',
                    'recommended': [], 'owned_excluded_count': 0,
                    'grade_guidance': None, 'exam_window_basis': EXAM_WINDOW_SOURCE,
                    'personal_eligibility_verified': False, 'score_basis_date': current.isoformat(),
                    'needs_school_info': True, 'items': [], 'result_limit': RESULT_LIMIT}
        owned = set(p['owned_jmcds'])
        owned_rows = [self.db.qualifications[c] for c in sorted(owned)]
        owned |= self._lower_levels(owned_rows)            # 보유 자격과 그 하위 등급은 추천 제외
        school_type = self.db.schools.get(p.get('university_id') or '', {}).get('school_type', '')
        start = start_level(school_type, p['grade'])

        def item(code, basis):
            q = self.db.qualifications[code]
            return {'jmcd': code, 'qualification_id': 'QNET:' + code, 'jmfldnm': q['name'], 'basis': basis,
                    'exam_window': grade_exam_window(q, school_type, p['grade'], owned_rows),
                    'personal_eligibility_verified': False, 'card': self._card(code, current)}

        def scored(v, share):
            q, w, g = self.db.qualifications[v['jmcd']], v['exam_window'], p['grade']
            parts = []
            if v['basis'] in SHARE_BASES:
                parts.append(('ACADEMIC_LINK', round(SCORE[v['basis']] * share), f"{BASIS_LABEL[v['basis']]} {share:.0%}"))
            else:
                parts.append(('ACADEMIC_LINK', SCORE[v['basis']], BASIS_LABEL[v['basis']]))
            st = w['status']
            if st == 'FROM_GRADE':
                key = 'FROM_GRADE_NEXT' if g.isdigit() and w['from_grade'] - int(g) == 1 else 'FROM_GRADE_LATER'
                parts.append(('EXAM_WINDOW', SCORE[key], f"{w['from_grade']}학년부터 응시 가능"))
            elif w.get('via_owned_qualification'):
                parts.append(('EXAM_WINDOW', SCORE[st], f"보유 {self.db.qualifications[w['via_owned_qualification']]['name']}로 응시 가능"))
            else:
                parts.append(('EXAM_WINDOW', SCORE[st], {'NOW': '지금 학년 응시 가능', 'NO_RESTRICTION': '응시자격 제한 없음',
                              'CHECK_QUALIFICATION': '응시자격 개별 확인', 'AFTER_GRADUATION_EXPERIENCE': '졸업·경력 후 응시'}[st]))
            upcoming = [s for s in self.db.schedules.get(v['jmcd'], []) if s['exam_start_date'] >= current.isoformat()]
            if upcoming:
                parts.append(('UPCOMING_2026', SCORE['UPCOMING_2026'], f"남은 시험 {upcoming[0]['exam_start_date']} {upcoming[0]['exam_stage']}"))
            if q['qualgbcd'] == 'T' and level(q) == start:
                parts.append(('LEVEL_FIT', SCORE['LEVEL_FIT'], f'지금 학년에 딸 수 있는 시작 등급({start})'))
            if g.isdigit() and q['seriesnm'] in ('기술사', '기능장'):
                parts.append(('LEVEL_UNFIT', SCORE['LEVEL_UNFIT'], '재학 중에는 응시 불가한 등급(졸업·경력 후)'))
            v['score'] = sum(x[1] for x in parts)
            v['score_breakdown'] = [{'factor': f, 'points': pt, 'reason': r} for f, pt, r in parts if pt]
            return v

        # 후보: 전공(학과 자체 연결) → 학부(같은 학부 다른 학과) → 계열(동계열 공통·이름 단어가 같은 학과·같은 직무 분류) 순.
        # 앞 단계에 나온 자격은 뒤 단계에서 다시 넣지 않는다. 값 = (근거, 연결 비율)
        candidates = {}
        fac = p['major_id'] if p['major_id'] in self.faculty_items else self.major_faculty.get(p['major_id'])
        if fac:                                    # 학부 이름 항목: 소속 전공 추천 합산, 많이 겹치는 순
            scope = 'FACULTY'
            members = sorted(self.db.faculty_members[fac])
            share, best_rank = {}, {}                # 겹친 학과 수, 소속 학과 중 가장 높은 연결 순위(동점 정렬용)
            for mid in members:
                for link in self.db.major_links.get(mid, []):
                    code, rank = link['jmcd'], int(link['link_rank'])
                    share[code] = share.get(code, 0) + 1
                    best_rank[code] = min(best_rank.get(code, rank), rank)
            for code in sorted(share, key=lambda k: (-share[k], best_rank[k], k)):
                candidates[code] = ('faculty_aggregate', share[code] / len(members))
            field_name, exclude = self.db.faculties[fac]['faculty_name'] if fac in self.faculty_items \
                else self.db.majors[p['major_id']]['major_name'], members
            groups = self._groups(field_name)
        else:                                      # 전공 기준
            scope = 'MAJOR'
            for link in self._major_links(p['major_id']):
                candidates.setdefault(link['jmcd'], (link['basis'], 1.0))
            field_name, exclude = self.db.majors[p['major_id']]['major_name'], [p['major_id']]
            groups = self._major_groups(p['major_id'])
            members = sorted(self.db.faculty_members.get(self.faculty_of.get(p['major_id']), set()) - {p['major_id']})
            for code, n in self._shared_links(members) if members else []:
                candidates.setdefault(code, ('faculty_majors', n / len(members)))
            for link in self.db.major_links.get(p['major_id'], []):
                if link['basis'] == 'same_subfield' and self._fits(link['jmcd'], groups):
                    candidates.setdefault(link['jmcd'], ('same_subfield', 1.0))
        # 계열·같은 직무 분류 단계는 학과 계열에 맞는 직무분야만(동계열 공통도 같음)
        for code, ratio in self._field_candidates(field_name, exclude):
            if self._fits(code, groups):
                candidates.setdefault(code, ('related_majors', ratio))
        # 같은 직무 분류는 전공 단계 자격의 분류에서만 연다(전공 단계가 없으면 모든 후보의 분류)
        major_stage = [k for k, (basis, _) in candidates.items() if STAGE[basis] == 0]
        for code in self._job_category_candidates(major_stage or list(candidates), self._trend_year(current.isoformat())):
            if self._fits(code, groups):
                candidates.setdefault(code, ('same_job_category', 1.0))

        order = {k: i for i, k in enumerate(candidates)}
        recommended = []
        for code, (basis, ratio) in candidates.items():
            if code in owned:
                continue
            v = item(code, basis)
            if basis == 'faculty_aggregate':
                v['faculty_share'] = {'majors': share[code], 'of': len(members)}
            recommended.append(scored(v, ratio))
        recommended.sort(key=lambda v: (self._stage(v, groups), -v['score'], order[v['jmcd']]))
        grade = p['grade']
        return {'schema_version': '3', 'qualification_scope': 'QNET_MASTER_613',
                'profile': p, 'recommendation_scope': scope,
                'recommended': recommended,
                'owned_excluded_count': len(set(candidates) & owned),
                'grade_guidance': '기초 학습과 시험 과목 탐색' if grade in ('1', '2') else '학습 일정 수립 및 공식 응시요건 별도 확인',
                'exam_window_basis': EXAM_WINDOW_SOURCE, 'personal_eligibility_verified': False,
                'score_basis_date': current.isoformat(),
                'needs_school_info': False,
                'items': self._diverse(recommended, groups), 'result_limit': RESULT_LIMIT}

    def recommend_by_condition(self, conditions: dict, today: str | None = None) -> dict:
        """추천 화면에서 조건을 직접 고른 경우: 자격구분·관심 분야·희망 직무만 쓴다.
        대학교·전공·학년은 받지 않고, 학과 연결·응시 시점·학년 등급 점수(기존 합산)는 넣지 않는다.
        점수 = 희망직무 일치 +30, 관심분야 일치 +20, 올해 남은 시험 +10, 응시 조건 없음 +5.
        동점이면 최근 연도 1차 응시자 많은 순 → 종목코드 순. 보유 자격과 그 하위 등급은 제외(점수 아님)."""
        if not isinstance(conditions, dict) or set(conditions) - CONDITION_KEYS:
            raise ValidationError('조건 추천 입력은 qualgbcd · interest_field_codes · job_category_codes · owned_jmcds 만 받는다')
        p = dict(conditions)
        if p.get('qualgbcd') not in (None, *QUALGB):
            raise ValidationError('qualgbcd: T 또는 S')
        self._check_codes(p, ('job_category_codes', 'interest_field_codes', 'owned_jmcds'))
        if not p['job_category_codes'] and not p['interest_field_codes']:
            raise ValidationError('관심 분야 또는 희망 직무를 하나 이상 선택')
        current = date.fromisoformat(today) if today else date.today()
        owned_rows = [self.db.qualifications[c] for c in p['owned_jmcds']]
        owned = set(p['owned_jmcds']) | self._lower_levels(owned_rows)
        t = p.get('qualgbcd')
        year = self._trend_year(current.isoformat())
        items = []
        for code, q in self.db.qualifications.items():
            if code in owned or (t and q['qualgbcd'] != t):
                continue
            parts = []
            if q['mdobligfldcd'] in p['job_category_codes']:
                parts.append(('JOB_CATEGORY', SCORE['JOB_CATEGORY'], '희망직무 일치'))
            if q['obligfldcd'] in p['interest_field_codes']:
                parts.append(('INTEREST_FIELD', SCORE['INTEREST_FIELD'], '관심분야 일치'))
            if not parts:
                continue
            upcoming = [s_ for s_ in self.db.schedules.get(code, []) if s_['exam_start_date'] >= current.isoformat()]
            if upcoming:
                parts.append(('UPCOMING_2026', SCORE['UPCOMING_2026'], f"남은 시험 {upcoming[0]['exam_start_date']} {upcoming[0]['exam_stage']}"))
            if q['eligibility_required'] == 'N':
                parts.append(('NO_ELIGIBILITY_REQUIRED', SCORE['NO_ELIGIBILITY_REQUIRED'], '응시 조건 없음(바로 응시 가능)'))
            popular = self._first_stage_counts(code).get(year, (0,))[0]
            items.append({'jmcd': code, 'qualification_id': 'QNET:' + code, 'jmfldnm': q['name'],
                          'interest_matches': [{'type': f, 'code': q['mdobligfldcd'] if f == 'JOB_CATEGORY' else q['obligfldcd']}
                                               for f, _, _ in parts if f in ('JOB_CATEGORY', 'INTEREST_FIELD')],
                          'score': sum(x[1] for x in parts),
                          'score_breakdown': [{'factor': f, 'points': pt, 'reason': r} for f, pt, r in parts],
                          'recent_examinees': {'year': year, 'count': popular},
                          'eligibility_required': q['eligibility_required'] or None,
                          'card': self._card(code, current)})
        items.sort(key=lambda v: (-v['score'], -v['recent_examinees']['count'], v['jmcd']))
        return {'schema_version': '3', 'mode': 'CONDITION', 'conditions': p, 'items': items[:RESULT_LIMIT],
                'total_candidates': len(items), 'result_limit': RESULT_LIMIT, 'score_basis_date': current.isoformat(),
                'score_rule': '희망직무 +30, 관심분야 +20, 올해 남은 시험 +10, 응시 조건 없음 +5 / 동점: 최근 1차 응시자 많은 순'}

    def _ladder_key(self, q):
        """같은 종목 계열의 등급 사다리 (이름 줄기, 등급 순위). 국가기술: 기능사→산업기사→기사→기능장/기술사, 국가전문: 3급→1급."""
        m = re.search(r'(\d)급', q['name'])
        if m:                                               # 1·2·3급 (서비스분야·국가전문)
            return (GRADE_NUM.sub('', q['name']), -int(m.group(1)))
        name, lv = base_name(q), level(q)
        if q['qualgbnm'] == '국가기술자격' and lv in LEVELS and name.endswith(lv):
            return (name[:-len(lv)] + q['name'][len(name):], LEVELS.index(lv))   # 괄호 분야까지 같은 계열
        return None

    def _lower_levels(self, owned_rows):
        """보유 자격보다 낮은 같은 계열 등급(추천에서 제외)."""
        own = [k for k in map(self._ladder_key, owned_rows) if k]
        return {c for c, q in self.db.qualifications.items()
                for k in [self._ladder_key(q)] if k and any(k[0] == o[0] and k[1] < o[1] for o in own)}

    # ---------- 트렌드 ----------
    def _first_stage_counts(self, code):
        """연도별 1차 응시자 {year: (examinees, passers, stage)} — 필기 > 1차 > 시험 순으로 그 종목의 첫 단계."""
        by = {}
        for r in self.db.pass_rates.get(code, []):
            if r['exam_stage'] in FIRST_STAGES:
                y = int(r['exam_year']); rank = FIRST_STAGES.index(r['exam_stage'])
                if y not in by or rank < by[y][3]:
                    by[y] = (int(r['examinees']), int(r['passed']), r['exam_stage'], rank)
        return {y: v[:3] for y, v in by.items()}

    def _trend_year(self, today=None):
        current = date.fromisoformat(today) if today else date.today()
        years = {int(r['exam_year']) for rows in self.db.pass_rates.values() for r in rows}
        return max(y for y in years if y < current.year)       # 올해는 집계 중 → 최근 완결 연도

    def _trend_item(self, code, year):
        counts = self._first_stage_counts(code)
        if year not in counts:
            return None
        q = self.db.qualifications[code]
        series = [{'year': y, 'examinees': counts[y][0]} for y in range(year - TREND_YEARS + 1, year + 1) if y in counts]
        base = counts.get(year - TREND_YEARS + 1)
        change = percent(counts[year][0] - base[0], base[0], 1) if base else None
        label = ('NEW_OR_SHORT_HISTORY' if change is None else 'UP' if change > TREND_THRESHOLD
                 else 'DOWN' if change < -TREND_THRESHOLD else 'STEADY')
        n, k, stage = counts[year]
        return {'jmcd': code, 'jmfldnm': q['name'], 'qualgbcd': q['qualgbcd'], 'grade_level': self._grade_level(q),
                'interest_field_code': q['obligfldcd'], 'interest_field_name': q['obligfldnm'],
                'year': year, 'exam_stage': stage, 'examinees': n, 'passers': k, 'pass_rate_pct': percent(k, n),
                'five_year': series, 'five_year_change_percent': change, 'trend': label}

    @staticmethod
    def _grade_level(q):
        # DB qualifications.grade_level과 같은 판정. 국가전문은 등급 없음
        return level(q) if q['qualgbcd'] == 'T' else None

    def trends(self, qualgbcd='T', grade_level=None, interest_field_code=None, year=None, limit=20, today=None):
        """최근 완결 연도 응시자 많은 순. qualgbcd: T(국가기술) | S(국가전문)."""
        if qualgbcd not in QUALGB:
            raise ValidationError('qualgbcd 는 T 또는 S')
        if grade_level is not None and (grade_level not in GRADE_LEVELS or qualgbcd == 'S'):
            raise ValidationError('grade_level 은 국가기술 등급(' + ' / '.join(GRADE_LEVELS) + ')')
        if interest_field_code is not None and interest_field_code not in self.interest_fields:
            raise ValidationError('interest_field_code: 유효한 관심분야 코드 필요')
        if type(limit) is not int or not 1 <= limit <= 100:
            raise ValidationError('1 <= limit <= 100 필요')
        year = int(year) if year else self._trend_year(today)
        items = []
        for code, q in self.db.qualifications.items():
            if q['qualgbcd'] != qualgbcd:
                continue
            if grade_level and self._grade_level(q) != grade_level:
                continue
            if interest_field_code and q['obligfldcd'] != interest_field_code:
                continue
            it = self._trend_item(code, year)
            if it:
                items.append(it)
        items.sort(key=lambda x: (-x['examinees'], x['jmcd']))
        for i, it in enumerate(items, 1):
            it['rank'] = i
        basis = f'{year}년 1차(필기·1차·단일시험) 실제 응시자 수'
        return {'year': year, 'qualgbcd': qualgbcd, 'grade_level': grade_level,
                'interest_field_code': interest_field_code, 'basis': basis,
                'total': len(items), 'items': items[:limit],
                'trend_rule': (f'기준연도를 포함한 최근 {TREND_YEARS}개 연도 중 첫해 대비 응시자 증감률이 '
                               f'±{TREND_THRESHOLD:g}% 범위를 벗어나면 UP/DOWN, 범위 안이면 STEADY. '
                               '첫해 자료가 없거나 응시자 수가 0이면 NEW_OR_SHORT_HISTORY')}

    # ---------- 자격증 상세 ----------
    QUALIFICATION_COLUMNS = ('jmcd', 'eng_name', 'qualgbcd', 'obligfldcd', 'mdobligfldcd', 'related_ministry', 'summary',
                             'summary_basis', 'overview', 'job_description', 'career_outlook', 'conducting_agency',
                             'related_majors', 'exam_method', 'exam_subjects', 'eligibility', 'eligibility_required',
                             'eligibility_summary', 'eligibility_rule_key', 'fee_written', 'fee_practical', 'fee_note',
                             'schedule_type')

    def _qualification_view(self, q):
        """DB qualifications 컬럼 이름으로 돌려준다(+ 화면용 이름 qualgbnm · interest_field_name · job_category_name)."""
        v = {k: q[k] for k in self.QUALIFICATION_COLUMNS}
        v.update(jmfldnm=q['name'], exam_standard=q['pass_criteria'], grade_level=self._grade_level(q),
                 qualgbnm=q['qualgbnm'], interest_field_name=q['obligfldnm'], job_category_name=q['mdobligfldnm'])
        return v

    def _card(self, code, current):
        """추천 카드 표시값: 한 줄 소개, 최근 연도 합격률, 다음 접수 회차, 가장 가까운 시험 (상세 화면과 같은 기준)."""
        q = self.db.qualifications[code]
        sch = [dict(r, schedule_id=f'{code}:{i}', **self.schedule_status(r, current))
               for i, r in enumerate(self.db.schedules.get(code, []))]
        active = sorted((s_ for s_ in sch if s_['exam_status'] != 'ENDED'), key=lambda s_: s_['exam_start_date'])
        reg = [s_ for s_ in active if s_['exam_status'] == 'UPCOMING' and s_['registration_status'] != 'CLOSED']
        rates = self.db.pass_rates.get(code, [])
        year = max((int(r['exam_year']) for r in rates), default=None)
        latest = sorted(({'exam_stage': r['exam_stage'], 'examinees': int(r['examinees']), 'passers': int(r['passed']),
                          'pass_rate_pct': percent(int(r['passed']), int(r['examinees']))}
                         for r in rates if int(r['exam_year']) == year), key=lambda r: STAGE_ORDER.get(r['exam_stage'], 99))
        return {'qualgbcd': q['qualgbcd'], 'qualgbnm': q['qualgbnm'], 'grade_level': self._grade_level(q),
                'job_category_name': q['mdobligfldnm'], 'interest_field_name': q['obligfldnm'], 'summary': q['summary'],
                'pass_rate_latest': {'year': year, 'items': latest} if latest else None,
                'next_registration': reg[0] if reg else None, 'nearest_exam': active[0] if active else None}

    @staticmethod
    def schedule_status(r: dict, current: date) -> dict:
        """기준일 대비 일정 상태. 지난 시험은 응시 불가 → ENDED, D-Day는 예정 시험만."""
        today = current.isoformat()
        start, end = r['exam_start_date'], r['exam_end_date']
        if end < today:
            st, label = 'ENDED', '종료'
        elif start <= today:
            st, label = 'IN_PROGRESS', f'시험 기간 중(~{end})'
        else:
            st, label = 'UPCOMING', f"D-{(date.fromisoformat(start) - current).days}"
        rs, re_ = r.get('registration_start_date', ''), r.get('registration_end_date', '')
        vs, ve = r.get('vacancy_registration_start_date', ''), r.get('vacancy_registration_end_date', '')
        if not rs or not re_:
            reg = 'UNKNOWN'
        elif today < rs:
            reg = 'NOT_OPEN'
        elif today <= re_:
            reg = 'OPEN'
        elif vs and today < vs:
            reg = 'VACANCY_NOT_OPEN'        # 정기 접수 끝, 빈자리 접수 전
        elif vs and today <= ve:
            reg = 'VACANCY_OPEN'            # 빈자리 접수 중
        else:
            reg = 'CLOSED'
        return {'exam_status': st, 'dday_label': label, 'registration_status': reg}

    def qualification_detail(self, jmcd: str, today: str | None = None) -> dict:
        code = str(jmcd).strip().upper().removeprefix('QNET:').zfill(4)
        q = self.db.qualifications.get(code)
        if not q:
            raise NotFoundError('Q-Net 613종 원장에 없는 종목: ' + str(jmcd))
        current = date.fromisoformat(today) if today else date.today()
        schedules = [dict(r, schedule_id=f'{code}:{i}', **self.schedule_status(r, current))
                     for i, r in enumerate(self.db.schedules.get(code, []))]
        upcoming = [s_ for s_ in schedules if s_['exam_status'] in ('UPCOMING', 'IN_PROGRESS')]
        # 다음 회차 = 아직 접수할 수 있는(접수 전·접수 중) 가장 가까운 예정 시험
        applicable = sorted((s_ for s_ in schedules if s_['exam_status'] == 'UPCOMING' and s_['registration_status'] != 'CLOSED'),
                            key=lambda s_: s_['exam_start_date'])
        rates = []
        for r in self.db.pass_rates.get(code, []):
            n, k = int(r['examinees']), int(r['passed'])
            a = int(r['applicants']) if r.get('applicants') else None
            rates.append({'year': int(r['exam_year']), 'exam_stage': r['exam_stage'], 'applicants': a, 'examinees': n, 'passers': k,
                          'attendance_rate_percent': percent(n, a, 1),
                          'pass_rate_pct': percent(k, n),
                          'data_source': r['source_type'], 'source_url': r['source_url']})
        rates.sort(key=lambda r: (r['year'], STAGE_ORDER.get(r['exam_stage'], 99), r['exam_stage']))
        # 화면 순서: 진행 중·예정 회차를 시험일 가까운 순으로 먼저, 끝난 회차는 최근 것부터 뒤에
        active = sorted((s_ for s_ in schedules if s_['exam_status'] != 'ENDED'), key=lambda s_: s_['exam_start_date'])
        ended = sorted((s_ for s_ in schedules if s_['exam_status'] == 'ENDED'),
                       key=lambda s_: s_['exam_start_date'], reverse=True)
        schedules = active + ended
        by_id = {s_['schedule_id']: s_ for s_ in schedules}
        latest_year = max((r['year'] for r in rates), default=None)
        rounds = {}                      # 화면용: 같은 회차의 필기·실기(1차·2차…)를 한 줄로
        for s_ in sorted(schedules, key=lambda s_: (s_['exam_start_date'], STAGE_ORDER.get(s_['exam_stage'], 99))):
            rounds.setdefault(s_['exam_round'], []).append(s_['schedule_id'])
        rules = self.db.eligibility_rules.get(q['eligibility_rule_key'], [])
        eligibility = {'required': {'Y': True, 'N': False}.get(q['eligibility_required']), 'summary': q['eligibility_summary'],
                       'conditions': [{'type': r['condition_type'], 'text': r['condition_text']} for r in rules],
                       'note': ('조건 중 하나만 충족하면 응시 가능. 관련학과·실무경력 인정 범위는 큐넷 응시자격 자가진단으로 확인'
                                if rules else ''),
                       'source_url': 'https://www.q-net.or.kr/crf006.do?id=crf00603',
                       'personal_eligibility_verified': False}
        return {'jmcd': code, 'qualification_id': 'QNET:' + code, 'qualification': self._qualification_view(q),
                'grade_level': self._grade_level(q),
                'eligibility': eligibility,
                'schedule_rounds': [{'exam_round': k, 'schedule_ids': v} for k, v in rounds.items()],
                'pass_rate_years': sorted({r['year'] for r in rates}, reverse=True),
                'schedules_2026': schedules, 'schedule_status': 'AVAILABLE' if schedules else 'NOT_ACQUIRED',
                'schedule_basis_date': current.isoformat(),
                'next_schedule_id': applicable[0]['schedule_id'] if applicable else None,
                'next_registration': by_id[applicable[0]['schedule_id']] if applicable else None,
                'nearest_exam': active[0] if active else None,
                'remaining_2026_count': len(upcoming),
                'applicable_2026_count': len(applicable),
                'remaining_2026_note': ('' if applicable or not schedules else
                                        '2026년 접수 가능한 남은 회차 없음(다음 연도 일정 공고 전)'),
                'pass_rate_latest': ({'year': latest_year,
                                      'items': [r for r in rates if r['year'] == latest_year]} if rates else None),
                'pass_rates': rates, 'pass_rate_status': 'AVAILABLE' if rates else 'NOT_ACQUIRED',
                'trend': self._detail_trend(code, q, current),
                'pass_rate_definition': '합격자수 / 실제 응시자수 × 100 (접수자 아님)'}

    def _detail_trend(self, code, q, current):
        """자격증 상세용: 이 종목의 최근 5년 흐름 + 같은 유형(국가기술/국가전문) 안 순위."""
        year = self._trend_year(current.isoformat())
        it = self._trend_item(code, year)
        if not it:
            return None
        ranked = self.trends(q['qualgbcd'], year=year, limit=100)
        same = [c for c, qq in self.db.qualifications.items() if qq['qualgbcd'] == q['qualgbcd']]
        rank = 1 + sum(1 for c in same if (self._trend_item(c, year) or {}).get('examinees', -1) > it['examinees'])
        return dict(it, rank_in_type=rank, type_total=ranked['total'])

    # ---------- 오늘의 사자성어 ----------
    def daily_idiom(self, today: str | None = None) -> dict | None:
        """한국시간 오늘 날짜의 사자성어. 기준일(IDIOM_CYCLE_START)에 1번, 그다음 날 2번 … 순서대로 하루 1개씩,
        목록 길이(50)를 주기로 돈다. 로그인·회원·화면과 관계없이 같은 날짜면 같은 결과. 목록이 비면 None.
        today: 'YYYY-MM-DD'(한국시간). 없으면 오늘 날짜."""
        items = self.db.daily_idioms
        if not items:
            return None
        current = date.fromisoformat(today) if today else date.today()
        index = (current - IDIOM_CYCLE_START).days % len(items)
        r = items[index]
        return {'date': current.isoformat(), 'display_order': int(r['display_order']), 'idiom': r['idiom'],
                'hanja': r['hanja'], 'meaning': r['meaning'], 'cycle_days': len(items)}
