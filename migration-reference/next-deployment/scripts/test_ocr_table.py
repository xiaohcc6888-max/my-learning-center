"""ocr_schedule 表格版式逻辑离线单测：对照「洪东周课表」结构。"""

from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from ocr_schedule import (  # noqa: E402
    Box,
    find_table_period_rows,
    find_table_weekday_headers,
    is_table_layout,
    rebuild_table_schedule_text,
)


def make_full_grid() -> list[Box]:
    """仿照用户课表：5 列星期 × 12 节，包含多行单元格与跨节课程。"""
    width = 1080.0
    # 列中心（近似）
    # 节次列 ~40, 周一~周五
    col_x = [40, 180, 360, 540, 720, 900]
    # 行中心：节次 1..12，行高约 95
    row_y0 = 160
    row_h = 95

    boxes: list[Box] = [
        Box("节次", 10, 100, 80, 140),
        Box("星期一", 120, 100, 240, 140),
        Box("星期二", 300, 100, 420, 140),
        Box("星期三", 480, 100, 600, 140),
        Box("星期四", 660, 100, 780, 140),
        Box("星期五", 840, 100, 960, 140),
        Box("洪东周课表", 380, 30, 700, 80),
        Box("第1学期", 10, 40, 100, 80),
        Box("1/2", 110, 40, 160, 80),
    ]
    for i in range(1, 13):
        y = row_y0 + (i - 1) * row_h
        boxes.append(Box(str(i), 25, y + 30, 55, y + 60))

    def cell(col: int, period_start: int, period_end: int, lines: list[str]) -> None:
        """把一个单元格的多行文本放进对应列、对应节次纵向范围。"""
        x = col_x[col]
        y0 = row_y0 + (period_start - 1) * row_h + 8
        y1 = row_y0 + period_end * row_h - 8
        line_h = max(18, (y1 - y0) / max(len(lines), 1))
        for i, text in enumerate(lines):
            top = y0 + i * line_h
            boxes.append(Box(text, x - 70, top, x + 80, top + line_h - 4))

    # 星期一
    cell(1, 4, 4, [
        "北洋军阀史",
        "(4-5节)1-3周,5-16周/校区:仓前/场",
        "地:怨园12号楼404/教师:陈明华/教",
        "学班组成:历史241",
    ])
    cell(1, 5, 5, [
        "北洋军阀史",
        "(4-5节)第4周/校区:仓前/场",
        "地:怨园12号楼404/教师:徐扬/教",
        "学班组成:历史241",
    ])

    # 星期二
    cell(2, 3, 3, [
        "移动项目开发",
        "(3-3节)1-16周/校区:仓前/场",
        "地:勤园21号楼103/教师:马国春/教",
        "学班组成:数科242",
    ])
    cell(2, 4, 5, [
        "移动项目开发",
        "(4-5节)1-16周/校区:仓前/场",
        "地:勤园21号楼103/教师:马国春/教",
        "学班组成:数科242",
    ])
    cell(2, 6, 7, [
        "考研英语",
        "(6-7节)1-16周/校区:仓前/场",
        "地:勤园6号楼207/教师:胡新华/教",
        "学班组成:护理241;护理242",
    ])
    cell(2, 10, 12, [
        "算法设计初步",
        "(10-12节)4周,8周,12周,16周",
        "/校区:仓前/场地:勤园21号楼202/教师:张仁军/教学班组成:数科242",
    ])

    # 星期三
    cell(3, 1, 3, [
        "算法设计初步",
        "(1-3节)1-3周,5-7周,9-11周,",
        "13-15周/校区:仓前/场地:勤园7号楼303/教师:张仁军/教学班组成:数科242",
    ])
    cell(3, 4, 5, [
        "机器学习",
        "(4-5节)1-16周/校区:仓前/场",
        "地:勤园7号楼206/教师:粟会平/教",
        "学班组成:数科241;数科242",
    ])
    cell(3, 6, 7, [
        "多元统计分析",
        "(6-7节)1-16周/校区:仓前/场",
        "地:勤园21号楼202/教师:张慧增/教",
        "学班组成:数科241;数科242",
    ])
    cell(3, 8, 9, [
        "多元统计分析",
        "(8-9节)1-16周/校区:仓前/场",
        "地:勤园21号楼202/教师:张慧增/教",
        "学班组成:数科241;数科242",
    ])

    # 星期四
    cell(4, 3, 4, [
        "操作系统",
        "(3-4节)1-16周/校区:仓前/场",
        "地:勤园7号楼209/教师:李旭静/教",
        "学班组成:数科241",
    ])
    cell(4, 6, 7, [
        "操作系统",
        "(6-7节)1-16周/校区:仓前/场",
        "地:勤园7号楼209/教师:李旭静/教",
        "学班组成:数科241",
    ])

    # 星期五
    cell(5, 1, 2, [
        "数据可视化",
        "(1-2节)1-16周/校区:仓前/场",
        "地:勤园7号楼303/教师:姚乐/教",
        "学班组成:数科241;数科242",
    ])
    cell(5, 3, 4, [
        "操作系统",
        "(3-4节)1-16周/校区:仓前/场",
        "地:勤园21号楼208/教师:李旭静/教",
        "学班组成:数科241",
    ])
    cell(5, 6, 7, [
        "数据可视化",
        "(6-7节)1-16周/校区:仓前/场",
        "地:勤园21号楼208/教师:姚乐/教",
        "学班组成:数科241;数科242",
    ])
    cell(5, 8, 9, [
        "机器学习",
        "(8-9节)1-16周/校区:仓前/场",
        "地:勤园21号楼103/教师:姚乐/教",
        "学班组成:数科241;数科242",
    ])

    _ = width
    return boxes


def count_courses(text: str) -> list[str]:
    titles = []
    lines = [ln.strip() for ln in text.splitlines() if ln.strip()]
    for i, ln in enumerate(lines):
        if ln.startswith("第") and "节" in ln and i + 1 < len(lines):
            titles.append(lines[i + 1])
    return titles


def main() -> None:
    boxes = make_full_grid()
    width, height = 1080.0, 1600.0
    headers = find_table_weekday_headers(boxes, height)
    periods = find_table_period_rows(boxes, width)
    assert len(headers) == 5, [h.text for h in headers]
    assert len(periods) == 12, [p.text for p in periods]
    assert is_table_layout(boxes, width, height)

    text = rebuild_table_schedule_text(boxes, width, height)
    print("--- rebuilt ---")
    print(text)
    print("---")

    titles = count_courses(text)
    print(f"识别课程数: {len(titles)} -> {titles}")

    # 期望 16 门课（含周一两场北洋军阀史）
    assert len(titles) >= 15, f"只识别出 {len(titles)} 门: {titles}"
    assert titles.count("北洋军阀史") >= 2, titles
    assert titles.count("移动项目开发") == 2, titles
    assert titles.count("多元统计分析") == 2, titles

    # 抽查关键课与节次
    assert "北洋军阀史" in text
    assert "移动项目开发" in text
    assert "考研英语" in text
    assert "算法设计初步" in text
    assert "机器学习" in text
    assert "多元统计分析" in text
    assert "操作系统" in text
    assert "数据可视化" in text

    # 节次不能错位：周二移动项目开发应在 3 和 4-5，不是 6-7
    assert "第3节\n移动项目开发" in text
    assert "第4-5节\n移动项目开发" in text
    assert "第6-7节\n考研英语" in text
    assert "第10-12节\n算法设计初步" in text
    assert "第1-3节\n算法设计初步" in text
    assert "第6-7节\n多元统计分析" in text
    assert "第8-9节\n多元统计分析" in text
    assert "第1-2节\n数据可视化" in text

    print("ALL OK")


if __name__ == "__main__":
    main()
