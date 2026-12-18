#!/usr/bin/env python3
"""Build the outlined SVG and both PNGs with PyGObject, Pycairo, librsvg, and ImageMagick."""

from ctypes import CDLL, c_char_p, c_void_p
from ctypes.util import find_library
from math import cos, hypot, sin, tau
from pathlib import Path
from random import Random
from subprocess import run
from tempfile import TemporaryDirectory

import cairo
import gi

gi.require_foreign("cairo")
gi.require_version("Pango", "1.0")
gi.require_version("PangoCairo", "1.0")
from gi.repository import Pango, PangoCairo

SOURCE = Path(__file__).resolve().parent
ROOT = SOURCE.parents[1]
PUBLIC = ROOT / "public"
IMAGES = ROOT / "docs" / "images"
WHITE = "#f5f7fa"
SECONDARY = "#c6ccd6"


def coordinates(values):
    return " ".join(f"{value:.2f}" for value in values)


def contour(radius, angle, aspect, phase):
    # Keep adjacent growth rings related while varying their thickness and spacing.
    waviness = (
        0.073 * cos(3 * angle + phase)
        + 0.042 * sin(5 * angle - phase * 0.7)
        + 0.018 * cos(8 * angle + phase * 1.4)
        + 0.009 * sin(13 * angle - phase)
    )
    distance = radius * (1 + waviness)
    return distance * cos(angle), distance * sin(angle) * aspect


def line_segments(points):
    pairs = [coordinates(point) for point in points]
    return "L" + "\n       ".join(" ".join(pairs[i:i + 8]) for i in range(0, len(pairs), 8))


def ring_path(radius, phase):
    points = [contour(radius, step * tau / 144, 0.66, phase) for step in range(144)]
    return f"M{coordinates(points[0])}{line_segments(points[1:])}Z"


def fibre_path(radius, phase, opening):
    points = [
        contour(radius, opening + step * (tau - 2 * opening) / 104, 0.70, phase)
        for step in range(105)
    ]
    lower_x, lower_y = points[0]
    upper_x, upper_y = points[-1]
    lower_tip = 0.42 * radius + 14
    upper_tip = -0.43 * radius - 18
    lower_dx, lower_dy = points[1][0] - lower_x, points[1][1] - lower_y
    upper_dx, upper_dy = upper_x - points[-2][0], upper_y - points[-2][1]
    lower_handle = 100 / hypot(lower_dx, lower_dy)
    upper_handle = 100 / hypot(upper_dx, upper_dy)
    lower_curve = coordinates((
        lower_x + 400, lower_tip - 25,
        lower_x - lower_dx * lower_handle, lower_y - lower_dy * lower_handle,
        lower_x, lower_y,
    ))
    upper_curve = coordinates((
        upper_x + upper_dx * upper_handle, upper_y + upper_dy * upper_handle,
        upper_x + 400, upper_tip + 32,
        1090, upper_tip,
    ))
    return (
        f"M{coordinates((1090, lower_tip))}C{lower_curve}\n      "
        f"{line_segments(points[1:])}\n       C{upper_curve}"
    )


def contours(side):
    random = Random(419 if side == "green" else 716)
    radius = 28 if side == "green" else 40
    paths = []
    limit = 1100 if side == "green" else 785
    while radius < limit:
        phase = 1.42 + radius / 870 + 0.17 * sin(radius / 127)
        if side == "green" or radius < 100:
            path = ring_path(radius, phase)
        else:
            path = fibre_path(radius, phase, 0.75 + 0.06 * sin(radius / 172))
        width = random.uniform(1.2, 2.5)
        opacity = random.uniform(0.36, 0.80)
        paths.append(f'<path d="{path}" stroke-opacity="{opacity:.3f}" stroke-width="{width:.2f}"/>')
        radius += random.uniform(15, 36) if side == "green" else random.uniform(10, 26)
    return "\n      ".join(paths)


def background():
    return f'''<defs>
    <radialGradient id="graphite" cx="51%" cy="49%" r="66%">
      <stop stop-color="#0b0f12"/>
      <stop offset=".56" stop-color="#080b0e"/>
      <stop offset="1" stop-color="#040507"/>
    </radialGradient>
    <radialGradient id="green-light">
      <stop stop-color="#5bdca4" stop-opacity=".13"/>
      <stop offset=".39" stop-color="#5bdca4" stop-opacity=".069"/>
      <stop offset=".76" stop-color="#5bdca4" stop-opacity=".018"/>
      <stop offset="1" stop-color="#5bdca4" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="orange-light">
      <stop stop-color="#ff8145" stop-opacity=".115"/>
      <stop offset=".39" stop-color="#ff8145" stop-opacity=".066"/>
      <stop offset=".76" stop-color="#ff8145" stop-opacity=".016"/>
      <stop offset="1" stop-color="#ff8145" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="green-lines" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="1"
      gradientTransform="translate(89 38) rotate(3) scale(1050 680)">
      <stop stop-color="#5bdca4" stop-opacity=".33"/>
      <stop offset=".35" stop-color="#5bdca4" stop-opacity=".27"/>
      <stop offset=".68" stop-color="#5bdca4" stop-opacity=".12"/>
      <stop offset="1" stop-color="#5bdca4" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="orange-lines" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="1"
      gradientTransform="translate(346 -10) rotate(-2) scale(1060 656)">
      <stop stop-color="#ff8145" stop-opacity=".34"/>
      <stop offset=".31" stop-color="#ff8145" stop-opacity=".28"/>
      <stop offset=".70" stop-color="#ff8145" stop-opacity=".14"/>
      <stop offset="1" stop-color="#ff8145" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="top-and-bottom" x2="0" y2="1">
      <stop stop-color="#040507" stop-opacity=".9"/>
      <stop offset=".21" stop-color="#040507" stop-opacity=".03"/>
      <stop offset=".72" stop-color="#040507" stop-opacity="0"/>
      <stop offset="1" stop-color="#040507" stop-opacity=".94"/>
    </linearGradient>
    <linearGradient id="left-and-right">
      <stop stop-color="#040507" stop-opacity=".56"/>
      <stop offset=".08" stop-color="#040507" stop-opacity=".12"/>
      <stop offset=".18" stop-color="#040507" stop-opacity="0"/>
      <stop offset=".82" stop-color="#040507" stop-opacity="0"/>
      <stop offset=".92" stop-color="#040507" stop-opacity=".12"/>
      <stop offset="1" stop-color="#040507" stop-opacity=".56"/>
    </linearGradient>
  </defs>
  <g id="background" aria-hidden="true">
    <path fill="url(#graphite)" d="M0 0h2560v1280H0z"/>
    <ellipse cx="374" cy="597" rx="1070" ry="670" fill="url(#green-light)"/>
    <ellipse cx="2155" cy="628" rx="1080" ry="683" fill="url(#orange-light)"/>
    <g fill="none" stroke="url(#green-lines)">
      <g transform="translate(322 622) rotate(-29)">
        {contours("green")}
      </g>
    </g>
    <g fill="none" stroke="url(#orange-lines)">
      <g transform="translate(1780 520) rotate(17)">
        {contours("orange")}
      </g>
    </g>
    <path fill="url(#top-and-bottom)" d="M0 0h2560v1280H0z"/>
    <path fill="url(#left-and-right)" d="M0 0h2560v1280H0z"/>
  </g>'''


def outline(value, size, weight, tracking, x, baseline, color, centered=False):
    surface = cairo.RecordingSurface(cairo.CONTENT_COLOR_ALPHA, None)
    context = cairo.Context(surface)
    options = cairo.FontOptions()
    options.set_hint_style(cairo.HINT_STYLE_NONE)
    options.set_hint_metrics(cairo.HINT_METRICS_OFF)
    context.set_font_options(options)
    layout = PangoCairo.create_layout(context)
    font = Pango.FontDescription()
    font.set_family("Manrope")
    font.set_weight(Pango.Weight(weight))
    font.set_absolute_size(size * Pango.SCALE)
    font.set_variations(f"wght={weight}")
    layout.set_font_description(font)
    attributes = Pango.AttrList()
    attributes.insert(Pango.attr_letter_spacing_new(round(tracking * Pango.SCALE)))
    layout.set_attributes(attributes)
    layout.set_text(value, -1)
    PangoCairo.layout_path(context, layout)
    left, _, right, _ = context.path_extents()
    anchor = (left + right) / 2 if centered else left
    y = baseline - layout.get_baseline() / Pango.SCALE
    commands = []
    for kind, points in context.copy_path():
        # Cairo can end a closed path with a move back to its origin.
        commands.append("MLCZ"[kind] + coordinates(points))
    path = "\n      ".join(" ".join(commands[i:i + 7]) for i in range(0, len(commands), 7))
    width = right - left
    return width, (
        f'<path aria-label="{value}" fill="{color}" '
        f'transform="translate({coordinates((x - anchor, y))})" d="{path}"/>'
    )


def lockup(name, caption, center_x, mark_right):
    name_width, name_path = outline(name, 78, 600, -2.4, 0, 850, WHITE)
    caption_width, caption_path = outline(caption, 54, 500, -0.9, 0, 921, SECONDARY)
    # Both original marks have an ink height of 766 in their 1024-unit viewBoxes.
    scale = 156 / 766
    mark_width = (mark_right - 129) * scale
    gap = 29
    left = center_x - (mark_width + gap + max(name_width, caption_width)) / 2
    mark = (PUBLIC / "brand" / f"{name.lower()}-dark.svg").read_text().strip()
    mark = mark.replace("<svg ", '<svg width="1024" height="1024" ', 1)
    mark_x = left - 129 * scale
    mark_y = 795 - 129 * scale
    text_x = left + mark_width + gap
    return f'''<g id="{name.lower()}">
    <g transform="translate({coordinates((mark_x, mark_y))}) scale({scale:.8f})">
      {mark}
    </g>
    <g transform="translate({text_x:.2f} 0)">
      {name_path}
      {caption_path}
    </g>
  </g>'''


def build_svg():
    fontconfig = CDLL(find_library("fontconfig"))
    fontconfig.FcConfigAppFontAddFile.argtypes = [c_void_p, c_char_p]
    font_file = PUBLIC / "fonts" / "Manrope-Variable.ttf"
    if not fontconfig.FcConfigAppFontAddFile(None, bytes(font_file)):
        raise RuntimeError("Could not load the repository Manrope font")

    _, title = outline("SD APPS", 220, 600, -10, 1280, 537, WHITE, centered=True)
    tagline = "One app for your mind, one for your body."
    _, subtitle = outline(tagline, 60, 500, -1.1, 1280, 647, SECONDARY, centered=True)
    svg = SOURCE / "sd-apps-banner.svg"
    svg.write_text(f'''<svg xmlns="http://www.w3.org/2000/svg" width="2560" height="1280"
    viewBox="0 0 2560 1280" role="img" aria-labelledby="title description">
  <title id="title">SD APPS</title>
  <desc id="description">{tagline} SDSB, Second brain. SDBT, Body tracker.</desc>
  {background()}
  <g id="heading">
    {title}
    {subtitle}
  </g>
  {lockup("SDSB", "Second brain", 707, 805.5)}
  {lockup("SDBT", "Body tracker", 1853, 820.25)}
</svg>
''')
    return svg


def render(svg):
    with TemporaryDirectory() as directory:
        raw = Path(directory) / "banner.png"
        run(["rsvg-convert", "-o", raw, svg], check=True)
        for filename, resize, limit in (
            ("sd-apps-banner.png", [], 1_500_000),
            ("social-preview.png", ["-filter", "Lanczos", "-resize", "1280x640"], 900_000),
        ):
            output = IMAGES / filename
            run([
                "magick", raw, *resize, "-alpha", "off", "-depth", "8", "-strip",
                "-define", "png:compression-level=9", f"PNG24:{output}",
            ], check=True)
            if output.stat().st_size >= limit:
                raise RuntimeError(f"{filename} exceeds its byte budget")


if __name__ == "__main__":
    render(build_svg())
