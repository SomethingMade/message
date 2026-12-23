# Haba Messenger — Promo Video Plan

## App facts (from repo)
- Name: Haba Messenger (short: Haba). Title/index.html; manifest description:
  "Simple, private messaging — end-to-end encrypted chats, voice notes, status updates and channels."
- Features confirmed in index.html/app.js: end-to-end encrypted chats, photos, voice notes,
  emoji & stickers, status updates (status videos up to 60 seconds), groups, communities,
  channels (Discover / Following), calls/contacts tabs, two-step verification (6-digit SMS code),
  sign-in with phone (ZA +27 pictured) or email, "Explore the preview / Try Haba before creating
  an account", "Private by design", web messenger (messenger.html) sync.
- Brand: black #000000 / white, primary #111, accent amber #FFB020 (auth gradient #FFC94D -> #FFB020 -> #E89A00),
  seen/read blue #53BDEB, chat bubbles in=#fff/#202C33(dark), out=#111/#3A3A3C(dark), chat bg #EFEFF2/#0B0B0C.
  Brand font Michroma (letter-spaced uppercase). Promo font fallback: DejaVu Sans Bold, letter-spaced manually.

## Video spec
- Output: promo/haba-messenger-promo.mp4, 1280x720, 25 fps, H.264 + AAC narration.
- Render: Python + Pillow frames -> imageio-ffmpeg (pip install pillow imageio imageio-ffmpeg numpy).
  Mux narration (promo/narration.mp3 from generate_speech, chosen voice_id) with imageio-ffmpeg's ffmpeg binary.
  Optional: very quiet synthesized warm pad under narration (-24 dB), generated with numpy.
- Scene timing: proportional to narration segment character counts; total = actual audio duration.

## Narration script (exact text for generate_speech, single clip)
Segment 0 (Hook):     Meet Haba Messenger — simple, private messaging made for the way you connect every day.
Segment 1 (Chats):   Send end-to-end encrypted chats, photos, stickers, and voice notes.
Segment 2 (Security): Protected by two-step verification, and sign-in with phone or email.
Segment 3 (Share):   Share what matters with status updates, bring people together in groups and communities, and discover channels worth following.
Segment 4 (Sync):    On your phone or on the web, your conversations stay in sync. And you can even explore a preview before creating an account.
Segment 5 (Outro):   Haba Messenger. Private by design. Simple, secure, and yours.

Full text = segments joined with spaces/newlines. Audition text used for add_voice:
"Meet Haba Messenger — simple, private messaging made for the way you connect every day. Send end-to-end encrypted chats, photos, stickers, and voice notes, protected by two-step verification and sign-in with phone or email."

## Scenes
0 Hook (~0-15%): Black bg, amber radial glow top, HABA letter-spaced logo scales/fades in, amber dot,
   tagline "SIMPLE. PRIVATE. YOURS." Envelope motif echoing auth screen. Hero photo faint at right/bottom with fade.
1 Chats: Headline left "Chats that stay private", sub "End-to-end encrypted · Voice notes · Photos & stickers".
   Phone mockup (dark bezel, rounded) with chat: incoming/outgoing bubbles appear sequentially, typing dots,
   voice-note bubble with waveform + progress bar + duration, one sticker/emoji pop. Lock badge "End-to-end encrypted".
2 Security: Headline "Your account, protected", sub "Two-step verification · Phone or email".
   Card with 6 code boxes filling one by one + checkmark; phone/email pills; shield icon.
3 Share: Headline "Share. Gather. Discover." Three cards stagger in:
   (a) Status — creator photo (promo/assets/creator.jpg) in rounded card, amber progress ring/bar, "Status updates";
   (b) Groups & Communities — avatar stack circles + group rows, "Groups & Communities";
   (c) Channels — Discover list rows with follow pills, "Channels to explore".
4 Sync/Preview: Headline "Your conversations, everywhere", sub "Phone + web in sync · Try the preview first".
   Phone mockup beside browser window mockup, animated sync arrows between them; pill "Explore the preview — no account needed".
5 Outro: Black + amber glow, HABA MESSENGER logo, "Private by design", amber CTA pill "Get started today",
   small line "Simple · Secure · Yours". Hero friends photo heavily darkened behind.

## Assets
- promo/assets/hero-friends.jpg  (friends laughing with phones, cafe, amber tones, no text)
- promo/assets/privacy-phone.jpg (hands holding phone, amber glow + padlock, black bg, no text)
- promo/assets/creator.jpg       (creator recording vertical video, ring light, no text)
- promo/narration.mp3            (voiceover, chosen voice)
- promo/render_promo.py          (frame renderer; reads narration duration via ffprobe/imageio-ffmpeg)
- promo/haba-messenger-promo.mp4 (FINAL)

## Build steps after voice picked
1. generate_speech -> promo/narration.mp3 with chosen voice_id, full script above.
2. pip install pillow imageio imageio-ffmpeg numpy
3. Write/render promo/render_promo.py, encode, mux audio, add quiet pad.
4. Verify: ffprobe duration/streams; extract frames (opening, chat, outro) and view them; fix overlaps.
5. present_file promo/haba-messenger-promo.mp4
