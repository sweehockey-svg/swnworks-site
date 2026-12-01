import unittest
from unittest.mock import patch
from pathlib import Path
from refresh_domestic_history import in_scope, database_batch, collect_one, checked_statistics, legacy_roster_rows, database_candidates


class DomesticHistoryTests(unittest.TestCase):
    def test_candidate_preview_returns_input_positions_not_registry_records(self):
        sql=database_candidates([['test person','2000-01-01']],5000,True)
        self.assertIn("'5000','test person','2000-01-01'",sql)
        self.assertIn('json_agg(i.row_number::int',sql)
        self.assertIn('p.same_identity=1 and p.same_name=1',sql)
        self.assertNotIn('insert into',sql)

    def test_legacy_captain_column_does_not_shift_full_birthdate(self):
        page='<table>'+''.join('<th>'+h+'</th>' for h in ['No','','Name','Birthdate','Position'])+'<tr>'+''.join('<td>'+v+'</td>' for v in ['1','C','Example, Test','1988-05-13','LD'])+'</tr></table>'
        self.assertEqual(legacy_roster_rows(page,'District'),[('District','Example, Test','1988-05-13')])

    def test_bad_public_row_is_quarantined_not_silently_zeroed(self):
        page='<tr><th class="tdTitle">Club</th></tr><tr>'+''.join('<th>'+v+'</th>' for v in ['Name','Pos','GP','G','A','TP','PIM'])+'</tr>'
        for name,points in [('Bad, Row','-1'),('Good, Row','1')]:
            page+='<tr>'+''.join('<td>'+v+'</td>' for v in [name,'LW','1','1','0',points,'0'])+'</tr>'
        rows,rejected=checked_statistics(page)
        self.assertEqual([r[1] for r in rows],['Good, Row'])
        self.assertEqual(len(rejected),1)

    def test_scope_covers_regional_names_and_excludes_unrelated_series(self):
        for title in ['TV-pucken POJKAR, Grupp A', 'HockeyTvåan B', 'Division 2 A Västra']:
            self.assertTrue(in_scope(title))
        for title in ['TV-pucken FLICKOR', 'TV-pucken Dam', 'Division 20', 'Hockeyettan', 'Hockeytvåan träningsmatcher']:
            self.assertFalse(in_scope(title))

    def test_roster_sql_matches_unique_full_name_and_dob_in_database(self):
        sql=database_batch([['test person','2000-01-01','2021/22','Club',"TV-pucken's group",'https://stats.swehockey.se/Teams/Info/TeamRoster/12340']])
        self.assertIn('p.birth_date=i.birth_date::date',sql)
        self.assertIn('p.same_identity=1',sql)
        self.assertIn("TV-pucken''s group",sql)
        self.assertIn('do nothing',sql)
        self.assertNotIn('delete ',sql.lower())

    def test_statistics_require_unique_name_and_same_season_source_proof(self):
        proof='https://stats.swehockey.se/Teams/Info/TeamRoster/12340'
        import json
        stats=json.dumps({'games':5,'identity_source_url':proof,'identity_method':'unique_historical_name_and_same_season_birth_date'})
        sql=database_batch([['test person','2000-01-01','2021/22','Club','TV-pucken','https://stats.swehockey.se/Teams/Info/PlayersByTeam/12340',stats,proof]],True)
        self.assertIn('p.same_name=1',sql)
        self.assertIn('h.source_url=i.identity_source and h.season=i.season and h.club=i.club',sql)
        self.assertIn('statistics=excluded.statistics',sql)

    def test_aggregate_navigation_is_followed_without_inventing_player_rows(self):
        page='<select onchange="doNavigate(this)"><option value="/ScheduleAndResults/Schedule/12336">2021-22</option></select><label>2021-22 - TV-pucken Pojkar</label><a href="/ScheduleAndResults/Overview/12340">Group D</a><div id="RefreshContent">'
        with patch('refresh_domestic_history.fetch',return_value=page):
            result=collect_one(Path('.'),12336)
        self.assertTrue(result['navigation_only'])
        self.assertIn(12340,result['links'])
        self.assertNotIn('statistics_rows',result)


if __name__=='__main__':
    unittest.main()
