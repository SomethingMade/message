#!/usr/bin/env python3
"""Haba Messenger promo video renderer: Pillow frames -> MP4, muxed with narration."""
import math, os, re, subprocess, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageChops
import imageio, imageio_ffmpeg

BASE = os.path.dirname(os.path.abspath(__file__))
W, H, FPS = 1280, 720, 25
TAIL = 1.6
FONT_B = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
FONT_R = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
CREATOR_F, REG_F = FONT_B, FONT_R

AMBER = (255, 176, 32); AMBER_D = (232, 154, 0)
WHITE = (242, 242, 247); MUTED = (168, 168, 176); FAINT = (120, 120, 128)
SURFACE = (20, 20, 22); SURFACE2 = (28, 28, 30); BORDER = (44, 44, 48)
GREEN = (48, 209, 88); DARK = (17, 17, 17)

SEGMENTS = [
    "Meet Haba Messenger, simple, private messaging made for the way you connect every day.",
    "Send end-to-end encrypted chats, photos, stickers, and voice notes.",
    "Protected by two-step verification, and sign-in with phone or email.",
    "Share what matters with status updates, bring people together in groups and communities, and discover channels worth following.",
    "On your phone or on the web, your conversations stay in sync. And you can even explore a preview before creating an account.",
    "Haba Messenger. Private by design. Simple, secure, and yours.",
]

_cache = {}
def F(size, bold=False):
    k = (size, bold)
    if k not in _cache:
        _cache[k] = ImageFont.truetype(FONT_B if bold else FONT_R, size)
    return _cache[k]

def clamp01(x): return max(0.0, min(1.0, x))
def ease_out(x):
    x = clamp01(x); return 1 - (1 - x) ** 3
def ease_back(x):
    x = clamp01(x); c = 1.70158
    return 1 + (c + 1) * (x - 1) ** 3 + c * (x - 1) ** 2
def lerp(a, b, t): return a + (b - a) * t

# ---------- backgrounds & assets ----------
def make_bg():
    yy, xx = np.mgrid[0:H, 0:W].astype(float)
    img = np.zeros((H, W, 3), float); img[:] = [10, 10, 12]
    def glow(cx, cy, r, col, inten):
        g = np.exp(-(((xx - cx) ** 2 + (yy - cy) ** 2) / (r * r)))
        img[:] += g[..., None] * np.array(col, float) * inten
    glow(880, -60, 520, [255, 176, 32], 0.50)
    glow(90, 760, 430, [255, 150, 20], 0.16)
    glow(640, 340, 650, [255, 255, 255], 0.030)
    return Image.fromarray(np.clip(img, 0, 255).astype(np.uint8), "RGB")

def cover(img, size, fx=0.5, fy=0.5):
    iw, ih = img.size; tw, th = size
    s = max(tw / iw, th / ih); nw, nh = int(iw * s + .5), int(ih * s + .5)
    r = img.resize((nw, nh), Image.LANCZOS)
    x = int((nw - tw) * fx); y = int((nh - th) * fy)
    return r.crop((x, y, x + tw, y + th))

def rounded(img, rad):
    m = Image.new("L", img.size, 0); d = ImageDraw.Draw(m)
    d.rounded_rectangle([0, 0, img.size[0] - 1, img.size[1] - 1], rad, fill=255)
    o = img.convert("RGBA"); o.putalpha(m); return o

def darken(img, f):
    return Image.blend(img.convert("RGB"), Image.new("RGB", img.size, (0, 0, 0)), f)

BG = make_bg()
_hero = Image.open(os.path.join(BASE, "assets/hero-friends.jpg"))
HERO_BG = darken(cover(_hero, (W, H), fy=0.35), 0.70)
OUTRO_BG = darken(cover(_hero, (W, H), fy=0.35), 0.80)
PRIVACY = rounded(cover(Image.open(os.path.join(BASE, "assets/privacy-phone.jpg")), (475, 592)), 28)
CREATOR = rounded(cover(Image.open(os.path.join(BASE, "assets/creator.jpg")), (336, 210), fy=0.28), 16)
BLACK_RGBA = Image.new("RGBA", (W, H), (0, 0, 0, 255))

# ---------- drawing helpers ----------
def add_layer(base, alpha, fn):
    alpha = clamp01(alpha)
    if alpha <= 0: return
    lay = Image.new("RGBA", base.size, (0, 0, 0, 0))
    fn(ImageDraw.Draw(lay))
    if alpha < 1:
        a = lay.split()[3].point(lambda v, a=alpha: int(v * a)); lay.putalpha(a)
    base.alpha_composite(lay)

def paste_rgba(base, img, x, y, alpha=1.0):
    alpha = clamp01(alpha)
    if alpha <= 0: return
    if alpha >= 1:
        base.alpha_composite(img, (int(x), int(y))); return
    lay = Image.new("RGBA", base.size, (0, 0, 0, 0))
    lay.alpha_composite(img, (int(x), int(y)))
    a = lay.split()[3].point(lambda v, a=alpha: int(v * a)); lay.putalpha(a)
    base.alpha_composite(lay)

def tracked_w(d, text, font, tracking):
    return sum(d.textlength(c, font=font) for c in text) + tracking * max(0, len(text) - 1)

def draw_tracked(d, cx, y, text, font, fill, tracking=6):
    total = tracked_w(d, text, font, tracking); x = cx - total / 2
    for c in text:
        d.text((x, y), c, font=font, fill=fill); x += d.textlength(c, font=font) + tracking
    return total

def draw_tracked_l(d, x, y, text, font, fill, tracking=5):
    for c in text:
        d.text((x, y), c, font=font, fill=fill); x += d.textlength(c, font=font) + tracking

def wrap(d, text, font, maxw):
    lines, cur = [], ""
    for word in text.split():
        t = (cur + " " + word).strip()
        if d.textlength(t, font=font) <= maxw or not cur: cur = t
        else: lines.append(cur); cur = word
    if cur: lines.append(cur)
    return lines

def text_block(d, x, y, text, font, fill, maxw, lh=None, align_left=True):
    lh = lh or int(font.size * 1.35)
    for ln in wrap(d, text, font, maxw):
        d.text((x, y), ln, font=font, fill=fill); y += lh
    return y

def headline(d, x, y, lines, size=56, fill=WHITE, lh=None):
    lh = lh or int(size * 1.12); f = F(size, True)
    for ln in lines:
        d.text((x, y), ln, font=f, fill=fill); y += lh
    return y

def pill(d, cx, cy, text, font, fill_bg, fill_tx, tracking=4, pad_x=26, pad_y=13):
    tw = tracked_w(d, text, font, tracking)
    w, h = tw + pad_x * 2, font.size + pad_y * 2 - 4
    d.rounded_rectangle([cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2], h / 2, fill=fill_bg)
    draw_tracked(d, cx, cy - font.size / 2 - 1, text, font, fill_tx, tracking)
    return w, h

def kicker(base, x, y, text, lt, delay=0.0):
    e = ease_out((lt - delay) / 0.6)
    if e <= 0: return
    def fn(d):
        xo = x - (1 - e) * 26
        d.rounded_rectangle([xo, y + 8, xo + 34, y + 13], 2, fill=AMBER)
        draw_tracked_l(d, xo + 48, y, text, F(19, True), AMBER, 4)
    add_layer(base, e, fn)

def padlock(d, cx, cy, s, body, hole):
    d.rounded_rectangle([cx - s * .42, cy - s * .08, cx + s * .42, cy + s * .48], s * .14, fill=body)
    d.arc([cx - s * .30, cy - s * .62, cx + s * .30, cy + s * .18], 180, 360, fill=body, width=max(3, int(s * .16)))
    d.ellipse([cx - s * .11, cy + s * .08, cx + s * .11, cy + s * .28], fill=hole)
    d.rectangle([cx - s * .045, cy + s * .2, cx + s * .045, cy + s * .36], fill=hole)

def avatar(d, cx, cy, r, initials, bg, fg=(17, 17, 17), size=None):
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=bg)
    f = F(size or max(11, int(r * 0.95)), True)
    d.text((cx, cy), initials, font=f, fill=fg, anchor="mm")

def envelope(d, cx, cy, w, h, e):
    w *= e; h *= e; x0, y0 = cx - w / 2, cy - h / 2
    # letter peeking out top
    d.rounded_rectangle([x0 + w * .12, y0 - h * .34, x0 + w * .88, y0 + h * .18], 8, fill=(255, 255, 255))
    for i in range(3):
        d.rounded_rectangle([x0 + w * .22, y0 - h * .2 + i * h * .14, x0 + w * (.78 - .12 * i), y0 - h * .13 + i * h * .14], 3, fill=(220, 220, 225))
    d.rounded_rectangle([x0, y0, x0 + w, y0 + h], 14, fill=AMBER)
    d.polygon([(x0, y0), (x0 + w, y0), (cx, y0 + h * .62)], fill=AMBER_D)
    d.polygon([(x0, y0), (cx, y0 + h * .62), (x0, y0 + h)], fill=(255, 176, 32))
    d.polygon([(x0 + w, y0), (cx, y0 + h * .62), (x0 + w, y0 + h)], fill=(244, 164, 18))

# ---------- scenes ----------
def scene0(base, lt, dur):
    base.alpha_composite(darken(HERO_BG, 0.0).convert("RGBA")) if False else None
    base.paste(HERO_BG.convert("RGBA"), (0, 0))
    e = ease_out(lt / 1.0); eb = ease_back(lt / 1.1)
    fl = math.sin(lt * 1.6) * 7
    def fn(d):
        envelope(d, 640, 202 + fl - (1 - e) * 26, 185, 122, 0.65 + 0.35 * eb)
        draw_tracked(d, 640, 310 - (1 - e) * 20, "HABA", F(int(84 + 26 * e), True), WHITE, 14)
    add_layer(base, e, fn)
    d = ImageDraw.Draw(base)
    tw = tracked_w(d, "HABA", F(110, True), 14)
    d.ellipse([640 + tw / 2 + 14, 310 + 88, 640 + tw / 2 + 30, 310 + 104], fill=AMBER)
    e2 = ease_out((lt - 1.0) / 0.7)
    if e2 > 0:
        add_layer(base, e2, lambda dd: draw_tracked(dd, 640, 462, "SIMPLE.  PRIVATE.  YOURS.", F(27, True), AMBER, 5))

def bubble(d, x, y, text, out, e, t_global):
    if e <= 0: return 0
    f = F(21); lines = wrap(d, text, f, 248)
    bw = max(d.textlength(l, font=f) for l in lines) + 30
    bh = len(lines) * 27 + 32
    bx = (x - bw) if out else x  # outgoing: caller supplies right edge
    def fn(dd):
        yo = y + (1 - e) * 16
        dd.rounded_rectangle([bx, yo, bx + bw, yo + bh], 16, fill=(AMBER if out else (35, 35, 38)))
        ty = yo + 11
        for ln in lines:
            dd.text((bx + 15, ty), ln, font=f, fill=(DARK if out else WHITE)); ty += 27
        tm = "09:42" if out else "09:41"
        twd = dd.textlength(tm, font=F(13))
        dd.text((bx + bw - 12 - twd, yo + bh - 22), tm, font=F(13), fill=(90, 62, 0) if out else FAINT)
    add_layer(base_img[0], e, fn)
    return bh + 12

base_img = [None]  # set per frame (for nested bubble helper)

def scene1(base, lt, dur):
    p = clamp01(lt / dur); tg = lt
    base_img[0] = base
    # left copy
    kicker(base, 72, 128, "CHATS", lt)
    def copy_fn(d):
        xo = 72 - (1 - ease_out(lt / .7)) * 30
        y = headline(d, xo, 168, ["Chats that", "stay private"], 60)
        text_block(d, xo, y + 16, "End-to-end encrypted · Voice notes · Photos & stickers", F(25), MUTED, 500, lh=36)
        items = ["End-to-end encryption", "Voice notes that play in-chat", "Photos, emoji & stickers"]
        yy = y + 128
        for i, it in enumerate(items):
            ei = ease_out((lt - .5 - i * .45) / .5)
            if ei <= 0: continue
            d.text((xo, yy), "✓", font=F(24, True), fill=AMBER)
            d.text((xo + 38, yy + 1), it, font=F(25, True), fill=WHITE)
            yy += 46
    add_layer(base, ease_out(lt / .6), copy_fn)

    # phone
    e_in = ease_out(lt / .8)
    px = 730 + (1 - e_in) * 70 + math.sin(tg * 1.1) * 5
    py, pw, ph = 52, 408, 616
    def phone_fn(d):
        d.rounded_rectangle([px, py, px + pw, py + ph], 46, fill=(8, 8, 10), outline=(64, 64, 70), width=3)
        sx, sy, sw, sh = px + 13, py + 13, pw - 26, ph - 26
        d.rounded_rectangle([sx, sy, sx + sw, sy + sh], 36, fill=(11, 11, 12))
        # notch
        d.rounded_rectangle([sx + sw/2 - 48, sy + 2, sx + sw/2 + 48, sy + 24], 11, fill=(0, 0, 0))
        # header
        avatar(d, sx + 40, sy + 66, 25, "N", AMBER)
        d.text((sx + 76, sy + 44), "Nomsa", font=F(21, True), fill=WHITE)
        d.text((sx + 76, sy + 72), "online", font=F(16), fill=GREEN)
        padlock(d, sx + sw - 34, sy + 66, 26, MUTED, (11, 11, 12))
        d.line([sx + 18, sy + 102, sx + sw - 18, sy + 102], fill=BORDER, width=2)
        # messages
        my = sy + 122
        my += bubble(d, sx + 18, my, "Hey! Did you see the photos from Saturday?", False, ease_out((p - .08) / .07), tg)
        my += bubble(d, sx + sw - 18, my, "Yes! Sending them to the group now", True, ease_out((p - .30) / .07), tg)
        # typing
        if .52 < p < .68:
            e = ease_out((p - .52) / .05) * (1 - ease_out((p - .64) / .04))
            def typ(dd):
                dd.rounded_rectangle([sx + 18, my, sx + 92, my + 42], 16, fill=(35, 35, 38))
                for i in range(3):
                    yo = math.sin(tg * 7 + i * 1.1) * 3.5
                    dd.ellipse([sx + 34 + i * 20, my + 17 + yo, sx + 44 + i * 20, my + 27 + yo], fill=MUTED)
            add_layer(base, e, typ); my += 54
        # voice note (outgoing)
        vprog = clamp01((p - .68) / .20)
        if p > .68:
            e = ease_out((p - .68) / .06); yo = my + (1 - e) * 14
            def voice(dd):
                bw_, bh_ = 272, 66; bx = sx + sw - 18 - bw_
                dd.rounded_rectangle([bx, yo, bx + bw_, yo + bh_], 18, fill=AMBER)
                dd.ellipse([bx + 14, yo + 13, bx + 54, yo + 53], fill=DARK)
                dd.polygon([(bx + 29, yo + 24), (bx + 29, yo + 42), (bx + 44, yo + 33)], fill=WHITE)
                rng = np.random.default_rng(7)
                bars = rng.integers(8, 26, 22)
                for i, bh2 in enumerate(bars):
                    bx2 = bx + 66 + i * 8
                    col = DARK if i / 22 < vprog else (150, 104, 0)
                    dd.rounded_rectangle([bx2, yo + 33 - bh2 / 2, bx2 + 4, yo + 33 + bh2 / 2], 2, fill=col)
                dd.text((bx + 66, yo + 46), "0:12", font=F(14, True), fill=DARK)
            add_layer(base, e, voice); my += 78
        # sticker reply
        if p > .86:
            e = ease_out((p - .86) / .08); sc = max(.1, ease_back((p - .86) / .1))
            def stk(dd):
                r = 34 * sc
                dd.ellipse([sx + 18, my, sx + 18 + 2 * r, my + 2 * r], fill=WHITE)
                if sc > .4: dd.text((sx + 18 + r, my + r), "★", font=F(int(38 * sc), True), fill=AMBER_D, anchor="mm")
            add_layer(base, e, stk); my += 70
        # input bar
        iy = sy + sh - 58
        d.rounded_rectangle([sx + 16, iy, sx + sw - 74, iy + 42], 21, fill=SURFACE2)
        d.text((sx + 36, iy + 11), "Message", font=F(19), fill=FAINT)
        d.ellipse([sx + sw - 62, iy - 2, sx + sw - 16, iy + 44], fill=AMBER)
        padlock(d, sx + sw - 39, iy + 21, 20, DARK, AMBER)
    phone_fn(ImageDraw.Draw(base))  # direct draw; bubbles fade on own layers

def scene2(base, lt, dur):
    p = clamp01(lt / dur)
    kicker(base, 72, 92, "PRIVATE BY DESIGN", lt)
    def copy_fn(d):
        xo = 72 - (1 - ease_out(lt / .7)) * 30
        y = headline(d, xo, 134, ["Your account,", "protected"], 60)
        text_block(d, xo, y + 14, "Two-step verification · Phone or email", F(24), MUTED, 620, lh=36)
    add_layer(base, ease_out(lt / .6), copy_fn)
    # tabs
    e = ease_out((lt - .5) / .5)
    def tabs(d):
        d.rounded_rectangle([72, 330, 372, 382], 26, fill=AMBER)
        draw_tracked(d, 222, 343, "PHONE", F(19, True), DARK, 4)
        d.rounded_rectangle([388, 330, 628, 382], 26, outline=BORDER, width=2)
        draw_tracked(d, 508, 343, "EMAIL", F(19, True), MUTED, 4)
    add_layer(base, e, tabs)
    # code card
    def card(d):
        cx, cy, cw, ch = 72, 404, 560, 196
        d.rounded_rectangle([cx, cy, cx + cw, cy + ch], 24, fill=SURFACE, outline=BORDER, width=2)
        d.text((cx + 30, cy + 24), "Two-step verification", font=F(21, True), fill=MUTED)
        if p > .72:
            ee = ease_out((p - .72) / .08)
            d.ellipse([cx + cw - 128, cy + 22, cx + cw - 96, cy + 54], fill=GREEN)
            d.text((cx + cw - 112, cy + 39), "✓", font=F(22, True), fill=(0, 0, 0), anchor="mm")
            d.text((cx + cw - 88, cy + 27), "Verified", font=F(21, True), fill=GREEN)
        digits = "482916"; bs, gap = 66, 13
        total = 6 * bs + 5 * gap; x0 = cx + (cw - total) / 2
        for i, dg in enumerate(digits):
            ei = ease_out((p - (.16 + i * .075)) / .07)
            bx = x0 + i * (bs + gap); by = cy + 82
            filled = ei > .45
            d.rounded_rectangle([bx, by, bx + bs, by + bs], 14, fill=(AMBER if filled else SURFACE2), outline=(AMBER if filled else BORDER), width=2)
            if filled:
                d.text((bx + bs/2, by + bs/2), dg, font=F(30, True), fill=DARK, anchor="mm")
            elif ei > 0:
                d.ellipse([bx + bs/2 - 4, by + bs/2 - 4, bx + bs/2 + 4, by + bs/2 + 4], fill=FAINT)
    add_layer(base, ease_out((lt - .8) / .6), card)
    def cap(d):
        d.text((72, 620), "A 6-digit code keeps strangers out.", font=F(22), fill=MUTED)
    add_layer(base, ease_out((lt - 1.6) / .6), cap)
    # privacy photo right
    e2 = ease_out((lt - .3) / .8)
    paste_rgba(base, PRIVACY, 738 + (1 - e2) * 60, 64, e2)
    if p > .45:
        ee = ease_back((p - .45) / .12)
        def badge(d):
            cx, cy = 700, 586; r = 44 * max(.1, ee)
            d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=AMBER, outline=(0, 0, 0), width=3)
            padlock(d, cx, cy, 44 * max(.1, ee) / .9, DARK, AMBER)
        add_layer(base, clamp01(ee), badge)

def _card_base(w, h, title):
    img = Image.new("RGBA", (w, h), (0, 0, 0, 0)); d = ImageDraw.Draw(img)
    d.rounded_rectangle([1, 1, w - 2, h - 2], 24, fill=SURFACE, outline=BORDER, width=2)
    d.text((26, 22), title, font=F(24, True), fill=WHITE)
    return img, d

def card_status(p):
    img, d = _card_base(360, 440, "Status updates")
    img.alpha_composite(CREATOR, (12, 62))
    d = ImageDraw.Draw(img)
    # status segments over photo
    for i in range(4):
        x = 24 + i * 84
        d.rounded_rectangle([x, 74, x + 68, 80], 3, fill=(255, 255, 255, 150))
        frac = clamp01((p - .12) * 4 - i * 0.9) if i else clamp01(p * 2.2)
        fw = int(68 * clamp01(frac if i == 0 else max(0.0, (p - .3 - i * .18) * 3)))
        if fw > 2: d.rounded_rectangle([x, 74, x + fw, 80], 3, fill=AMBER)
    text_block(d, 26, 292, "Share moments — status videos up to 60 seconds.", F(20), MUTED, 308, lh=29)
    avatar(d, 46, 396, 19, "L", AMBER)
    d.text((76, 386), "Lerato posted", font=F(19, True), fill=WHITE)
    d.text((76, 408), "2 min ago", font=F(16), fill=FAINT)
    return img

def card_groups():
    img, d = _card_base(360, 440, "Groups & communities")
    cols = [AMBER, (83, 189, 235), (255, 107, 107), (52, 199, 89), (191, 90, 242)]
    for i in range(4):
        cx = 48 + i * 44
        avatar(d, cx, 88, 26, "NTSP"[i], cols[i], fg=(17, 17, 17) if i == 0 else (255, 255, 255))
    d.text((26, 132), "12 people online now", font=F(18), fill=GREEN)
    rows = [("F", "Family", "8 members"), ("B", "Book Club", "24 members"), ("S", "Soccer Team", "31 members")]
    y = 176
    for ini, nm, sub in rows:
        avatar(d, 50, y + 22, 24, ini, SURFACE2, fg=WHITE)
        d.text((88, y + 2), nm, font=F(21, True), fill=WHITE)
        d.text((88, y + 28), sub, font=F(17), fill=MUTED)
        y += 66
        if nm != "Soccer Team": d.line([88, y - 8, 334, y - 8], fill=BORDER, width=1)
    d.text((26, 392), "Bring everyone together", font=F(18, True), fill=AMBER)
    return img

def card_channels(p):
    img, d = _card_base(360, 440, "Channels to explore")
    rows = [("F", "Foodie ZA", "@foodieza"), ("T", "Tech Today", "@techtoday"), ("M", "Music Daily", "@musicdaily")]
    y = 84
    for i, (ini, nm, sub) in enumerate(rows):
        d.rounded_rectangle([26, y, 74, y + 48], 12, fill=AMBER)
        d.text((50, y + 24), ini, font=F(24, True), fill=DARK, anchor="mm")
        d.text((88, y + 2), nm, font=F(21, True), fill=WHITE)
        d.text((88, y + 28), sub, font=F(17), fill=MUTED)
        filled = p > .45 + i * .16
        if filled:
            d.rounded_rectangle([250, y + 10, 338, y + 40], 15, fill=AMBER)
            d.text((294, y + 25), "Following", font=F(14, True), fill=DARK, anchor="mm")
        else:
            d.rounded_rectangle([250, y + 10, 338, y + 40], 15, outline=AMBER, width=2)
            d.text((294, y + 25), "Follow", font=F(14, True), fill=AMBER, anchor="mm")
        y += 78
    d.text((26, 348), "Discover more channels", font=F(19, True), fill=AMBER)
    d.text((26, 378), "News, music, food & more", font=F(17), fill=MUTED)
    return img

def scene3(base, lt, dur):
    p = clamp01(lt / dur)
    def head(d):
        y = 52
        d.text((72, y), "Share. Gather. Discover.", font=F(54, True), fill=WHITE)
        d.text((74, y + 74), "Status updates · Groups & communities · Channels worth following", font=F(24), fill=MUTED)
    add_layer(base, ease_out(lt / .6), head)
    cards = [card_status(p), card_groups(), card_channels(p)]
    for i, card in enumerate(cards):
        e = ease_out((lt - .35 - i * .55) / .7)
        if e <= 0: continue
        paste_rgba(base, card, 72 + i * 392, 196 + (1 - e) * 70, e)

def chat_list(d, x, y, w, h, rows):
    d.rounded_rectangle([x, y, x + w, y + h], 30, fill=SURFACE, outline=BORDER, width=2)
    d.text((x + 24, y + 20), "Chats", font=F(23, True), fill=WHITE)
    d.rounded_rectangle([x + 18, y + 58, x + w - 18, y + 92], 17, fill=SURFACE2)
    d.text((x + 34, y + 66), "Search", font=F(17), fill=FAINT)
    yy = y + 112
    for ini, nm, msg, un in rows:
        avatar(d, x + 44, yy + 24, 24, ini, AMBER if ini in "NL" else SURFACE2, fg=WHITE if ini not in "NL" else DARK)
        d.text((x + 80, yy + 2), nm, font=F(20, True), fill=WHITE)
        d.text((x + 80, yy + 28), msg, font=F(16), fill=MUTED)
        if un:
            d.ellipse([x + w - 52, yy + 10, x + w - 20, yy + 42], fill=AMBER)
            d.text((x + w - 36, yy + 26), str(un), font=F(16, True), fill=DARK, anchor="mm")
        yy += 64

def scene4(base, lt, dur):
    p = clamp01(lt / dur)
    def head(d):
        headline(d, 72, 40, ["Your conversations," , "everywhere"], 50)
        d.text((74, 158), "On your phone or on the web — always in sync.", font=F(23), fill=MUTED)
    add_layer(base, ease_out(lt / .6), head)
    e = ease_out((lt - .3) / .7)
    def phone(d):
        px, py, pw, ph = 72, 212, 300, 430
        d.rounded_rectangle([px, py, px + pw, py + ph], 36, fill=(8, 8, 10), outline=(64, 64, 70), width=3)
        chat_list(d, px + 12, py + 12, pw - 24, ph - 24,
                  [("N", "Nomsa", "Voice note · 0:12", 2), ("L", "Lerato", "That photo!", 1),
                   ("T", "Tumelo", "See you Saturday", 0), ("S", "Sipho", "Typing…", 0)])
    add_layer(base, e, phone)
    # browser
    def browser(d):
        bx, by, bw, bh = 492, 212, 716, 430
        d.rounded_rectangle([bx, by, bx + bw, by + bh], 24, fill=SURFACE, outline=BORDER, width=2)
        d.rounded_rectangle([bx, by, bx + bw, by + 46], 24, fill=SURFACE2)
        d.rectangle([bx, by + 24, bx + bw, by + 46], fill=SURFACE2)
        for i, c in enumerate([(255, 95, 86), (255, 189, 46), (40, 201, 64)]):
            d.ellipse([bx + 18 + i * 24, by + 15, bx + 34 + i * 24, by + 31], fill=c)
        d.rounded_rectangle([bx + 170, by + 10, bx + bw - 170, by + 36], 13, fill=SURFACE)
        d.text((bx + bw/2, by + 16), "Web Messenger", font=F(16, True), fill=MUTED, anchor="ma")
        # list col
        d.line([bx + 208, by + 46, bx + 208, by + bh], fill=BORDER, width=2)
        yy = by + 62
        for ini, nm, msg in [("N", "Nomsa", "Voice note · 0:12"), ("L", "Lerato", "That photo!"), ("T", "Tumelo", "See you Saturday")]:
            avatar(d, bx + 38, yy + 20, 20, ini, AMBER if ini == "N" else SURFACE2, fg=DARK if ini == "N" else WHITE)
            d.text((bx + 68, yy), nm, font=F(18, True), fill=WHITE)
            d.text((bx + 68, yy + 24), msg, font=F(14), fill=MUTED)
            yy += 56
        # open chat
        avatar(d, bx + 240, by + 78, 19, "N", AMBER)
        d.text((bx + 268, by + 64), "Nomsa", font=F(19, True), fill=WHITE)
        d.text((bx + 268, by + 88), "online", font=F(15), fill=GREEN)
        lines = [(False, "Hey! The photos are up"), (True, "Checking them now!"), (False, "Your voice note made my day")]
        my = by + 128
        for out, tx in lines:
            bw2 = d.textlength(tx, font=F(18)) + 28; bh2 = 44
            bx2 = bx + bw - 28 - bw2 if out else bx + 228
            d.rounded_rectangle([bx2, my, bx2 + bw2, my + bh2], 14, fill=AMBER if out else SURFACE2)
            d.text((bx2 + 14, my + 12), tx, font=F(18), fill=DARK if out else WHITE)
            my += 60
    add_layer(base, ease_out((lt - .6) / .7), browser)
    # sync badge between
    ee = ease_back((lt - 1.0) / .6)
    if ee > 0:
        def sync(d):
            cx, cy, r = 432, 427, 52 * max(.2, ee)
            d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=AMBER, outline=(0, 0, 0), width=3)
            off = lt * 140
            for a0 in (off, off + 180):
                d.arc([cx - r * .55, cy - r * .55, cx + r * .55, cy + r * .55], a0, a0 + 115, fill=DARK, width=max(3, int(r * .14)))
                ang = math.radians(a0 + 115)
                ex, ey = cx + r * .55 * math.cos(ang), cy + r * .55 * math.sin(ang)
                tx, ty = -math.sin(ang), math.cos(ang)
                d.polygon([(ex + tx * r * .32, ey + ty * r * .32),
                           (ex - ty * r * .22 - tx * r * .1, ey + tx * r * .22 - ty * r * .1),
                           (ex + ty * r * .22 - tx * r * .1, ey - tx * r * .22 - ty * r * .1)], fill=DARK)
        add_layer(base, clamp01(ee), sync)
    # CTA pill
    e3 = ease_out((lt - 1.7) / .6)
    if e3 > 0:
        add_layer(base, e3, lambda d: pill(d, 640, 672, "EXPLORE THE PREVIEW — NO ACCOUNT NEEDED", F(19, True), AMBER, DARK, tracking=3, pad_x=34, pad_y=12))

def scene5(base, lt, dur):
    base.paste(OUTRO_BG.convert("RGBA"), (0, 0))
    e = ease_out(lt / .9); eb = ease_back(lt / 1.0)
    fl = math.sin(lt * 1.4) * 5
    def fn(d):
        envelope(d, 640, 196 + fl, 190, 124, 0.7 + 0.3 * eb)
        draw_tracked(d, 640, 300, "HABA MESSENGER", F(58, True), WHITE, 8)
    add_layer(base, e, fn)
    d = ImageDraw.Draw(base)
    tw = tracked_w(d, "HABA MESSENGER", F(58, True), 8)
    d.ellipse([640 + tw/2 + 10, 300 + 52, 640 + tw/2 + 24, 300 + 66], fill=AMBER)
    e2 = ease_out((lt - .7) / .6)
    if e2 > 0:
        add_layer(base, e2, lambda dd: dd.text((640, 396), "Private by design", font=F(40, True), fill=AMBER, anchor="ma"))
    e3 = ease_back((lt - 1.3) / .6)
    if e3 > 0:
        def cta(dd):
            s = max(.2, e3)
            # pill with manual scale around center
            f = F(20, True); text = "GET STARTED TODAY"
            tw2 = tracked_w(dd, text, f, 4) * s; h = 56 * s
            dd.rounded_rectangle([640 - tw2/2 - 34*s, 478 - h/2, 640 + tw2/2 + 34*s, 478 + h/2], h/2, fill=AMBER)
            if s > .55: draw_tracked(dd, 640, 478 - 10*s, text, F(max(8, int(20*s)), True), DARK, 4)
        add_layer(base, clamp01(e3), cta)
    e4 = ease_out((lt - 1.9) / .6)
    if e4 > 0:
        add_layer(base, e4, lambda dd: draw_tracked(dd, 640, 560, "SIMPLE  ·  SECURE  ·  YOURS", F(20, True), MUTED, 5))

SCENES = [scene0, scene1, scene2, scene3, scene4, scene5]

def boundaries(audio_dur):
    weights = [len(s) for s in SEGMENTS]; tot = sum(weights)
    b, acc = [], 0.0
    for i, w in enumerate(weights):
        st = audio_dur * acc / tot; acc += w
        en = audio_dur * acc / tot
        if i == len(weights) - 1: en += TAIL
        b.append((st, en))
    return b

def render_frame(t, bounds):
    idx = len(bounds) - 1
    for i, (st, en) in enumerate(bounds):
        if t < en: idx = i; break
    st, en = bounds[idx]
    base = BG.convert("RGBA")
    SCENES[idx](base, t - st, en - st)
    if idx + 1 < len(bounds) and en - t < .5 and t > st:
        nxt = BG.convert("RGBA")
        SCENES[idx + 1](nxt, 0.0, bounds[idx + 1][1] - bounds[idx + 1][0])
        base = Image.blend(base, nxt, 1 - (en - t) / .5)
    total = bounds[-1][1]
    d = ImageDraw.Draw(base)
    d.rectangle([0, H - 6, W * clamp01(t / total), H], fill=AMBER)
    if t < .7: base = Image.blend(BLACK_RGBA, base, clamp01(t / .7))
    if t > total - .8: base = Image.blend(base, BLACK_RGBA, clamp01((t - (total - .8)) / .8))
    return base.convert("RGB")

def audio_duration(path):
    ff = imageio_ffmpeg.get_ffmpeg_exe()
    r = subprocess.run([ff, "-i", path], capture_output=True, text=True)
    m = re.search(r"Duration: (\d+):(\d+):([\d.]+)", r.stderr)
    if not m: return 33.0
    return int(m.group(1)) * 3600 + int(m.group(2)) * 60 + float(m.group(3))

def make_music(path, dur, sr=22050):
    n = int(dur * sr); t = np.arange(n) / sr
    freqs = [110.0, 164.81, 220.0, 261.63, 329.63]
    mix = sum(np.sin(2 * np.pi * f * t) * (0.5 / (i + 1)) for i, f in enumerate(freqs))
    trem = 0.75 + 0.25 * np.sin(2 * np.pi * 0.08 * t)
    env = np.minimum(1, np.minimum(t / 2, (dur - t) / 2)).clip(0, 1)
    sig = (mix * trem * env * 0.16).astype(np.float32)
    stereo = np.stack([sig, sig], 1)
    import wave, struct
    with wave.open(path, "wb") as wf:
        wf.setnchannels(2); wf.setsampwidth(2); wf.setframerate(sr)
        wf.writeframes((stereo * 32767).astype(np.int16).tobytes())

def main():
    narr = os.path.join(BASE, "narration.mp3")
    adur = audio_duration(narr); bounds = boundaries(adur); total = bounds[-1][1]
    print("audio", round(adur, 2), "total", round(total, 2))
    for i, (s, e) in enumerate(bounds): print(f" scene{i}: {s:.2f}..{e:.2f}")

    if len(sys.argv) > 1 and sys.argv[1] == "--test":
        outdir = os.path.join(BASE, "frames_test"); os.makedirs(outdir, exist_ok=True)
        for j, fr in enumerate([0.02, 0.16, 0.36, 0.56, 0.76, 0.96]):
            t = fr * total
            render_frame(t, bounds).save(os.path.join(outdir, f"f{j}_t{t:.1f}.png"))
            print("wrote", j, round(t, 1))
        return

    silent = os.path.join(BASE, "video_silent.mp4")
    music = os.path.join(BASE, "music.wav")
    final = os.path.join(BASE, "haba-messenger-promo.mp4")
    nframes = int(total * FPS)
    writer = imageio.get_writer(silent, fps=FPS, codec="libx264", pixelformat="yuv420p",
                                ffmpeg_params=["-crf", "18", "-preset", "fast"])
    for i in range(nframes):
        if i % 100 == 0: print(f"frame {i}/{nframes}")
        writer.append_data(np.asarray(render_frame(i / FPS, bounds)))
    writer.close()
    make_music(music, total + 0.5)
    ff = imageio_ffmpeg.get_ffmpeg_exe()
    cmd = [ff, "-y", "-i", silent, "-i", narr, "-i", music,
           "-filter_complex", "[2:a]volume=0.35[m];[1:a]volume=1.0[n];[n][m]amix=inputs=2:duration=longest:dropout_transition=0[a]",
           "-map", "0:v", "-map", "[a]", "-c:v", "copy", "-c:a", "aac", "-b:a", "160k",
           "-t", str(total), "-movflags", "+faststart", final]
    r = subprocess.run(cmd, capture_output=True, text=True)
    print(r.stderr[-1500:])
    print("DONE", final, os.path.getsize(final))

if __name__ == "__main__":
    main()
