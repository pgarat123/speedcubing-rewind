"""Génère les données statiques de l'app depuis l'export public WCA.

    python3 scripts/build_data.py [année]

- public/data/competitions-<année>.json : compétitions de l'année (date, ville,
  pays, coordonnées, épreuves, organisateurs et délégués, nombre de compétiteurs
  et de pays). Évite un appel API par compétition, l'API WCA limitant
  fortement le débit.
- public/data/percentiles.json : pour chaque épreuve et type (single, moyenne),
  le temps atteint à chaque part du classement mondial ("shares"). Les parts
  sont espacées de façon géométrique, de 0,01 % à 100 % : très fines au
  sommet, pour que la progression d'un world class reste visible.

À relancer avant chaque déploiement : l'export WCA est mis à jour chaque jour.
"""
import json
import os
import sys
from pathlib import Path

sys.path.insert(0, os.path.dirname(__file__))
from wca_export import open_export, read_tsv  # noqa: E402

OUT = Path(__file__).resolve().parent.parent / "public" / "data"
import math
import re
from collections import defaultdict

# Parts du classement : 700 points géométriques de 0,01 % à 100 % (écart relatif ~1,3 %).
SHARES = [10 ** (-4 + 4 * i / 699) for i in range(700)]


def build_competitions(z, year: int, iso2: dict[str, str]) -> list:
    rows = []
    for c in read_tsv(z, "WCA_export_competitions.tsv"):
        if c["cancelled"] == "1" or int(c["year"]) != year:
            continue
        start = f"{c['year']}-{int(c['month']):02d}-{int(c['day']):02d}"
        end = f"{c['end_year']}-{int(c['end_month']):02d}-{int(c['end_day']):02d}"
        rows.append([
            c["id"], c["name"], c["city_name"], iso2.get(c["country_id"], ""), start, end,
            round(int(c["latitude_microdegrees"]) / 1e6, 4), round(int(c["longitude_microdegrees"]) / 1e6, 4),
            # Épreuves proposées, pour comparer ce qu'on fait à ce qui était possible.
            c["event_specs"].split(),
            # Équipe : noms seulement (l'export contient aussi des e-mails, jamais gardés).
            staff_names(c["organizers"]),
            staff_names(c["delegates"]),
        ])
    rows.sort(key=lambda r: (r[4], r[0]))
    return rows


STAFF = re.compile(r"\[\{([^}]*)\}")


def staff_names(field: str) -> list[str]:
    return [m.strip() for m in STAFF.findall(field) if m.strip()]


def add_attendance(z, rows: list) -> None:
    """Ajoute à chaque compétition son nombre de compétiteurs et de pays
    représentés (lecture complète de la table des résultats, ~120 Mo)."""
    ids = {r[0] for r in rows}
    people: dict[str, set] = defaultdict(set)
    countries: dict[str, set] = defaultdict(set)
    for r in read_tsv(z, "WCA_export_results.tsv"):
        cid = r["competition_id"]
        if cid in ids:
            people[cid].add(r["person_id"])
            countries[cid].add(r["person_country_id"])
    for r in rows:
        r.extend([len(people[r[0]]), len(countries[r[0]])])


def build_percentiles(z) -> dict:
    out: dict = {}
    for kind, name in (("single", "WCA_export_ranks_single.tsv"), ("average", "WCA_export_ranks_average.tsv")):
        per_event: dict[str, list[int]] = {}
        for r in read_tsv(z, name):
            v = int(r["best"])
            if v > 0:
                per_event.setdefault(r["event_id"], []).append(v)
        for event, values in per_event.items():
            values.sort()
            n = len(values)
            # q[i] = temps du compétiteur classé au rang ceil(SHARES[i] * n).
            q = [values[min(n - 1, max(1, math.ceil(sh * n)) - 1)] for sh in SHARES]
            out.setdefault(event, {})[kind] = {"n": n, "q": q}
    return out


def main():
    year = int(sys.argv[1]) if len(sys.argv) > 1 else 2026
    z, export_date = open_export()
    iso2 = {c["id"]: c["iso2"] for c in read_tsv(z, "WCA_export_countries.tsv")}
    OUT.mkdir(parents=True, exist_ok=True)

    comps = build_competitions(z, year, iso2)
    add_attendance(z, comps)
    fields = ["id", "name", "city", "country_iso2", "start_date", "end_date", "lat", "lon", "event_ids", "organizers", "delegates", "competitors", "countries"]
    (OUT / f"competitions-{year}.json").write_text(
        json.dumps({"export_date": export_date, "fields": fields, "rows": comps}, ensure_ascii=False, separators=(",", ":"))
    )
    print(f"{len(comps)} compétitions {year}")

    pct = build_percentiles(z)
    (OUT / "percentiles.json").write_text(json.dumps({"export_date": export_date, "shares": [float(f"{x:.6g}") for x in SHARES], "events": pct}, separators=(",", ":")))
    print("percentiles :", {e: v.get("single", {}).get("n") for e, v in pct.items()})


if __name__ == "__main__":
    main()
