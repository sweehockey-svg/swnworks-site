import unittest
from verify_swehockey_transfers import prepare,transfer_witnesses,restore_sql


def pages(reverse=True,collision=False,target_role='LW',target_name='Example, Test'):
    meta='<h1>Hockeyettan Norra</h1><label>2025-26 - Hockeyettan</label>'
    heading=lambda club:'<tr><th class="tdTitle">'+club+'</th></tr>'
    roster=meta+heading('Anchor')+'<tr><td>9</td><td>Example, Test</td><td>2004-02-05</td><td>LW</td></tr>'
    if collision:roster+=heading('Third')+'<tr><td>9</td><td>Example, Test</td><td>2008-02-05</td><td>GK</td></tr>'
    headers='<tr>'+''.join('<th>'+v+'</th>' for v in ['Name','Pos','GP','G','A','TP','PIM'])+'</tr>'
    def row(name,role,other):
        title='Player also represented&#160;'+other+'&#160;' if other else ''
        return '<tr><td><span title="'+title+'">'+name+'**</span></td>'+''.join('<td>'+v+'</td>' for v in [role,'3','1','2','3','0'])+'</tr>'
    stats=meta+heading('Anchor')+headers+row('Example, Test','LW','Target' if reverse else '')+heading('Target')+headers+row(target_name,target_role,'Anchor')
    return roster,stats


class TransferTests(unittest.TestCase):
    def test_explicit_reciprocal_transfer_and_full_dob_restores_target(self):
        rows=prepare(*pages(),18270)
        target=next(r for r in rows if r[3]=='Target')
        self.assertEqual(target[1],'2004-02-05');self.assertEqual(target[4],'Anchor')
        sql=restore_sql([target])
        self.assertIn('p.birth_date=i.birth_date::date',sql)
        self.assertIn('witness.club=i.anchor_club',sql)
        self.assertIn('witness.source_url=i.identity_source',sql)
        self.assertIn('h.season=v.season and h.club=v.club',sql)
        self.assertIn('official_reciprocal_transfer_same_season_birth_date',sql)
    def test_name_or_one_sided_transfer_is_not_enough(self):
        for args in [{'reverse':False},{'collision':True},{'target_role':'GK'},{'target_name':'Different, Test'}]:
            self.assertFalse(any(r[3]=='Target' for r in prepare(*pages(**args),18270)),args)
    def test_conflicting_annotation_does_not_get_reinstated_by_a_later_duplicate(self):
        roster,stats=pages()
        import re
        target=next(tr for tr in re.findall(r'<tr.*?</tr>',stats) if 'represented&#160;Anchor' in tr)
        stats+=target.replace('represented&#160;Anchor','represented&#160;Third')+target
        self.assertFalse(any(r[3]=='Target' for r in prepare(roster,stats,18270)))

    def test_unrelated_invalid_statistic_does_not_block_verified_transfer(self):
        roster,stats=pages()
        bad='<tr><th class="tdTitle">Other</th></tr><tr>'+''.join('<th>'+v+'</th>' for v in ['Name','Pos','GP','G','A','TP','PIM'])+'</tr><tr>'+''.join('<td>'+v+'</td>' for v in ['Bad, Row','LW','1','2','0','1','0'])+'</tr>'
        self.assertTrue(any(r[3]=='Target' for r in prepare(roster,stats+bad,18270)))

    def test_club_name_substrings_never_match(self):
        roster,stats=pages()
        stats=stats.replace('represented&#160;Anchor&#160;','represented&#160;Anchor Juniors&#160;')
        self.assertFalse(any(r[3]=='Target' for r in prepare(roster,stats,18270)))
    def test_transfer_seasons_must_match(self):
        roster,stats=pages()
        with self.assertRaises(ValueError):prepare(roster,stats.replace('2025-26','2024-25'),18270)
    def test_unannotated_goalie_same_name_is_not_a_transfer(self):
        roster,stats=pages()
        stats=stats.replace('Player also represented&#160;Anchor&#160;','')
        self.assertFalse(any(r[3]=='Target' for r in prepare(roster,stats,18270)))


if __name__=='__main__':unittest.main()
