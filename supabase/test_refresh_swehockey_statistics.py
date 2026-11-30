import unittest
from refresh_swehockey_statistics import supported_competition


class CompetitionScopeTests(unittest.TestCase):
    def test_tv_pucken_and_hockeytvaan_are_included(self):
        for title in ['TV-pucken Pojkar · Grupp D POJKAR', 'TV pucken',
                      'HockeyTvåan Västra', 'Hockey Tvaan (D2)',
                      'Division 2 Västra', 'SHL', 'J18 Regional Väst']:
            with self.subTest(title=title):
                self.assertTrue(supported_competition(title))

    def test_existing_exclusions_remain(self):
        for title in ['TV-pucken Dam', 'Hockeytvåan träningsmatcher',
                      'International U18', 'SDHL', 'Division 20', 'Unknown']:
            with self.subTest(title=title):
                self.assertFalse(supported_competition(title))


if __name__ == '__main__':
    unittest.main()
