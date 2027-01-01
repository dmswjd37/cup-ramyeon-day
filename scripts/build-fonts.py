"""화면 글꼴 만들기: Pretendard에서 이 서비스가 쓰는 글자만 추려 woff2로 저장한다.

준비: python -m pip install fonttools brotli
실행: python scripts/build-fonts.py
새 메뉴 이름처럼 추리지 않은 글자는 기기 글꼴로 나온다(글자가 깨지지 않는다). 그런 글자가 늘면 다시 실행한다.
Pretendard는 이름이 예약된 글꼴(OFL)이라, 고친 글꼴에는 다른 이름을 붙인다.
"""
from pathlib import Path

from fontTools import subset

ROOT = Path(__file__).resolve().parent.parent
FONTS = ROOT / "src/assets/fonts"
NAME = "Cup Ramyeon Sans"

sources = [*ROOT.glob("src/**/*.ts*"), *ROOT.glob("config/*.json"), ROOT / "src/data/app-data.json", ROOT / "tests/fixtures/app-data.json"]
chars = {chr(c) for c in range(0x20, 0x7F)}
for path in sources:
    chars |= set(path.read_text(encoding="utf8"))

for weight in ("Medium", "ExtraBold"):
    options = subset.Options(flavor="woff2", layout_features=["kern", "tnum", "calt", "ccmp"], hinting=False, name_IDs=["*"])  # 저작권·라이선스 표시(0, 13, 14)를 남긴다
    font = subset.load_font(str(FONTS / f"Pretendard-{weight}.otf"), options)
    subsetter = subset.Subsetter(options)
    subsetter.populate(unicodes=[ord(c) for c in chars if ord(c) >= 0x20])
    subsetter.subset(font)
    ps_name = f"{NAME.replace(' ', '')}-{weight}"
    for record in font["name"].names:
        if record.nameID in (1, 3, 4, 6, 16):
            record.string = ps_name if record.nameID in (3, 6) else NAME
    cff = font["CFF "].cff
    cff.fontNames = [ps_name]
    cff.topDictIndex[0].FullName = cff.topDictIndex[0].FamilyName = NAME
    out = FONTS / f"{ps_name}.woff2"
    subset.save_font(font, str(out), options)
    print(out.name, len(chars), "chars", out.stat().st_size, "bytes")
