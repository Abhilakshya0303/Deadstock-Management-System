from __future__ import annotations

import datetime as dt
import html
import re
import zipfile
from pathlib import Path


WORKBOOK = Path(__file__).resolve().parent / "Deadstock_Gantt_Chart.xlsx"
SHEET_PATH = "xl/worksheets/sheet1.xml"
WORKBOOK_PATH = "xl/workbook.xml"
EXCEL_EPOCH = dt.datetime(1899, 12, 30)


def serial(value: dt.date) -> int:
    return (dt.datetime.combine(value, dt.time()) - EXCEL_EPOCH).days


def replace_cell(xml: str, reference: str, value: str, cell_type: str | None = None) -> str:
    pattern = re.compile(rf'<c\b(?=[^>]*\br="{reference}")[^>]*/>|<c\b(?=[^>]*\br="{reference}")[^>]*>.*?</c>')
    match = pattern.search(xml)
    if not match:
        raise ValueError(f"Cell {reference} was not found in the worksheet")
    original = match.group(0)
    if original.endswith("/>"):
        attributes = original[:-2]
        attributes = re.sub(r'\s+t="[^"]*"', "", attributes)
        if cell_type:
            attributes += f' t="{cell_type}"'
        if cell_type == "inlineStr":
            content = f"<is><t xml:space=\"preserve\">{html.escape(value)}</t></is>"
        else:
            content = f"<v>{value}</v>"
        replacement = attributes + ">" + content + "</c>"
    else:
        replacement = original
        if cell_type:
            replacement = re.sub(r'(<c\b[^>]*)(>)', rf'\1 t="{cell_type}"\2', replacement, count=1) if ' t="' not in replacement else replacement
        if "<v>" in replacement:
            replacement = re.sub(r"<v>.*?</v>", f"<v>{value}</v>", replacement, count=1)
        else:
            replacement = replacement.replace("</c>", f"<v>{value}</v></c>")
    return xml[:match.start()] + replacement + xml[match.end():]


def update_formula_cache(xml: str, reference: str, cached_value: int) -> str:
    pattern = re.compile(rf'(<c\b(?=[^>]*\br="{reference}")[^>]*>)(.*?)(</c>)')
    match = pattern.search(xml)
    if not match:
        raise ValueError(f"Formula cell {reference} was not found")
    body = match.group(2)
    if "<f" not in body:
        raise ValueError(f"Cell {reference} is not a formula cell")
    body = re.sub(r"<v>.*?</v>", f"<v>{cached_value}</v>", body, count=1)
    return xml[:match.start(2)] + body + xml[match.end(2):]


def main() -> None:
    updates = {
        "E3": (str(serial(dt.date(2026, 11, 28))), None),
        "E4": ("17", None),
        "D30": ("0.75", None),
        "D31": ("1", None),
        "D34": ("0.6", None),
        "D35": ("0", None),
        "E35": (str(serial(dt.date(2026, 11, 28))), None),
        "F35": (str(serial(dt.date(2026, 11, 29))), None),
        "D36": ("0.15", None),
        "E36": (str(serial(dt.date(2026, 11, 23))), None),
        "F36": (str(serial(dt.date(2026, 11, 29))), None),
        "D37": ("0", None),
        "E37": (str(serial(dt.date(2026, 11, 30))), None),
        "F37": (str(serial(dt.date(2026, 11, 30))), None),
        "D38": ("0.85", None),
        "E38": (str(serial(dt.date(2026, 11, 28))), None),
        "F38": (str(serial(dt.date(2026, 11, 28))), None),
        "D39": ("0.2", None),
        "E39": (str(serial(dt.date(2026, 11, 28))), None),
        "F39": (str(serial(dt.date(2026, 11, 29))), None),
        "D40": ("0.15", None),
        "E40": (str(serial(dt.date(2026, 11, 28))), None),
        "F40": (str(serial(dt.date(2026, 11, 29))), None),
    }
    strings = {
        "B38": "Supabase schema, migration baseline and security review",
        "C38": "Aryan",
        "B39": "Render API deployment, secrets and admin provisioning",
        "C39": "Aryan",
        "B40": "Final deliverables, hosted demo and backup/restore",
        "C40": "All",
    }

    temp = WORKBOOK.with_suffix(".tmp.xlsx")
    with zipfile.ZipFile(WORKBOOK, "r") as source:
        files = {item.filename: source.read(item.filename) for item in source.infolist()}
        sheet = files[SHEET_PATH].decode("utf-8")
        for reference, (value, cell_type) in updates.items():
            sheet = replace_cell(sheet, reference, value, cell_type)
        for reference, value in strings.items():
            sheet = replace_cell(sheet, reference, value, "inlineStr")

        start = dt.date(2026, 11, 23)
        day_columns = []
        number = 9  # column I
        while number <= 64:  # through BL
            n, letters = number, ""
            while n:
                n, remainder = divmod(n - 1, 26)
                letters = chr(65 + remainder) + letters
            day_columns.append(letters)
            number += 1
        for offset, column in enumerate(day_columns):
            sheet = update_formula_cache(sheet, f"{column}5", serial(start + dt.timedelta(days=offset)))
        for week in range(8):
            anchor = day_columns[week * 7]
            sheet = update_formula_cache(sheet, f"{anchor}4", serial(start + dt.timedelta(days=week * 7)))
        files[SHEET_PATH] = sheet.encode("utf-8")

        book = files[WORKBOOK_PATH].decode("utf-8")
        if "<calcPr" in book:
            def refresh_calculation(match: re.Match[str]) -> str:
                attributes = re.sub(r'\s+(?:calcMode|fullCalcOnLoad|forceFullCalc)="[^"]*"', "", match.group(1))
                return f'<calcPr{attributes} calcMode="auto" fullCalcOnLoad="1" forceFullCalc="1"/>'

            book = re.sub(r"<calcPr\b([^>]*)/>", refresh_calculation, book, count=1)
        else:
            book = book.replace("</workbook>", '<calcPr calcMode="auto" fullCalcOnLoad="1" forceFullCalc="1"/></workbook>')
        files[WORKBOOK_PATH] = book.encode("utf-8")

        with zipfile.ZipFile(temp, "w", compression=zipfile.ZIP_DEFLATED) as output:
            for item in source.infolist():
                output.writestr(item, files[item.filename])
    temp.replace(WORKBOOK)
    print(f"Updated {WORKBOOK}")


if __name__ == "__main__":
    main()
