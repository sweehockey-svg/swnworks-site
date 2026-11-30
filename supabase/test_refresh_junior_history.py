import unittest
from unittest.mock import patch
from pathlib import Path
from refresh_junior_history import junior_level,regional_seeds,navigation_scope
from import_swehockey_statistics import source_metadata


class JuniorLevelTests(unittest.TestCase):
    def test_stockholm_groups_and_division_two_keep_their_published_level(self):
        self.assertEqual(junior_level('U16 Division 2A, Stockholms Ishockeyförbund'),'U16 Div. 2')
        self.assertEqual(junior_level('U16 Grupp C, Stockholms Ishockeyförbund'),'U16 Stockholm')
        self.assertEqual(junior_level('U16 Grupp Lätt, Stockholms Ishockeyförbund'),'U16 Stockholm')
        for title in ['U16 DM Grupp 3, Stockholms Ishockeyförbund','U16 Grupp C, Göteborg','U16 Division 3','U18 Division 2']:
            self.assertIsNone(junior_level(title))

    def test_preseason_default_keeps_regular_season_navigation_without_importing_preseason(self):
        import refresh_domestic_history as shared
        from refresh_junior_history import navigation_scope
        page='<select onchange="doNavigate(this)"></select><label>2020-21 - U16 Regional</label><h1>Träningsmatcher U16 Regional</h1><a href="/ScheduleAndResults/Overview/11670">U16 Elit Västra</a><div id="RefreshContent">'
        with patch.object(shared,'fetch',return_value=page),patch.object(shared,'in_scope',side_effect=lambda title:junior_level(title) is not None),patch.object(shared,'navigation_scope',side_effect=navigation_scope):
            result=shared.collect_one(Path('.'),12239)
        self.assertTrue(result['navigation_only'])
        self.assertIn(11670,result['links'])
        self.assertNotIn('statistics_rows',result)

    def test_district_open_year_is_unique_and_closed_years_are_not_used(self):
        page='<li class="closedItem"><a>2020-21</a></li><li class="openItem"><a>2019-20</a></li><h1>U16 Örebro/Västmanland</h1>'
        self.assertEqual(source_metadata(page)[0],'2019/20')
        with self.assertRaises(ValueError):source_metadata(page+'<li class="openItem"><a>2018-19</a></li>')
    def test_district_reverse_season_label_is_explicit_not_inferred(self):
        page='<label>U16 Örebro/Västmanland - 2019-20</label><h1>U16 Örebro/Västmanland</h1>'
        self.assertEqual(source_metadata(page),('2019/20','U16 Örebro/Västmanland','regular'))
        self.assertEqual(junior_level(source_metadata(page)[1]),'U16 Örebro/Västmanland')
    def test_all_regional_category_links_are_followed_but_not_external_links(self):
        page='<a href="/ScheduleAndResults/Overview/1">U16</a><a href="/ScheduleAndResults/Overview/2">U18 Div 1</a><a href="https://evil.example/3">U16 Regional</a><a href="/ScheduleAndResults/Overview/4">U20 Regional</a>'
        self.assertEqual(regional_seeds(page),{1,2})
        self.assertTrue(navigation_scope('U16'))
        self.assertIsNone(junior_level('U16'))

    def test_four_distinct_levels_and_old_junior_names(self):
        for title,level in [('U18 Regional Väst','U18 Regional'),('J18 Elit Norra','U18 Regional'),('J18 Division 1 A, Region Öst','U18 Div. 1'),('U18 Div.1','U18 Div. 1'),('U16 Region Örebro/Västmanland','U16 Regional'),('J16 Elit','U16 Regional'),('U16 Div. 1','U16 Div. 1')]:
            self.assertEqual(junior_level(title),level)

    def test_unrelated_and_national_sources_are_not_relabelled_as_regional(self):
        for title in ['U18 Nationell','J18 Allsvenskan','U16 SM-slutspel','U18 Division 2, Region Väst','Hockeytvåan','J20 Elit','U16 Regional Flickor','Women U18 Regions Team','U16 F Regional']:
            self.assertIsNone(junior_level(title))


if __name__=='__main__':
    unittest.main()
