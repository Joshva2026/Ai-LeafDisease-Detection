"""Small bilingual, source-linked deterministic advisory retrieval.

Records are original paraphrases of cited agronomy facts, not copied articles.
No source text, downloaded web content or LLM embeddings are retained.
"""
import json
import re
from pathlib import Path
from registry import ClassRegistry

CURATED = json.loads((Path(__file__).parents[1] / 'registry' / 'advisory_evidence.json').read_text(encoding='utf8'))
REGISTRY = ClassRegistry()
BY_CLASS = {cid: row for row in CURATED for cid in row['classes']}
if not set(BY_CLASS).issubset(REGISTRY.ids):
    raise ValueError('Evidence contains untrained class')

CROPS = {
    'Tomato': ['tomato', 'tomatoes', 'தக்காளி'], 'Potato': ['potato', 'potatoes', 'உருளைக்கிழங்கு'],
    'Pepper,_bell': ['bell pepper', 'bell peppers', 'pepper', 'peppers', 'குடைமிளகாய்'], 'Squash': ['squash', 'squashes', 'பூசணி'],
    # Exclude mismatched crop mentions; general fallback, not cross-crop attribution.
    'Apple': ['apple', 'ஆப்பிள்'], 'Cherry_(including_sour)': ['cherry', 'செர்ரி'],
    'Peach': ['peach', 'பீச்'], 'Grape': ['grape', 'திராட்சை'], 'Corn_(maize)': ['corn', 'maize', 'மக்காச்சோளம்'],
    'Orange': ['orange', 'ஆரஞ்சு'], 'Strawberry': ['strawberry', 'ஸ்ட்ராபெர்ரி'],
    'Blueberry': ['blueberry', 'புளூபெர்ரி'], 'Raspberry': ['raspberry', 'ராஸ்பெர்ரி'],
    'Soybean': ['soybean', 'soy bean', 'சோயாபீன்']
}
LIMITATIONS = {
 'en': 'Educational guidance only; not independent diagnosis or approved pesticide directions. Confirm with a local agriculture officer.',
 'ta': 'இது பொதுவான கல்வி வழிகாட்டல் மட்டுமே; தனித்த நோய் உறுதிப்படுத்தல் அல்லது மருந்து பரிந்துரை அல்ல. உள்ளூர் வேளாண்மை அலுவலரிடம் உறுதி செய்யவும்.'
}


def _has(text, phrase):
    if phrase.isascii():
        return bool(re.search(r'(?<![a-z0-9])' + re.escape(phrase) + r'(?![a-z0-9])', text, flags=re.I))
    return phrase in text


def retrieve(question, scan_class=''):
    q = question.casefold()
    # Do not reinterpret unrelated instruction fragments or invent crop/disease.
    topics = [row for row in CURATED if any(_has(q, a) for a in row['aliases'])]
    crops = {crop for crop, aliases in CROPS.items() if any(_has(q, a) for a in aliases)}
    scan_class = REGISTRY.canonical(scan_class)
    if len(topics) > 1 or len(crops) > 1:
        return None, None, 'ambiguous'
    if topics:
        topic = topics[0]
        candidates = [cid for cid in topic['classes'] if not crops or cid.split('___')[0] in crops]
        if not crops:
            # Even a singleton topic can affect other plants. A generic disease
            # name without crop or a compatible scan cannot identify the crop.
            candidates = [scan_class] if scan_class in candidates else []
            if not candidates:
                return None, None, 'ambiguous'
        if len(candidates) > 1 and scan_class in candidates:
            candidates = [scan_class]
        if len(candidates) != 1:
            return None, None, 'ambiguous' if candidates else 'insufficient'
        return topic, candidates[0], 'question'
    if scan_class in BY_CLASS and (not crops or scan_class.split('___')[0] in crops):
        # Only use scan context for questions actually about known advice intents.
        if any(_has(q, term) for term in ['symptom','symptoms','treatment','prevent','prevention','cause','causes','manage','action','this disease','scan','அறிகுறி','தடுப்பு','சிகிச்சை','காரணம்','என்ன செய்ய']):
            return BY_CLASS[scan_class], scan_class, 'scan'
    return None, None, 'none'


def source_fields(row, lang, class_id=None):
    if row is None:
        return {'sources': [], 'evidence_status':'insufficient', 'limitations':[LIMITATIONS[lang]]}
    crop = class_id.split('___',1)[0] if class_id else ''
    names = {'Tomato':'tomato','Potato':'potato','Pepper,_bell':'bell pepper','Squash':'squash'}
    selected = [s for s in row['sources'] if not crop or names.get(crop,'') in s['scope']]
    return {'sources': [dict(s, id=row['id'], accessed='2026-12-25', use='original fact summary; article not redistributed') for s in selected],
            'evidence_status':'local_cited_summary', 'limitations':[LIMITATIONS[lang]]}


def grounded_reply(row, question, lang, class_id):
    q = question.casefold()
    fields = row[lang]
    if any(_has(q,s) for s in ['symptom','symptoms','sign','signs','அறிகுறி']):
        keys = ['symptoms']
    elif any(_has(q,s) for s in ['prevent','prevention','rotation','தடுப்பு','சுழற்சி']):
        keys = ['prevention']
    elif any(_has(q,s) for s in ['cause','causes','spread','காரணம்','பரவும்']):
        keys = ['causes']
    elif any(_has(q,s) for s in ['treatment','treat','manage','action','cure','spray','dose','dosage','சிகிச்சை','மருந்து','என்ன செய்ய']):
        keys = ['action','prevention']
    else:
        keys = ['symptoms','prevention','action']
    heading = REGISTRY.describe(class_id)
    # Never echo an untrusted message into the answer or an invented diagnosis.
    return f"{heading['plant']} — {heading['condition']}\n\n" + '\n\n'.join(fields[k] for k in keys) + '\n\n' + LIMITATIONS[lang]


def grounded_report(row,class_id,lang):
    info=REGISTRY.describe(class_id)
    fields=row[lang]
    if lang=='ta':
        summary='படத்தில் கணிக்கப்பட்ட நிலையை உள்ளூர் நிபுணரிடம் உறுதி செய்யவும்.'
        monitoring='அருகிலுள்ள செடிகளையும் புதிய அறிகுறிகளையும் கவனிக்கவும்.'
    else:
        summary='Confirm the image-based estimate with a local plant-health expert.'
        monitoring='Check neighbouring plants and note new visible symptoms.'
    return {'diagnosis':f"{info['plant']} — {info['condition']}", 'summary':summary,
            'symptoms':[fields['symptoms']], 'causes':[fields['causes']],
            'immediate_actions':[fields['action']], 'treatment':[fields['action']],
            'prevention':[fields['prevention']], 'monitoring':[monitoring], 'farmer_advice':[LIMITATIONS[lang]]}
