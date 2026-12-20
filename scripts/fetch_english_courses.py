#!/usr/bin/env python3
"""
Fetch official English course metadata from Technion SAP OData API, merge with
CheeseFork's Hebrew catalog (sap.cheesefork.cf), and fill any remaining gaps
(notes, missing syllabi, sports lesson types, lecturer/TA names, buildings)
using curated dictionaries + persistent cached free translation.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import re
import sys
import time
import urllib.parse
from pathlib import Path
from typing import Any

import requests

ROOT_DIR = Path(__file__).resolve().parent.parent
CURATED_PATH = ROOT_DIR / "scripts" / "curated_dicts.json"
CACHE_PATH = ROOT_DIR / "scripts" / "cache" / "translations.json"
OUT_DATA_DIR = ROOT_DIR / "extension" / "data"

SAP_BATCH_URL = "https://portalex.technion.ac.il/sap/opu/odata/sap/Z_CM_EV_CDIR_DATA_SRV/$batch?sap-client=700"
SAP_HEADERS = {
    "sec-ch-ua": '"Not/A)Brand";v="8", "Chromium";v="126", "Brave";v="126"',
    "MaxDataServiceVersion": "2.0",
    "Accept-Language": "en",
    "sec-ch-ua-mobile": "?0",
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
        "(KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36"
    ),
    "Content-Type": "multipart/mixed;boundary=batch_1d12-afbf-e3c7",
    "Accept": "multipart/mixed",
    "sap-contextid-accept": "header",
    "sap-cancel-on-close": "true",
    "X-Requested-With": "X",
    "DataServiceVersion": "2.0",
    "sec-ch-ua-platform": '"Windows"',
    "Sec-GPC": "1",
    "Origin": "https://portalex.technion.ac.il",
    "Sec-Fetch-Site": "same-origin",
    "Sec-Fetch-Mode": "cors",
    "Sec-Fetch-Dest": "empty",
    "Referer": "https://portalex.technion.ac.il/ovv/",
}

HEBREW_RE = re.compile(r"[\u0590-\u05FF]")
DEFAULT_SEMESTERS = ["2026-200", "2025-202", "2025-201", "2025-200"]

session = requests.Session()


def has_hebrew(text: str | None) -> bool:
    return bool(text and HEBREW_RE.search(text))


def text_hash(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest()[:24]


def load_json(path: Path, default: Any) -> Any:
    if path.exists():
        return json.loads(path.read_text(encoding="utf-8"))
    return default


def save_json(path: Path, data: Any, compact: bool = False) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    if compact:
        content = json.dumps(data, ensure_ascii=False, separators=(",", ":"))
    else:
        content = json.dumps(data, ensure_ascii=False, indent=2) + "\n"
    path.write_text(content, encoding="utf-8")


def sap_batch_get(query: str, retries: int = 4) -> dict[str, Any]:
    body = (
        "\r\n--batch_1d12-afbf-e3c7\r\n"
        "Content-Type: application/http\r\n"
        "Content-Transfer-Encoding: binary\r\n\r\n"
        f"GET {query} HTTP/1.1\r\n"
        "sap-cancel-on-close: true\r\n"
        "X-Requested-With: X\r\n"
        "sap-contextid-accept: header\r\n"
        "Accept: application/json\r\n"
        "Accept-Language: en\r\n"
        "DataServiceVersion: 2.0\r\n"
        "MaxDataServiceVersion: 2.0\r\n\r\n\r\n"
        "--batch_1d12-afbf-e3c7--\r\n"
    )
    delay = 2.0
    for attempt in range(1, retries + 1):
        try:
            resp = session.post(SAP_BATCH_URL, headers=SAP_HEADERS, data=body, timeout=(20, 60))
            if resp.status_code != 202:
                raise RuntimeError(f"SAP returned status {resp.status_code}")
            chunks = resp.text.replace("\r\n", "\n").strip().split("\n\n")
            if len(chunks) < 3:
                raise RuntimeError(f"Unexpected SAP batch chunks: {len(chunks)}")
            return json.loads(chunks[2].split("\n", 1)[0])
        except Exception as exc:
            if attempt == retries:
                raise
            print(f"  SAP retry {attempt}/{retries} after error: {exc}", file=sys.stderr)
            time.sleep(delay)
            delay = min(delay * 2, 20.0)
    raise RuntimeError("Unreachable")


def fetch_sap_english_courses(year: int, sap_sem: int) -> dict[str, dict[str, Any]]:
    params = urllib.parse.urlencode(
        {
            "sap-client": "700",
            "$top": "5000",
            "$filter": f"Peryr eq '{year}' and Perid eq '{sap_sem}'",
            "$select": "Otjid,Name,StudyContentDescription,OrgText,ZzAcademicLevelText,ZzSemesterNote,Responsible",
            "$expand": "Responsible",
        }
    )
    data = sap_batch_get(f"SmObjectSet?{params}")
    results = data.get("d", {}).get("results", [])
    by_course: dict[str, dict[str, Any]] = {}
    for item in results:
        otjid = (item.get("Otjid") or "").strip()
        course_num = otjid[2:] if otjid.startswith("SM") else otjid
        if course_num:
            by_course[course_num] = item
    return by_course


def fetch_cheesefork_semester(year: int, sap_sem: int, retries: int = 3) -> list[dict[str, Any]]:
    url = f"https://sap.cheesefork.cf/courses_{year}_{sap_sem}.min.js"
    delay = 2.0
    for attempt in range(1, retries + 1):
        try:
            resp = session.get(url, timeout=(15, 30))
            resp.raise_for_status()
            raw = resp.text.strip()
            prefix = "var courses_from_rishum ="
            if not raw.startswith(prefix):
                raise RuntimeError(f"Unexpected format from {url}")
            payload = raw[len(prefix) :].strip().rstrip(";")
            return json.loads(payload)
        except Exception as exc:
            if attempt == retries:
                raise
            print(f"  CheeseFork retry {attempt}/{retries} after error: {exc}", file=sys.stderr)
            time.sleep(delay)
            delay = min(delay * 2, 15.0)
    raise RuntimeError("Unreachable")


def smart_title_case_name(name: str) -> str:
    """Normalize ALL-CAPS SAP person names like 'BARAK FISHBAIN' -> 'Barak Fishbain'."""
    name = re.sub(r"\s+", " ", name.strip())
    if not name:
        return ""
    tokens = []
    for tok in name.split(" "):
        if tok in {"Dr.", "Prof.", "Assoc.", "Asst.", "Mr.", "Ms.", "Eng.", "Arch."}:
            tokens.append(tok)
        elif "-" in tok:
            tokens.append("-".join(part.capitalize() for part in tok.split("-")))
        elif tok.isupper() or tok.islower():
            tokens.append(tok.capitalize())
        else:
            tokens.append(tok)
    return " ".join(tokens)


def normalize_sap_title(title: str) -> str:
    t = re.sub(r"\s+", " ", (title or "").strip())
    if not t or t == "-":
        return ""
    # Map common variants cleanly
    mapping = {
        "Dr": "Dr.",
        "Dr.": "Dr.",
        "Prof": "Prof.",
        "Prof.": "Prof.",
        "Assoc. Prof": "Assoc. Prof.",
        "Assoc. Prof.": "Assoc. Prof.",
        "Asst. Prof": "Asst. Prof.",
        "Asst. Prof.": "Asst. Prof.",
        "Mr": "Mr.",
        "Mr.": "Mr.",
        "Ms": "Ms.",
        "Ms.": "Ms.",
    }
    return mapping.get(t, t)


def format_sap_responsible(resp_results: list[dict[str, Any]]) -> str:
    lines: list[str] = []
    for person in resp_results:
        title = normalize_sap_title(person.get("Title", ""))
        first = smart_title_case_name(person.get("FirstName", ""))
        last = smart_title_case_name(person.get("LastName", ""))
        full = " ".join(part for part in [title, first, last] if part).strip()
        if full and not has_hebrew(full):
            lines.append(full)
    return "\n".join(lines)


def clean_sap_course_name(name: str) -> str:
    """Clean occasional uppercase/trailing-zero SAP quirks while keeping acronyms readable."""
    s = re.sub(r"\s+", " ", (name or "").strip())
    if not s:
        return ""
    # If entirely uppercase English (like Jacobs-Cornell courses), convert to clean Title Case
    letters = [c for c in s if c.isalpha()]
    if letters and all(c.isupper() for c in letters):
        minor = {"of", "in", "to", "for", "and", "or", "the", "a", "an", "on", "with", "at", "by", "from"}
        keep_upper = {"AI", "ML", "UI", "UX", "3D", "2D", "DNA", "RNA", "CAD", "VLSI", "DSP", "RF", "MRI", "CT"}
        words = s.split(" ")
        out = []
        for idx, w in enumerate(words):
            clean_w = w.strip("()[]{}:,.-/")
            if clean_w in keep_upper:
                out.append(w)
            elif idx > 0 and clean_w.lower() in minor:
                out.append(w.lower())
            else:
                out.append(w.capitalize())
        return " ".join(out)
    return s


def translate_single_free(text: str) -> str:
    """Translate a single Hebrew text string to English using free endpoints with fallback."""
    cleaned = text.strip()
    if not cleaned or not has_hebrew(cleaned):
        return cleaned

    # Provider 1: translate.googleapis.com
    for attempt in range(2):
        try:
            r = session.get(
                "https://translate.googleapis.com/translate_a/single",
                params={"client": "gtx", "sl": "iw", "tl": "en", "dt": "t", "q": cleaned},
                timeout=20,
            )
            if r.status_code == 200:
                payload = r.json()
                translated = "".join(seg[0] for seg in payload[0] if seg and seg[0])
                if translated.strip():
                    return translated.strip()
        except Exception:
            time.sleep(0.8 * (attempt + 1))

    # Provider 2: clients5.google.com
    try:
        r = session.get(
            "https://clients5.google.com/translate_a/t",
            params={"client": "dict-chrome-ex", "sl": "he", "tl": "en", "q": cleaned},
            timeout=20,
        )
        if r.status_code == 200:
            payload = r.json()
            if isinstance(payload, list) and payload:
                first = payload[0]
                if isinstance(first, str) and first.strip():
                    return first.strip()
                if isinstance(first, list) and first and isinstance(first[0], str):
                    return first[0].strip()
    except Exception:
        pass

    # Provider 3: MyMemory (<= 480 chars per chunk)
    if len(cleaned) <= 480:
        try:
            r = session.get(
                "https://api.mymemory.translated.net/get",
                params={"q": cleaned, "langpair": "he|en"},
                timeout=20,
            )
            if r.status_code == 200:
                payload = r.json()
                t = payload.get("responseData", {}).get("translatedText", "")
                if t and "MYMEMORY WARNING" not in t.upper():
                    return t.strip()
        except Exception:
            pass

    return cleaned


def translate_with_cache(texts: list[str], cache: dict[str, str], label: str) -> int:
    """Batch-translate uncached Hebrew texts using separator joining for speed, falling back per-item."""
    missing: list[str] = []
    seen = set()
    for t in texts:
        t_clean = (t or "").strip()
        if not t_clean or not has_hebrew(t_clean):
            continue
        h = text_hash(t_clean)
        if h not in cache and t_clean not in seen:
            seen.add(t_clean)
            missing.append(t_clean)

    if not missing:
        return 0

    print(f"  Translating {len(missing)} uncached {label} strings...")
    translated_count = 0

    # For short strings (< 160 chars, no newlines), batch up to 20 per Google GTX request
    short_items = [m for m in missing if len(m) < 160 and "\n" not in m]
    long_items = [m for m in missing if not (len(m) < 160 and "\n" not in m)]

    batch_size = 18
    for i in range(0, len(short_items), batch_size):
        chunk = short_items[i : i + batch_size]
        joined = "\n|||CF_SEP|||\n".join(chunk)
        res = translate_single_free(joined)
        parts = [p.strip() for p in re.split(r"\|\|\|\s*CF_SEP\s*\|\|\|", res)]
        if len(parts) == len(chunk) and not any(has_hebrew(p) for p in parts):
            for src, dst in zip(chunk, parts):
                cache[text_hash(src)] = dst
                translated_count += 1
        else:
            for src in chunk:
                dst = translate_single_free(src)
                cache[text_hash(src)] = dst
                translated_count += 1
                time.sleep(0.08)
        time.sleep(0.15)
        if (i // batch_size) % 10 == 9:
            save_json(CACHE_PATH, cache)

    for idx, src in enumerate(long_items):
        dst = translate_single_free(src)
        cache[text_hash(src)] = dst
        translated_count += 1
        time.sleep(0.12)
        if idx % 20 == 19:
            save_json(CACHE_PATH, cache)

    save_json(CACHE_PATH, cache)
    return translated_count


def lookup_cached(text: str, cache: dict[str, str]) -> str:
    cleaned = (text or "").strip()
    if not cleaned:
        return ""
    if not has_hebrew(cleaned):
        return cleaned
    return cache.get(text_hash(cleaned), cleaned)


def translate_person_line(line: str, curated_titles: dict[str, str], cache: dict[str, str]) -> str:
    raw = re.sub(r"\s+", " ", line.strip())
    if not raw or not has_hebrew(raw):
        return smart_title_case_name(raw)

    prefix_en = ""
    rest = raw
    for heb_title in sorted(curated_titles.keys(), key=len, reverse=True):
        if rest.startswith(heb_title + " "):
            prefix_en = curated_titles[heb_title]
            rest = rest[len(heb_title) :].strip()
            break

    translated_name = lookup_cached(rest, cache)
    translated_name = smart_title_case_name(translated_name)
    return f"{prefix_en} {translated_name}".strip() if prefix_en else translated_name


def parse_semester_arg(sem_str: str) -> tuple[int, int, str]:
    """Convert '2026-200' -> (2026, 200, '202601')."""
    parts = sem_str.strip().split("-")
    if len(parts) != 2:
        raise ValueError(f"Invalid semester format '{sem_str}', expected YYYY-SSS (e.g. 2026-200)")
    year = int(parts[0])
    sap_sem = int(parts[1])
    cf_sem = f"{year}{sap_sem - 200 + 1:02d}"
    return year, sap_sem, cf_sem


def main() -> None:
    parser = argparse.ArgumentParser(description="Build English course bundles for CheeseFork English extension.")
    parser.add_argument(
        "--semesters",
        default=",".join(DEFAULT_SEMESTERS),
        help="Comma-separated YYYY-SSS list (default: %(default)s)",
    )
    parser.add_argument(
        "--strict-sap",
        action="store_true",
        help="Fail immediately if Technion SAP OData portal is unreachable instead of falling back to existing bundles.",
    )
    args = parser.parse_args()

    curated = load_json(CURATED_PATH, {})
    cache: dict[str, str] = load_json(CACHE_PATH, {})
    existing_common: dict[str, Any] = load_json(OUT_DATA_DIR / "common_dict.json", {})
    existing_faculties_map: dict[str, str] = dict(existing_common.get("faculties", {}))
    existing_staff_map: dict[str, str] = dict(existing_common.get("staff", {}))

    faculties_map: dict[str, str] = dict(curated.get("faculties", {}))
    frameworks_map: dict[str, str] = dict(curated.get("frameworks", {}))
    lesson_types_map: dict[str, str] = dict(curated.get("lessonTypes", {}))
    buildings_map: dict[str, str] = dict(curated.get("buildings", {}))
    academic_titles: dict[str, str] = dict(curated.get("academicTitles", {}))
    histogram_staff_titles: dict[str, str] = dict(curated.get("histogramStaffTitles", {}))

    staff_map: dict[str, str] = {}
    course_names_map: dict[str, str] = {}

    semesters_parsed = [parse_semester_arg(s) for s in args.semesters.split(",") if s.strip()]

    # Track uncached strings across all semesters
    raw_semesters_data: list[
        tuple[int, int, str, list[dict[str, Any]], dict[str, dict[str, Any]], dict[str, dict[str, str]]]
    ] = []
    strings_to_translate: list[str] = []
    short_terms_to_translate: list[str] = []
    staff_names_to_translate: list[str] = []
    sap_offline = False
    sap_failed_semesters: list[str] = []

    for year, sap_sem, cf_sem in semesters_parsed:
        print(f"Fetching semester {year}-{sap_sem} (CheeseFork {cf_sem})...")
        cf_courses = fetch_cheesefork_semester(year, sap_sem)
        existing_bundle: dict[str, dict[str, str]] = {}
        sap_failed = False

        if sap_offline:
            sap_courses = {}
            sap_failed = True
            sap_failed_semesters.append(f"{year}-{sap_sem}")
            print(f"  Skipping SAP fetch for {year}-{sap_sem} (portal already unreachable); preserving existing bundle.")
        else:
            try:
                sap_courses = fetch_sap_english_courses(year, sap_sem)
            except (requests.RequestException, RuntimeError) as exc:
                if args.strict_sap:
                    raise
                sap_courses = {}
                sap_failed = True
                sap_failed_semesters.append(f"{year}-{sap_sem}")
                if isinstance(exc, (requests.exceptions.ConnectionError, requests.exceptions.Timeout)):
                    sap_offline = True
                print(
                    f"::warning::Technion SAP OData unavailable for {year}-{sap_sem} ({exc}); "
                    "preserving existing official English course data and using cached translations for new items.",
                    file=sys.stderr,
                )

        if sap_failed:
            existing_bundle = load_json(OUT_DATA_DIR / f"courses_en_{cf_sem}.json", {}).get("courses", {})

        print(
            f"  CheeseFork courses: {len(cf_courses)}, SAP English courses: {len(sap_courses)}"
            + (f", preserved existing: {len(existing_bundle)}" if sap_failed else "")
        )
        raw_semesters_data.append((year, sap_sem, cf_sem, cf_courses, sap_courses, existing_bundle))

        for c in cf_courses:
            g = c.get("general", {})
            cnum = g.get("מספר מקצוע", "")
            sap = sap_courses.get(cnum, {})
            prev = existing_bundle.get(cnum, {}) if sap_failed else {}

            # Course name fallback check
            sap_name = clean_sap_course_name(sap.get("Name", ""))
            prev_name = (prev.get("n") or "").strip()
            heb_name = (g.get("שם מקצוע") or "").strip()
            if (
                (not sap_name or has_hebrew(sap_name))
                and (not prev_name or has_hebrew(prev_name))
                and has_hebrew(heb_name)
            ):
                short_terms_to_translate.append(heb_name)

            # Syllabus fallback check
            sap_syl = (sap.get("StudyContentDescription") or "").strip()
            prev_syl = (prev.get("s") or "").strip()
            heb_syl = (g.get("סילבוס") or "").strip()
            if (
                (not sap_syl or has_hebrew(sap_syl))
                and (not prev_syl or has_hebrew(prev_syl))
                and has_hebrew(heb_syl)
            ):
                strings_to_translate.append(heb_syl)

            # Notes
            heb_note = (g.get("הערות") or "").strip()
            if has_hebrew(heb_note):
                strings_to_translate.append(heb_note)

            # Faculty / framework gap check
            fac = (g.get("פקולטה") or "").strip()
            if fac and fac not in faculties_map:
                sap_org = (sap.get("OrgText") or "").strip()
                existing_fac = (existing_faculties_map.get(fac) or "").strip() if sap_failed else ""
                if sap_org and not has_hebrew(sap_org):
                    faculties_map[fac] = sap_org
                elif existing_fac and not has_hebrew(existing_fac):
                    faculties_map[fac] = existing_fac
                elif has_hebrew(fac):
                    short_terms_to_translate.append(fac)

            fw_raw = (g.get("מסגרת לימודים") or "").strip()
            for fw in fw_raw.splitlines():
                fw = fw.strip()
                if fw and fw not in frameworks_map and has_hebrew(fw):
                    short_terms_to_translate.append(fw)

            # Cross-match responsible Hebrew <-> SAP English
            heb_resp_lines = [l.strip() for l in (g.get("אחראים") or "").splitlines() if l.strip()]
            sap_resp_list = sap.get("Responsible", {}).get("results", [])
            if len(heb_resp_lines) == len(sap_resp_list):
                for h_line, s_person in zip(heb_resp_lines, sap_resp_list):
                    en_full = format_sap_responsible([s_person])
                    if en_full and h_line not in staff_map:
                        staff_map[h_line] = en_full

            for h_line in heb_resp_lines:
                if sap_failed and h_line not in staff_map:
                    prev_staff = (existing_staff_map.get(h_line) or "").strip()
                    if prev_staff and not has_hebrew(prev_staff):
                        staff_map[h_line] = prev_staff
                if h_line not in staff_map and has_hebrew(h_line):
                    rest = h_line
                    for ht in sorted(academic_titles.keys(), key=len, reverse=True):
                        if rest.startswith(ht + " "):
                            rest = rest[len(ht) :].strip()
                            break
                    staff_names_to_translate.append(rest)

            for s in c.get("schedule", []):
                lt = (s.get("סוג") or "").strip()
                if lt and lt not in lesson_types_map and has_hebrew(lt):
                    short_terms_to_translate.append(lt)
                bld = (s.get("בניין") or "").strip()
                if bld and bld not in buildings_map and has_hebrew(bld):
                    short_terms_to_translate.append(bld)
                for p_line in (s.get("מרצה/מתרגל") or "").splitlines():
                    p_line = p_line.strip()
                    if p_line and p_line not in staff_map and has_hebrew(p_line):
                        rest = p_line
                        for ht in sorted(academic_titles.keys(), key=len, reverse=True):
                            if rest.startswith(ht + " "):
                                rest = rest[len(ht) :].strip()
                                break
                        staff_names_to_translate.append(rest)

    # Translate uncached batches
    translate_with_cache(short_terms_to_translate, cache, "short catalog terms")
    translate_with_cache(staff_names_to_translate, cache, "lecturer/TA names")
    translate_with_cache(strings_to_translate, cache, "notes/syllabi")

    # Populate remaining mappings in common_dict
    for _, _, _, cf_courses, _, _ in raw_semesters_data:
        for c in cf_courses:
            g = c.get("general", {})
            fac = (g.get("פקולטה") or "").strip()
            if fac and fac not in faculties_map:
                faculties_map[fac] = lookup_cached(fac, cache)
            for fw in (g.get("מסגרת לימודים") or "").splitlines():
                fw = fw.strip()
                if fw and fw not in frameworks_map:
                    frameworks_map[fw] = lookup_cached(fw, cache)
            for h_line in (g.get("אחראים") or "").splitlines():
                h_line = h_line.strip()
                if h_line and h_line not in staff_map:
                    staff_map[h_line] = translate_person_line(h_line, academic_titles, cache)
            for s in c.get("schedule", []):
                lt = (s.get("סוג") or "").strip()
                if lt and lt not in lesson_types_map:
                    lesson_types_map[lt] = smart_title_case_name(lookup_cached(lt, cache))
                bld = (s.get("בניין") or "").strip()
                if bld and bld not in buildings_map:
                    buildings_map[bld] = lookup_cached(bld, cache)
                for p_line in (s.get("מרצה/מתרגל") or "").splitlines():
                    p_line = p_line.strip()
                    if p_line and p_line not in staff_map:
                        staff_map[p_line] = translate_person_line(p_line, academic_titles, cache)

    # Write per-semester English course bundles
    OUT_DATA_DIR.mkdir(parents=True, exist_ok=True)
    bundled_semesters = []

    for year, sap_sem, cf_sem, cf_courses, sap_courses, existing_bundle in raw_semesters_data:
        courses_out: dict[str, dict[str, str]] = {}
        stats = {"total": 0, "sap_name": 0, "sap_syl": 0, "heb_name_left": 0, "heb_syl_left": 0, "heb_note_left": 0}

        for c in cf_courses:
            g = c.get("general", {})
            cnum = (g.get("מספר מקצוע") or "").strip()
            if not cnum:
                continue
            stats["total"] += 1
            sap = sap_courses.get(cnum, {})
            prev = existing_bundle.get(cnum, {})

            sap_name = clean_sap_course_name(sap.get("Name", ""))
            prev_name = (prev.get("n") or "").strip()
            if sap_name and not has_hebrew(sap_name):
                en_name = sap_name
                stats["sap_name"] += 1
            elif prev_name and not has_hebrew(prev_name):
                en_name = prev_name
                stats["sap_name"] += 1
            else:
                en_name = lookup_cached(g.get("שם מקצוע", ""), cache)

            sap_syl = (sap.get("StudyContentDescription") or "").strip()
            prev_syl = (prev.get("s") or "").strip()
            if sap_syl and not has_hebrew(sap_syl):
                en_syl = sap_syl
                stats["sap_syl"] += 1
            elif prev_syl and not has_hebrew(prev_syl):
                en_syl = prev_syl
                stats["sap_syl"] += 1
            else:
                en_syl = lookup_cached(g.get("סילבוס", ""), cache)

            en_note = lookup_cached(g.get("הערות", ""), cache)

            if has_hebrew(en_name):
                stats["heb_name_left"] += 1
            if has_hebrew(en_syl):
                stats["heb_syl_left"] += 1
            if has_hebrew(en_note):
                stats["heb_note_left"] += 1

            en_resp = format_sap_responsible(sap.get("Responsible", {}).get("results", []))
            if not en_resp:
                prev_resp = (prev.get("r") or "").strip()
                if prev_resp and not has_hebrew(prev_resp):
                    en_resp = prev_resp
            if not en_resp and g.get("אחראים"):
                en_resp = "\n".join(
                    staff_map.get(line.strip(), line.strip())
                    for line in g["אחראים"].splitlines()
                    if line.strip()
                )

            entry: dict[str, str] = {"n": en_name}
            if en_syl:
                entry["s"] = en_syl
            if en_note:
                entry["nt"] = en_note
            if en_resp:
                entry["r"] = en_resp

            courses_out[cnum] = entry
            # Keep newest English name in cross-semester lookup
            if cnum not in course_names_map and en_name and not has_hebrew(en_name):
                course_names_map[cnum] = en_name

        out_file = OUT_DATA_DIR / f"courses_en_{cf_sem}.json"
        save_json(out_file, {"semester": cf_sem, "sap": f"{year}-{sap_sem}", "courses": courses_out}, compact=True)
        bundled_semesters.append(cf_sem)
        print(
            f"Wrote {out_file.name}: {stats['total']} courses | "
            f"SAP names: {stats['sap_name']}/{stats['total']} | "
            f"SAP syllabi: {stats['sap_syl']}/{stats['total']} | "
            f"Leftover Hebrew (name/syl/note): {stats['heb_name_left']}/{stats['heb_syl_left']}/{stats['heb_note_left']}"
        )

    common_dict = {
        "bundledSemesters": bundled_semesters,
        "faculties": faculties_map,
        "frameworks": frameworks_map,
        "lessonTypes": lesson_types_map,
        "buildings": buildings_map,
        "days": curated.get("days", {}),
        "academicTitles": academic_titles,
        "histogramStaffTitles": histogram_staff_titles,
        "staff": staff_map,
        "courseNames": course_names_map,
    }
    save_json(OUT_DATA_DIR / "common_dict.json", common_dict, compact=True)
    print(
        f"Wrote common_dict.json: {len(faculties_map)} faculties, {len(lesson_types_map)} lessonTypes, "
        f"{len(buildings_map)} buildings, {len(staff_map)} staff, {len(course_names_map)} courseNames."
    )


if __name__ == "__main__":
    main()
