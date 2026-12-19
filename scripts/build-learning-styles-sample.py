#!/usr/bin/env python3
"""Build BiblioVALOR's open sample: works citing Pashler et al. (2008), from OpenAlex.

The work list is fixed: samples/learning-styles/pashler-citers-ids.txt holds the
1,840 OpenAlex IDs archived on 9 Dec 2026 for "What kind of change do we measure?"
(filter: cites:W2112955368, publication_year 1985-2025, type article|review).
This script fetches those same works again with authors, affiliations and keywords,
and writes samples/learning-styles/learning-styles-openalex.json, which
BiblioVALOR reads as an OpenAlex JSON export.

Run from the bibliovalor folder:
    python3 scripts/build-learning-styles-sample.py
Optional: OPENALEX_API_KEY=<your key> for a higher daily limit.
Python 3 standard library only. OpenAlex data is CC0 1.0.
"""
import json, os, sys, time, urllib.error, urllib.parse, urllib.request
from datetime import datetime, timezone

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
DIR = os.path.join(ROOT, "samples", "learning-styles")
IDS = os.path.join(DIR, "pashler-citers-ids.txt")
OUT = os.path.join(DIR, "learning-styles-openalex.json")
LOG = os.path.join(DIR, "build-log.json")
API = "https://api.openalex.org/works"
KEY = os.environ.get("OPENALEX_API_KEY", "")
SELECT = ("id,doi,display_name,publication_year,type,language,primary_location,"
          "authorships,keywords,topics,primary_topic,cited_by_count,"
          "referenced_works,abstract_inverted_index,biblio")
BATCH = 50


def get(params, tries=8):
    if KEY:
        params = dict(params, api_key=KEY)
    url = API + "?" + urllib.parse.urlencode(params, safe=":|,")
    for i in range(tries):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "bibliovalor-sample-builder/1.0"})
            with urllib.request.urlopen(req, timeout=60) as r:
                return json.load(r)
        except urllib.error.HTTPError as e:
            if e.code in (400, 401, 403):
                print(e.read()[:500], file=sys.stderr)
                raise
            wait = 2 ** i
            print(f"  HTTP {e.code}; retrying in {wait}s", file=sys.stderr)
            time.sleep(wait)
        except Exception as e:  # network hiccup
            wait = 2 ** i
            print(f"  {e}; retrying in {wait}s", file=sys.stderr)
            time.sleep(wait)
    raise RuntimeError("gave up on " + url)


def slim(w):
    """Keep only the fields BiblioVALOR reads, to keep the file small."""
    src = (w.get("primary_location") or {}).get("source") or {}
    auths = []
    for a in w.get("authorships") or []:
        au = a.get("author") or {}
        auths.append({
            "author_position": a.get("author_position"),
            "author": {"id": au.get("id"), "display_name": au.get("display_name"), "orcid": au.get("orcid")},
            "institutions": [{"id": i.get("id"), "display_name": i.get("display_name"), "country_code": i.get("country_code")}
                             for i in a.get("institutions") or []],
            "countries": a.get("countries") or [],
        })
    pt = w.get("primary_topic") or {}
    return {
        "id": w.get("id"),
        "doi": w.get("doi"),
        "display_name": w.get("display_name"),
        "publication_year": w.get("publication_year"),
        "type": w.get("type"),
        "language": w.get("language"),
        "primary_location": {"source": {"id": src.get("id"), "display_name": src.get("display_name")}},
        "authorships": auths,
        "keywords": [{"id": k.get("id"), "display_name": k.get("display_name"), "score": k.get("score")} for k in w.get("keywords") or []],
        "topics": [{"id": t.get("id"), "display_name": t.get("display_name")} for t in w.get("topics") or []],
        "primary_topic": {"id": pt.get("id"), "display_name": pt.get("display_name")} if pt else None,
        "cited_by_count": w.get("cited_by_count"),
        "referenced_works": w.get("referenced_works") or [],
        "abstract_inverted_index": w.get("abstract_inverted_index"),
        "biblio": w.get("biblio") or {},
    }


def main():
    ids = [s.strip() for s in open(IDS, encoding="utf-8") if s.strip()]
    print(f"{len(ids)} work IDs to fetch")
    got = {}
    for i in range(0, len(ids), BATCH):
        chunk = ids[i:i + BATCH]
        d = get({"filter": "openalex:" + "|".join(chunk), "per-page": BATCH, "select": SELECT})
        for w in d.get("results", []):
            got[w["id"].rsplit("/", 1)[-1]] = slim(w)
        print(f"  {min(i + BATCH, len(ids))}/{len(ids)}")
        time.sleep(0.15)
    works = [got[x] for x in ids if x in got]
    missing = [x for x in ids if x not in got]
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(works, f, ensure_ascii=False, separators=(",", ":"))
    log = {
        "built": datetime.now(timezone.utc).isoformat(),
        "api_key_used": bool(KEY),
        "requested": len(ids),
        "written": len(works),
        "missing_ids": missing,
        "with_authors": sum(1 for w in works if w["authorships"]),
        "with_keywords": sum(1 for w in works if w["keywords"]),
        "with_references": sum(1 for w in works if w["referenced_works"]),
        "with_abstract": sum(1 for w in works if w["abstract_inverted_index"]),
        "with_country": sum(1 for w in works if any(a["countries"] for a in w["authorships"])),
    }
    with open(LOG, "w", encoding="utf-8") as f:
        json.dump(log, f, indent=2)
    print(json.dumps(log, indent=2))
    print("Wrote", OUT)


if __name__ == "__main__":
    main()
