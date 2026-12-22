"""Automated reliability, caching, hardware encoder, API & WebGL 3D regression suite."""

from __future__ import annotations

import os
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from app import bootstrap, get_diagnostics
from src.hw_accel import build_h264_encode_args, compute_renderer_fingerprint, detect_best_h264_encoder
from src.renderer.render_scenes import compute_scene_cache_key
from src.story_generator import _parse_what_you_want, generate_story_from_rule


class StudioReliabilityTests(unittest.TestCase):
    def test_hw_encoder_and_renderer_fingerprint(self) -> None:
        hw = detect_best_h264_encoder()
        self.assertIn("encoder", hw)
        args, enc = build_h264_encode_args("final")
        self.assertEqual(enc, hw["encoder"])
        self.assertIn("-c:v", args)
        fp = compute_renderer_fingerprint()
        self.assertEqual(len(fp), 16)

    def test_prompt_parser_props_powers_and_fight_choreography(self) -> None:
        parsed = _parse_what_you_want(
            "Kerwin Noja the saviour of BISAYA",
            "Kerwin noja has red hair and yellow basketball jersey. his super power is using basketball. His enemy is a dark rival named Lord Vex.",
        )
        self.assertEqual(parsed["hair_color"], "#dc2626")
        self.assertEqual(parsed["shirt_color"], "#facc15")
        self.assertEqual(parsed["outfit"], "jersey")
        self.assertEqual(parsed["prop_item"], "basketball")
        self.assertEqual(parsed["enemy_name"], "Lord Vex")

        for text, expected_prop in (
            ("She carried a golden key pendant", "key"),
            ("A vlogger holding a DSLR camera", "camera"),
            ("Lola stirred soup with a wooden spoon", "spoon"),
            ("He played an acoustic guitar", "guitar"),
            ("She opened an ancient secret book", "book"),
        ):
            self.assertEqual(_parse_what_you_want(text, "")["prop_item"], expected_prop)

        story = generate_story_from_rule(
            "Kerwin Noja the saviour of BISAYA",
            visual_notes="Kerwin noja has red hair and yellow basketball jersey. his super power is using basketball. His enemy is a dark rival named Lord Vex.",
            language="tl",
            target_duration=120,
            enable_web_research=False,
        )
        actions = {ch.action for sc in story.scenes for ch in sc.characters}
        shots = {sc.camera.shot for sc in story.scenes}
        self.assertIn("guard_counter", actions)
        self.assertIn("aerial_clash", actions)
        self.assertIn("dash_punch_combo", actions)
        self.assertIn("power_throw", actions)
        self.assertIn("fight_orbit", shots)
        # Ensure multi-character combat frames never spawn characters overlapping on X
        for sc in story.scenes:
            if len(sc.characters) >= 2:
                gap = abs(sc.characters[0].position[0] - sc.characters[1].position[0])
                self.assertGreaterEqual(gap, 1.1, f"Overlap risk in {sc.id}")

    def test_scene_cache_key_deterministic_and_invalidates_on_edit(self) -> None:
        story = generate_story_from_rule(
            "Test Cache Town",
            visual_notes="Funny mystery with a wooden spoon",
            language="tl",
            target_duration=60,
            enable_web_research=False,
        )
        payload = story.model_dump(mode="json")
        durs = [sc.duration for sc in story.scenes]
        offs = [sum(durs[:i]) for i in range(len(durs))]
        k0_a = compute_scene_cache_key(payload, 0, durs, offs)
        k0_b = compute_scene_cache_key(payload, 0, durs, offs)
        self.assertEqual(k0_a, k0_b)

        payload_edited = story.model_dump(mode="json")
        payload_edited["scenes"][2]["mood"] = "storm"
        k2_before = compute_scene_cache_key(payload, 2, durs, offs)
        k2_after = compute_scene_cache_key(payload_edited, 2, durs, offs)
        self.assertNotEqual(k2_before, k2_after)
        # Scene 0 unaffected by Scene 2 edit!
        self.assertEqual(k0_a, compute_scene_cache_key(payload_edited, 0, durs, offs))

    def test_fastapi_bootstrap_and_diagnostics(self) -> None:
        jb = bootstrap()
        self.assertIn("active_job", jb)
        self.assertIn("hw_encoder", jb)
        self.assertGreaterEqual(len(jb.get("styles") or []), 6)
        self.assertGreaterEqual(len(jb.get("voices") or []), 48)

        jd = get_diagnostics()
        self.assertEqual(jd["status"], "healthy")
        self.assertIn("cache", jd)
        self.assertEqual(len(jd["renderer_fingerprint"]), 16)


if __name__ == "__main__":
    unittest.main(verbosity=2)
