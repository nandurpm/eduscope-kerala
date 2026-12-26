import unittest, json
from pathlib import Path
from datetime import datetime, timezone
from sync_videos import match,reconcile,parse_feed,fetch_records,CHANNEL,slot
from unittest.mock import patch
NOW=datetime(2027,1,1,tzinfo=timezone.utc)
REG=[{'id':'ES27-001','date':'2026-12-24','time':'17:00','title':'സമാന്തരശ്രേണികൾ','englishTitle':'Arithmetic Sequences'},{'id':'ES27-002','date':'2026-12-24','time':'20:00','title':'ഡിസൈൻ ഫാക്ടറി','englishTitle':'Design Factory'},{'id':'ES27-P001','date':'2027-02-01','time':'17:00','title':'Paper','englishTitle':''}]
BASE={'channelId':CHANNEL,'episodes':{}}
def rec(title='Arithmetic Sequences | SSLC',desc='',id='abcdefghijk'):return {'title':title,'description':desc,'videoId':id,'publishedAt':'2026-12-24T12:00:00Z'}
class Tests(unittest.TestCase):
 def test_generic_units_require_id(self):
  rows=json.loads(Path(__file__).with_name('episodes.json').read_text())
  now=datetime(2027,4,1,tzinfo=timezone.utc)
  units=[r for r in rows if r['subject']=='Hindi' and r['englishTitle'].startswith('Unit ')]
  self.assertEqual(len(units),5)
  for r in units:
   label=r['englishTitle']
   for title in ['Physics | '+label, r['title'], r['title']+' ('+label+')']:
    self.assertIsNone(match(rec(title),rows,now))
   self.assertEqual(match(rec(label+' | '+r['id']),rows,now),r['id'])
   self.assertEqual(match(rec(label,'Episode ID: '+r['id']),rows,now),r['id'])

 def test_all_master_slots(self):
  rows=json.loads((Path(__file__).resolve().parent/'episodes.json').read_text())
  self.assertEqual(len(rows),153);self.assertEqual(len({r['id'] for r in rows}),153)
  for r in rows:
   slot(r)
   weekday=datetime.fromisoformat(r['date']).weekday()
   self.assertIn(r['time'], ('09:00','20:00') if weekday==6 else ('17:00','20:00'))
 def test_exact_id(self):self.assertEqual(match(rec('ES27-001 | hello'),REG,NOW),'ES27-001')
 def test_description_marker(self):self.assertEqual(match(rec('unknown','Episode ID: ES27-002'),REG,NOW),'ES27-002')
 def test_title(self):self.assertEqual(match(rec(),REG,NOW),'ES27-001')
 def test_bilingual_exact_pair(self):self.assertEqual(match(rec('ഡിസൈൻ ഫാക്ടറി (Design Factory) | Class 10 ICT'),REG,NOW),'ES27-002')
 def test_no_fuzzy(self):self.assertIsNone(match(rec('A commentary on Arithmetic Sequences'),REG,NOW))
 def test_chapter_prefix_segment(self):
  reg=[{'id':'ES27-003','date':'2026-12-25','time':'17:00','title':'മാനവികത','englishTitle':'Humanism'}]
  self.assertEqual(match(rec('SSLC 2027 Social Science I | Chapter 01: മാനവികത (Humanism)'),reg,NOW),'ES27-003')
 def test_zero_feed_is_loud(self):
  empty=f'<feed xmlns="http://www.w3.org/2005/Atom" xmlns:yt="http://www.youtube.com/xml/schemas/2015"><yt:channelId>{CHANNEL}</yt:channelId></feed>'.encode()
  class Resp:
   def __enter__(self):return self
   def __exit__(self,*a):return False
   def read(self,n=-1):return empty
  with patch('sync_videos.urllib.request.urlopen',return_value=Resp()):
   with self.assertRaises(ValueError):fetch_records(NOW)
 def test_future_slot(self):self.assertIsNone(match(rec('ES27-P001'),REG,NOW))
 def test_multiple_ids(self):self.assertIsNone(match(rec('ES27-001 ES27-002'),REG,NOW))
 def test_conflict(self):
  out=reconcile([rec(id='abcdefghijk'),rec(id='lmnopqrstuv')],REG,BASE,NOW)
  self.assertEqual(out['episodes'],{});self.assertEqual(len(out['unmatched']),2)
 def test_no_overwrite(self):
  old=reconcile([rec()],REG,BASE,NOW)
  new=reconcile([rec(id='lmnopqrstuv')],REG,old,NOW)
  self.assertEqual(new['episodes']['ES27-001']['videoId'],'abcdefghijk')
 def test_wrong_channel(self):
  with self.assertRaises(ValueError):parse_feed(b'<feed xmlns="http://www.w3.org/2005/Atom" xmlns:yt="http://www.youtube.com/xml/schemas/2015"><yt:channelId>other</yt:channelId></feed>',NOW)
 def test_doctype(self):
  with self.assertRaises(ValueError):parse_feed(b'<!DOCTYPE test><feed/>',NOW)
 def test_feed(self):
  raw=f'<feed xmlns="http://www.w3.org/2005/Atom" xmlns:yt="http://www.youtube.com/xml/schemas/2015"><yt:channelId>{CHANNEL}</yt:channelId><entry><yt:channelId>{CHANNEL}</yt:channelId><yt:videoId>abcdefghijk</yt:videoId><title>ES27-001</title><published>2026-12-24T12:00:00Z</published></entry></feed>'.encode()
  self.assertEqual(parse_feed(raw,NOW)[0]['videoId'],'abcdefghijk')
if __name__=='__main__':unittest.main()
