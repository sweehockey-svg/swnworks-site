import unittest
from refresh_swehockey_legacy import links,paired_teams,published_html_base

BASE='https://historical.stats.swehockey.se/1011/html/all1v/'

class LegacyDiscoveryTests(unittest.TestCase):
    def test_junior_html_alias_comes_from_published_season_menu(self):
        source={'source_url':'https://historical.stats.swehockey.se/0809/pdf/J18Vastra/Players.pdf'}
        menu='<a href="http://historical.stats.swehockey.se/0809/html/J18rvastra/default.html">Statistics</a>'
        self.assertEqual(published_html_base(source,menu),'https://historical.stats.swehockey.se/0809/html/J18rvastra/')
        self.assertNotIn('J18rvastra',published_html_base(source,menu.replace('/0809/','/0910/')))

    def test_pairs_by_team_name_not_link_order(self):
        roster='<a href="page0031.html">Arboga</a><a href="page0032.html">Other HC</a>'
        statistics='<a href="page0040.html">Other HC</a><a href="page0039.html">Arboga</a>'
        self.assertEqual(paired_teams(roster,statistics,BASE),[
            ('Arboga',BASE+'page0031.html',BASE+'page0039.html'),
            ('Other HC',BASE+'page0032.html',BASE+'page0040.html')])

    def test_only_official_report_urls_are_followed(self):
        page='<a href="https://evil.example/page0001.html">Bad</a><a href="/stat/43/123/overview">Schedule</a><a href="http://historical.stats.swehockey.se/1011/html/all1v/page0017.html">Team Rosters</a>'
        self.assertEqual(links(page,BASE),{'Team Rosters':BASE+'page0017.html'})

    def test_ambiguous_club_labels_are_rejected(self):
        with self.assertRaises(ValueError):
            paired_teams('<a href="page0001.html">One</a>','<a href="page0002.html">One</a><a href="page0003.html">ONE</a>',BASE)


if __name__=='__main__':unittest.main()
