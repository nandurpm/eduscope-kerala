import unittest
from datetime import datetime, timezone
from sync_videos import match,reconcile,parse_feed,CHANNEL
NOW=datetime(2027,1,1,tzinfo=timezone.utc)
REG=[{'id':'ES27-001','date':'2026-12-24','time':'17:00','title':'സമാന്തരശ്രേണികൾ','englishTitle':'Arithmetic Sequences'},{'id':'ES27-002','date':'2026-12-24','time':'20:00','title':'ഡിസൈൻ ഫാക്ടറി','englishTitle':'Design Factory'},{'id':'ES27-P001','date':'2027-02-01','time':'17:00','title':'Paper','englishTitle':''}]
BASE={'channelId':CHANNEL,'episodes':{}}
def rec(title='Arithmetic Sequences | SSLC',desc='',id='abcdefghijk'):return {'title':title,'description':desc,'videoId':id,'publishedAt':'2026-12-24T12:00:00Z'}
class Tests(unittest.TestCase):
 def test_exact_id(self):self.assertEqual(match(rec('ES27-001 | hello'),REG,NOW),'ES27-001')
 def test_description_marker(self):self.assertEqual(match(rec('unknown','Episode ID: ES27-002'),REG,NOW),'ES27-002')
 def test_title(self):self.assertEqual(match(rec(),REG,NOW),'ES27-001')
 def test_no_fuzzy(self):self.assertIsNone(match(rec('A commentary on Arithmetic Sequences'),REG,NOW))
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
