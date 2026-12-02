"""사이트 데이터 파일(JSON)이 올바른지 확인합니다.

사용법 (사이트 폴더에서):
    python scripts/validate_data.py docs/data/events.json
    python scripts/validate_data.py docs/data/briefings.json
인자를 주지 않으면 두 파일을 모두 확인합니다.
문제가 없으면 'ok', 있으면 이유를 출력하고 종료 코드 1로 끝납니다.
"""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DEFAULT = [ROOT / "docs" / "data" / "events.json", ROOT / "docs" / "data" / "briefings.json"]
REQUIRED = {
    "events.json": ["행사명", "상태"],
    "briefings.json": ["제목", "호수", "상태"],
}


def check(path: Path) -> list[str]:
    errors = []
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except FileNotFoundError:
        return [f"{path}: 파일이 없습니다"]
    except json.JSONDecodeError as e:
        return [f"{path}: JSON 형식 오류 ({e})"]
    if not isinstance(data, list):
        return [f"{path}: 최상위가 배열이 아닙니다"]
    keys = REQUIRED.get(path.name, [])
    for i, row in enumerate(data):
        if not isinstance(row, dict):
            errors.append(f"{path}: {i}번째 항목이 객체가 아닙니다")
            continue
        for k in keys:
            if k not in row:
                errors.append(f"{path}: {i}번째 항목에 '{k}'가 없습니다")
    return errors


def main() -> int:
    paths = [Path(p) for p in sys.argv[1:]] or DEFAULT
    errors = [e for p in paths for e in check(p)]
    if errors:
        print("\n".join(errors))
        return 1
    print("ok")
    return 0


if __name__ == "__main__":
    sys.exit(main())
