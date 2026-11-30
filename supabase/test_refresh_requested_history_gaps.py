import unittest
from refresh_requested_history_gaps import requested,year_links,sibling_links

class RequestedHistoryGapsTests(unittest.TestCase):
    def test_requested_sources_are_bounded_by_level_season_and_gender(self):
        for season,title in [('2021/22','U20 Regional · J20 Regional Väst'),('2019/20','U20 Regional · J20 Elit Västra'),('2019/20','U16 SM-slutspel'),('2018/19','U16 Division 2A, Stockholms Ishockeyförbund'),('2017/18','U16 Division 1, Stockholms Ishockeyförbund')]:
            self.assertTrue(requested(season,title),(season,title))
        for season,title in [('2025/26','U20 Regional'),('2019/20','U20 Nationell'),('2019/20','U20 Regional Dam'),('2018/19','U16 Träningsmatcher'),('2020/21','U15 Grupp A')]:
            self.assertFalse(requested(season,title),(season,title))

    def test_year_navigation_does_not_follow_every_season(self):
        page='<option value="/ScheduleAndResults/Overview/1">2021-22</option><a href="/ScheduleAndResults/Overview/2">2025-26</a><a href="https://evil.example/3">2019-20</a>'
        self.assertEqual(year_links(page),{1})

    def test_group_navigation_ignores_other_district_categories(self):
        page='<option value="/ScheduleAndResults/Overview/99">Other category</option><label>2018-19 - U16</label><select><option value="/ScheduleAndResults/Overview/1">Division 2</option></select><div id="RefreshContent">'
        self.assertEqual(sibling_links(page),{1})

    def test_old_district_open_year_without_a_dated_label_keeps_all_groups(self):
        page='<select onchange="doNavigate(this)"><option value="/ScheduleAndResults/Overview/99">Other category</option></select><li class="openItem"><a>2017-18</a></li><label>Stockholm</label><select><option value="/ScheduleAndResults/Overview/8930">U16 Division 1 Forts.</option><option value="/ScheduleAndResults/Overview/8527">U16 Division 2A</option></select><select><option value="/ScheduleAndResults/Overview/8930">Overview</option></select><div id="RefreshContent">'
        self.assertEqual(sibling_links(page),{8930,8527})

if __name__=='__main__':unittest.main()
