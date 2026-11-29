import json,tempfile,unittest
from pathlib import Path
from unittest.mock import patch
from swehockey_historical_identity import parse_birth_date,parse_profile,profile_witness,load_profiles
from import_swehockey_history import discover_competitions,load_navigation_page
from import_swehockey_statistics import build_sql
from import_swehockey_archive import archive_sources,archive_sql,parse_pdf_page
from pack_swehockey_statistics import pack

URL='https://historical.stats.swehockey.se/history/playerInfo_div.asp?qsPlayerId=123&qsLayout=1004'
PROFILE='<td class="TDHEADER"><b>One, Player</b></td><tr><td>Date of Birth:</td><td>94//1/7/8/</td></tr><tr>'+''.join('<td>'+v+'</td>' for v in ['Club','2011-12','J18 Elit','Division Round','22','21','18','39','22'])+'</tr>'
PLAYER={'id':'p','display_name':'Player One','birth_date':'1994-07-08'}
PAGE='<h1>Division 1 E</h1><label>2011-12 - Hockeyettan</label><tr><th class="tdTitle">Club</th></tr><tr>'+''.join('<th>'+v+'</th>' for v in ['Name','Pos','GP','G','A','TP','PIM','+/-'])+'</tr><tr>'+''.join('<td>'+v+'</td>' for v in ['One, Player','F','3','0','0','0','2','-2'])+'</tr>'

class ArchiveImportTests(unittest.TestCase):
    def test_legacy_birth_date_and_invalid_dates(self):
        self.assertEqual(parse_birth_date('94//1/7/8/'),'1994-07-08')
        self.assertEqual(parse_birth_date('00//2/3/24/'),'2000-03-24')
        self.assertEqual(parse_birth_date('2003-09-11'),'2003-09-11')
        for bad in ['94/7/8','94//2/2/31/','94//3/7/8/']:
            with self.assertRaises(ValueError):parse_birth_date(bad)
    def test_profile_identity_is_scoped_to_explicit_club_season(self):
        proof=parse_profile(PROFILE,URL)
        self.assertIsNotNone(profile_witness({'p':proof},PLAYER,'One, Player','2011/12','Club'))
        for season,club in [('2010/11','Club'),('2011/12','Other')]:self.assertIsNone(profile_witness({'p':proof},PLAYER,'One, Player',season,club))
        with self.assertRaises(ValueError):parse_profile(PROFILE,URL.replace('historical.stats.swehockey.se','evil.example'))
    def test_profile_manifest_rejects_wrong_registry_dob(self):
        with tempfile.TemporaryDirectory() as root:
            root=Path(root);(root/'profile.html').write_text(PROFILE,encoding='utf-8');manifest=root/'profiles.json';manifest.write_text(json.dumps([{'player_id':'p','path':'profile.html','source_url':URL}]))
            self.assertEqual(load_profiles([PLAYER],manifest)['p']['birth_date'],PLAYER['birth_date'])
            with self.assertRaises(ValueError):load_profiles([{**PLAYER,'birth_date':'1994-07-09'}],manifest)
    def test_missing_roster_can_use_official_same_club_season_identity(self):
        proof=parse_profile(PROFILE,URL);sql=build_sql([PLAYER],PAGE,892,'regular',{}, {'p':proof})
        self.assertIn(URL,sql);self.assertIn("p.birth_date='1994-07-08'::date",sql);self.assertIn("p.display_name='Player One'",sql)
        bulk=pack(sql.splitlines());self.assertIn('official_historical_profile_same_club_season_birth_date',bulk);self.assertIn('p.display_name=i.statistics::jsonb',bulk)
        self.assertEqual(build_sql([PLAYER],PAGE.replace('2011-12','2010-11'),892,'regular',{}, {'p':proof}).strip(),'')
        self.assertEqual(build_sql([PLAYER],PAGE,892,'regular',{'player one':[{'birth_date':'1990-01-01','season':'2011/12'}]}, {'p':proof}).strip(),'')
    def test_navigation_is_local_and_reaches_aggregate_children(self):
        page='<a href="/ScheduleAndResults/Overview/999">global</a><select onchange="doNavigate(this)"><option value="/ScheduleAndResults/Schedule/6021">2011-12</option></select><a href="/ScheduleAndResults/Overview/892">Division 1 E</a><div id="RefreshContent">'
        self.assertEqual(discover_competitions(page),[892,6021]);self.assertEqual(discover_competitions('no scoped navigation'),[])
        with tempfile.TemporaryDirectory() as root,patch('import_swehockey_history.urllib.request.urlopen') as fetch,patch('import_swehockey_history.time.sleep'):
            fetch.return_value.__enter__.return_value.read.return_value=page.encode()
            self.assertEqual(discover_competitions(load_navigation_page(6021,Path(root))),[892,6021])
            self.assertTrue((Path(root)/'6021.navigation.html').exists())
    def test_official_pdf_index_uses_published_paths_and_season(self):
        html='<tr><td>J18 Elit Västra Forts</td><td><a href="J18Vastrav\\Players.pdf">Players</a></td></tr>'
        rows=archive_sources(html,'https://historical.stats.swehockey.se/1112/pdf/')
        self.assertEqual(rows[0]['season'],'2011/12');self.assertEqual(rows[0]['phase'],'regular');self.assertTrue(rows[0]['source_url'].endswith('/J18Vastrav/Players.pdf'))
        with self.assertRaises(ValueError):archive_sources(html,'https://evil.example/1112/pdf/')
    def test_pdf_sql_requires_identity_and_keeps_registry_guards(self):
        proof=parse_profile(PROFILE,URL);source={'season':'2011/12','league':'J18 Elit','phase':'regular','source_url':'https://historical.stats.swehockey.se/1112/pdf/J18Vastra/Players.pdf'}
        rows=[('Club','One, Player',{'kind':'skater','games':22,'goals':21,'assists':18,'points':39,'penalty_minutes':22,'plus_minus':6})]
        sql,skipped=archive_sql([PLAYER],rows,source,{'p':proof});self.assertEqual(len(sql),1);self.assertFalse(skipped);self.assertIn("display_name='Player One'",sql[0]);self.assertIn(URL,sql[0]);self.assertIn('official_historical_profile',pack(sql))
        sql,skipped=archive_sql([PLAYER],rows,{**source,'season':'2010/11'}, {'p':proof});self.assertFalse(sql);self.assertEqual(len(skipped),1)
    def test_pdf_columns_preserve_zero_and_signed_plusminus(self):
        headers=[('Rk',10),('No',30),('Name',55),('Pos.',180),('GP',210),('G',240),('A',270),('TP',300),('PIM',330),('+/-',370)]
        words=[(x,10,x+len(label)*3,16,label,0,0,i) for i,(label,x) in enumerate(headers)]
        vals={'Rk':'1','No':'20','Pos.':'F','GP':'3','G':'0','A':'0','TP':'0','PIM':'2','+/-':'-2'}
        for i,(label,x) in enumerate(headers):
            if label=='Name':continue
            value=vals[label];end=x+len(label)*3;words.append((end-len(value)*3,30,end,36,value,1,0,i))
        words += [(55,30,67,36,'One,',1,0,2),(70,30,88,36,'Player',1,0,3)]
        class Page:
            def get_text(self,kind=None,**kw):return words if kind=='words' else 'Club\nPlayers By Team'
        row=list(parse_pdf_page(Page()))[0];self.assertEqual(row[1],'One, Player');self.assertEqual(row[2]['points'],0);self.assertEqual(row[2]['plus_minus'],-2)


class LegacyHtmlImportTests(unittest.TestCase):
    def test_legacy_roster_dob_and_unwrapped_headers_support_tvpucken(self):
        from import_swehockey_legacy_html import build_legacy_sql
        roster='<div class="SUBTITLE">Team Example</div><table><th>No</th><th>Name</th><th>Birthdate</th><th>Position</th><tr><td>8</td><td>One, Player</td><td>1994-07-08</td><td>LW</td></tr></table>'
        stats='<div class="SUBTITLE">Team Example</div><table>'+''.join('<th>'+v+'</th>' for v in ['Rk','No','Name','Pos','GP','G','A','TP','PIM','+/-'])+'<tr>'+''.join('<td>'+v+'</td>' for v in ['1','8','One, Player','LW','8','2','5','7','4','2'])+'</tr></table>'
        source={'season':'2009/10','league':'TV-Pucken','phase':'regular','roster_url':'https://historical.stats.swehockey.se/0910/html/tv/page0054.html','source_url':'https://historical.stats.swehockey.se/0910/html/tv/page0077.html'}
        sql,skipped=build_legacy_sql([PLAYER],roster,stats,source)
        self.assertEqual(len(sql),1);self.assertFalse(skipped);self.assertIn('"games": 8',sql[0]);self.assertIn('official_historical_roster',pack(sql))
        duplicate=roster.replace('</table>','<tr><td>9</td><td>One, Player</td><td>1995-07-08</td><td>LW</td></tr></table>')
        sql,skipped=build_legacy_sql([PLAYER],duplicate,stats,source)
        self.assertFalse(sql);self.assertIn('ambiguous',skipped[0]['reason'])
        conflicting=stats.replace('</table>','<tr>'+''.join('<td>'+v+'</td>' for v in ['2','8','One, Player','LW','9','2','5','7','4','2'])+'</tr></table>')
        sql,skipped=build_legacy_sql([PLAYER],roster,conflicting,source)
        self.assertFalse(sql);self.assertIn('conflicting',skipped[0]['reason'])
        sql,_=build_legacy_sql([{**PLAYER,'birth_date':'1994-07-09'}],roster,stats,source);self.assertFalse(sql)
        with self.assertRaises(ValueError):build_legacy_sql([PLAYER],roster,stats,{**source,'season':'2010/11'})
        with self.assertRaises(ValueError):build_legacy_sql([PLAYER],roster,stats.replace('Team Example','Team Other'),source)

class RunnerNavigationTests(unittest.TestCase):
    def test_parent_without_roster_still_imports_child_competition(self):
        import sys
        import import_swehockey_history as module
        parent='<select onchange="doNavigate(this)"><option value="/ScheduleAndResults/Schedule/6021">2011-12</option></select><a href="/ScheduleAndResults/Overview/892">Division 1 E</a><div id="RefreshContent">'
        child='<select onchange="doNavigate(this)"><option selected value="/ScheduleAndResults/Schedule/6021">2011-12</option></select><label>2011-12 - Hockeyettan</label><div id="RefreshContent"><tr><th class="tdTitle">Club</th></tr><tr><td>1</td><td>One, Player</td><td>1994-07-08</td><td>F</td></tr>'
        with tempfile.TemporaryDirectory() as root:
            root=Path(root);players=root/'players.json';players.write_text(json.dumps([PLAYER]));output=root/'out.sql'
            argv=['import',str(players),'--seeds','6021','--limit','2','--output',str(output),'--cache-dir',str(root/'cache')]
            def source(path,url,**kwargs):
                if '/6021' in url:raise ValueError('Source has no readable player registrations')
                return child
            with patch.object(sys,'argv',argv),patch.object(module,'load_roster_page',side_effect=source),patch.object(module,'load_navigation_page',return_value=parent):module.run()
            self.assertIn('TeamRoster/892',output.read_text());report=json.loads(Path(str(output)+'.coverage.json').read_text());self.assertEqual(report['navigation_only'],[6021]);self.assertEqual(report['records'],1)


class HistoricalIndexTests(unittest.TestCase):
    def test_index_resolves_full_identity_and_rejects_name_only_or_multiple_ids(self):
        from swehockey_historical_identity import discover_profile_links
        row='<tr><td></td><td><a href="playerInfo_div.asp?qsPlayerId=123&amp;qsLayout=1004">ONE, Player</a></td><td>94//1/7/8/</td><td>LAT</td></tr>'
        self.assertIn('p',discover_profile_links([PLAYER],row))
        self.assertFalse(discover_profile_links([{**PLAYER,'birth_date':'1994-07-09'}],row))
        self.assertFalse(discover_profile_links([PLAYER],row+row.replace('qsPlayerId=123','qsPlayerId=456')))
        self.assertIn('p',discover_profile_links([PLAYER],row+row))


class HistoricalRoleMergeTests(unittest.TestCase):
    def test_bulk_dual_roles_keep_official_identity_method(self):
        import re
        from import_swehockey_history import quote
        proof=parse_profile(PROFILE,URL);statement=build_sql([PLAYER],PAGE,892,'regular',{}, {'p':proof}).strip()
        fields=[v.replace("''", "'") for v in re.findall(r"'((?:''|[^'])*)'",statement)]
        goalie={**json.loads(fields[5]),'kind':'goalie','games':1,'save_percentage':90}
        second=statement.replace(quote(fields[5]),quote(json.dumps(goalie)))
        result=pack([statement,second]);values=[v.replace("''", "'") for v in re.findall(r"'((?:''|[^'])*)'",result)]
        combined=json.loads(values[5]);self.assertEqual(combined['kind'],'dual');self.assertEqual(combined['identity_method'],'official_historical_profile_same_club_season_birth_date');self.assertEqual(combined['identity_player_name'],'Player One')

if __name__=='__main__':unittest.main()
