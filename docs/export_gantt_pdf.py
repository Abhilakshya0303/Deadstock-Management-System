from __future__ import annotations

import warnings
from datetime import date, datetime
from pathlib import Path

import matplotlib.dates as mdates
import matplotlib.pyplot as plt
import openpyxl
from matplotlib.patches import Patch


ROOT = Path(__file__).resolve().parent
SOURCE = ROOT / "Deadstock_Gantt_Chart.xlsx"
OUTPUT = ROOT / "Deadstock_Gantt_Chart.pdf"


def as_date(value):
    if isinstance(value, datetime):
        return value.date()
    if isinstance(value, date):
        return value
    return None


def main() -> None:
    with warnings.catch_warnings():
        warnings.simplefilter("ignore")
        workbook = openpyxl.load_workbook(SOURCE, data_only=True, read_only=True)
    sheet = workbook["ProjectSchedule"]
    tasks = []
    for row in range(9, 41):
        title = sheet.cell(row, 2).value
        progress = sheet.cell(row, 4).value
        start = as_date(sheet.cell(row, 5).value)
        end = as_date(sheet.cell(row, 6).value)
        if not title or not start or not end or not isinstance(progress, (int, float)):
            continue
        tasks.append({
            "title": str(title), "owner": str(sheet.cell(row, 3).value or "Team"),
            "progress": max(0.0, min(1.0, float(progress))), "start": start, "end": end,
        })
    workbook.close()

    if not tasks:
        raise RuntimeError("No dated tasks were found in the Gantt workbook")
    today = date(2026, 11, 28)
    figure_height = max(8.5, len(tasks) * 0.32 + 2.5)
    fig, axis = plt.subplots(figsize=(16, figure_height))
    y_positions = list(range(len(tasks)))
    for y, task in zip(y_positions, tasks):
        start = mdates.date2num(task["start"])
        finish = mdates.date2num(task["end"])
        duration = max(1, finish - start + 1)
        axis.barh(y, duration, left=start, height=0.62, color="#dce5ec", edgecolor="#b6c5d1", linewidth=0.45)
        if task["progress"] > 0:
            axis.barh(y, duration * task["progress"], left=start, height=0.62,
                     color="#198c85" if task["progress"] >= 1 else "#e29a38", linewidth=0)
        axis.text(finish + 1.0, y, f'{task["progress"]:.0%}', va="center", fontsize=7, color="#334155")

    axis.set_yticks(y_positions)
    axis.set_yticklabels([f'{task["title"]}  ·  {task["owner"]}' for task in tasks], fontsize=7.2)
    axis.invert_yaxis()
    axis.set_xlim(mdates.date2num(date(2026, 8, 1)), mdates.date2num(date(2026, 12, 7)))
    axis.xaxis.set_major_locator(mdates.WeekdayLocator(byweekday=mdates.MO, interval=2))
    axis.xaxis.set_major_formatter(mdates.DateFormatter("%d %b"))
    axis.grid(axis="x", color="#e2e8f0", linewidth=0.65)
    axis.set_axisbelow(True)
    axis.axvline(mdates.date2num(today), color="#bd3c37", linewidth=1.5, linestyle="--")
    axis.text(mdates.date2num(today) + 0.7, -0.8, "Today · 28 Nov", color="#9f302d", fontsize=8)
    axis.set_title("Deadstock Management System — Project Gantt Chart", loc="left", fontsize=16,
                   fontweight="bold", color="#15324b", pad=18)
    fig.text(0.36, 0.945,
             "Progress percentages are estimates from repository-visible deliverables; hosted deployment and live integration checks remain open.",
             fontsize=8, color="#526273")
    axis.set_xlabel("2026 project schedule · evaluation milestone: 30 November", labelpad=9)
    axis.spines[["top", "right", "left"]].set_visible(False)
    axis.tick_params(axis="y", length=0, pad=7)
    axis.legend(handles=[
        Patch(facecolor="#198c85", label="Complete"),
        Patch(facecolor="#e29a38", label="In progress / partial"),
        Patch(facecolor="#dce5ec", edgecolor="#b6c5d1", label="Remaining scheduled work"),
        plt.Line2D([0], [0], color="#bd3c37", linestyle="--", label="Today"),
    ], loc="lower right", frameon=False, ncols=4, fontsize=8)
    fig.subplots_adjust(left=0.36, right=0.96, top=0.92, bottom=0.07)
    fig.savefig(OUTPUT, format="pdf", bbox_inches="tight")
    plt.close(fig)
    print(f"Created {OUTPUT}")


if __name__ == "__main__":
    main()
