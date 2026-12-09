"""Génère les données statiques de l'app depuis l'export public WCA.

    python3 scripts/build_data.py [année]

- public/data/competitions-<année>.json : compétitions de l'année (date, ville,
  pays, coordonnées, épreuves, organisateurs et délégués, nombre de compétiteurs
  et de pays). Évite un appel API par compétition, l'API WCA limitant
  fortement le débit.
- public/data/competitors-<année>/<compétition>.json : compétiteurs classés de
  chaque compétition de l'année ([WCA ID, nom, pays]), pour la carte
  communauté (personnes croisées, partenaires de compétition). Chargés à la
  demande, seulement pour les compétitions de l'utilisateur.
- public/data/stats-<année>.json : repères de l'année (compétitions par
  compétiteur, année de début des compétiteurs) et faits d'histoire (nombre
  de compétitions et de compétiteurs par an, records du monde du 3x3).
- public/data/percentiles.json : pour chaque épreuve et type (single, moyenne),
  le temps atteint à chaque part du classement mondial ("shares"). Les parts
  sont espacées de façon géométrique, de 0,01 % à 100 % : très fines au
  sommet, pour que la progression d'un world class reste visible. Avec le
  nombre de personnes qui ont tenté chaque épreuve ("tried") et le continent
  de chaque pays ("continents").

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


def build_competitions(z, year: int, iso2: dict[str, str]) -> tuple[list, dict[str, str]]:
    """Compétitions de l'année, et date de début de toutes les compétitions
    (pour dater les records et compter les compétitions par an)."""
    rows = []
    dates: dict[str, str] = {}
    for c in read_tsv(z, "WCA_export_competitions.tsv"):
        if c["cancelled"] == "1":
            continue
        start = f"{c['year']}-{int(c['month']):02d}-{int(c['day']):02d}"
        dates[c["id"]] = start
        if int(c["year"]) != year:
            continue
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
    return rows, dates


STAFF = re.compile(r"\[\{([^}]*)\}")


def staff_names(field: str) -> list[str]:
    return [m.strip() for m in STAFF.findall(field) if m.strip()]


def read_results(z, rows: list, dates: dict[str, str], iso2: dict[str, str]) -> tuple[dict, dict, dict]:
    """Une lecture complète de la table des résultats (~120 Mo) pour :
    l'affluence de chaque compétition de l'année, la liste de ses compétiteurs,
    le nombre de compétiteurs par an, les records du monde du 3x3 (single) et,
    pour chaque épreuve, le nombre de personnes qui l'ont tentée (réussite ou
    non : 40 % de ceux qui tentent le 3BLD n'ont jamais réussi)."""
    ids = {r[0] for r in rows}
    people: dict[str, dict[str, tuple]] = defaultdict(dict)
    countries: dict[str, set] = defaultdict(set)
    per_year: dict[str, set] = defaultdict(set)
    wr: list = []
    tried: dict[str, set] = defaultdict(set)
    for r in read_tsv(z, "WCA_export_results.tsv"):
        cid = r["competition_id"]
        pid = r["person_id"]
        tried[r["event_id"]].add(pid)
        date = dates.get(cid)
        if date:
            per_year[date[:4]].add(pid)
        if cid in ids:
            people[cid][pid] = (pid, r["person_name"], iso2.get(r["person_country_id"], ""))
            countries[cid].add(r["person_country_id"])
        if r["event_id"] == "333" and r["regional_single_record"] == "WR" and date:
            wr.append((date, int(r["best"]), r["person_name"], pid))
    for r in rows:
        r.extend([len(people[r[0]]), len(countries[r[0]])])
    # Records successifs : chaque entrée bat la précédente.
    wr.sort(key=lambda x: (x[0], -x[1]))
    progression = []
    for x in wr:
        if not progression or x[1] < progression[-1][1]:
            progression.append(list(x))
    return people, {"people_by_year": {y: len(v) for y, v in sorted(per_year.items())}, "wr333": progression}, {e: len(v) for e, v in tried.items()}


def year_stats(people: dict, dates: dict[str, str], history: dict, year: int, export_date: str) -> dict:
    """Repères pour comparer un compétiteur à ceux de l'année."""
    comps_of: dict[str, int] = defaultdict(int)
    for plist in people.values():
        for pid in plist:
            comps_of[pid] += 1
    comps_hist: dict[int, int] = defaultdict(int)
    start_hist: dict[int, int] = defaultdict(int)
    for pid, n in comps_of.items():
        comps_hist[n] += 1
        # Le WCA ID commence par l'année de la première compétition.
        if pid[:4].isdigit():
            start_hist[int(pid[:4])] += 1
    comps_by_year: dict[str, int] = defaultdict(int)
    for d in dates.values():
        if int(d[:4]) <= year:
            comps_by_year[d[:4]] += 1
    return {
        "export_date": export_date,
        "year": year,
        "competitors": len(comps_of),
        "comps_hist": {str(k): v for k, v in sorted(comps_hist.items())},
        "start_hist": {str(k): v for k, v in sorted(start_hist.items())},
        "comps_by_year": dict(sorted(comps_by_year.items())),
        "people_by_year": {y: n for y, n in history["people_by_year"].items() if int(y) <= year},
        "wr333": history["wr333"],
    }


def write_competitors(people: dict, year: int) -> int:
    """Un fichier par compétition, refait à chaque passage (les anciens sont retirés)."""
    folder = OUT / f"competitors-{year}"
    folder.mkdir(parents=True, exist_ok=True)
    keep = set()
    for cid, plist in people.items():
        if not plist:
            continue
        name = f"{cid}.json"
        keep.add(name)
        rows = sorted(plist.values())
        (folder / name).write_text(json.dumps(rows, ensure_ascii=False, separators=(",", ":")))
    for f in folder.glob("*.json"):
        if f.name not in keep:
            f.unlink()
    return len(keep)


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
    countries = list(read_tsv(z, "WCA_export_countries.tsv"))
    iso2 = {c["id"]: c["iso2"] for c in countries}
    # Continent de chaque pays (« _Europe »…), pour le classement continental.
    continents = {c["iso2"]: c["continent_id"] for c in countries if c.get("iso2")}
    OUT.mkdir(parents=True, exist_ok=True)

    comps, dates = build_competitions(z, year, iso2)
    people, history, tried = read_results(z, comps, dates, iso2)
    fields = ["id", "name", "city", "country_iso2", "start_date", "end_date", "lat", "lon", "event_ids", "organizers", "delegates", "competitors", "countries"]
    (OUT / f"competitions-{year}.json").write_text(
        json.dumps({"export_date": export_date, "fields": fields, "rows": comps}, ensure_ascii=False, separators=(",", ":"))
    )
    print(f"{len(comps)} compétitions {year}")

    stats = year_stats(people, dates, history, year, export_date)
    (OUT / f"stats-{year}.json").write_text(json.dumps(stats, ensure_ascii=False, separators=(",", ":")))
    print(f"{stats['competitors']} compétiteurs {year}, {write_competitors(people, year)} listes de compétiteurs, WR 3x3 actuel : {stats['wr333'][-1]}")

    pct = build_percentiles(z)
    # tried : personnes qui ont tenté chaque épreuve, pour une part calculée sur elles (et pas seulement sur les classés).
    (OUT / "percentiles.json").write_text(
        json.dumps({"export_date": export_date, "shares": [float(f"{x:.6g}") for x in SHARES], "events": pct, "tried": tried, "continents": continents}, separators=(",", ":"))
    )
    print("percentiles :", {e: v.get("single", {}).get("n") for e, v in pct.items()})


if __name__ == "__main__":
    main()
