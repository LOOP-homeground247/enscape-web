# 영수짝 웹 API 명세

재무회계팀 웹이 서버에 요청할 API입니다. 화면은 `/api/web`으로 요청하고, Next.js가 이 경로를 백엔드로 프록시합니다.

모바일 등록 API(`/api/auth`, `/api/receipts` 등)는 `enscape-app/docs/API.md`를 따릅니다. 이 문서는 웹 검증 화면에 필요한 API만 다룹니다.

## 공통

- Base URL: `/api/web`
- 인증: 로그인 후 발급된 JWT를 `Authorization: Bearer <token>`으로 보냅니다. 같은 토큰을 `yeongsujjak_web_token` 쿠키에도 담아 화면 진입을 확인합니다.
- 응답 형식: `application/json`
- 파일 업로드: `multipart/form-data`
- 오류 형식:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "아이디 또는 비밀번호를 확인해 주세요."
  }
}
```

| HTTP | code | 의미 |
| --- | --- | --- |
| 400 | `VALIDATION_ERROR` | 요청 값 오류 |
| 401 | `UNAUTHORIZED` | 인증 필요, 로그인 실패, 관리자 인증 실패 |
| 403 | `FORBIDDEN` | 권한 없음 |
| 404 | `NOT_FOUND` | 대상 없음 |
| 409 | `CONFLICT` | 이미 검증 완료되었거나 수정 요청이 진행 중 |

카드번호와 카드 소유자는 요청·응답·저장 대상이 아닙니다.

읽지 못한 금액·식별값은 `null`입니다. `0`으로 채우지 않습니다. 화면은 `null`을 `미기재` 또는 `미확인`으로 표시합니다.

### 상태

| 값 | 의미 |
| --- | --- |
| `검증 대기` | 비교 결과 문제가 없고 재무 확인 전 |
| `확인 필요` | 불일치, 누락, 수정 요청 등 재무 확인이 필요 |
| `검증 완료` | 재무팀이 원본과 비교 결과를 확인함 |

사원 상태는 연결된 영수증 중 `확인 필요`가 있으면 `확인 필요`, 아니면 `검증 대기`가 있으면 `검증 대기`, 모두 완료면 `검증 완료`입니다. 연결된 영수증이 없으면 `확인 필요`입니다.

### 비교 규칙

서버는 아래 규칙으로 `reason`을 만들고 상태를 정합니다.

- AI 분석값과 직원 제출값이 다른 `사업자등록번호`, `결제일자`, `총 결제금액`, `공급가액`, `면세 제외액`, `부가세`, `비용처리 금액`
- AI 분석값과 ERP 전표값이 다른 같은 금액·식별 항목
- 거래처와 사업자등록번호가 모두 ERP와 다르면 `ERP 거래처 확인`
- AI의 사업자등록번호, 부가세, 공급가액, 면세 제외액이 없으면 `영수증 필수 항목/세금 구분 확인`
- 추가 증빙이 필수인데 첨부가 없으면 `추가 증빙 누락`
- ERP 연결이 없으면 `전표 매칭 필요`
- 직원 제출값의 `총액 !== 공급가액 + 면세 제외액 + 부가세`이면 `합계 산식 불일치`
- 직원 수정 요청이 진행 중이면 `직원 수정 요청 진행 중`을 앞에 붙입니다

이미 `검증 완료`이고 새 이슈가 없으면 완료 상태를 유지합니다.

## 인증

JWT는 HS256으로 서명합니다. 비밀키는 환경 변수 `JWT_SECRET`입니다. 프론트와 백엔드의 `JWT_SECRET`은 같아야 합니다. 로컬 개발에서 값이 없으면 개발용 기본값을 사용합니다. 운영에서는 반드시 별도 값을 넣습니다.

토큰 유효 기간은 7일입니다. 페이로드에는 `sub`, `employeeId`, `name`, `department`, `role`, `admin`, `iat`, `exp`를 넣습니다.

로그인 성공 시 JSON으로 토큰을 반환하고, `HttpOnly` 쿠키 `yeongsujjak_web_token`에도 같은 JWT를 저장합니다.

목업 데모 계정:

| 구분 | 아이디 | 비밀번호 |
| --- | --- | --- |
| 앱 가입 사용자 | 앱에서 만든 아이디 | 가입 비밀번호 |
| 일반 사원 | `1001` ~ `1006` | `1234` |
| 관리자 | `9001` | `1234` |

### `POST /api/web/auth/login`

아이디와 비밀번호를 확인합니다. 앱에서 가입한 사용자도 같은 API로 로그인합니다. `role`이 `admin`이면 관리자 화면용 토큰을, `employee`이면 일반 사원 화면용 토큰을 발급합니다.

요청:

```json
{
  "username": "1001",
  "password": "1234",
  "role": "employee"
}
```

| 필드 | 규칙 |
| --- | --- |
| `username` | 필수. 앱 가입 아이디, 시드 사원 아이디, 관리자 `9001` |
| `password` | 필수 |
| `role` | `employee` 또는 `admin` |

일반 사원 응답 `200`:

```json
{
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "tokenType": "Bearer",
  "expiresIn": 604800,
  "user": {
    "id": "1001",
    "employeeId": "1001",
    "name": "김○○",
    "department": "P&C팀",
    "role": "일반 사원",
    "admin": false
  }
}
```

관리자로 로그인하면 `user.admin`은 `true`, `user.role`은 `관리자`, `user.department`는 `재무회계팀`입니다.

아이디 또는 비밀번호가 틀리면 `401 UNAUTHORIZED`와 `아이디 또는 비밀번호를 확인해 주세요.`를 반환합니다.

### `POST /api/web/auth/logout`

쿠키의 JWT를 삭제합니다.

응답 `200`:

```json
{
  "ok": true
}
```

### 인증이 필요한 요청

보호 API는 아래 중 하나로 요청자를 식별합니다.

1. `Authorization: Bearer <JWT>`
2. 쿠키 `yeongsujjak_web_token`

토큰이 없거나 서명이 틀리거나 만료되면 `401 UNAUTHORIZED`입니다. 일반 사원은 본인 영수증만 조회합니다.

## 현재 사용자

### `GET /api/web/me`

헤더의 사용자 정보를 채웁니다.

응답:

```json
{
  "id": "1001",
  "employeeId": "1001",
  "name": "김○○",
  "department": "P&C팀",
  "role": "일반 사원",
  "admin": false
}
```

## 기준정보

### `GET /api/web/catalog`

필터에 쓰는 기간, 부서, 사용 지역, 사원 목록을 반환합니다. 인증 없이 호출할 수 있습니다. 앱 사용자가 로그인한 상태로 호출하면 본인 모바일 영수증의 월·부서만 반환하고, 사용 지역은 `미확인`입니다.

응답:

```json
{
  "months": ["2026-09", "2026-10", "2026-11"],
  "departments": ["P&C팀", "SW개발1팀"],
  "regions": ["서울특별시", "경기도 용인시", "미확인"],
  "people": [
    {
      "id": "1001",
      "name": "김○○",
      "dept": "P&C팀"
    }
  ]
}
```

## 일괄 검사

### `GET /api/web/batch`

최근 일괄 검사 상태를 반환합니다. 서버 기동 시 한 번 검사를 수행한 상태로 시작합니다.

응답:

```json
{
  "running": false,
  "checkedAt": "2026. 12. 19. 오후 4:10:00",
  "number": 1,
  "rawRowCount": 495,
  "slipCount": 7,
  "receiptCount": 12,
  "sourceScope": "원본 전표 전체 495행을 사전 등록했습니다."
}
```

### `POST /api/web/batch`

관리자만 호출합니다. 등록된 영수증 전체를 비교 규칙으로 다시 검사합니다.

응답 `200`: `GET /api/web/batch`와 같은 형식입니다.

## 사원별 검증 목록

### `GET /api/web/people`

관리자만 호출합니다. 대시보드, AI 분석 결과, 전표 비교, 검증 확인 화면이 같은 목록을 사용합니다.

쿼리:

| 이름 | 설명 |
| --- | --- |
| `month` | `YYYY-MM` 또는 생략 |
| `dept` | 부서명 또는 생략 |
| `region` | 사용 지역. `미확인` 포함 |
| `status` | `검증 대기`, `확인 필요`, `검증 완료` |
| `q` | 사원명, 부서, 전표번호 |

응답:

```json
{
  "items": [
    {
      "id": "1001",
      "name": "김○○",
      "dept": "P&C팀",
      "slipCount": 2,
      "erpCostRowCount": 18,
      "receiptCount": 7,
      "issueCount": 3,
      "doneCount": 0,
      "status": "확인 필요",
      "unlinked": false
    }
  ]
}
```

`unlinked`는 연결된 영수증이 없고 ERP 원본 행만 있는 사원입니다.

## 사원 상세

### `GET /api/web/people/:id`

관리자만 호출합니다.

쿼리: `month`, `region`, `status`, `slip`, `q`

응답:

```json
{
  "person": {
    "id": "1001",
    "name": "김○○",
    "dept": "P&C팀"
  },
  "status": "확인 필요",
  "slipCount": 2,
  "receiptCount": 7,
  "slips": ["20260913-0001", "20261012-0013"],
  "regions": ["서울특별시", "미확인"],
  "receipts": []
}
```

`receipts` 항목은 영수증 목록 항목과 같습니다.

## 영수증 목록

### `GET /api/web/receipts`

일반 사원은 본인 영수증만 받습니다. 관리자는 `personId`로 사원을 지정합니다. 앱에서 제출한 영수증은 서버 저장값을 웹 필드로 맞춰 반환합니다. `merchant`는 `shop`, `exempt`는 `ex`로 옮기고, `tax`는 `과세`처럼 웹 표시값으로 바꿉니다. 모바일 상태 `확인 요청`은 웹에서 `확인 필요`로 보여 줍니다. 사용 목적은 제출한 비고만 사용하고, 비고가 없으면 비워 둡니다.

쿼리: `personId`, `month`, `dept`, `region`, `status`, `slip`, `q`

응답:

```json
{
  "items": [
    {
      "id": "20260913-0001-001",
      "personId": "1001",
      "personName": "김○○",
      "slip": "20260913-0001",
      "date": "2026-09-02",
      "shop": "표씨네김밥집",
      "account": "(판)복리후생비",
      "sub": "석식대",
      "region": null,
      "total": 18000,
      "status": "확인 필요",
      "reason": "추가 증빙 누락",
      "purpose": "석식대"
    }
  ]
}
```

## 영수증 상세

### `GET /api/web/receipts/:id`

일반 사원은 본인 영수증만 조회합니다. 모바일 영수증의 `ai`는 항목 상태가 `ai`, `calculated`, `zero`인 인식값만 넣고, 직접 입력값은 `employee`에 둡니다.

응답:

```json
{
  "id": "20260913-0001-001",
  "personId": "1001",
  "personName": "김○○",
  "department": "P&C팀",
  "slip": "20260913-0001",
  "imageUrl": "/receipts/20260913-0001-001.jpg",
  "status": "확인 필요",
  "reason": "추가 증빙 누락",
  "requested": false,
  "ai": {
    "shop": "표씨네김밥집",
    "biz": null,
    "date": "2026-09-02",
    "approval": null,
    "total": 18000,
    "supply": null,
    "ex": null,
    "vat": null,
    "cost": null,
    "tax": "확인 필요",
    "region": null,
    "address": null,
    "kind": "주문 내역"
  },
  "employee": {
    "shop": "표씨네김밥집",
    "account": "(판)복리후생비",
    "sub": "석식대",
    "purpose": "석식대",
    "project": "",
    "note": "카드영수증 요청 문구 있음",
    "companions": [["이○○", "P&C팀", "사내"]],
    "evidenceRequired": true,
    "evidence": []
  },
  "erp": {
    "shop": "표씨네김밥집",
    "rows": [
      {
        "id": "20260913-0001-001",
        "account": "(판)복리후생비",
        "m2": "석식대",
        "debit": 18000,
        "credit": 0
      }
    ]
  },
  "history": [],
  "neighbors": {
    "prevId": null,
    "nextId": "20260913-0001-003"
  }
}
```

`employee`에는 AI와 같은 금액·식별 필드도 포함합니다.

## ERP 원본

### `GET /api/web/erp-rows`

가상 ERP 현재 전표 행을 반환합니다. 관리자는 `personId`로 범위를 좁힐 수 있고, 일반 사원은 본인 행만 받습니다.

쿼리: `personId`, `month`, `dept`

응답:

```json
{
  "headers": ["회계일", "전표번호"],
  "items": [
    {
      "rowId": "20260913-0001-001",
      "slip": "20260913-0001",
      "account": "(판)복리후생비",
      "sub": "석식대",
      "debit": 18000,
      "values": []
    }
  ]
}
```

`values`는 원본 엑셀 열 순서를 유지한 행 배열입니다.

## 검증 처리

아래 API는 관리자만 호출합니다. 대상이 이미 `검증 완료`이면 `409 CONFLICT`입니다.

### `POST /api/web/receipts/:id/approve`

요청:

```json
{
  "confirmed": true,
  "reason": "원본과 ERP를 대조했습니다."
}
```

규칙:

- `confirmed`가 `true`가 아니면 `400`
- 상태가 `확인 필요`이면 `reason` 필수
- 필수 추가 증빙이 없으면 `400`
- 수정 요청이 진행 중이면 `409`
- 비교 규칙에 `불일치`가 남아 있으면 `400`

응답: 영수증 상세와 같은 형식입니다. 상태는 `검증 완료`입니다.

### `POST /api/web/receipts/approve-bulk`

요청:

```json
{
  "ids": ["20260913-0001-003"],
  "confirmed": true
}
```

`검증 대기`인 건만 완료 처리합니다. 선택된 대기 건이 없으면 `400`입니다.

응답:

```json
{
  "approvedIds": ["20260913-0001-003"]
}
```

### `POST /api/web/receipts/:id/request-edit`

직원에게 수정을 요청합니다.

요청:

```json
{
  "message": "추가 증빙을 첨부해 주세요."
}
```

응답: 영수증 상세. `requested`는 `true`, 상태는 `확인 필요`입니다.

### `PATCH /api/web/receipts/:id`

관리자 직접 수정입니다. `target`에 따라 직원 제출값, AI 분석값, ERP 전표값을 고칩니다. 수정 전 원본은 이력에 남기고 다시 검사합니다.

직원 제출값 요청 `multipart/form-data` 또는 JSON:

```json
{
  "target": "employee",
  "reason": "거래처명을 원본에 맞게 정정",
  "values": {
    "shop": "표씨네김밥집",
    "total": 18000,
    "vat": 0
  },
  "evidenceRequired": true
}
```

AI 분석값:

```json
{
  "target": "ai",
  "reason": "원본 기준으로 승인번호 정정",
  "values": {
    "approval": "30418826"
  }
}
```

ERP 전표값:

```json
{
  "target": "erp",
  "reason": "부가세 행 금액 정정",
  "values": {
    "supply": 60000,
    "vat": 6000,
    "cost": 60000
  }
}
```

ERP를 고치면 연결된 원본 행의 차변, 관리항목값2, 거래처도 함께 바꿉니다. 비용처리 금액은 `총 결제금액 - 부가세`로 다시 계산합니다.

## 직원 재제출

### `POST /api/web/receipts/:id/resubmit`

일반 사원이 수정 요청에 대응합니다. 본인 영수증이며 `requested`가 `true`일 때만 호출할 수 있습니다.

요청: `multipart/form-data`

| 필드 | 타입 | 설명 |
| --- | --- | --- |
| `payload` | JSON string | `reason`, `values`, `evidenceRequired`, `confirmed` |
| `evidence` | file[] | 추가 증빙. 이미지 또는 PDF |

`confirmed`가 `true`가 아니면 `400`입니다. 필수 증빙이 없고 새 파일도 없으면 `400`입니다.

응답: 영수증 상세. `requested`는 `false`이고 비교 규칙으로 상태를 다시 정합니다.

## 엑셀 내보내기

파일 생성은 화면에서 수행합니다. 서버는 아래 조회 API로 원본 행을 제공합니다.

| 화면 동작 | 조회 |
| --- | --- |
| 현재 ERP 엑셀 | `GET /api/web/erp-rows` |
| 사원 ERP 양식 | `GET /api/web/receipts`와 `GET /api/web/erp-rows?personId=` |
| 내 사용 내역 엑셀 | `GET /api/web/receipts` |

## 화면과 API 대응

| 화면 | 호출 |
| --- | --- |
| 로그인 | `POST /api/web/auth/login` |
| 로그아웃 | `POST /api/web/auth/logout` |
| 웹 셸 | `GET /api/web/me` |
| 필터 | `GET /api/web/catalog` |
| 대시보드 | `GET /api/web/jobs/:id/dashboard` |
| 검증 작업 관리 | `GET /api/web/jobs`, `GET /api/web/jobs/catalog`, `POST /api/web/jobs`, `GET /api/web/jobs/preview` |
| 상단 작업·부서 콤보 | `GET /api/web/jobs`, `GET /api/web/jobs/:id/dashboard` |
| 분석·전표 비교·검증 확인 | `GET /api/web/jobs/:id/transactions`, `GET /api/web/jobs/:id/transactions/:txId` |
| 작업 재실행 | `POST /api/web/jobs/:id/rerun` |
| ERP 원본 조회 | `GET /api/web/erp-rows` |
| 사원 상세 | `GET /api/web/people/:id` |
| 영수증 상세 | `GET /api/web/receipts/:id` |
| 검증 확인 | `POST /api/web/jobs/:id/transactions/:txId/approve` |
| 선택 건 검증 | `POST /api/web/jobs/:id/transactions/approve-bulk` |
| 수정 요청 | `POST /api/web/jobs/:id/transactions/:txId/request-edit` |
| 직접 수정 | `PATCH /api/web/jobs/:id/transactions/:txId` |
| 내 사용 내역 | `GET /api/web/receipts` |
| 수정 및 재제출 | `POST /api/web/receipts/:id/resubmit` |

## 프론트 연동

- 웹 화면의 인증, 기준정보, 검증 API는 백엔드 `/api/web`을 사용합니다.
- 로그인 성공 시 화면은 응답의 JWT를 브라우저에 보관하고, 이후 요청에 `Authorization: Bearer`를 붙입니다.
- Next.js 프록시가 `Set-Cookie`를 웹 origin으로 전달하므로 화면 진입 확인용 `yeongsujjak_web_token` 쿠키도 유지됩니다.
- 로컬 백엔드 주소는 프론트 환경 변수 `BACKEND_URL`입니다. 기본값은 `http://127.0.0.1:8001`입니다.

## 아직 연결하지 않는 것

- 실제 ERP 전표 등록과 전표 수정 API
- 모바일 영수증 제출 저장소와의 실시간 동기화
- 카드번호 비교
