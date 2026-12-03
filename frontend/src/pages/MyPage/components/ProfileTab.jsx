import { useCallback, useEffect, useState } from 'react';
import { Link, useBlocker } from 'react-router-dom';
import { checkNickname } from '@/api/authApi';
import { getOptions } from '@/api/optionApi';
import { getMyProfile, updateMyProfile } from '@/api/userApi';
import FieldError from '@/components/common/FieldError';
import SearchSelect from '@/components/common/SearchSelect';
import RankBadge from '@/components/passstory/RankBadge';
import { errorMessage } from '@/components/passstory/utils';
import { GRADES } from '@/constants/grades';
import { CardSkeleton } from '@/pages/MyPage/components/MyPageSkeleton';
import LeaveModal from '@/pages/PassStory/components/LeaveModal';
import { MESSAGES, nicknameError } from '@/utils/authRules';

const gradeLabel = (value) => GRADES.find((g) => g.value === value)?.label ?? '';
const optionLabel = (item) => item.label ?? item.name;
const fetchUniversities = (query) => getOptions('universities', { query, limit: 20 });
const fetchQualifications = (query) => getOptions('qualifications', { query, limit: 20 });

// shortcut: 학부 전체(FACULTY) 항목은 college_id, 전공(MAJOR) 항목은 major_id로 저장 — 팀 규칙 확정 전 기본값 (kiwan.md Q12)
const schoolIds = (item) =>
  item.scope === 'FACULTY'
    ? { college_id: Number(item.id), major_id: null }
    : { college_id: null, major_id: Number(item.id) };

function toForm(p) {
  return {
    nickname: p.nickname,
    noSchool: p.university_id == null,
    university_id: p.university_id,
    university_name: p.university_name ?? '',
    college_id: p.college_id,
    major_id: p.major_id,
    major_name: p.major_name ?? '',
    grade: p.grade ?? '',
    owned: p.owned_certificates.map((c) => ({ jmcd: c.jmcd, name: c.jmfldnm ?? c.cert_name })),
  };
}

function validate(f) {
  if (f.nickname.trim().length < 2 || f.nickname.trim().length > 10) return '닉네임은 2~10자로 입력해 주세요.';
  if (!f.noSchool && (!f.university_id || (!f.college_id && !f.major_id) || !f.grade)) {
    return '대학교·전공·학년을 모두 선택하거나 "학교 정보 없음"을 선택해 주세요.';
  }
  return '';
}

export default function ProfileTab() {
  const [profile, setProfile] = useState(null);
  const [form, setForm] = useState(null); // null이면 보기 모드
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [nickMsg, setNickMsg] = useState(null); // { ok, text }
  const [checkedNickname, setCheckedNickname] = useState(null); // 중복 확인을 통과한 닉네임
  const [confirmCancel, setConfirmCancel] = useState(false); // 취소 버튼 확인 팝업

  useEffect(() => {
    getMyProfile()
      .then(setProfile)
      .catch((e) => setError(errorMessage(e)));
  }, []);

  // 수정 중 바뀐 내용이 있으면 뒤로가기·다른 탭/메뉴 이동을 막고 확인 팝업
  const dirty = !!form && JSON.stringify(form) !== JSON.stringify(toForm(profile));
  const blocker = useBlocker(() => dirty);

  // 새로고침·탭 닫기는 브라우저 기본 확인창
  useEffect(() => {
    if (!dirty) return undefined;
    const warn = (e) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const nicknameChanged = form && form.nickname.trim() !== profile.nickname;

  const handleCheckNickname = async () => {
    const value = form.nickname.trim();
    const ruleError = nicknameError(value);
    if (ruleError) {
      setNickMsg({ ok: false, text: ruleError });
      return;
    }
    if (!nicknameChanged) {
      setNickMsg({ ok: true, text: '현재 사용 중인 닉네임입니다.' });
      return;
    }
    try {
      const { available } = await checkNickname(value);
      setCheckedNickname(available ? value : null);
      setNickMsg({ ok: available, text: available ? MESSAGES.nicknameAvailable : MESSAGES.nicknameTaken });
    } catch (e) {
      setNickMsg({ ok: false, text: errorMessage(e) });
    }
  };

  const universityId = form?.university_id;
  const fetchMajors = useCallback(
    (query) => getOptions('majors', { university_id: universityId, query, limit: 50 }),
    [universityId],
  );

  const update = (patch) => setForm((f) => ({ ...f, ...patch }));

  const addOwned = (entry) =>
    setForm((f) =>
      f.owned.some((o) => o.jmcd === entry.jmcd && o.name === entry.name) ? f : { ...f, owned: [...f.owned, entry] },
    );

  const save = async (e) => {
    e.preventDefault();
    const message = validate(form);
    if (message) {
      setError(message);
      return;
    }
    if (nicknameChanged && checkedNickname !== form.nickname.trim()) {
      setError(MESSAGES.nicknameNotChecked);
      return;
    }
    const request = {
      nickname: form.nickname.trim(),
      university_id: form.noSchool ? null : form.university_id,
      college_id: form.noSchool ? null : form.college_id,
      major_id: form.noSchool ? null : form.major_id,
      grade: form.noSchool ? null : form.grade,
      owned_jmcds: form.owned.filter((o) => o.jmcd).map((o) => o.jmcd),
      owned_cert_names: form.owned.filter((o) => !o.jmcd).map((o) => o.name),
    };
    try {
      setProfile(await updateMyProfile(request));
      setForm(null);
      setError('');
      setNotice('회원정보가 저장되었습니다.');
    } catch (err) {
      setError(errorMessage(err, { DUPLICATE: '이미 사용 중인 닉네임입니다.' }));
    }
  };

  if (!profile) return error ? <p className="field-error">{error}</p> : <CardSkeleton lines={6} />;

  if (!form) {
    return (
      <section className="mypage-card">
        <h2 className="mypage-title">회원정보</h2>
        {notice && (
          <p role="status" className="mypage-ok">
            ✓ {notice}
          </p>
        )}
        <dl className="mypage-dl">
          <dt>이메일</dt>
          <dd>{profile.email}</dd>
          <dt>이름</dt>
          <dd>{profile.name}</dd>
          <dt>닉네임</dt>
          <dd>{profile.nickname}</dd>
          <dt>저격 등급</dt>
          <dd>
            <RankBadge rank={profile.current_rank} />
          </dd>
          <dt>학력</dt>
          <dd>
            {profile.university_id == null
              ? '학교 정보 없음'
              : `${profile.university_name ?? ''} ${profile.major_name ?? ''} ${gradeLabel(profile.grade)}`}
          </dd>
          <dt>보유 자격증</dt>
          <dd>
            {profile.owned_certificates.length === 0 ? (
              '없음'
            ) : (
              <span className="mypage-tags">
                {profile.owned_certificates.map((c) =>
                  // 예전에 직접 입력한 자격증(jmcd 없음)은 상세 페이지가 없어 글자만
                  c.jmcd ? (
                    <Link key={c.jmcd} to={`/qualifications/${c.jmcd}`} className="mypage-tag">
                      {c.jmfldnm}
                    </Link>
                  ) : (
                    <span key={`:${c.cert_name}`} className="mypage-tag">
                      {c.cert_name}
                    </span>
                  ),
                )}
              </span>
            )}
          </dd>
        </dl>
        <div className="mypage-actions">
          <button
            type="button"
            className="btn btn--primary"
            onClick={() => {
              setForm(toForm(profile));
              setNotice('');
              setError('');
              setNickMsg(null);
              setCheckedNickname(null);
            }}
          >
            ✎ 정보 수정
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="mypage-card">
      <h2 className="mypage-title">회원정보 수정</h2>
      <form onSubmit={save} noValidate>
        <div className="mypage-block">
          <p className="mypage-field">
            <span className="mypage-label">이메일</span>
            <span>{profile.email} (변경 불가)</span>
          </p>
          <p className="mypage-field mypage-field--half">
            <label htmlFor="profile-nickname" className="mypage-label ps-required">
              닉네임
            </label>
            <span className="mypage-inline">
              <input
                id="profile-nickname"
                maxLength={10}
                value={form.nickname}
                onChange={(e) => {
                  update({ nickname: e.target.value });
                  setNickMsg(null);
                }}
              />
              <button type="button" className="btn" onClick={handleCheckNickname}>
                중복 확인
              </button>
            </span>
            {nickMsg && (
              <span role="status" className={nickMsg.ok ? 'mypage-ok' : 'field-error'}>
                {nickMsg.text}
              </span>
            )}
          </p>
        </div>

        <fieldset className="mypage-block">
          <legend className="mypage-section">학력 및 관심 정보</legend>
          <label className="mypage-check">
            <input type="checkbox" checked={form.noSchool} onChange={(e) => update({ noSchool: e.target.checked })} />
            대학교 다닌 적 없음 (체크하면 대학교 및 전공 정보를 입력하지 않아도 됩니다.)
          </label>
          {!form.noSchool && (
            <>
              <div className="mypage-field mypage-field--half">
                <span className="mypage-label">대학교</span>
                <SearchSelect
                  placeholder="대학교 검색"
                  fetchOptions={fetchUniversities}
                  getLabel={optionLabel}
                  onSelect={(item) =>
                    update({
                      university_id: Number(item.id),
                      university_name: optionLabel(item),
                      college_id: null,
                      major_id: null,
                      major_name: '',
                    })
                  }
                />
                {form.university_name && <p className="mypage-picked">선택: {form.university_name}</p>}
              </div>
              <div className="mypage-row">
                <div className="mypage-field">
                  <span className="mypage-label">전공</span>
                  {/* 대학교가 바뀌면 검색 입력을 비우기 위해 key로 다시 마운트 */}
                  <SearchSelect
                    key={form.university_id ?? 'none'}
                    placeholder="전공 검색"
                    disabled={!form.university_id}
                    fetchOptions={fetchMajors}
                    getLabel={optionLabel}
                    onSelect={(item) => update({ ...schoolIds(item), major_name: optionLabel(item) })}
                  />
                  {form.major_name && <p className="mypage-picked">선택: {form.major_name}</p>}
                </div>
                <p className="mypage-field">
                  <label htmlFor="profile-grade" className="mypage-label">
                    학년
                  </label>
                  <select id="profile-grade" value={form.grade} onChange={(e) => update({ grade: e.target.value })}>
                    <option value="">선택</option>
                    {GRADES.map((g) => (
                      <option key={g.value} value={g.value}>
                        {g.label}
                      </option>
                    ))}
                  </select>
                </p>
              </div>
            </>
          )}
        </fieldset>

        <fieldset className="mypage-block">
          <legend className="mypage-section">보유 자격증</legend>
          <ul className="mypage-tags mypage-tags--box">
            {form.owned.length === 0 && <li className="mypage-muted">아래에서 자격증을 검색해 추가하세요.</li>}
            {form.owned.map((o) => (
              <li key={`${o.jmcd ?? ''}:${o.name}`} className="mypage-tag">
                {o.name}
                <button
                  type="button"
                  aria-label={`${o.name} 삭제`}
                  onClick={() => update({ owned: form.owned.filter((x) => x !== o) })}
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
          <div className="mypage-field mypage-field--half">
            <span className="mypage-label">자격증 검색으로 추가</span>
            <SearchSelect
              placeholder="자격증 명칭 검색 (예: 빅데이터분석기사)"
              fetchOptions={fetchQualifications}
              getLabel={(item) => item.jmfldnm}
              onSelect={(item) => addOwned({ jmcd: item.jmcd, name: item.jmfldnm })}
              clearOnSelect
            />
          </div>
        </fieldset>

        <FieldError message={error} />
        <div className="mypage-actions">
          <button type="button" className="btn" onClick={() => (dirty ? setConfirmCancel(true) : setForm(null))}>
            취소
          </button>
          <button type="submit" className="btn btn--primary">
            ✎ 수정 완료
          </button>
        </div>
      </form>
      {(blocker.state === 'blocked' || confirmCancel) && (
        <LeaveModal
          title="수정 중인 회원정보가 있어요"
          message="지금 나가면 수정한 내용이 저장되지 않습니다. 정말 나가시겠습니까?"
          stayLabel="✎ 계속 수정하기"
          onLeave={() => {
            setConfirmCancel(false);
            if (blocker.state === 'blocked') blocker.proceed();
            else setForm(null);
          }}
          onStay={() => {
            setConfirmCancel(false);
            if (blocker.state === 'blocked') blocker.reset();
          }}
        />
      )}
    </section>
  );
}
