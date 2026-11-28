from __future__ import annotations

import html
import re
from pathlib import Path

from reportlab.lib import colors
from reportlab.lib.enums import TA_LEFT
from reportlab.lib.pagesizes import A4, landscape
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import (
    KeepTogether,
    LongTable,
    PageBreak,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    TableStyle,
)


ROOT = Path(__file__).resolve().parent
SOURCE = ROOT / "test-cases.md"
OUTPUT = ROOT / "Deadstock_Test_Cases.pdf"


def inline_markup(value: str) -> str:
    value = html.escape(value.strip())
    value = re.sub(r"`([^`]+)`", r"<font name='Courier'>\1</font>", value)
    value = re.sub(r"\*\*([^*]+)\*\*", r"<b>\1</b>", value)
    return value


def build_pdf() -> None:
    styles = getSampleStyleSheet()
    styles.add(ParagraphStyle(
        name="DocTitle", parent=styles["Title"], fontName="Helvetica-Bold",
        fontSize=20, leading=24, textColor=colors.HexColor("#15324b"),
        alignment=TA_LEFT, spaceAfter=8,
    ))
    styles.add(ParagraphStyle(
        name="Section", parent=styles["Heading2"], fontSize=12,
        leading=15, textColor=colors.HexColor("#176b73"), spaceBefore=8,
        spaceAfter=5, keepWithNext=True,
    ))
    styles.add(ParagraphStyle(
        name="BodySmall", parent=styles["BodyText"], fontSize=8.5,
        leading=11, spaceAfter=4,
    ))
    styles.add(ParagraphStyle(
        name="Cell", parent=styles["BodyText"], fontSize=7.3,
        leading=9.2, spaceAfter=0,
    ))
    styles.add(ParagraphStyle(
        name="HeaderCell", parent=styles["Cell"], fontName="Helvetica-Bold",
        textColor=colors.white,
    ))

    page = landscape(A4)
    doc = SimpleDocTemplate(
        str(OUTPUT), pagesize=page, rightMargin=12 * mm, leftMargin=12 * mm,
        topMargin=12 * mm, bottomMargin=13 * mm,
        title="Deadstock Management System Test Cases",
        author="Deadstock Management System Team",
    )
    width = page[0] - 24 * mm
    story = []
    lines = SOURCE.read_text(encoding="utf-8").splitlines()
    index = 0
    while index < len(lines):
        line = lines[index].strip()
        if not line:
            index += 1
            continue
        if line.startswith("|"):
            raw_rows = []
            while index < len(lines) and lines[index].strip().startswith("|"):
                cells = [cell.strip() for cell in lines[index].strip().strip("|").split("|")]
                if not all(re.fullmatch(r":?-{2,}:?", cell.replace(" ", "")) for cell in cells):
                    raw_rows.append(cells)
                index += 1
            if raw_rows:
                table_data = []
                for row_number, row in enumerate(raw_rows):
                    style = styles["HeaderCell"] if row_number == 0 else styles["Cell"]
                    table_data.append([Paragraph(inline_markup(cell), style) for cell in row])
                col_widths = [width * 0.075, width * 0.34, width * 0.34, width * 0.245]
                table = LongTable(table_data, colWidths=col_widths, repeatRows=1, hAlign="LEFT")
                table.setStyle(TableStyle([
                    ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#15324b")),
                    ("VALIGN", (0, 0), (-1, -1), "TOP"),
                    ("GRID", (0, 0), (-1, -1), 0.35, colors.HexColor("#cbd5df")),
                    ("LEFTPADDING", (0, 0), (-1, -1), 5),
                    ("RIGHTPADDING", (0, 0), (-1, -1), 5),
                    ("TOPPADDING", (0, 0), (-1, -1), 4),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
                    ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#f2f6f8")]),
                ]))
                story.extend([table, Spacer(1, 5)])
            continue
        if line.startswith("# "):
            story.append(Paragraph(inline_markup(line[2:]), styles["DocTitle"]))
        elif line.startswith("## "):
            story.append(Paragraph(inline_markup(line[3:]), styles["Section"]))
        elif line.startswith("- "):
            story.append(Paragraph("&#8226; " + inline_markup(line[2:]), styles["BodySmall"]))
        else:
            story.append(Paragraph(inline_markup(line), styles["BodySmall"]))
        index += 1

    def footer(canvas, _doc):
        canvas.saveState()
        canvas.setFont("Helvetica", 8)
        canvas.setFillColor(colors.HexColor("#526273"))
        canvas.drawString(12 * mm, 7 * mm, "Deadstock Management System | Test Cases | 28 Nov 2026")
        canvas.drawRightString(page[0] - 12 * mm, 7 * mm, f"Page {_doc.page}")
        canvas.restoreState()

    doc.build(story, onFirstPage=footer, onLaterPages=footer)
    print(f"Created {OUTPUT}")


if __name__ == "__main__":
    build_pdf()
