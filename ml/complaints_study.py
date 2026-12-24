"""What goes along with getting money back? A look at the CFPB's public complaints.

    uv run python complaints_study.py     after complaints_load.py

These are complaints to a US regulator about banks and lenders. The data says what happened, not why.
"""

from pathlib import Path

import duckdb
import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import roc_auc_score
from sklearn.preprocessing import OneHotEncoder

T = f"'{Path(__file__).parent / 'data' / 'complaints.parquet'}'"
con = duckdb.connect()
con.execute(
    f"""create view c as select *, response = 'Closed with monetary relief' as paid from {T}
        where response like 'Closed%' and product in
        ('Credit card', 'Checking or savings account', 'Prepaid card', 'Money transfer, virtual currency, or money service')
        and day >= '2024-01-01'"""
)


def show(title: str, sql: str) -> None:
    print(f"\n{title}")
    for row in con.execute(sql).fetchall():
        print(
            "  "
            + " | ".join(f"{v:.1f}" if isinstance(v, float) else str(v) for v in row)
        )


show(
    "Closed complaints, 2024 on: count, percent that got money",
    "select count(*), 100.0 * avg(paid::int) from c",
)
show(
    "By problem, at least 5,000 complaints: percent paid",
    "select product, issue, count(*), 100.0 * avg(paid::int) p from c group by all having count(*) >= 5000 order by p desc",
)
show(
    "Same problem, different company. Disputed card purchases, at least 1,000 complaints",
    """select company, count(*), 100.0 * avg(paid::int) p from c where product = 'Credit card'
       and issue = 'Problem with a purchase shown on your statement' group by all having count(*) >= 1000 order by p desc""",
)

rows = con.execute(
    "select product || ': ' || issue, company, via, coalesce(tags, 'none'), day >= '2026-01-01', paid from c using sample 400000 rows (reservoir, 7)"
).fetchall()
x, later, y = (
    [r[:4] for r in rows],
    np.array([r[4] for r in rows]),
    np.array([r[5] for r in rows]),
)
print(
    "\nHow much each thing helps predict payment. Learned on 2024 and 2025, scored on 2026. 0.5 is a coin toss"
)
for name, cols in (
    ("problem", [0]),
    ("company", [1]),
    ("problem and company", [0, 1]),
    ("everything", [0, 1, 2, 3]),
):
    part = [[r[i] for i in cols] for r in x]
    enc = OneHotEncoder(handle_unknown="infrequent_if_exist", min_frequency=50).fit(
        [p for p, l in zip(part, later) if not l]
    )
    z = enc.transform(part)
    model = LogisticRegression(max_iter=1000, C=1).fit(z[~later], y[~later])
    print(
        f"  {name:20} {roc_auc_score(y[later], model.predict_proba(z[later])[:, 1]):.2f}"
    )
