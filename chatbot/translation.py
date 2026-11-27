import json
import urllib.parse
import urllib.request
import time

# ─── Supported language codes ─────────────────────────────────────────────────
LANG_CODES = {
    'en': 'en', 'hi': 'hi', 'fr': 'fr', 'es': 'es', 'de': 'de',
    'ar': 'ar', 'zh': 'zh-CN', 'zh-cn': 'zh-CN', 'ja': 'ja',
    'pt': 'pt', 'ru': 'ru', 'it': 'it', 'ko': 'ko',
}


def _google_translate_free(text, source_lang='auto', target_lang='hi'):
    """
    Uses the unofficial Google Translate AJAX endpoint (no API key needed).
    Returns translated string or None on failure.
    """
    try:
        sl = LANG_CODES.get(source_lang, source_lang)
        tl = LANG_CODES.get(target_lang, target_lang)
        if sl == 'auto':
            sl = 'auto'

        params = urllib.parse.urlencode({
            'client': 'gtx',
            'sl': sl,
            'tl': tl,
            'dt': 't',
            'q': text,
        })
        url = 'https://translate.googleapis.com/translate_a/single?' + params
        req = urllib.request.Request(url, headers={
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
        })
        resp = urllib.request.urlopen(req, timeout=8)
        data = json.loads(resp.read().decode('utf-8'))
        # data[0] is a list of [translated_chunk, original_chunk, ...]
        if data and data[0]:
            translated = ''.join(part[0] for part in data[0] if part[0])
            if translated and translated.strip():
                return translated.strip()
    except Exception as e:
        print(f'[translate] Google free API error: {e}')
    return None


def _transliterate_hi(text):
    """
    Transliterate Romanized Hindi (Hinglish) text to Devanagari script
    using Google Input Tools API. Used as a fallback for Hinglish phrases
    that translation APIs get wrong.
    """
    try:
        url = (
            'https://inputtools.google.com/request?text='
            + urllib.parse.quote(text)
            + '&itc=hi-t-i0-und&num=1'
        )
        req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
        data = json.loads(urllib.request.urlopen(req, timeout=5).read().decode('utf-8'))
        if data and data[0] == 'SUCCESS' and data[1] and data[1][0][1]:
            return data[1][0][1][0]
    except Exception as e:
        print(f'[transliterate] Error: {e}')
    return None


def translate_text(text, source_lang='en', target_lang='hi'):
    """
    Translate text to the target language.

    Strategy:
    1. Google Translate free AJAX endpoint (primary — reliable, no API key)
    2. For Hindi target only: Google Input Tools transliteration (Hinglish → Devanagari)
    3. Return original text as last resort (never an error prefix)
    """
    if not text or not text.strip():
        return text

    src = source_lang.lower().strip()
    tgt = target_lang.lower().strip()

    src_short = src.split('-')[0]
    tgt_short = tgt.split('-')[0]

    # No translation needed
    if src_short == tgt_short:
        return text
    if tgt_short == 'en' and text.isascii():
        return text   # already English

    # 1. Try Google Translate free API
    result = _google_translate_free(text, source_lang=src, target_lang=tgt_short)
    if result:
        # Sanity check: for Hindi target, result should contain non-ASCII chars
        if tgt_short == 'hi' and result.isascii():
            # Translation returned ASCII (probably transliteration failed — try Input Tools)
            translit = _transliterate_hi(text)
            if translit and not translit.isascii():
                return translit
            # Accept whatever Google gave us anyway (might still be useful)
        return result

    # 2. For Hindi target only: try transliteration (works for Hinglish/Romanized Hindi)
    if tgt_short == 'hi':
        translit = _transliterate_hi(text)
        if translit and not translit.isascii():
            return translit

    # 3. Return original unchanged (never return error strings)
    print(f'[translate] All methods failed for: "{text}" → {tgt_short}')
    return text
