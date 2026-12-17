"""Mechanical checks for the book package. Reports what it did not check."""

from __future__ import annotations

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SCENES = ROOT / "docs" / "scenes.json"
ITEMS = ROOT / "docs" / "items.json"

# Choice ids that existed before the kiln finale. Shared ids are counted once.
BEFORE = {
    "choose_a",
    "choose_b",
    "choose_c",
    "a1",
    "a2",
    "a3",
    "a1a",
    "a1b",
    "a1c",
    "a2_slit",
    "a2_listen",
    "a3a",
    "a3b",
    "b1",
    "b1a",
    "b1b",
    "b1c",
    "b1a_kilns",
    "b1b_follow_cart",
    "b1b_strike",
    "b1b_wait",
    "b1b_smoke",
    "b2",
    "b2a",
    "b2b",
    "b2a_follow_cart",
    "b2b_enter",
    "b2b_wait",
    "b3",
    "b3a",
    "b3b",
    "b3a_follow_cart",
    "b3b_release_sevar",
    "b3b_bind_sevar",
    "b3b_follow_cart",
    "c1",
    "c1a",
    "c1b",
    "c1c",
    "c2",
    "c2a",
    "c2b",
    "c2c",
    "c3",
    "c3a",
    "c3b",
    "c2a_foot",
    "c2a_horse",
    "c2b_antidote",
    "c2b_captive",
    "c2c_cell",
    "c3a_follow",
    "c3a_wait",
    "c3b_armory",
    "c3b_escape",
}


def load(path: Path):
    return json.loads(path.read_text(encoding="utf-8"))


def texts(scene: dict) -> list[str]:
    found = list(scene.get("paragraphs") or [])
    for variant in scene.get("variants") or []:
        found.extend(variant.get("paragraphs") or [])
    for choice in scene.get("choices") or []:
        if choice.get("label"):
            found.append(choice["label"])
    if scene.get("title"):
        found.append(scene["title"])
    return found


def main() -> int:
    errors: list[str] = []
    unchecked = [
        "flag set on every path to a read",
        "fact ids in Факти lines against dossiers",
        "dossier rows that still contain hours or places",
        "Променя lines against effects (finale prose is in finale_data.mjs, not a Факти file)",
        "item stock at point of use",
    ]
    book = load(SCENES)
    items = load(ITEMS)
    item_ids = set()
    for entry in items.get("items", items if isinstance(items, list) else []):
        if isinstance(entry, dict) and entry.get("id"):
            item_ids.add(entry["id"])
    for entry in items.get("finds", []):
        if isinstance(entry, dict) and entry.get("id"):
            item_ids.add(entry["id"])
    if not item_ids and isinstance(items, dict):
        for key, entry in items.items():
            if key in {"items", "schemaVersion"}:
                continue
            if isinstance(entry, dict):
                item_ids.add(entry.get("id", key))
            elif isinstance(entry, list):
                for row in entry:
                    if isinstance(row, dict) and row.get("id"):
                        item_ids.add(row["id"])

    scenes = book["scenes"]
    by_id = {}
    for scene in scenes:
        if scene["id"] in by_id:
            errors.append(f"duplicate scene {scene['id']}")
        by_id[scene["id"]] = scene

    def targets(scene: dict) -> list[tuple[str, str]]:
        found = []
        for key in ("continueTo", "next"):
            if scene.get(key):
                found.append((key, scene[key]))
        check = scene.get("check") or {}
        for key in ("onPass", "onFail", "onDefeat"):
            if check.get(key):
                found.append((key, check[key]))
        for choice in scene.get("choices") or []:
            if choice.get("target"):
                found.append((choice.get("id", "?"), choice["target"]))
            if choice.get("declineTo"):
                found.append((f"{choice.get('id', '?')}:decline", choice["declineTo"]))
            requires = (choice.get("requires") or {}).get("item")
            if requires and item_ids and requires not in item_ids:
                errors.append(f"{scene['id']} choice {choice.get('id')} needs unknown item {requires}")
        return found

    for scene in scenes:
        for label, target in targets(scene):
            if target not in by_id:
                errors.append(f"{scene['id']} {label} -> missing {target}")
        for blob in texts(scene):
            for mark in ("TODO", "Факти:", "Променя:"):
                if mark in blob:
                    errors.append(f"{scene['id']} contains {mark}")

    start = book.get("startScene", "prologue")
    seen = set()
    stack = [
        start,
        "pack_full",
        "path_water",
        "land_blade",
        "cell_blade",
        "path_blade",
        "ambush_coffin_braced",
    ]
    while stack:
        current = stack.pop()
        if current in seen or current not in by_id:
            continue
        seen.add(current)
        for _label, target in targets(by_id[current]):
            stack.append(target)

    finale_ids = {
        "kilns_low_building",
        "kilns_watch",
        "kilns_boat",
        "kilns_path",
        "kilns_deren",
        "deren_quiet",
        "deren_loud",
        "land_high",
        "land_high_rest",
        "land_low",
        "land_low_rest",
        "land_kit",
        "land_kit_high_taken",
        "land_kit_high_left",
        "land_kit_low_taken",
        "land_kit_low_left",
        "land_care",
        "land_bound",
        "land_eve",
        "land_marten",
        "land_alone_check",
        "land_partial",
        "land_fail",
        "land_death",
        "land_assault",
        "land_rescue",
        "land_rescue_rear",
        "brenor_talk",
        "brenor_board",
        "brenor_draught",
        "brenor_father",
        "land_fork",
        "path_edge",
        "path_fall",
        "path_keep",
        "path_pace",
        "path_camp",
        "path_rush_night",
        "path_ring",
        "path_ring_kept",
        "path_ring_left",
        "path_rush_rest",
        "path_meet",
        "path_meet_ring",
        "path_plan",
        "path_plan_early",
        "path_ambush",
        "path_boarded",
        "path_ashore",
        "path_water",
        "path_ditch_out",
        "path_burned",
        "boat_day",
        "boat_held",
        "boat_open",
        "boat_captive_ambush",
        "boat_search_check",
        "boat_search_ok",
        "boat_captive",
        "boat_ambush",
        "ambush_coffin_check",
        "ambush_coffin_ok",
        "ambush_coffin_bad",
        "ambush_coffin_braced",
        "ambush_malek_scene",
        "bank_after",
        "bank_death",
        "cell_yard",
        "cell_question",
        "cell_murder",
        "cell_fight_check",
        "cell_fight_win",
        "cell_fight_hurt",
        "cell_death",
        "cell_gear",
        "cell_leave",
        "cell_foot_choice",
        "cell_land_ride",
        "cell_land_late",
        "land_blade",
        "cell_blade",
        "path_blade",
        "seat_road",
        "seat_entry",
        "seat_seal_done",
        "brenor_cell",
        "seat_side",
        "seat_record_scene",
        "rite",
        "edrian",
        "rite_edrian",
        "vael",
        "rite_refuse_scene",
        "rite_signal",
        "rite_signal_quiet",
        "rite_fire",
        "finale_stance",
        "finale_end",
    }
    combat_outcomes = {"rite_cut", "edrian_down", "edrian_death", "vael_death"}
    engine_scenes = {"pack_full"}
    unreachable = sorted(set(by_id) - seen)
    exceptions = []
    combat = []
    for scene_id in unreachable:
        if scene_id in engine_scenes:
            continue
        if scene_id in finale_ids:
            errors.append(f"unreachable finale scene {scene_id}")
        elif scene_id in combat_outcomes:
            combat.append(scene_id)
        else:
            exceptions.append(scene_id)

    new_ids = []
    for scene in scenes:
        if scene["id"] not in finale_ids and scene["id"] not in {"kilns", "a3b_kilns", "b1a_cell", "b2b_cell", "b3a_kilns", "c2c_cell"}:
            continue
        for choice in scene.get("choices") or []:
            if choice.get("availability") != "playable":
                continue
            new_ids.append(choice["id"])
    unique_new = sorted(set(new_ids))

    print(f"contentVersion {book.get('contentVersion')}")
    print(f"scenes {len(scenes)}")
    print(f"reachable {len(seen)}")
    print(f"older unreachable scenes left as exceptions: {len(exceptions)}")
    print(f"combat outcomes not traced by the script: {', '.join(combat) if combat else 'none'}")
    print(f"new playable choice ids {len(unique_new)}")
    for choice_id in unique_new:
        print(f"  {choice_id}")
    print("unchecked:")
    for item in unchecked:
        print(f"  {item}")
    if errors:
        print("FAILED")
        for error in errors:
            print(f"  {error}")
        return 1
    print("PASSED")
    return 0


if __name__ == "__main__":
    sys.exit(main())
