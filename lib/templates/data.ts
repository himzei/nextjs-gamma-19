import type { Img, Template } from "./types";

/** Pexels photo by id (free to use under the Pexels license; photographer kept for credit). */
function pexels(id: number, alt: string, credit: string): Img {
  return {
    src: `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=1280`,
    alt,
    credit,
  };
}

export const TEMPLATES: Template[] = [
  /* ------------------------------------------------------------------ */
  {
    slug: "sodium-ion-grid-storage",
    title: "나트륨 이온 배터리 연구 제안",
    description: "연구 배경, 실험 결과, 비교 분석, 파일럿 계획까지 담은 연구 제안서 템플릿입니다.",
    category: "연구",
    tags: ["연구 제안", "데이터", "에너지"],
    theme: {
      bg: "#eef1f4",
      fg: "#121826",
      muted: "#5b6475",
      accent: "#2335e8",
      accentFg: "#ffffff",
      surface: "#ffffff",
      line: "#d7dce3",
      heading: "sans",
      highlight: "#f2e30c",
    },
    slides: [
      {
        type: "cover",
        variant: "box",
        eyebrow: "연구 제안서 · 2026",
        title: "**나트륨 이온** 전지로 여는 일상형 전력망 저장",
        subtitle: "18개월 셀 사이클 시험 결과와 200셀 파일럿 제안",
        meta: "에너지소재연구실 · 김하늘 박사",
        image: pexels(3861442, "실험실에서 소재를 시험하는 연구원", "ThisIsEngineering"),
      },
      {
        type: "stats",
        title: "왜 지금 나트륨인가",
        intro: "리튬 가격 변동성과 공급망 집중이 계통 저장 비용을 끌어올리고 있습니다.",
        stats: [
          { value: "1,000배", label: "지각 내 매장량 (리튬 대비)" },
          { value: "-32%", label: "kWh당 예상 셀 원가 (LFP 대비)" },
          { value: "0V", label: "완전 방전 상태로 운송 가능" },
          { value: "88%", label: "-20°C에서의 용량 유지율" },
        ],
      },
      {
        type: "bullets",
        title: "연구 질문",
        intro: "매일 한 번 충·방전하는 계통 저장 용도에 초점을 맞췄습니다.",
        items: [
          { title: "수명은 충분한가?", body: "하루 1사이클 기준 10년 이상 운용 가능한지 검증합니다." },
          { title: "저온에서도 버티는가?", body: "겨울철 옥외 설치 환경(-20°C)에서의 출력 저하를 측정합니다." },
          { title: "총소유비용은 낮은가?", body: "리튬인산철(LFP) 대비 설치·운영·교체 비용을 비교합니다." },
        ],
        image: pexels(18306344, "햇빛을 받는 태양광 패널", "Michael Pointner"),
      },
      {
        type: "chart",
        title: "18개월 사이클 시험 결과",
        intro: "25°C, 1C 충·방전 조건 · 용량 유지율",
        min: 85,
        unit: "%",
        bars: [
          { label: "0개월", value: 100 },
          { label: "3개월", value: 98.6 },
          { label: "6개월", value: 97.1 },
          { label: "9개월", value: 95.8 },
          { label: "12개월", value: 94.9 },
          { label: "15개월", value: 93.7 },
          { label: "18개월", value: 92.8, highlight: true },
        ],
        note: { value: "+2.8%p", body: "18개월 시점 유지율이 목표치 90%를 상회했습니다." },
      },
      {
        type: "table",
        title: "리튬인산철(LFP)과의 비교",
        columns: ["항목", "나트륨 이온 (본 연구)", "리튬인산철 (LFP)"],
        highlightCol: 1,
        rows: [
          ["에너지 밀도", "140 Wh/kg", "165 Wh/kg"],
          ["예상 셀 원가", "$58 / kWh", "$85 / kWh"],
          ["-20°C 용량 유지", "88%", "70%"],
          ["사이클 수명", "4,000회 이상", "6,000회 이상"],
          ["원료 공급망", "전 세계 분산", "특정 국가 집중"],
        ],
      },
      {
        type: "timeline",
        title: "200셀 파일럿 계획",
        intro: "12개월 동안 실제 계통 환경에서 검증합니다.",
        steps: [
          { label: "1–3개월", title: "셀 조립 라인", body: "200셀 규모 조립·검사 설비 구축" },
          { label: "4–6개월", title: "실증 단지 설치", body: "50kWh 저장 장치 2기 옥외 설치" },
          { label: "7–10개월", title: "현장 운영", body: "계절별 충·방전 데이터 수집" },
          { label: "11–12개월", title: "상용화 판단", body: "총소유비용 분석과 양산 여부 결정" },
        ],
      },
      {
        type: "closing",
        title: "함께 실증해 주세요",
        subtitle: "필요 예산 4.2억 원 · 파트너 기관 2곳을 찾고 있습니다.",
        contact: ["hanul.kim@energylab.example", "에너지소재연구실, 한빛과학기술원"],
      },
    ],
  },

  /* ------------------------------------------------------------------ */
  {
    slug: "secret-life-of-pollinators",
    title: "수분 매개자의 비밀스러운 삶",
    description: "벌과 나비가 꽃가루를 옮기는 과정을 사진과 숫자로 설명하는 중학교 과학 수업 자료입니다.",
    category: "교육",
    tags: ["수업 자료", "과학", "중학교"],
    theme: {
      bg: "#1f16a3",
      fg: "#ffffff",
      muted: "#cfccff",
      accent: "#ffc94d",
      accentFg: "#1f16a3",
      surface: "rgba(255,255,255,0.08)",
      line: "rgba(255,255,255,0.2)",
      heading: "sans",
    },
    slides: [
      {
        type: "cover",
        variant: "image",
        eyebrow: "중학교 3학년 과학 · 생물의 상호작용",
        title: "수분 매개자의 **비밀스러운 삶**",
        subtitle: "우리 식탁의 많은 부분은 작은 날개 덕분입니다",
        meta: "6차시 · 45분",
        image: pexels(13044292, "분홍 코스모스 위의 뒤영벌", "Horst Joachims"),
      },
      {
        type: "cards",
        title: "수분 매개자는 누구일까?",
        intro: "꽃가루를 이 꽃에서 저 꽃으로 옮겨 주는 동물을 수분 매개자라고 합니다.",
        cards: [
          { title: "벌", body: "꿀벌·뒤영벌 등 약 2만 종. 가장 중요한 수분 매개자입니다." },
          { title: "나비와 나방", body: "긴 대롱 모양의 입으로 깊은 꽃의 꿀을 빨아 먹습니다." },
          { title: "새와 박쥐", body: "벌새와 꿀박쥐는 크고 꿀이 많은 꽃을 찾아갑니다." },
          { title: "딱정벌레·파리", body: "가장 오래된 수분 매개자로, 몸에 꽃가루를 묻혀 옮깁니다." },
        ],
      },
      {
        type: "bullets",
        title: "꽃가루는 어떻게 옮겨질까?",
        items: [
          { title: "꿀을 찾아 방문", body: "꽃의 색과 향기, 꿀이 곤충을 불러들입니다." },
          { title: "몸에 꽃가루가 묻어요", body: "털이 많은 몸에 수술의 꽃가루가 달라붙습니다." },
          { title: "다른 꽃의 암술로", body: "같은 종의 다른 꽃을 찾아가 암술머리에 꽃가루를 옮깁니다." },
          { title: "열매와 씨앗", body: "수정이 일어나 열매와 씨앗이 만들어집니다." },
        ],
        image: pexels(36441123, "흰 꽃에서 꿀을 모으는 꿀벌 두 마리", "cnrdmroglu"),
      },
      {
        type: "stats",
        title: "숫자로 보는 수분 매개자",
        stats: [
          { value: "75%", label: "동물 수분의 도움을 받는 세계 주요 식량 작물" },
          { value: "2만 종", label: "전 세계에 알려진 벌의 종류" },
          { value: "1/3", label: "우리가 먹는 음식 중 수분 매개에 기대는 비율" },
        ],
      },
      {
        type: "quote",
        quote: "꽃과 곤충은 서로에게 가장 오래된 동업자입니다.",
        author: "오늘의 핵심 문장",
        role: "꽃은 꿀을 주고, 곤충은 꽃가루를 옮겨 줍니다.",
        image: pexels(8844226, "붉은 꽃의 꿀을 먹는 나비", "Seng Lam Ho"),
      },
      {
        type: "cards",
        title: "수분 매개자가 위험해요",
        cards: [
          { title: "서식지 감소", body: "도시화와 단일 작물 재배로 먹이와 둥지가 줄어듭니다." },
          { title: "농약 사용", body: "일부 살충제는 벌의 길 찾기와 면역에 영향을 줍니다." },
          { title: "기후 변화", body: "꽃이 피는 시기와 곤충이 활동하는 시기가 어긋납니다." },
        ],
      },
      {
        type: "closing",
        title: "우리가 할 수 있는 일",
        items: [
          "베란다나 화단에 토종 꽃을 심어요.",
          "농약 대신 천적이나 손으로 해충을 관리해요.",
          "활동지: 일주일 동안 우리 동네 수분 매개자 관찰 일지 쓰기",
        ],
      },
    ],
  },

  /* ------------------------------------------------------------------ */
  {
    slug: "clay-studio-intro",
    title: "같이 빚어요 · 도예 공방 소개",
    description: "클래스 안내, 진행 과정, 후기와 예약 정보를 담은 소상공인 브랜드 소개 템플릿입니다.",
    category: "마케팅",
    tags: ["브랜드 소개", "소상공인", "클래스"],
    theme: {
      bg: "#1e3a2c",
      fg: "#f3ead8",
      muted: "#c9c2ad",
      accent: "#e9a06b",
      accentFg: "#1e3a2c",
      surface: "rgba(243,234,216,0.07)",
      line: "rgba(243,234,216,0.2)",
      heading: "hand",
    },
    slides: [
      {
        type: "cover",
        variant: "split",
        eyebrow: "평범 마당 도예공방",
        title: "같이 빚어요",
        subtitle: "흙을 만지는 두 시간, 나만의 그릇이 생기는 경험",
        meta: "서울 마포구 · 화–일 10:00–21:00",
        image: pexels(31875677, "물레 위에서 흙을 빚는 손", "Sóc Năng Động"),
      },
      {
        type: "quote",
        quote: "완벽하게 둥글지 않아도 괜찮아요. 손자국이 남은 그릇이 가장 오래 쓰입니다.",
        author: "정은솔",
        role: "공방 대표 · 도예가 12년차",
        image: pexels(16303094, "물레에서 그릇을 다듬는 손", "Rüveyda"),
      },
      {
        type: "cards",
        title: "클래스 안내",
        cards: [
          { title: "원데이 클래스", body: "물레 체험 2시간 · 컵 또는 그릇 2점 · 5만 원" },
          { title: "정규 4주 과정", body: "주 1회 3시간 · 핸드빌딩부터 물레까지 · 24만 원" },
          { title: "커플·가족 클래스", body: "2–4인 프라이빗 · 접시 세트 만들기 · 1인 6만 원" },
          { title: "단체·기업 클래스", body: "10–30인 팀빌딩 · 출장 수업 가능 · 별도 문의" },
        ],
      },
      {
        type: "timeline",
        title: "체험은 이렇게 진행돼요",
        steps: [
          { label: "20분", title: "흙 반죽", body: "공기를 빼고 흙의 감촉에 익숙해져요." },
          { label: "60분", title: "물레 성형", body: "강사와 함께 원하는 모양을 올려요." },
          { label: "40분", title: "다듬기·장식", body: "굽을 깎고 유약 색을 골라요." },
          { label: "3주 후", title: "굽기·수령", body: "두 번 구운 완성품을 찾아가세요." },
        ],
      },
      {
        type: "bullets",
        title: "공방에서 만든 그릇들",
        items: [
          { title: "생활 식기", body: "매일 쓰기 좋은 밥그릇, 국그릇, 머그컵" },
          { title: "선물 세트", body: "이름이나 날짜를 새긴 커플 컵과 접시 세트" },
          { title: "맞춤 제작", body: "카페·식당을 위한 소량 맞춤 식기 (30점부터)" },
        ],
        image: pexels(6611423, "나무 선반 위의 수제 도자기 식기", "Yan Krukau"),
      },
      {
        type: "stats",
        title: "평범 마당과 함께한 시간",
        stats: [
          { value: "3,200명", label: "누적 수강생" },
          { value: "4.9", label: "평균 후기 평점 (5점 만점)" },
          { value: "68%", label: "재방문율" },
          { value: "12가지", label: "고를 수 있는 유약 색상" },
        ],
      },
      {
        type: "closing",
        title: "지금 예약하세요",
        subtitle: "첫 방문 10% 할인 · 앞치마와 재료는 모두 준비되어 있어요.",
        contact: ["@pyeongbeom_clay", "예약 010-0000-0000", "서울 마포구 성미산로 00"],
      },
    ],
  },

  /* ------------------------------------------------------------------ */
  {
    slug: "q3-operations-review",
    title: "3분기 운영 실적 점검",
    description: "핵심 지표, 월별 추이, 성과와 과제, 다음 분기 실행 계획을 정리한 분기 보고 템플릿입니다.",
    category: "비즈니스",
    tags: ["분기 보고", "KPI", "운영"],
    theme: {
      bg: "#121a24",
      fg: "#f2f5f8",
      muted: "#9aa8b6",
      accent: "#3ec5a8",
      accentFg: "#0e1620",
      surface: "#1b2633",
      line: "#2b3a4a",
      heading: "sans",
    },
    slides: [
      {
        type: "cover",
        variant: "image",
        eyebrow: "2026년 3분기 · 운영본부",
        title: "3분기 운영 실적 점검",
        subtitle: "출고 리드타임 18% 단축, 남은 과제는 반품 처리",
        meta: "운영본부 · 2026.10.08",
        image: pexels(4487383, "물류 창고에서 상자를 옮기는 직원들", "Tiger Lily"),
      },
      {
        type: "stats",
        title: "핵심 지표 요약",
        intro: "직전 분기(2분기) 대비 변화",
        stats: [
          { value: "1.82일", label: "평균 출고 리드타임", delta: "-18%" },
          { value: "99.2%", label: "주문 정확도", delta: "+0.6%p" },
          { value: "₩3,140", label: "건당 물류비", delta: "-7%" },
          { value: "4.1%", label: "반품률", delta: "+0.9%p" },
        ],
      },
      {
        type: "chart",
        title: "월별 출고량",
        intro: "단위: 천 건 · 강조 구간이 3분기",
        bars: [
          { label: "1월", value: 182 },
          { label: "2월", value: 175 },
          { label: "3월", value: 201 },
          { label: "4월", value: 196 },
          { label: "5월", value: 214 },
          { label: "6월", value: 228 },
          { label: "7월", value: 236, highlight: true },
          { label: "8월", value: 251, highlight: true },
          { label: "9월", value: 268, highlight: true },
        ],
        note: { value: "755천 건", body: "3분기 누적 출고량. 전년 동기 대비 21% 늘었습니다." },
      },
      {
        type: "bullets",
        title: "무엇이 효과가 있었나",
        items: [
          { title: "웨이브 피킹 도입", body: "주문을 30분 단위로 묶어 이동 거리를 22% 줄였습니다." },
          { title: "2센터 재고 재배치", body: "상위 500개 품목을 출고장 가까이 옮겼습니다." },
          { title: "야간 상차 슬롯 신설", body: "익일 배송 마감을 오후 6시에서 9시로 늦췄습니다." },
        ],
        image: pexels(36398150, "창고에서 운행 중인 지게차", "Willians Huerta"),
      },
      {
        type: "cards",
        title: "남은 과제",
        cards: [
          { title: "반품 처리 지연", body: "평균 4.6일 소요. 목표는 2일 이내 환불 완료입니다." },
          { title: "성수기 인력 수급", body: "11–12월 물량 대비 일 평균 120명이 부족합니다." },
          { title: "포장재 비용 상승", body: "골판지 단가가 분기 대비 9% 올랐습니다." },
        ],
      },
      {
        type: "timeline",
        title: "4분기 실행 계획",
        steps: [
          { label: "10월", title: "반품 전담 라인", body: "검수·재입고 전담 인력 15명 배치" },
          { label: "11월", title: "성수기 인력 확보", body: "단기 인력 120명 사전 교육" },
          { label: "12월", title: "포장 규격 표준화", body: "박스 규격 14종 → 8종 축소" },
          { label: "1월", title: "자동 분류기 검토", body: "2차 도입 투자 여부 결정" },
        ],
      },
      {
        type: "closing",
        title: "결정이 필요한 사항",
        items: ["반품 전담 라인 예산 2.4억 원 승인 (10월 중)", "자동 분류기 2차 도입 검토 착수 여부"],
      },
    ],
  },

  /* ------------------------------------------------------------------ */
  {
    slug: "depreciation-three-methods",
    title: "감가상각: 세 가지 방법",
    description: "트럭 한 대 예제로 정액법·정률법·생산량비례법을 비교하는 회계원리 강의 템플릿입니다.",
    category: "교육",
    tags: ["강의 자료", "회계", "대학"],
    theme: {
      bg: "#ffffff",
      fg: "#16231b",
      muted: "#5d6b62",
      accent: "#1c5e3c",
      accentFg: "#ffffff",
      surface: "#f1f5f2",
      line: "#d9e2dc",
      heading: "serif",
    },
    slides: [
      {
        type: "cover",
        variant: "split",
        eyebrow: "회계원리 · 7주차",
        title: "감가상각: 세 가지 방법, 트럭 한 대",
        subtitle: "같은 자산이라도 방법에 따라 해마다 비용이 달라집니다",
        meta: "경영학과 회계원리",
        image: pexels(6940962, "숲길을 달리는 흰색 트럭", "Feli Art"),
      },
      {
        type: "bullets",
        title: "감가상각이란?",
        intro: "자산의 취득원가를 사용하는 기간에 걸쳐 나누어 비용으로 인식하는 과정입니다.",
        items: [
          { title: "취득원가", body: "트럭을 사서 쓸 수 있게 되기까지 든 금액: 5,000만 원" },
          { title: "잔존가치", body: "다 쓰고 난 뒤 팔 수 있을 것으로 보는 금액: 500만 원" },
          { title: "내용연수", body: "자산을 사용할 것으로 예상하는 기간: 5년" },
        ],
        image: pexels(17065743, "책상 위의 계산기와 서류철", "Jakub Zerdzicki"),
      },
      {
        type: "cards",
        title: "세 가지 방법",
        cards: [
          { title: "정액법", body: "매년 같은 금액을 비용으로. (원가 − 잔존가치) ÷ 내용연수" },
          { title: "정률법", body: "장부가액에 일정 비율을 곱해 초기에 더 많이 비용으로." },
          { title: "생산량비례법", body: "실제 주행거리·생산량에 비례해 비용으로." },
        ],
      },
      {
        type: "table",
        title: "트럭 예제: 연도별 감가상각비",
        intro: "단위: 만 원 · 정률법 상각률 36.9% · 총 주행거리 30만 km 가정",
        columns: ["연도", "정액법", "정률법", "생산량비례법"],
        totalRow: true,
        rows: [
          ["1년차", "900", "1,845", "1,200"],
          ["2년차", "900", "1,164", "1,050"],
          ["3년차", "900", "735", "900"],
          ["4년차", "900", "463", "750"],
          ["5년차", "900", "293", "600"],
          ["합계", "4,500", "4,500", "4,500"],
        ],
      },
      {
        type: "chart",
        title: "1년차 감가상각비 비교",
        intro: "단위: 만 원",
        bars: [
          { label: "정액법", value: 900 },
          { label: "정률법", value: 1845, highlight: true },
          { label: "생산량비례법", value: 1200 },
        ],
        note: { value: "2배 이상", body: "정률법의 첫해 비용은 정액법의 2배가 넘습니다. 총액은 세 방법 모두 4,500만 원으로 같습니다." },
      },
      {
        type: "cards",
        title: "어떤 방법을 고를까?",
        cards: [
          { title: "정액법", body: "사용 정도가 매년 비슷한 건물·사무 설비" },
          { title: "정률법", body: "초기에 성능과 가치가 빨리 떨어지는 IT 기기·차량" },
          { title: "생산량비례법", body: "사용량을 측정할 수 있는 트럭·기계 설비" },
        ],
      },
      {
        type: "closing",
        title: "연습 문제",
        items: [
          "취득원가 3,000만 원, 잔존가치 300만 원, 내용연수 3년인 기계의 연도별 감가상각비를 정액법으로 구하시오.",
          "같은 기계를 상각률 53.6%의 정률법으로 계산하고, 1년차 비용을 정액법과 비교하시오.",
        ],
      },
    ],
  },

  /* ------------------------------------------------------------------ */
  {
    slug: "fractions-game-plan",
    title: "게임 플랜 · 분수 수업",
    description: "축구 경기와 피자로 분수의 뜻, 크기 비교, 같은 크기의 분수를 익히는 초등 수학 수업 템플릿입니다.",
    category: "교육",
    tags: ["수업 자료", "수학", "초등"],
    theme: {
      bg: "#e9e8e2",
      fg: "#1d2a1b",
      muted: "#5a6656",
      accent: "#2f6a2b",
      accentFg: "#f4d34a",
      surface: "#ffffff",
      line: "#d3d2c8",
      heading: "display",
    },
    slides: [
      {
        type: "cover",
        variant: "split",
        eyebrow: "초등 4학년 수학 · 분수",
        title: "GAME PLAN",
        subtitle: "축구장에서 배우는 분수",
        meta: "4학년 2반 · 1교시",
        image: pexels(36871438, "잔디밭에서 축구를 하는 아이들", "Pew Nguyen"),
      },
      {
        type: "cards",
        title: "오늘의 작전",
        cards: [
          { title: "분수 읽기", body: "경기장을 똑같이 나누어 분수로 나타내요." },
          { title: "크기 비교", body: "어느 팀이 더 많이 차지했는지 비교해요." },
          { title: "같은 크기", body: "1/2과 2/4가 왜 같은지 알아봐요." },
        ],
      },
      {
        type: "bullets",
        title: "경기장을 똑같이 나누면",
        items: [
          { title: "2칸으로 나누면", body: "한 칸은 전체의 1/2 (이분의 일)" },
          { title: "4칸으로 나누면", body: "한 칸은 전체의 1/4 (사분의 일)" },
          { title: "분모와 분자", body: "분모는 나눈 칸의 수, 분자는 색칠한 칸의 수예요." },
        ],
        image: pexels(3006119, "햇살 아래 공을 모는 어린 축구 선수", "Amber Faust"),
      },
      {
        type: "stats",
        title: "경기 기록으로 분수 만들기",
        stats: [
          { value: "3/5", label: "슈팅 5번 중 골 3번" },
          { value: "2/4", label: "공격 4번 중 2번 성공 — 1/2과 같아요" },
          { value: "7/10", label: "패스 10번 중 7번 성공" },
        ],
      },
      {
        type: "bullets",
        title: "피자로 크기 비교하기",
        items: [
          { title: "1/2 과 1/4", body: "같은 피자라면 적게 나눌수록 한 조각이 커요." },
          { title: "3/8 과 5/8", body: "분모가 같으면 분자가 큰 쪽이 더 커요." },
          { title: "1/2 = 2/4 = 4/8", body: "모양은 달라도 크기가 같은 분수예요." },
        ],
        image: pexels(40135596, "여러 가지 토핑의 피자 조각", "mehmetakifarts"),
      },
      {
        type: "timeline",
        title: "작전 연습 (모둠 활동)",
        steps: [
          { label: "5분", title: "준비 운동", body: "분수 카드를 뽑아 읽어요." },
          { label: "15분", title: "패스 게임", body: "성공한 패스를 분수로 기록해요." },
          { label: "15분", title: "슛 게임", body: "모둠별 골 기록의 크기를 비교해요." },
          { label: "5분", title: "작전 회의", body: "같은 크기의 분수를 찾아 발표해요." },
        ],
      },
      {
        type: "closing",
        title: "오늘의 MVP 문제",
        items: [
          "우리 반 24명 중 3/8이 축구를 좋아해요. 축구를 좋아하는 친구는 몇 명일까요?",
          "2/3와 4/6 중 더 큰 분수는? 그림을 그려 설명해 보세요.",
        ],
      },
    ],
  },
];

export function getTemplate(slug: string) {
  return TEMPLATES.find((t) => t.slug === slug);
}

export const TEMPLATE_CATEGORIES = ["전체", ...new Set(TEMPLATES.map((t) => t.category))] as const;
