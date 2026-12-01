#!/usr/bin/env python3
"""Single-command CLI for generating 3-minute Tagalog 3D Block-Town story videos.

Examples:
    python generate_video.py --story stories/story_01_bawal_tumingala.json
    python generate_video.py --rule "ang anino ng bawat tao ay may sariling buhay pagsapit ng hatinggabi" --out output/anino_town.mp4
"""

from __future__ import annotations

import argparse
from pathlib import Path

from src.pipeline import generate_story_video
from src.story_generator import generate_story_from_rule
from src.story_schema import load_story, save_story


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Generate 9:16 Tagalog 3D Block-Town animated story videos (1080x1920, 30fps, ~3 min)."
    )
    source = parser.add_mutually_exclusive_group(required=True)
    source.add_argument(
        "--story",
        type=Path,
        help="Path to a validated storyboard JSON file (e.g., stories/story_01_bawal_tumingala.json).",
    )
    source.add_argument(
        "--rule",
        type=str,
        help='Tagalog town premise/rule (e.g., "ang anino ng bawat tao ay may sariling buhay pagsapit ng hatinggabi").',
    )
    parser.add_argument(
        "--out",
        type=Path,
        default=None,
        help="Output MP4 path (defaults to output/<story_slug>.mp4).",
    )
    parser.add_argument(
        "--voice",
        type=str,
        default=None,
        help="Override Filipino TTS voice (fil-PH-AngeloNeural or fil-PH-BlessicaNeural).",
    )
    parser.add_argument(
        "--duration",
        type=float,
        default=180.0,
        help="Target video duration in seconds (default: 180.0 for a 3-minute story).",
    )
    parser.add_argument(
        "--save-story",
        type=Path,
        default=None,
        help="When using --rule, optionally save the generated storyboard JSON to this path.",
    )
    parser.add_argument(
        "--keep-temp",
        action="store_true",
        help="Keep intermediate rendered clips, audio WAVs, and ASS captions.",
    )
    args = parser.parse_args()

    print("\n[1/4] Planning & validating Tagalog storyboard...")
    if args.story:
        story = load_story(args.story)
        print(f"  Loaded story: {story.title} ({len(story.scenes)} scenes)")
    else:
        voice = args.voice or "fil-PH-AngeloNeural"
        story = generate_story_from_rule(
            args.rule,
            voice=voice,
            target_duration=args.duration,
        )
        if args.save_story:
            save_story(story, args.save_story)
            print(f"  Saved generated storyboard to {args.save_story}")
        print(f"  Generated 3-min story from rule: {story.title} ({len(story.scenes)} scenes)")

    res = generate_story_video(
        story=story,
        output_mp4=args.out,
        voice_override=args.voice,
        target_duration_override=args.duration,
        keep_temp=args.keep_temp,
    )
    print(
        f"\nDONE in {res['elapsed_sec']}s -> {res['output_path']} "
        f"({res['duration']}s / {res['size_mb']} MB)\n"
    )


if __name__ == "__main__":
    main()
