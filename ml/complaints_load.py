"""Turns the CFPB's public complaint file into a small Parquet file, reading it as a stream.

    curl -LO https://files.consumerfinance.gov/ccdb/complaints.csv.zip
    unzip -p complaints.csv.zip | uv run python complaints_load.py

Credit reporting is counted but left out of the rows. It is most of the file, and it isn't about money owed.
"""

import csv
import sys
from collections import Counter
from pathlib import Path

import duckdb

KEEP = ["Date received", "Product", "Issue", "Company", "State", "Submitted via", "Company response to consumer",
        "Timely response?", "Tags"]  # fmt: skip
folder = Path(__file__).parent / "data"
folder.mkdir(exist_ok=True)
small = folder / "complaints.csv"
csv.field_size_limit(10**8)
seen: Counter[str] = Counter()
with small.open("w", newline="") as f:
    write = csv.writer(f).writerow
    write(
        [
            "day",
            "product",
            "issue",
            "company",
            "state",
            "via",
            "response",
            "timely",
            "tags",
        ]
    )
    rows = csv.reader(sys.stdin)
    head = next(rows)
    at = [head.index(k) for k in KEEP]
    for row in rows:
        credit = row[at[1]].startswith("Credit reporting")
        seen["credit reporting" if credit else "kept"] += 1
        if not credit and row[at[0]] >= "2020-01-01":
            write([row[i] for i in at])
con = duckdb.connect()
con.execute("set memory_limit='2GB'")
con.execute(
    f"copy (from read_csv('{small}', header=true)) to '{folder / 'complaints.parquet'}' (compression zstd)"
)
small.unlink()
print(
    dict(seen),
    con.execute(
        f"select count(*), min(day), max(day) from '{folder / 'complaints.parquet'}'"
    ).fetchone(),
)
