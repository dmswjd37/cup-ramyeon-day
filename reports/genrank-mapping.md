# 추천 수와 GenRank 원문의 대응

`scripts/check-genrank-links.ts`가 공식 API의 지금 값과 견줘 만든 기록이에요.

- 확인한 날: 2027-01-02, 측정 주 2026-12-27, API 호출 10번
- 질문 10개의 글·답변 수·카테고리, 이름 73개의 slug, 추천 수 89개
- 첫 번째로 이은 이름과 다른 이름이 수를 낸 곳: 4곳
- 다른 값: 0개

## 컵라면의 모든 추천 수 (41개)

| 컵라면 | 질문 | 추천한 답변 | 그 수를 낸 이름 | 첫 번째 이름이었다면 |
|---|---|---|---|---|
| 신라면 큰사발 | [요즘 제일 인기 많은 매운 라면 추천해 줘](https://www.genrank.com/ko-kr/q/food-instant-best-spicy-ramen) | 6개 중 2개 | [농심 신라면](https://www.genrank.com/ko-kr/e/%EB%86%8D%EC%8B%AC-%EC%8B%A0%EB%9D%BC%EB%A9%B4) |  |
| 신라면 큰사발 | [가장 맛있는 라면과 간편식은?](https://www.genrank.com/ko-kr/q/instant-noodles-ready-meals-ko) | 6개 중 6개 | [농심 신라면](https://www.genrank.com/ko-kr/e/%EB%86%8D%EC%8B%AC-%EC%8B%A0%EB%9D%BC%EB%A9%B4) |  |
| 신라면컵 | [요즘 제일 인기 많은 매운 라면 추천해 줘](https://www.genrank.com/ko-kr/q/food-instant-best-spicy-ramen) | 6개 중 2개 | [농심 신라면](https://www.genrank.com/ko-kr/e/%EB%86%8D%EC%8B%AC-%EC%8B%A0%EB%9D%BC%EB%A9%B4) |  |
| 신라면컵 | [가장 맛있는 라면과 간편식은?](https://www.genrank.com/ko-kr/q/instant-noodles-ready-meals-ko) | 6개 중 6개 | [농심 신라면](https://www.genrank.com/ko-kr/e/%EB%86%8D%EC%8B%AC-%EC%8B%A0%EB%9D%BC%EB%A9%B4) |  |
| 신라면 블랙사발 | [가장 맛있는 라면과 간편식은?](https://www.genrank.com/ko-kr/q/instant-noodles-ready-meals-ko) | 6개 중 1개 | [신라면 블랙](https://www.genrank.com/ko-kr/e/%EC%8B%A0%EB%9D%BC%EB%A9%B4-%EB%B8%94%EB%9E%99) |  |
| 신라면 더 레드 큰사발 | [요즘 제일 인기 많은 매운 라면 추천해 줘](https://www.genrank.com/ko-kr/q/food-instant-best-spicy-ramen) | 6개 중 5개 | [신라면 더 레드](https://www.genrank.com/ko-kr/e/%EC%8B%A0%EB%9D%BC%EB%A9%B4-%EB%8D%94-%EB%A0%88%EB%93%9C) |  |
| 신라면 툼바 큰사발 | [요즘 제일 인기 많은 매운 라면 추천해 줘](https://www.genrank.com/ko-kr/q/food-instant-best-spicy-ramen) | 6개 중 2개 | [신라면 툼바](https://www.genrank.com/ko-kr/e/%EC%8B%A0%EB%9D%BC%EB%A9%B4-%ED%88%BC%EB%B0%94) |  |
| 신라면 건면 사발 | [다이어트할 때 먹기 좋은 저칼로리 라면 추천해 줘](https://www.genrank.com/ko-kr/q/food-instant-best-diet-meal) | 6개 중 3개 | [농심 신라면 건면](https://www.genrank.com/ko-kr/e/%EB%86%8D%EC%8B%AC-%EC%8B%A0%EB%9D%BC%EB%A9%B4-%EA%B1%B4%EB%A9%B4) |  |
| 큰컵 불닭볶음면 | [요즘 제일 인기 많은 매운 라면 추천해 줘](https://www.genrank.com/ko-kr/q/food-instant-best-spicy-ramen) | 6개 중 5개 | [불닭볶음면](https://www.genrank.com/ko-kr/e/%EB%B6%88%EB%8B%AD%EB%B3%B6%EC%9D%8C%EB%A9%B4) |  |
| 큰컵 불닭볶음면 | [가장 맛있는 라면과 간편식은?](https://www.genrank.com/ko-kr/q/instant-noodles-ready-meals-ko) | 6개 중 3개 | [불닭볶음면](https://www.genrank.com/ko-kr/e/%EB%B6%88%EB%8B%AD%EB%B3%B6%EC%9D%8C%EB%A9%B4) |  |
| 큰컵 불닭볶음면 | [자취생이 쟁여두기 좋은 가성비 간편식 추천해 줘](https://www.genrank.com/ko-kr/q/food-instant-transactional-solo-meal) | 6개 중 1개 | [불닭볶음면](https://www.genrank.com/ko-kr/e/%EB%B6%88%EB%8B%AD%EB%B3%B6%EC%9D%8C%EB%A9%B4) |  |
| 컵 불닭볶음면 | [요즘 제일 인기 많은 매운 라면 추천해 줘](https://www.genrank.com/ko-kr/q/food-instant-best-spicy-ramen) | 6개 중 5개 | [불닭볶음면](https://www.genrank.com/ko-kr/e/%EB%B6%88%EB%8B%AD%EB%B3%B6%EC%9D%8C%EB%A9%B4) |  |
| 컵 불닭볶음면 | [가장 맛있는 라면과 간편식은?](https://www.genrank.com/ko-kr/q/instant-noodles-ready-meals-ko) | 6개 중 3개 | [불닭볶음면](https://www.genrank.com/ko-kr/e/%EB%B6%88%EB%8B%AD%EB%B3%B6%EC%9D%8C%EB%A9%B4) |  |
| 컵 불닭볶음면 | [자취생이 쟁여두기 좋은 가성비 간편식 추천해 줘](https://www.genrank.com/ko-kr/q/food-instant-transactional-solo-meal) | 6개 중 1개 | [불닭볶음면](https://www.genrank.com/ko-kr/e/%EB%B6%88%EB%8B%AD%EB%B3%B6%EC%9D%8C%EB%A9%B4) |  |
| 컵 까르보불닭볶음면 | [요즘 제일 인기 많은 매운 라면 추천해 줘](https://www.genrank.com/ko-kr/q/food-instant-best-spicy-ramen) | 6개 중 3개 | [까르보불닭](https://www.genrank.com/ko-kr/e/%EA%B9%8C%EB%A5%B4%EB%B3%B4%EB%B6%88%EB%8B%AD) |  |
| 컵 까르보불닭볶음면 | [가장 맛있는 라면과 간편식은?](https://www.genrank.com/ko-kr/q/instant-noodles-ready-meals-ko) | 6개 중 1개 | [까르보불닭](https://www.genrank.com/ko-kr/e/%EA%B9%8C%EB%A5%B4%EB%B3%B4%EB%B6%88%EB%8B%AD) |  |
| 짜파게티 큰사발 | [가장 맛있는 라면과 간편식은?](https://www.genrank.com/ko-kr/q/instant-noodles-ready-meals-ko) | 6개 중 4개 | [짜파게티](https://www.genrank.com/ko-kr/e/%EC%A7%9C%ED%8C%8C%EA%B2%8C%ED%8B%B0) |  |
| 사천짜파게티 큰사발 | [요즘 제일 인기 많은 매운 라면 추천해 줘](https://www.genrank.com/ko-kr/q/food-instant-best-spicy-ramen) | 6개 중 1개 | [농심 사천짜파게티](https://www.genrank.com/ko-kr/e/%EB%86%8D%EC%8B%AC-%EC%82%AC%EC%B2%9C%EC%A7%9C%ED%8C%8C%EA%B2%8C%ED%8B%B0) |  |
| 너구리 큰사발 | [가장 맛있는 라면과 간편식은?](https://www.genrank.com/ko-kr/q/instant-noodles-ready-meals-ko) | 6개 중 3개 | [너구리](https://www.genrank.com/ko-kr/e/%EB%84%88%EA%B5%AC%EB%A6%AC) |  |
| 너구리 큰사발 | [자취생이 쟁여두기 좋은 가성비 간편식 추천해 줘](https://www.genrank.com/ko-kr/q/food-instant-transactional-solo-meal) | 6개 중 1개 | [농심 너구리 (얼큰)](https://www.genrank.com/ko-kr/e/%EB%86%8D%EC%8B%AC-%EB%84%88%EA%B5%AC%EB%A6%AC-%EC%96%BC%ED%81%B0) | 「너구리」은 0개 |
| 안성탕면컵 | [가장 맛있는 라면과 간편식은?](https://www.genrank.com/ko-kr/q/instant-noodles-ready-meals-ko) | 6개 중 1개 | [농심 안성탕면](https://www.genrank.com/ko-kr/e/%EB%86%8D%EC%8B%AC-%EC%95%88%EC%84%B1%ED%83%95%EB%A9%B4) |  |
| 멸치칼국수 사발 | [다이어트할 때 먹기 좋은 저칼로리 라면 추천해 줘](https://www.genrank.com/ko-kr/q/food-instant-best-diet-meal) | 6개 중 2개 | [농심 멸치칼국수](https://www.genrank.com/ko-kr/e/%EB%86%8D%EC%8B%AC-%EB%A9%B8%EC%B9%98%EC%B9%BC%EA%B5%AD%EC%88%98) |  |
| 진라면컵 매운맛 | [가장 맛있는 라면과 간편식은?](https://www.genrank.com/ko-kr/q/instant-noodles-ready-meals-ko) | 6개 중 2개 | [오뚜기 진라면](https://www.genrank.com/ko-kr/e/%EC%98%A4%EB%9A%9C%EA%B8%B0-%EC%A7%84%EB%9D%BC%EB%A9%B4) |  |
| 진라면컵 매운맛 | [요즘 제일 인기 많은 매운 라면 추천해 줘](https://www.genrank.com/ko-kr/q/food-instant-best-spicy-ramen) | 6개 중 2개 | [진라면 매운맛](https://www.genrank.com/ko-kr/e/%EC%A7%84%EB%9D%BC%EB%A9%B4-%EB%A7%A4%EC%9A%B4%EB%A7%9B) | 「오뚜기 진라면」은 0개 |
| 진라면컵 순한맛 | [가장 맛있는 라면과 간편식은?](https://www.genrank.com/ko-kr/q/instant-noodles-ready-meals-ko) | 6개 중 1개 | [진라면 순한맛](https://www.genrank.com/ko-kr/e/%EC%A7%84%EB%9D%BC%EB%A9%B4-%EC%88%9C%ED%95%9C%EB%A7%9B) |  |
| 열라면컵 | [요즘 제일 인기 많은 매운 라면 추천해 줘](https://www.genrank.com/ko-kr/q/food-instant-best-spicy-ramen) | 6개 중 2개 | [오뚜기 열라면](https://www.genrank.com/ko-kr/e/%EC%98%A4%EB%9A%9C%EA%B8%B0-%EC%97%B4%EB%9D%BC%EB%A9%B4) |  |
| 열라면컵 | [가장 맛있는 라면과 간편식은?](https://www.genrank.com/ko-kr/q/instant-noodles-ready-meals-ko) | 6개 중 1개 | [오뚜기 열라면](https://www.genrank.com/ko-kr/e/%EC%98%A4%EB%9A%9C%EA%B8%B0-%EC%97%B4%EB%9D%BC%EB%A9%B4) |  |
| 마열라면컵 | [요즘 제일 인기 많은 매운 라면 추천해 줘](https://www.genrank.com/ko-kr/q/food-instant-best-spicy-ramen) | 6개 중 2개 | [마열라면](https://www.genrank.com/ko-kr/e/%EB%A7%88%EC%97%B4%EB%9D%BC%EB%A9%B4) |  |
| 진짬뽕컵 | [가장 맛있는 라면과 간편식은?](https://www.genrank.com/ko-kr/q/instant-noodles-ready-meals-ko) | 6개 중 1개 | [진짬뽕](https://www.genrank.com/ko-kr/e/%EC%A7%84%EC%A7%AC%EB%BD%95) |  |
| 큰컵 삼양라면 | [가장 맛있는 라면과 간편식은?](https://www.genrank.com/ko-kr/q/instant-noodles-ready-meals-ko) | 6개 중 1개 | [삼양라면](https://www.genrank.com/ko-kr/e/%EC%82%BC%EC%96%91%EB%9D%BC%EB%A9%B4) |  |
| 컵 삼양라면 | [가장 맛있는 라면과 간편식은?](https://www.genrank.com/ko-kr/q/instant-noodles-ready-meals-ko) | 6개 중 1개 | [삼양라면](https://www.genrank.com/ko-kr/e/%EC%82%BC%EC%96%91%EB%9D%BC%EB%A9%B4) |  |
| 큰컵 삼양라면 매운맛 | [요즘 제일 인기 많은 매운 라면 추천해 줘](https://www.genrank.com/ko-kr/q/food-instant-best-spicy-ramen) | 6개 중 2개 | [삼양식품 삼양라면 매운맛](https://www.genrank.com/ko-kr/e/%EC%82%BC%EC%96%91%EC%8B%9D%ED%92%88-%EC%82%BC%EC%96%91%EB%9D%BC%EB%A9%B4-%EB%A7%A4%EC%9A%B4%EB%A7%9B) |  |
| 삼양1963 큰컵 | [가장 맛있는 라면과 간편식은?](https://www.genrank.com/ko-kr/q/instant-noodles-ready-meals-ko) | 6개 중 1개 | [삼양1963 우지라면](https://www.genrank.com/ko-kr/e/%EC%82%BC%EC%96%911963-%EC%9A%B0%EC%A7%80%EB%9D%BC%EB%A9%B4) |  |
| 팔도비빔면컵 | [가장 맛있는 라면과 간편식은?](https://www.genrank.com/ko-kr/q/instant-noodles-ready-meals-ko) | 6개 중 2개 | [팔도 팔도비빔면](https://www.genrank.com/ko-kr/e/%ED%8C%94%EB%8F%84-%ED%8C%94%EB%8F%84%EB%B9%84%EB%B9%94%EB%A9%B4) |  |
| 팔도 킹뚜껑 | [요즘 제일 인기 많은 매운 라면 추천해 줘](https://www.genrank.com/ko-kr/q/food-instant-best-spicy-ramen) | 6개 중 1개 | [팔도 킹뚜껑](https://www.genrank.com/ko-kr/e/%ED%8C%94%EB%8F%84-%ED%82%B9%EB%9A%9C%EA%BB%91) |  |
| 컵누들 매콤한맛 | [다이어트할 때 먹기 좋은 저칼로리 라면 추천해 줘](https://www.genrank.com/ko-kr/q/food-instant-best-diet-meal) | 6개 중 2개 | [오뚜기 컵누들 매콤한맛](https://www.genrank.com/ko-kr/e/%EC%98%A4%EB%9A%9C%EA%B8%B0-%EC%BB%B5%EB%88%84%EB%93%A4-%EB%A7%A4%EC%BD%A4%ED%95%9C%EB%A7%9B) |  |
| 컵누들 매콤한맛 | [가성비 좋은 간편식은?](https://www.genrank.com/ko-kr/q/instant-meals-offer-value-money-ko) | 6개 중 1개 | [오뚜기 컵누들](https://www.genrank.com/ko-kr/e/%EC%98%A4%EB%9A%9C%EA%B8%B0-%EC%BB%B5%EB%88%84%EB%93%A4) | 「오뚜기 컵누들 매콤한맛」은 0개 |
| 컵누들 참깨라면 | [다이어트할 때 먹기 좋은 저칼로리 라면 추천해 줘](https://www.genrank.com/ko-kr/q/food-instant-best-diet-meal) | 6개 중 1개 | [오뚜기 컵누들 참깨라면](https://www.genrank.com/ko-kr/e/%EC%98%A4%EB%9A%9C%EA%B8%B0-%EC%BB%B5%EB%88%84%EB%93%A4-%EC%B0%B8%EA%B9%A8%EB%9D%BC%EB%A9%B4) |  |
| 컵누들 참깨라면 | [가장 맛있는 라면과 간편식은?](https://www.genrank.com/ko-kr/q/instant-noodles-ready-meals-ko) | 6개 중 2개 | [참깨라면](https://www.genrank.com/ko-kr/e/%EC%B0%B8%EA%B9%A8%EB%9D%BC%EB%A9%B4) | 「오뚜기 컵누들 참깨라면」은 0개 |
| 컵누들 열라면 | [다이어트할 때 먹기 좋은 저칼로리 라면 추천해 줘](https://www.genrank.com/ko-kr/q/food-instant-best-diet-meal) | 6개 중 1개 | [컵누들 열라면](https://www.genrank.com/ko-kr/e/%EC%BB%B5%EB%88%84%EB%93%A4-%EC%97%B4%EB%9D%BC%EB%A9%B4) |  |
| 누들핏 육개장사발면맛 | [다이어트할 때 먹기 좋은 저칼로리 라면 추천해 줘](https://www.genrank.com/ko-kr/q/food-instant-best-diet-meal) | 6개 중 1개 | [농심 누들핏 육개장사발면맛](https://www.genrank.com/ko-kr/e/%EB%86%8D%EC%8B%AC-%EB%88%84%EB%93%A4%ED%95%8F-%EC%9C%A1%EA%B0%9C%EC%9E%A5%EC%82%AC%EB%B0%9C%EB%A9%B4%EB%A7%9B) |  |

## 질문 10개와 카테고리

| 질문 | 카테고리 |
|---|---|
| [요즘 제일 인기 많은 매운 라면 추천해 줘](https://www.genrank.com/ko-kr/q/food-instant-best-spicy-ramen) | [products-food-instant](https://www.genrank.com/ko-kr/c/products-food-instant) |
| [다이어트할 때 먹기 좋은 저칼로리 라면 추천해 줘](https://www.genrank.com/ko-kr/q/food-instant-best-diet-meal) | [products-food-instant](https://www.genrank.com/ko-kr/c/products-food-instant) |
| [가장 맛있는 라면과 간편식은?](https://www.genrank.com/ko-kr/q/instant-noodles-ready-meals-ko) | [products-food-instant](https://www.genrank.com/ko-kr/c/products-food-instant) |
| [가성비 좋은 간편식은?](https://www.genrank.com/ko-kr/q/instant-meals-offer-value-money-ko) | [products-food-instant](https://www.genrank.com/ko-kr/c/products-food-instant) |
| [자취생이 쟁여두기 좋은 가성비 간편식 추천해 줘](https://www.genrank.com/ko-kr/q/food-instant-transactional-solo-meal) | [products-food-instant](https://www.genrank.com/ko-kr/c/products-food-instant) |
| [편의점 도시락 맛있는 거 추천해 줘](https://www.genrank.com/ko-kr/q/food-instant-best-convenience-store-food) | [products-food-instant](https://www.genrank.com/ko-kr/c/products-food-instant) |
| [아침 식사 대용으로 먹기 좋은 셰이크 추천해 줘](https://www.genrank.com/ko-kr/q/food-breakfast-best-meal-replacement) | [products-food-breakfast](https://www.genrank.com/ko-kr/c/products-food-breakfast) |
| [꾸덕한 그릭요거트 추천해 줘](https://www.genrank.com/ko-kr/q/food-dairy-best-greek-yogurt) | [products-food-dairy](https://www.genrank.com/ko-kr/c/products-food-dairy) |
| [맛있는 단백질 음료 추천해 줘](https://www.genrank.com/ko-kr/q/health-sports-nutrition-best-protein-drink) | [products-health-sports-nutrition](https://www.genrank.com/ko-kr/c/products-health-sports-nutrition) |
| [즉석밥 브랜드 중에 어디가 제일 맛있어?](https://www.genrank.com/ko-kr/q/food-instant-best-instant-rice) | [products-food-instant](https://www.genrank.com/ko-kr/c/products-food-instant) |

## 이름 73개

| GenRank 이름 | 이 서비스에서 이은 것 |
|---|---|
| [곰곰 소불고기볶음밥](https://www.genrank.com/ko-kr/e/%EA%B3%B0%EA%B3%B0-%EC%86%8C%EB%B6%88%EA%B3%A0%EA%B8%B0%EB%B3%B6%EC%9D%8C%EB%B0%A5) | 다음 끼니 메뉴 |
| [그릭데이 시그니처 그릭요거트](https://www.genrank.com/ko-kr/e/%EA%B7%B8%EB%A6%AD%EB%8D%B0%EC%9D%B4-%EC%8B%9C%EA%B7%B8%EB%8B%88%EC%B2%98-%EA%B7%B8%EB%A6%AD%EC%9A%94%EA%B1%B0%ED%8A%B8) | 다음 끼니 메뉴 |
| [까르보불닭](https://www.genrank.com/ko-kr/e/%EA%B9%8C%EB%A5%B4%EB%B3%B4%EB%B6%88%EB%8B%AD) | 컵 까르보불닭볶음면 |
| [너구리](https://www.genrank.com/ko-kr/e/%EB%84%88%EA%B5%AC%EB%A6%AC) | 너구리 큰사발 |
| [농심](https://www.genrank.com/ko-kr/e/%EB%86%8D%EC%8B%AC) | 브랜드 페이지 |
| [농심 너구리 (얼큰)](https://www.genrank.com/ko-kr/e/%EB%86%8D%EC%8B%AC-%EB%84%88%EA%B5%AC%EB%A6%AC-%EC%96%BC%ED%81%B0) | 너구리 큰사발 |
| [농심 누들핏 육개장사발면맛](https://www.genrank.com/ko-kr/e/%EB%86%8D%EC%8B%AC-%EB%88%84%EB%93%A4%ED%95%8F-%EC%9C%A1%EA%B0%9C%EC%9E%A5%EC%82%AC%EB%B0%9C%EB%A9%B4%EB%A7%9B) | 누들핏 육개장사발면맛 |
| [농심 멸치칼국수](https://www.genrank.com/ko-kr/e/%EB%86%8D%EC%8B%AC-%EB%A9%B8%EC%B9%98%EC%B9%BC%EA%B5%AD%EC%88%98) | 멸치칼국수 사발 |
| [농심 사천짜파게티](https://www.genrank.com/ko-kr/e/%EB%86%8D%EC%8B%AC-%EC%82%AC%EC%B2%9C%EC%A7%9C%ED%8C%8C%EA%B2%8C%ED%8B%B0) | 사천짜파게티 큰사발 |
| [농심 신라면](https://www.genrank.com/ko-kr/e/%EB%86%8D%EC%8B%AC-%EC%8B%A0%EB%9D%BC%EB%A9%B4) | 신라면 큰사발, 신라면컵 |
| [농심 신라면 건면](https://www.genrank.com/ko-kr/e/%EB%86%8D%EC%8B%AC-%EC%8B%A0%EB%9D%BC%EB%A9%B4-%EA%B1%B4%EB%A9%B4) | 신라면 건면 사발 |
| [농심 안성탕면](https://www.genrank.com/ko-kr/e/%EB%86%8D%EC%8B%AC-%EC%95%88%EC%84%B1%ED%83%95%EB%A9%B4) | 안성탕면컵 |
| [농심 얼큰한 너구리 (120g X 20개)](https://www.genrank.com/ko-kr/e/%EB%86%8D%EC%8B%AC-%EC%96%BC%ED%81%B0%ED%95%9C-%EB%84%88%EA%B5%AC%EB%A6%AC-120g-x-20%EA%B0%9C) | 너구리 큰사발 |
| [뉴케어 올프로틴 고소한맛](https://www.genrank.com/ko-kr/e/%EB%89%B4%EC%BC%80%EC%96%B4-%EC%98%AC%ED%94%84%EB%A1%9C%ED%8B%B4-%EA%B3%A0%EC%86%8C%ED%95%9C%EB%A7%9B) | 다음 끼니 메뉴 |
| [돈까스&제육더블정식](https://www.genrank.com/ko-kr/e/%EB%8F%88%EA%B9%8C%EC%8A%A4-%EC%A0%9C%EC%9C%A1%EB%8D%94%EB%B8%94%EC%A0%95%EC%8B%9D) | 다음 끼니 메뉴 |
| [마열라면](https://www.genrank.com/ko-kr/e/%EB%A7%88%EC%97%B4%EB%9D%BC%EB%A9%B4) | 마열라면컵 |
| [맛꾼 인계동식 맑은해장국](https://www.genrank.com/ko-kr/e/%EB%A7%9B%EA%BE%BC-%EC%9D%B8%EA%B3%84%EB%8F%99%EC%8B%9D-%EB%A7%91%EC%9D%80%ED%95%B4%EC%9E%A5%EA%B5%AD) | 다음 끼니 메뉴 |
| [맛장우](https://www.genrank.com/ko-kr/e/%EB%A7%9B%EC%9E%A5%EC%9A%B0) | 다음 끼니 메뉴 |
| [백종원 편의점 도시락 시리즈](https://www.genrank.com/ko-kr/e/%EB%B0%B1%EC%A2%85%EC%9B%90-%ED%8E%B8%EC%9D%98%EC%A0%90-%EB%8F%84%EC%8B%9C%EB%9D%BD-%EC%8B%9C%EB%A6%AC%EC%A6%88) | 다음 끼니 메뉴 |
| [불닭볶음면](https://www.genrank.com/ko-kr/e/%EB%B6%88%EB%8B%AD%EB%B3%B6%EC%9D%8C%EB%A9%B4) | 큰컵 불닭볶음면, 컵 불닭볶음면 |
| [비비고 설렁탕 파우치](https://www.genrank.com/ko-kr/e/%EB%B9%84%EB%B9%84%EA%B3%A0-%EC%84%A4%EB%A0%81%ED%83%95-%ED%8C%8C%EC%9A%B0%EC%B9%98) | 다음 끼니 메뉴 |
| [비비고 육개장](https://www.genrank.com/ko-kr/e/%EB%B9%84%EB%B9%84%EA%B3%A0-%EC%9C%A1%EA%B0%9C%EC%9E%A5) | 다음 끼니 메뉴 |
| [빙그레 - 더단백 (드링크)](https://www.genrank.com/ko-kr/e/%EB%B9%99%EA%B7%B8%EB%A0%88-%EB%8D%94%EB%8B%A8%EB%B0%B1-%EB%93%9C%EB%A7%81%ED%81%AC) | 다음 끼니 메뉴 |
| [삼양 불닭볶음면 시리즈](https://www.genrank.com/ko-kr/e/%EC%82%BC%EC%96%91-%EB%B6%88%EB%8B%AD%EB%B3%B6%EC%9D%8C%EB%A9%B4-%EC%8B%9C%EB%A6%AC%EC%A6%88) | 큰컵 불닭볶음면, 컵 불닭볶음면 |
| [삼양 불닭볶음면 오리지널](https://www.genrank.com/ko-kr/e/%EC%82%BC%EC%96%91-%EB%B6%88%EB%8B%AD%EB%B3%B6%EC%9D%8C%EB%A9%B4-%EC%98%A4%EB%A6%AC%EC%A7%80%EB%84%90) | 큰컵 불닭볶음면, 컵 불닭볶음면 |
| [삼양1963 우지라면](https://www.genrank.com/ko-kr/e/%EC%82%BC%EC%96%911963-%EC%9A%B0%EC%A7%80%EB%9D%BC%EB%A9%B4) | 삼양1963 큰컵 |
| [삼양라면](https://www.genrank.com/ko-kr/e/%EC%82%BC%EC%96%91%EB%9D%BC%EB%A9%B4) | 큰컵 삼양라면, 컵 삼양라면 |
| [삼양식품](https://www.genrank.com/ko-kr/e/%EC%82%BC%EC%96%91%EC%8B%9D%ED%92%88) | 브랜드 페이지 |
| [삼양식품 삼양라면 매운맛](https://www.genrank.com/ko-kr/e/%EC%82%BC%EC%96%91%EC%8B%9D%ED%92%88-%EC%82%BC%EC%96%91%EB%9D%BC%EB%A9%B4-%EB%A7%A4%EC%9A%B4%EB%A7%9B) | 큰컵 삼양라면 매운맛 |
| [서울우유 프로틴 에너지 초코](https://www.genrank.com/ko-kr/e/%EC%84%9C%EC%9A%B8%EC%9A%B0%EC%9C%A0-%ED%94%84%EB%A1%9C%ED%8B%B4-%EC%97%90%EB%84%88%EC%A7%80-%EC%B4%88%EC%BD%94) | 다음 끼니 메뉴 |
| [세븐일레븐 한도초과 바싹불고기&함박 도시락](https://www.genrank.com/ko-kr/e/%EC%84%B8%EB%B8%90%EC%9D%BC%EB%A0%88%EB%B8%90-%ED%95%9C%EB%8F%84%EC%B4%88%EA%B3%BC-%EB%B0%94%EC%8B%B9%EB%B6%88%EA%B3%A0%EA%B8%B0-%ED%95%A8%EB%B0%95-%EB%8F%84%EC%8B%9C%EB%9D%BD) | 다음 끼니 메뉴 |
| [셀렉스 프로핏 모카초콜릿](https://www.genrank.com/ko-kr/e/%EC%85%80%EB%A0%89%EC%8A%A4-%ED%94%84%EB%A1%9C%ED%95%8F-%EB%AA%A8%EC%B9%B4%EC%B4%88%EC%BD%9C%EB%A6%BF-2) | 다음 끼니 메뉴 |
| [신라면 더 레드](https://www.genrank.com/ko-kr/e/%EC%8B%A0%EB%9D%BC%EB%A9%B4-%EB%8D%94-%EB%A0%88%EB%93%9C) | 신라면 더 레드 큰사발 |
| [신라면 블랙](https://www.genrank.com/ko-kr/e/%EC%8B%A0%EB%9D%BC%EB%A9%B4-%EB%B8%94%EB%9E%99) | 신라면 블랙사발 |
| [신라면 툼바](https://www.genrank.com/ko-kr/e/%EC%8B%A0%EB%9D%BC%EB%A9%B4-%ED%88%BC%EB%B0%94) | 신라면 툼바 큰사발 |
| [쌀밥한공기](https://www.genrank.com/ko-kr/e/%EC%8C%80%EB%B0%A5%ED%95%9C%EA%B3%B5%EA%B8%B0) | 다음 끼니 메뉴 |
| [쎈쿡](https://www.genrank.com/ko-kr/e/%EC%8E%88%EC%BF%A1) | 다음 끼니 메뉴 |
| [애슐리 볶음밥 5종 대용량](https://www.genrank.com/ko-kr/e/%EC%95%A0%EC%8A%90%EB%A6%AC-%EB%B3%B6%EC%9D%8C%EB%B0%A5-5%EC%A2%85-%EB%8C%80%EC%9A%A9%EB%9F%89) | 다음 끼니 메뉴 |
| [열라면](https://www.genrank.com/ko-kr/e/%EC%97%B4%EB%9D%BC%EB%A9%B4) | 열라면컵 |
| [오뚜기](https://www.genrank.com/ko-kr/e/%EC%98%A4%EB%9A%9C%EA%B8%B0) | 브랜드 페이지 |
| [오뚜기 3분 소스 10종](https://www.genrank.com/ko-kr/e/%EC%98%A4%EB%9A%9C%EA%B8%B0-3%EB%B6%84-%EC%86%8C%EC%8A%A4-10%EC%A2%85) | 다음 끼니 메뉴 |
| [오뚜기 3분 카레](https://www.genrank.com/ko-kr/e/%EC%98%A4%EB%9A%9C%EA%B8%B0-3%EB%B6%84-%EC%B9%B4%EB%A0%88) | 다음 끼니 메뉴 |
| [오뚜기 열라면](https://www.genrank.com/ko-kr/e/%EC%98%A4%EB%9A%9C%EA%B8%B0-%EC%97%B4%EB%9D%BC%EB%A9%B4) | 열라면컵 |
| [오뚜기 진라면](https://www.genrank.com/ko-kr/e/%EC%98%A4%EB%9A%9C%EA%B8%B0-%EC%A7%84%EB%9D%BC%EB%A9%B4) | 진라면컵 매운맛 |
| [오뚜기 컵누들](https://www.genrank.com/ko-kr/e/%EC%98%A4%EB%9A%9C%EA%B8%B0-%EC%BB%B5%EB%88%84%EB%93%A4) | 컵누들 매콤한맛 |
| [오뚜기 컵누들 매콤한맛](https://www.genrank.com/ko-kr/e/%EC%98%A4%EB%9A%9C%EA%B8%B0-%EC%BB%B5%EB%88%84%EB%93%A4-%EB%A7%A4%EC%BD%A4%ED%95%9C%EB%A7%9B) | 컵누들 매콤한맛 |
| [오뚜기 컵누들 참깨라면](https://www.genrank.com/ko-kr/e/%EC%98%A4%EB%9A%9C%EA%B8%B0-%EC%BB%B5%EB%88%84%EB%93%A4-%EC%B0%B8%EA%B9%A8%EB%9D%BC%EB%A9%B4) | 컵누들 참깨라면 |
| [오뚜기 컵밥 시리즈](https://www.genrank.com/ko-kr/e/%EC%98%A4%EB%9A%9C%EA%B8%B0-%EC%BB%B5%EB%B0%A5-%EC%8B%9C%EB%A6%AC%EC%A6%88) | 다음 끼니 메뉴 |
| [요즘 플레인 그릭요거트](https://www.genrank.com/ko-kr/e/%EC%9A%94%EC%A6%98-%ED%94%8C%EB%A0%88%EC%9D%B8-%EA%B7%B8%EB%A6%AD%EC%9A%94%EA%B1%B0%ED%8A%B8) | 다음 끼니 메뉴 |
| [진라면 매운맛](https://www.genrank.com/ko-kr/e/%EC%A7%84%EB%9D%BC%EB%A9%B4-%EB%A7%A4%EC%9A%B4%EB%A7%9B) | 진라면컵 매운맛 |
| [진라면 순한맛](https://www.genrank.com/ko-kr/e/%EC%A7%84%EB%9D%BC%EB%A9%B4-%EC%88%9C%ED%95%9C%EB%A7%9B) | 진라면컵 순한맛 |
| [진짬뽕](https://www.genrank.com/ko-kr/e/%EC%A7%84%EC%A7%AC%EB%BD%95) | 진짬뽕컵 |
| [짜파게티](https://www.genrank.com/ko-kr/e/%EC%A7%9C%ED%8C%8C%EA%B2%8C%ED%8B%B0) | 짜파게티 큰사발 |
| [참깨라면](https://www.genrank.com/ko-kr/e/%EC%B0%B8%EA%B9%A8%EB%9D%BC%EB%A9%B4) | 컵누들 참깨라면 |
| [컵누들](https://www.genrank.com/ko-kr/e/%EC%BB%B5%EB%88%84%EB%93%A4) | 컵누들 매콤한맛 |
| [컵누들 열라면](https://www.genrank.com/ko-kr/e/%EC%BB%B5%EB%88%84%EB%93%A4-%EC%97%B4%EB%9D%BC%EB%A9%B4) | 컵누들 열라면 |
| [코스트코 오뚜기 3분 카레 12개+짜장 6개](https://www.genrank.com/ko-kr/e/%EC%BD%94%EC%8A%A4%ED%8A%B8%EC%BD%94-%EC%98%A4%EB%9A%9C%EA%B8%B0-3%EB%B6%84-%EC%B9%B4%EB%A0%88-12%EA%B0%9C-%EC%A7%9C%EC%9E%A5-6%EA%B0%9C) | 다음 끼니 메뉴 |
| [테이크핏 맥스 고소한맛](https://www.genrank.com/ko-kr/e/%ED%85%8C%EC%9D%B4%ED%81%AC%ED%95%8F-%EB%A7%A5%EC%8A%A4-%EA%B3%A0%EC%86%8C%ED%95%9C%EB%A7%9B) | 다음 끼니 메뉴 |
| [테이크핏 맥스 초코](https://www.genrank.com/ko-kr/e/%ED%85%8C%EC%9D%B4%ED%81%AC%ED%95%8F-%EB%A7%A5%EC%8A%A4-%EC%B4%88%EC%BD%94) | 다음 끼니 메뉴 |
| [팔도](https://www.genrank.com/ko-kr/e/%ED%8C%94%EB%8F%84) | 브랜드 페이지 |
| [팔도 킹뚜껑](https://www.genrank.com/ko-kr/e/%ED%8C%94%EB%8F%84-%ED%82%B9%EB%9A%9C%EA%BB%91) | 팔도 킹뚜껑 |
| [팔도 팔도비빔면](https://www.genrank.com/ko-kr/e/%ED%8C%94%EB%8F%84-%ED%8C%94%EB%8F%84%EB%B9%84%EB%B9%94%EB%A9%B4) | 팔도비빔면컵 |
| [하이뮨 프로틴 밸런스 액티브](https://www.genrank.com/ko-kr/e/%ED%95%98%EC%9D%B4%EB%AE%A8-%ED%94%84%EB%A1%9C%ED%8B%B4-%EB%B0%B8%EB%9F%B0%EC%8A%A4-%EC%95%A1%ED%8B%B0%EB%B8%8C) | 다음 끼니 메뉴 |
| [하이뮨 프로틴 밸런스 액티브 밤티라미수](https://www.genrank.com/ko-kr/e/%ED%95%98%EC%9D%B4%EB%AE%A8-%ED%94%84%EB%A1%9C%ED%8B%B4-%EB%B0%B8%EB%9F%B0%EC%8A%A4-%EC%95%A1%ED%8B%B0%EB%B8%8C-%EB%B0%A4%ED%8B%B0%EB%9D%BC%EB%AF%B8%EC%88%98) | 다음 끼니 메뉴 |
| [한끼만족 11첩 수반상](https://www.genrank.com/ko-kr/e/%ED%95%9C%EB%81%BC%EB%A7%8C%EC%A1%B1-11%EC%B2%A9-%EC%88%98%EB%B0%98%EC%83%81) | 다음 끼니 메뉴 |
| [한도초과 도시락](https://www.genrank.com/ko-kr/e/%ED%95%9C%EB%8F%84%EC%B4%88%EA%B3%BC-%EB%8F%84%EC%8B%9C%EB%9D%BD) | 다음 끼니 메뉴 |
| [햇반](https://www.genrank.com/ko-kr/e/%ED%96%87%EB%B0%98) | 다음 끼니 메뉴 |
| [혜자로운 도시락](https://www.genrank.com/ko-kr/e/%ED%98%9C%EC%9E%90%EB%A1%9C%EC%9A%B4-%EB%8F%84%EC%8B%9C%EB%9D%BD) | 다음 끼니 메뉴 |
| [혜자로운 시리즈](https://www.genrank.com/ko-kr/e/%ED%98%9C%EC%9E%90%EB%A1%9C%EC%9A%B4-%EC%8B%9C%EB%A6%AC%EC%A6%88) | 다음 끼니 메뉴 |
| [혜자로운 집밥 시리즈](https://www.genrank.com/ko-kr/e/%ED%98%9C%EC%9E%90%EB%A1%9C%EC%9A%B4-%EC%A7%91%EB%B0%A5-%EC%8B%9C%EB%A6%AC%EC%A6%88) | 다음 끼니 메뉴 |
| [CJ 햇반 컵반 – 육개장국밥](https://www.genrank.com/ko-kr/e/cj-%ED%96%87%EB%B0%98-%EC%BB%B5%EB%B0%98-%EC%9C%A1%EA%B0%9C%EC%9E%A5%EA%B5%AD%EB%B0%A5) | 다음 끼니 메뉴 |
| [CU 7첩한상](https://www.genrank.com/ko-kr/e/cu-7%EC%B2%A9%ED%95%9C%EC%83%81) | 다음 끼니 메뉴 |
| [GS25 오늘의 든든한 도시락](https://www.genrank.com/ko-kr/e/gs25-%EC%98%A4%EB%8A%98%EC%9D%98-%EB%93%A0%EB%93%A0%ED%95%9C-%EB%8F%84%EC%8B%9C%EB%9D%BD) | 다음 끼니 메뉴 |
