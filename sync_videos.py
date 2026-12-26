"""Sync public Atom metadata from the exact EduScope channel; never download media."""
from datetime import datetime, timezone, timedelta
import json, re, unicodedata, urllib.request, xml.etree.ElementTree as ET
from pathlib import Path
from collections import defaultdict
ROOT=Path(__file__).resolve().parent
CHANNEL="UC2NG5EOpzBRFZLqI-48zQ7Q"
FEED="https://www.youtube.com/xml/feeds/videos.xml?channel_id="+CHANNEL
PLAYLIST_FEED="https://www.youtube.com/feeds/videos.xml?playlist_id=UU"+CHANNEL[2:]
PROMO="QC1cP4DqY2U"
N={"a":"http://www.w3.org/2005/Atom","yt":"http://www.youtube.com/xml/schemas/2015","m":"http://search.yahoo.com/mrss/"}
ID=re.compile(r"^[\w-]{11}$",re.ASCII)
EP=re.compile(r"(?<![A-Z0-9-])ES27-(P?\d{3})(?![A-Z0-9-])",re.I)
IST=timezone(timedelta(hours=5,minutes=30))

def norm(s): return ' '.join(unicodedata.normalize('NFKC',str(s)).casefold().strip().split())

def date(s):
    return datetime.fromisoformat(s.replace('Z','+00:00')).astimezone(timezone.utc)

def slot(row):
    return datetime.fromisoformat(row['date']+'T'+row['time']+':00').replace(tzinfo=IST).astimezone(timezone.utc)

def parse_feed(raw,now):
    if len(raw)>2_000_000 or b'<!DOCTYPE' in raw.upper(): raise ValueError('Untrusted Atom document')
    root=ET.fromstring(raw)
    if root.tag!="{"+N["a"]+"}feed": raise ValueError('Not an Atom feed')
    actual=root.findtext('yt:channelId',namespaces=N)
    if actual and actual!=CHANNEL: raise ValueError('Wrong channel')
    records=[];seen=set()
    for entry in root.findall('a:entry',N):
        vid=entry.findtext('yt:videoId',namespaces=N) or ''
        chan=entry.findtext('yt:channelId',namespaces=N)
        if chan!=CHANNEL: raise ValueError('Unexpected entry channel')
        title=entry.findtext('a:title',default='',namespaces=N)
        desc=entry.findtext('m:group/m:description',default='',namespaces=N)
        pub=entry.findtext('a:published',default='',namespaces=N)
        if not ID.fullmatch(vid) or vid in seen or vid==PROMO:continue
        try:
            if date(pub)>now:continue
        except (ValueError,TypeError):continue
        seen.add(vid);records.append({'videoId':vid,'title':title,'description':desc,'publishedAt':pub})
    return records

# Generic labels are reused across subjects, even when unique in the register.
GENERIC = re.compile(r"(?:unit|chapter|lesson|part|इकाई|अध्याय|യൂണിറ്റ്|അധ്യായം)[ .:#-]*(?:[0-9०-९൦-൯]+|[ivxlcdm]+)")

def match(record,reg,now):
    ids={r['id']:r for r in reg}
    tokens={f'ES27-{x.upper()}' for x in EP.findall(record['title'])}
    if not tokens:
        tokens={f'ES27-{x.upper()}' for x in re.findall(r'(?im)^\s*(?:episode(?:\s+id)?\s*[:#-]?\s*)?ES27-(P?\d{3})\s*$',record['description'])}
    if tokens:
        if len(tokens)!=1:return None
        row=ids.get(next(iter(tokens)));return row['id'] if row and slot(row)<=now else None
    # No inferred subject or approximate title match. Accept exact title segment only when unique.
    # Strip a leading "Chapter 01:" style prefix from a segment, e.g.
    # "SSLC 2027 Social Science I | Chapter 01: മാനവികത (Humanism)".
    parts=set()
    for seg in re.split(r'[|•–—]',record['title']):
        parts.add(norm(seg))
        parts.add(norm(re.sub(r'(?i)^\s*(?:chapter|unit|lesson|part)\s*\d+\s*[:\-–]\s*','',seg)))
    hits=[]
    for r in reg:
        if r['id'].startswith('ES27-P') or slot(r)>now:continue
        titles=(r['title'],r['englishTitle'])
        if any(GENERIC.fullmatch(norm(t)) for t in titles):
            continue  # Require explicit episode ID, including for bilingual titles.
        aliases=[*titles]
        if all(titles): aliases.extend((f'{titles[0]} ({titles[1]})',f'{titles[1]} ({titles[0]})'))
        for alias in aliases:
            if len(norm(alias))>=5 and norm(alias) in parts:
                hits.append(r['id']);break
    return hits[0] if len(hits)==1 else None

def reconcile(records,reg,previous,now):
    prior=previous.get('episodes',{})
    if previous.get('channelId')!=CHANNEL:raise ValueError('Wrong existing manifest channel')
    existing={e['id'] for e in reg}
    mapping={k:v for k,v in prior.items() if k in existing and ID.fullmatch(v.get('videoId',''))}
    candidates=defaultdict(list);unmatched=[]
    for record in records:
        key=match(record,reg,now)
        if key:candidates[key].append(record)
        else:unmatched.append({'videoId':record['videoId'],'title':record['title'],'reason':'No unique verified episode match'})
    for key,group in candidates.items():
        if len(group)!=1 or (key in mapping and mapping[key]['videoId']!=group[0]['videoId']):
            unmatched += [{'videoId':x['videoId'],'title':x['title'],'reason':'Conflicting public videos for '+key} for x in group];continue
        v=group[0]
        if any(k!=key and old['videoId']==v['videoId'] for k,old in mapping.items()):
            unmatched.append({'videoId':v['videoId'],'title':v['title'],'reason':'Video already mapped to a different episode'});continue
        mapping[key]={k:v[k] for k in ('videoId','title','publishedAt')}
    # The Atom feed has a finite recent window. A retained historical match is not proof
    # of continued availability; website labels refresh time and retains a Watch fallback.
    return {'schema':1,'channelId':CHANNEL,'source':'YouTube official public Atom feed','lastSuccess':now.isoformat(),'episodes':mapping,'unmatched':unmatched}

def fetch_records(now):
    # The channel Atom feed can return zero entries for a channel that does
    # have public videos; fall back to the uploads-playlist feed, and treat
    # a still-empty result as a loud failure instead of silently writing an
    # empty manifest (which marks published lessons "Awaiting upload").
    for url in (FEED,PLAYLIST_FEED):
        req=urllib.request.Request(url,headers={'Accept':'application/atom+xml,application/xml'})
        with urllib.request.urlopen(req,timeout=25) as resp: raw=resp.read(2_000_001)
        records=parse_feed(raw,now)
        if records:return records
    raise ValueError('YouTube feed returned zero videos for a channel with public uploads; keeping previous manifest')

def main():
    reg=json.loads((ROOT/'episodes.json').read_text())
    previous=json.loads((ROOT/'videos.json').read_text())
    now=datetime.now(timezone.utc)
    records=fetch_records(now)
    out=reconcile(records,reg,previous,now)
    # Keep existing file intact on network/parse error; atomic write only after verification.
    target=ROOT/'videos.json'; temp=ROOT/'videos.json.tmp'
    temp.write_text(json.dumps(out,ensure_ascii=False,indent=2)+'\n');temp.replace(target)
    print(f"Public matching: {len(out['episodes'])} episodes, {len(out['unmatched'])} unmatched recent videos.")

if __name__=='__main__': main()
