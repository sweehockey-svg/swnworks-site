import unittest
from refresh_verified_roster_statistics import prepare_report


def pages(stat_club='Club', roster_club='Club', duplicate_dob=False):
    meta='<h1>Hockeyettan Norra</h1><label>2026-27 - Hockeyettan</label>'
    heading=lambda club:'<tr><th class="tdTitle">'+club+'</th></tr>'
    roster=meta+heading(roster_club)+'<tr><td>9</td><td>Example, Test</td><td>2004-02-05</td><td>LW</td></tr>'
    if duplicate_dob:roster+='<tr><td>10</td><td>Example, Test</td><td>2008-01-01</td><td>GK</td></tr>'
    stats=meta+heading(stat_club)+'<tr>'+''.join('<th>'+v+'</th>' for v in ['Name','Pos','GP','G','A','TP','PIM','+/-'])+'</tr><tr>'+''.join('<td>'+v+'</td>' for v in ['Example, Test','LW','17','3','5','8','41','-1'])+'</tr>'
    return roster,stats


class VerifiedRosterStatisticsTests(unittest.TestCase):
    def test_exact_club_season_and_full_dob_are_required(self):
        roster,stats=pages();rows,report=prepare_report(roster,stats,21043)
        self.assertEqual(len(rows),1);self.assertEqual(rows[0][1],'2004-02-05')
        self.assertEqual(rows[0][3],'Club');self.assertEqual(report['verified_same_club_rows'],1)
        self.assertEqual(prepare_report(*pages(stat_club='Other'),21043)[0],[])
        self.assertEqual(prepare_report(*pages(duplicate_dob=True),21043)[0],[])
        with self.assertRaises(ValueError):prepare_report(roster,stats.replace('2026-27','2025-26'),21043)


if __name__=='__main__':unittest.main()
