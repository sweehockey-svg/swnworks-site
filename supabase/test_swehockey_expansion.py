import tempfile
import unittest
from pathlib import Path
from expand_verified_history import prepare


class ExpansionTests(unittest.TestCase):
    def test_all_verified_players_receive_guarded_records(self):
        players=[{'id':'a','display_name':'Alice Example','birth_date':'2001-01-01'},
                 {'id':'b','display_name':'Bob Example','birth_date':'2002-02-02'}]
        roster='<h1>Division 1 E</h1><label>2011-12 - Hockeyettan</label><tr><th class="tdTitle">Test HC</th></tr>'
        for name,birth in [('Example, Alice','2001-01-01'),('Example, Bob','2002-02-02')]:
            roster+='<tr>'+''.join('<td>'+v+'</td>' for v in ['1',name,birth,'F'])+'</tr>'
        with tempfile.TemporaryDirectory() as temp:
            root=Path(temp);(root/'TeamRoster-892.html').write_text(roster,encoding='utf-8')
            report=prepare(players,[root],root/'output')
            self.assertEqual(report['matched_players'],2)
            sql=(root/'output/rosters-000.sql').read_text(encoding='utf-8')
            self.assertIn("birth_date='2001-01-01'::date",sql)
            self.assertIn("birth_date='2002-02-02'::date",sql)
            self.assertIn('on conflict(player_id,source_url,club) do nothing',sql)
            self.assertEqual(report['failures'],[])


if __name__=='__main__':unittest.main()
