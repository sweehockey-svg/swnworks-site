(() => {
  'use strict';

  const cfg = window.ARCHIVE_CONFIG;
  const releaseCovers = window.ARCHIVE_RELEASE_COVERS || {};
  const app = document.getElementById('app');
  const syncLabel = document.getElementById('sync-label');
  // Authored English long-form translations. Swedish database text remains canonical.
  // The renderer also accepts a future description_en value from the archive API.
  const BAND_DESCRIPTIONS_EN = Object.freeze({
    '15f29eb2-00cd-4bde-87ba-ffed47a4edb8': "Stained Red were a rap metal and nu metal band from Uppsala, Sweden, formed in 1998 by Johan Persson (bass), Carl-Albin \"Calle\" Rudolfsson (drums), Nils \"Nisse\" Jansson (vocals) and Tobias \"Tobbe\" Eriksson (guitar).\n\nIn 1999, Martin Svenningsson joined as the band's second guitarist, later also contributing vocals. Around 2000, founding guitarist Tobias Eriksson departed and was replaced by Petro \"Cedan\" Holmgren.\n\nDuring the early 2000s, Stained Red played clubs and festivals across Sweden. The band also performed internationally, including a five-date tour of north-east England in May 2002, with shows in Newcastle, South Shields and Durham.\n\nTheir music combined heavy guitar riffs with elements of rap and melodic vocals. The band's recordings included Mean Folks (2000), This City (2004) and the six-track EP What Are We Building.\n\nWhat Are We Building was recorded during 2005–2006, with Carl Vikman handling recording and production and Peter in de Betou responsible for mastering. In September 2006, the band announced that recording was complete, then published four new songs on their Myspace page.\n\nStained Red were part of Uppsala's alternative metal scene during the late 1990s and 2000s, with a history of lineup changes, recordings and live performances in Sweden and abroad."
  });

  const state = {
    people: [], personNames: [], bands: [], relatedBands: [], allBands: [], memberships: [], releases: [], releaseBands: [], releaseMembers: [],
    relations: [], familyRelations: [], sources: [], claims: [], claimSources: [], claimEntities: [], uppsalaBandIds: [], mediaItems: [], mediaLinks: []
  };

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const escapeHtml = (value = '') => String(value).replace(/[&<>'"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c]));
  // Snapshots replace arrays together. Reuse lookups until a new array arrives.
  const idIndexes = new WeakMap();
  const byId = arr => {
    if (!idIndexes.has(arr)) idIndexes.set(arr, new Map(arr.map(x => [x.id, x])));
    return idIndexes.get(arr);
  };
  const peopleById = () => byId(state.people);
  const allBandRows = () => state.allBands.length ? state.allBands : [...state.bands, ...state.relatedBands];
  const bandsById = () => byId(allBandRows());
  const releasesById = () => byId(state.releases);

  // Curated local archive media. These files come from the John Swahn / Desecrate archive
  // and are only used where the identity or release match is already established.
  const BAND_MEDIA = {
    'haerdsmaelta':'assets/haerdsmaelta/press-2026.svg',
    'love':'assets/archive-media/bands/love.jpg',
    'don-quixote':'assets/archive-media/bands/don-quixote.jpg',
    'twilight':'assets/archive-media/bands/twilight.png',
    'equinox':'assets/archive-media/bands/equinox.png',
    'desecrate':'assets/archive-media/bands/desecrate.png',
    'develop':'assets/archive-media/bands/develop.png',
    'xtortex':'assets/archive-media/bands/xtortex.png',
    'big-november':'assets/archive-media/bands/big-november.png',
    'john-swahn-s-big-november':'assets/archive-media/bands/big-november.png',
    'almost-human':'assets/archive-media/bands/almost-human.gif',
    'the-unkinds':'assets/archive-media/bands/the-unkinds.jpg',
    'treebeard':'assets/archive-media/bands/treebeard.jpg',
    'aphophis':'assets/archive-media/bands/aphophis.jpg',
    'loch-vostok':'https://mhf-mag.com/wp-content/uploads/2021/09/loch_vostok_1_primary-1024x576.jpg',
    'skromta':'https://www.mattinorlin.com/en/Skromta_files/shapeimage_3.png',
    'hexed':'https://images.zoogletools.com/s%3Abzglfiles/u/367807/55e459a70356e2fa6a44e2dedba5e176b606505c/original/hexed-press-pis-1.jpg/%21%21/meta%3AeyJzcmNCdWNrZXQiOiJiemdsZmlsZXMifQ%3D%3D.jpg',
    'anima-morte':'https://www.earsplitcompound.com/site/wp-content/uploads/2022/08/ANIMA-MORTE-February-2022-by-Martin-Gustafsson-scaled.jpg',
    'gauntlet-rule':'https://d2x4qakry0y44a.cloudfront.net/wp-content/uploads/2021/06/18091910/GAUNTLET-RULE.jpg',
    'f-k-u':'https://i.scdn.co/image/ab6761610000e5eb20e6daa5877918a60c401aa0',
    'the-hidden':'https://f4.bcbits.com/img/a1140447514_10.jpg',
    'stallion-four':'https://metal-temple.com/wp-content/uploads/2023/10/Stallion-Four-Rough-Times-album-cover.webp',
    'wuthering-heights':'https://i.scdn.co/image/ab67616d0000b2735250aa72f96efb7d4ece5664',
    'one-hour-hell':'https://electricvinylrecords.com/4444-large_default/one-hour-hell-voidwalker-2-lp-double-green-vinyl-limited-edition-of-200-copies.jpg',
    'flagellation':'https://metal-temple.com/wp-content/uploads/2023/10/Flagellation-Incinerate-Disintegrate-album-cover.webp',
    'tradore':'https://www.fwoshm.com/images/artists/1739998100_tradorefoto.png',
    'mellow-poetry':'https://www.fwoshm.com/images/artists/mpswedenuppsala.png'
  };

  const PERSON_MEDIA = {
    'john-s-swahn':'assets/archive-media/people/john-s-swahn.gif',
    'john-swahn':'assets/archive-media/people/john-s-swahn.gif',
    'henri-d-ranged':'assets/archive-media/people/henri-d-ranged.gif',
    'hendri-d-ranged':'assets/archive-media/people/henri-d-ranged.gif',
    'johan-asp':'assets/archive-media/people/johan-asp.gif',
    'martin-olsson':'assets/archive-media/people/martin-olsson.gif',
    'teddy-moller':'https://pbcdn1.podbean.com/imglogo/ep-logo/pbblog1333327/Teddy_Pic.jpg'
  };

  // Relaterade bilder på personsidorna. Gruppbilder används som gruppbilder –
  // de behandlas inte som individuella porträtt om personen inte är entydigt identifierad.
  const PERSON_GALLERY = {
    'teddy-moller': [
      ['https://mhf-mag.com/wp-content/uploads/2021/09/loch_vostok_1_primary-1024x576.jpg','Loch Vostok · promo 2021 · Teddy Möller med bandet','https://mhf-mag.com/i-formed-the-band-of-my-dreams-interview-with-loch-vostok/','Metalheads Forever'],
      ['https://d2x4qakry0y44a.cloudfront.net/wp-content/uploads/2021/06/18091910/GAUNTLET-RULE.jpg','Gauntlet Rule · Rogga Johansson, Peter Svensson och Teddy Möller','https://tntradiorock.com/rogga-johansson-peter-svensson-y-teddy-moller-unen-fuerzas-en-gauntlet-rule-banda-de-heavy-metal/','TNT Radio Rock'],
      ['https://i.scdn.co/image/ab6761610000e5eb20e6daa5877918a60c401aa0','F.K.Ü. · bandbild','https://www.moshoholics.com/band.php','F.K.Ü. / officiell sida'],
      ['https://www.earsplitcompound.com/site/wp-content/uploads/2022/08/ANIMA-MORTE-February-2022-by-Martin-Gustafsson-scaled.jpg','Anima Morte · pressbild 2022','https://www.earsplitcompound.com/anima-morte-swedish-cinematic-instrumental-prog-outfit-to-release-serpents-in-the-fields-of-sleep-lp-via-cadabra-records-the-sleeping-shaman-premieres-blood-of-the-iconoclast-video/','EarSplit Compound · foto Martin Gustafsson'],
      ['https://i.scdn.co/image/ab67616d0000b2735250aa72f96efb7d4ece5664','Wuthering Heights · The Shadow Cabinet · Teddy Möller på bas / engineering','https://open.spotify.com/album/7pCdMyoHEukSMz0KcCk65v','Spotify / Wuthering Heights'],
      ['https://metal-temple.com/wp-content/uploads/2023/10/Flagellation-Incinerate-Disintegrate-album-cover.webp','Flagellation · Incinerate Disintegrate · Teddy Möller på gitarr och sång','https://metal-temple.com/review/flagellation-incinerate-disintegrate/','Metal Temple'],
      ['https://upload.wikimedia.org/wikipedia/en/thumb/e/eb/Wuthering_Heights_Salt.png/500px-Wuthering_Heights_Salt.png','Wuthering Heights · Salt · Teddy Möller på bas, gitarr, kör och engineering/mix','https://www.metal-archives.com/albums/Wuthering_Heights/Salt/261309','Wuthering Heights / Metal Archives'],
      ['https://electricvinylrecords.com/4444-large_default/one-hour-hell-voidwalker-2-lp-double-green-vinyl-limited-edition-of-200-copies.jpg','One Hour Hell · Voidwalker · Teddy Möller på bas','https://www.metal-archives.com/albums/One_Hour_Hell/Voidwalker/789098','One Hour Hell / Metal Archives'],
      ['https://www.fwoshm.com/images/artists/1739998100_tradorefoto.png','Tradore · Uppsala 1980-tal · Teddy Möller på trummor','https://www.fwoshm.com/index/T/1587-tradore-swe','Swedish Hard And Heavy Encyclopedia'],
      ['https://www.fwoshm.com/images/artists/mpswedenuppsala.png','Mellow Poetry · Uppsala · Teddy Möller på trummor','https://www.fwoshm.com/index/M/1647-mellow-poetry-swe','Swedish Hard And Heavy Encyclopedia']
    ],
    'tina-moller': [
      ['https://www.fwoshm.com/images/artists/1739998100_tradorefoto.png','Tradore · Tina Möller på sång','https://www.fwoshm.com/index/T/1587-tradore-swe','Swedish Hard And Heavy Encyclopedia'],
      ['https://images.zoogletools.com/s%3Abzglfiles/u/367807/55e459a70356e2fa6a44e2dedba5e176b606505c/original/hexed-press-pis-1.jpg/%21%21/meta%3AeyJzcmNCdWNrZXQiOiJiemdsZmlsZXMifQ%3D%3D.jpg','HEXED · officiell pressbild · Tina Gunnarsson / Tina Möller på sång','https://hexed.se/biography','HEXED · officiell biografi']
    ],
    'eric-grandin': [
      ['https://www.fwoshm.com/images/artists/mpswedenuppsala.png','Mellow Poetry · Eric Grandin på bas','https://www.fwoshm.com/index/M/1647-mellow-poetry-swe','Swedish Hard And Heavy Encyclopedia']
    ],
    'fredrik-kjorling': [
      ['https://www.fwoshm.com/images/artists/mpswedenuppsala.png','Mellow Poetry · Fredrik Kjörling på gitarr','https://www.fwoshm.com/index/M/1647-mellow-poetry-swe','Swedish Hard And Heavy Encyclopedia']
    ],
    'jonas-hagg': [
      ['https://www.fwoshm.com/images/artists/mpswedenuppsala.png','Mellow Poetry · Jonas Hägg på keyboard','https://www.fwoshm.com/index/M/1647-mellow-poetry-swe','Swedish Hard And Heavy Encyclopedia']
    ],
    'bjorn-holmquist': [
      ['https://www.fwoshm.com/images/artists/mpswedenuppsala.png','Mellow Poetry · Björn Holmquist på sång','https://www.fwoshm.com/index/M/1647-mellow-poetry-swe','Swedish Hard And Heavy Encyclopedia']
    ],
    'michael-hahne': [
      ['https://www.fwoshm.com/images/artists/1739998100_tradorefoto.png','Tradore · Michael Hahne på gitarr','https://www.fwoshm.com/index/T/1587-tradore-swe','Swedish Hard And Heavy Encyclopedia']
    ],
    'stefan-fagerlund': [
      ['https://www.fwoshm.com/images/artists/1739998100_tradorefoto.png','Tradore · Stefan Fagerlund på gitarr','https://www.fwoshm.com/index/T/1587-tradore-swe','Swedish Hard And Heavy Encyclopedia']
    ],
    'patrik-nilsson': [
      ['https://www.fwoshm.com/images/artists/1739998100_tradorefoto.png','Tradore · Patrik Nilsson på bas','https://www.fwoshm.com/index/T/1587-tradore-swe','Swedish Hard And Heavy Encyclopedia']
    ],
    'marten-korkman': [
      ['https://www.mattinorlin.com/en/Skromta_files/shapeimage_3.png','Skrömta · Mårten Korkmans folkrockgren','https://www.mattinorlin.com/en/Skromta.html','Matti Norlin / Skrömta']
    ],
    'peter-druck': [
      ['https://metal-temple.com/wp-content/uploads/2023/10/Stallion-Four-Rough-Times-album-cover.webp','Stallion Four · Rough Times · Peter Druck på gitarr','https://metal-temple.com/review/stallion-four-rough-times/','Metal Temple']
    ],
    'gustav-ljung': [
      ['https://metal-temple.com/wp-content/uploads/2023/10/Stallion-Four-Rough-Times-album-cover.webp','Stallion Four · Rough Times · Gustav Ljung på bas','https://metal-temple.com/review/stallion-four-rough-times/','Metal Temple']
    ],
    'bjorn-fors': [
      ['https://metal-temple.com/wp-content/uploads/2023/10/Stallion-Four-Rough-Times-album-cover.webp','Stallion Four · Rough Times · Björn Fors på sång','https://metal-temple.com/review/stallion-four-rough-times/','Metal Temple']
    ],
    'markus-berg': [
      ['https://metal-temple.com/wp-content/uploads/2023/10/Stallion-Four-Rough-Times-album-cover.webp','Stallion Four · Rough Times · Markus Berg på gitarr','https://metal-temple.com/review/stallion-four-rough-times/','Metal Temple']
    ],
    'markus-miljand': [
      ['https://metal-temple.com/wp-content/uploads/2023/10/Stallion-Four-Rough-Times-album-cover.webp','Stallion Four · Rough Times · Markus Miljand på trummor','https://metal-temple.com/review/stallion-four-rough-times/','Metal Temple']
    ]
  };

  const RELEASE_MEDIA = {
    'twilight|rock-you':'assets/archive-media/releases/rock-you.png',
    'equinox|kidkkus':'assets/archive-media/releases/kidkkus.png',
    'equinox|zzzzzzyzzzzzz':'assets/archive-media/releases/zzzzzzyzzzzzz.png',
    'desecrate|we-only-make-jokes-we-made-you':'assets/archive-media/releases/we-only-make-jokes-we-made-you.png',
    'desecrate|arranger-of-disorder':'assets/archive-media/releases/arranger-of-disorder.png',
    'desecrate|lonely-disgrace':'assets/archive-media/releases/lonely-disgrace.png',
    'desecrate|second-death':'assets/archive-media/releases/second-death.png',
    'develop|fret':'assets/archive-media/releases/fret.png',
    'xtortex|twisted':'assets/archive-media/releases/twisted.png',
    'big-november|mirrors-do-the-talkin':'assets/archive-media/releases/mirrors-do-the-talkin.png',
    'big-november|nyby-fritidsgard':'assets/archive-media/releases/mirrors-do-the-talkin.png',
    'john-swahn-s-big-november|mirrors-do-the-talkin':'assets/archive-media/releases/mirrors-do-the-talkin.png',
    'john-swahn-s-big-november|nyby-fritidsgard':'assets/archive-media/releases/mirrors-do-the-talkin.png',
    'big-november|wonders-of-devotion-i-ii':'assets/archive-media/releases/wonders-of-devotion-i-ii.png',
    'john-swahn-s-big-november|wonders-of-devotion-i-ii':'assets/archive-media/releases/wonders-of-devotion-i-ii.png',
    'almost-human|the-sweet-revenge-of-mitzi-dupree':'assets/archive-media/releases/the-sweet-revenge-of-mitzi-dupree.gif',
    'almost-human|the-playground':'assets/archive-media/releases/the-playground.gif',
    'almost-human|green-all-over':'assets/archive-media/releases/green-all-over.gif',
    'almost-human|eaten-by-the-machine':'assets/archive-media/releases/eaten-by-the-machine.gif',
    'almost-human|left-overs':'assets/archive-media/releases/left-overs.png',
    'the-unkinds|almost-human':'assets/archive-media/releases/the-unkinds-almost-human.jpg',
    'the-unkinds|live-at-fellini-2003':'assets/archive-media/releases/live-at-fellini-uppsala-02-20.gif',
    'treebeard|the-eldest':'assets/archive-media/releases/the-eldest.jpg',
    'treebeard|no-padre-yes-padre':'assets/archive-media/releases/no-padre-yes-padre.gif',
    'treebeard|anguish-on-parade':'assets/archive-media/releases/anguish-on-parade.gif',
    'treebeard|not-for-sale':'assets/archive-media/releases/not-for-sale.gif',
    'treebeard|may-contain-small-bones':'assets/archive-media/releases/may-contain-small-bones.gif',
    'treebeard|admiration':'assets/archive-media/releases/admiration.jpg',
    'treebeard|bulletin-board':'assets/archive-media/releases/bulletin-board.gif',
    'treebeard|don-t-judge-an-album-by-its-cover':'assets/archive-media/releases/dont-judge-an-album-by-its-cover.png',
    'treebeard|best-of-2010':'assets/archive-media/releases/best-of-2010.png',
    'treebeard|vii':'assets/archive-media/releases/vii.jpg',
    'aphophis|principle-of-evil':'assets/archive-media/releases/principle-of-evil.gif',
    'aphophis|principle-of-evil-bonus-trax':'assets/archive-media/releases/principle-of-evil.gif',
    'aphophis|the-books-of-overthrowing-apep':'assets/archive-media/releases/the-books-of-overthrowing-apep.gif',
    'aphophis|sarcophagus':'assets/archive-media/releases/sarcophagus.jpg',
    'aphophis|hieroglyphs':'assets/archive-media/releases/hieroglyphs.jpg',
    'aphophis|symphony-for-the-devil':'assets/archive-media/releases/symphony-for-the-devil.jpg',
    'aphophis|the-spherical-waltz':'assets/archive-media/releases/the-spherical-waltz.jpg',
    'aphophis|exit-space-left':'assets/archive-media/releases/exit-space-left.jpg',
    'aphophis|exit-space-leftovers':'assets/archive-media/releases/exit-space-leftovers.jpg',
    'aphophis|through-the-hourglass':'assets/archive-media/releases/through-the-hourglass.jpg',
    'aphophis|dynasties':'assets/archive-media/releases/dynasties.jpg',
    'aphophis|the-aphophis-universe-phase-one':'assets/archive-media/releases/the-aphophis-universe-phase-one.jpg',
    'aphophis|the-aphophis-universe-phase-two':'assets/archive-media/releases/the-aphophis-universe-phase-two.jpg',
    'aphophis|chronophobia':'assets/archive-media/releases/chronophobia.jpg',
    'loch-vostok|dark-logic':'https://f4.bcbits.com/img/a3613833612_10.jpg',
    'loch-vostok|destruction-time-again':'https://f4.bcbits.com/img/a3397032421_10.jpg',
    'loch-vostok|reveal-no-secrets':'https://f4.bcbits.com/img/a3386423578_10.jpg',
    'loch-vostok|v-the-doctrine-decoded':'https://f4.bcbits.com/img/a3841962841_10.jpg',
    'loch-vostok|strife':'https://f4.bcbits.com/img/a0751177761_10.jpg',
    'loch-vostok|opus-ferox-the-great-escape':'https://f4.bcbits.com/img/0035597054_10.jpg',
    'loch-vostok|opus-ferox-ii-mark-of-the-beast':'https://f4.bcbits.com/img/a0034220659_16.jpg',
    'stallion-four|rough-times|2012':'https://metal-temple.com/wp-content/uploads/2023/10/Stallion-Four-Rough-Times-album-cover.webp',
    'hexed|netherworld':'https://f4.bcbits.com/img/a0128858293_10.jpg',
    'hexed|pagans-rising':'https://f4.bcbits.com/img/a0742732570_10.jpg',
    'anima-morte|face-the-sea-of-darkness':'https://f4.bcbits.com/img/a3943680144_10.jpg',
    'anima-morte|the-nightmare-becomes-reality':'https://is1-ssl.mzstatic.com/image/thumb/Music126/v4/29/3a/c8/293ac827-51ff-0428-8bfa-f2d2c170c6e1/artwork.jpg/600x600bf-60.jpg',
    'anima-morte|upon-darkened-stains':'https://f4.bcbits.com/img/a0700897435_16.jpg',
    'anima-morte|serpents-in-the-fields-of-sleep':'https://f4.bcbits.com/img/a3325705352_10.jpg',
    'gauntlet-rule|the-plague-court':'https://f4.bcbits.com/img/a0283925770_16.jpg',
    'f-k-u|metal-moshing-mad':'https://www.moshoholics.com/img/releases/metal-moshing-mad.jpg',
    'the-hidden|fearful-symmetry':'https://f4.bcbits.com/img/a1140447514_10.jpg',
    'wuthering-heights|the-shadow-cabinet':'https://i.scdn.co/image/ab67616d0000b2735250aa72f96efb7d4ece5664',
    'wuthering-heights|salt':'https://upload.wikimedia.org/wikipedia/en/thumb/e/eb/Wuthering_Heights_Salt.png/500px-Wuthering_Heights_Salt.png',
    'one-hour-hell|voidwalker':'https://electricvinylrecords.com/4444-large_default/one-hour-hell-voidwalker-2-lp-double-green-vinyl-limited-edition-of-200-copies.jpg',
    'flagellation|incinerate-disintegrate':'https://metal-temple.com/wp-content/uploads/2023/10/Flagellation-Incinerate-Disintegrate-album-cover.webp'
  };


  const BAND_GALLERY = {
    'haerdsmaelta':[
      ['assets/haerdsmaelta/press-2026.svg','Haerdsmaelta · pressbild publicerad av ICEA, juni 2026','https://icea.se/blogs/news/haerdsmaelta-unleash-new-single-enjoy-the-feast-first-taste-of-upcoming-album-haerdrock-released-june-12th-via-icons-creating-evil-art','Icons Creating Evil Art'],
      ['assets/haerdsmaelta/photo-2026.svg','Haerdsmaelta · foto: Simon Wettervik · publicerad augusti 2026','https://www.rockbladet.se/2026/08/haerdsmaelta-omfamnar-artificial-ignorance-pa-nya-singeln/','Rockbladet / Simon Wettervik']
    ],
    'love': [
      ['assets/archive-media/gallery/love/love-band-photo.jpg','L.O.V.E. · bandfoto']
    ],
    'don-quixote': [
      ['assets/archive-media/gallery/don-quixote/don-quixote-band-photo.jpg','Don Quixote · bandfoto']
    ],
    'almost-human': [
      ['assets/archive-media/gallery/almost-human/almost-human-band-photo.gif','Almost Human · bandfoto']
    ],
    'desecrate': [
      ['assets/archive-media/gallery/desecrate/1988-band-photo-collage.png','Desecrate · bandbilder 1988'],
      ['assets/archive-media/gallery/desecrate/storvreta-show-flyer.png','Desecrate · flyer från Storvreta'],
      ['assets/archive-media/gallery/desecrate/press-fanzine-interview.png','Desecrate · fanzineintervju'],
      ['assets/archive-media/gallery/desecrate/1988-we-only-make-jokes-review.png','Desecrate · recension'],
      ['assets/archive-media/gallery/desecrate/archive-live-portrait.png','Desecrate · livebild ur arkivet']
    ],
    'equinox': [
      ['assets/archive-media/gallery/equinox/1988-zzzzzz-full-front.png','Equinox · Zzzzzzyzzzzzz · full front'],
      ['assets/archive-media/gallery/equinox/1988-zzzzzz-inside.png','Equinox · Zzzzzzyzzzzzz · insida'],
      ['assets/archive-media/gallery/equinox/1988-zzzzzz-cassette-side-a.png','Equinox · kassett sida A'],
      ['assets/archive-media/gallery/equinox/1988-zzzzzz-cassette-side-b.png','Equinox · kassett sida B']
    ],
    'big-november': [
      ['assets/archive-media/gallery/big-november/1991-nyby-fritidsgard-front.png','Big November · Nyby Fritidsgård · framsida'],
      ['assets/archive-media/gallery/big-november/1991-nyby-fritidsgard-back.png','Big November · Nyby Fritidsgård · baksida'],
      ['assets/archive-media/gallery/big-november/1991-wonders-of-devotion-front.png','Big November · Wonders Of Devotion · framsida'],
      ['assets/archive-media/gallery/big-november/1991-wonders-of-devotion-back.png','Big November · Wonders Of Devotion · baksida']
    ],
    'john-swahn-s-big-november': [
      ['assets/archive-media/gallery/big-november/1991-nyby-fritidsgard-front.png','Big November · Nyby Fritidsgård · framsida'],
      ['assets/archive-media/gallery/big-november/1991-nyby-fritidsgard-back.png','Big November · Nyby Fritidsgård · baksida'],
      ['assets/archive-media/gallery/big-november/1991-wonders-of-devotion-front.png','Big November · Wonders Of Devotion · framsida'],
      ['assets/archive-media/gallery/big-november/1991-wonders-of-devotion-back.png','Big November · Wonders Of Devotion · baksida']
    ],
    'the-unkinds': [
      ['assets/archive-media/gallery/the-unkinds/2003-almost-human-front.jpg','The Unkinds · Almost Human · framsida'],
      ['assets/archive-media/gallery/the-unkinds/2003-almost-human-spread.jpg','The Unkinds · Almost Human · spread'],
      ['assets/archive-media/gallery/the-unkinds/2003-live-at-fellini-front.gif','The Unkinds · Live at Fellini · framsida'],
      ['assets/archive-media/gallery/the-unkinds/2003-live-at-fellini-back.gif','The Unkinds · Live at Fellini · baksida']
    ],
    'treebeard': [
      ['assets/archive-media/gallery/treebeard/treebeard-2004-header.jpg','Treebeard · arkivbild 2004'],
      ['assets/archive-media/gallery/treebeard/additional-cover-creature.jpg','Treebeard · alternativt omslagsmaterial'],
      ['assets/archive-media/gallery/treebeard/additional-cover-autumn-tree.jpg','Treebeard · alternativt omslagsmaterial'],
      ['assets/archive-media/gallery/treebeard/additional-cover-kali.gif','Treebeard · alternativt omslagsmaterial']
    ],
    'aphophis': [
      ['assets/archive-media/gallery/aphophis/2026-chronophobia-full-spread.jpg','Aphophis · Chronophobia · full spread'],
      ['assets/archive-media/gallery/aphophis/2026-chronophobia-inner.jpg','Aphophis · Chronophobia · inner'],
      ['assets/archive-media/gallery/aphophis/2024-exit-space-left-inside.jpg','Aphophis · Exit Space Left · insida'],
      ['assets/archive-media/gallery/aphophis/2024-through-the-hourglass-inside.jpg','Aphophis · Through The Hourglass · insida']
    ],
    'loch-vostok': [
      ['https://mhf-mag.com/wp-content/uploads/2021/09/loch_vostok_1_primary-1024x576.jpg','Loch Vostok · promo 2021 · Niklas Kupper, Teddy Möller, Jonas Radehorn, Patrik Janson, Lawrence Dinamarca','https://mhf-mag.com/i-formed-the-band-of-my-dreams-interview-with-loch-vostok/','Metalheads Forever'],
      ['https://mhf-mag.com/wp-content/uploads/2021/09/loch_vostok_3-683x1024.jpg','Loch Vostok · promo 2021','https://mhf-mag.com/i-formed-the-band-of-my-dreams-interview-with-loch-vostok/','Metalheads Forever'],
      ['https://mhf-mag.com/wp-content/uploads/2021/09/loch_vostok_2-1024x663.jpg','Loch Vostok · promo 2021','https://mhf-mag.com/i-formed-the-band-of-my-dreams-interview-with-loch-vostok/','Metalheads Forever']
    ],
    'tradore': [
      ['https://www.fwoshm.com/images/artists/1739998100_tradorefoto.png','Tradore · Uppsala · bandfoto','https://www.fwoshm.com/index/T/1587-tradore-swe','Swedish Hard And Heavy Encyclopedia'],
      ['https://www.metal-archives.com/images/6/8/6/7/68676_photo.jpg','Tradore · bandfoto från Metal Archives','https://www.metal-archives.com/bands/Tradore/68676','Metal Archives'],
      ['https://www.fwoshm.com/images/artists/1739998159_tradorelogga.png','Tradore · logotyp','https://www.fwoshm.com/index/T/1587-tradore-swe','Swedish Hard And Heavy Encyclopedia']
    ],
    'mellow-poetry': [
      ['https://www.fwoshm.com/images/artists/mpswedenuppsala.png','Mellow Poetry · Uppsala · bandfoto','https://www.fwoshm.com/index/M/1647-mellow-poetry-swe','Swedish Hard And Heavy Encyclopedia'],
      ['https://www.metal-archives.com/images/3/5/4/0/3540276885_photo.jpg','Mellow Poetry · bandfoto från Metal Archives','https://www.metal-archives.com/bands/Mellow_Poetry/3540276885','Metal Archives']
    ],
    'skromta': [
      ['https://www.mattinorlin.com/en/Skromta_files/shapeimage_3.png','Skrömta · bild från bandets officiella arkivsida','https://www.mattinorlin.com/en/Skromta.html','Matti Norlin / Skrömta']
    ],
    'hexed': [
      ['https://images.zoogletools.com/s%3Abzglfiles/u/367807/55e459a70356e2fa6a44e2dedba5e176b606505c/original/hexed-press-pis-1.jpg/%21%21/meta%3AeyJzcmNCdWNrZXQiOiJiemdsZmlsZXMifQ%3D%3D.jpg','HEXED · officiell pressbild','https://hexed.se/biography','HEXED · officiell biografi']
    ],
    'anima-morte': [
      ['https://www.earsplitcompound.com/site/wp-content/uploads/2022/08/ANIMA-MORTE-February-2022-by-Martin-Gustafsson-scaled.jpg','Anima Morte · pressbild 2022 · foto Martin Gustafsson','https://www.earsplitcompound.com/anima-morte-swedish-cinematic-instrumental-prog-outfit-to-release-serpents-in-the-fields-of-sleep-lp-via-cadabra-records-the-sleeping-shaman-premieres-blood-of-the-iconoclast-video/','EarSplit Compound'],
      ['https://is1-ssl.mzstatic.com/image/thumb/Music126/v4/29/3a/c8/293ac827-51ff-0428-8bfa-f2d2c170c6e1/artwork.jpg/600x600bf-60.jpg','Anima Morte · The Nightmare Becomes Reality · 2011','https://animamorte.bandcamp.com/album/the-nightmare-becomes-reality','Anima Morte / Bandcamp'],
      ['https://f4.bcbits.com/img/a0700897435_16.jpg','Anima Morte · Upon Darkened Stains · 2014','https://animamorte.bandcamp.com/album/upon-darkened-stains','Anima Morte / Bandcamp'],
      ['https://f4.bcbits.com/img/a3325705352_10.jpg','Anima Morte · Serpents in the Fields of Sleep · 2022','https://animamorte.bandcamp.com/album/serpents-in-the-fields-of-sleep','Anima Morte / Bandcamp']
    ],
    'gauntlet-rule': [
      ['https://d2x4qakry0y44a.cloudfront.net/wp-content/uploads/2021/06/18091910/GAUNTLET-RULE.jpg','Gauntlet Rule · Rogga Johansson, Peter Svensson och Teddy Möller','https://tntradiorock.com/rogga-johansson-peter-svensson-y-teddy-moller-unen-fuerzas-en-gauntlet-rule-banda-de-heavy-metal/','TNT Radio Rock'],
      ['https://f4.bcbits.com/img/a0283925770_16.jpg','Gauntlet Rule · The Plague Court · 2022','https://gauntletrulesweden.bandcamp.com/album/the-plague-court','Gauntlet Rule / Bandcamp']
    ],
    'f-k-u': [
      ['https://i.scdn.co/image/ab6761610000e5eb20e6daa5877918a60c401aa0','F.K.Ü. · bandbild','https://open.spotify.com/artist/5h0HlqYN5TvocKVL1NSJ80','Spotify'],
      ['https://www.moshoholics.com/img/banners/tour-2024-xs.jpg','F.K.Ü. · live 2024','https://www.moshoholics.com/tour.php','F.K.Ü. · officiell sida'],
      ['https://www.moshoholics.com/img/releases/metal-moshing-mad.jpg','F.K.Ü. · Metal Moshing Mad · 1999','https://www.moshoholics.com/releases.php','F.K.Ü. · officiell diskografi']
    ],
    'the-hidden': [
      ['https://f4.bcbits.com/img/a1140447514_10.jpg','The Hidden · Fearful Symmetry · 2014','https://tribunalrecords.bandcamp.com/album/fearful-symmetry-2','Tribunal / Divebomb Records']
    ],
    'stallion-four': [
      ['https://metal-temple.com/wp-content/uploads/2023/10/Stallion-Four-Rough-Times-album-cover.webp','Stallion Four · Rough Times · albumomslag 2012','https://metal-temple.com/review/stallion-four-rough-times/','Metal Temple'],
    ],
    'wuthering-heights': [
      ['https://i.scdn.co/image/ab67616d0000b2735250aa72f96efb7d4ece5664','Wuthering Heights · The Shadow Cabinet · 2006','https://open.spotify.com/album/7pCdMyoHEukSMz0KcCk65v','Spotify'],
      ['https://upload.wikimedia.org/wikipedia/en/thumb/e/eb/Wuthering_Heights_Salt.png/500px-Wuthering_Heights_Salt.png','Wuthering Heights · Salt · 2010','https://www.metal-archives.com/albums/Wuthering_Heights/Salt/261309','Metal Archives']
    ],
    'one-hour-hell': [
      ['https://electricvinylrecords.com/4444-large_default/one-hour-hell-voidwalker-2-lp-double-green-vinyl-limited-edition-of-200-copies.jpg','One Hour Hell · Voidwalker · 2019','https://www.metal-archives.com/albums/One_Hour_Hell/Voidwalker/789098','Metal Archives']
    ],
    'flagellation': [
      ['https://metal-temple.com/wp-content/uploads/2023/10/Flagellation-Incinerate-Disintegrate-album-cover.webp','Flagellation · Incinerate Disintegrate · 2007','https://metal-temple.com/review/flagellation-incinerate-disintegrate/','Metal Temple']
    ],
    'xtortex': [
      ['assets/archive-media/gallery/xtortex/1990-twisted-full-inlay.png','Xtortex · Twisted · full inlay']
    ],
    'develop': [
      ['assets/archive-media/gallery/develop/1990-fret-back.png','Develop · Fret · baksida']
    ]
  };

  const RELEASE_GALLERY = {
    'loch-vostok|opus-ferox-the-great-escape': [
      ['https://f4.bcbits.com/img/0035597054_10.jpg','Opus Ferox – The Great Escape · 2021','https://lochvostok.bandcamp.com/album/opus-ferox-the-great-escape','Loch Vostok / Bandcamp']
    ],
    'stallion-four|rough-times|2012': [
      ['https://metal-temple.com/wp-content/uploads/2023/10/Stallion-Four-Rough-Times-album-cover.webp','Stallion Four · Rough Times · album 2012','https://metal-temple.com/review/stallion-four-rough-times/','Metal Temple']
    ],
    'gauntlet-rule|the-plague-court': [
      ['https://f4.bcbits.com/img/a0283925770_16.jpg','The Plague Court · officiellt Bandcamp-omslag','https://gauntletrulesweden.bandcamp.com/album/the-plague-court','Gauntlet Rule / Bandcamp']
    ],
    'f-k-u|metal-moshing-mad': [
      ['https://www.moshoholics.com/img/releases/metal-moshing-mad.jpg','Metal Moshing Mad · 1999','https://www.moshoholics.com/releases.php','F.K.Ü. · officiell diskografi']
    ],
    'the-hidden|fearful-symmetry': [
      ['https://f4.bcbits.com/img/a1140447514_10.jpg','Fearful Symmetry · 2014','https://tribunalrecords.bandcamp.com/album/fearful-symmetry-2','Tribunal / Divebomb Records']
    ],
    'wuthering-heights|the-shadow-cabinet': [
      ['https://i.scdn.co/image/ab67616d0000b2735250aa72f96efb7d4ece5664','The Shadow Cabinet · 2006','https://open.spotify.com/album/7pCdMyoHEukSMz0KcCk65v','Spotify']
    ],
    'wuthering-heights|salt': [
      ['https://upload.wikimedia.org/wikipedia/en/thumb/e/eb/Wuthering_Heights_Salt.png/500px-Wuthering_Heights_Salt.png','Salt · 2010','https://www.metal-archives.com/albums/Wuthering_Heights/Salt/261309','Metal Archives']
    ],
    'one-hour-hell|voidwalker': [
      ['https://electricvinylrecords.com/4444-large_default/one-hour-hell-voidwalker-2-lp-double-green-vinyl-limited-edition-of-200-copies.jpg','Voidwalker · 2019','https://www.metal-archives.com/albums/One_Hour_Hell/Voidwalker/789098','Metal Archives']
    ],
    'flagellation|incinerate-disintegrate': [
      ['https://metal-temple.com/wp-content/uploads/2023/10/Flagellation-Incinerate-Disintegrate-album-cover.webp','Incinerate Disintegrate · 2007','https://metal-temple.com/review/flagellation-incinerate-disintegrate/','Metal Temple']
    ],
    'anima-morte|the-nightmare-becomes-reality': [
      ['https://is1-ssl.mzstatic.com/image/thumb/Music126/v4/29/3a/c8/293ac827-51ff-0428-8bfa-f2d2c170c6e1/artwork.jpg/600x600bf-60.jpg','The Nightmare Becomes Reality · 2011','https://animamorte.bandcamp.com/album/the-nightmare-becomes-reality','Anima Morte / Bandcamp']
    ],
    'anima-morte|upon-darkened-stains': [
      ['https://f4.bcbits.com/img/a0700897435_16.jpg','Upon Darkened Stains · 2014','https://animamorte.bandcamp.com/album/upon-darkened-stains','Anima Morte / Bandcamp']
    ],
    'anima-morte|serpents-in-the-fields-of-sleep': [
      ['https://f4.bcbits.com/img/a3325705352_10.jpg','Serpents in the Fields of Sleep · 2022','https://animamorte.bandcamp.com/album/serpents-in-the-fields-of-sleep','Anima Morte / Bandcamp']
    ],
    'hexed|netherworld': [
      ['https://f4.bcbits.com/img/a0128858293_10.jpg','Netherworld · officiellt omslag','https://hexedmetal.bandcamp.com/album/netherworld','HEXED / Bandcamp']
    ],
    'hexed|pagans-rising': [
      ['https://f4.bcbits.com/img/a0742732570_10.jpg','Pagans Rising · officiellt omslag','https://hexedmetal.bandcamp.com/album/pagans-rising','HEXED / Bandcamp']
    ],
    'anima-morte|face-the-sea-of-darkness': [
      ['https://f4.bcbits.com/img/a3943680144_10.jpg','Face The Sea Of Darkness · officiellt omslag','https://animamorte.bandcamp.com/album/face-the-sea-of-darkness','Anima Morte / Bandcamp']
    ],
    'loch-vostok|dark-logic': [
      ['https://f4.bcbits.com/img/a3613833612_10.jpg','Dark Logic · officiellt Bandcamp-omslag','https://lochvostok.bandcamp.com/album/dark-logic','Loch Vostok / Bandcamp']
    ],
    'loch-vostok|destruction-time-again': [
      ['https://f4.bcbits.com/img/a3397032421_10.jpg','Destruction Time Again! · officiellt Bandcamp-omslag','https://lochvostok.bandcamp.com/album/destruction-time-again','Loch Vostok / Bandcamp']
    ],
    'loch-vostok|reveal-no-secrets': [
      ['https://f4.bcbits.com/img/a3386423578_10.jpg','Reveal No Secrets · officiellt Bandcamp-omslag','https://lochvostok.bandcamp.com/album/reveal-no-secrets','Loch Vostok / Bandcamp']
    ],
    'loch-vostok|v-the-doctrine-decoded': [
      ['https://f4.bcbits.com/img/a3841962841_10.jpg','V – The Doctrine Decoded · officiellt Bandcamp-omslag','https://lochvostok.bandcamp.com/album/v-the-doctrine-decoded','Loch Vostok / Bandcamp']
    ],
    'loch-vostok|strife': [
      ['https://f4.bcbits.com/img/a0751177761_10.jpg','Strife · officiellt Bandcamp-omslag','https://lochvostok.bandcamp.com/album/strife','Loch Vostok / Bandcamp']
    ],
    'loch-vostok|opus-ferox-ii-mark-of-the-beast': [
      ['https://f4.bcbits.com/img/a0034220659_16.jpg','Opus Ferox II – Mark of the Beast · omslag','https://lochvostok.bandcamp.com/album/opus-ferox-ii-mark-of-the-beast','Loch Vostok / Bandcamp']
    ],
    'equinox|kidkkus': [
      ['assets/archive-media/gallery/equinox/1987-kidkkus-back.gif','Kidkkus! · baksida']
    ],
    'equinox|zzzzzzyzzzzzz': [
      ['assets/archive-media/gallery/equinox/1988-zzzzzz-full-front.png','Zzzzzzyzzzzzz · full front'],
      ['assets/archive-media/gallery/equinox/1988-zzzzzz-inside.png','Zzzzzzyzzzzzz · insida'],
      ['assets/archive-media/gallery/equinox/1988-zzzzzz-inlay-credits.png','Zzzzzzyzzzzzz · credits'],
      ['assets/archive-media/gallery/equinox/1988-zzzzzz-inlay-tracklist.png','Zzzzzzyzzzzzz · låtlista'],
      ['assets/archive-media/gallery/equinox/1988-zzzzzz-cassette-side-a.png','Zzzzzzyzzzzzz · kassett sida A'],
      ['assets/archive-media/gallery/equinox/1988-zzzzzz-cassette-side-b.png','Zzzzzzyzzzzzz · kassett sida B']
    ],
    'desecrate|we-only-make-jokes-we-made-you': [
      ['assets/archive-media/gallery/desecrate/1988-we-only-make-jokes-cassette.png','We Only Make Jokes... We Made You! · kassett'],
      ['assets/archive-media/gallery/desecrate/1988-we-only-make-jokes-review.png','Samtida recension']
    ],
    'desecrate|arranger-of-disorder': [
      ['assets/archive-media/gallery/desecrate/1989-arranger-of-disorder-cassette.png','Arranger of Disorder · kassett'],
      ['assets/archive-media/gallery/desecrate/1989-arranger-of-disorder-inlay.png','Arranger of Disorder · inlay'],
      ['assets/archive-media/gallery/desecrate/1989-arranger-of-disorder-full-inlay.png','Arranger of Disorder · full inlay']
    ],
    'develop|fret': [
      ['assets/archive-media/gallery/develop/1990-fret-back.png','Fret · baksida']
    ],
    'xtortex|twisted': [
      ['assets/archive-media/gallery/xtortex/1990-twisted-full-inlay.png','Twisted · full inlay']
    ],
    'big-november|nyby-fritidsgard': [
      ['assets/archive-media/gallery/big-november/1991-nyby-fritidsgard-front.png','Nyby Fritidsgård · framsida'],
      ['assets/archive-media/gallery/big-november/1991-nyby-fritidsgard-back.png','Nyby Fritidsgård · baksida']
    ],
    'john-swahn-s-big-november|nyby-fritidsgard': [
      ['assets/archive-media/gallery/big-november/1991-nyby-fritidsgard-front.png','Nyby Fritidsgård · framsida'],
      ['assets/archive-media/gallery/big-november/1991-nyby-fritidsgard-back.png','Nyby Fritidsgård · baksida']
    ],
    'big-november|wonders-of-devotion-i-ii': [
      ['assets/archive-media/gallery/big-november/1991-wonders-of-devotion-front.png','Wonders Of Devotion I & II · framsida'],
      ['assets/archive-media/gallery/big-november/1991-wonders-of-devotion-back.png','Wonders Of Devotion I & II · baksida']
    ],
    'john-swahn-s-big-november|wonders-of-devotion-i-ii': [
      ['assets/archive-media/gallery/big-november/1991-wonders-of-devotion-front.png','Wonders Of Devotion I & II · framsida'],
      ['assets/archive-media/gallery/big-november/1991-wonders-of-devotion-back.png','Wonders Of Devotion I & II · baksida']
    ],
    'the-unkinds|almost-human': [
      ['assets/archive-media/gallery/the-unkinds/2003-almost-human-front.jpg','Almost Human · framsida'],
      ['assets/archive-media/gallery/the-unkinds/2003-almost-human-spread.jpg','Almost Human · spread']
    ],
    'the-unkinds|live-at-fellini-2003': [
      ['assets/archive-media/gallery/the-unkinds/2003-live-at-fellini-front.gif','Live at Fellini 2003 · framsida'],
      ['assets/archive-media/gallery/the-unkinds/2003-live-at-fellini-back.gif','Live at Fellini 2003 · baksida']
    ],
    'treebeard|admiration': [
      ['assets/archive-media/gallery/treebeard/2008-admiration-inside.gif','Admiration · insida'],
      ['assets/archive-media/gallery/treebeard/2008-admiration-back.gif','Admiration · baksida']
    ],
    'treebeard|bulletin-board': [
      ['assets/archive-media/gallery/treebeard/2008-bulletin-board-back.gif','Bulletin Board · baksida']
    ],
    'aphophis|principle-of-evil': [
      ['assets/archive-media/gallery/aphophis/2008-principle-of-evil-back.gif','Principle of Evil · baksida']
    ],
    'aphophis|sarcophagus': [
      ['assets/archive-media/gallery/aphophis/2010-sarcophagus-back.jpg','Sarcophagus · baksida']
    ],
    'aphophis|the-spherical-waltz': [
      ['assets/archive-media/gallery/aphophis/2016-the-spherical-waltz-back.jpg','The Spherical Waltz · baksida']
    ],
    'aphophis|exit-space-left': [
      ['assets/archive-media/gallery/aphophis/2024-exit-space-left-inside.jpg','Exit Space Left · insida'],
      ['assets/archive-media/gallery/aphophis/2024-exit-space-left-back.jpg','Exit Space Left · baksida']
    ],
    'aphophis|through-the-hourglass': [
      ['assets/archive-media/gallery/aphophis/2024-through-the-hourglass-inside.jpg','Through The Hourglass · insida'],
      ['assets/archive-media/gallery/aphophis/2024-through-the-hourglass-back.jpg','Through The Hourglass · baksida']
    ],
    'aphophis|chronophobia': [
      ['assets/archive-media/gallery/aphophis/2026-chronophobia-full-spread.jpg','Chronophobia · full spread'],
      ['assets/archive-media/gallery/aphophis/2026-chronophobia-inner.jpg','Chronophobia · inner'],
      ['assets/archive-media/gallery/aphophis/2026-chronophobia-back.jpg','Chronophobia · baksida']
    ]
  };

  const HOME_ARCHIVE_MEDIA = [
    ['assets/archive-media/gallery/desecrate/1988-band-photo-collage.png','Desecrate · 1988'],
    ['assets/archive-media/gallery/equinox/1988-zzzzzz-full-front.png','Equinox · 1988'],
    ['assets/archive-media/gallery/almost-human/almost-human-band-photo.gif','Almost Human'],
    ['assets/archive-media/gallery/the-unkinds/2003-almost-human-spread.jpg','The Unkinds · 2003'],
    ['assets/archive-media/gallery/big-november/1991-nyby-fritidsgard-front.png','Big November · 1991'],
    ['assets/archive-media/gallery/aphophis/2026-chronophobia-full-spread.jpg','Aphophis · 2026'],
    ['https://d2x4qakry0y44a.cloudfront.net/wp-content/uploads/2021/06/18091910/GAUNTLET-RULE.jpg','Gauntlet Rule · Teddy Möller-grenen','https://tntradiorock.com/rogga-johansson-peter-svensson-y-teddy-moller-unen-fuerzas-en-gauntlet-rule-banda-de-heavy-metal/','TNT Radio Rock'],
    ['https://i.scdn.co/image/ab6761610000e5eb20e6daa5877918a60c401aa0','F.K.Ü. · Uppsala thrash','https://www.moshoholics.com/band.php','F.K.Ü.'],
    ['https://f4.bcbits.com/img/a1140447514_10.jpg','The Hidden · Fearful Symmetry','https://tribunalrecords.bandcamp.com/album/fearful-symmetry-2','Tribunal / Divebomb Records'],
    ['https://metal-temple.com/wp-content/uploads/2023/10/Stallion-Four-Rough-Times-album-cover.webp','Stallion Four · Rough Times · 2012','https://metal-temple.com/review/stallion-four-rough-times/','Metal Temple'],
    ['https://images.zoogletools.com/s%3Abzglfiles/u/367807/55e459a70356e2fa6a44e2dedba5e176b606505c/original/hexed-press-pis-1.jpg/%21%21/meta%3AeyJzcmNCdWNrZXQiOiJiemdsZmlsZXMifQ%3D%3D.jpg','HEXED · officiell pressbild','https://hexed.se/biography','HEXED'],
    ['https://www.earsplitcompound.com/site/wp-content/uploads/2022/08/ANIMA-MORTE-February-2022-by-Martin-Gustafsson-scaled.jpg','Anima Morte · 2022','https://www.earsplitcompound.com/anima-morte-swedish-cinematic-instrumental-prog-outfit-to-release-serpents-in-the-fields-of-sleep-lp-via-cadabra-records-the-sleeping-shaman-premieres-blood-of-the-iconoclast-video/','EarSplit Compound'],
    ['https://www.fwoshm.com/images/artists/1739998100_tradorefoto.png','Tradore · Uppsala 1980-tal','https://www.fwoshm.com/index/T/1587-tradore-swe','Swedish Hard And Heavy Encyclopedia'],
    ['https://www.fwoshm.com/images/artists/mpswedenuppsala.png','Mellow Poetry · Uppsala 1990-tal','https://www.fwoshm.com/index/M/1647-mellow-poetry-swe','Swedish Hard And Heavy Encyclopedia']
  ];

  // Externa bilder visas endast när bandet/personen/utgåvan är säkert identifierad.
  // Källsidan visas alltid på detaljsidan så att bildens ursprung går att följa.
  const EXTERNAL_MEDIA_META = {
    'https://pbcdn1.podbean.com/imglogo/ep-logo/pbblog1333327/Teddy_Pic.jpg': {
      label:'Rockpodden · Teddy Möller, 2017',
      sourceUrl:'https://rockpodden.podbean.com/e/rockpodden-39-teddy-moller/'
    },
    'https://mhf-mag.com/wp-content/uploads/2021/09/loch_vostok_1_primary-1024x576.jpg': {
      label:'Metalheads Forever · Loch Vostok, 2021',
      sourceUrl:'https://mhf-mag.com/i-formed-the-band-of-my-dreams-interview-with-loch-vostok/'
    },
    'https://www.mattinorlin.com/en/Skromta_files/shapeimage_3.png': {
      label:'Matti Norlin / Skrömta · officiell bandsida',
      sourceUrl:'https://www.mattinorlin.com/en/Skromta.html'
    },
    'https://f4.bcbits.com/img/a0034220659_16.jpg': {
      label:'Loch Vostok / Bandcamp · officiellt omslag',
      sourceUrl:'https://lochvostok.bandcamp.com/album/opus-ferox-ii-mark-of-the-beast'
    },
    'https://images.zoogletools.com/s%3Abzglfiles/u/367807/55e459a70356e2fa6a44e2dedba5e176b606505c/original/hexed-press-pis-1.jpg/%21%21/meta%3AeyJzcmNCdWNrZXQiOiJiemdsZmlsZXMifQ%3D%3D.jpg': {
      label:'HEXED · officiell pressbild', sourceUrl:'https://hexed.se/biography'
    },
    'https://www.earsplitcompound.com/site/wp-content/uploads/2022/08/ANIMA-MORTE-February-2022-by-Martin-Gustafsson-scaled.jpg': {
      label:'Anima Morte · pressbild 2022 · foto Martin Gustafsson', sourceUrl:'https://www.earsplitcompound.com/anima-morte-swedish-cinematic-instrumental-prog-outfit-to-release-serpents-in-the-fields-of-sleep-lp-via-cadabra-records-the-sleeping-shaman-premieres-blood-of-the-iconoclast-video/'
    },
    'https://f4.bcbits.com/img/a0128858293_10.jpg': {label:'HEXED / Bandcamp · Netherworld',sourceUrl:'https://hexedmetal.bandcamp.com/album/netherworld'},
    'https://f4.bcbits.com/img/a0742732570_10.jpg': {label:'HEXED / Bandcamp · Pagans Rising',sourceUrl:'https://hexedmetal.bandcamp.com/album/pagans-rising'},
    'https://f4.bcbits.com/img/a3943680144_10.jpg': {label:'Anima Morte / Bandcamp · Face The Sea Of Darkness',sourceUrl:'https://animamorte.bandcamp.com/album/face-the-sea-of-darkness'},
    'https://f4.bcbits.com/img/a3613833612_10.jpg': {label:'Loch Vostok / Bandcamp · Dark Logic',sourceUrl:'https://lochvostok.bandcamp.com/album/dark-logic'},
    'https://f4.bcbits.com/img/a3397032421_10.jpg': {label:'Loch Vostok / Bandcamp · Destruction Time Again!',sourceUrl:'https://lochvostok.bandcamp.com/album/destruction-time-again'},
    'https://f4.bcbits.com/img/a3386423578_10.jpg': {label:'Loch Vostok / Bandcamp · Reveal No Secrets',sourceUrl:'https://lochvostok.bandcamp.com/album/reveal-no-secrets'},
    'https://f4.bcbits.com/img/a3841962841_10.jpg': {label:'Loch Vostok / Bandcamp · V – The Doctrine Decoded',sourceUrl:'https://lochvostok.bandcamp.com/album/v-the-doctrine-decoded'},
    'https://f4.bcbits.com/img/a0751177761_10.jpg': {label:'Loch Vostok / Bandcamp · Strife',sourceUrl:'https://lochvostok.bandcamp.com/album/strife'},
    'https://f4.bcbits.com/img/0035597054_10.jpg': {label:'Loch Vostok / Bandcamp · Opus Ferox – The Great Escape',sourceUrl:'https://lochvostok.bandcamp.com/album/opus-ferox-the-great-escape'},
    'https://metal-temple.com/wp-content/uploads/2023/10/Stallion-Four-Rough-Times-album-cover.webp': {label:'Metal Temple · Stallion Four – Rough Times',sourceUrl:'https://metal-temple.com/review/stallion-four-rough-times/'},
    'https://d2x4qakry0y44a.cloudfront.net/wp-content/uploads/2021/06/18091910/GAUNTLET-RULE.jpg': {label:'TNT Radio Rock · Gauntlet Rule',sourceUrl:'https://tntradiorock.com/rogga-johansson-peter-svensson-y-teddy-moller-unen-fuerzas-en-gauntlet-rule-banda-de-heavy-metal/'},
    'https://f4.bcbits.com/img/a0283925770_16.jpg': {label:'Gauntlet Rule / Bandcamp · The Plague Court',sourceUrl:'https://gauntletrulesweden.bandcamp.com/album/the-plague-court'},
    'https://i.scdn.co/image/ab6761610000e5eb20e6daa5877918a60c401aa0': {label:'F.K.Ü. · artistbild',sourceUrl:'https://www.moshoholics.com/band.php'},
    'https://www.moshoholics.com/img/banners/tour-2024-xs.jpg': {label:'F.K.Ü. · officiell sida · live 2024',sourceUrl:'https://www.moshoholics.com/tour.php'},
    'https://www.moshoholics.com/img/releases/metal-moshing-mad.jpg': {label:'F.K.Ü. · Metal Moshing Mad',sourceUrl:'https://www.moshoholics.com/releases.php'},
    'https://f4.bcbits.com/img/a1140447514_10.jpg': {label:'The Hidden / Tribunal + Divebomb Records · Fearful Symmetry',sourceUrl:'https://tribunalrecords.bandcamp.com/album/fearful-symmetry-2'},
    'https://is1-ssl.mzstatic.com/image/thumb/Music126/v4/29/3a/c8/293ac827-51ff-0428-8bfa-f2d2c170c6e1/artwork.jpg/600x600bf-60.jpg': {label:'Anima Morte · The Nightmare Becomes Reality',sourceUrl:'https://animamorte.bandcamp.com/album/the-nightmare-becomes-reality'},
    'https://f4.bcbits.com/img/a0700897435_16.jpg': {label:'Anima Morte / Bandcamp · Upon Darkened Stains',sourceUrl:'https://animamorte.bandcamp.com/album/upon-darkened-stains'},
    'https://f4.bcbits.com/img/a3325705352_10.jpg': {label:'Anima Morte · Serpents in the Fields of Sleep',sourceUrl:'https://animamorte.bandcamp.com/album/serpents-in-the-fields-of-sleep'},
    'https://www.fwoshm.com/images/artists/1739998100_tradorefoto.png': {label:'Swedish Hard And Heavy Encyclopedia · Tradore bandfoto',sourceUrl:'https://www.fwoshm.com/index/T/1587-tradore-swe'},
    'https://www.metal-archives.com/images/6/8/6/7/68676_photo.jpg': {label:'Metal Archives · Tradore bandfoto',sourceUrl:'https://www.metal-archives.com/bands/Tradore/68676'},
    'https://www.fwoshm.com/images/artists/1739998159_tradorelogga.png': {label:'Swedish Hard And Heavy Encyclopedia · Tradore logotyp',sourceUrl:'https://www.fwoshm.com/index/T/1587-tradore-swe'},
    'https://www.fwoshm.com/images/artists/mpswedenuppsala.png': {label:'Swedish Hard And Heavy Encyclopedia · Mellow Poetry bandfoto',sourceUrl:'https://www.fwoshm.com/index/M/1647-mellow-poetry-swe'},
    'https://www.metal-archives.com/images/3/5/4/0/3540276885_photo.jpg': {label:'Metal Archives · Mellow Poetry bandfoto',sourceUrl:'https://www.metal-archives.com/bands/Mellow_Poetry/3540276885'}
  };

  function slugify(value = '') {
    return String(value)
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .toLowerCase().replace(/&/g, ' och ')
      .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  }

  function bandPhoto(b) {
    if (!b) return null;
    const linkedPhotos = state.mediaLinks
      .filter(link => link.entity_type === 'band' && link.entity_id === b.id && link.relation === 'band_photo')
      .map(link => state.mediaItems.find(item => item.id === link.media_id))
      .filter(item => item?.media_type === 'photo' && typeof item.original_url === 'string' && /^https:\/\//i.test(item.original_url));
    return linkedPhotos[0] || null;
  }

  function bandMedia(b) {
    if (!b) return '';
    // Först arkivets källkopplade gruppfoto, därefter lokalt arkivfoto.
    return bandPhoto(b)?.original_url || BAND_MEDIA[slugify(b.canonical_name)] || '';
  }
  function personPhotos(p) {
    if (!p) return [];
    return state.mediaLinks
      .filter(link => link.entity_type === 'person' && link.entity_id === p.id && ['person_photo', 'portrait'].includes(link.relation))
      .map(link => state.mediaItems.find(item => item.id === link.media_id))
      .filter(item => item?.media_type === 'photo' && typeof item.original_url === 'string' && /^https:\/\//i.test(item.original_url));
  }

  function personMedia(p) {
    if (!p) return '';
    return personPhotos(p)[0]?.original_url || PERSON_MEDIA[slugify(p.canonical_name)] || '';
  }

  function personGallery(p) {
    if (!p) return [];
    const curated = PERSON_GALLERY[slugify(p.canonical_name)] || [];
    const photos = personPhotos(p).map(item => {
      const source = state.sources.find(source => source.id === item.source_id);
      return [item.original_url, item.title || p.canonical_name, source?.url || '', source?.title || ''];
    });
    const seen = new Set();
    return [...curated, ...photos].filter(item => {
      if (!item?.[0] || seen.has(item[0])) return false;
      seen.add(item[0]);
      return true;
    });
  }

  function releaseMedia(r) {
    if (!r) return '';
    const currentCover = releaseCovers[r.id]?.src || r.cover_url;
    if (typeof currentCover === 'string' && /^(https?:\/\/|assets\/)/i.test(currentCover)) return currentCover;
    const b = releaseBand(r.id);
    const bandSlug = b ? slugify(b.canonical_name) : '';
    const titleSlug = slugify(r.title);
    const yearKey = `${bandSlug}|${titleSlug}|${r.release_year || ''}`;
    return RELEASE_MEDIA[yearKey] || RELEASE_MEDIA[`${bandSlug}|${titleSlug}`] || '';
  }

  function bandGallery(b) {
    if (!b) return [];
    const curated = BAND_GALLERY[slugify(b.canonical_name)] || [];
    const linked = state.mediaLinks
      .filter(link => link.entity_type === 'band' && link.entity_id === b.id
        && ['band_photo', 'concert_poster', 'concert_flyer'].includes(link.relation))
      .map(link => state.mediaItems.find(item => item.id === link.media_id))
      .filter(item => ['photo','poster','flyer'].includes(item?.media_type)
        && typeof item.original_url === 'string' && /^https?:\/\//i.test(item.original_url))
      .map(item => {
        const source = state.sources.find(source => source.id === item.source_id);
        return [item.original_url, item.title || ('Bandfoto: ' + b.canonical_name), source?.url || '', source?.title || ''];
      });
    // Keep previously curated material and show linked historic photos, flyers and posters.\n    // Concert posters remain linked to their own event records in Supabase.
    const seen = new Set();
    return [...curated, ...linked].filter(item => {
      if (!item?.[0] || seen.has(item[0])) return false;
      seen.add(item[0]);
      return true;
    });
  }

  function releaseGallery(r) {
    if (!r) return [];
    const b = releaseBand(r.id);
    const bandSlug = b ? slugify(b.canonical_name) : '';
    const titleSlug = slugify(r.title);
    const yearKey = `${bandSlug}|${titleSlug}|${r.release_year || ''}`;
    const curated = RELEASE_GALLERY[yearKey] || RELEASE_GALLERY[`${bandSlug}|${titleSlug}`] || [];
    // Also show scans of cassette inserts, credits, labels and other archival material
    // that have been linked to a release in Supabase.
    const linked = state.mediaLinks
      .filter(link => link.entity_type === 'release' && link.entity_id === r.id)
      .map(link => ({ link, item: state.mediaItems.find(item => item.id === link.media_id) }))
      .filter(({item}) => item && typeof item.original_url === 'string' && /^https?:\/\//i.test(item.original_url));
    const scans = linked.filter(({item}) => item.media_type === 'scan');
    const originals = scans.length ? linked.filter(({item}) => item.media_type === 'cover_art') : [];
    const sourceImages = [...originals, ...scans].map(({item}) => {
      const source = state.sources.find(source => source.id === item.source_id);
      return [item.original_url, item.title || r.title, source?.url || '', source?.title || ''];
    });
    const seen = new Set();
    return [...curated, ...sourceImages].filter(item => {
      if (!item?.[0] || seen.has(item[0])) return false;
      seen.add(item[0]);
      return true;
    });
  }

  function externalMediaMeta(src='') {
    if (src === 'assets/haerdsmaelta/press-2026.svg') return {sourceUrl:'https://icea.se/blogs/news/haerdsmaelta-unleash-new-single-enjoy-the-feast-first-taste-of-upcoming-album-haerdrock-released-june-12th-via-icons-creating-evil-art',label:'Icons Creating Evil Art · Haerdsmaelta pressbild 2026'};
    const localCover = Object.values(releaseCovers).find(cover => cover.src === src);
    if (localCover) return {sourceUrl:localCover.sourceUrl, label:localCover.label};
    const media = state.mediaItems.find(item => item.original_url === src);
    const source = media && state.sources.find(item => item.id === media.source_id);
    if (source?.url) return {sourceUrl:source.url, label:source.title};
    return EXTERNAL_MEDIA_META[src] || null;
  }

  function externalMediaCredit(src='') {
    if (src==='assets/archive-media/gallery/the-unkinds/kill-the-king-original-cover-photo.svg') {
      return '<span class="external-media-credit">Fotografi av originalomslaget. Fotograf ej angiven. Bilden är inte AI-genererad.</span>';
    }
    const meta = externalMediaMeta(src);
    if (!meta) return '';
    return `<a class="external-media-credit" href="${escapeHtml(meta.sourceUrl)}" target="_blank" rel="noopener">Extern bildkälla: ${escapeHtml(meta.label)} ↗</a>`;
  }

  function archiveGallery(items, title = 'Bildarkiv') {
    if (!items?.length) return '';
    return `<div class="archive-gallery">${items.map(item => {
      const [src,caption,itemSourceUrl,itemSourceLabel] = item;
      const meta = externalMediaMeta(src);
      const sourceUrl = itemSourceUrl || meta?.sourceUrl || '';
      const sourceLabel = itemSourceLabel || meta?.label || '';
      return `<article class="archive-gallery-item${sourceUrl ? ' external-media' : ''}"><a class="archive-gallery-image-link" href="${src}" target="_blank" rel="noopener"><div class="archive-gallery-media"><img src="${src}" alt="${escapeHtml(caption)}" loading="lazy"></div></a><span>${escapeHtml(caption)}</span>${sourceUrl ? `<a class="archive-source-link" href="${escapeHtml(sourceUrl)}" target="_blank" rel="noopener">Källa: ${escapeHtml(sourceLabel || 'extern källa')} ↗</a>` : ''}</article>`;
    }).join('')}</div>`;
  }

  function routePath() {
    const raw = location.hash.replace(/^#/, '') || '/';
    return raw.startsWith('/') ? raw : `/${raw}`;
  }

  // Route-scoped public data. Keep the existing renderers and URL structure,
  // but load only the sections they need. The legacy full snapshot is not used.
  const ARCHIVE_CACHE_MS = 5 * 60 * 1000;
  const archiveSectionCache = new Map();
  const archiveSectionPending = new Map();
  const archiveRequestQueue = [];
  let archiveRequestsActive = 0;
  let archiveRouteSequence = 0;
  let archiveSummary = null;

  const ARCHIVE_GRAPH = ['bandCatalog','peopleCatalog','personNames','memberships','releaseBands','releaseMembers'];
  const ARCHIVE_RELEASE_INDEX = ['bandCatalog','peopleCatalog','releaseCatalog','releaseBands','releaseMembers'];
  const ARCHIVE_MEDIA = ['mediaItems','mediaLinks'];
  const ARCHIVE_EVIDENCE = ['claims','claimSources','claimEntities','sources'];
  const ARCHIVE_LARGE_SECTIONS = new Set(['bandDirectory','memberships','releaseCatalog','releaseMembers','sources']);

  function archiveRoutePlan(path) {
    const parts = path.split('/').filter(Boolean);
    const page = parts[0] || '';
    const slug = parts[1] || '';
    if (!page) return {base:[...ARCHIVE_GRAPH,'releaseCatalog',...ARCHIVE_MEDIA,'mediaSources','summary']};
    if (path === '/band') return {base:['bandDirectory']};
    if (page === 'band' && slug) return {base:[...ARCHIVE_GRAPH,'releaseCatalog',...ARCHIVE_MEDIA,'relations'],type:'band',slug,detail:['bandRecord',...ARCHIVE_EVIDENCE]};
    if (path === '/personer') return {base:[...ARCHIVE_GRAPH]};
    if (page === 'person' && slug) return {base:[...ARCHIVE_GRAPH,'releaseCatalog',...ARCHIVE_MEDIA],type:'person',slug,detail:['personRecord',...ARCHIVE_EVIDENCE]};
    if (path === '/utgavor') return {base:[...ARCHIVE_RELEASE_INDEX]};
    if (page === 'utgava' && slug) return {base:['bandCatalog','releaseCatalog','releaseBands',...ARCHIVE_MEDIA],type:'release',slug,detail:['releaseRecord','releasePeople','releaseCredits',...ARCHIVE_EVIDENCE]};
    if (page === 'sok') return {base:[...ARCHIVE_GRAPH,'releaseCatalog']};
    if (page === 'videor') return {base:['bandCatalog','releaseCatalog','releaseBands',...ARCHIVE_MEDIA]};
    if (path === '/tidslinje') return {base:[...ARCHIVE_RELEASE_INDEX,'timelineClaims','timelineClaimEntities']};
    if (path === '/natverket') return {base:['bandCatalog','peopleCatalog','memberships','relations']};
    if (path === '/kallor') return {base:['sources']};
    if (page === 'kontakt' && slug) return {base:['bandDirectory']};
    return {base:[]}; // Static about/contact and 404 pages make no archive request.
  }

  function archiveCacheKey(section,type,id) {
    return section + '|' + (type || '') + '|' + (id || '');
  }

  function archiveCachedValue(section,type,id) {
    const key = archiveCacheKey(section,type,id);
    const entry = archiveSectionCache.get(key);
    if (!entry || entry.expires <= Date.now()) {
      if (entry) archiveSectionCache.delete(key);
      return undefined;
    }
    return entry.value;
  }

  function cachedArchiveSections(sections,type=null,id=null) {
    const entries = sections.map(section => [section,archiveCachedValue(section,type,id)]);
    return entries.every(([,value]) => value !== undefined) ? Object.fromEntries(entries) : null;
  }

  function cacheArchiveSection(section,type,id,value) {
    const key = archiveCacheKey(section,type,id);
    archiveSectionCache.delete(key);
    archiveSectionCache.set(key,{value,expires:Date.now()+ARCHIVE_CACHE_MS});
    // Bound the in-memory cache during long browsing sessions.
    while (archiveSectionCache.size > 100) archiveSectionCache.delete(archiveSectionCache.keys().next().value);
  }

  function scheduleArchiveRequest(run) {
    return new Promise((resolve,reject) => {
      archiveRequestQueue.push({run,resolve,reject});
      pumpArchiveRequests();
    });
  }

  function pumpArchiveRequests() {
    // At most two archive RPCs at a time; don't flood a small database.
    while (archiveRequestsActive < 2 && archiveRequestQueue.length) {
      const job = archiveRequestQueue.shift();
      archiveRequestsActive++;
      Promise.resolve().then(job.run).then(job.resolve,job.reject).finally(() => {
        archiveRequestsActive--;
        pumpArchiveRequests();
      });
    }
  }

  async function requestArchiveSections(sections,type,id) {
    const res = await fetch(cfg.supabaseUrl + '/rest/v1/rpc/get_public_archive_sections', {
      method:'POST',
      headers:{apikey:cfg.publishableKey,'Content-Type':'application/json',Accept:'application/json'},
      body:JSON.stringify({p_sections:sections,p_entity_type:type || null,p_entity_id:id || null})
    });
    if (!res.ok) throw new Error('HTTP ' + res.status + ' – ' + (await res.text()).slice(0,350));
    const data = await res.json();
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('Ogiltigt arkivsvar');
    sections.forEach(section => {
      const value = data[section];
      const isObject = section === 'bandDirectory' || section === 'summary';
      if (isObject ? !value || typeof value !== 'object' || Array.isArray(value) : !Array.isArray(value)) {
        throw new Error('Arkivdelen saknas eller är ogiltig: ' + section);
      }
    });
    sections.forEach(section => cacheArchiveSection(section,type,id,data[section]));
    if (!id && sections.includes('releaseCatalog')) bandTimelineTrackCreditCache.clear();
    return data;
  }

  function loadArchiveSections(sections,type=null,id=null) {
    sections = [...new Set(sections)];
    const missing = sections.filter(section => archiveCachedValue(section,type,id) === undefined
      && !archiveSectionPending.has(archiveCacheKey(section,type,id)));
    const groups = [];
    let small = [];
    function flush() { if (small.length) { groups.push(small); small=[]; } }
    missing.forEach(section => {
      if (ARCHIVE_LARGE_SECTIONS.has(section)) { flush(); groups.push([section]); }
      else { small.push(section); if (small.length >= 4) flush(); }
    });
    flush();
    groups.forEach(group => {
      const request = scheduleArchiveRequest(() => requestArchiveSections(group,type,id));
      group.forEach(section => {
        const key = archiveCacheKey(section,type,id);
        const pending = request.then(data => data[section]);
        archiveSectionPending.set(key,pending);
        // Remove failed and completed requests so a later visit can retry.
        pending.then(() => archiveSectionPending.delete(key),() => archiveSectionPending.delete(key));
      });
    });
    return Promise.all(sections.map(section => {
      const value = archiveCachedValue(section,type,id);
      return value !== undefined ? Promise.resolve(value) : archiveSectionPending.get(archiveCacheKey(section,type,id));
    })).then(values => Object.fromEntries(sections.map((section,i) => [section,values[i]])));
  }

  function mergeArchiveRecord(rows,records) {
    if (!records?.length) return rows;
    const recordsById = new Map(records.map(row => [row.id,row]));
    const merged = rows.map(row => recordsById.has(row.id) ? {...row,...recordsById.get(row.id)} : row);
    const existing = new Set(rows.map(row => row.id));
    return merged.concat(records.filter(row => !existing.has(row.id)));
  }

  function applyArchiveData(base,detail={}) {
    const data = {...base,...detail};
    if (data.bandDirectory) Object.assign(data,data.bandDirectory);
    Object.keys(state).forEach(key => { state[key] = Array.isArray(data[key]) ? data[key] : []; });
    const allBands = mergeArchiveRecord(data.bandCatalog || data.allBands || [],data.bandRecord);
    state.allBands = allBands;
    state.bands = allBands.filter(b => b.archive_scope === 'uppsala')
      .sort((a,b) => (a.formed_year || 9999)-(b.formed_year || 9999) || a.canonical_name.localeCompare(b.canonical_name,'sv'));
    state.relatedBands = allBands.filter(b => b.archive_scope !== 'uppsala');
    state.uppsalaBandIds = state.bands.map(b => b.id);
    state.people = mergeArchiveRecord(data.releasePeople || data.peopleCatalog || data.people || [],data.personRecord);
    state.releases = mergeArchiveRecord(data.releaseCatalog || data.releases || [],data.releaseRecord);
    state.releaseMembers = data.releaseCredits || data.releaseMembers || [];
    state.claims = data.timelineClaims || data.claims || [];
    state.claimEntities = data.timelineClaimEntities || data.claimEntities || [];
    state.sources = data.sources || data.mediaSources || [];
    archiveSummary = data.summary || null;
  }

  function findArchiveRouteEntity(plan) {
    if (plan.type === 'band') return findBand(plan.slug);
    if (plan.type === 'person') return findPerson(plan.slug);
    if (plan.type === 'release') return findRelease(plan.slug);
    return null;
  }

  async function loadArchiveFamilyRelations(personId) {
    const cached = archiveCachedValue('familyRelations','person',personId);
    if (cached !== undefined) return cached;
    try {
      const filter = '(person_a_id.eq.' + personId + ',person_b_id.eq.' + personId + ')';
      const url = cfg.supabaseUrl + '/rest/v1/person_family_relations?select=person_a_id,person_b_id,relation_type,source_id,note&or=' + encodeURIComponent(filter);
      const response = await fetch(url,{headers:{apikey:cfg.publishableKey,Accept:'application/json'}});
      if (!response.ok) throw new Error('HTTP ' + response.status);
      const rows = await response.json();
      if (!Array.isArray(rows)) throw new Error('Ogiltigt svar');
      cacheArchiveSection('familyRelations','person',personId,rows);
      return rows;
    } catch (error) {
      console.warn('Familjekopplingar kunde inte hämtas',error);
      return [];
    }
  }

  function renderRoute() {
    const path = routePath();
    const sequence = ++archiveRouteSequence;
    const plan = archiveRoutePlan(path);
    const isCurrent = () => sequence === archiveRouteSequence && path === routePath();
    let loadingShown = false;
    let dataLoaded = false;

    function showLoading() {
      if (!isCurrent() || loadingShown) return;
      loadingShown=true;
      updateNav(path);
      closeNavGroups();
      $('#site-nav')?.classList.remove('open');
      $('.nav-toggle')?.setAttribute('aria-expanded','false');
      syncLabel.textContent = 'Hämtar sidans uppgifter…';
      app.innerHTML = '<section class="page-loading"><div class="section-kicker">UPPSALA HÅRDROCKSARKIV</div><h1>Hämtar sidans uppgifter…</h1></section>';
    }

    function fail(error) {
      if (!isCurrent()) return;
      console.error(error);
      syncLabel.textContent = dataLoaded ? 'Kunde inte visa arkivet' : 'Kunde inte nå arkivet';
      app.innerHTML = '<section class="page page-narrow"><div class="error-box"><strong>'
        + (dataLoaded ? 'Kunde inte visa arkivet.' : 'Kunde inte hämta sidans uppgifter.')
        + '</strong><br>Försök igen. <span class="error-detail">' + escapeHtml(error.message || '')
        + '</span><p><button class="button button-dark" id="archive-retry" type="button">Försök igen</button></p></div></section>';
      $('#archive-retry')?.addEventListener('click',renderRoute);
    }

    function commit(base,detail={}) {
      if (!isCurrent()) return;
      applyArchiveData(base,detail);
      dataLoaded = true;
      renderLoadedRoute(path);
      syncLabel.textContent = plan.base.length
        ? 'Live från arkivet · ' + new Date().toLocaleTimeString('sv-SE',{hour:'2-digit',minute:'2-digit'})
        : 'Uppsala Hårdrocksarkiv';
    }

    function finishBase(base) {
      if (!isCurrent()) return;
      if (!plan.type) return commit(base);
      applyArchiveData(base);
      const entity = findArchiveRouteEntity(plan);
      if (!entity) return commit(base);
      const detail = cachedArchiveSections(plan.detail,plan.type,entity.id);
      const family = plan.type === 'person'
        ? archiveCachedValue('familyRelations','person',entity.id) : [];
      if (detail && family !== undefined) return commit(base,{...detail,familyRelations:family});
      showLoading();
      return Promise.all([
        detail ? Promise.resolve(detail) : loadArchiveSections(plan.detail,plan.type,entity.id),
        plan.type === 'person' ? loadArchiveFamilyRelations(entity.id) : Promise.resolve([])
      ]).then(([details,familyRelations]) => commit(base,{...details,familyRelations}));
    }

    // Render immediately when cached (including the search input on mobile).
    // Only missing sections are requested; outdated navigation cannot overwrite a later page.
    try {
      const cached = cachedArchiveSections(plan.base);
      if (cached) {
        const result = finishBase(cached);
        if (result && typeof result.catch === 'function') result.catch(fail);
      } else {
        showLoading();
        loadArchiveSections(plan.base).then(finishBase).catch(fail);
      }
    } catch (error) { fail(error); }
  }

  function bandName(id) { return bandsById().get(id)?.canonical_name || 'Okänt band'; }

  // Source-verified name links, reviewed 2026-10-30. Database person UUIDs stay unchanged.
  const VERIFIED_PERSON_IDENTITIES = [
  {
  "id": "3ae5c56f-f27c-4c55-8898-f37773b0c0b4",
  "aliases": [
    "Unspeakable Emp",
    "Emil Berglin",
    "Emil \"Empa\" Berglin"
  ],
  "bandNames": {
    "14375cb3-855b-45d3-8446-8cf481a8963c": "Unspeakable Emp"
  },
  "sources": [
    "https://www.spaziorock.it/fku-pat-splat-interview-2018/",
    "https://www.metal-archives.com/artists/Emil_Berglin/75065"
  ]
},
  {
    "id": "6ca1a0c1-0b91-449c-9da5-322bccd220d7",
    "aliases": [
      "Armageddor"
    ],
    "bandNames": {
      "5d451fcc-9a94-40e6-81f6-5ff9f99d3336": "Armageddor"
    },
    "sources": [
      "https://www.enahabo.se/noje/balstabo-till-sweden-rock-med-black-metal-band/252924"
    ]
  },
  {
    "id": "9107c73a-f7a3-4ab7-9cec-4709bd90089b",
    "aliases": [
      "Angst (Nazghor)",
      "Angst",
      "Anton Örjes-Liljedahl",
      "Gringo"
    ],
    "bandNames": {
      "5d451fcc-9a94-40e6-81f6-5ff9f99d3336": "Angst"
    },
    "sources": [
      "https://www.metal-archives.com/artists/Angst/567551"
    ]
  },
  {
    "id": "d446169f-839d-46b0-a067-76fcb7a99ee9",
    "aliases": [
      "Apollyon"
    ],
    "bandNames": {
      "47b5d5ba-6086-4f36-b997-cf896b9a3194": "Apollyon"
    },
    "sources": [
      "https://eternal-terror.com/2010/09/17/apollyon-aura-noir-jeg-synger-med-sjela/"
    ]
  },
  {
    "id": "df537068-d9e3-4036-8f5e-decc108f79f8",
    "aliases": [
      "A. Nekromonger",
      "Nekromonger",
      "AE"
    ],
    "bandNames": {},
    "sources": [
      "https://www.metal-archives.com/artists/AE/44841"
    ]
  },
  {
    "id": "88fb5923-c117-4f29-9ed9-ca5df5852433",
    "aliases": [
      "Angel of Doom"
    ],
    "bandNames": {},
    "sources": [
      "https://www.metal-archives.com/artists/Patrick_W._Engel/9482"
    ]
  },
  {
    "id": "4f454062-4873-4141-9f1a-92260b0a2d10",
    "aliases": [
      "Blasphemer"
    ],
    "bandNames": {
      "47b5d5ba-6086-4f36-b997-cf896b9a3194": "Blasphemer"
    },
    "sources": [
      "https://thegallery.gr/en/rune-blasphemer-eriksen-following-the-darkest-path-eng/"
    ]
  },
  {
    "id": "051e287e-43e6-4a31-973f-28411f782855",
    "aliases": [
      "BJOERK",
      "Kahn Ibbal"
    ],
    "bandNames": {
      "3dd83d44-1db9-47a8-b5ec-930f4c41b142": "BJOERK",
      "0433db7e-4ffb-4728-9545-8cafc7cbd20e": "Kahn Ibbal"
    },
    "sources": [
      "https://www.metal-archives.com/artists/Kahn_Ibbal/240904"
    ]
  },
  {
    "id": "515f0d06-831a-4f7c-957f-d07ef768eeeb",
    "aliases": [
      "Barefoot Baby Brown",
      "AEBERG"
    ],
    "bandNames": {
      "4a5ce117-ba3e-4fa0-8271-2d786c5d6db2": "Magnus Åberg (Barefoot Baby Brown)",
      "002a445e-2d55-461c-bd3b-ec1f5dc67238": "Barefoot Baby Brown",
      "3dd83d44-1db9-47a8-b5ec-930f4c41b142": "AEBERG"
    },
    "sources": [
      "https://www.metal-archives.com/artists/Magnus_%C3%85berg/247488"
    ]
  },
  {
    "id": "9cd7b16a-b943-4ef4-aa01-42cc1ff0c567",
    "aliases": [
      "Bulten"
    ],
    "bandNames": {},
    "sources": [
      "https://agnespunkblogg.wordpress.com/2024/01/31/tjej-specel-del-1/"
    ]
  },
  {
    "id": "7e15c9bd-d0ed-42a7-9731-38ee5960b377",
    "aliases": [
      "Brillan",
      "Stefan Brillan Pettersson",
      "Count Wassberg"
    ],
    "bandNames": {
      "e6865303-adab-4fb3-baab-353af854952d": "Brillan",
      "8272a262-847f-425b-8441-b33fc825e003": "Count Wassberg"
    },
    "sources": [
      "https://www.musikon.se/skivor.php?id=3244372",
      "https://www.metal-archives.com/artists/Stefan_Pettersson/31445"
    ]
  },
  {
    "id": "5f4171a7-b46c-4826-ab58-07c4c3e87d28",
    "aliases": [
      "Bobo",
      "Bobo Holmquist"
    ],
    "bandNames": {
      "f1341fe3-7f89-450d-8d38-1eb13d4f84f5": "Bobo Holmquist"
    },
    "sources": [
      "https://www.fwoshm.com/index/M/1647-mellow-poetry-swe"
    ]
  },
  {
    "id": "c3f06025-5547-40c1-bf38-2da51ee35872",
    "aliases": [
      "Cain",
      "Cain (Painfield)",
      "Cain from Painfield"
    ],
    "bandNames": {},
    "sources": [
      "https://joyzine.se/?p=5091"
    ]
  },
  {
    "id": "9042f90e-e1c7-49ee-adae-2bae3a8105c3",
    "aliases": [
      "Crack",
      "Tok Ghost",
      "Ghost"
    ],
    "bandNames": {
      "7e6052dd-3333-4215-8d84-ff3d2169acf8": "Crack"
    },
    "sources": [
      "https://www.metal-archives.com/artists/Tok_Ghost/21459"
    ]
  },
  {
    "id": "87463051-6100-438c-b662-d9e938e7c34d",
    "aliases": [
      "Crowlech"
    ],
    "bandNames": {
      "5d451fcc-9a94-40e6-81f6-5ff9f99d3336": "Crowlech"
    },
    "sources": [
      "https://www.metal-archives.com/artists/Johan_Pettersson/554027"
    ]
  },
  {
    "id": "3840c7fc-8d4c-476a-b318-f21829c2e121",
    "aliases": [
      "Cuntripper"
    ],
    "bandNames": {
      "c62f199b-dbd6-498e-a08d-3170678abf3b": "Cuntripper"
    },
    "sources": [
      "https://www.metal-archives.com/artists/Erik_Danielsson/1053"
    ]
  },
  {
    "id": "c82da2bb-737d-4b0d-93f6-de35923a3528",
    "aliases": [
      "Coffin"
    ],
    "bandNames": {
      "76a9cbff-2c89-4e16-9e00-d7fe3e0d2626": "Coffin"
    },
    "sources": [
      "https://www.metal-archives.com/artists/Affe_Piran/96114"
    ]
  },
  {
    "id": "44944b0f-3351-4bfa-a732-f0ef63b4ca8b",
    "aliases": [
      "Cadaver"
    ],
    "bandNames": {
      "76a9cbff-2c89-4e16-9e00-d7fe3e0d2626": "Cadaver"
    },
    "sources": [
      "https://www.metal-archives.com/artists/John_Finne/1904"
    ]
  },
  {
    "id": "7c49d2e4-0758-41d8-a404-7819526d4acd",
    "aliases": [
      "Cult"
    ],
    "bandNames": {
      "76a9cbff-2c89-4e16-9e00-d7fe3e0d2626": "Cult"
    },
    "sources": [
      "https://svartrecords.com/en/product/obnoxious-youth-burning-savage/12599"
    ]
  },
  {
    "id": "05ff7fa0-cf6d-4383-bd71-bcc988af0b15",
    "aliases": [
      "Cosmarul"
    ],
    "bandNames": {
      "5d451fcc-9a94-40e6-81f6-5ff9f99d3336": "Cosmarul"
    },
    "sources": [
      "https://www.metal-archives.com/artists/Oskar_Norman_Calais/311125"
    ]
  },
  {
    "id": "4fb4e2c7-b6ad-4a2f-ac5c-227cacfc3588",
    "aliases": [
      "C. Blom",
      "Crippe Blom",
      "Jägermeister"
    ],
    "bandNames": {
      "f20cda0e-2584-427d-9686-7b5c7649b028": "C. Blom",
      "c62f199b-dbd6-498e-a08d-3170678abf3b": "Jägermeister"
    },
    "sources": [
      "https://www.metal-archives.com/artists/C._Blom/46168"
    ]
  },
  {
    "id": "4fc3a38d-d424-48c9-ab37-1405ce608d5d",
    "aliases": [
      "Christian Gustafsson",
      "Crippe Gustafsson",
      "Chris Unrepentant"
    ],
    "bandNames": {
      "f1a55095-a9ea-42ce-a33d-31d6c2c15032": "Crippe Gustafsson",
      "f27913ad-0f95-4f9f-9dd4-702b2028df21": "Crippe Gustafsson"
    },
    "sources": [
      "https://www.metal-archives.com/artists/Crippe_Gustafsson/175856"
    ]
  },
  {
    "id": "790d3bad-8e95-40e7-bbfd-aa492fc04871",
    "aliases": [
      "C.C."
    ],
    "bandNames": {
      "e6f0ecea-3c74-4f8d-8ce9-1229b8f6f3dd": "C.C."
    },
    "sources": [
      "https://www.spirit-of-metal.com/en/band/44_Caliber"
    ]
  },
  {
    "id": "2a94fb49-c7e6-484d-a2d5-d4afee1db238",
    "aliases": [
      "Chrille"
    ],
    "bandNames": {
      "e6f0ecea-3c74-4f8d-8ce9-1229b8f6f3dd": "Chrille"
    },
    "sources": [
      "https://www.spirit-of-metal.com/en/band/44_Caliber"
    ]
  }
];
  const verifiedIdentity = p => VERIFIED_PERSON_IDENTITIES.find(x => x.id === p?.id);
  function personAliases(p) {
    if (!p) return [];
    // Combine editor-reviewed historic names with the current public stage-name
    // register. This keeps newly verified aliases visible on every person profile
    // and searchable without changing the person's canonical identity.
    const registered=state.personNames
      .filter(row=>String(row.person_id)===String(p.id) && row.name_type==='stage')
      .map(row=>row.name);
    const names=[...(verifiedIdentity(p)?.aliases || []),...registered];
    const seen=new Set([String(p.canonical_name||'').trim().toLocaleLowerCase('sv')]);
    const aliases=names.map(name=>String(name||'').trim()).filter(name=>{
      const key=name.toLocaleLowerCase('sv');
      if(!key || seen.has(key))return false;
      seen.add(key);
      return true;
    });
    // Show the two HAERDSMAELTA identities in their documented order; preserve
    // the remaining stage names (Barefoot Baby Brown, Kahn Ibbal and others).
    const preferred={
      '515f0d06-831a-4f7c-957f-d07ef768eeeb':['AEBERG','Doom Paérignon'],
      '051e287e-43e6-4a31-973f-28411f782855':['BJOERK','Louise Moulderer']
    }[p.id];
    if(preferred){
      aliases.sort((a,b)=>{
        const rank=name=>{const i=preferred.findIndex(x=>x.toLocaleLowerCase('sv')===name.toLocaleLowerCase('sv'));return i<0 ? preferred.length : i;};
        return rank(a)-rank(b);
      });
    }
    return aliases;
  }
  function personSearchName(p) {
    return [p?.canonical_name || '', ...personAliases(p || {})].join(' ');
  }
  function personBandName(p, bandId) {
    return verifiedIdentity(p)?.bandNames?.[bandId] || personDisplayName(p);
  }
  function personAliasSummary(p) {
    const aliases = personAliases(p).filter(name => !/\([^)]*\)/.test(name));
    return aliases.length ? `<p class="person-aliases"><span>Artistnamn / namnvarianter:</span> <span translate="no">${escapeHtml(aliases.join(' · '))}</span></p>` : '';
  }

  function personName(id) { return peopleById().get(id)?.canonical_name || 'Okänd person'; }
  function releaseBand(releaseId) {
    // Samlingsskivor har flera medverkande band. Välj inte ett godtyckligt band.
    const links = state.releaseBands.filter(x => x.release_id === releaseId);
    return links.length === 1 ? bandsById().get(links[0].band_id) : null;
  }
  function membershipsForBand(id) { return state.memberships.filter(x => x.band_id === id); }
  function membershipsForPerson(id) { return state.memberships.filter(x => x.person_id === id); }
  function isUppsalaBand(b) {
    if (!b) return false;

    // Supabase skickar en separat lista med de band som faktiskt klassas som
    // Uppsala-band. Den är facit för index/listor/statistik. Externa band finns
    // fortfarande kvar i state.bands så att personprofiler och direktlänkar
    // kan visa deras information utan att de hamnar på Uppsala-bandsidan.
    if (Array.isArray(state.uppsalaBandIds) && state.uppsalaBandIds.length) {
      return state.uppsalaBandIds.includes(b.id);
    }

    // Bakåtkompatibel fallback om en äldre RPC-version används. Om
    // archive_scope finns är den auktoritativ och vi ignorerar ett eventuellt
    // gammalt is_uppsala_band-värde.
    if (typeof b.archive_scope === 'string' && b.archive_scope) {
      return b.archive_scope === 'uppsala';
    }

    return b.is_uppsala_band === true;
  }
  function uppsalaBands() {
    // Ny RPC: state.bands innehåller bara Uppsala-band. Fallbacken behåller
    // stöd för äldre snapshots där alla band låg i samma array.
    return state.bands.every(b => b.archive_scope === 'uppsala' || b.is_uppsala_band === true)
      ? state.bands
      : state.bands.filter(isUppsalaBand);
  }
  // Personregistret är för MUSIKEN: musiker, låtskrivare, producenter
  // och ljudtekniker (inkl. inspelning, mixning och mastering). Foto,
  // omslag, grafik, layout och management behåller sina utgåvekrediter
  // men skapar aldrig ensamma en post i personregistret.
  // En person som gjort BÅDE musik och foto behåller sin musikroll.
  function musicOrProductionRole(role) {
    const value = String(role || '').toLocaleLowerCase('sv');
    if (!value.trim()) return false;
    return /(?:\b(?:vocal|vocals|singing|singer|guitar|guitars|bass|drums?|percussion|keyboard|keyboards|synth|synths|synthesizers?|piano|organ|violin|cello|saxophone|flute|harmonica|sitar|theremin|trumpet|harp|mandolin|accordion|cittern|nyckelharpa|instrument|instruments|musician|music|songwriter|songwriting|composer|composition|lyric|lyrics|producer|production|co-producer|programming|engineer|engineered|engineering|recording|recorded|mixing|mixed|mastering|mastered|produced|arranger|arrangement|band\s+member|member)\b|sång|trumm|gitarr|basist|komposit|låtskriv|musik|producent|ljudteknik|inspelning|mixning|mastring|bandmedlem)/i.test(value);
  }
  function musicOrProductionMember(m) {
    return musicOrProductionRole(m.role) || (m.instruments || []).some(musicOrProductionRole);
  }
  function musicalArchivePersonIds() {
    const eligible = new Set();
    state.memberships.filter(musicOrProductionMember).forEach(m => eligible.add(String(m.person_id)));
    state.releaseMembers.filter(m => musicOrProductionRole(m.role)
      || (m.instruments || []).some(musicOrProductionRole)).forEach(m => eligible.add(String(m.person_id)));
    return eligible;
  }
  // Personlig Uppsalaanknytning verifieras separat. Inget medlemskap
  // och ingen skivkredit innebär automatiskt en lokal person.
  let localPersonIndex = null;
  function uppsalaPersonIds() {
    if (!localPersonIndex || localPersonIndex.people !== state.people
      || localPersonIndex.memberships !== state.memberships
      || localPersonIndex.releaseMembers !== state.releaseMembers) {
      const musical = musicalArchivePersonIds();
      localPersonIndex = {
        people: state.people,
        memberships: state.memberships,
        releaseMembers: state.releaseMembers,
        ids: new Set(state.people.filter(p => p.local_registry_status === 'verified'
          && musical.has(String(p.id))).map(p => String(p.id)))
      };
    }
    return localPersonIndex.ids;
  }
  function isUppsalaPerson(p) {
    return Boolean(p && uppsalaPersonIds().has(String(p.id)));
  }
  // Geografiskt verifierad Uppsalaanknytning är inte i sig en rockmerit.
  // Behåll alla personposter och sidoprojekt i arkivet, men visa bara personer
  // med dokumenterade musik- eller produktionsroller inom rock/punk/metal i indexet.
  // En grupp med okänd genre och belagd Uppsalaanknytning lämnas kvar i listan
  // tills genren har granskats. Inga profiler eller utgåvekrediter raderas.
  const ROCK_ARCHIVE_GENRE = /rock|metal|punk|hardcore|grind|crust|d.beat|noisecore|screamo|emo|stoner|sludge|grunge|shoegaze|aor/i;
  // Indexets relevans räknas enbart från dokumenterade band- och
  // utgåvekrediter i databasen. Inga person-ID-undantag i webbklienten.
  let archiveGenrePersonIndex = null;
  function rockArchivePersonIds() {
    if (!archiveGenrePersonIndex || archiveGenrePersonIndex.bands !== state.allBands
      || archiveGenrePersonIndex.memberships !== state.memberships
      || archiveGenrePersonIndex.releaseBands !== state.releaseBands
      || archiveGenrePersonIndex.releaseMembers !== state.releaseMembers) {
      const bands = new Map(allBandRows().map(b => [String(b.id), b]));
      const relevantBands = new Set(allBandRows().filter(b => {
        const genres = Array.isArray(b.genres) ? b.genres : [];
        return genres.some(g => ROCK_ARCHIVE_GENRE.test(String(g)))
          || (!genres.length && isUppsalaBand(b));
      }).map(b => String(b.id)));
      // En generell utgåvekredit på en blandad samlingsskiva identifierar
      // inte vilka band personen faktiskt medverkade med.
      const releaseBands = new Map();
      state.releaseBands.forEach(link => {
        const id = String(link.release_id);
        if (!releaseBands.has(id)) releaseBands.set(id,new Set());
        releaseBands.get(id).add(String(link.band_id));
      });
      const relevantReleases = new Set([...releaseBands].filter(([, ids]) =>
        ids.size && [...ids].every(id => relevantBands.has(id))
      ).map(([id]) => id));
      const ids = new Set();
      const bandIdsByPerson = new Map();
      const record = (personId, bandId) => {
        personId = String(personId);
        bandId = String(bandId);
        ids.add(personId);
        if (!bandIdsByPerson.has(personId)) bandIdsByPerson.set(personId, new Set());
        bandIdsByPerson.get(personId).add(bandId);
      };
      state.memberships.forEach(m => {
        if (relevantBands.has(String(m.band_id)) && musicOrProductionMember(m)) {
          record(m.person_id,m.band_id);
        }
      });
      state.releaseMembers.forEach(m => {
        if (!relevantReleases.has(String(m.release_id))
          || !(musicOrProductionRole(m.role) || (m.instruments || []).some(musicOrProductionRole))) return;
        (releaseBands.get(String(m.release_id)) || []).forEach(bandId => record(m.person_id,bandId));
      });
      const bandNamesByPerson = new Map([...bandIdsByPerson].map(([pid,bandIds]) =>
        [pid,[...bandIds].map(id => bands.get(id)).filter(Boolean)
          .sort((a,b) => Number(isUppsalaBand(b)) - Number(isUppsalaBand(a))
            || a.canonical_name.localeCompare(b.canonical_name,'sv'))
          .map(b => b.canonical_name)]
      ));
      archiveGenrePersonIndex = {
        bands: state.allBands,
        memberships: state.memberships,
        releaseBands: state.releaseBands,
        releaseMembers: state.releaseMembers,
        ids,
        bandNamesByPerson
      };
    }
    return archiveGenrePersonIndex.ids;
  }
  function personRelevantRockBands(p) {
    rockArchivePersonIds();
    return archiveGenrePersonIndex.bandNamesByPerson.get(String(p?.id)) || [];
  }
  function uppsalaPeople() {
    const local = uppsalaPersonIds();
    const rock = rockArchivePersonIds();
    return state.people.filter(p => local.has(String(p.id)) && rock.has(String(p.id)));
  }
  function unreviewedBandPeople() {
    const localBandIds = new Set(uppsalaBands().map(b => String(b.id)));
    const rock = rockArchivePersonIds();
    const members = new Set(state.memberships.filter(m => localBandIds.has(String(m.band_id))
      && musicOrProductionMember(m)).map(m => String(m.person_id)));
    return state.people.filter(p => rock.has(String(p.id)) && members.has(String(p.id)) &&
      (p.local_registry_status === 'review' || !p.local_registry_status));
  }
  function groupedMembershipsForBand(id) {
    const groups = new Map();
    membershipsForBand(id).forEach(m => {
      if (!groups.has(m.person_id)) groups.set(m.person_id, { person_id: m.person_id, memberships: [] });
      groups.get(m.person_id).memberships.push(m);
    });

    return [...groups.values()].map(group => {
      const memberships = [...group.memberships].sort((a,b) =>
        (a.joined_year || a.left_year || 9999) - (b.joined_year || b.left_year || 9999) ||
        (a.left_year || a.joined_year || 9999) - (b.left_year || b.joined_year || 9999)
      );
      const roles = [...new Set(memberships.map(m => roleSv(m.role || '')).filter(Boolean))];
      const periods = [...new Set(memberships.map(yearSpan))];
      const firstYear = memberships.reduce((min,m) => {
        const y = m.joined_year || m.left_year || 9999;
        return Math.min(min,y);
      },9999);
      return {
        person_id: group.person_id,
        roles: roles.join(' · '),
        periods: periods.join(' · '),
        firstYear,
        memberships
      };
    }).sort((a,b) => a.firstYear - b.firstYear || personName(a.person_id).localeCompare(personName(b.person_id),'sv'));
  }

  // Classification is derived from each original membership record, not from
  // display translations. Regular membership takes precedence if documented.
  function membershipKind(m) {
    const role = String(m.role || '').toLocaleLowerCase('sv');
    const status = String(m.membership_status || '').toLowerCase();
    const isLive = /\b(?:live|touring|tour|livemusiker|turnémusiker|konsertmusiker)\b|turné/i.test(role);
    const guestPart = /\b(?:guest|session|featured)\b|gäst|studiomusiker|inhopp/i;
    const isGuest = guestPart.test(role) || status === 'session' || status === 'guest';
    const nonBandRole = /\b(?:producer|production|engineer|mixing|mastering|artwork|photography|manager)\b/i;
    if (isLive) {
      // Example: "Bass (1999–2002); live Guitar (2004)" has a regular period.
      const regularPeriod = role.split(/[;|]/).some(part =>
        part.trim() && !/\b(?:live|touring|tour)\b|turné/i.test(part)
        && !guestPart.test(part) && !nonBandRole.test(part));
      if (regularPeriod && !['session','guest'].includes(status)) return 'member';
      return 'live';
    }
    if (isGuest) return 'guest';
    if (nonBandRole.test(role) && !/\b(?:member|guitar|bass|drums|vocals|singer)\b|gitarr|bas|sång|trumm/i.test(role)) return 'other';
    return 'member';
  }
  function groupedMembershipKind(group) {
    const kinds=(group.memberships || []).map(membershipKind);
    return ['member','live','guest','other'].find(kind=>kinds.includes(kind)) || 'other';
  }
  // A missing year never establishes whether someone is still in the band.
  // Group by explicit membership status, and keep uncertain periods separate.
  function membershipPeriodCategory(group) {
    const rows=(group.memberships || []).filter(m => {
      const kind=membershipKind(m);
      return kind === 'member' || kind === 'live';
    });
    const status=m => String(m.membership_status || '').toLowerCase();
    if (rows.some(m => status(m) === 'current' && !m.left_year)) return 'current';
    if (rows.some(m => !status(m) || status(m) === 'unknown'
      || (status(m) === 'current' && m.left_year))) return 'unknown';
    if (rows.some(m => status(m) === 'past' || m.left_year)) return 'past';
    return 'unknown';
  }
  // A timeline mark represents an originally ISSUED record, not a recording
  // session, a later reissue or the date of a digital archival upload.
  // Original digital-first releases must remain eligible.
  // Only explicitly documented release families/labels are treated as editions;
  // never merge two titles just because their names happen to match.
  const TIMELINE_UNISSUED_SESSIONS=new Set([
    '1b0025b5-5e7a-4c3a-bfbd-d729dcc614d7' // The Unkinds: Goin' Out Of Style, session circa 2002
  ]);
  const TIMELINE_MUSIC_TYPES=new Set(['album','ep','demo','single','split']);
  function isOriginalTimelineRelease(r) {
    if(!r || r.edition_of_release_id || r.bonus_disc_of_release_id)return false;
    if(TIMELINE_UNISSUED_SESSIONS.has(r.id))return false;
    const format=String(r.format||'').trim();
    const label=String(r.edition_label||'');
    // Archive recordings have a recording year but no verified original issue.
    // Do not exclude formats such as "CD; digital archival edition",
    // "Demo / digital archival release" or "Digital archival edition; original EP":
    // those contain documented original physical/demo releases.
    if(/^(?:archive|archival|arkiv)(?:\s+(?:recording|inspelning|session|compilation|samling))?$/i.test(format))return false;
    if(/^(?:digital|online)\s+(?:archival|archive|arkiv)\s+(?:release|upload|publicering)$/i.test(format))return false;
    if(/^(?:osläppta|unreleased)\b/i.test(format))return false;
    if(/(?:reissue|re-release|återutgåva|remaster(?:ed)?)/i.test(label))return false;
    return true;
  }
  // Physical or digital editions may be the sole source of musician credits.
  // Same-year credits support the ORIGINAL issue; later reissues do not create
  // a new historical credit year. The edition itself remains intact in the DB.
  function originalTimelineCreditRelease(r) {
    if(!r || r.bonus_disc_of_release_id)return null;
    if(isOriginalTimelineRelease(r))return r;
    if(!r.edition_of_release_id)return null;
    const original=releasesById().get(r.edition_of_release_id);
    if(!original || !isOriginalTimelineRelease(original))return null;
    if(Number(r.release_year)!==Number(original.release_year))return null;
    return original;
  }

  // Credit years show evidence of appearance on original releases, never
  // assumed membership start/end dates. Reissues and compilations are excluded.
  function releaseCreditYearsForBand(bandId) {
    const releaseIds=new Set(state.releaseBands.filter(row=>row.band_id===bandId).map(row=>row.release_id));
    const recorded=new Map();
    const musicianRole=/guitar|gitarr|bass|\bbas\b|basist|drums?|trumm|vocals?|vocalist|sång|singer|keyboard|synth|piano|organ|percussion|violin|cello|flute|sax|trumpet|harmonica|accordion|instrument|turntables?|banjo|mandolin|programming/i;
    const excludeRole=/guest|gäst|featur(?:ed|ing)|session|additional/i;
    const types=new Set(['album','ep','demo','single','split']);
    state.releaseMembers.forEach(credit=>{
      if(!releaseIds.has(credit.release_id))return;
      const release=originalTimelineCreditRelease(releasesById().get(credit.release_id));
      if(!release)return;
      const type=String(release.release_type || '').toLowerCase();
      const format=String(release.format || '');
      // An original promo is also valid evidence; its year is never taken
      // from a later digital reissue.
      const documentedRelease=types.has(type)
        || (type==='other' && /\bpromo\b/i.test(format));
      if(!documentedRelease)return;
      const year=Number(release.release_year);
      if(!Number.isInteger(year) || year<1950 || year>2100)return;
      const role=String(credit.role || '');
      if(!musicianRole.test(role) || excludeRole.test(role))return;
      if(!recorded.has(credit.person_id)) recorded.set(credit.person_id,new Set());
      recorded.get(credit.person_id).add(year);
    });
    return new Map([...recorded].map(([id,years])=>{
      const dates=[...years].sort((a,b)=>a-b);
      return [id,{first:dates[0],last:dates[dates.length-1],years:dates}];
    }));
  }


  // Track credits are loaded per band on demand, not in the site-wide archive
  // snapshot. This avoids loading every song just to render the home page.
  const bandTimelineTrackCreditCache=new Map();
  async function hydrateBandTimelineTrackCredits(bandId, groups){
    if(!groups.length || bandTimelineTrackCreditCache.has(bandId))return;
    const releaseIds=[...new Set(state.releaseBands.filter(row=>row.band_id===bandId).map(row=>row.release_id))];
    if(!releaseIds.length)return;
    const headers={apikey:cfg.publishableKey,Accept:'application/json'};
    async function fetchRows(table, columns, field, ids, chunkSize=48){
      const rows=[];
      for(let start=0;start<ids.length;start+=chunkSize){
        const batch=ids.slice(start,start+chunkSize);
        const url=cfg.supabaseUrl+'/rest/v1/'+table+'?select='+columns+'&'+field+'=in.('+batch.map(encodeURIComponent).join(',')+')';
        const response=await fetch(url,{headers});
        if(!response.ok)throw Error('HTTP '+response.status+' '+table);
        const json=await response.json();
        if(!Array.isArray(json))throw Error('Unexpected response for '+table);
        rows.push(...json);
      }
      return rows;
    }
    try{
      const tracks=await fetchRows('release_tracks','id,release_id,title','release_id',releaseIds);
      const byTrack=new Map(tracks.map(track=>[track.id,track]));
      const credits=await fetchRows('release_track_credits','track_id,person_id,role,credited_as,source_id','track_id',tracks.map(track=>track.id),60);
      const records=credits.map(credit=>{
        const track=byTrack.get(credit.track_id);
        return track?{...credit,release_id:track.release_id,track_title:track.title}:null;
      }).filter(Boolean);
      bandTimelineTrackCreditCache.set(bandId,records);
      // If navigation has moved to another band, do not overwrite that page.
      const section=app.querySelector('.bm-timeline[data-band-id="'+bandId+'"]');
      if(!section)return;
      const oldScroll=section.querySelector('.bm-timeline-scroll')?.scrollLeft||0;
      const html=renderBandMemberTimeline(bandId,groups,releaseCreditYearsForBand(bandId),records);
      if(!html)return;
      const container=document.createElement('div');
      container.innerHTML=html;
      const replacement=container.firstElementChild;
      if(!replacement)return;
      section.replaceWith(replacement);
      const scroll=replacement.querySelector('.bm-timeline-scroll');
      if(scroll)scroll.scrollLeft=oldScroll;
    }catch(error){
      console.warn('Låtkrediter kunde inte laddas till tidslinjen',error);
      // Existing release/member evidence stays visible on failure.
    }
  }

  // Documentation timeline: recording, composition and membership are distinct.
  function renderBandMemberTimeline(bandId, groups, creditYears, trackCreditRecords=[]) {
    const today=new Date().getFullYear();
    const isUnkinds=bandId==='4a5ce117-ba3e-4fa0-8271-2d786c5d6db2';
    const valid=y=>Number.isInteger(Number(y)) && Number(y)>=1950 && Number(y)<=today+1 ? Number(y) : null;
    // Keep a band's discography on its own timeline row. It must not be
    // mistaken for participation by every musician whose membership spans it.
    const discographyTypes=new Set(['album','ep','demo']);
    const bandReleaseIds=new Set(state.releaseBands.filter(x=>x.band_id===bandId).map(x=>x.release_id));
    const bandDiscography=state.releases.filter(r=>bandReleaseIds.has(r.id));
    // Exactly one mark per originally issued album/EP/demo. All variants
    // remain listed on the band's discography and on their own detail pages.
    const periodReleases=bandDiscography.filter(r=>
      discographyTypes.has(String(r.release_type||'').toLowerCase())
      && valid(r.release_year)!==null && isOriginalTimelineRelease(r));
    // Recorded sessions without a documented contemporary release are still
    // musical history. Show them separately from issued album/EP/demo pins.
    const recordingSessions=bandDiscography.filter(r=>
      TIMELINE_UNISSUED_SESSIONS.has(r.id) && valid(r.release_year)!==null);
    const recordingSessionIds=new Set(recordingSessions.map(r=>r.id));
    // Single/split credits can support the musician's timeline even though
    // the discography row deliberately contains only albums, EPs and demos.
    const creditedOriginalIds=new Set(bandDiscography.filter(r=>
      (TIMELINE_MUSIC_TYPES.has(String(r.release_type||'').toLowerCase())
        || (String(r.release_type||'').toLowerCase()==='other' && /\bpromo\b/i.test(String(r.format||''))))
      && isOriginalTimelineRelease(r)).map(r=>r.id));
    const roleIsMusician=/guitar|gitarr|bass|\bbas\b|basist|drums?|trumm|vocals?|vocalist|sång|singer|keyboard|synth|piano|organ|percussion|violin|cello|flute|sax|trumpet|harmonica|accordion|instrument|turntables?|banjo|mandolin|programming/i;
    const roleIsWriter=/composer|composition|songwriter|songwriting|written.by|lyrics|lyricist|kompositör|låtskriv|textförfattare/i;
    const roleIsGuestOrTechnical=/guest|gäst|featur(?:ed|ing)|session|additional|engineer|tekniker|mixing|record(?:ed|ing) by|producer/i;
    const memberReleaseCredits=new Map();
    const memberWriterCredits=new Map();
    const memberRecordingCredits=new Map();
    function addTimelineCredit(target,personId,release,role,trackTitle){
      const year=valid(release.release_year);
      if(year===null || !personId)return;
      if(!target.has(personId))target.set(personId,new Map());
      const years=target.get(personId);
      if(!years.has(year))years.set(year,new Map());
      const releases=years.get(year);
      if(!releases.has(release.id))releases.set(release.id,{release,roles:new Set(),tracks:new Set()});
      const entry=releases.get(release.id);
      entry.roles.add(role);
      if(trackTitle)entry.tracks.add(trackTitle);
    }
    function collectTimelineCredit(c){
      if(!bandReleaseIds.has(c.release_id))return;
      const sourceRelease=releasesById().get(c.release_id);
      const role=String(c.role||'');
      // Sessions are recordings, not contemporary releases. Their musician
      // credits deserve a separate outline marker rather than an issued-disc dot.
      if(recordingSessionIds.has(c.release_id)){
        if(roleIsMusician.test(role) && !roleIsGuestOrTechnical.test(role)){
          addTimelineCredit(memberRecordingCredits,c.person_id,sourceRelease,role,c.track_title);
        }
        return;
      }
      const release=originalTimelineCreditRelease(sourceRelease);
      if(!release || !creditedOriginalIds.has(release.id))return;
      // Songwriting is useful historical evidence, but never a claim that
      // someone performed on that recording or stayed in the band that year.
      if(roleIsWriter.test(role)){
        addTimelineCredit(memberWriterCredits,c.person_id,release,role,c.track_title);
      }
      // A single credit may explicitly list both performance and songwriting.
      if(roleIsMusician.test(role) && !roleIsGuestOrTechnical.test(role)){
        addTimelineCredit(memberReleaseCredits,c.person_id,release,role,c.track_title);
      }
    }
    state.releaseMembers.forEach(collectTimelineCredit);
    trackCreditRecords.forEach(collectTimelineCredit);
    const releaseTitleWithContext=(release)=>{
      const title=String(release.title||'Utgåva');
      if(release.id==='1b0025b5-5e7a-4c3a-bfbd-d729dcc614d7')
        return title+' · inspelat ca 2002, ej utgivet då';
      if(release.date_precision==='approximate')return title+' · ungefärligt år';
      return title;
    };
    const colors={vocals:'#f47783',guitar:'#4ed299',bass:'#6aaefb',drums:'#ffb55f',keys:'#b7a1ff',other:'#abb7c2'};
    const names={vocals:'Sång',guitar:'Gitarr',bass:'Bas',drums:'Trummor',keys:'Klaviatur',other:'Övrigt'};
    const colorRole=role=>{
      const s=String(role||'').toLowerCase();
      if(/guitar|gitarr/.test(s))return 'guitar';
      if(/vocals?|sång|singer/.test(s))return 'vocals';
      if(/drums?|trumm|percussion/.test(s))return 'drums';
      if(/bass|\bbas\b/.test(s))return 'bass';
      if(/keyboard|synth|piano|organ/.test(s))return 'keys';
      return 'other';
    };
    const entries=groups.filter(g=>['member','live'].includes(groupedMembershipKind(g))).map(g=>{
      const p=peopleById().get(g.person_id);
      if(!p)return null;
      const creditDetails=memberReleaseCredits.get(g.person_id)||new Map();
      const writingDetails=memberWriterCredits.get(g.person_id)||new Map();
      const recordingDetails=memberRecordingCredits.get(g.person_id)||new Map();
      const credit=[...creditDetails.keys()].filter(y=>valid(y)!==null);
      const writing=[...writingDetails.keys()].filter(y=>valid(y)!==null);
      const recordings=[...recordingDetails.keys()].filter(y=>valid(y)!==null);
      const intervals=[], anchors=[], transitions=[];
      (g.memberships||[]).filter(m=>['member','live'].includes(membershipKind(m))).forEach(m=>{
        const a=valid(m.joined_year), b=valid(m.left_year);
        if(isUnkinds && a!==null && b!==null && b>=a && (a===b || (b===2003 && a<b && m.left_precision==='year' && [
          '7f2b36c6-d1a4-42b0-a721-fe3ccf69f7b1', // David Berlin / Lee de Parade
          '183ddefb-0895-45b6-a3c3-c082093f1454', // Jens Hagekull / Felix Culpa
          '515f0d06-831a-4f7c-957f-d07ef768eeeb'  // Magnus Åberg / Barefoot Baby Brown
        ].includes(String(g.person_id))))) {
          // The 2003 departure was reported years later, with no month.
          // An exit at the 2002/2003 boundary is a schematic transition,
          // NOT a statement that the musician was present throughout 2003.
          if(a<b){
            intervals.push([a,b-1,false]);
            transitions.push(b);
          } else anchors.push(b);
        }
        else if(a!==null && b!==null && b>=a)intervals.push([a,b,false]);
        else if(a!==null && m.membership_status==='current')intervals.push([a,Math.max(today,a),true]);
        else if(a!==null)anchors.push(a);
        else if(b!==null)anchors.push(b);
      });
      const years=[...credit,...writing,...recordings,...anchors,...transitions,...intervals.flatMap(x=>[x[0],x[1]])];
      return years.length ? {p,g,credit:[...new Set(credit)].sort((a,b)=>a-b),creditDetails,
        writing:[...new Set(writing)].sort((a,b)=>a-b),writingDetails,
        recordings:[...new Set(recordings)].sort((a,b)=>a-b),recordingDetails,
        intervals,anchors,transitions,role:colorRole(g.roles),first:Math.min(...years),last:Math.max(...years)}:null;
    }).filter(Boolean).sort((a,b)=>a.first-b.first||a.p.canonical_name.localeCompare(b.p.canonical_name,'sv'));
    if(entries.length<2 && !periodReleases.length && !recordingSessions.length)return '';
    const allYears=[...entries.flatMap(e=>[e.first,e.last]),...periodReleases.map(r=>Number(r.release_year)),...recordingSessions.map(r=>Number(r.release_year))];
    const first=Math.min(...allYears);
    const last=Math.max(...allYears);
    if(last<first)return '';
    const span=last-first+1, px=y=>(100*(y-first+.5)/span).toFixed(3)+'%';
    const left=y=>(100*(y-first)/span).toFixed(3)+'%';
    const width=(a,b)=>(100*(b-a+1)/span).toFixed(3)+'%';
    const step=span<=14?1:span<=27?2:span<=55?5:10;
    const ticks=[];
    for(let y=first;y<=last;y++)if(y===first||y===last||y%step===0)ticks.push(y);
    const grid=ticks.map(y=>'<i class="bm-timeline-grid" style="left:'+px(y)+'"></i>').join('');
    const axis=ticks.map(y=>'<span class="bm-timeline-year" style="left:'+px(y)+'">'+y+'</span>').join('');
    const roles=[...new Set(entries.map(e=>e.role))];
    const rows=entries.map(e=>{
      const periods=e.intervals.map(x=>
        '<i class="bm-timeline-period" style="left:'+left(x[0])+';width:'+width(x[0],x[1])+'" title="'+
        escapeHtml('Medlemsperiod '+x[0]+'–'+(x[2]?'pågående':x[1]))+'"></i>').join('');
      const marks=e.credit.map(y=>{
        const matches=[...(e.creditDetails.get(y)?.values()||[])];
        if(!matches.length)return '';
        const tooltip=matches.map(({release,roles,tracks})=>
          y+' · '+releaseTitleWithContext(release)+'\nMusiker: '+[...roles].join(', ')
          +(tracks.size?'\nLåtar: '+[...tracks].join(', '):'')).join('\n\n');
        const release=matches[0].release;
        return '<a class="bm-timeline-credit bm-timeline-credit-link" style="left:'+px(y)+
          '" href="'+releaseHref(release)+'" title="'+escapeHtml(tooltip)+
          '" aria-label="'+escapeHtml(tooltip)+'"></a>';
      }).join('');
      const sessionMarks=e.recordings.map(y=>{
        const matches=[...(e.recordingDetails.get(y)?.values()||[])];
        if(!matches.length)return '';
        const tooltip=matches.map(({release,roles,tracks})=>
          y+' (ungefärligt inspelningsår) · '+releaseTitleWithContext(release)+'\nInspelad medverkan: '+[...roles].join(', ')
          +(tracks.size?'\nLåtar: '+[...tracks].join(', '):'')).join('\n\n');
        return '<a class="bm-timeline-recording-credit bm-timeline-credit-link" style="left:'+px(y)+
          '" href="'+releaseHref(matches[0].release)+'" title="'+escapeHtml(tooltip)+
          '" aria-label="'+escapeHtml(tooltip)+'"></a>';
      }).join('');
      const writers=e.writing.map(y=>{
        const matches=[...(e.writingDetails.get(y)?.values()||[])];
        if(!matches.length)return '';
        const tooltip=matches.map(({release,roles,tracks})=>
          y+' · '+releaseTitleWithContext(release)+'\nLåtskrivarkredit: '+[...roles].join(', ')
          +(tracks.size?'\nLåtar: '+[...tracks].join(', '):'')
          +'\nDetta är inte ett belägg för spelad eller sjungen medverkan.').join('\n\n');
        return '<a class="bm-timeline-writing bm-timeline-credit-link" style="left:'+px(y)+
          '" href="'+releaseHref(matches[0].release)+'" title="'+escapeHtml(tooltip)+
          '" aria-label="'+escapeHtml(tooltip)+'"></a>';
      }).join('');
      const anchors=e.anchors.map(y=>'<i class="bm-timeline-anchor" style="left:'+px(y)+
        '" title="'+escapeHtml('Registrerat medlemsår '+y)+'"></i>').join('');
      const transitionMarks=e.transitions.map(y=>'<i class="bm-timeline-transition" style="left:'+left(y)+
        '" title="'+escapeHtml('Uppgiven avgång 2003. Övergång ungefär 2002/2003; exakt datum är okänt.')+'"></i>').join('');
      const accessible=e.p.canonical_name+'. '+e.intervals.map(x=>x[0]+'–'+x[1]).join(', ')+
        (e.transitions.length ? '. Uppgiven avgång under 2003, okänd månad.' : '')+
        '. Musikercredits: '+e.credit.join(', ')+'. Inspelningskrediter: '+e.recordings.join(', ')+'. Låtskrivarkrediter: '+e.writing.join(', ');
      return '<div class="bm-timeline-row"><a class="bm-timeline-person" href="'+personHref(e.p)+'">'+
        escapeHtml(bandMembershipDisplayName(e.p,bandId))+'</a><div class="bm-timeline-track" style="--bm-color:'+
        colors[e.role]+'" aria-label="'+escapeHtml(accessible)+'">'+grid+periods+marks+sessionMarks+writers+anchors+transitionMarks+
        '</div></div>';
    }).join('');
    // Every original album/EP/demo is visible even without any named musicians.
    // Same-year formats are grouped in one accessible tooltip to avoid overlap.
    let discographyTimelineRow='';
    if(periodReleases.length){
      const releasesByYear=new Map();
      for(const release of periodReleases){
        const year=Number(release.release_year);
        if(!releasesByYear.has(year))releasesByYear.set(year,[]);
        releasesByYear.get(year).push(release);
      }
      const pins=[...releasesByYear.entries()].sort((a,b)=>a[0]-b[0]).map(([year,records])=>{
        records.sort((a,b)=>Number(!!a.edition_of_release_id)-Number(!!b.edition_of_release_id));
        const tip=year+' · Album, EP & demos\n'+records.map(release=>
          '• '+releaseTitleWithContext(release)+' ('+(release.format||release.release_type)+')').join('\n');
        const primary=records[0];
        return '<a class="bm-timeline-release-pin" style="left:'+px(year)+'" href="'+releaseHref(primary)+
          '" title="'+escapeHtml(tip)+'" aria-label="'+escapeHtml(tip)+'">'+
          (records.length>1?'<span class="bm-timeline-pin-count">'+records.length+'</span>':'')+'</a>';
      }).join('');
      discographyTimelineRow='<div class="bm-timeline-row bm-timeline-discography-row">'+
        '<span class="bm-timeline-discography-label">Album, EP & demos</span>'+
        '<div class="bm-timeline-track" aria-label="Album, EP och demoinspelningar">'+grid+pins+'</div></div>';
    }
    // Historical studio/demo sessions have their own row, never a solid
    // release pin. An approximate 2002 recording must not become a 2002 issue.
    let sessionsTimelineRow='';
    if(recordingSessions.length){
      const sessionPins=recordingSessions.map(release=>{
        const year=Number(release.release_year);
        const tip=year+' (ca, inspelning – ej utgiven då)\n'+release.title+
          '\nDokumenterade demoinspelningar, arkivpublicerade senare. Klicka för detaljer.';
        return '<a class="bm-timeline-session-pin" style="left:'+px(year)+
          '" href="'+releaseHref(release)+'" title="'+escapeHtml(tip)+
          '" aria-label="'+escapeHtml(tip)+'"></a>';
      }).join('');
      sessionsTimelineRow='<div class="bm-timeline-row bm-timeline-discography-row bm-timeline-session-row">'+
        '<span class="bm-timeline-discography-label">Demoinspelningar (arkiv)</span>'+
        '<div class="bm-timeline-track" aria-label="Dokumenterade, ej ursprungligen utgivna inspelningar">'+grid+sessionPins+'</div></div>';
    }
    // Later reissues stay in the full discography, never appearing as new
    // original release pins in this history timeline.
    const legend=roles.map(role=>'<span class="bm-timeline-legend-item"><i style="background:'+
      colors[role]+'"></i>'+names[role]+'</span>').join('');
    return '<section class="bm-timeline" data-band-id="'+escapeHtml(bandId)+'" aria-label="Medlemstidslinje">'+
      '<header class="bm-timeline-heading"><h3>Tidslinje</h3></header>'+
      '<p class="bm-timeline-note">Heldragna staplar visar dokumenterade medlemsperioder. Översta raden visar ursprungligen utgivna album, EP och demos. En separat rad visar belagda, tidigare outgivna demoinspelningar vid deras ungefärliga inspelningsår. Stående markeringar är individuella musikercredits; konturmarkeringar anger inspelningsmedverkan och små streck visar låtskrivarkrediter. Sådana markeringar bevisar inte en sammanhängande medlemsperiod. Återutgåvor skapar inga extra utgivningsmarkeringar.</p>'+
      (isUnkinds ? '<p class="bm-timeline-note">ÖVERGÅNGEN 2002/2003: David Berlin, Jens Hagekull och Magnus Åberg är dokumenterade på studioinspelningar från cirka 2002. John Swahns uppsättning spelade på Fellini redan 20 februari 2003 och spelade enligt arkivredaktörens uppgift in demon Almost Human dessförinnan. Snuffed By The Yakuza uppgav senare att trion lämnade The Unkinds under 2003, utan att ange månad. Därför visas deras avgång som en ungefärlig övergång vid årsskiftet, inte som ett påstående om två parallella uppsättningar under 2003. Exakt datum är okänt.</p>' : '')+
      '<div class="bm-timeline-scroll" tabindex="0" aria-label="Rulla tidslinjen i sidled">'+
        '<div class="bm-timeline-canvas" style="min-width:'+Math.min(1450,Math.max(700,220+span*34))+'px">'+
          '<div class="bm-timeline-axis"><span>Musiker / utgåvor</span><div>'+axis+'</div></div>'+discographyTimelineRow+sessionsTimelineRow+rows+
        '</div></div><div class="bm-timeline-legend">'+legend+
        '<span class="bm-timeline-legend-item"><i class="bm-timeline-credit-key"></i>Musiker på utgåva (klickbar)</span>'+
        '<span class="bm-timeline-legend-item"><i class="bm-timeline-writing-key"></i>Låtskrivare (klickbar)</span>'+
        (recordingSessions.length ? '<span class="bm-timeline-legend-item"><i class="bm-timeline-session-key"></i>Demoinspelning, ej utgiven då</span><span class="bm-timeline-legend-item"><i class="bm-timeline-recording-key"></i>Inspelningskredit</span>' : '')+
        (periodReleases.length ? '<span class="bm-timeline-legend-item"><i class="bm-timeline-release-key"></i>Album / EP / demo</span>' : '')+
        '<span class="bm-timeline-legend-item"><i class="bm-timeline-period-key"></i>Medlemsperiod</span>'+
        '<span class="bm-timeline-legend-item"><i class="bm-timeline-anchor-key"></i>Enskilt medlemsår</span>'+
        (isUnkinds ? '<span class="bm-timeline-legend-item"><i class="bm-timeline-transition-key"></i>Ungefärlig övergång 2002/03</span>' : '')+
      '</div></section>';
  }

  // Show the musician's real name followed by the alias credited in this band.
  // Scope these overrides to the specific band: an alias used by the same person
  // in another project should not appear in every band's member list.
  const BAND_MEMBERSHIP_DISPLAY_NAMES = {
    '4a5ce117-ba3e-4fa0-8271-2d786c5d6db2': {
      '7f2b36c6-d1a4-42b0-a721-fe3ccf69f7b1': 'David Berlin (Lee de Parade)',
      '183ddefb-0895-45b6-a3c3-c082093f1454': 'Jens Hagekull (Felix Culpa)',
      'a1bc2a2d-a544-4a63-a0bc-180911ac9a5c': 'Dave Janney (Frank Fuentes)',
      '7e15c9bd-d0ed-42a7-9731-38ee5960b377': 'Stefan Pettersson (Dietro Quella Porta)',
      '51b8e949-0fd1-41bc-ace9-af7cae1f34cd': "Henrik Sundin (Henri D'Ranged)"
    },
    // Hærdsmälta: member-specific aliases verified in band-owned recordings.
    // Keep historical (AEBERG/BJOERK) and later (Doom/Louise) credit names.
    '3dd83d44-1db9-47a8-b5ec-930f4c41b142': {
      '515f0d06-831a-4f7c-957f-d07ef768eeeb': 'Magnus Åberg (AEBERG, Doom Paérignon)',
      '051e287e-43e6-4a31-973f-28411f782855': 'Anders Björk (BJOERK, Louise Moulderer)',
      '70504ca5-5f0d-47ee-bb6d-b9b1a8f606b2': 'Dennis Olsson (Nicolas Ruin Art)',
      '2f8d3192-d4f5-46d9-bfee-6b119dd0205d': 'Simon Wettervik (Pol Pot Roger)',
      'bb8cf4ed-3ea5-4c50-bcb6-3d55efa60edc': 'Patrik Sporrong (SPRAENG)'
      // Philippe de Nihil is currently documented only by this stage name.
      // His canonical display must remain "Philippe de Nihil", not a guessed real name.
    }
  };

  // Documented public stage names from the person_names register.
  // A band's own name credit takes precedence; ambiguous aliases require
  // a band-specific match rather than guessing.
  const PERSON_STAGE_NAMES={"00a8ebe4-af35-4062-a244-77370f0dfa8b":["AQC","Frater Kaos","Kafziel"],"04116838-80a7-44c9-81e4-22833b4fba42":["Infinite K"],"051e287e-43e6-4a31-973f-28411f782855":["BJOERK","Kahn Ibbal"],"05ff7fa0-cf6d-4383-bd71-bcc988af0b15":["Cosmarul"],"06857f40-796a-467a-a765-012c0d100c77":["Tom Terror"],"073da589-2f4d-4d4e-b9d8-2f3deeed3253":["The Road Grader"],"089e7f00-1376-45ff-b7fb-3a0ba2890b00":["EB","Fritz"],"08a4a64f-4129-4dff-8897-dd2bbb0bae20":["Nemgrá"],"0ce78fc5-8ca1-4480-9ea1-364787a448b5":["Eddie Flawless","Shit"],"10b35ceb-a1c5-4c4a-9248-054ca5fd7862":["Semen"],"1432fb62-4f46-4fd9-b94b-87553e3a012c":["A. Lillo"],"15568a85-6d99-4c16-b41f-d06e0bb73108":["Stjärnvind"],"157bc778-7589-4704-9435-79a75bf1d005":["M."],"183ddefb-0895-45b6-a3c3-c082093f1454":["Felix Culpa"],"19424b5b-7bcd-4bdc-8d4d-8fa01b84f44c":["P.J.","P.J. Vorum","PJ"],"1b71d053-3e0d-4a26-9229-e1c8c0415361":["Format"],"1bb14e4f-0c01-4fd4-9c04-76c3312e7244":["S. L."],"1e0b8815-ba46-4523-b78d-4d7ebdce512d":["Fnojan"],"1ffd6a21-eb2f-41a9-8c9b-1ab6a0f83fbc":["Romantic Rapist"],"200c5716-6a2b-47c4-a8c3-85e552864240":["Cedan"],"2133f7c9-ae0a-41c0-9ba4-ca550300a063":["John Doe"],"22ac48b9-2992-448b-ba93-cb3b1a9b411e":["Tender G"],"25fdfd55-ace3-4092-b72d-7e912751efa9":["Björn"],"2735d17f-24b6-418f-b749-f157e8b9dafe":["Henry","Henry Bowers","Kung Henry","MC Tapi"],"29bb2736-83be-4b28-bedb-695619abe398":["H."],"3062f42e-a8a7-4ef1-aee9-806a284ef0fd":["Lou Siffer"],"3840c7fc-8d4c-476a-b318-f21829c2e121":["Cuntripper","E.","Rötan"],"3e02ad49-2518-4e05-a0b6-efa5ab15d0f5":["Necrobird"],"3eaf1cf5-edfe-4427-9be3-7f0db19b8765":["Pete Stooaahl"],"3f8244e3-53b4-44a1-9b06-794bf80eecea":["Gil Yotin"],"4449b2d7-a16a-4214-8674-62c76cfb3f6c":["Niklas"],"44944b0f-3351-4bfa-a732-f0ef63b4ca8b":["Cadaver","J.","Zeke"],"4824a685-c7d0-42b9-86b2-d3b712002379":["E. Forcas","Forcas"],"4a9b08f0-b994-4355-9c80-bfed714d284b":["J.","J. Dee"],"4b757557-7143-4fd6-8857-9820dae1e38b":["Phnom","The Tall One with the Coat"],"4e9d9d45-f95d-4a5c-ae53-51cd76e87ef6":["G. Grotesque","Gottfrid Omen"],"4f454062-4873-4141-9f1a-92260b0a2d10":["Blasphemer"],"4fb4e2c7-b6ad-4a2f-ac5c-227cacfc3588":["Jägermeister","Krippe"],"4fc3a38d-d424-48c9-ab37-1405ce608d5d":["Chris Unrepentant","Crippe Gustafsson","Thrash Gordon"],"51360d81-7736-4899-b9ff-e60e45b686ed":["Joel Borg"],"515f0d06-831a-4f7c-957f-d07ef768eeeb":["AEBERG","Barefoot Baby Brown"],"51782ef3-6254-469d-91e0-33b3dd7d910f":["JT Holmström"],"52572df8-b3c0-4bf6-817f-74b0142478fc":["J.K."],"52594e3d-e29b-48f2-b253-c571e15ec847":["Stålis"],"530c8f9f-304d-45af-8134-39fc820887e0":["Drutten"],"5f04aeec-f8e3-4655-97f7-6a4cb8fe9e3a":["Larry Lethal","Thermoss"],"5fd8a71e-cff8-424e-ad6b-5e4a16623ba6":["Dr Dille"],"66fbf735-3480-4f56-b4f2-b9b688dcac37":["D.I.E.","Demon","DIE"],"69e9e397-9186-4451-9791-89e59810fee9":["Viktor"],"6b0d1006-1814-48cc-abc4-1d79101b630e":["Average Joe","J. Meggido","J. Megiddo","Jumpin' Jack Thrash"],"6b79c289-f4f6-4aa9-9c85-aa6186228ce8":["Jerka"],"6b7f4fa2-30cb-4eb2-8141-9967d9bcb412":["HORNPER"],"6bab2ee3-68b6-46c2-ae48-0be35a3f05da":["Mutilator"],"6ca1a0c1-0b91-449c-9da5-322bccd220d7":["Armageddor"],"6ece768d-c9c1-414e-b3ce-157e0a269478":["Gehenna"],"6ed72691-3fbe-4682-b911-1256440f5962":["Enforced","Forced","Gorm"],"70504ca5-5f0d-47ee-bb6d-b9b1a8f606b2":["Nicolas Ruin Art"],"73a1fd84-92c5-49ab-ae7e-1a37684f577f":["Dadze"],"73f23122-8a3d-4fd3-9a44-acea55427881":["Munchensfinxen"],"790d3bad-8e95-40e7-bbfd-aa492fc04871":["C.C.","C.C. Rockets"],"79e91be1-208e-490f-9bde-b7e7bc633b31":["Saffran"],"7c49d2e4-0758-41d8-a404-7819526d4acd":["Cult"],"7de5f791-2517-4b31-9cb0-d030ecd0b1ac":["Goathead"],"7e15c9bd-d0ed-42a7-9731-38ee5960b377":["Count Wassberg","Dietro Quella Porta","Sir Algaroj"],"7e636b6e-edc7-4d6f-99b3-39f546f06fb9":["Hell Y. Hansen"],"7f2b36c6-d1a4-42b0-a721-fe3ccf69f7b1":["Lee de Parade"],"7f3bfb2e-ed55-4e40-891b-e656fb7dd9bd":["Gilberth"],"7f4e367b-2543-4db6-be21-7172c21a9a3a":["Flodis","Flodiz"],"80bae339-257d-4b55-a13b-3216a495fe52":["Petty Theft"],"8277d19f-0ac5-434f-9028-e5025ebafeda":["Calle Rudolfsson"],"85a6f934-3239-45e8-abc8-b90a24732199":["P. Possessed","Possessor"],"8689aa81-06fa-479c-98fa-fd9019c71e87":["Set Teitan","Set Teitan 131"],"86b11d6a-621d-472b-ad05-4f7ceb214566":["Mörk","Y."],"87463051-6100-438c-b662-d9e938e7c34d":["Crowlech"],"8a1feff0-215a-41bc-be4f-9cd26f5a440d":["Anton"],"9042f90e-e1c7-49ee-adae-2bae3a8105c3":["Crack","Ghost","Tok Ghost"],"9086e429-f6fd-4025-b977-ab22470c9204":["Spakur"],"90de28f6-55df-4468-a8e7-6971adaf2abc":["Petter","Pontius"],"9107c73a-f7a3-4ab7-9cec-4709bd90089b":["Angst","Angst (Nazghor)","Gringo"],"9980ef8e-e32f-4960-9df0-52a5b198dde2":["King Antichrist"],"9b27821d-ce8c-461b-87da-0d68dd1ddc05":["Dr. Schitz"],"9b4c9cce-eb76-4750-858b-dd6b085754b2":["Asgrahim","Beast"],"a1bc2a2d-a544-4a63-a0bc-180911ac9a5c":["Frank \"Fuck You\" Fuentes","Frank Fuentes"],"a2190222-7719-4e37-916a-784b2afb8402":["Crvs","Gillerström"],"a2bb9ace-bacf-4b18-9926-41fab19281a0":["Napoleon Pukes"],"a725f4b5-bff2-4d1a-bf81-b3d562a64de2":["TG"],"a7c04b37-4fd6-4047-9159-df1350c76500":["Kalle Runeson"],"a856e938-8697-48bd-b6f5-6478b0ab4fa4":["Spine"],"a94c2afd-2cef-4ff9-a36f-bb70af316a2a":["K-Oz"],"ab71860c-95c1-45c6-bb5e-cbcc6b420fb7":["Phil In"],"abdaa6f9-5196-4e54-b13e-2506d090c948":["Sölvi Silver"],"ad1e6cf0-8501-4c29-af83-e4d9c36a43e3":["F. Feratu"],"b0b2065a-dfa5-4f4e-8ade-67d32dca7bbc":["H. Death","Hampe Death"],"b4bf4b9d-35cf-472c-abed-5a95518fa9d1":["Marre Martini"],"bb8cf4ed-3ea5-4c50-bcb6-3d55efa60edc":["Pat Splat","SPRAENG"],"bc399045-4176-450b-a8a8-927c29c95c26":["Iron Kongo"],"bd9cd3d4-8a1a-4c1e-9a9b-976a5581dcc9":["M.J."],"bfd9ceec-cb90-4766-94cf-806e1297ee2f":["Pavan"],"c6c3784c-5d1d-4400-9393-5d39ecade12e":["Uncle"],"c6f8685f-8abf-4abd-b086-92dc7b4280d4":["The One Wearing the Hat","Vargr"],"c82da2bb-737d-4b0d-93f6-de35923a3528":["Coffin","Ormen","Phantasma"],"c8ca3dee-24fb-41c6-a291-e239d89b78af":["Slummer"],"cd20003e-0b79-4a4b-ac7d-125dd2328e19":["HCF","The Old Wrinkled Man","Xemtoth","Xemtoth Bûrzthrakal"],"d446169f-839d-46b0-a067-76fcb7a99ee9":["Apollyon"],"d4c29abe-73f8-43d3-b04e-16767247ff5d":["Sir Eric Beyond"],"d81c843a-f23b-4488-85ed-1b28de597d41":["Hughin"],"d97ebf07-56ed-4467-b8fd-0cdde0766c53":["Chris C-Liber"],"df537068-d9e3-4036-8f5e-decc108f79f8":["A. Nekromonger","AE","Nekromonger"],"e0cafc14-dfac-4358-b5ca-6a14e3a69ee2":["Dr. Ted Killer Miller"],"e1c2276b-7634-4134-97b8-9fa3e0042f34":["Dead"],"e53d2578-0bc8-414e-b63a-f3e119e0b97b":["L.","Linus"],"e58cdd5f-686d-4bc6-a30e-6bd7cc8367d7":["P."],"e5b5c701-f36a-4ba0-9838-e637cd1e3867":["Ray Zår"],"e66498a5-086c-4098-9ad8-9fba0043dcf6":["Dave Grave","David Grave"],"e7a3820e-137c-4b79-ab88-deb474d7f1df":["Fjällhammer","Munhin"],"e811cdbc-c384-4b15-9d89-c89b7f40c092":["R. Meresin"],"f5ce47fd-997c-4526-9edb-d055fd29f2ec":["Anton"],"f89607c1-db10-4293-80bb-c1135351f5e9":["Dele"],"fc92cc80-80b0-41f9-a0b2-b85c00c320eb":["Nya Sampan"],"fcd272cf-c8b7-43c4-898e-1d45e0fdc43d":["Anal","Olli"]};
  function bandMembershipDisplayName(person, bandId) {
    if(!person)return '';
    const reviewed=BAND_MEMBERSHIP_DISPLAY_NAMES[bandId]?.[person.id];
    if(reviewed)return reviewed;
    const base=personDisplayName(person);
    const specific=verifiedIdentity(person)?.bandNames?.[bandId] || '';
    // Prefer the latest verified stage names returned by the public archive RPC.
    // Static names are a safe fallback for an older snapshot.
    const currentAliases=state.personNames
      .filter(item=>item.person_id===person.id && item.name_type==='stage')
      .map(item=>String(item.name||'').trim())
      .filter(Boolean);
    const candidates=currentAliases.length
      ? [...new Set(currentAliases)]
      : (PERSON_STAGE_NAMES[person.id] || []);
    let alias=specific;
    if(!alias && candidates.length===1)alias=candidates[0];
    if(!alias && candidates.length>1){
      const releaseIds=new Set(state.releaseBands.filter(link=>link.band_id===bandId).map(link=>link.release_id));
      const credited=new Set(state.releaseMembers.filter(row=>row.person_id===person.id && releaseIds.has(row.release_id))
        .map(row=>String(row.credited_as||'').trim().toLocaleLowerCase('sv')));
      alias=candidates.find(name=>credited.has(name.toLocaleLowerCase('sv'))) || '';
    }
    alias=String(alias||'').trim();
    if(!alias || alias.toLocaleLowerCase('sv')===base.toLocaleLowerCase('sv'))return base;
    if(alias.startsWith(base+' ('))return alias;
    return base+' ('+alias+')';
  }

  function renderBandMemberships(bandId, groups) {
    if (!groups.length) return '<div class="empty-state">Lineup kartläggs.</div>';
    const creditYears=releaseCreditYearsForBand(bandId);
    // The Unkinds has editor-reviewed minimum member spans based on multiple
    // contemporary lineup credits. Show those once, rather than a duplicate
    // "member" and "record credits" range on each row.
    const isUnkindsHistory=bandId==='4a5ce117-ba3e-4fa0-8271-2d786c5d6db2';
    const sections=[
      {type:'member',label:'Bandmedlemmar',open:true},
      {type:'live',label:'Livemusiker',open:false},
      {type:'guest',label:'Gäst- och studiomusiker',open:false},
      {type:'other',label:'Övriga medverkande',open:false}
    ];
    // Every band uses the same compact 3-column member row:
    // person | documented roles | ONE year/evidence label.
    // A recording credit is not itself proof of band membership.
    const memberRow=group=>{
      const p=peopleById().get(group.person_id);
      if(!p)return '';
      const kind=groupedMembershipKind(group);
      const membershipRows=(group.memberships||[]).filter(m=>membershipKind(m)===kind);
      const hasMembershipYears=membershipRows.some(m=>m.joined_year || m.left_year);
      const credited=creditYears.get(group.person_id);
      const creditSpan=credited ? String(credited.first)+(credited.first===credited.last ? '' : '–'+credited.last) : '';
      // Explicit 2009 live evidence is not evidence of a joining year.
      const liveEvidence=bandId==='002a445e-2d55-461c-bd3b-ec1f5dc67238' && ({
        '62195900-267a-4419-9c3a-20d01926096b':2009,
        'f793b2a3-b470-4e2d-8d01-b06bafb57bc9':2009
      })[group.person_id];
      let label='', span='', tooltip='';
      if(hasMembershipYears){
        const periods=[...new Set(membershipRows.filter(m=>m.joined_year || m.left_year).map(m=>{
          const first=Number(m.joined_year)||null, last=Number(m.left_year)||null;
          const compact=first && last && last!==first ? first+'–'+last : String(first||last);
          return (m.joined_precision==='approximate' || m.left_precision==='approximate' ? 'ca ':'')+compact;
        }))];
        // Preserve the manually reviewed compact ranges for The Unkinds.
        // Do not merge distinct periods for other bands: this could invent
        // continuous membership across a documented hiatus.
        span=periods.join(' · ');
        let evidence=membershipRows.some(m=>m.joined_precision==='before' || m.left_precision==='after' || m.membership_status==='unknown');
        if(isUnkindsHistory && kind==='member'){
          const joined=membershipRows.map(m=>Number(m.joined_year)).filter(y=>Number.isFinite(y)&&y>1800);
          const left=membershipRows.map(m=>Number(m.left_year)).filter(y=>Number.isFinite(y)&&y>1800);
          const first=joined.length ? Math.min(...joined) : null;
          const last=left.length ? Math.max(...left) : null;
          const approx=membershipRows.some(m=>m.joined_precision==='approximate');
          if(first && last)span=(approx?'ca ':'')+first+(last===first?'':'–'+last);
          else if(first && !last && credited?.first===first)span=String(first);
          evidence=evidence || (!!first && !last && credited?.first===first);
        }
        label=kind==='member' ? (evidence?'Belagd':'Medlem')
          : kind==='live' ? 'Live' : kind==='guest' ? 'Gäst' : 'Medverkan';
        tooltip=(evidence
          ? 'Belagd medverkan under angivet år eller period. Exakta medlemsdatum är inte alltid kända.'
          : 'Registrerad '+(kind==='member'?'medlemsperiod':'medverkan')+'. Årtalens precision beror på arkivets källor.')
          +(credited ? ' Separata individuella skivkrediter: '+creditSpan+'.' : '');
      } else if(liveEvidence){
        label='Livebelagd';
        span=String(liveEvidence);
        tooltip='Dokumenterat liveframträdande. Året fastställer inte inträde eller utträde.';
      } else if(credited){
        // The musician is credited on a record, but membership dates are unknown.
        label='Skivkredit';
        span=creditSpan;
        tooltip='Individuellt krediterad på en originalutgåva. Detta fastställer inte start- eller slutår som bandmedlem.';
      } else {
        label='';
        span='Årtal söks';
        tooltip='Det finns ännu inga belagda år för denna person i bandet.';
      }
      const period='<span class="band-member-date-evidence"><em class="band-member-period-years" title="'+
        escapeHtml(tooltip)+'"><span>'+escapeHtml(label)+'</span><strong>'+
        escapeHtml(span)+'</strong></em></span>';
      const roleParts=String(group.roles||'').split(' · ').filter(Boolean);
      let displayRole=roleParts.filter(part=>!/(?:exakt|verifierade|verifierat|slutligt|obekräftat)/i.test(part)).join(' · ');
      if(!displayRole)displayRole=roleParts.join(' · ');
      displayRole=displayRole.replace(/\\s*\\((?:ny medlem|belagd vid liveframträdande)[^)]*\\)/gi,'').trim();
      return '<a href="'+personHref(p)+'"><strong>'+escapeHtml(bandMembershipDisplayName(p,bandId))+
        '</strong><span>'+escapeHtml(displayRole||'Roll kartläggs')+'</span>'+period+'</a>';
    };
    return '<div class="band-membership-sections">'
      + '<p class="membership-note">Personer med både ordinarie medlemskap och liveinsatser visas under Bandmedlemmar. Varje rad visar namn, dokumenterade roller och en sammanfattad årsuppgift. Belagd anger dokumenterad närvaro, inte exakta medlemsdatum. Ett enskilt år innebär inte fortsatt medlemskap. Skivkredit betyder enbart att personen finns krediterad på en utgåva. Alla registrerade perioder och krediter finns kvar på sina respektive arkivsidor.</p>'
      + sections.map(section => {
        const members=groups.filter(group=>groupedMembershipKind(group)===section.type);
        if(!members.length)return '';
        let rows=members.map(memberRow).join('');
        if(section.type==='member') {
          const periods={current:[],past:[],unknown:[]};
          members.forEach(group=>periods[membershipPeriodCategory(group)].push(group));
          // For bands without a documented active/former distinction, keep
          // the familiar, uninterrupted member list.
          if(periods.current.length && (periods.past.length || periods.unknown.length)) {
            rows=[
              ['current','Pågående medlemmar'],
              ['past','Tidigare medlemmar'],
              ['unknown','Medlemsstatus ej fastställd']
            ].filter(([key])=>periods[key].length).map(([key,label])=>
              '<div class="band-member-period-label band-member-period-'+key+'">'+escapeHtml(label)+'</div>'
              + periods[key].map(memberRow).join('')
            ).join('');
          }
        }
        return '<details class="discography-section band-membership-section"'+(section.open?' open':'')+'>'
          + '<summary><span>'+escapeHtml(section.label)+'</span><strong>'+members.length+'</strong></summary>'
          + '<div class="discography-section-rows band-membership-rows"><div class="credit-list">'
          +rows+'</div></div></details>';
      }).join('')+renderBandMemberTimeline(bandId,groups,creditYears,bandTimelineTrackCreditCache.get(bandId)||[])+'</div>';
  }

  function groupedMembershipsForPerson(id) {
    const groups = new Map();
    membershipsForPerson(id).forEach(m => {
      const band = bandsById().get(m.band_id);
      const key = band ? `band:${band.id}` : `missing:${m.band_id}`;
      if (!groups.has(key)) groups.set(key, { band_id: m.band_id, band, memberships: [] });
      groups.get(key).memberships.push(m);
    });

    return [...groups.values()].map(group => {
      const memberships = [...group.memberships].sort((a,b) =>
        (a.joined_year || a.left_year || 9999) - (b.joined_year || b.left_year || 9999) ||
        (a.left_year || a.joined_year || 9999) - (b.left_year || b.joined_year || 9999)
      );
      const roles = [...new Set(memberships.map(m => roleSv(m.role || '')).filter(Boolean))];
      const periods = [...new Set(memberships.map(yearSpan).filter(Boolean))];
      const firstYear = memberships.reduce((min,m) => {
        const y = m.joined_year || m.left_year || 9999;
        return Math.min(min,y);
      },9999);
      return {
        band_id: group.band_id,
        band: group.band || bandsById().get(group.band_id),
        roles: roles.join(' · '),
        periods: periods.join(' · '),
        firstYear
      };
    }).filter(group => group.band).sort((a,b) =>
      a.firstYear - b.firstYear || a.band.canonical_name.localeCompare(b.band.canonical_name,'sv')
    );
  }

  function releasesForBand(id) {
    const ids = new Set(state.releaseBands.filter(x => x.band_id === id).map(x => x.release_id));
    return state.releases.filter(x => ids.has(x.id));
  }
  function creditsForRelease(id) { return state.releaseMembers.filter(x => x.release_id === id); }

  function claimsForEntity(type, id) {
    const ids = new Set(state.claimEntities.filter(x => x.entity_type === type && x.entity_id === id).map(x => x.claim_id));
    return state.claims.filter(c => ids.has(c.id));
  }

  function claimsForPerson(id) {
    const membershipIds = new Set(membershipsForPerson(id).map(x => x.id));
    return state.claims.filter(c => state.claimEntities.some(e => e.claim_id === c.id && ((e.entity_type === 'person' && e.entity_id === id) || (e.entity_type === 'membership' && membershipIds.has(e.entity_id)))));
  }

  function sourcesForClaims(claims) {
    const claimIds = new Set(claims.map(c => c.id));
    const sourceIds = new Set(state.claimSources.filter(cs => claimIds.has(cs.claim_id)).map(cs => cs.source_id));
    return state.sources.filter(s => sourceIds.has(s.id));
  }

  function roleSv(role = '') {
    const terms = {"member (role unresolved)":"medlem (roll ej fastställd)","performer (unspecified)":"medverkande (roll ej angiven)","band member":"bandmedlem","featured artist":"gästartist","cover artwork":"omslagsillustration","cover art":"omslagsillustration","cover design":"omslagsdesign","sleeve design":"omslagsdesign","lead guitars":"sologitarr","lead guitar":"sologitarr","rhythm guitars":"kompgitarr","rhythm guitar":"kompgitarr","backing vocals":"körsång","lead vocals":"huvudsång","guest vocals":"gästsång","all instruments":"alla instrument","co-producer":"medproducent","co-songwriting":"medverkan i låtskrivande","recorded bass":"inspelad bas","guitars":"gitarr","guitar":"gitarr","vocals":"sång","bass":"bas","drums":"trummor","keyboards":"keyboard","percussion":"slagverk","photography":"fotografi","production":"produktion","producer":"producent","mixing":"mixning","recording":"inspelning","engineering":"inspelningsteknik","engineer":"inspelningstekniker","songwriting":"låtskrivande","songwriter":"låtskrivare","lyrics":"sångtext","composition":"komposition","composer":"kompositör","contributor":"medverkande","member":"medlem","music":"musik","artwork":"illustration","design":"formgivning","programming":"programmering","synthesizers":"synthar","synthesizer":"synth","effects":"effekter","arrangements":"arrangemang","arrangement":"arrangemang","narration":"berättarröst","writer":"författare","session":"studio","guest":"gäst","additional":"extra","acoustic":"akustisk","electric":"elektrisk","female":"kvinnlig","male":"manlig","backing":"kör","lead":"solo","tracks":"spår","track":"spår","on":"på","and":"och"};
    const pattern = new RegExp("\\b(?:member \\(role unresolved\\)|performer \\(unspecified\\)|featured artist|all instruments|rhythm guitars|backing vocals|co-songwriting|cover artwork|sleeve design|rhythm guitar|recorded bass|cover design|lead guitars|guest vocals|synthesizers|arrangements|band member|lead guitar|lead vocals|co-producer|photography|engineering|songwriting|composition|contributor|programming|synthesizer|arrangement|percussion|production|songwriter|additional|cover art|keyboards|recording|narration|producer|engineer|composer|acoustic|electric|guitars|artwork|effects|session|backing|guitar|vocals|mixing|lyrics|member|design|writer|female|tracks|drums|music|guest|track|bass|male|lead|and|on)(?![a-z])", 'gi');
    return String(role).replace(pattern, match => terms[match.toLowerCase()]);
  }
  function statusSv(s) { return ({confirmed:'Bekräftad', probable:'Trolig', unconfirmed:'Obekräftad', disputed:'Omstridd', rejected:'Avfärdad'})[s] || s; }
  function sourceReliabilitySv(s) { return ({high:'Stark källa',medium:'Sekundärkälla',low:'Svag källa',unknown:'Ej bedömd'})[s] || s; }
  function relationSv(s) { return ({formed_from:'Bildades ur',renamed_to:'Bytte namn till',reformed_as:'Återbildades som',side_project:'Sidoprojekt till',successor:'Efterföljare till',predecessor:'Föregångare till',shared_lineup:'Delad lineup med',other:'Koppling till'})[s] || 'Koppling till'; }
  function relationLabelSv(r, currentBandId) {
    // The relation is directed: from_band_id (the side project) -> to_band_id (the original band).
    // The Murvipunk attribution rests on secondary evidence, so its label stays explicitly tentative.
    if (r.relation_type === 'side_project') return String(r.from_band_id) === String(currentBandId)
      ? 'Möjligt sidoprojekt till' : 'Möjligt sidoprojekt';
    return relationSv(r.relation_type);
  }
  function yearSpan(m) {
    if (!m.joined_year && !m.left_year) return 'Årtal söks';
    if (m.joined_year && m.left_year) return `${m.joined_year}${m.left_year !== m.joined_year ? `–${m.left_year}` : ''}`;
    if (m.joined_year) return m.membership_status === 'current' ? `${m.joined_year}– (pågående)` : `Från ${m.joined_year} (slutår okänt)`;
    return `Till ${m.left_year} (startår okänt)`;
  }
  function archiveTextSv(text = '') {
    const translations = {"Documented in Uppsala hard rock/metal context.":"Dokumenterad i Uppsalas hårdrocks- och metalscen.","Documented in Uppsala hard rock/metal scene":"Dokumenterad i Uppsalas hårdrocks- och metalscen.","Documented in Uppsala metal-band context.":"Dokumenterad i samband med metalband från Uppsala.","Documented in Uppsala music archive":"Dokumenterad i Uppsalas musikarkiv.","Musician in Uppsala metal scene":"Musiker i Uppsalas metalscen.","Born in Uppsala; active in multiple Uppsala bands.":"Född i Uppsala och verksam i flera Uppsala-band.","Uppsala death metal band formed in 2005 by Hampus Eriksson, Emil Svensson and Rickard Höggren after Degial of Embos split.":"Death metal-band från Uppsala, bildat 2005 av Hampus Eriksson, Emil Svensson och Rickard Höggren efter att Degial of Embos splittrades.","Uppsala glam/hard rock band formed in early 1992.":"Glam- och hårdrocksband från Uppsala, bildat i början av 1992.","Uppsala thrash metal duo formed in 2020.":"Thrash metal-duo från Uppsala, bildad 2020.","Uppsala crossover/hardcore band formed in 2007.":"Crossover- och hardcoreband från Uppsala, bildat 2007.","Uppsala death metal band formed in 2021.":"Death metal-band från Uppsala, bildat 2021.","Uppsala black/death metal band formed in 2019.":"Black- och death metal-band från Uppsala, bildat 2019.","Uppsala hardcore band formed in spring 2019.":"Hardcoreband från Uppsala, bildat våren 2019.","Uppsala death metal band active 2004-2005.":"Death metal-band från Uppsala, verksamt 2004–2005.","Uppsala hardcore/crust band formed in 1992.":"Hardcore- och crustband från Uppsala, bildat 1992.","Uppsala crust/d-beat band active 1994-1999, with a 2004 reunion recording.":"Crust- och d-beat-band från Uppsala, verksamt 1994–1999, med en återföreningsinspelning 2004.","Uppsala stoner rock band formed in 1998.":"Stonerrockband från Uppsala, bildat 1998.","Uppsala melodic hard rock band active from 1992.":"Melodiskt hårdrocksband från Uppsala, verksamt från 1992.","Uppsala melodic hard rock band active in the 1980s.":"Melodiskt hårdrocksband från Uppsala, verksamt under 1980-talet.","Uppsala death/thrash metal band active 1999–2009.":"Death- och thrash metal-band från Uppsala, verksamt 1999–2009."};
    return translations[text] || text;
  }

  function translateClaim(s='') {
    const map = [
      [/was formed in Uppsala in (\d{4})\./, 'bildades i Uppsala $1.'],
      [/was a thrash metal band from Uppsala\./, 'var ett thrash metal-band från Uppsala.'],
      [/is listed as Vocals, Guitars in/, 'är listad som sångare och gitarrist i'],
      [/is listed as Vocals in/, 'är listad som sångare i'],
      [/is listed as Guitars in/, 'är listad som gitarrist i'],
      [/is listed as Bass in/, 'är listad som basist i'],
      [/is listed as Drums in/, 'är listad som trummis i']
    ];
    let out = s;
    map.forEach(([re, rep]) => { if (re.test(out)) out = out.replace(re, rep); });
    if (out.startsWith('Desecrate released the demo Lonely Disgrace')) return 'Desecrate gav ut demon Lonely Disgrace i december 1989 och spelade enligt nuvarande källa in den i Enköping den 3 och 6 december 1989.';
    if (out.startsWith('Sarcasm was formed')) return 'Sarcasm bildades i Uppsala 1990 ur musiker med bakgrund i Third Storm och Embalmed.';
    if (out.startsWith("Sarcasm's early 1990 lineup")) return 'Sarcasms tidiga lineup 1990 bestod av Heval Bozarslan (sång), Fredrik Wallenberg (gitarr), Henrik Forslund (trummor) och Dave Janney (bas).';
    return out;
  }

  function bandHref(b) { return `#/band/${slugify(b.canonical_name)}`; }
  function personHref(p) { return `#/person/${slugify(p.canonical_name)}`; }
  // Release titles and years can collide across pressings. Use a short UUID
  // suffix only for collisions; keep all existing unique-title URLs unchanged.
  function releaseSlug(r) {
    const base=slugify(`${r.title}-${r.release_year || ''}`);
    const duplicate=state.releases.some(other=>other.id!==r.id
      && slugify(`${other.title}-${other.release_year || ''}`)===base);
    return duplicate ? base+'-'+r.id.slice(0,8) : base;
  }
  function releaseHref(r) { return '#/utgava/'+releaseSlug(r); }

  function findBand(slug) { return allBandRows().find(x => slugify(x.canonical_name) === slug); }
  function findPerson(slug) {
    // Preserve incoming links when verified duplicate profiles are merged.
    const aliases = {'john-s-swahn':'john-swahn', 'affe-piran':'afshin-affe-piran', 'spine':'lukas-hager', 'set-teitan':'davide-totaro', 'tina-gunnarsson':'tina-moller', 'henry-bowers':'nils-jansson', 'j-meggido':'joel-lindholm', 'hans-bruniusson':'hasse-bruniusson'};
    return state.people.find(x => slugify(x.canonical_name) === (aliases[slug] || slug))
      || state.people.find(x => personAliases(x).some(name => slugify(name) === slug));
  }
  function findRelease(slug) {
    // Preserve bookmarks to the earlier catalogue title after the 2026-11-07 correction.
    const aliases = {
      'live-at-fellini-uppsala-02-20-2003': 'live-at-fellini-2003-2003',
      // 2004 CD row was a duplicate of the 2002 original; preserve old bookmarks.
      'second-to-none-2004-77d6d35b': 'second-to-none-2002',
      // The digital 2004 edition no longer collides with a CD row.
      'second-to-none-2004-90d8a36f': 'second-to-none-2004'
    };
    const normalized = aliases[slug] || slug;
    return state.releases.find(x => releaseSlug(x) === normalized)
      || state.releases.find(x => slugify(`${x.title}-${x.release_year || ''}`) === normalized);
  }

  function pageHeader(kicker, title, lead = '', meta = '', extraClass = '') {
    return `<header class="page-hero${extraClass ? ' ' + escapeHtml(extraClass) : ''}">
      <div class="page-hero-inner">
        <div class="section-kicker">${escapeHtml(kicker)}</div>
        <h1>${title}</h1>
        ${lead ? `<p class="page-lead">${escapeHtml(lead)}</p>` : ''}
        ${meta ? `<div class="page-meta">${meta}</div>` : ''}
      </div>
    </header>`;
  }

  function breadcrumbs(items) {
    return `<nav class="breadcrumbs" aria-label="Brödsmulor">${items.map((x,i) => i === items.length - 1 ? `<span>${escapeHtml(x.label)}</span>` : `<a href="${x.href}">${escapeHtml(x.label)}</a><i>/</i>`).join('')}</nav>`;
  }

  function bandGaps(b) {
    const gaps = [];
    if (!b.formed_year) gaps.push('Bildningsår');
    if (!membershipsForBand(b.id).length) gaps.push('Medlemmar');
    if (!bandMedia(b) && !bandGallery(b).length) gaps.push('Bilder');
    return gaps;
  }

  function bandTipHref(b) {
    return '#/kontakt/' + encodeURIComponent(slugify(b.canonical_name));
  }

  function archiveGapsSection() {
    const candidates = uppsalaBands().map(b => ({band:b, gaps:bandGaps(b)}))
      .filter(item => item.gaps.length)
      .sort((a,b) => b.gaps.length - a.gaps.length || a.band.canonical_name.localeCompare(b.band.canonical_name, 'sv'));
    if (!candidates.length) return '';
    return `<section class="section archive-gaps">
      <div class="section-kicker">DIN KUNSKAP KAN GÖRA SKILLNAD</div>
      <div class="section-head compact-head"><h2>Hjälp oss fylla luckorna</h2><a class="text-link" href="#/kontakt">Alla tips är välkomna →</a></div>
      <p>Här saknar arkivet uppgifter eller bilder. Känner du till något om banden? Ett årtal, ett namn eller ett gammalt foto kan föra historien vidare.</p>
      <div class="gap-grid">${candidates.slice(0,6).map(({band:b,gaps}) => `<article class="gap-card">
        <h3><a href="${bandHref(b)}">${escapeHtml(b.canonical_name)}</a></h3>
        <p class="gap-label">Vi söker</p><ul>${gaps.map(gap => `<li>${escapeHtml(gap)}</li>`).join('')}</ul>
        <a class="button button-ghost" href="${bandTipHref(b)}">Jag vet mer <span aria-hidden="true">→</span></a>
      </article>`).join('')}</div>
      <p class="gap-note">Saknas i arkivet betyder att uppgiften ännu inte har registrerats här.</p>
    </section>`;
  }

  function searchText(value) {
    return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('sv');
  }

  function archiveSearch(query) {
    const terms = searchText(query).trim().split(/\s+/).filter(Boolean);
    if (!terms.length) return {bands:[], people:[], releases:[]};
    const matches = text => terms.every(term => searchText(text).includes(term));
    const people = peopleById(), bands = bandsById();
    const bandPeople = new Map(), personBands = new Map(), releasePeople = new Map(), releaseBandNames = new Map();
    const add = (map,id,value) => map.set(id,[...(map.get(id) || []),value]);
    state.memberships.forEach(m => {
      add(bandPeople,m.band_id,personSearchName(people.get(m.person_id)));
      add(personBands,m.person_id,bands.get(m.band_id)?.canonical_name || '');
    });
    state.releaseMembers.forEach(c => add(releasePeople,c.release_id,
      personSearchName(people.get(c.person_id)) + ' ' + (c.credited_as || '')));
    state.releaseBands.forEach(c => add(releaseBandNames,c.release_id,bands.get(c.band_id)?.canonical_name || ''));
    const order = (items,name) => items.sort((a,b) => {
      const q = searchText(query).trim();
      const score = item => searchText(name(item)) === q ? 0 : searchText(name(item)).startsWith(q) ? 1 : 2;
      return score(a)-score(b) || name(a).localeCompare(name(b),'sv');
    });
    return {
      bands:order(allBandRows().filter(b => matches([b.canonical_name,(b.genres || []).join(' '),b.city,b.formed_year,(bandPeople.get(b.id) || []).join(' ')].join(' '))),b=>b.canonical_name),
      people:order(state.people.filter(p => matches([personSearchName(p),(personBands.get(p.id) || []).join(' ')].join(' '))),p=>p.canonical_name),
      releases:order(state.releases.filter(r => matches([r.title,r.release_year,(releaseBandNames.get(r.id) || []).join(' '),(releasePeople.get(r.id) || []).join(' ')].join(' '))),r=>r.title)
    };
  }

  function renderSearch(initialQuery = '') {
    app.innerHTML = pageHeader('HELA ARKIVET','Sök i arkivet','Hitta band, personer och utgåvor. Sök på ett namn, en titel, en genre eller ett årtal.','','archive-search-hero')
      + '<section class="section first-section archive-search"><form class="archive-search-form" role="search">'
      + '<label class="archive-search-box" for="archive-search-input"><span class="archive-search-label">Sök i hela arkivet</span>'
      + '<span class="archive-search-control"><svg aria-hidden="true" viewBox="0 0 24 24" width="23" height="23" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></svg>'
      + '<input id="archive-search-input" type="search" placeholder="Band, person eller utgåva…" autocomplete="off" maxlength="200" enterkeyhint="search" aria-describedby="archive-search-status"></span></label>'
      + '</form><p id="archive-search-status" role="status" aria-live="polite"></p><div id="archive-search-results"></div></section>';
    const input = $('#archive-search-input');
    input.value = initialQuery.slice(0,200);
    // The search screen itself is the entry point: one click on "Sök" is enough.
    input.focus({preventScroll:true});
    const renderResults = () => {
      const query = input.value.trim(), results = archiveSearch(query);
      const total = results.bands.length + results.people.length + results.releases.length;
      $('#archive-search-status').textContent = query ? total + ' träffar: ' + results.bands.length + ' band, ' + results.people.length + ' personer, ' + results.releases.length + ' utgåvor.' : 'Börja skriva för att söka i hela arkivet.';
      const group = (title,items,row) => '<section class="search-result-group"><h2>' + title + ' <span>(' + items.length + ')</span></h2>'
        + (items.length ? '<ul>' + items.map(item=>'<li>' + row(item) + '</li>').join('') + '</ul>' : '<p class="search-no-results">Inga träffar i denna kategori.</p>') + '</section>';
      const row = (href,title,meta) => '<a href="' + href + '"><strong>' + escapeHtml(title) + '</strong><span>' + escapeHtml(meta) + '</span></a>';
      $('#archive-search-results').innerHTML = !query ? '' : !total
        ? '<div class="empty-state">Inga träffar. Prova ett kortare namn, en annan stavning eller ett annat sökord.</div>'
        : group('Band',results.bands,b=>row(bandHref(b),b.canonical_name,[isUppsalaBand(b) ? 'Uppsala-band' : 'Relaterat band',b.formed_year ? 'Bildat ' + b.formed_year : '',(b.genres || []).join(' / ')].filter(Boolean).join(' · ')))
        + group('Personer',results.people,p=>row(personHref(p),p.canonical_name,[...new Set(membershipsForPerson(p.id).map(m=>bandsById().get(m.band_id)?.canonical_name).filter(Boolean))].join(' · ')))
        + group('Utgåvor',results.releases,r=>row(releaseHref(r),r.title,[releaseBand(r.id)?.canonical_name,r.release_year].filter(Boolean).join(' · ')));
    };
    input.addEventListener('input',renderResults);
    $('.archive-search-form').addEventListener('submit',event=>{
      event.preventDefault();
      history.replaceState(null,'', '#/sok' + (input.value.trim() ? '/' + encodeURIComponent(input.value.trim()) : ''));
      renderResults();
    });
    renderResults();
  }


  // Startsidan lyfter endast lokalt klassade band med en uttrycklig
  // hårdrocks-, metal-, punk- eller hardcoregenre. En allmän rocktagg,
  // proto/postpunk utan annan kärngenre eller okänd genre räcker inte.
  function isRecentHardRockBand(b) {
    if (!b || b.archive_scope !== 'uppsala' || !isUppsalaBand(b)) return false;
    return Array.isArray(b.genres) && b.genres.some(genre => {
      const value = String(genre || '').toLowerCase()
        .replace(/[‐‑‒–—−]/g, '-')
        .replace(/\b(?:proto|post)[ -]?punk\b/g, '');
      return /\b(?:metal(?:core)?|hard\s*rock|heavy\s*rock|stoner\s*rock|doom\s*rock|sleaze\s*rock|heavy\s*psych(?:edelic\s*rock)?|hardcore|grindcore|noisegrind|noisecore|crust|d[ -]?beat|djent|grunge|screamo|death\s*n\s*roll|oi!)\b|\bpunk\b|\b(?:punkrock|trallpunk|garagepunk|synthpunk)\b/i.test(value);
    });
  }

  function recentArchiveEntries(limit = 1) {
    const localIds = new Set(uppsalaBands().map(b => b.id));
    const localPeople = uppsalaPersonIds();
    const localReleases = new Set(state.releaseBands.filter(r => localIds.has(r.band_id)).map(r => r.release_id));
    const entry = (row, type, href, detail, image = '') => ({
      id: row.id, name: row.canonical_name || row.title, type, href, detail, image,
      createdAt: row.created_at, timestamp: Date.parse(row.created_at)
    });
    const entries = [
      ...uppsalaBands().filter(isRecentHardRockBand).map(b => entry(b, 'Band', bandHref(b), (b.genres || []).join(' / '), bandMedia(b))),
      ...state.people.filter(p => localPeople.has(p.id)).map(p => entry(p, 'Person', personHref(p),
        [...new Set(membershipsForPerson(p.id).filter(m => localIds.has(m.band_id)).map(m => bandName(m.band_id)))].join(' · '), personMedia(p))),
      ...state.releases.filter(r => localReleases.has(r.id)).map(r => entry(r, 'Utgåva', releaseHref(r),
        [releaseBand(r.id)?.canonical_name, r.release_year].filter(Boolean).join(' · '), releaseMedia(r)))
    ].filter(e => Number.isFinite(e.timestamp))
      .sort((a, b) => b.timestamp - a.timestamp || a.name.localeCompare(b.name, 'sv') || a.id.localeCompare(b.id))
      ;
    return ['Band', 'Person', 'Utgåva'].flatMap(type => entries.filter(e => e.type === type).slice(0, limit));
  }


  function recentArchiveSection() {
    const all = recentArchiveEntries(20);
    const entries = ['Band', 'Person', 'Utgåva'].map(type => all.find(e => e.type === type)).filter(Boolean);
    if (!entries.length) return '';
    const dates = new Intl.DateTimeFormat('sv-SE', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Europe/Stockholm' });
    const labels = {Band:'bandet', Person:'personen', 'Utgåva':'utgåvan'};
    const groups = {Band:'banden', Person:'personerna', 'Utgåva':'utgåvorna'};
    const history = type => {
      const items = all.filter(e => e.type === type);
      return '<details class="recent-history"><summary aria-label="Visa de ' + items.length + ' senaste ' + groups[type] + '">Visa de ' + items.length + ' senaste</summary>'
        + '<ol aria-label="Senast tillagda ' + groups[type] + '">' + items.map(e => '<li><a href="' + e.href + '"><span>' + escapeHtml(e.name) + '</span>'
          + '<time datetime="' + escapeHtml(e.createdAt) + '">' + dates.format(e.timestamp) + '</time><small>' + escapeHtml(e.detail) + '</small></a></li>').join('') + '</ol></details>';
    };
    return '<section class="section home-recent" aria-labelledby="home-recent-title">'
      + '<div class="section-head compact-head"><div><div class="section-kicker">SENAST TILLAGT</div><h2 id="home-recent-title">Nytt i arkivet</h2></div><p>Band, personer och utgåvor som fått en plats i arkivet.</p></div>'
      + '<div class="recent-grid">' + entries.map(e => '<div class="recent-column"><a class="recent-card" href="' + e.href + '">'
        + '<div class="recent-art">' + (e.image ? '<img src="' + escapeHtml(e.image) + '" alt="" loading="lazy">' : '<span aria-hidden="true">' + e.type.slice(0,1) + '</span>') + '</div>'
        + '<div class="recent-copy"><div class="recent-meta"><span>Senaste ' + labels[e.type] + '</span><time datetime="' + escapeHtml(e.createdAt) + '">' + dates.format(e.timestamp) + '</time></div><h3>' + escapeHtml(e.name) + '</h3><p>' + escapeHtml(e.detail) + '</p></div><span class="recent-arrow" aria-hidden="true">↗</span></a>' + history(e.type) + '</div>').join('')
      + '</div></section>';
  }

  function renderHome() {
    const archiveBands = uppsalaBands();
    const earlyBands = [...archiveBands].sort((a,b) => (a.formed_year || 9999) - (b.formed_year || 9999)).slice(0, 6);
    const recentReleases = [...state.releases].sort((a,b) => (a.release_year || 9999) - (b.release_year || 9999)).slice(0, 6);
    const counts = archiveSummary?.claimCounts || state.claims.reduce((acc,c) => ((acc[c.status] = (acc[c.status] || 0) + 1), acc), {});

    app.innerHTML = `
      <section class="hero home-hero">
        <div class="hero-backdrop" aria-hidden="true"><div class="hero-word">UPPSALA</div><div class="hero-number">018</div></div>
        <div class="hero-inner">
          <p class="eyebrow">ETT LEVANDE ARKIV ÖVER EN SCEN</p>
          <h1>Där banden<br><span>hänger ihop.</span></h1>
          <p class="hero-lead">En växande kartläggning av Uppsalas hårdrock och metal — människorna, banden, demokassetterna och vägarna mellan dem.</p>
          <div class="hero-actions"><a class="button button-primary" href="#/sok">Sök i arkivet</a><a class="button button-ghost" href="#/band">Utforska banden</a><a class="button button-ghost" href="#/tidslinje">Se tidslinjen</a></div>
          <div class="hero-stats">
            <div><strong>${archiveBands.length}</strong><span>Uppsala-band</span></div>
            <div><strong>${uppsalaPeople().length}</strong><span>personer</span></div>
            <div><strong>${state.releases.length}</strong><span>utgåvor</span></div>
            <div><strong>${archiveSummary?.sourceCount ?? state.sources.length}</strong><span>källor</span></div>
          </div>
        </div>
      </section>

      ${recentArchiveSection()}

      ${archiveGapsSection()}

      <section class="section home-intro">
        <div class="section-kicker">UPPSALA / FRÅN 1980-TALET OCH FRAMÅT</div>
        <div class="intro-grid">
          <h2>Inte en lista.<br>En <em>historia</em> om en scen.</h2>
          <div class="intro-copy">
            <p>Arkivet följer hur musiker rörde sig mellan band, hur nya konstellationer uppstod och hur en lokal scen växte fram.</p>
            <p>Varje band, person och utgåva får en egen sida. Där samlas tidslinje, medlemskap, krediter, kopplingar och källäge utan att allt hamnar i ett enda långt flöde.</p>
          </div>
        </div>
        <div class="confidence-strip">
          <div class="confidence-card"><strong class="verified">${counts.confirmed || 0}</strong><span>bekräftade uppgifter</span></div>
          <div class="confidence-card"><strong>${counts.probable || 0}</strong><span>troliga uppgifter</span></div>
          <div class="confidence-card"><strong>${archiveSummary?.claimCount ?? state.claims.length}</strong><span>källkopplade uppgifter</span></div>
        </div>
      </section>

      <section class="section home-grid-section">
        <div class="section-head compact-head"><div><div class="section-kicker">TIDIGA KNUTPUNKTER</div><h2>Band</h2></div><a class="text-link" href="#/band">Alla band →</a></div>
        <div class="band-grid band-grid-preview">${earlyBands.map((b,i) => bandCard(b,i)).join('')}</div>
      </section>

      <section class="section home-grid-section">
        <div class="section-head compact-head"><div><div class="section-kicker">DEMOER / KASSETTER / UTGÅVOR</div><h2>Första spåren</h2></div><a class="text-link" href="#/utgavor">Alla utgåvor →</a></div>
        <div class="release-stack">${recentReleases.map(releaseRow).join('')}</div>
      </section>

      <section class="section home-grid-section archive-showcase-section">
        <div class="section-head compact-head"><div><div class="section-kicker">ORIGINALMATERIAL</div><h2>Ur bildarkivet</h2></div><span class="archive-count">${HOME_ARCHIVE_MEDIA.length} nedslag</span></div>
        ${archiveGallery(HOME_ARCHIVE_MEDIA)}
      </section>`;
  }

  function bandCard(b, i = 0) {
    const mems = membershipsForBand(b.id);
    const personIds = [...new Set(mems.map(m => m.person_id))];
    const names = personIds.slice(0,4).map(id => personBandName(peopleById().get(id),b.id));
    const extra = personIds.length > 4 ? ` +${personIds.length - 4}` : '';
    const media = bandMedia(b);
    return `<a class="band-card${media ? ' has-media' : ''}" href="${bandHref(b)}" data-index="${String(i+1).padStart(2,'0')}">
      ${media ? `<img class="band-card-image" src="${media}" alt="${escapeHtml(b.canonical_name)}" loading="lazy"><div class="band-card-shade"></div>` : ''}
      <div class="band-meta"><span>${b.formed_year ? `Bildat ${b.formed_year}` : 'Årtal söks'}</span><span>${escapeHtml(b.city || '')}</span></div>
      <h3 class="band-title">${escapeHtml(b.canonical_name)}</h3>
      <div class="band-genre">${escapeHtml((b.genres || []).join(' / '))}</div>
      <div class="band-members">${escapeHtml(names.length ? names.join(' · ') + extra : 'Lineup kartläggs')}</div>
    </a>`;
  }


  function isDeceased(p) { return Boolean(p && (p.death_year || p.death_date)); }
  function deathYear(p) { return p.death_year || (p.death_date ? Number(String(p.death_date).slice(0,4)) : null); }
  function personLifeLabel(p) {
    const year = deathYear(p);
    if (!year) return '';
    return p.birth_year ? `${p.birth_year}–${year}` : String(year);
  }

  function personDisplayName(p) {
    const original = String(p.canonical_name || '').trim();
    const match = original.match(/^(.*?)\s*\(([^()]*)\)\s*$/);
    if (!match || !isUppsalaPerson(p)) return original;
    const base = match[1].trim();
    const key = value => String(value || '').toLocaleLowerCase('sv').replace(/[^\p{L}\p{N}]/gu, '');
    const qualifier = key(match[2]);
    const isBand = qualifier && membershipsForPerson(p.id).some(m => key(bandName(m.band_id)) === qualifier);
    if (!base || !isBand) return original;
    const collision = state.people.some(other => String(other.id) !== String(p.id) &&
      key(String(other.canonical_name || '').replace(/\s*\([^()]*\)\s*$/, '').trim()) === key(base) && isUppsalaPerson(other));
    return collision ? original : base;
  }

  function personCard(p, i = 0) {
    const mems = membershipsForPerson(p.id);
    // Visa arkivets relevanta band först. Sidoprojekt får finnas med efteråt.
    // Även en gäst- eller producentkredit kan ge relevant bandnamn.
    const names = [...new Set([...personRelevantRockBands(p), ...mems.map(m => bandName(m.band_id))])];
    return `<a class="person-card" href="${personHref(p)}">
      <div class="person-card-copy"><div class="person-number">${String(i+1).padStart(2,'0')}</div><h3>${escapeHtml(personDisplayName(p))}${isDeceased(p) ? '<span class="person-deceased-mark" aria-label="Avliden" title="Avliden">†</span>' : ''}</h3><div class="person-bands">${escapeHtml(names.slice(0,3).join(' · ') || 'Koppling kartläggs')}</div>${names.length > 3 ? `<span class="person-band-more">+${names.length - 3} fler band →</span>` : ''}</div>
    </a>`;
  }


  // The archive may register an approximate recording year for previously
  // unreleased demo sessions. An online upload is not a new record release.
  function releaseListingYear(r) {
    return r.release_year || null;
  }
  function releaseListingYearLabel(r) {
    return String(releaseListingYear(r) || '—');
  }
  function releaseListingContext(r) {
    return r.id==='1b0025b5-5e7a-4c3a-bfbd-d729dcc614d7'
      ? 'Inspelat ca 2002 · upplagt på YouTube 2021 (ej utgiven demo)'
      : '';
  }

  function releaseRow(r, bandLabel, titleOverride) {
    const compact = bandLabel?.compact === true;
    const band = releaseBand(r.id);
    const credits = creditsForRelease(r.id).slice(0,4).map(x => `${personName(x.person_id)} — ${roleSv(x.role)}`);
    const cover = releaseMedia(r);
    return `<a class="release-row${cover ? ' has-cover' : ''}${compact ? ' release-row-compact' : ''}" href="${releaseHref(r)}">
      <div class="release-cover-thumb">${cover ? `<img src="${escapeHtml(cover)}" alt="${escapeHtml(r.title)}" loading="lazy">` : '<span>UHA</span>'}</div>
      <div class="release-year">${releaseListingYearLabel(r)}</div>
      <div><div class="release-title">${escapeHtml(titleOverride || r.title)}</div><span class="release-kind">${escapeHtml([r.release_type, r.format].filter(Boolean).join(' · '))}</span></div>
      ${compact ? '' : `<div class="release-band">${escapeHtml(typeof bandLabel === 'string' ? bandLabel : (band?.canonical_name || 'Band kartläggs'))}</div>`}
      ${compact ? '' : `<div class="release-credits">${escapeHtml(credits.join(' · ') || 'Krediter kartläggs')}${creditsForRelease(r.id).length > 4 ? ' …' : ''}</div>`}
    </a>`;
  }




  // A verified edition link, never a matching title alone, forms a release family.
  const DISCOGRAPHY_SECTIONS = [
    [['album','ep','demo'],'Album, EP & demos'],['single','Singlar'],
    ['split','Splits'],['compilation','Samlingsskivor & medverkan'],
    ['live','Liveutgåvor'],['rehearsal','Repetitionsinspelningar'],
    ['other','Övriga utgåvor']
  ];
  // Only explicit release relationships establish an edition family.
  // Bonus discs are attached to their album but are not marked as reissues.
  function releaseEditionGroups(releases) {
    const present=new Map(releases.map(r=>[r.id,r])),groups=new Map();
    const rootId=r=>{
      let current=r;
      const visited=new Set([r.id]);
      while(true) {
        const parentId=current.bonus_disc_of_release_id || current.edition_of_release_id;
        if(!parentId || !present.has(parentId) || visited.has(parentId)) break;
        current=present.get(parentId);
        visited.add(current.id);
      }
      return current.id;
    };
    releases.forEach(r=>{
      const id=rootId(r);
      if(!groups.has(id)) groups.set(id,[]);
      groups.get(id).push(r);
    });
    return [...groups].map(([id,items])=>{
      const primary=present.get(id);
      const byDate=(a,b)=>(releaseListingYear(a)||9999)-(releaseListingYear(b)||9999)
        || a.title.localeCompare(b.title,'sv');
      const editions=items.filter(r=>r.id===primary.id || !r.bonus_disc_of_release_id)
        .sort((a,b)=>(a.id===primary.id?-1:b.id===primary.id?1:0) || byDate(a,b));
      const bonusDiscs=items.filter(r=>r.id!==primary.id && Boolean(r.bonus_disc_of_release_id))
        .sort(byDate);
      return {primary,editions,bonusDiscs};
    }).sort((a,b)=>(releaseListingYear(a.primary)||9999)-(releaseListingYear(b.primary)||9999)
      || a.primary.title.localeCompare(b.primary.title,'sv'));
  }
  function editionDisplayLabel(r) {
    return r.edition_label || [releaseListingYear(r),r.format,r.catalog_number].filter(Boolean).join(' · ') || r.title;
  }
  function bonusDiscDisplayLabel(r) {
    return (/\bCD(?:-R|R)?\b/i.test(r.format || '') ? 'Bonus-CD' : 'Bonusmaterial') + ' · ' + r.title;
  }
  function editionLink(r, cssClass, displayTitle, currentId) {
    return '<a class="'+cssClass+(currentId===r.id?' is-current':'')+'" href="'+releaseHref(r)+'"'
      +(currentId===r.id?' aria-current="page"':'')+'>'
      +'<strong>'+escapeHtml(displayTitle)+'</strong>'
      +'<small>'+escapeHtml([releaseListingYear(r),r.format,r.catalog_number].filter(Boolean).join(' · '))
      +'</small></a>';
  }
  function discographyReleaseRow(group) {
    const title=group.editions.length>1
      ? group.primary.title.replace(/\s*\(Swedish CD5\)$/i,'') : group.primary.title;
    const overview=releaseRow(group.primary,{compact:true},title);
    const variants=group.editions.length+group.bonusDiscs.length;
    if(variants<2) return '<div class="discography-release">'+overview+'</div>';
    const titleLabel=group.bonusDiscs.length ? 'Versioner och bonusmaterial' : 'Versioner';
    return '<div class="discography-release discography-release-with-versions'+(group.bonusDiscs.length?' discography-release-with-bonus':'')+'">'+overview
      +'<details class="discography-editions"><summary><span>'+titleLabel+'</span><strong>'
      +variants+'</strong></summary><div class="discography-editions-list">'
      +group.editions.map(r=>editionLink(r,'discography-edition-link',editionDisplayLabel(r))).join('')
      +group.bonusDiscs.map(r=>editionLink(r,'discography-edition-link discography-bonus-link',bonusDiscDisplayLabel(r))).join('')
      +'</div></details></div>';
  }
  function renderBandDiscography(releases) {
    if(!releases.length) return '<div class="empty-state">Inga utgåvor registrerade ännu.</div>';
    const groups=releaseEditionGroups(releases);
    const categories=DISCOGRAPHY_SECTIONS.map(([types,label])=>({
      types: Array.isArray(types) ? types : [types],
      label,
      groups: groups.filter(g => (Array.isArray(types) ? types : [types]).includes(g.primary.release_type))
    })).filter(c=>c.groups.length);
    return '<div class="band-discography">'
      +'<p class="discography-note">Olika pressningar, nyutgåvor och kopplat bonusmaterial visas under respektive titel. Varje utgåva behåller sin egen arkivpost och låtlista.</p>'
      +categories.map(c=>'<details class="discography-section" open>'
        +'<summary><span>'+escapeHtml(c.label)+'</span><strong>'+c.groups.length+'</strong></summary>'
        +'<div class="discography-section-rows">'+c.groups.map(discographyReleaseRow).join('')+'</div>'
        +'</details>').join('')+'</div>';
  }
  function releaseVersionsPanel(r) {
    const parent=releasesById().get(r.bonus_disc_of_release_id||r.edition_of_release_id)||r;
    const primary=releasesById().get(parent.edition_of_release_id)||parent;
    const related=state.releases.filter(item=>item.id===primary.id
      || item.edition_of_release_id===primary.id
      || item.bonus_disc_of_release_id===primary.id
      || (item.bonus_disc_of_release_id && state.releases.some(edition=>
        edition.id===item.bonus_disc_of_release_id && edition.edition_of_release_id===primary.id)));
    const group=releaseEditionGroups(related).find(g=>g.primary.id===primary.id);
    if(!group || group.editions.length+group.bonusDiscs.length<2) return '';
    const title=group.bonusDiscs.length ? 'Versioner och bonusmaterial' : 'Versioner av samma utgåva';
    return '<section class="release-versions-panel" aria-label="'+title+'">'
      +'<div class="release-versions-heading"><h2>'+title+'</h2><span>'
      +(group.editions.length+group.bonusDiscs.length)+'</span></div>'
      +'<div class="release-versions-links">'
      +group.editions.map(item=>editionLink(item,'release-version-link',editionDisplayLabel(item),r.id)).join('')
      +group.bonusDiscs.map(item=>editionLink(item,'release-version-link release-bonus-link',bonusDiscDisplayLabel(item),r.id)).join('')
      +'</div></section>';
  }

  function normalizedFilterText(value) {
    return String(value || '').normalize('NFC').trim().replace(/\s+/g, ' ');
  }

  function genreFilterLabel(value) {
    return normalizedFilterText(value).toLocaleLowerCase('sv')
      .replace(/\s*\/\s*/g, ' / ')
      .split(' ').map(word => word === 'aor' ? 'AOR' : word.charAt(0).toLocaleUpperCase('sv') + word.slice(1)).join(' ');
  }

  function cityFilterLabel(value) {
    const places = normalizedFilterText(value).split('/').map(part => normalizedFilterText(part).toLocaleLowerCase('sv'))
      .filter(Boolean);
    return [...new Set(places)].sort((a,b) => a === b ? 0 : a === 'uppsala' ? -1 : b === 'uppsala' ? 1 : a.localeCompare(b,'sv'))
      .map(place => place.replace(/(^|[\s-])\p{L}/gu, letter => letter.toLocaleUpperCase('sv'))).join(' / ');
  }

  // Ett band kan höra till flera årtionden: bildningsår, känd
  // aktiv period och samtida egna utgåvor. Samlingsskivor, återutgåvor
  // och sent publicerade live-/arkivinspelningar ger inga nya aktiva år.
  // Om slutåret saknas antar vi INTE att bandet är aktivt för alltid.
  function bandActiveDecades(band, releases = []) {
    const validYear = value => {
      if (value === null || value === undefined || value === '') return null;
      const year = Number(value);
      return Number.isInteger(year) && year >= 1900 && year <= 2100 ? year : null;
    };
    const formed = validYear(band?.formed_year);
    const disbanded = validYear(band?.disbanded_year);
    const decades = new Set();
    if (formed !== null) decades.add(Math.floor(formed / 10) * 10);
    if (formed !== null && disbanded !== null && disbanded >= formed) {
      for (let year = Math.floor(formed / 10) * 10; year <= Math.floor(disbanded / 10) * 10; year += 10) {
        decades.add(year);
      }
    }

    // Originaldemos, studioalbum, EP, singlar och splitutgåvor visar
    // verklig aktivitet även när databasens disbanded_year saknas.
    // En gammal inspelning som ges ut på en senare samlingsskiva räcker inte.
    const originalTypes = new Set(['demo', 'album', 'ep', 'single', 'split']);
    for (const release of releases) {
      if (!originalTypes.has(String(release?.release_type || '').toLowerCase())) continue;
      if (!isOriginalTimelineRelease(release)) continue;
      const year = validYear(release.release_year);
      if (year === null || (formed !== null && year < formed)
        || (disbanded !== null && year > disbanded)) continue;
      decades.add(Math.floor(year / 10) * 10);
    }
    return [...decades].sort((a, b) => a - b);
  }

  // Band utan dokumenterad genre sparas i arkivet men visas inte i bandindexet.
  function hasRegisteredBandGenre(band) {
    return Array.isArray(band?.genres) && band.genres.some(genre => {
      if (typeof genre !== 'string') return false;
      const value = genre.trim().toLocaleLowerCase('sv');
      return Boolean(value) && !/^(?:unknown|unclassified|unspecified|n\/a|none|null|okänd|okänt|okänd genre|genre okänd|ej fastställd|ej angiven|ej klassificerad|saknas|[-–—?]+)$/.test(value);
    });
  }

  function renderBandIndex() {
    const bands = uppsalaBands().filter(hasRegisteredBandGenre);
    const byName = (a, b) => a.canonical_name.localeCompare(b.canonical_name, 'sv', { sensitivity: 'base' });
    const selectOptions = values => values.map(value => `<option value="${escapeHtml(value)}">${escapeHtml(value)}</option>`).join('');
    const genres = [...new Set(bands.flatMap(b => Array.isArray(b.genres) ? b.genres.map(genreFilterLabel) : []).filter(Boolean))]
      .sort((a, b) => a.localeCompare(b, 'sv'));
    const cities = [...new Set(bands.map(b => cityFilterLabel(b.city)).filter(Boolean))]
      .sort((a, b) => a.localeCompare(b, 'sv'));
    const releaseIds = new Map();
    state.releaseBands.forEach(link => {
      if (!releaseIds.has(link.band_id)) releaseIds.set(link.band_id, new Set());
      releaseIds.get(link.band_id).add(link.release_id);
    });
    const releaseCount = band => releaseIds.get(band.id)?.size || 0;
    // "Demoband" är en försiktig, arkivbaserad klassificering:
    // minst en demo, ingen känd bolagsutgåva och inga registrerade
    // album/EP/singlar/splits/samlingsskivor. Okända band exkluderas.
    const releasesByIdForFilter = byId(state.releases);
    const activeDecadesByBand = new Map(bands.map(b => [
      b.id,
      bandActiveDecades(b, [...(releaseIds.get(b.id) || [])]
        .map(id => releasesByIdForFilter.get(id)).filter(Boolean))
    ]));
    const decades = [...new Set([...activeDecadesByBand.values()].flat())].sort((a, b) => a - b);
    const publishedReleaseTypes = new Set(['album', 'ep', 'single', 'split', 'compilation']);
    const demoBandIds = new Set();
    for (const [bandId, ids] of releaseIds) {
      const releases = [...ids].map(id => releasesByIdForFilter.get(id)).filter(Boolean);
      if (releases.some(r => r.release_type === 'demo')
          && releases.every(r => r.has_registered_label === false && !publishedReleaseTypes.has(r.release_type))) {
        demoBandIds.add(bandId);
      }
    }

    app.innerHTML = `${pageHeader('BAND I ARKIVET','Band','Från tidig hårdrock och thrash till death, black och senare grenar av Uppsalas metalscen.')}
      <section class="section page-section first-section">
        <div class="index-toolbar">
          <label class="search-box"><span>Sök band</span><input id="band-search" type="search" placeholder="Namn, genre, ort eller år…" autocomplete="off"></label>
          <div class="index-count"><strong id="band-count" aria-live="polite">${bands.length}</strong> band</div>
        </div>
        <div class="band-filter-bar" aria-label="Filtrera och sortera band">
          <label class="band-filter-field"><span>Sortera</span><select id="band-sort">
            <option value="oldest">Äldsta först</option>
            <option value="newest">Nyaste först</option>
            <option value="name-asc">Namn A–Ö</option>
            <option value="name-desc">Namn Ö–A</option>
            <option value="releases">Flest utgåvor</option>
          </select></label>
          <label class="band-filter-field"><span>Genre</span><select id="band-genre"><option value="">Alla genrer</option>${selectOptions(genres)}</select></label>
          <label class="band-filter-field"><span>Verksamt årtionde</span><select id="band-decade" title="Visar band med dokumenterad verksamhet under årtiondet utifrån bildningsår, känd aktiv period eller samtida egna utgåvor. Samlingar och sena återutgåvor räknas inte som ny aktivitet."><option value="">Alla årtionden</option>${decades.map(year => `<option value="${year}">${year}-talet</option>`).join('')}</select></label>
          <label class="band-filter-field"><span>Ort</span><select id="band-city"><option value="">Alla orter</option>${selectOptions(cities)}</select></label>
        </div>
        <div class="band-filter-actions">
          <label class="band-demo-toggle" title="Band med minst en registrerad demo men inga kända bolagsutgåvor, album, EP, singlar, splittar eller samlingsskivor. Baseras på arkivets nuvarande uppgifter."><input id="band-demo-only" type="checkbox"><span>Endast demoband</span></label>
          <button class="band-filter-reset" id="band-filter-reset" type="button" hidden>Rensa filter <span aria-hidden="true">×</span></button>
        </div>
        <div class="band-grid" id="band-grid"></div>
      </section>`;

    const input = $('#band-search');
    const sort = $('#band-sort');
    const genre = $('#band-genre');
    const decade = $('#band-decade');
    const city = $('#band-city');
    const demoOnly = $('#band-demo-only');
    const reset = $('#band-filter-reset');
    const grid = $('#band-grid');
    const count = $('#band-count');

    const update = () => {
      const term = input.value.trim().toLocaleLowerCase('sv');
      const selectedGenre = genre.value;
      const selectedDecade = decade.value;
      const selectedCity = city.value;
      const filtered = bands.filter(b => {
        if (term && !`${b.canonical_name} ${(b.genres || []).join(' ')} ${b.city || ''} ${cityFilterLabel(b.city)} ${b.formed_year || ''}`.toLocaleLowerCase('sv').includes(term)) return false;
        if (selectedGenre && !(b.genres || []).some(value => genreFilterLabel(value) === selectedGenre)) return false;
        if (selectedDecade && !activeDecadesByBand.get(b.id)?.includes(Number(selectedDecade))) return false;
        if (selectedCity && cityFilterLabel(b.city) !== selectedCity) return false;
        if (demoOnly.checked && !demoBandIds.has(b.id)) return false;
        return true;
      });
      const year = b => Number(b.formed_year) >= 1900 ? Number(b.formed_year) : null;
      filtered.sort((a, b) => {
        if (sort.value === 'name-asc') return byName(a, b);
        if (sort.value === 'name-desc') return byName(b, a);
        if (sort.value === 'releases') return releaseCount(b) - releaseCount(a) || byName(a, b);
        if (sort.value === 'newest') return (year(b) ?? -Infinity) - (year(a) ?? -Infinity) || byName(a, b);
        return (year(a) ?? Infinity) - (year(b) ?? Infinity) || byName(a, b);
      });
      grid.innerHTML = filtered.length
        ? filtered.map((band, index) => bandCard(band, index)).join('')
        : '<div class="band-filter-empty"><strong>Inga band hittades.</strong><span>Prova en annan sökning eller rensa filtren.</span></div>';
      count.textContent = filtered.length;
      reset.hidden = !(term || sort.value !== 'oldest' || selectedGenre || selectedDecade || selectedCity || demoOnly.checked);
    };

    input.addEventListener('input', update);
    [sort, genre, decade, city, demoOnly].forEach(control => control.addEventListener('change', update));
    reset.addEventListener('click', () => {
      input.value = '';
      sort.value = 'oldest';
      genre.value = '';
      decade.value = '';
      city.value = '';
      demoOnly.checked = false;
      update();
      input.focus();
    });
    update();
  }


  // Supabase är primär källa för externa YouTube-länkar. Den äldre kuraterade
  // listan används som fallback för klipp som ännu inte har importerats.
  // Inget YouTube-innehåll hämtas förrän besökaren väljer att spela en video.
  let youtubeEntriesCache = null;
  function archiveYoutubeEntries() {
    if (youtubeEntriesCache && youtubeEntriesCache.mediaItems === state.mediaItems
      && youtubeEntriesCache.mediaLinks === state.mediaLinks
      && youtubeEntriesCache.releaseBands === state.releaseBands) return youtubeEntriesCache.entries;
    const curated = (window.ARCHIVE_YOUTUBE || []).filter(item => /^[A-Za-z0-9_-]{11}$/.test(item?.id || ''));
    const curatedById = new Map(curated.map(item => [item.id, item]));
    const releases = releasesById();
    const bands = bandsById();
    const releaseBands = new Map(state.releaseBands.map(link => [link.release_id, link.band_id]));
    const mediaLinksById = new Map();
    state.mediaLinks.forEach(link => {
      if (link.entity_type !== 'band' && link.entity_type !== 'release') return;
      if (!mediaLinksById.has(link.media_id)) mediaLinksById.set(link.media_id, []);
      mediaLinksById.get(link.media_id).push(link);
    });

    const parseYouTube = value => {
      try {
        const url = new URL(String(value || ''));
        if (url.protocol !== 'https:' || !['www.youtube.com', 'youtube.com', 'youtu.be', 'm.youtube.com'].includes(url.hostname)) return null;
        if (url.pathname === '/playlist' && /^[A-Za-z0-9_-]{12,64}$/.test(url.searchParams.get('list') || '')) {
          return { playlistId:url.searchParams.get('list') };
        }
        const id = url.hostname === 'youtu.be' ? url.pathname.slice(1) : url.pathname === '/watch' ? url.searchParams.get('v') : null;
        return /^[A-Za-z0-9_-]{11}$/.test(id || '') ? { id } : null;
      } catch (_) { return null; }
    };

    // Spellistor är metadata för en utgåva, inte ett extra låtklipp.
    const playlistsByRelease = new Map(), playlistsByBand = new Map();
    for (const media of state.mediaItems) {
      if (media.media_type !== 'video') continue;
      const parsed = parseYouTube(media.original_url);
      if (!parsed?.playlistId) continue;
      for (const link of mediaLinksById.get(media.id) || []) {
        if (link.entity_type === 'release') playlistsByRelease.set(link.entity_id, parsed.playlistId);
        if (link.entity_type === 'band' && !playlistsByBand.has(link.entity_id)) playlistsByBand.set(link.entity_id, parsed.playlistId);
      }
    }

    const extractTitle = (mediaTitle, band, release) => {
      let title = String(mediaTitle || '').trim();
      const bandName = band?.canonical_name || '';
      // Ta bara bort prefix när det exakt motsvarar det kopplade bandet.
      if (bandName && title.toLocaleLowerCase('sv').startsWith(bandName.toLocaleLowerCase('sv') + ' – ')) {
        title = title.slice(bandName.length + 3);
      } else if (bandName && title.toLocaleLowerCase('sv').startsWith(bandName.toLocaleLowerCase('sv') + ' - ')) {
        title = title.slice(bandName.length + 3);
      }
      const numbered = title.match(/(?:^|[–-])\s*\d{1,2}\.\s+(.+)$/);
      if (numbered) title = numbered[1];
      if (release && title.includes(' | ')) title = title.split(' | ')[0];
      if (release && /\([^()]*\d{4}[^()]*\)$/.test(title)) title = title.replace(/\s*\([^()]*\d{4}[^()]*\)$/, '');
      return title.trim() || String(mediaTitle || 'Arkivklipp');
    };
    const classify = links => {
      const labels = links.map(link => link.relation || '').join(' ').toLowerCase();
      if (/\b(interview|documentary)\b/.test(labels)) return 'interview';
      if (/\b(live|concert|historical_live_video)\b/.test(labels)) return 'live';
      if (/\b(album_stream|full_recording|album|full_release)\b/.test(labels)) return 'album';
      return 'track';
    };

    const entries = new Map();
    for (const media of state.mediaItems) {
      if (media.media_type !== 'video') continue;
      const parsed = parseYouTube(media.original_url);
      if (!parsed?.id) continue;
      const links = mediaLinksById.get(media.id) || [];
      if (!links.length) continue;
      const releaseIds = [...new Set(links.filter(link => link.entity_type === 'release').map(link => link.entity_id))].filter(id => releases.has(id));
      const bandIds = [...new Set(links.filter(link => link.entity_type === 'band').map(link => link.entity_id))].filter(id => bands.has(id));
      const curatedInfo = curatedById.get(parsed.id);
      const records = releaseIds.length
        ? releaseIds.map(releaseId => ({ releaseId, bandId:bandIds[0] || releaseBands.get(releaseId) || null }))
        : bandIds.map(bandId => ({ releaseId:null, bandId }));
      for (const record of records) {
        const band = bands.get(record.bandId);
        const release = releases.get(record.releaseId);
        const entry = {
          id:parsed.id,
          band:band ? slugify(band.canonical_name) : '',
          release:record.releaseId || null,
          title:extractTitle(media.title, band, release),
          channel:'',
          kind:classify(links),
          checked:'',
          views:null,
          sourceUrl:'https://www.youtube.com/watch?v=' + parsed.id,
          playlistId:playlistsByRelease.get(record.releaseId) || playlistsByBand.get(record.bandId) || ''
        };
        // Behåll kuraterad presentation, men inte gamla felaktiga band-/utgåvekopplingar.
        if (curatedInfo) {
          entry.title = curatedInfo.title || entry.title;
          entry.channel = curatedInfo.channel || '';
          entry.kind = curatedInfo.kind || entry.kind;
          entry.checked = curatedInfo.checked || '';
          entry.views = curatedInfo.views ?? null;
          entry.featured = curatedInfo.featured === true;
          entry.trackTitles = curatedInfo.trackTitles || [];
          entry.playlistId = entry.playlistId || curatedInfo.playlistId || '';
        }
        entries.set(parsed.id + ':' + (record.releaseId || ''), entry);
      }
    }
    // Äldre verifierade klipp utan Supabase-post går inte förlorade.
    for (const item of curated) {
      const key = item.id + ':' + (item.release || '');
      if (!entries.has(key)) entries.set(key, item);
    }
    const result = [...entries.values()];
    youtubeEntriesCache = { mediaItems:state.mediaItems, mediaLinks:state.mediaLinks, releaseBands:state.releaseBands, entries:result };
    return result;
  }

  // Videoarkivet återanvänder de källkontrollerade YouTube-kopplingarna.
  // Årtionden baseras på utgåvans år, aldrig YouTubes uppladdningsdatum.
  function archiveVideoCatalog() {
    const bands = new Map(allBandRows().map(b => [slugify(b.canonical_name), b]));
    const bandIds = bandsById();
    const releases = releasesById();
    const releaseBandIds = new Map(state.releaseBands.map(rb => [rb.release_id, rb.band_id]));
    const unique = new Map();
    archiveYoutubeEntries().forEach(item => {
      if (!/^[A-Za-z0-9_-]{11}$/.test(item?.id || '')) return;
      const release = releases.get(item.release) || null;
      const band = bands.get(item.band) || bandIds.get(releaseBandIds.get(item.release)) || null;
      const yearValue = Number(release?.release_year ?? item.year);
      const year = Number.isInteger(yearValue) && yearValue >= 1950 && yearValue <= 2100 ? yearValue : null;
      const kind = ['track','album','live','medley','interview'].includes(item.kind) ? item.kind : 'other';
      const record = {
        id:item.id, title:String(item.title || release?.title || 'Arkivklipp'), band, release,
        bandName:band?.canonical_name || String(item.band || 'Okänt band').replace(/-/g,' '),
        year, kind, channel:String(item.channel || '')
      };
      const previous = unique.get(item.id);
      if (!previous || (!isUppsalaBand(previous.band) && isUppsalaBand(band))) unique.set(item.id,record);
    });
    return [...unique.values()];
  }

  function renderVideos(initialVideoId = '') {
    const videos = archiveVideoCatalog();
    const byVideoId = new Map(videos.map(video => [video.id,video]));
    const categories = {
      track:'Låt / inspelning', album:'Hela utgåvan', live:'Live',
      medley:'Medley', interview:'Intervju', other:'Övrigt'
    };
    const decadeValues = [...new Set(videos.filter(v=>v.year).map(v=>Math.floor(v.year/10)*10))].sort((a,b)=>a-b);
    const options = decadeValues.map(y=>'<option value="' + y + '">' + y + '-talet</option>').join('');
    const bandTotal = new Set(videos.map(v=>v.band?.id || v.bandName)).size;
    app.innerHTML = pageHeader('MUSIK / FILM / ARKIV','Videor','Musik, fullängdare, liveupptagningar och sällsynta inspelningar från band i och kring Uppsalas hårdrocksscen.',
      '<span>' + videos.length.toLocaleString('sv-SE') + ' unika klipp</span><span>' + bandTotal + ' band</span>')
      + '<section class="section first-section video-page">'
      + '<aside class="archive-channel-banner" aria-label="Uppsala Hårdrocksarkiv på YouTube">'
      + '<div class="archive-channel-copy"><span class="section-kicker">VÅR EGEN YOUTUBE-KANAL</span>'
      + '<h2>Gamla demos. Ny chans att höras.</h2>'
      + '<p>Lyssna på bevarade demolåtar, rariteter och historiska inspelningar från Uppsalas hårdrocksscen. Kanalen växer i takt med arkivet. Har du gamla demos, liveinspelningar eller annat material? Var gärna med och bidra! <a href="#/kontakt">Tipsa arkivet ↗</a></p></div>'
      + '<div class="archive-channel-actions"><a class="archive-channel-visit" href="https://www.youtube.com/@UPPSALAHARDROCKSARKIV" target="_blank" rel="noopener noreferrer">▶ Besök YouTube-kanalen ↗</a>'
      + '<a class="archive-channel-subscribe" href="https://www.youtube.com/@UPPSALAHARDROCKSARKIV?sub_confirmation=1" target="_blank" rel="noopener noreferrer">Prenumerera på kanalen ↗</a></div>'
      + '</aside>'
      + '<section class="archive-playlist" aria-labelledby="archive-playlist-heading">'
      + '<div class="archive-playlist-header"><div><span class="section-kicker">ARKIVETS SPELLISTOR / STAINED RED</span>'
      + '<h2 id="archive-playlist-heading">Stained Red – Complete Archive</h2>'
      + '<p>Skivor, rariteter och liveklipp från 1998–2006, samlade från olika YouTube-kanaler. Spellistan uppdateras när vi hittar fler inspelningar.</p></div>'
      + '<a class="archive-playlist-link" target="_blank" rel="noopener noreferrer" href="https://www.youtube.com/playlist?list=PLIeK5vAGnSxw">Öppna spellistan på YouTube ↗</a></div>'
      + '<div class="archive-playlist-player" id="archive-playlist-player">'
      + '<button class="archive-playlist-load" type="button" id="archive-playlist-load" aria-label="Spela upp Stained Reds YouTube-spellista">▶ SPELA SPELLISTAN <span>STAINED RED</span></button></div>'
      + '<p class="archive-playlist-privacy">Spelaren hämtas från YouTube först när du klickar på Spela. Videorna ligger kvar hos sina ursprungliga uppladdare.</p>'
      + '</section>'
      + '<div class="video-roulette" id="video-roulette">'
      + '<div class="video-roulette-top"><div><span class="section-kicker">HÅRDROCKSROULETTE / TIDSMASKINEN</span><h2>Slumpa ett fynd.</h2>'
      + '<p>Välj ett årtionde nedan, tryck på knappen och se var i musikhistorien du hamnar. Årtal avser utgåvan, inte videons uppladdning.</p></div>'
      + '<div class="video-roulette-actions"><button class="button button-primary video-roulette-button" type="button" id="video-random">▶ ÖVERRASKA MIG</button>'
      + '<button class="button button-ghost video-marathon-start" type="button" id="video-marathon-start">♫ STARTA ARKIVMARATON</button></div></div>'
      + '<div class="video-journey" aria-label="Din upptäcktsrunda">'
      + '<div class="video-journey-info"><strong id="video-journey-count">0 klipp upptäckta</strong><span id="video-journey-bands">0 band upptäckta</span></div>'
      + '<div class="video-journey-controls"><button type="button" id="video-back" disabled>← Tillbaka</button><button type="button" id="video-forward" disabled>Framåt →</button><button type="button" id="video-restart">Börja om ↺</button></div>'
      + '<div class="video-journey-progress" aria-hidden="true"><span id="video-journey-bar"></span></div></div>'
      + '<div class="video-marathon" id="video-marathon" hidden>'
      + '<div class="video-marathon-copy"><span class="section-kicker">ARKIVMARATON / FEM FYND</span><strong id="video-marathon-status" role="status">Klipp 1 av 5</strong>'
      + '<span id="video-marathon-band">Fem olika band. Fem oväntade stopp.</span></div>'
      + '<div class="video-marathon-controls"><button type="button" id="video-marathon-next">Nästa klipp →</button><button type="button" id="video-marathon-stop">Avsluta ✕</button></div>'
      + '<div class="video-marathon-progress" id="video-marathon-progress" aria-label="Maratonets framsteg"></div>'
      + '</div>'
      + '<div class="video-spotlight" id="video-spotlight" aria-live="polite"></div></div>'
      + '<div class="video-catalog-head"><div><span class="section-kicker">UTFORSKA ARKIVET</span><h2>Alla videor</h2></div><p id="video-count" role="status"></p></div>'
      + '<div class="video-filters">'
      + '<label class="video-field video-field-search"><span>Sök band, låt eller utgåva</span><input id="video-search" type="search" maxlength="160" placeholder="Exempel: Watain, demo, live…" autocomplete="off"></label>'
      + '<label class="video-field"><span>Videotyp</span><select id="video-type"><option value="">Alla typer</option><option value="track">Låtar</option><option value="album">Hela utgåvor</option><option value="live">Live</option><option value="medley">Medley</option><option value="interview">Intervjuer</option><option value="other">Övrigt</option></select></label>'
      + '<label class="video-field"><span>Tidsmaskin · utgåveår</span><select id="video-decade"><option value="">Alla årtionden</option>' + options + '<option value="unknown">Okänt år</option></select></label>'
      + '<label class="video-field"><span>Sortera</span><select id="video-order"><option value="old">Äldsta först</option><option value="new">Nyaste först</option><option value="band">Band A–Ö</option></select></label>'
      + '<button class="video-reset" type="button" id="video-reset">Rensa filter ↺</button></div>'
      + '<div class="video-grid" id="video-grid"></div>'
      + '<div class="video-more-wrap"><button class="button button-ghost" type="button" id="video-more">Visa fler videor ↓</button></div>'
      + '<p class="video-archive-note">Videorna ligger kvar på YouTube och laddas här först när du väljer att spela upp dem. Saknas något? <a href="#/kontakt">Tipsa arkivet.</a></p>'
      + '</section>';
    const curatedPlaylistButton = $('#archive-playlist-load');
    if (curatedPlaylistButton) curatedPlaylistButton.addEventListener('click', () => {
      const player = $('#archive-playlist-player');
      if (!player) return;
      const frame = document.createElement('iframe');
      frame.title = 'Stained Red – Complete Archive (1998–2006), YouTube-spellista';
      frame.src = 'https://www.youtube-nocookie.com/embed/videoseries?list=PLIeK5vAGnSxw&autoplay=1';
      frame.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
      frame.allowFullscreen = true;
      frame.loading = 'lazy';
      player.replaceChildren(frame);
    });
    const search = $('#video-search'), type = $('#video-type'), decade = $('#video-decade'), order = $('#video-order');
    const grid = $('#video-grid'), spotlight = $('#video-spotlight'), roulette = $('#video-random'), more = $('#video-more');
    const marathonStart = $('#video-marathon-start'), marathonArea = $('#video-marathon');
    const marathonNext = $('#video-marathon-next'), marathonStop = $('#video-marathon-stop');
    const marathonStatus = $('#video-marathon-status'), marathonBand = $('#video-marathon-band'), marathonProgress = $('#video-marathon-progress');
    let marathonQueue = [], marathonIndex = -1;
    const bandKey = video => String(video.band?.id || video.bandName).toLocaleLowerCase('sv');
    const updateMarathon = () => {
      const active = marathonQueue.length > 0 && marathonIndex >= 0;
      marathonArea.hidden = !active;
      const availableBands = new Set(filtered.map(bandKey)).size;
      marathonStart.disabled = availableBands < 2;
      marathonStart.title = availableBands < 2 ? 'Välj ett urval med minst två olika band' : 'Fem slumpade klipp från olika band';
      if (!active) return;
      marathonStatus.textContent = 'Klipp ' + (marathonIndex + 1) + ' av ' + marathonQueue.length;
      marathonBand.textContent = marathonQueue[marathonIndex].bandName + ' · ' + (marathonQueue.length - marathonIndex - 1) + ' fynd kvar';
      marathonNext.textContent = marathonIndex >= marathonQueue.length - 1 ? 'MARATONET KLART ✓' : 'NÄSTA KLIPP →';
      marathonNext.disabled = marathonIndex >= marathonQueue.length - 1;
      marathonProgress.innerHTML = marathonQueue.map((video,i) => '<span class="' + (i < marathonIndex ? 'is-complete' : i === marathonIndex ? 'is-current' : '') + '" aria-hidden="true"></span>').join('');
      marathonProgress.setAttribute('aria-label', (marathonIndex + 1) + ' av ' + marathonQueue.length + ' klipp');
    };
    const endMarathon = () => { marathonQueue = []; marathonIndex = -1; updateMarathon(); };
    // Local-only discovery progress, with safe fallback when browser storage is disabled.
    const journeyStorageKey = 'uppsala-hardrocksarkiv-videojourney-v1';
    const savedJourney = (() => {
      try {
        const value = JSON.parse(localStorage.getItem(journeyStorageKey) || 'null');
        return value && Array.isArray(value.seen) && Array.isArray(value.journey) ? value : null;
      } catch { return null; }
    })();
    const seen = new Set((savedJourney?.seen || []).filter(id => byVideoId.has(id)));
    const journey = (savedJourney?.journey || []).filter(id => byVideoId.has(id)).slice(-1500);
    let journeyIndex = journey.length
      ? Math.max(0, Math.min(Number.isInteger(savedJourney?.index) ? savedJourney.index : journey.length - 1, journey.length - 1))
      : -1;
    const persistJourney = () => {
      try {
        localStorage.setItem(journeyStorageKey, JSON.stringify({
          seen:[...seen], journey, index:journeyIndex
        }));
      } catch { /* The roulette still works when storage is unavailable. */ }
    };
    let filtered = [], displayed = 24, selected = byVideoId.get(journey[journeyIndex]) || null;
    const back = $('#video-back'), forward = $('#video-forward'), restart = $('#video-restart');
    const journeyCount = $('#video-journey-count'), journeyBands = $('#video-journey-bands'), journeyBar = $('#video-journey-bar');
    const updateJourney = () => {
      const discoveredBands = new Set([...seen].map(id => byVideoId.get(id)?.band?.id || byVideoId.get(id)?.bandName).filter(Boolean)).size;
      const unseenInFilter = filtered.filter(video => !seen.has(video.id)).length;
      journeyCount.textContent = seen.size.toLocaleString('sv-SE') + ' av ' + videos.length.toLocaleString('sv-SE') + ' klipp upptäckta';
      journeyBands.textContent = discoveredBands.toLocaleString('sv-SE') + ' av ' + bandTotal.toLocaleString('sv-SE') + ' band';
      journeyBar.style.width = (videos.length ? Math.min(100, seen.size / videos.length * 100) : 0) + '%';
      roulette.disabled = unseenInFilter === 0;
      const filtersActive = Boolean(search.value.trim() || type.value || decade.value);
      roulette.textContent = !filtered.length ? 'INGA KLIPP ATT SLUMPA' : unseenInFilter
        ? '▶ ÖVERRASKA MIG · ' + unseenInFilter.toLocaleString('sv-SE') + ' KVAR' + (filtersActive ? ' I URVALET' : '')
        : 'ALLA KLIPP I URVALET UPPTÄCKTA ✓';
      roulette.title = filtersActive ? unseenInFilter + ' oupptäckta klipp inom nuvarande filter (' + filtered.length + ' klipp i urvalet).' : unseenInFilter + ' oupptäckta klipp i hela arkivet.';
      back.disabled = journeyIndex <= 0;
      forward.disabled = journeyIndex >= journey.length - 1;
      restart.disabled = seen.size === 0;
    };
    const sv = (a,b) => a.localeCompare(b,'sv',{sensitivity:'base'});
    const kindName = video => categories[video.kind] || categories.other;
    const meta = video => [video.release?.title, video.year || 'År okänt'].filter(Boolean).join(' · ');
    const safeVideoLink = video => 'https://www.youtube.com/watch?v=' + video.id;

    const feature = (video, remember = true) => {
      if (!video) {
        selected = null;
        spotlight.innerHTML = '<div class="video-spotlight-empty">Inga klipp matchar dina filter. Prova en annan tidsresa.</div>';
        updateJourney();
        return;
      }
      selected = video;
      seen.add(video.id);
      if (remember && journey[journeyIndex] !== video.id) {
        journey.splice(journeyIndex + 1);
        journey.push(video.id);
        journeyIndex = journey.length - 1;
      }
      persistJourney();
      updateJourney();
      const bandUrl = video.band ? bandHref(video.band) : '';
      const releaseUrl = video.release ? releaseHref(video.release) : '';
      spotlight.innerHTML = '<div class="video-feature-copy">'
        + '<span class="video-feature-label">ARKIVFYND <span aria-hidden="true">✦</span> ' + escapeHtml(kindName(video)) + '</span>'
        + '<h3>' + escapeHtml(video.title) + '</h3>'
        + '<p class="video-feature-band">' + escapeHtml(video.bandName) + '</p>'
        + '<p class="video-feature-meta">' + escapeHtml(meta(video)) + '</p>'
        + '<div class="video-feature-links">'
        + (bandUrl ? '<a href="' + bandUrl + '">Bandsida ↗</a>' : '')
        + (releaseUrl ? '<a href="' + releaseUrl + '">Utgåvan ↗</a>' : '')
        + '<a href="' + safeVideoLink(video) + '" target="_blank" rel="noopener noreferrer">YouTube ↗</a>'
        + '<button type="button" id="video-share">Kopiera arkivlänk ↗</button></div>'
        + (video.channel ? '<p class="video-feature-channel">YouTube-kanal: ' + escapeHtml(video.channel) + '</p>' : '')
        + '</div><div class="video-feature-media"><div class="youtube-preview" data-youtube-id="' + video.id + '">'
        + '<button type="button" class="youtube-play" aria-label="' + escapeHtml('Spela '+ video.title) + '">'
        + '<span aria-hidden="true">▶</span><strong>' + escapeHtml(video.title) + '</strong>'
        + '<span>Spela videon</span><img class="youtube-thumbnail" src="https://i.ytimg.com/vi/' + video.id + '/hqdefault.jpg" alt="" loading="lazy" referrerpolicy="no-referrer">'
        + '</button></div></div>';
      $('#video-share')?.addEventListener('click', async event => {
        const url = location.href.split('#')[0] + '#/videor/' + video.id;
        try {
          if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
          await navigator.clipboard.writeText(url);
          event.currentTarget.textContent = 'Länken kopierad ✓';
        } catch (e) {
          window.prompt('Kopiera länken till arkivklippet:', url);
        }
      });
      bindYoutubePreviews();
      $$('.video-card').forEach(card=>card.classList.toggle('is-current',card.dataset.videoId===video.id));
    };
    const card = video => '<button type="button" class="video-card' + (selected?.id===video.id ? ' is-current' : '') + '" data-video-id="' + video.id + '" aria-label="' + escapeHtml('Visa '+video.title+' med '+video.bandName) + '">'
      + '<span class="video-card-media"><img loading="lazy" src="https://i.ytimg.com/vi/' + video.id + '/mqdefault.jpg" alt="">'
      + '<span class="video-card-play" aria-hidden="true">▶</span><span class="video-card-kind">' + escapeHtml(kindName(video)) + '</span></span>'
      + '<span class="video-card-copy"><span class="video-card-band">' + escapeHtml(video.bandName) + '</span>'
      + '<strong>' + escapeHtml(video.title) + '</strong><small>' + escapeHtml(meta(video)) + '</small></span></button>';
    const updateGrid = () => {
      grid.innerHTML = filtered.length
        ? filtered.slice(0,displayed).map(card).join('')
        : '<div class="video-empty">Inga videor matchar sökningen. Testa färre filter.</div>';
      $('#video-count').textContent = filtered.length.toLocaleString('sv-SE') + ' videor · visar ' + Math.min(displayed,filtered.length).toLocaleString('sv-SE');
      more.hidden = filtered.length <= displayed;
    };
    const update = (reset = true) => {
      if (reset) displayed = 24;
      const query = search.value.trim().toLocaleLowerCase('sv');
      const decadeFilter = decade.value;
      filtered = videos.filter(video => (!type.value || video.kind===type.value)
        && (!decadeFilter || (decadeFilter==='unknown' ? !video.year : video.year && Math.floor(video.year/10)*10===Number(decadeFilter)))
        && (!query || [video.title,video.bandName,video.release?.title,video.channel,String(video.year || '')]
          .join(' ').toLocaleLowerCase('sv').includes(query)));
      filtered.sort((a,b) => order.value==='band'
        ? sv(a.bandName,b.bandName) || sv(a.title,b.title)
        : order.value==='new'
          ? (b.year || -1)-(a.year || -1) || sv(a.bandName,b.bandName)
          : (a.year || 9999)-(b.year || 9999) || sv(a.bandName,b.bandName));
      if (!selected || !filtered.some(video=>video.id===selected.id)) {
        // Ett stabilt dagens fynd, slumpknappen ger därefter nya överraskningar.
        const day = Math.floor(Date.now()/86400000);
        feature(filtered.length ? filtered[(day * 7919) % filtered.length] : null);
      }
      updateGrid();
      updateJourney();
      updateMarathon();
    };
    [search,type,decade,order].forEach(input=>input.addEventListener(input===search ? 'input' : 'change',()=>{endMarathon();update();}));
    $('#video-reset').addEventListener('click',()=>{
      search.value='';type.value='';decade.value='';order.value='old';selected=null;endMarathon();update();search.focus();
    });
    const randomDiscovery = () => {
      const unseen = filtered.filter(video => !seen.has(video.id));
      if (!unseen.length) return;
      feature(unseen[Math.floor(Math.random() * unseen.length)]);
      updateGrid();
    };
    roulette.addEventListener('click',()=>{endMarathon();randomDiscovery();});
    // Five genuinely different bands, sampled from the active video filters.
    // A queue only advances after the visitor chooses the next discovery.
    marathonStart.addEventListener('click',()=>{
      const shuffled = [...filtered];
      for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i],shuffled[j]] = [shuffled[j],shuffled[i]];
      }
      const pickedBands = new Set();
      marathonQueue = shuffled.filter(video=>{
        const key = bandKey(video);
        if (pickedBands.has(key) || pickedBands.size >= 5) return false;
        pickedBands.add(key);
        return true;
      });
      if (marathonQueue.length < 2) { endMarathon(); return; }
      marathonIndex = 0;
      feature(marathonQueue[marathonIndex]);
      updateGrid();
      updateMarathon();
      spotlight.scrollIntoView({behavior:'smooth',block:'nearest'});
    });
    marathonNext.addEventListener('click',()=>{
      if (marathonIndex < 0 || marathonIndex >= marathonQueue.length - 1) return;
      marathonIndex++;
      feature(marathonQueue[marathonIndex]);
      updateGrid();
      updateMarathon();
      spotlight.scrollIntoView({behavior:'smooth',block:'nearest'});
    });
    marathonStop.addEventListener('click',endMarathon);
    back.addEventListener('click',()=>{
      if (journeyIndex <= 0) return;
      endMarathon();
      journeyIndex--;
      feature(byVideoId.get(journey[journeyIndex]),false);
      updateGrid();
    });
    forward.addEventListener('click',()=>{
      if (journeyIndex >= journey.length - 1) return;
      endMarathon();
      journeyIndex++;
      feature(byVideoId.get(journey[journeyIndex]),false);
      updateGrid();
    });
    restart.addEventListener('click',()=>{
      endMarathon();
      seen.clear(); journey.length = 0; journeyIndex = -1;
      persistJourney();
      selected = null;
      randomDiscovery();
      updateJourney();
    });
    grid.addEventListener('click',event=>{
      const button=event.target.closest('button[data-video-id]');
      const video=byVideoId.get(button?.dataset.videoId);
      if (!video) return;
      endMarathon();
      feature(video);
      updateGrid();
      spotlight.scrollIntoView({behavior:'smooth',block:'center'});
    });
    more.addEventListener('click',()=>{displayed+=24;updateGrid();});
    if (initialVideoId && byVideoId.has(initialVideoId)) selected = byVideoId.get(initialVideoId);
    update();
    if (selected) feature(selected);

  }

  function spotifyLink(band, releaseId) {
    const data = window.ARCHIVE_SPOTIFY || {};
    const release = releaseId ? data.releases?.[releaseId] : null;
    const id = releaseId ? release?.id : data.artists?.[slugify(band?.canonical_name || '')];
    if (!/^[A-Za-z0-9]{22}$/.test(id || '')) return '';
    return '<a class="spotify-link" href="https://open.spotify.com/' + (releaseId ? 'album/' : 'artist/') + id
      + '" target="_blank" rel="noopener noreferrer">' + (releaseId ? 'Öppna utgåvan på Spotify ↗' : 'Lyssna på Spotify ↗')
      + '</a>' + (release?.note ? '<small class="spotify-edition">' + escapeHtml(release.note) + '</small>' : '');
  }

  function youtubeItems(band, releaseId) {
    const items = archiveYoutubeEntries().filter(item => /^[A-Za-z0-9_-]{11}$/.test(item.id)
      && (releaseId ? item.release === releaseId : item.band === slugify(band?.canonical_name || '') && !item.multipleArtists));
    const curatedOrder = new Map((window.ARCHIVE_YOUTUBE || []).map((item, index) => [item.id, index]));
    return [...new Map(items.map(item=>[item.id,item])).values()].sort((a,b) =>
      (curatedOrder.get(a.id) ?? Infinity) - (curatedOrder.get(b.id) ?? Infinity)
      || String(a.title || '').localeCompare(String(b.title || ''), 'sv')
    );
  }

  function youtubeTrackLink(releaseId, title) {
    const normalize = value => String(value || '').normalize('NFC').toLocaleLowerCase('sv').trim().replace(/\s+/g,' ');
    const item = youtubeItems(null,releaseId).find(item => (item.kind === 'track' || item.kind === 'medley') && [item.title,...(item.trackTitles || [])].some(value=>normalize(value) === normalize(title)));
    return item ? '<a class="youtube-track-link" href="https://www.youtube.com/watch?v=' + item.id
      + '" target="_blank" rel="noopener noreferrer" aria-label="' + escapeHtml(title + ' på YouTube (öppnas i ny flik)') + '">YouTube ↗</a>' : '';
  }

  // Slumpa en låt jämnt över de registrerade klippen. Undvik upprepning vid byte.
  function pickRandomYoutubeSong(songs, previousId = '') {
    const choices = songs.length > 1 ? songs.filter(item => item.id !== previousId) : songs;
    if (!choices.length) return null;
    return choices[Math.floor(Math.random() * choices.length)];
  }

  function youtubePreviewMarkup(featured) {
    return '<div class="youtube-preview" data-youtube-id="' + featured.id
      + '"><button type="button" class="youtube-play" aria-label="'
      + escapeHtml('Spela ' + featured.title) + '"><span aria-hidden="true">▶</span><strong>'
      + escapeHtml(featured.title)
      + '</strong><span>Klicka för att ladda videon</span><img class="youtube-thumbnail" src="https://i.ytimg.com/vi/'
      + featured.id + '/hqdefault.jpg" alt="" loading="lazy" referrerpolicy="no-referrer"></button></div>'
      + '<p class="youtube-caption">' + (featured.kind === 'track'
        ? 'Slumpmässigt låtklipp ur arkivet.'
        : featured.kind === 'medley' ? 'Verifierat klipp med flera låtar.' : 'Verifierad inspelning av utgåvan.')
      + (featured.channel ? ' Kanal: ' + escapeHtml(featured.channel) + '.' : '') + '</p>';
  }

  function youtubeSection(band, releaseId) {
    const items = youtubeItems(band, releaseId);
    if (!items.length) return '';
    const playlistId = items.find(item => /^[A-Za-z0-9_-]{12,64}$/.test(item.playlistId || ''))?.playlistId || '';
    const playlistLink = playlistId ? '<p class="youtube-caption"><a href="https://www.youtube.com/playlist?list=' + playlistId + '" target="_blank" rel="noopener noreferrer">Öppna albumets spellista på YouTube ↗</a></p>' : '';
    const songs = items.filter(item => item.kind === 'track');
    const featured = pickRandomYoutubeSong(songs)
      || items.find(item => item.featured === true)
      || items.find(item => item.kind === 'album')
      || items.find(item => item.kind === 'medley')
      || items[0];
    // Även om förhandsvisningen slumpas är hela videolistan och albumspellistan kvar.
    const videoLinks = songs.length > 1
      ? '<div class="youtube-video-links"><h3>Videor från utgåvan (' + songs.length + ')</h3><ul>'
        + songs.map(item => '<li><a href="https://www.youtube.com/watch?v=' + item.id
          + '" target="_blank" rel="noopener noreferrer"><span aria-hidden="true">▶</span> '
          + escapeHtml(item.title) + ' <span aria-hidden="true">↗</span></a></li>').join('')
        + '</ul></div>'
      : '';
    return '<section class="content-section youtube-section" data-youtube-band="' + escapeHtml(slugify(band?.canonical_name || ''))
      + '" data-youtube-release="' + escapeHtml(releaseId || '') + '"><h2>Lyssna på YouTube</h2>'
      + '<div class="youtube-featured" aria-live="polite">' + youtubePreviewMarkup(featured) + '</div>'
      + (songs.length > 1
        ? '<div class="youtube-random-controls"><button type="button" class="youtube-shuffle" aria-label="Slumpa en annan låt">↻ Slumpa en annan låt</button><span>Visar en slumpmässig låt</span></div>'
        : '')
      + videoLinks + playlistLink + '</section>';
  }

  function bindYoutubePreviews() {
    $$('.youtube-preview button').forEach(button => {
      if (button.dataset.youtubeBound) return;
      button.dataset.youtubeBound = '1';
      button.addEventListener('click', () => {
        const holder = button.parentElement;
        const id = holder.dataset.youtubeId;
        if (!/^[A-Za-z0-9_-]{11}$/.test(id)) return;
        const frame = document.createElement('iframe');
        frame.src = 'https://www.youtube-nocookie.com/embed/' + id + '?autoplay=1';
        frame.title = button.getAttribute('aria-label');
        frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
        frame.allowFullscreen = true;
        frame.referrerPolicy = 'strict-origin-when-cross-origin';
        holder.replaceChildren(frame);
      });
    });
    $$('.youtube-shuffle').forEach(button => {
      if (button.dataset.youtubeBound) return;
      button.dataset.youtubeBound = '1';
      button.addEventListener('click', () => {
        const section = button.closest('.youtube-section');
        if (!section) return;
        const releaseId = section.dataset.youtubeRelease;
        const band = !releaseId ? allBandRows().find(b => slugify(b.canonical_name) === section.dataset.youtubeBand) : null;
        const songs = youtubeItems(band, releaseId || undefined).filter(item => item.kind === 'track');
        const slot = section.querySelector('.youtube-featured');
        if (!slot || songs.length < 2) return;
        const currentId = slot.querySelector('.youtube-preview')?.dataset.youtubeId || '';
        const next = pickRandomYoutubeSong(songs, currentId);
        if (!next) return;
        // Ersätt även en pågående iframe så att den förra videon slutar spela.
        slot.innerHTML = youtubePreviewMarkup(next);
        bindYoutubePreviews();
      });
    });
  }

  // Historical concerts are published through a narrow RPC, never the private research tables.
  function bandConcertMarkup(event) {
    const rawDate = typeof event.event_date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(event.event_date) ? event.event_date : '';
    const dateLabel = rawDate || String(event.event_year || 'Årtal saknas');
    const date = rawDate ? '<time datetime="' + escapeHtml(rawDate) + '">' + escapeHtml(rawDate) + '</time>' : escapeHtml(dateLabel);
    const venue = typeof event.venue === 'string' && event.venue.trim() ? event.venue.trim() : 'Spelställe ej dokumenterat';
    const city = typeof event.city === 'string' ? event.city.trim() : '';
    const rawCountry = typeof event.country === 'string' ? event.country.trim() : '';
    const country = rawCountry.toLowerCase() === 'sweden' ? 'Sverige' : rawCountry;
    const location = [city, country].filter(Boolean).join(', ');
    const otherBands = (Array.isArray(event.other_bands) ? event.other_bands : [])
      .filter(name => typeof name === 'string' && name.trim())
      .map(name => name.trim());
    const isConfirmed = event.verification_status === 'confirmed';
    const hasSetlistSource = (Array.isArray(event.sources) ? event.sources : [])
      .some(source => typeof source.url === 'string' && /^https?:\/\/(?:www\.)?setlist\.fm\//i.test(source.url));
    const evidenceStatus = isConfirmed ? 'Dokumenterad'
      : hasSetlistSource ? 'Registrerad på setlist.fm'
      : 'Källuppgift under granskning';
    const uncertaintyNote = typeof event.uncertainty_note === 'string' ? event.uncertainty_note.trim() : '';
    const sources = (Array.isArray(event.sources) ? event.sources : [])
      .filter(source => typeof source.url === 'string' && /^https?:\/\//i.test(source.url))
      .map(source => '<a href="' + escapeHtml(source.url) + '" target="_blank" rel="noopener noreferrer">' + escapeHtml(source.title || 'Visa källa') + '</a>')
      .join('');
    return '<details class="band-concert">'
      + '<summary class="band-concert-summary">'
      + '<span class="band-concert-date">' + date + '</span>'
      + '<span class="band-concert-headline" title="' + escapeHtml([venue,location].filter(Boolean).join(' · ')) + '"><strong>' + escapeHtml(venue) + '</strong>'
      + (location ? '<span class="band-concert-place">' + escapeHtml(location) + '</span>' : '')
      + '</span>'
      + '<span class="band-concert-toggle"><span class="band-concert-show-label">Mer info</span>'
      + '<span class="band-concert-hide-label">Stäng</span>'
      + '<span class="band-concert-chevron" aria-hidden="true"></span></span>'
      + '</summary>'
      + '<div class="band-concert-details">'
      + '<p class="band-concert-detail-place"><strong>Spelställe och ort:</strong> ' + escapeHtml([venue,location].filter(Boolean).join(' · ')) + '</p>'
      + (otherBands.length ? '<p class="band-concert-detail-bands"><strong>Andra band:</strong> ' + otherBands.map(escapeHtml).join(', ') + '</p>' : '')
      + '<div class="band-concert-evidence"><span>Källäge</span><strong>' + escapeHtml(evidenceStatus) + '</strong></div>'
      + (uncertaintyNote ? '<p class="band-concert-uncertainty"><strong>Osäkert datum eller spelställe:</strong> ' + escapeHtml(uncertaintyNote) + '</p>' : '')
      + (event.description ? '<p>' + escapeHtml(event.description) + '</p>' : '')
      + (sources ? '<div class="band-concert-sources"><span>Källor</span>' + sources + '</div>' : '')
      + '</div></details>';
  }

  function renumberBandHeadings() {
    // With separate tabs, numbering starts at 01 in each tab.
    const panels=[...document.querySelectorAll('.band-detail-layout .band-tab-panel')];
    if(panels.length){
      panels.forEach(panel=>{
        [...panel.querySelectorAll('.content-section > .content-head > span')]
          .filter(number=>!number.closest('.content-section').hidden)
          .forEach((number,index)=>{number.textContent=String(index+1).padStart(2,'0');});
      });
      return;
    }
    Array.from(document.querySelectorAll('.band-detail-layout .content-section > .content-head > span'))
      .filter(number => !number.closest('.content-section').hidden)
      .forEach((number,index)=>{number.textContent=String(index+1).padStart(2,'0');});
  }

  // Both filters use the same public, source-linked concert data as the list.
  // This works for every band; no historical events are added to the live calendar.
  function bandConcertYear(event) {
    const date = typeof event.event_date === 'string' ? event.event_date : '';
    const match = /^(\d{4})-\d{2}-\d{2}$/.exec(date);
    if (match) return match[1];
    const year = String(event.event_year || '');
    return /^\d{4}$/.test(year) ? year : '';
  }

  function bandConcertCountryLabel(country) {
    const names = {
      'Austria': 'Österrike', 'Belgium': 'Belgien', 'Czechia': 'Tjeckien',
      'Denmark': 'Danmark', 'Finland': 'Finland', 'France': 'Frankrike',
      'Germany': 'Tyskland', 'Italy': 'Italien', 'Luxembourg': 'Luxemburg',
      'Netherlands': 'Nederländerna', 'Norway': 'Norge', 'Poland': 'Polen',
      'Portugal': 'Portugal', 'Spain': 'Spanien', 'Sweden': 'Sverige',
      'Switzerland': 'Schweiz', 'United Kingdom': 'Storbritannien',
      'United States': 'USA'
    };
    return names[country] || country;
  }

  async function renderBandConcerts(bandId) {
    const activeHolder = () => {
      const holder = $('#band-concerts');
      return holder?.dataset.bandId === String(bandId) ? holder : null;
    };
    if (!activeHolder()) return;
    try {
      const response = await fetch(cfg.supabaseUrl + '/rest/v1/rpc/get_public_band_concerts', {
        method: 'POST',
        headers: { apikey: cfg.publishableKey, Accept: 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify({ p_band_id: bandId })
      });
      if (!response.ok) throw new Error('HTTP ' + response.status);
      const concerts = await response.json();
      if (!Array.isArray(concerts)) throw new Error('Ogiltigt konsertsvar');
      const holder = activeHolder();
      if (!holder || !concerts.length) return;

      const years = [...new Set(concerts.map(bandConcertYear).filter(Boolean))]
        .sort((a, b) => Number(b) - Number(a));
      const countries = [...new Set(concerts.map(event => String(event.country || '').trim()).filter(Boolean))]
        .sort((a, b) => bandConcertCountryLabel(a).localeCompare(bandConcertCountryLabel(b), 'sv'));
      const controls = document.createElement('div');
      controls.className = 'band-concert-filters';
      controls.innerHTML = [
        '<div class="band-concert-filter">',
        '<label for="band-concert-year">År</label>',
        '<select id="band-concert-year" data-concert-year>',
        '<option value="">Alla år</option>',
        ...years.map(year => '<option value="' + escapeHtml(year) + '">' + escapeHtml(year) + '</option>'),
        '</select></div>',
        '<div class="band-concert-filter">',
        '<label for="band-concert-country">Land</label>',
        '<select id="band-concert-country" data-concert-country>',
        '<option value="">Alla länder</option>',
        ...countries.map(country => '<option value="' + escapeHtml(country) + '">'
          + escapeHtml(bandConcertCountryLabel(country)) + '</option>'),
        '</select></div>',
        '<button class="band-concert-reset" type="button" data-concert-reset hidden>Rensa filter</button>',
        '<span class="band-concert-count" role="status" aria-live="polite" data-concert-count></span>'
      ].join('');

      const list = holder.querySelector('.band-concert-list');
      if (!list) return;
      list.before(controls);
      const yearSelect = controls.querySelector('[data-concert-year]');
      const countrySelect = controls.querySelector('[data-concert-country]');
      const resetButton = controls.querySelector('[data-concert-reset]');
      const count = controls.querySelector('[data-concert-count]');

      const renderFilteredConcerts = () => {
        const selectedYear = yearSelect.value;
        const selectedCountry = countrySelect.value;
        const visible = concerts.filter(event =>
          (!selectedYear || bandConcertYear(event) === selectedYear)
          && (!selectedCountry || String(event.country || '').trim() === selectedCountry)
        );
        list.innerHTML = visible.length
          ? visible.map(bandConcertMarkup).join('')
          : '<p class="band-concert-empty">Inga spelningar matchar filtren.</p>';
        count.textContent = 'Visar ' + visible.length + ' av ' + concerts.length + ' spelningar';
        resetButton.hidden = !selectedYear && !selectedCountry;
      };
      yearSelect.addEventListener('change', renderFilteredConcerts);
      countrySelect.addEventListener('change', renderFilteredConcerts);
      resetButton.addEventListener('click', () => {
        yearSelect.value = '';
        countrySelect.value = '';
        renderFilteredConcerts();
      });
      renderFilteredConcerts();

      holder.hidden = false;
      const tab = app.querySelector('[data-band-tab="concerts"]');
      if (tab) tab.hidden = false;
      renumberBandHeadings();
    } catch (error) {
      console.warn('Källbelagda konserter kunde inte hämtas', error);
    }
  }

  // Only verified band-owned links are shown. Unverified research stays private.
  async function renderBandExternalLinks(bandId) {
    const holderForBand = () => {
      const holder = $('#band-external-links');
      return holder?.dataset.bandId === String(bandId) ? holder : null;
    };
    if (!holderForBand()) return;
    try {
      const endpoint = cfg.supabaseUrl + '/rest/v1/band_external_links?select=kind,url,label&band_id=eq.'
        + encodeURIComponent(bandId) + '&verified=eq.true';
      const response = await fetch(endpoint, { headers: { apikey: cfg.publishableKey, Accept: 'application/json' } });
      if (!response.ok) throw new Error('HTTP ' + response.status);
      const rows = await response.json();
      if (!Array.isArray(rows)) throw new Error('Ogiltigt länksvar');
      const names = { website: 'Hemsida', instagram: 'Instagram', facebook: 'Facebook', bandcamp: 'Bandcamp', youtube: 'YouTube', spotify: 'Spotify', other: 'Övrigt' };
      const ordering = ['website','instagram','facebook','bandcamp','youtube','spotify','other'];
      const valid = rows.filter(row => row && Object.hasOwn(names, row.kind) && typeof row.url === 'string'
        && /^https:\/\/[^\s<>"']+$/i.test(row.url.trim()))
        .sort((a, b) => ordering.indexOf(a.kind) - ordering.indexOf(b.kind));
      const holder = holderForBand();
      if (!holder || !valid.length) return;
      holder.querySelector('.band-external-link-list').innerHTML = valid.map(row =>
        '<a href="' + escapeHtml(row.url.trim()) + '" target="_blank" rel="noopener noreferrer">'
        + '<span>' + escapeHtml(row.label || names[row.kind]) + '</span><span aria-hidden="true">↗</span></a>'
      ).join('');
      holder.hidden = false;
    } catch (error) {
      console.warn('Officiella bandlänkar kunde inte hämtas', error);
    }
  }
  // Reorganize an existing band profile into accessible content tabs.
  // Existing archive elements are MOVED, never deleted or reconstructed.
  function setupBandProfileTabs(memberGroups, releases) {
    const layout=app.querySelector('.band-detail-layout');
    const aside=layout?.querySelector(':scope > .detail-aside');
    const main=layout?.querySelector(':scope > .detail-main');
    if(!layout || !aside || !main)return;
    const sections=[...main.children];
    const heading=name=>sections.find(section=>section.querySelector(':scope > .content-head h2')?.textContent.trim()===name);
    const members=heading('Medlemmar');
    const editions=heading('Utgåvor');
    const concerts=main.querySelector('#band-concerts');
    const youtube=sections.find(section=>section.classList.contains('youtube-section'));
    const gallery=heading('Bildarkiv');
    const links=heading('Kopplingar');
    // Match source sections by their actual headings as well as IDs.
    // The previous ID-only lookup left these sections in Overview.
    const sourceSections=sections.filter(section=>section.classList.contains('band-source-details'));
    const sourceSection=title=>sourceSections.find(section=>
      section.querySelector('.band-source-head h2')?.textContent.trim()===title);
    const evidence=sourceSection('Källäge') || main.querySelector('#band-evidence');
    const sources=sourceSection('Källor') || main.querySelector('#band-sources');
    const tip=main.querySelector('.band-tip-panel');

    const photo=document.createElement('div');
    photo.className='band-overview-media';
    const summary=document.createElement('div');
    summary.className='band-overview-copy';
    let inPhoto=true;
    [...aside.children].forEach(child=>{
      if(child.classList.contains('aside-label') && child.textContent.trim()==='Översikt')inPhoto=false;
      (inPhoto?photo:summary).append(child);
    });
    const grid=document.createElement('div');
    grid.className='band-overview-grid';
    if(!photo.children.length)grid.classList.add('no-media');
    grid.append(photo,summary);
    const story=summary.querySelector('.archive-description');
    if(story) {
      story.classList.add('band-overview-story');
      if(story.textContent.length>420){
        story.classList.add('is-collapsed');
        const expand=document.createElement('button');
        expand.type='button';
        expand.className='band-story-more';
        expand.textContent='Läs hela historiken';
        expand.setAttribute('aria-expanded','false');
        expand.addEventListener('click',()=>{
          const open=story.classList.toggle('is-expanded');
          expand.textContent=open?'Visa mindre':'Läs hela historiken';
          expand.setAttribute('aria-expanded',String(open));
        });
        story.after(expand);
      }
    }
    aside.remove();

    // Keep the contribution prompt close to the band's photo instead of
    // stretching it across the bottom of the overview tab.
    if(tip) {
      tip.classList.add('band-tip-compact');
      const image=photo.querySelector('.detail-media');
      (image ? photo : summary).append(tip);
    }

    const consumed=new Set([members,editions,concerts,youtube,gallery,links,evidence,sources,tip].filter(Boolean));
    const leftovers=sections.filter(section=>!consumed.has(section));
    const tabData=[
      {id:'overview',label:'Översikt',items:[grid,...leftovers],visible:true},
      {id:'members',label:'Medlemmar',items:[members],visible:!!(members && memberGroups.length)},
      {id:'releases',label:'Utgåvor',items:[editions],visible:!!(editions && releases.length)},
      {id:'concerts',label:'Spelningar',items:[concerts],visible:false},
      {id:'media',label:'Media',items:[youtube,gallery],visible:!!(youtube || gallery)},
      {id:'links',label:'Kopplingar',items:[links],visible:!!links},
      {id:'sources',label:'Källor',items:[evidence,sources],visible:true}
    ];
    const tablist=document.createElement('div');
    tablist.className='band-tablist';
    tablist.setAttribute('role','tablist');
    tablist.setAttribute('aria-label','Bandets innehåll');
    const panels=document.createElement('div');
    panels.className='band-tabpanels';
    const tabs=[];
    tabData.forEach(entry=>{
      const button=document.createElement('button');
      button.type='button';
      button.setAttribute('role','tab');
      button.id='band-tab-'+entry.id;
      button.dataset.bandTab=entry.id;
      button.setAttribute('aria-controls','band-panel-'+entry.id);
      button.setAttribute('aria-selected',String(entry.id==='overview'));
      button.tabIndex=entry.id==='overview'?0:-1;
      button.textContent=entry.label;
      button.hidden=!entry.visible;
      tablist.append(button);
      tabs.push(button);
      const panel=document.createElement('section');
      panel.id='band-panel-'+entry.id;
      panel.className='band-tab-panel';
      panel.setAttribute('role','tabpanel');
      panel.setAttribute('aria-labelledby',button.id);
      panel.tabIndex=0;
      panel.hidden=entry.id!=='overview';
      entry.items.filter(Boolean).forEach(item=>panel.append(item));
      panels.append(panel);
    });
    layout.classList.remove('detail-layout');
    layout.classList.add('band-tabbed-layout');
    main.replaceWith(tablist,panels);
    function select(id) {
      const chosen=tabs.find(tab=>tab.dataset.bandTab===id);
      if(!chosen || chosen.hidden)return;
      tabs.forEach(tab=>{
        const active=tab===chosen;
        tab.setAttribute('aria-selected',String(active));
        tab.tabIndex=active?0:-1;
      });
      [...panels.children].forEach(panel=>{panel.hidden=panel.id!=='band-panel-'+id;});
      if(tablist.getBoundingClientRect().top<72)tablist.scrollIntoView({block:'start',behavior:'auto'});
    }
    tablist.addEventListener('click',event=>{
      const target=event.target.closest('button[data-band-tab]');
      if(target && tablist.contains(target))select(target.dataset.bandTab);
    });
    tablist.addEventListener('keydown',event=>{
      if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
      const shown=tabs.filter(tab=>!tab.hidden);
      const current=shown.indexOf(document.activeElement);
      if(current<0)return;
      event.preventDefault();
      const next=event.key==='Home'?0:event.key==='End'?shown.length-1:
        (current+(event.key==='ArrowRight'?1:-1)+shown.length)%shown.length;
      shown[next].focus();
      select(shown[next].dataset.bandTab);
    });
  }

  function renderBandDetail(b) {
    const mems = membershipsForBand(b.id);
    const memberGroups = groupedMembershipsForBand(b.id);
    const rels = releasesForBand(b.id).sort((a,c) => (a.release_year || 9999) - (c.release_year || 9999));
    const claims = claimsForEntity('band', b.id);
    const sources = sourcesForClaims(claims);
    const links = state.relations.filter(r => r.from_band_id === b.id || r.to_band_id === b.id);
    const gallery = bandGallery(b);
    const uppsalaBand = isUppsalaBand(b);
    const bandKicker = uppsalaBand ? 'BAND / UPPSALA' : (b.archive_scope === 'external' ? 'RELATERAT BAND' : 'BAND / OKLASSIFICERAT');
    const bandPlace = b.city || (uppsalaBand ? 'Uppsala' : 'Ort söks');
    const overviewDescriptionEn = b.description_en || BAND_DESCRIPTIONS_EN[b.id] || '';
    const defaultDescription = uppsalaBand
      ? `Ett dokumenterat band i Uppsala-scenen. Arkivet bygger successivt ut historik, lineups, utgåvor och kopplingar kring ${b.canonical_name}.`
      : `Ett relaterat band i person- och meritnätverket. ${b.canonical_name} klassas inte som ett Uppsala-band, men finns med för att visa dokumenterade bandhistoriker och kopplingar.`;
    const scopeLabel = uppsalaBand ? 'Uppsala-band' : (b.archive_scope === 'external' ? 'Relaterat band' : 'Oklassificerat');
    const meta = [b.formed_year ? `Bildat ${b.formed_year}` : 'Bildningsår söks', bandPlace, ...(b.genres || [])].map(x => `<span>${escapeHtml(x)}</span>`).join('');
    app.innerHTML = `${breadcrumbs([{label:'Band',href:'#/band'},{label:b.canonical_name}])}${pageHeader(bandKicker,escapeHtml(b.canonical_name),'',meta,'band-page-hero')}
      <section class="section detail-layout first-section band-detail-layout">
        <aside class="detail-aside">${bandMedia(b) ? `<figure class="detail-media"><img src="${bandMedia(b)}" alt="${escapeHtml(b.canonical_name)}"></figure>${externalMediaCredit(bandMedia(b))}` : ''}${spotifyLink(b)}<div class="aside-label">Översikt</div><p class="archive-description" ${overviewDescriptionEn ? `data-i18n-en="${escapeHtml(overviewDescriptionEn)}"` : ''}>${escapeHtml(archiveTextSv(b.description || defaultDescription))}</p><div class="aside-facts"><div><span>Status</span><strong>${b.status === 'active' ? 'Aktivt' : b.status === 'inactive' ? 'Inaktivt' : 'Okänt'}</strong></div><div><span>Arkivklass</span><strong>${scopeLabel}</strong></div><div><span>Medlemmar i arkivet</span><strong>${memberGroups.length}</strong></div><div><span>Utgåvor i arkivet</span><strong>${releaseEditionGroups(rels).length}</strong></div></div><div class="band-external-links" id="band-external-links" data-band-id="${escapeHtml(b.id)}" hidden><div class="aside-label">Officiella länkar</div><div class="band-external-link-list"></div></div></aside>
        <div class="detail-main">
          <section class="content-section"><div class="content-head"><span>01</span><h2>Medlemmar</h2></div>${renderBandMemberships(b.id, memberGroups)}</section>
          <section class="content-section"><div class="content-head"><span>02</span><h2>Utgåvor</h2></div><div class="release-stack">${renderBandDiscography(rels)}</div></section>
          <section class="content-section band-concert-section" id="band-concerts" data-band-id="${escapeHtml(b.id)}" hidden>
            <div class="content-head"><span>03</span><h2>Spelningar</h2></div>
            <p class="band-concert-intro">Källor och eventuella osäkerheter visas under Mer info.</p>
            <div class="band-concert-list"></div>
          </section>
          ${youtubeSection(b)}
          ${gallery.length ? `<section class="content-section"><div class="content-head"><span>03</span><h2>Bildarkiv</h2></div>${archiveGallery(gallery)}</section>` : ''}
          ${links.length ? `<section class="content-section"><div class="content-head"><span>${gallery.length ? '04':'03'}</span><h2>Kopplingar</h2></div><div class="relation-grid">${links.map(r => { const otherId = r.from_band_id === b.id ? r.to_band_id : r.from_band_id; const other = bandsById().get(otherId); return `<a href="${bandHref(other)}"><span>${escapeHtml(relationLabelSv(r, b.id))}</span><strong>${escapeHtml(other.canonical_name)}</strong><em>${r.from_year || ''}</em></a>`; }).join('')}</div></section>` : ''}
          <details class="content-section band-source-details" id="band-evidence">
            <summary class="content-head band-source-head">
              <span>${String(3 + (gallery.length ? 1 : 0) + (links.length ? 1 : 0)).padStart(2,'0')}</span>
              <h2>Källäge</h2><strong class="band-source-count">${claims.length}</strong>
            </summary>
            <div class="band-source-body">${claimList(claims)}</div>
          </details>
          ${sources.length ? `<details class="content-section band-source-details" id="band-sources">
            <summary class="content-head band-source-head">
              <span>${String(4 + (gallery.length ? 1 : 0) + (links.length ? 1 : 0)).padStart(2,'0')}</span>
              <h2>Källor</h2><strong class="band-source-count">${sources.length}</strong>
            </summary>
            <div class="band-source-body">${sourceList(sources)}</div>
          </details>` : ''}
          <section class="band-tip-panel"><div class="section-kicker">HJÄLP ARKIVET VÄXA</div><h2>Vet du mer om detta band?</h2>
            <p>${bandGaps(b).length ? 'Vi söker: ' + bandGaps(b).map(escapeHtml).join(', ') + '.' : 'Har du en rättelse, ett minne eller material som kompletterar bandets historia?'}</p>
            <a class="button button-primary" href="${bandTipHref(b)}">Tipsa om ${escapeHtml(b.canonical_name)}</a>
          </section>
        </div>
      </section>`;
    setupBandProfileTabs(memberGroups, rels);
    hydrateBandTimelineTrackCredits(b.id,memberGroups);
    renumberBandHeadings();
    renderBandConcerts(b.id);
    renderBandExternalLinks(b.id);
  }


  function registryOptions(values) {
    return values.map(value => `<option value="${escapeHtml(value)}">${escapeHtml(value)}</option>`).join('');
  }

  function registryFooter() {
    return '<div class="registry-footer"><p id="registry-status" role="status"></p><button id="registry-more" class="button button-dark" type="button">Visa fler</button></div>';
  }

  function bindRegistry(getRows, renderRows, listId, controls) {
    const list = $('#'+listId), more = $('#registry-more');
    let limit = 48;
    function update(append = false) {
      const rows = getRows(), shown = rows.slice(0,limit);
      const previousCount = list.querySelectorAll('a').length;
      list.innerHTML = shown.length ? renderRows(shown) : '<div class="empty-state">Inga träffar. Prova ett annat sökord eller rensa filtren.</div>';
      $('#registry-count').textContent = rows.length;
      $('#registry-status').textContent = `Visar ${shown.length} av ${rows.length} träffar`;
      more.hidden = shown.length >= rows.length;
      more.textContent = `Visa fler (${Math.min(48,rows.length-shown.length)})`;
      if (append && more.hidden) {
        const next = list.querySelectorAll('a')[previousCount];
        if (next) next.focus();
      }
    }
    controls.forEach(([element,event]) => element.addEventListener(event,()=> { limit=48; update(); }));
    more.addEventListener('click',()=> { limit+=48; update(true); });
    update();
    return () => { limit=48; update(); };
  }

  function personIndexName(p, order = 'surname') {
    const original = String(p.canonical_name || '').trim();
    // Ignore band qualifiers and quoted nicknames when deriving the index key.
    // A single stage name remains the key; archive display names never change.
    const clean = original.replace(/\([^)]*\)/g, ' ').replace(/["“”„][^"“”„]*["“”„]/g, ' ').replace(/\s+/g, ' ').trim() || original;
    const parts = clean.split(' ');
    return order === 'surname' ? parts[parts.length - 1] : parts[0];
  }

  function renderPeopleIndex() {
    const verifiedPeople = [...uppsalaPeople()];
    const unreviewedPeople = [...unreviewedBandPeople()];
    const allPeople = [...new Map([...verifiedPeople,...unreviewedPeople].map(p=>[p.id,p])).values()];
    const names = new Map(allPeople.map(p => [p.id,
      [...new Set([...personRelevantRockBands(p), ...membershipsForPerson(p.id).map(m => bandName(m.band_id))])].join(' ')
    ]));
    let people = allPeople;
    let scope = 'all';
    let order = 'surname';
    let selected = '';
    const initial = p => personIndexName(p, order).charAt(0).toLocaleUpperCase('sv');
    app.innerHTML = `${pageHeader('PERSONER MED UPPSALAANKNYTNING','Personer','Musiker, låtskrivare, producenter och ljudtekniker med Uppsalaanknytning och koppling till rock, punk, metal eller närliggande genrer. Andra musikprojekt finns kvar i band- och utgåvehistoriken.')}
      <section class="section page-section first-section">
        <div class="person-scope-switch" role="group" aria-label="Välj personkategori">
          <label><input type="checkbox" data-person-scope="verified"> Endast bekräftade (${verifiedPeople.length})</label>
          <label><input type="checkbox" data-person-scope="review"> Endast obekräftade (${unreviewedPeople.length})</label>
        </div>
        <p class="person-scope-note" id="person-scope-note">Här visas bara personer med rock-, metal- eller punkkoppling. Både bekräftade Uppsalapersoner och bandmedlemmar under granskning ingår.</p>
        <div class="index-toolbar"><label class="search-box"><span>Sök person</span><input id="people-search" type="search" placeholder="Namn eller band…"></label><div class="index-count"><strong id="registry-count"></strong> personer</div></div>
        <label class="people-sort"><span>Sortera på</span><select id="people-sort"><option value="surname">Efternamn</option><option value="firstname">Förnamn</option></select></label>
        <div class="registry-letters" id="people-letters" role="group"></div>
        <button class="band-filter-reset registry-reset" id="registry-reset" type="button">Rensa filter</button>
        <div class="people-grid" id="people-grid"></div>${registryFooter()}
      </section>`;
    const input = $('#people-search');
    const letterGroup = $('#people-letters');
    function renderLetters() {
      const letters = [...new Set(people.map(initial))].filter(Boolean).sort((a,b)=>a.localeCompare(b,'sv'));
      letterGroup.setAttribute('aria-label', order === 'surname' ? 'Första bokstaven i efternamnet' : 'Första bokstaven i förnamnet');
      letterGroup.innerHTML = `<button type="button" data-letter="" aria-pressed="true">Alla</button>${letters.map(letter=>`<button type="button" data-letter="${escapeHtml(letter)}" aria-pressed="false">${escapeHtml(letter)}</button>`).join('')}`;
    }
    renderLetters();
    const update = bindRegistry(() => {
      const term=input.value.trim().toLocaleLowerCase('sv');
      return people.filter(p => (!selected || initial(p)===selected) && `${personSearchName(p)} ${names.get(p.id)}`.toLocaleLowerCase('sv').includes(term))
        .sort((a,b) => personIndexName(a,order).localeCompare(personIndexName(b,order),'sv') || a.canonical_name.localeCompare(b.canonical_name,'sv'));
    }, rows => rows.map(personCard).join(''), 'people-grid', [[input,'input']]);
    function selectLetter(letter) {
      selected=letter;
      [...letterGroup.querySelectorAll('[data-letter]')].forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.letter===letter)));
      update();
    }
    letterGroup.addEventListener('click',event=>{
      const button=event.target.closest('button[data-letter]');
      if(button && letterGroup.contains(button)) selectLetter(button.dataset.letter);
    });
    $('#people-sort').addEventListener('change',event=>{
      order=event.target.value;
      selected='';
      renderLetters();
      update();
    });
    function selectScope(next) {
        scope = next;
        people = scope === 'verified' ? verifiedPeople : scope === 'review' ? unreviewedPeople : allPeople;
        $$('.person-scope-switch input[data-person-scope]').forEach(box => { box.checked=box.dataset.personScope===scope; });
        $('#person-scope-note').textContent = scope === 'verified'
          ? 'Här visas musiker, låtskrivare och produktionspersonal med belagd Uppsalaanknytning och rock-, metal- eller punkkoppling. Enbart foto, omslag eller andra musikgenrer räcker inte.'
          : scope === 'review' ? 'Här finns personer från relevanta Uppsalarock-, metal- och punkband vars personliga Uppsalaanknytning ännu inte granskats.'
          : 'Här visas bara personer med rock-, metal- eller punkkoppling. Både bekräftade Uppsalapersoner och bandmedlemmar under granskning ingår.';
        selected='';
        renderLetters();
        update();
    }
    $('#registry-reset').addEventListener('click',()=> { input.value=''; selectScope('all'); });
    $$('.person-scope-switch input[data-person-scope]').forEach(box => {
      box.addEventListener('change', () => selectScope(box.checked ? box.dataset.personScope : 'all'));
    });
  }

  // Graph edges represent documented membership in the same band, not
  // proof that two musicians played in that band at the same time.
  function colleagueIndex() {
    const people=new Map(state.people.map(p=>[String(p.id),p]));
    const bands=new Map(allBandRows().map(b=>[String(b.id),b]));
    const membershipsByBand=new Map();
    state.memberships.forEach(m=>{
      const bid=String(m.band_id),pid=String(m.person_id);
      if(!people.has(pid)||!bands.has(bid))return;
      if(!membershipsByBand.has(bid))membershipsByBand.set(bid,new Set());
      membershipsByBand.get(bid).add(pid);
    });
    const neighbors=new Map([...people.keys()].map(id=>[id,new Map()]));
    membershipsByBand.forEach((ids,bid)=>{
      const arr=[...ids];
      for(let i=0;i<arr.length;i++)for(let j=i+1;j<arr.length;j++){
        if(!neighbors.get(arr[i]).has(arr[j]))neighbors.get(arr[i]).set(arr[j],[]);
        if(!neighbors.get(arr[j]).has(arr[i]))neighbors.get(arr[j]).set(arr[i],[]);
        neighbors.get(arr[i]).get(arr[j]).push(bands.get(bid));
        neighbors.get(arr[j]).get(arr[i]).push(bands.get(bid));
      }
    });
    return {people,neighbors};
  }

  function shortestColleaguePath(graph,start,end) {
    if(start===end)return [start];
    const queue=[start],from=new Map([[start,null]]);
    for(let i=0;i<queue.length;i++){
      const id=queue[i];
      for(const next of graph.neighbors.get(id)?.keys()||[]){
        if(from.has(next))continue;
        from.set(next,id);
        if(next===end){
          const path=[end];let current=end;
          while(from.get(current)!==null){current=from.get(current);path.unshift(current);}
          return path;
        }
        queue.push(next);
      }
    }
    return null;
  }


  // A shared band history or overlapping years are not proof of collaboration.
  // Show co-credited performing musicians on the same single-band release
  // by default. The optional expanded view includes broader band history.
  function performingColleagueRole(record) {
    // An instruments array may contain non-playing jobs like photography or mixing.
    // Require an actual musician/performance term, not just a non-empty list.
    const description = [record.role || '', ...(Array.isArray(record.instruments) ? record.instruments : [])].join(' ');
    return /\b(?:musician|band member|vocals?|singer|voice|sång|guitars?|gitarr|bass|basist|drums?|trummor|drummer|keyboards?|synths?|piano|organ|harmonica|munspel|percussion|violin|cello|saxophone|trumpet|flute|mandolin|programming)\b/i.test(description);
  }

  function colleaguePeriodOverlap(first, second) {
    if (!performingColleagueRole(first) || !performingColleagueRole(second)) return null;
    if (first.membership_status === 'current' && second.membership_status === 'current') {
      return 'Båda registrerade som nuvarande medlemmar';
    }
    const currentYear = new Date().getFullYear();
    const range = m => {
      const joined = Number.isInteger(m.joined_year) ? m.joined_year : null;
      const left = Number.isInteger(m.left_year) ? m.left_year : null;
      if (joined === null && left === null) return null;
      // An open-ended *past* membership is not assumed to last forever.
      return [joined ?? left, left ?? (m.membership_status === 'current' ? currentYear : joined)];
    };
    const a = range(first), b = range(second);
    if (!a || !b) return null;
    const from = Math.max(a[0], b[0]);
    const to = Math.min(a[1], b[1]);
    if (from > to) return null;
    return 'Överlappande registrerade år: ' + (from === to ? from : from + '–' + to);
  }

  function renderPersonColleagueList(personId, colleagues) {
    const grid = $('#person-colleagues-grid');
    const toggle = $('#person-colleagues-all');
    const count = $('#person-colleagues-count');
    if (!grid || !toggle || !count) return;

    const memberships = new Map();
    state.memberships.forEach(m => {
      const key = String(m.band_id) + '/' + String(m.person_id);
      if (!memberships.has(key)) memberships.set(key, []);
      memberships.get(key).push(m);
    });

    const bandSetsByRelease = new Map();
    state.releaseBands.forEach(link => {
      const id = String(link.release_id);
      if (!bandSetsByRelease.has(id)) bandSetsByRelease.set(id, new Set());
      bandSetsByRelease.get(id).add(String(link.band_id));
    });
    const singleBandReleases = new Map();
    const releases = releasesById();
    bandSetsByRelease.forEach((ids, releaseId) => {
      const release = releases.get(releaseId);
      if (ids.size === 1 && release &&
          ['album', 'ep', 'single', 'demo', 'live', 'rehearsal'].includes(release.release_type)) {
        singleBandReleases.set(releaseId, [...ids][0]);
      }
    });
    const playingCredits = new Map();
    state.releaseMembers.forEach(credit => {
      const releaseId = String(credit.release_id);
      const bandId = singleBandReleases.get(releaseId);
      if (!bandId || !performingColleagueRole(credit)) return;
      const key = bandId + '/' + String(credit.person_id);
      if (!playingCredits.has(key)) playingCredits.set(key, new Set());
      playingCredits.get(key).add(releaseId);
    });

    const colleagueRows = colleagues.map(item => {
      const bandEvidence = item.bands.map(band => {
        const myKey = String(band.id) + '/' + String(personId);
        const otherKey = String(band.id) + '/' + String(item.person.id);
        // Shared musician credits on a single-band release are confirmed
        // recorded collaboration. Years alone only suggest a possible overlap.
        const mine = playingCredits.get(myKey) || new Set();
        const theirs = playingCredits.get(otherKey) || new Set();
        const sharedReleases = [...mine].filter(releaseId => theirs.has(releaseId));
        const confirmed = sharedReleases.length > 0;
        let overlap = null;
        for (const myMembership of memberships.get(myKey) || []) {
          for (const otherMembership of memberships.get(otherKey) || []) {
            overlap = colleaguePeriodOverlap(myMembership, otherMembership);
            if (overlap) break;
          }
          if (overlap) break;
        }
        const examples = sharedReleases.slice(0, 2)
          .map(id => releases.get(id)?.title || 'gemensam utgåva').join(', ');
        const evidence = confirmed
          ? 'Bekräftat samarbete på skiva: ' + examples
            + (sharedReleases.length > 2 ? ' (och fler)' : '')
          : overlap ? overlap + ' (samarbete inte bekräftat)' : null;
        return { band, evidence, confirmed };
      });
      return { ...item, bandEvidence, confirmed: bandEvidence.some(x => x.confirmed) };
    }).sort((a, b) => Number(b.confirmed) - Number(a.confirmed)
      || personDisplayName(a.person).localeCompare(personDisplayName(b.person), 'sv'));

    function render() {
      const showAll = toggle.checked;
      const visible = colleagueRows.filter(item => showAll || item.confirmed);
      count.textContent = showAll
        ? 'Visar alla ' + visible.length + ' personer med gemensam bandhistorik.'
        : 'Visar ' + visible.length + ' av ' + colleagueRows.length + ' personer med bekräftat samarbete på samma bandskiva.';
      grid.innerHTML = visible.length ? visible.map(item => {
        const shared = showAll ? item.bandEvidence : item.bandEvidence.filter(x => x.confirmed);
        const bandMarkup = shared.map(x => '<div class="colleague-band">'
          + '<a href="' + bandHref(x.band) + '">' + escapeHtml(x.band.canonical_name) + '</a>'
          + '</div>').join('');
        return '<div class="colleague-item">'
          + '<a href="' + personHref(item.person) + '"><strong>' + escapeHtml(personDisplayName(item.person)) + '</strong></a>'
          + bandMarkup + '</div>';
      }).join('') : '<div class="empty-state">'
        + (showAll ? 'Inga gemensamma bandmedlemskap dokumenterade ännu.'
          : 'Inga gemensamma musiker-krediter på samma bandskiva hittades. Kryssa i rutan för att se hela bandhistoriken, även när samarbete inte kan styrkas.')
        + '</div>';
    }
    toggle.addEventListener('change', render);
    render();
  }

  function groupedCreditsForPerson(id) {
    const releases = releasesById();
    const groups = new Map();
    state.releaseMembers.filter(credit => credit.person_id === id).forEach(credit => {
      const release = releases.get(credit.release_id);
      if (!release) return;
      if (!groups.has(release.id)) groups.set(release.id, { release, credits: [] });
      groups.get(release.id).credits.push(credit);
    });
    return [...groups.values()].map(group => ({
      ...group,
      roles: [...new Set(group.credits.map(credit => roleSv(credit.role || '')).filter(Boolean))].join(' · ')
    })).sort((a,b) => (a.release.release_year || 9999) - (b.release.release_year || 9999));
  }

  function renderPersonDetail(p) {
    const mems = membershipsForPerson(p.id).sort((a,b) => (a.joined_year || 9999) - (b.joined_year || 9999));
    const bandGroups = groupedMembershipsForPerson(p.id);
    const credits = groupedCreditsForPerson(p.id);
    const claims = claimsForPerson(p.id);
    const sources = sourcesForClaims(claims);
    const gallery = personGallery(p);
    const corePerson = isUppsalaPerson(p);
    const uniqueBands = bandGroups.map(group => group.band);
    const metaBandNames = [...new Set([...personRelevantRockBands(p), ...uniqueBands.map(b => b.canonical_name)])].slice(0,5);
    const meta = [isDeceased(p) ? `<span class="profile-deceased-meta">† Avliden · ${escapeHtml(personLifeLabel(p))}</span>` : '',
      ...metaBandNames.map(name => allBandRows().find(b => b.canonical_name === name))
        .filter(Boolean).map(b => `<a href="${bandHref(b)}">${escapeHtml(b.canonical_name)}</a>`)].filter(Boolean).join('');
    const colleagueGraph=colleagueIndex();
    const colleagues=[...(colleagueGraph.neighbors.get(String(p.id))||new Map())].map(([id,bands])=>({person:colleagueGraph.people.get(id),bands})).filter(x=>x.person).sort((a,b)=>a.person.canonical_name.localeCompare(b.person.canonical_name,'sv'));
    const family=state.familyRelations.filter(link=>String(link.person_a_id)===String(p.id)||String(link.person_b_id)===String(p.id)).map(link=>{
      const otherId=String(link.person_a_id)===String(p.id)?link.person_b_id:link.person_a_id;
      return {...link,relative:state.people.find(x=>String(x.id)===String(otherId)),source:state.sources.find(x=>String(x.id)===String(link.source_id))};
    }).filter(x=>x.relative);
    app.innerHTML = `${breadcrumbs([{label:'Personer',href:'#/personer'},{label:personDisplayName(p)}])}${pageHeader(corePerson ? 'PERSON / UPPSALA-SCENEN' : 'RELATERAD PERSON',escapeHtml(personDisplayName(p)),'',meta,'person-page-hero')}${personAliasSummary(p)}
      <section class="section detail-layout person-detail-layout first-section">
        <aside class="detail-aside">${personMedia(p) ? `<figure class="detail-media detail-portrait"><img src="${personMedia(p)}" alt="${escapeHtml(personDisplayName(p))}"></figure>${externalMediaCredit(personMedia(p))}` : ''}<div class="aside-label">Profil</div><p>${escapeHtml(archiveTextSv(p.biography || p.uppsala_connection || (corePerson ? 'Dokumenterad i Uppsala-scenen.' : 'Dokumenterad via koppling till arkivets musiker.')))}</p><div class="aside-facts">${isDeceased(p) ? `<div><span>Avliden</span><strong>${escapeHtml(String(deathYear(p)))}</strong></div>${p.birth_year ? `<div><span>Född</span><strong>${escapeHtml(String(p.birth_year))}</strong></div>` : ''}` : ''}<div><span>Bandkopplingar</span><strong>${uniqueBands.length}</strong></div><div><span>Utgåvekrediter</span><strong>${credits.length}</strong></div><div><span>Källkopplade uppgifter</span><strong>${claims.length}</strong></div></div></aside>
        <div class="detail-main">
          <section class="content-section"><div class="content-head"><span>01</span><h2>Band</h2></div><div class="credit-list">${bandGroups.length ? bandGroups.map(group => `<a href="${bandHref(group.band)}"><strong>${escapeHtml(group.band.canonical_name)}</strong><span>${escapeHtml(group.roles)}</span><em>${escapeHtml(group.periods)}</em></a>`).join('') : '<div class="empty-state">Bandkopplingar kartläggs.</div>'}</div></section>
          ${family.length?`<section class="content-section family-section"><div class="content-head"><span>♥</span><h2>Dokumenterade släktkopplingar</h2></div><p class="section-intro">Bara offentligt godkända och källbelagda familjerelationer. De påverkar inte beräkningen av musikaliska steg.</p><div class="colleague-grid">${family.map(x=>`<div class="colleague-item"><a href="${personHref(x.relative)}"><strong>${escapeHtml(personDisplayName(x.relative))}</strong></a><span>${x.relation_type==='sibling' ? (/tvilling/i.test(x.note||'')?'Tvillingbror':'Syskon') :x.relation_type==='parent_child'?'Förälder / barn':x.relation_type==='spouse_partner'?'Gift / partner':x.relation_type==='sibling_in_law'?'Svåger / svägerska':'Familjerelation'}</span>${x.source?`<span>Källa: ${escapeHtml(x.source.title)}</span>`:''}</div>`).join('')}</div></section>`:''}
          <section class="content-section"><div class="content-head"><span>02</span><h2>Utgåvekrediter</h2></div><div class="credit-list">${credits.length ? credits.map(x => `<a href="${releaseHref(x.release)}"><div class="credit-release"><strong>${escapeHtml(x.release.title)}</strong><small class="credit-band">${escapeHtml([...new Set(state.releaseBands.filter(rb => rb.release_id === x.release.id).map(rb => rb.credited_as || bandName(rb.band_id)).filter(Boolean))].join(' / '))}</small></div><span>${escapeHtml(x.roles)}</span><em>${x.release.release_year || '—'}</em></a>`).join('') : '<div class="empty-state">Inga releasecredits registrerade ännu.</div>'}</div></section>
          <section class="content-section colleague-section">
            <div class="content-head"><span>↔</span><h2>Gemensamma band</h2></div>
            <p class="section-intro">Här visas som standard bekräftade samarbeten: musiker som är krediterade på samma bandskiva. Överlappande medlemsår räcker inte. Det säger inte nödvändigtvis att de spelade på samma låt eller konsert.</p>
            <label class="colleague-toggle"><input type="checkbox" id="person-colleagues-all"><span>Visa även alla som någon gång varit med i samma band</span></label>
            <p class="colleague-count" id="person-colleagues-count" aria-live="polite"></p>
            <div class="colleague-grid" id="person-colleagues-grid"></div>
            <a class="network-profile-link" href="#/natverket">Utforska kopplingar i Nätverket ↗</a>
          </section>
                    ${gallery.length ? `<section class="content-section"><div class="content-head"><span>03</span><h2>Relaterade bilder</h2></div><p class="section-intro">Gruppbilder och pressmaterial där personen är säkert knuten till sammanhanget. De används inte som individuella porträtt om bildidentifieringen inte är entydig.</p>${archiveGallery(gallery)}</section>` : ''}
          <details class="content-section person-source-details"><summary>Källäge</summary>${claimList(claims)}</details>
          ${sources.length ? `<details class="content-section person-source-details"><summary>Källor</summary>${sourceList(sources)}</details>` : ''}
        </div>
      </section>`;
    renderPersonColleagueList(p.id, colleagues);
  }

  function renderReleasesIndex() {
    // Shared releases count when at least one credited band belongs to the
    // archive's authoritative Uppsala scope; external-only/orphan rows do not.
    const localBands = new Map(allBandRows().filter(isUppsalaBand).map(b => [b.id, b]));
    const localBandNames = new Map();
    state.releaseBands.forEach(link => {
      const band = localBands.get(link.band_id);
      if (!band) return;
      if (!localBandNames.has(link.release_id)) localBandNames.set(link.release_id, new Set());
      localBandNames.get(link.release_id).add(band.canonical_name);
    });
    const releases = state.releases.filter(r => localBandNames.has(r.id));
    const types = [...new Set(releases.map(r=>r.release_type).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'sv'));
    const decades = [...new Set(releases.filter(r=>releaseListingYear(r)).map(r=>Math.floor(releaseListingYear(r)/10)*10))].sort((a,b)=>a-b);
    app.innerHTML = `${pageHeader('DEMOER / KASSETTER / UTGÅVOR','Utgåvor','Utgåvorna är ofta de bästa hållpunkterna för årtal, lineups och hur scenen faktiskt såg ut vid en viss tidpunkt.')}
      <section class="section page-section first-section">
        <div class="index-toolbar"><label class="search-box"><span>Sök utgåva</span><input id="release-search" type="search" placeholder="Titel, band eller år…"></label><div class="index-count"><strong id="registry-count"></strong> utgåvor</div></div>
        <div class="band-filter-bar">
          <label class="band-filter-field"><span>Utgåvetyp</span><select id="release-type"><option value="">Alla typer</option>${registryOptions(types)}</select></label>
          <label class="band-filter-field"><span>Årtionde</span><select id="release-decade"><option value="">Alla årtionden</option>${decades.map(year=>`<option value="${year}">${year}-talet</option>`).join('')}<option value="unknown">Årtal saknas</option></select></label>
          <label class="band-filter-field"><span>Sortera</span><select id="release-sort"><option value="oldest">Äldsta först</option><option value="newest">Nyaste först</option><option value="title">Titel A–Ö</option><option value="band">Band A–Ö</option></select></label>
        </div>
        <button class="band-filter-reset registry-reset" id="registry-reset" type="button">Rensa filter</button>
        <div class="release-stack" id="release-stack"></div>${registryFooter()}
      </section>`;
    const input=$('#release-search'), type=$('#release-type'), decade=$('#release-decade'), sort=$('#release-sort');
    const bandNames=new Map(releases.map(r=>[r.id,[...localBandNames.get(r.id)].sort((a,b)=>a.localeCompare(b,'sv')).join(' / ')]));
    const update=bindRegistry(()=> {
      const term=input.value.trim().toLocaleLowerCase('sv');
      return releases.filter(r=>
        `${r.title} ${bandNames.get(r.id)} ${releaseListingYear(r)||''} ${r.release_year||''}`.toLocaleLowerCase('sv').includes(term) &&
        (!type.value || r.release_type===type.value) &&
        (!decade.value || (decade.value==='unknown' ? !releaseListingYear(r) : releaseListingYear(r) && Math.floor(releaseListingYear(r)/10)*10===Number(decade.value)))
      ).sort((a,b)=> {
        if(sort.value==='title') return a.title.localeCompare(b.title,'sv');
        if(sort.value==='band') return bandNames.get(a.id).localeCompare(bandNames.get(b.id),'sv') || a.title.localeCompare(b.title,'sv');
        const yearA=releaseListingYear(a) || (sort.value==='newest' ? -1 : 9999);
        const yearB=releaseListingYear(b) || (sort.value==='newest' ? -1 : 9999);
        return (sort.value==='newest' ? yearB-yearA : yearA-yearB) || a.title.localeCompare(b.title,'sv');
      });
    },rows=>rows.map(r=>releaseRow(r, bandNames.get(r.id))).join(''),'release-stack',[[input,'input'],[type,'change'],[decade,'change'],[sort,'change']]);
    $('#registry-reset').addEventListener('click',()=> { input.value=''; type.value=''; decade.value=''; sort.value='oldest'; update(); });
  }

  // Public, read-only track metadata. Fetch only the release being viewed to
  // avoid downloading thousands of tracks in the archive snapshot.
  function groupTrackNotes(tracks) {
    const groups = new Map();
    tracks.forEach(track => {
      const note = String(track.notes || '').trim();
      if (note) groups.set(note, [...(groups.get(note) || []), track]);
    });
    return groups;
  }

  function sharedTrackNotes(groups, tracks) {
    const shared = [...groups].filter(([,items]) => items.length > 1);
    if (!shared.length) return '';
    const multiDisc = new Set(tracks.map(track => track.disc_number || 1)).size > 1;
    return '<details class="tracklist-shared-notes"><summary>Gemensamma anteckningar (' + shared.length + ')</summary>'
      + shared.map(([note,items]) => {
        const scope = items.length === tracks.length ? 'Alla spår' : 'Spår ' + items.map(track =>
          (multiDisc ? (track.disc_number || 1) + ':' : '') + String(track.track_number).padStart(2,'0')).join(', ');
        return '<div class="release-track-note"><strong>' + escapeHtml(scope) + '</strong><p>' + escapeHtml(note) + '</p></div>';
      }).join('') + '</details>';
  }

  function bindTrackInfo(holder) {
    holder.querySelectorAll('.release-track-toggle').forEach(button => {
      button.addEventListener('click', () => {
        const panel = button.closest('.release-track-main').querySelector('.release-track-info-body');
        if (!panel) return;
        const expanded = button.getAttribute('aria-expanded') !== 'true';
        button.setAttribute('aria-expanded', String(expanded));
        panel.hidden = !expanded;
      });
    });
  }

  // Release-level and track-level credits are distinct facts. A composer
  // listed on nine songs must not be silently promoted to a musician credit
  // for the physical release; show their documented songwriting separately.
  function renderReleaseCredits(releaseId, tracks=[], trackCredits=[], status='loading') {
    const holder=$('#release-credits');
    if(!holder || holder.dataset.releaseId!==String(releaseId))return;
    const albumCredits=creditsForRelease(releaseId);
    const albumRows=albumCredits.map(credit=>{
      const person=peopleById().get(credit.person_id);
      const name=credit.credited_as || person?.canonical_name || 'Okänd';
      const inner='<strong>'+escapeHtml(name)+'</strong>'
        +'<span>'+escapeHtml(roleSv(credit.role||''))+'</span>'
        +'<em>'+escapeHtml(person?.canonical_name||'')+'</em>';
      return person
        ? '<a href="'+escapeHtml(personHref(person))+'">'+inner+'</a>'
        : '<div class="release-credit-static">'+inner+'</div>';
    }).join('');
    const trackIds=new Set(tracks.map(track=>track.id));
    const trackNames=new Map(tracks.map(track=>[track.id,track.title]));
    const trackMetadata=new Map(tracks.map(track=>[track.id,track]));
    // Compact consecutive song numbers into readable ranges:
    // [1,2,3,5,6,8,10] => "1–3, 5–6, 8, 10".
    // Keep discs separate when a release has more than one disc.
    const trackNumberRanges=trackIdSet=>{
      const discs=new Map();
      trackIdSet.forEach(id=>{
        const track=trackMetadata.get(id);
        if(!track)return;
        const number=Number(track.track_number);
        if(!Number.isInteger(number) || number<1)return;
        const disc=Number(track.disc_number)||1;
        if(!discs.has(disc))discs.set(disc,new Set());
        discs.get(disc).add(number);
      });
      return [...discs.entries()].sort((a,b)=>a[0]-b[0]).map(([disc,numbers])=>{
        const sorted=[...numbers].sort((a,b)=>a-b);
        const ranges=[];
        let start=null,previous=null;
        const finish=()=>{
          if(start===null)return;
          ranges.push(start===previous?String(start):start+'–'+previous);
        };
        sorted.forEach(number=>{
          if(start===null){start=number;previous=number;}
          else if(number===previous+1){previous=number;}
          else {finish();start=number;previous=number;}
        });
        finish();
        return (discs.size>1?'CD '+disc+': ':'')+ranges.join(', ');
      }).join(' · ');
    };
    // Group by PERSON, not person + role. Different roles can cover
    // different songs, so preserve each role's individual track set.
    const byPerson=new Map();
    trackCredits.forEach(credit=>{
      if(!trackIds.has(credit.track_id))return;
      const person=peopleById().get(credit.person_id);
      const name=String(credit.credited_as||person?.canonical_name||'Okänd');
      const role=String(credit.role||'Ospecificerad roll');
      const key=String(credit.person_id||name.toLocaleLowerCase('sv'));
      if(!byPerson.has(key))byPerson.set(key,{person,name,roles:new Map()});
      const entry=byPerson.get(key);
      const roleKey=roleSv(role).trim().toLocaleLowerCase('sv');
      if(!entry.roles.has(roleKey))entry.roles.set(roleKey,{role,tracks:new Set()});
      entry.roles.get(roleKey).tracks.add(credit.track_id);
    });
    // A full-release credit takes precedence over the same role repeated
    // on every song. Never hide a different role or a partial-song credit.
    const redundantFullReleaseRole=(person,roleEntry)=>
      trackIds.size>0 && roleEntry.tracks.size===trackIds.size &&
      albumCredits.some(albumCredit=>
        albumCredit.person_id && albumCredit.person_id===person?.id &&
        roleSv(albumCredit.role||'').trim().toLocaleLowerCase('sv')===
          roleSv(roleEntry.role).trim().toLocaleLowerCase('sv'));
    const songRows=[...byPerson.values()]
      .sort((a,b)=>a.name.localeCompare(b.name,'sv'))
      .map(entry=>{
        const roles=[...entry.roles.values()]
          .filter(roleEntry=>!redundantFullReleaseRole(entry.person,roleEntry));
        if(!roles.length)return '';
        const creditedTracks=new Set(roles.flatMap(roleEntry=>[...roleEntry.tracks]));
        const scopeNumbers=trackNumberRanges(creditedTracks);
        const scope=scopeNumbers?'Spår '+scopeNumbers:creditedTracks.size+' av '+trackIds.size+' spår';
        // Show actual track ranges for different roles, not misleading
        // 9/10 counts. Compare track sets, not just their sizes.
        const sameTracks=(a,b)=>a.size===b.size && [...a].every(id=>b.has(id));
        const differentScopes=roles.some(roleEntry=>!sameTracks(roleEntry.tracks,creditedTracks));
        const labels=roles.map(roleEntry=>roleSv(roleEntry.role)+
          (differentScopes?' ('+(trackNumberRanges(roleEntry.tracks)||roleEntry.tracks.size+' spår')+')':''));
        const tooltip=roles.map(roleEntry=>roleSv(roleEntry.role)+': '+
          [...roleEntry.tracks].map(id=>trackNames.get(id)).filter(Boolean).join(', ')).join(' | ');
        const inner='<strong>'+escapeHtml(entry.name)+'</strong>'
          +'<span>'+escapeHtml(labels.join(', '))+'</span>'
          +'<em>'+escapeHtml(scope)+'</em>';
        return entry.person
          ? '<a href="'+escapeHtml(personHref(entry.person))+'" title="'+escapeHtml(tooltip)+'">'+inner+'</a>'
          : '<div class="release-credit-static" title="'+escapeHtml(tooltip)+'">'+inner+'</div>';
      }).join('');
    const albumSection=albumRows
      ? '<div class="release-credit-group"><h3>Utgåvekrediter</h3><div class="credit-list">'+albumRows+'</div></div>'
      : '';
    const songSection=songRows
      ? '<div class="release-credit-group"><h3>Låtkrediter</h3>'
        +'<p class="release-credit-explainer">Sammanställda från enskilda låtar. En kompositörskredit styrker låtskrivande, inte automatiskt medverkan på inspelningen. Se respektive låt och Källor för underlaget.</p>'
        +'<div class="credit-list">'+songRows+'</div></div>'
      : '';
    const unavailable=status==='loading'
      ? '<div class="empty-state">Hämtar låtcredits…</div>'
      : status==='error'
        ? '<div class="empty-state">Låtcredits kunde inte hämtas just nu.</div>'
        : '';
    const empty=!albumSection && !songSection && status==='ready'
      ? '<div class="empty-state">Krediter kartläggs.</div>'
      : '';
    holder.innerHTML=albumSection+songSection+unavailable+empty;
  }

  async function renderReleaseTracklist(releaseId) {
    const holder = $('#release-tracklist');
    if (!holder || holder.dataset.releaseId !== String(releaseId)) return;
    const activeHolder = () => {
      const current = $('#release-tracklist');
      return current?.dataset.releaseId === String(releaseId) ? current : null;
    };
    try {
      const query = `${cfg.supabaseUrl}/rest/v1/release_tracks?select=id,disc_number,track_number,title,duration_seconds,source_id,notes,credited_band_id&release_id=eq.${encodeURIComponent(releaseId)}&order=disc_number.asc,track_number.asc`;
      const headers = {apikey: cfg.publishableKey, Accept: 'application/json'};
      const res = await fetch(query, {headers});
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const tracks = await res.json();
      if (!Array.isArray(tracks)) throw new Error('Ogiltigt svar');
      if (!activeHolder()) return;
      if (!tracks.length) {
        renderReleaseSources(releaseId, [], [], 'ready');
        renderReleaseCredits(releaseId, [], [], 'ready');
        activeHolder().innerHTML = '<div class="empty-state">Låtlistan kartläggs.</div>';
        return;
      }

      let credits = [], creditStatus='ready';
      try {
        const ids = tracks.map(track => track.id).join(',');
        const creditsUrl = `${cfg.supabaseUrl}/rest/v1/release_track_credits?select=track_id,person_id,role,credited_as,source_id,notes&track_id=in.(${ids})`;
        const creditRes = await fetch(creditsUrl, {headers});
        if (!creditRes.ok) throw new Error('HTTP '+creditRes.status);
        credits = await creditRes.json();
        if(!Array.isArray(credits))throw new Error('Ogiltigt svar för låtcredits');
      } catch (error) {
        creditStatus='error';
        credits=[];
        console.warn('Spårcredits kunde inte hämtas', error);
      }
      if (!activeHolder()) return;
      renderReleaseSources(releaseId, tracks, credits, creditStatus);
      renderReleaseCredits(releaseId, tracks, credits, creditStatus);
      const byTrack = new Map();
      (Array.isArray(credits) ? credits : []).forEach(credit => {
        if (!byTrack.has(credit.track_id)) byTrack.set(credit.track_id, []);
        byTrack.get(credit.track_id).push(credit);
      });
      const noteGroups = groupTrackNotes(tracks);
      // Visa artist per låt bara när utgåvan faktiskt har olika artister,
      // eller när en spårartist skiljer sig från utgåvans enda registrerade band.
      // En samling med enbart ett band behöver inte upprepa bandnamnet heller.
      const releaseBandIds = new Set(state.releaseBands
        .filter(link => link.release_id === releaseId)
        .map(link => link.band_id));
      const creditedBandIds = new Set(tracks.map(track => track.credited_band_id).filter(Boolean));
      const showTrackArtists = releaseBandIds.size > 1 || creditedBandIds.size > 1
        || [...creditedBandIds].some(bandId => !releaseBandIds.has(bandId));
      const formatDuration = seconds => {
        if (seconds === null || seconds === undefined || !Number.isFinite(Number(seconds))) return '';
        const total = Number(seconds);
        return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
      };
      activeHolder().innerHTML = `<ol class="release-tracks">${tracks.map((track,index) => {
        const displayCredits = (byTrack.get(track.id) || []).map(credit => {
          const person = peopleById().get(credit.person_id);
          const name = credit.credited_as || person?.canonical_name || 'Okänd';
          return `${escapeHtml(name)} · ${escapeHtml(roleSv(credit.role || ''))}`;
        }).join(' · ');
        const performer = bandsById().get(track.credited_band_id);
        const performerHtml = showTrackArtists && performer
          ? '<span class="release-track-performer">Artist: <a href="' + escapeHtml(bandHref(performer)) + '">' + escapeHtml(performer.canonical_name) + '</a></span>'
          : '';
        const note = String(track.notes || '').trim();
        const notes = note && noteGroups.get(note).length === 1 ? `<span class="release-track-note">${escapeHtml(note)}</span>` : '';
        // A printed cassette J-card can provide physical side and position
        // without changing the shared track-number data model.
        const sideRe = /^ORIGINALKASSETTENS TRYCKTA SPÅRLISTA: Sida ([AB]), spår ([0-9]+)/;
        const sideMatch = String(track.notes || '').match(sideRe);
        const previousMatch = index ? String(tracks[index-1].notes || '').match(sideRe) : null;
        const sideHeading = sideMatch && (!previousMatch || previousMatch[1] !== sideMatch[1])
          ? '<li class="release-track-side-heading" style="list-style:none;font-size:.78rem;font-weight:800;letter-spacing:.13em;padding:.85rem 0 .35rem">SIDA ' + sideMatch[1] + '</li>'
          : '';
        const trackLabel = sideMatch ? sideMatch[1] + sideMatch[2] : String(track.track_number).padStart(2,'0');
        return `${sideHeading}<li class="release-track">
          <span class="release-track-number">${trackLabel}</span>
          <div class="release-track-main">
            <div class="release-track-header"><strong>${escapeHtml(track.title)}</strong><div class="release-track-actions">
              ${youtubeTrackLink(releaseId, track.title)}
              ${displayCredits || notes ? `<button class="release-track-toggle" type="button" aria-expanded="false" aria-controls="track-info-${escapeHtml(releaseId)}-${escapeHtml(track.id)}" aria-label="Mer info om ${escapeHtml(track.title)}">Mer info</button>` : ''}
            </div></div>
            ${performerHtml}
            ${displayCredits || notes ? `<div class="release-track-info-body" id="track-info-${escapeHtml(releaseId)}-${escapeHtml(track.id)}" hidden>
              ${displayCredits ? `<span class="release-track-credit">${displayCredits}</span>` : ''}
              ${notes}
            </div>` : ''}
          </div>
          <span class="release-track-duration">${formatDuration(track.duration_seconds)}</span>
        </li>`;
      }).join('')}</ol>${sharedTrackNotes(noteGroups, tracks)}`;
      bindTrackInfo(activeHolder());
    } catch (error) {
      console.warn('Låtlistan kunde inte hämtas', error);
      if (activeHolder()) {
        activeHolder().innerHTML = '<div class="empty-state">Låtlistan kunde inte hämtas just nu.</div>';
        renderReleaseSources(releaseId, [], [], 'error');
        renderReleaseCredits(releaseId, [], [], 'error');
      }
    }
  }

  function renderReleaseSources(releaseId, tracks = [], trackCredits = [], status = 'loading') {
    const holder = $('#release-sources');
    if (!holder || holder.dataset.releaseId !== String(releaseId)) return;
    const claims = claimsForEntity('release', releaseId);
    const known = new Map(state.sources.map(source => [source.id, source]));
    const claimSources = sourcesForClaims(claims);
    const trackSourceIds = new Set(tracks.map(track => track.source_id).filter(Boolean));
    const creditSourceIds = new Set(trackCredits.map(credit => credit.source_id).filter(Boolean));
    const sources = new Map(claimSources.map(source => [source.id, source]));
    [...trackSourceIds, ...creditSourceIds].forEach(id => {
      if (known.has(id)) sources.set(id, known.get(id));
    });
    const sourcedTracks = tracks.filter(track => known.has(track.source_id)).length;
    const sourcedCredits = trackCredits.filter(credit => known.has(credit.source_id)).length;
    const summary = [];
    if (sourcedTracks) summary.push(sourcedTracks + ' av ' + tracks.length + ' spår har registrerad källa');
    if (sourcedCredits) summary.push(sourcedCredits + ' av ' + trackCredits.length + ' spårkrediter har registrerad källa');
    const note = status === 'loading' ? 'Källor för låtlistan hämtas…'
      : status === 'error' ? 'Källor för låtlistan kunde inte kontrolleras just nu.'
      : summary.length ? summary.join('. ') + '. Källhänvisningarna gäller dessa uppgifter, inte automatiskt hela utgåvan.'
      : 'Inga källkopplingar är registrerade för låtlistans spår. Det betyder inte att källor saknas utanför arkivet.';
    const context = $('#release-source-status');
    if (context) context.innerHTML = (claims.length ? claimList(claims) : '')
      + '<p class="empty-state">' + escapeHtml(note) + '</p>';
    holder.innerHTML = sources.size ? [...sources.values()].map(source => {
      const scope = [];
      if (claimSources.some(item => item.id === source.id)) scope.push('Källkopplade faktauppgifter');
      if (trackSourceIds.has(source.id)) scope.push('Låtlista: ' + tracks.filter(track => track.source_id === source.id).map(track => track.title).join(', '));
      if (creditSourceIds.has(source.id)) scope.push('Spårkrediter');
      return sourceList([source]) + '<p class="release-track-note">' + escapeHtml(scope.join(' · ')) + '</p>';
    }).join('') : '<div class="empty-state">' + (status === 'loading' ? 'Hämtar källhänvisningar…' : 'Inga källhänvisningar att visa för de inlästa uppgifterna.') + '</div>';
  }

  function renderReleaseDetail(r) {
    const linkedBands = state.releaseBands.filter(link => link.release_id === r.id)
      .map(link => bandsById().get(link.band_id)).filter(Boolean);
    const band = linkedBands.length === 1 ? linkedBands[0] : null;
    const credits = creditsForRelease(r.id);
    const claims = claimsForEntity('release', r.id);
    const sources = sourcesForClaims(claims);
    const gallery = releaseGallery(r);
    const isJuvenile1997=r.id==='a0aef6e4-1246-405e-8cb0-5e90e1455229';
    const juvenileArtworkNote=isJuvenile1997
      ? '<div class="archive-cover-disclaimer"><strong>AI-bearbetad rekonstruktion av originalomslaget (1997).</strong> Baserad på ett fotografi av demokassetten. Perspektiv, kontrast och skuggor har bearbetats digitalt och vissa detaljer kan avvika från originalet. <a href="assets/archive-media/gallery/the-unkinds/juvenile-battlecries-original-photo.svg" target="_blank" rel="noopener">Se originalfotografiet</a>.</div>'
      : '';
    const meta = [releaseListingYear(r) || 'Årtal söks', releaseListingContext(r), r.release_type, r.format, linkedBands.length > 1 ? 'Samlingsalbum · ' + linkedBands.map(b => b.canonical_name).join(', ') : band?.canonical_name].filter(Boolean).map(x => `<span>${escapeHtml(x)}</span>`).join('');
    app.innerHTML = `${breadcrumbs([{label:'Utgåvor',href:'#/utgavor'},{label:r.title}])}${pageHeader('UTGÅVA / ARKIVPOST',escapeHtml(r.title),'',meta,r.title.length > 36 ? 'release-page-hero release-page-hero-long' : 'release-page-hero')}
      <section class="section detail-layout release-detail-layout first-section">
        <aside class="detail-aside">${releaseMedia(r) ? `<figure class="detail-media release-artwork"><img src="${releaseMedia(r)}" alt="${escapeHtml(r.title)}"></figure>${isJuvenile1997 ? juvenileArtworkNote : externalMediaCredit(releaseMedia(r))}` : ''}${spotifyLink(band, r.id)}<div class="aside-label">Utgåva</div><p>${escapeHtml(r.description || `En ${r.release_type || 'utgåva'} från ${r.release_year || 'okänt år'} i arkivet.`)}</p>${band ? `<a class="button button-ghost aside-button" href="${bandHref(band)}">Öppna ${escapeHtml(band.canonical_name)}</a>` : ''}</aside>
        <div class="detail-main">

          ${releaseVersionsPanel(r)}
          <section class="content-section"><div class="content-head"><span>01</span><h2>Låtlista</h2></div><div id="release-tracklist" class="release-tracklist" data-release-id="${escapeHtml(r.id)}"><div class="empty-state">Hämtar låtlistan…</div></div></section>
          ${youtubeSection(band, r.id)}
          <section class="content-section"><div class="content-head"><span>02</span><h2>Krediter</h2></div><div id="release-credits" data-release-id="${escapeHtml(r.id)}"></div></section>
          ${gallery.length ? `<section class="content-section"><div class="content-head"><span>03</span><h2>Omslag & originalmaterial</h2></div>${archiveGallery(gallery)}</section>` : ''}
          <section class="content-section"><div class="content-head"><span>${gallery.length ? '04':'03'}</span><h2>Källäge</h2></div><div id="release-source-status"></div></section>
          <section class="content-section"><div class="content-head"><span>${gallery.length ? '05':'04'}</span><h2>Källor</h2></div><div id="release-sources" data-release-id="${escapeHtml(r.id)}"></div></section>
        </div>
      </section>`;
    renderReleaseCredits(r.id);
    renderReleaseSources(r.id);
    renderReleaseTracklist(r.id);
  }

  function timelineRows() {
    const rows = [], localIds = new Set(uppsalaBands().map(b=>b.id));
    const releaseLocal = new Set(state.releaseBands.filter(link=>localIds.has(link.band_id)).map(link=>link.release_id));
    state.releases.filter(isOriginalTimelineRelease).forEach(r => {
      const b = releaseBand(r.id);
      const credits = creditsForRelease(r.id).map(c => `${personName(c.person_id)} (${roleSv(c.role)})`);
      rows.push({year:releaseListingYear(r), kind:'release', local:releaseLocal.has(r.id) || localIds.has(b?.id),
        href:releaseHref(r), title:`${b?.canonical_name || 'Okänt band'} — ${r.title}`,
        text:releaseListingContext(r) || 'Utgåva i arkivet.', credits:credits.join(', '), tags:[r.release_type,r.format].filter(Boolean)});
    });
    const bandMap = bandsById();
    state.claims.filter(c => c.claim_type === 'band_formation' && c.from_year).forEach(c => {
      const ent = state.claimEntities.find(e => e.claim_id === c.id && e.entity_type === 'band' && e.entity_role === 'subject');
      const b = ent ? bandMap.get(ent.entity_id) : null;
      rows.push({year:c.from_year, kind:'formation', local:localIds.has(b?.id), href:b ? bandHref(b) : '#/band',
        title:b?.canonical_name || 'Ny knutpunkt', text:translateClaim(c.statement), tags:['Bandbildning',statusSv(c.status)]});
    });
    return rows.sort((a,b) => (a.year || 9999) - (b.year || 9999) || a.title.localeCompare(b.title,'sv'));
  }

  function groupTimelineRows(rows) {
    const groups = new Map();
    rows.forEach(row => {
      const year = row.year ? String(row.year) : '';
      if (!groups.has(year)) groups.set(year, {year, events:[]});
      groups.get(year).events.push(row);
    });
    return [...groups.values()];
  }

  function renderTimeline() {
    const rows = timelineRows();
    const decades = [...new Set(rows.filter(row=>row.year).map(row=>Math.floor(row.year/10)*10))].sort((a,b)=>a-b);
    const event = row => '<article class="timeline-content"><h3><a href="' + escapeHtml(row.href) + '">' + escapeHtml(row.title)
      + '</a></h3><p>' + escapeHtml(row.text) + '</p>'
      + (row.credits ? '<details class="timeline-credits"><summary>Visa dokumenterade krediter</summary><p>' + escapeHtml(row.credits) + '</p></details>' : '')
      + '<div class="timeline-tags">' + row.tags.map(t => '<span class="tag">' + escapeHtml(t) + '</span>').join('') + '</div></article>';
    app.innerHTML = `${pageHeader('ÅR FÖR ÅR','Tidslinjen','Originalutgåvor och dokumenterade bandbildningar i kronologisk ordning. Återutgåvor och senare arkivpubliceringar finns kvar i diskografin. Årtal utan dokumenterad uppgift visas sist.')}
      <section class="section page-section first-section">
        <div class="index-toolbar"><label class="search-box"><span>Sök i tidslinjen</span><input id="timeline-search" type="search" placeholder="Band, utgåva, person eller år…"></label><div class="index-count"><strong id="timeline-count"></strong> händelser</div></div>
        <div class="band-filter-bar">
          <label class="band-filter-field"><span>Årtionde</span><select id="timeline-decade"><option value="">Alla årtionden</option>${decades.map(year=>`<option value="${year}">${year}-talet</option>`).join('')}<option value="unknown">Årtal saknas</option></select></label>
          <label class="band-filter-field"><span>Händelsetyp</span><select id="timeline-kind"><option value="">Alla händelser</option><option value="release">Utgåvor</option><option value="formation">Bandbildningar</option></select></label>
          <label class="band-filter-field"><span>Bandkoppling</span><select id="timeline-scope"><option value="">Alla band i arkivet</option><option value="uppsala">Endast klassade Uppsala-band</option></select></label>
        </div>
        <button id="timeline-reset" class="band-filter-reset registry-reset" type="button">Rensa filter</button>
        <div class="timeline" id="timeline-results"></div>
        <div class="registry-footer"><p id="timeline-status" role="status"></p><button id="timeline-more" class="button button-dark" type="button">Visa fler år</button></div>
      </section>`;
    const input=$('#timeline-search'), decade=$('#timeline-decade'), kind=$('#timeline-kind'), scope=$('#timeline-scope'), more=$('#timeline-more');
    let limit=8;
    function update(append=false) {
      const term=input.value.trim().toLocaleLowerCase('sv');
      const filtered=rows.filter(row=>
        (!kind.value || row.kind===kind.value) && (!scope.value || row.local) &&
        (!decade.value || (decade.value==='unknown' ? !row.year : row.year && Math.floor(row.year/10)*10===Number(decade.value))) &&
        `${row.title} ${row.text} ${row.credits || ''} ${row.year || ''} ${row.tags.join(' ')}`.toLocaleLowerCase('sv').includes(term));
      const groups=groupTimelineRows(filtered), visible=groups.slice(0,limit), holder=$('#timeline-results');
      const previous=holder.querySelectorAll('.timeline-year-group').length;
      holder.innerHTML=visible.length ? visible.map(group=>'<section class="timeline-row timeline-year-group" aria-label="' + escapeHtml(group.year || 'Årtal saknas')
        + '"><h2 class="timeline-year">' + escapeHtml(group.year || 'Årtal saknas') + '</h2><div class="timeline-events">'
        + group.events.map(event).join('') + '</div></section>').join('') : '<div class="empty-state">Inga träffar. Prova ett annat sökord eller rensa filtren.</div>';
      $('#timeline-count').textContent=filtered.length;
      $('#timeline-status').textContent=`Visar ${visible.reduce((sum,group)=>sum+group.events.length,0)} av ${filtered.length} händelser · ${visible.length} av ${groups.length} årsgrupper`;
      more.hidden=visible.length>=groups.length;
      if(append && more.hidden) holder.querySelectorAll('.timeline-year-group')[previous]?.querySelector('a')?.focus();
    }
    [[input,'input'],[decade,'change'],[kind,'change'],[scope,'change']].forEach(([control,eventName])=>control.addEventListener(eventName,()=> {limit=8;update();}));
    more.addEventListener('click',()=> {limit+=8;update(true);});
    $('#timeline-reset').addEventListener('click',()=> {input.value='';decade.value='';kind.value='';scope.value='';limit=8;update();});
    update();
  }

  function claimList(claims) {
    if (!claims.length) return '<div class="empty-state">Fler uppgifter ska källkopplas.</div>';
    return `<div class="claim-list">${claims.sort((a,b) => (b.confidence || 0) - (a.confidence || 0)).map(c => `<article><div><span class="status-pill ${escapeHtml(c.status)}">${escapeHtml(statusSv(c.status))}</span>${c.confidence != null ? `<small>${c.confidence}%</small>` : ''}</div><p>${escapeHtml(translateClaim(c.statement))}</p></article>`).join('')}</div>`;
  }

  function sourceList(sources) {
    return `<div class="sources-list">${sources.map((s,i) => `<a class="source-row" href="${escapeHtml(s.url || '#') }" ${s.url ? 'target="_blank" rel="noopener"' : ''}><div class="source-index">${String(i+1).padStart(2,'0')}</div><div class="source-title">${escapeHtml(s.title)}</div><div class="source-publisher">${escapeHtml(s.publisher || s.source_type || '')}</div><div class="source-quality ${escapeHtml(s.reliability)}">${escapeHtml(sourceReliabilitySv(s.reliability))}</div></a>`).join('')}</div>`;
  }

  function renderSources() {
    const ordered = [...state.sources].sort((a,b) => (a.reliability === 'high' ? -1 : 1) - (b.reliability === 'high' ? -1 : 1) || a.title.localeCompare(b.title,'sv'));
    const qualities = [...new Set(ordered.map(s=>s.reliability || 'unknown'))];
    app.innerHTML = `${pageHeader('KÄLLLÄGET ÄR EN DEL AV HISTORIEN','Källor','Arkivet skiljer mellan förstahandskällor, bandens egna historieskrivningar och specialistdatabaser.')}
      <section class="section page-section first-section">
        <div class="index-toolbar"><label class="search-box"><span>Sök källa</span><input id="source-search" type="search" placeholder="Titel, utgivare eller webbadress…"></label><div class="index-count"><strong id="registry-count"></strong> källor</div></div>
        <div class="band-filter-bar"><label class="band-filter-field"><span>Källbedömning</span><select id="source-quality"><option value="">Alla bedömningar</option>${qualities.map(q=>`<option value="${escapeHtml(q)}">${escapeHtml(sourceReliabilitySv(q))}</option>`).join('')}</select></label></div>
        <button class="band-filter-reset registry-reset" id="registry-reset" type="button">Rensa filter</button>
        <div id="source-results"></div>${registryFooter()}
      </section>`;
    const input=$('#source-search'), quality=$('#source-quality');
    const update=bindRegistry(()=> {
      const term=input.value.trim().toLocaleLowerCase('sv');
      return ordered.filter(s=>(!quality.value || (s.reliability || 'unknown')===quality.value) &&
        `${s.title} ${s.publisher||''} ${s.url||''}`.toLocaleLowerCase('sv').includes(term));
    },sourceList,'source-results',[[input,'input'],[quality,'change']]);
    $('#registry-reset').addEventListener('click',()=> { input.value=''; quality.value=''; update(); });
  }

  function renderNetwork() {
    const bands = uppsalaBands().slice().sort((a,b) => a.canonical_name.localeCompare(b.canonical_name,'sv'));
    const people = state.people;
    const bandById = new Map(bands.map(b => [String(b.id), b]));
    const personById = new Map(people.map(p => [String(p.id), p]));
    const memberships = state.memberships || [];
    const relationEdges = state.relations.filter(r => bandById.has(String(r.from_band_id)) && bandById.has(String(r.to_band_id)));
    const bandPerson = new Map(bands.map(b => [String(b.id), []]));
    const personBands = new Map(people.map(p => [String(p.id), []]));
    memberships.forEach(m => {
      const bid=String(m.band_id), pid=String(m.person_id);
      if (!bandById.has(bid) || !personById.has(pid)) return;
      if (!bandPerson.get(bid).includes(pid)) bandPerson.get(bid).push(pid);
      if (!personBands.get(pid).includes(bid)) personBands.get(pid).push(bid);
    });
    const query = new URLSearchParams(location.hash.split('?')[1] || '');
    let selected = query.get('band') && bandById.has(query.get('band')) ? query.get('band') : (bands.find(b=>bandPerson.get(String(b.id)).length>1)?.id || bands[0]?.id);
    selected = String(selected || '');
    let mode = 'explore', depth = 1, showLabels = true;
    let expandedPerson = null;
    let transform={x:0,y:0,k:1}, drag=null;
    app.innerHTML = `${pageHeader('VEM LEDER VIDARE TILL VEM?','Nätverket','Utforska banden, musikerna och deras dokumenterade kopplingar. Välj ett band eller sök efter en person för att börja.')}
      <section class="section page-section first-section network-page">
        <div class="network-toolbar">
          <label class="network-search-label" for="network-search">SÖK BAND ELLER PERSON</label>
          <input id="network-search" type="search" list="network-options" placeholder="Sök bland alla dokumenterade band och personer…" autocomplete="off">
          <datalist id="network-options">${[...bands.map(b=>b.canonical_name),...people.map(p=>p.canonical_name)].map(n=>`<option value="${escapeHtml(n)}">`).join('')}</datalist>
          <div class="network-random-actions"><span>Upptäck något nytt</span><button id="network-random-band" type="button">⚄ Slumpa band</button><button id="network-random-person" type="button">⚄ Slumpa person</button><span id="network-random-status" class="network-random-status" role="status" aria-live="polite"></span></div>
          <div class="network-toolbar-row"><div class="network-tabs"><button class="active" data-mode="explore">Utforska</button><button data-mode="all">Hela nätverket</button></div><label class="network-depth-label">Kopplingar <select id="network-depth"><option value="1">1 nivå</option><option value="2">2 nivåer</option></select></label><label class="network-label-toggle"><input id="network-labels" type="checkbox" checked> Visa namn</label><button id="network-fullscreen" class="network-fullscreen-btn" type="button" aria-pressed="false">⛶ Visa helskärm</button></div>
        </div>
        <div class="degrees-panel">
          <div class="degrees-header"><span class="section-kicker">UPPSALA DEGREES OF METAL</span><h2>Hur många steg skiljer er åt?</h2><p>Sök den kortaste dokumenterade kedjan via gemensamma bandmedlemskap.</p></div>
          <div class="degrees-form"><label>Från musiker<input id="degrees-from" list="degrees-people" placeholder="Välj person" autocomplete="off"></label><label>Till musiker<input id="degrees-to" list="degrees-people" placeholder="Välj person" autocomplete="off"></label><datalist id="degrees-people">${people.map(p=>`<option value="${escapeHtml(p.canonical_name)}"></option>`).join('')}</datalist><button id="degrees-find" type="button">Hitta kopplingen →</button></div>
          <div id="degrees-result" class="degrees-result" role="status" aria-live="polite"></div>
        </div>
        <div class="network-layout"><div class="network-shell"><svg id="network" viewBox="0 0 1200 720" aria-label="Interaktiv karta över band och personer" role="img"><g id="network-scene"></g></svg>
          <div class="network-map-controls"><button id="net-plus" title="Zooma in" aria-label="Zooma in">+</button><button id="net-minus" title="Zooma ut" aria-label="Zooma ut">−</button><button id="net-reset" title="Anpassa nätverket till vyn" aria-label="Visa hela nätverket">⤢</button><span id="net-zoom-level">100%</span></div><div class="network-hint">Scrolla för att zooma · Dra för att flytta</div>
          <div class="network-legend"><span><i class="legend-band"></i> Band</span><span><i class="legend-person"></i> Person</span><span><i class="legend-line"></i> Koppling</span></div>
          </div><aside class="network-details" id="network-details"></aside></div>
        <p class="network-note" id="network-note"></p>
      </section>`;
    const svg = $('#network'), scene = $('#network-scene'), details = $('#network-details');
    const search=$('#network-search');
    const randomPeople=people.filter(p=>(personBands.get(String(p.id))||[]).length);
    $('#network-random-band').disabled=!bands.length;
    $('#network-random-person').disabled=!randomPeople.length;
    function focusNetwork(band,person=null){
      selected=String(band.id);
      expandedPerson=person?String(person.id):null;
      mode='explore';
      $('#network-depth').disabled=false;
      document.querySelectorAll('[data-mode]').forEach(btn=>btn.classList.toggle('active',btn.dataset.mode===mode));
      search.value=(person||band).canonical_name;
      draw();
      if(person)showPerson(person);
    }
    function randomItem(items,currentId){
      const alternatives=items.filter(item=>String(item.id)!==String(currentId));
      const pool=alternatives.length?alternatives:items;
      return pool.length?pool[Math.floor(Math.random()*pool.length)]:null;
    }
    $('#network-random-band').addEventListener('click',()=>{
      const band=randomItem(bands,selected);
      if(!band)return;
      focusNetwork(band);
      $('#network-random-status').textContent=`Valt band: ${band.canonical_name}`;
    });
    $('#network-random-person').addEventListener('click',()=>{
      const person=randomItem(randomPeople,expandedPerson);
      if(!person)return;
      const linked=personBands.get(String(person.id));
      focusNetwork(bandById.get(linked[0]),person);
      $('#network-random-status').textContent=`Vald person: ${person.canonical_name}`;
    });
    const colleagueGraph=colleagueIndex();
    const fromInput=$('#degrees-from'),toInput=$('#degrees-to'),degreesResult=$('#degrees-result');
    function findDegrees(){
      const resolve=value=>people.find(p=>p.canonical_name.toLocaleLowerCase('sv')===value.trim().toLocaleLowerCase('sv'));
      const from=resolve(fromInput.value),to=resolve(toInput.value);
      if(!from||!to){degreesResult.textContent='Välj två personer från arkivets lista.';return;}
      const path=shortestColleaguePath(colleagueGraph,String(from.id),String(to.id));
      if(!path){degreesResult.textContent='Ingen dokumenterad koppling hittades mellan dessa personer.';return;}
      const steps=path.length-1;
      const chain=path.map((id,i)=>{
        const person=colleagueGraph.people.get(id);
        const bands=i<path.length-1?(colleagueGraph.neighbors.get(id)?.get(path[i+1])||[]):[];
        return `<div class="degrees-chain-node"><a href="${personHref(person)}">${escapeHtml(person.canonical_name)}</a></div>${bands.length?`<div class="degrees-chain-link">↓ Gemensamt band: ${bands.map(b=>`<a href="${bandHref(b)}">${escapeHtml(b.canonical_name)}</a>`).join(' / ')}</div>`:''}`;
      }).join('');
      degreesResult.innerHTML=`<strong>${steps} ${steps===1?'steg':'steg'} mellan ${escapeHtml(from.canonical_name)} och ${escapeHtml(to.canonical_name)}</strong><p>Kortaste kedjan utifrån registrerade medlemskap. Samtidig aktivitet är inte verifierad.</p><div class="degrees-chain">${chain}</div>`;
    }
    $('#degrees-find').addEventListener('click',findDegrees);
    [fromInput,toInput].forEach(el=>el.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();findDegrees();}}));

    const networkPage=$('.network-page');
    const fullscreenBtn=$('#network-fullscreen');
    function setFullscreen(enabled){
      networkPage.classList.toggle('network-is-fullscreen',enabled);
      document.body.classList.toggle('network-body-fullscreen',enabled);
      fullscreenBtn.textContent=enabled?'✕ Stäng helskärm':'⛶ Visa helskärm';
      fullscreenBtn.setAttribute('aria-pressed',String(enabled));
      fullscreenBtn.setAttribute('aria-label',enabled?'Stäng helskärmsvyn':'Öppna nätverket i helskärm');
      resetView();
    }
    fullscreenBtn.addEventListener('click',()=>setFullscreen(!networkPage.classList.contains('network-is-fullscreen')));
    document.addEventListener('keydown',e=>{if(e.key==='Escape'&&networkPage.isConnected&&networkPage.classList.contains('network-is-fullscreen'))setFullscreen(false);});

    function focusedGraph() {
      const bandIds=new Set([selected]),peopleIds=new Set(bandPerson.get(selected)||[]),edges=[];
      if(expandedPerson && personById.has(expandedPerson)){
        peopleIds.add(expandedPerson);
        (personBands.get(expandedPerson)||[]).forEach(bid=>bandIds.add(bid));
      }
      if(depth===2){
        peopleIds.forEach(pid=>(personBands.get(pid)||[]).forEach(bid=>bandIds.add(bid)));
        relationEdges.forEach(r=>{
          if(String(r.from_band_id)===selected)bandIds.add(String(r.to_band_id));
          if(String(r.to_band_id)===selected)bandIds.add(String(r.from_band_id));
        });
      }
      const nodes=[...bandIds].map(id=>({id:'b'+id,type:'band',ref:bandById.get(id),focus:id===selected}))
        .concat([...peopleIds].map(id=>({id:'p'+id,type:'person',ref:personById.get(id)})));
      const ids=new Set(nodes.map(n=>n.id));
      bandIds.forEach(bid=>(bandPerson.get(bid)||[]).forEach(pid=>{
        if(ids.has('p'+pid))edges.push({a:'b'+bid,b:'p'+pid});
      }));
      relationEdges.forEach(r=>{
        const a='b'+r.from_band_id,b='b'+r.to_band_id;
        if(ids.has(a)&&ids.has(b))edges.push({a,b,relation:true});
      });
      return {nodes,edges};
    }
    function entireGraph() {
      const nodes=bands.map(b=>({id:'b'+b.id,type:'band',ref:b,focus:String(b.id)===selected}));
      const edges=relationEdges.map(r=>({a:'b'+r.from_band_id,b:'b'+r.to_band_id,relation:true}));
      const joined = new Map();
      personBands.forEach(bs=>{
        for(let i=0;i<bs.length;i++)for(let j=i+1;j<bs.length;j++){
          const a='b'+bs[i],b='b'+bs[j];if(a===b)continue;
          const key=[a,b].sort().join('|');if(!joined.has(key)){joined.set(key,true);edges.push({a,b,shared:true});}
        }
      });
      return {nodes,edges};
    }
    function layout(graph) {
      const positions=new Map();
      if(mode==='explore'){
        const otherBands=graph.nodes.filter(n=>n.type==='band'&&!n.focus);
        const members=graph.nodes.filter(n=>n.type==='person');
        if(expandedPerson && members.some(n=>String(n.ref.id)===expandedPerson)){
          // Keep the selected band, the expanded musician and their other bands
          // in distinct columns to avoid placing a person on top of a band.
          positions.set('b'+selected,{x:235,y:360});
          positions.set('p'+expandedPerson,{x:575,y:360});
          const connected=otherBands.filter(n=>(personBands.get(expandedPerson)||[]).includes(String(n.ref.id)));
          const remaining=otherBands.filter(n=>!connected.includes(n));
          connected.forEach((n,i)=>{
            const offset=i-(connected.length-1)/2;
            positions.set(n.id,{x:920+(i%2)*32,y:360+offset*Math.min(138,580/Math.max(1,connected.length))});
          });
          remaining.forEach((n,i)=>{
            const angle=-Math.PI/2+i*2*Math.PI/Math.max(1,remaining.length);
            positions.set(n.id,{x:810+Math.cos(angle)*95,y:360+Math.sin(angle)*270});
          });
          const others=members.filter(n=>String(n.ref.id)!==expandedPerson);
          others.forEach((n,i)=>{
            const y=360+(i-(others.length-1)/2)*Math.min(145,540/Math.max(1,others.length));
            positions.set(n.id,{x:380,y});
          });
          return positions;
        }
        positions.set('b'+selected,{x:600,y:360});
        // Put the outer bands on a stable ring, then position musicians
        // towards the bands they connect, rather than by their list order.
        otherBands.forEach((n,i)=>{
          const angle=-Math.PI/2+i*Math.PI*2/Math.max(1,otherBands.length);
          positions.set(n.id,{x:600+Math.cos(angle)*440,y:360+Math.sin(angle)*290});
        });
        const buckets=new Map();
        members.forEach((n,i)=>{
          const linked=(personBands.get(String(n.ref.id))||[])
            .filter(id=>id!==selected&&positions.has('b'+id))
            .map(id=>positions.get('b'+id));
          let x,y;
          if(linked.length){
            const bx=linked.reduce((sum,p)=>sum+p.x,0)/linked.length;
            const by=linked.reduce((sum,p)=>sum+p.y,0)/linked.length;
            // Balance towards the selected band without losing the direction
            // of the person's other documented band connections.
            x=600+(bx-600)*.58;
            y=360+(by-360)*.58;
          }else{
            const angle=-Math.PI/2+i*Math.PI*2/Math.max(1,members.length);
            x=600+Math.cos(angle)*165;
            y=360+Math.sin(angle)*140;
          }
          const key=Math.round(x/65)+','+Math.round(y/65);
          const count=buckets.get(key)||0;
          buckets.set(key,count+1);
          if(count){
            const angle=count*2.399963229728653;
            x+=Math.cos(angle)*Math.sqrt(count)*48;
            y+=Math.sin(angle)*Math.sqrt(count)*43;
          }
          positions.set(n.id,{x,y});
        });
        if(expandedPerson && positions.has('p'+expandedPerson)){
          const anchor=positions.get('p'+expandedPerson);
          const expandedBands=otherBands.filter(n=>(personBands.get(expandedPerson)||[]).includes(String(n.ref.id)));
          expandedBands.forEach((n,i)=>{
            const a=-Math.PI/2+(i-(expandedBands.length-1)/2)*Math.min(.58,2.7/Math.max(1,expandedBands.length));
            const distance=190+Math.min(i%3,2)*20;
            positions.set(n.id,{x:anchor.x+Math.cos(a)*distance,y:anchor.y+Math.sin(a)*distance});
          });
        }
        return positions;
      }
      const {nodes,edges}=graph, N=nodes.length;
      nodes.forEach((n,i)=>{
        const angle=i*2.399963229728653,r=Math.sqrt((i+.5)/Math.max(N,1))*285;
        positions.set(n.id,{x:600+Math.cos(angle)*r*1.6,y:360+Math.sin(angle)*r});
      });
      for(let step=0;step<150;step++){
        const move=new Map(nodes.map(n=>[n.id,{x:0,y:0}]));
        for(let i=0;i<N;i++)for(let j=i+1;j<N;j++){
          const a=positions.get(nodes[i].id),b=positions.get(nodes[j].id);
          let dx=a.x-b.x,dy=a.y-b.y,d2=Math.max(150,dx*dx+dy*dy),d=Math.sqrt(d2);
          const f=Math.min(9,9000/d2);
          move.get(nodes[i].id).x+=dx/d*f;move.get(nodes[i].id).y+=dy/d*f;
          move.get(nodes[j].id).x-=dx/d*f;move.get(nodes[j].id).y-=dy/d*f;
        }
        edges.forEach(e=>{
          const a=positions.get(e.a),b=positions.get(e.b);if(!a||!b)return;
          const dx=b.x-a.x,dy=b.y-a.y,d=Math.max(1,Math.hypot(dx,dy));
          const force=(d-140)*.018;
          move.get(e.a).x+=dx/d*force;move.get(e.a).y+=dy/d*force;
          move.get(e.b).x-=dx/d*force;move.get(e.b).y-=dy/d*force;
        });
        nodes.forEach(n=>{
          const p=positions.get(n.id),v=move.get(n.id);
          p.x+=Math.max(-11,Math.min(11,v.x+(600-p.x)*.006));
          p.y+=Math.max(-11,Math.min(11,v.y+(360-p.y)*.006));
        });
      }
      return positions;
    }
    function draw() {
      const graph=mode==='all'?entireGraph():focusedGraph(), pos=layout(graph);
      const radius = mode==='all'?11:19;
      let html='<g class="network-edges">';
      graph.edges.forEach(e=>{const a=pos.get(e.a),b=pos.get(e.b);if(a&&b)html+=`<line class="net-line ${e.relation?'relation':''}" x1="${a.x.toFixed(1)}" y1="${a.y.toFixed(1)}" x2="${b.x.toFixed(1)}" y2="${b.y.toFixed(1)}"></line>`;});
      html+='</g>';
      graph.nodes.forEach(n=>{
        const p=pos.get(n.id),isBand=n.type==='band',r=isBand?radius*(n.focus?1.45:1):(mode==='all'?0:6);
        if(!r)return;
        const name=escapeHtml(n.ref.canonical_name);
        html+=`<g class="${isBand?'net-band':'net-person'} ${n.focus?'network-focus':''}" data-node="${n.id}" transform="translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})" tabindex="0" role="button" aria-label="${name}"><title>${name}</title><circle r="${r}"></circle>${showLabels&&(n.focus || (mode==='explore' && (isBand || graph.nodes.length<=20)))?`<text class="network-node-name" y="${r+15}">${name}</text>`:''}</g>`;
      });
      scene.innerHTML=html;
      resetView();
      $('#network-note').textContent=mode==='all'?`Visar alla ${bands.length} dokumenterade Uppsalaband och deras kända bandkopplingar. Klicka på ett band för att utforska dess medlemmar.`:`Visar ${graph.nodes.filter(n=>n.type==='band').length} band och ${graph.nodes.filter(n=>n.type==='person').length} personer. Kopplingarna bygger på arkivets dokumenterade uppgifter.`;
      scene.querySelectorAll('[data-node]').forEach(el=>{
        const activate=()=>{const id=el.dataset.node;if(id[0]==='b'){selected=id.slice(1);expandedPerson=null;mode='explore';$('#network-depth').disabled=false;document.querySelectorAll('[data-mode]').forEach(b=>b.classList.toggle('active',b.dataset.mode===mode));resetView();draw();}else{const p=personById.get(id.slice(1));if(p){expandedPerson=String(p.id);mode='explore';document.querySelectorAll('[data-mode]').forEach(b=>b.classList.toggle('active',b.dataset.mode===mode));draw();showPerson(p);}}};
        el.addEventListener('click',activate);
        el.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();activate();}});
      });
      showBand(bandById.get(selected));
    }
    function showBand(b){
      if(!b)return;
      const members=(bandPerson.get(String(b.id))||[]).map(id=>personById.get(id)).filter(Boolean);
      details.innerHTML=`<div class="section-kicker">VALT BAND</div><h2>${escapeHtml(b.canonical_name)}</h2><p>${members.length} dokumenterade personer</p><a class="network-profile-link" href="${bandHref(b)}">Öppna bandsidan ↗</a><div class="network-detail-heading">MEDLEMMAR & KOPPLINGAR</div>${members.length?members.map(p=>`<button class="network-person-link" data-person="${p.id}">${escapeHtml(p.canonical_name)} <span>↗</span></button>`).join(''):'<p>Inga dokumenterade medlemmar ännu.</p>'}`;
      details.querySelectorAll('[data-person]').forEach(btn=>btn.addEventListener('click',()=>focusNetwork(b,personById.get(String(btn.dataset.person)))));
    }
    function showPerson(p){
      if(!p)return;
      const related=(personBands.get(String(p.id))||[]).map(id=>bandById.get(id)).filter(Boolean);
      details.innerHTML=`<div class="section-kicker">PERSON</div><h2>${escapeHtml(p.canonical_name)}</h2><a class="network-profile-link" href="${personHref(p)}">Öppna personsidan ↗</a><div class="network-detail-heading">BANDKOPPLINGAR</div>${related.map(b=>`<button class="network-person-link" data-band="${b.id}">${escapeHtml(b.canonical_name)} <span>→</span></button>`).join('') || '<p>Ingen dokumenterad bandkoppling.</p>'}`;
      details.querySelectorAll('[data-band]').forEach(btn=>btn.addEventListener('click',()=>{selected=String(btn.dataset.band);expandedPerson=null;mode='explore';resetView();draw();}));
    }
    function applyTransform(){scene.setAttribute('transform',`translate(${transform.x} ${transform.y}) scale(${transform.k})`);const label=$('#net-zoom-level');if(label)label.textContent=Math.round(transform.k*100)+'%';}
    function resetView(){const box=scene.getBBox();if(!box.width||!box.height){transform={x:0,y:0,k:1};applyTransform();return;}const k=Math.max(.25,Math.min(2.2,Math.min(1100/(box.width+75),625/(box.height+75))));transform={k,x:600-(box.x+box.width/2)*k,y:360-(box.y+box.height/2)*k};applyTransform();}
    function zoom(factor,center={x:600,y:360}){const k=Math.max(.2,Math.min(8,transform.k*factor));const ratio=k/transform.k;transform.x=center.x-(center.x-transform.x)*ratio;transform.y=center.y-(center.y-transform.y)*ratio;transform.k=k;applyTransform();}
    $('#net-plus').addEventListener('click',()=>zoom(1.25));
    $('#net-minus').addEventListener('click',()=>zoom(.8));
    $('#net-reset').addEventListener('click',resetView);
    svg.addEventListener('wheel',e=>{e.preventDefault();const pt=svg.createSVGPoint();pt.x=e.clientX;pt.y=e.clientY;const p=pt.matrixTransform(svg.getScreenCTM().inverse());zoom(e.deltaY<0?1.13:.885,{x:p.x,y:p.y});},{passive:false});
    svg.addEventListener('pointerdown',e=>{if(e.target.closest('[data-node]'))return;drag={x:e.clientX,y:e.clientY};svg.setPointerCapture(e.pointerId);});
    svg.addEventListener('pointermove',e=>{if(!drag)return;const rect=svg.getBoundingClientRect();transform.x+=(e.clientX-drag.x)*1200/rect.width;transform.y+=(e.clientY-drag.y)*720/rect.height;drag={x:e.clientX,y:e.clientY};applyTransform();});
    svg.addEventListener('pointerup',()=>drag=null);
    svg.addEventListener('pointercancel',()=>drag=null);
    document.querySelectorAll('[data-mode]').forEach(btn=>btn.addEventListener('click',()=>{
      mode=btn.dataset.mode;document.querySelectorAll('[data-mode]').forEach(b=>b.classList.toggle('active',b===btn));
      $('#network-depth').disabled=mode==='all';resetView();draw();
    }));
    $('#network-depth').addEventListener('change',e=>{depth=Number(e.target.value);resetView();draw();});
    $('#network-labels').addEventListener('change',e=>{showLabels=e.target.checked;draw();});
    function exploreSearch(){
      const term=search.value.trim().toLocaleLowerCase('sv');
      const b=bands.find(x=>x.canonical_name.toLocaleLowerCase('sv')===term);
      const p=people.find(x=>x.canonical_name.toLocaleLowerCase('sv')===term);
      if(b)focusNetwork(b);
      else if(p){const linked=personBands.get(String(p.id))||[];if(linked.length)focusNetwork(bandById.get(linked[0]),p);else showPerson(p);}
    }
    search.addEventListener('change',exploreSearch);
    search.addEventListener('input',exploreSearch);
    search.addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();exploreSearch();}});
    draw();
  }

  function renderContact(band) {
    const email = cfg.contactEmail || 'info@swnworks.se';
    app.innerHTML = `${pageHeader('HJÄLP OSS ATT FYLLA LUCKORNA','Kontakt','Har du ett tips, en rättelse eller material från Uppsalas hårdrockshistoria? Hör av dig och hjälp arkivet att växa.')}
      <section class="section first-section contact-section">
        <div class="contact-intro"><div class="section-kicker">DIN HISTORIA HÖR HIT</div><h2>Vad saknas i arkivet?</h2>
          <p>Berätta om ett band, en spelning eller en person. Vi tar gärna emot tips om skivor, fotografier, affischer och andra källor.</p>
          <p>Har du bilder eller inskannat material? Beskriv vad du har, så tar vi det vidare via e-post.</p>
        </div>
        <form class="archive-contact-form" action="https://formsubmit.co/ajax/${escapeHtml(email)}" method="post">
          <div class="contact-fields">
            <label for="contact-name">Namn<input id="contact-name" name="name" autocomplete="name" placeholder="Ditt namn" maxlength="150" required></label>
            <label for="contact-email">E-post<input id="contact-email" type="email" name="email" autocomplete="email" placeholder="din@epost.se" maxlength="254" required></label>
          </div>
          <label for="contact-subject">Ämne<input id="contact-subject" name="subject" placeholder="Ett band, en rättelse eller något annat?" maxlength="200" required></label>
          <label for="contact-message">Meddelande<textarea id="contact-message" name="message" rows="7" placeholder="Berätta vad du vet. Lägg gärna med en källhänvisning eller länk." maxlength="12000" required></textarea></label>
          <input type="hidden" name="_subject" value="Uppsala Hårdrocksarkiv – nytt meddelande">
          <input type="hidden" name="_template" value="table">
          <input type="hidden" name="_captcha" value="false">
          <div class="contact-honey" aria-hidden="true"><label>Webbplats<input name="_honey" tabindex="-1" autocomplete="off"></label></div>
          <div class="contact-actions"><button class="button button-primary" type="submit">Skicka meddelande <span aria-hidden="true">→</span></button><span>Eller mejla direkt: <a href="mailto:${escapeHtml(email)}">${escapeHtml(email)}</a></span></div>
          <p class="contact-privacy">Ditt meddelande skickas till arkivet via FormSubmit. Namn och e-postadress publiceras inte i arkivet.</p>
          <p class="contact-status" role="status" aria-live="polite"></p>
        </form>
      </section>`;
    const form = $('.archive-contact-form');
    if (band) {
      const gaps = bandGaps(band);
      $('#contact-subject', form).value = 'Tips om ' + band.canonical_name;
      $('#contact-message', form).value = 'Band: ' + band.canonical_name + '\nBandsida: ' + location.href.split('#')[0] + bandHref(band) + '\n'
        + (gaps.length ? '\nArkivet söker: ' + gaps.join(', ') + '.\n' : '')
        + '\nMitt tips eller min rättelse:\n\n\nKälla eller länk (om du har):\n';
    }
    const status = $('.contact-status', form);
    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (form.dataset.sending === 'true') return;
      if (form.elements._honey.value) return;
      const button = $('button[type="submit"]', form);
      form.dataset.sending = 'true';
      button.disabled = true;
      button.textContent = 'Skickar…';
      status.textContent = '';
      status.className = 'contact-status';
      try {
        const response = await fetch(form.action, {
          method: 'POST', body: new FormData(form), headers: {Accept: 'application/json'},
          signal: AbortSignal.timeout(20000)
        });
        const result = await response.json();
        if (!response.ok || (result.success !== true && result.success !== 'true')) throw new Error('send failed');
        form.reset();
        status.textContent = 'Tack! Ditt meddelande har skickats till arkivet.';
        status.classList.add('success');
      } catch (error) {
        status.textContent = `Vi kunde inte bekräfta att meddelandet skickades. Texten finns kvar – försök igen eller mejla ${email}.`;
        status.classList.add('error');
      } finally {
        form.dataset.sending = 'false';
        button.disabled = false;
        button.innerHTML = 'Skicka meddelande <span aria-hidden="true">→</span>';
      }
    });
  }

  function renderNotFound() {
    app.innerHTML = `${pageHeader('404','Sidan hittades inte','Länken pekar inte på någon registrerad sida i arkivet.')}<section class="section first-section"><a class="button button-primary" href="#/">Till startsidan</a></section>`;
  }

  function renderAbout() {
    app.innerHTML = `${pageHeader('OM UPPSALA HÅRDROCKSARKIV','Om arkivet','Ett pågående kartläggningsprojekt om Uppsalas hårdrock och metal – banden, människorna, utgåvorna och kopplingarna mellan dem.')}
      <section class="section page-section first-section about-archive">
        <h2>En scen med många ingångar</h2>
        <p>Arkivet samlar bandhistorik, medlemskap, utgåvor och dokumenterade uppgifter om Uppsalas musikscen. Du kan följa ett band, en person eller en utgåva och upptäcka kopplingarna vidare.</p>
        <h2>Så läser du arkivet</h2>
        <p>Uppgifter kompletteras och korrigeras när bättre källor hittas. Bekräftade, troliga och osäkra uppgifter skiljs åt där de är bedömda. Ett medlemskap i samma band betyder inte automatiskt att två personer spelade där samtidigt.</p>
        <p>Band som klassas som Uppsala-band skiljs från andra band som finns med för att visa personkopplingar och sammanhang. En adress i Uppsala län räcker inte i sig för att ett band ska räknas till Uppsalas scen.</p>
        <h2>Besöksstatistik</h2>
        <p>Arkivet räknar nya öppningar och sidvisningar för att se vilka delar som används. Statistiken innehåller bara summerade räknare och trafikkällor som Google eller Facebook. Vi sparar inga besökar-ID:n, IP-adresser, söktexter eller formulärinnehåll i statistiken. Inställningarna Do Not Track och Global Privacy Control respekteras.</p>
        <p>Ett besök betyder här en ny öppning av arkivet, inklusive omladdning. Det är inte ett mått på unika personer. Statistiken är privat och visas bara för arkivets administratör i Supabase.</p>
        <div class="hero-actions"><a class="button button-ghost" href="#/kallor">Se arkivets källor</a><a class="button button-primary" href="#/kontakt">Tipsa eller rätta en uppgift</a></div>
      </section>`;
  }

  function closeNavGroups() {
    $$('#site-nav .nav-group').forEach(group => { group.open = false; });
  }

  function bindNavigation() {
    const nav = $('#site-nav'), toggle = $('.nav-toggle');
    const close = () => { nav.classList.remove('open'); toggle.setAttribute('aria-expanded','false'); closeNavGroups(); };
    toggle.addEventListener('click', () => {
      const open = nav.classList.toggle('open');
      toggle.setAttribute('aria-expanded',String(open));
      if (!open) closeNavGroups();
    });
    const groups = $$('#site-nav .nav-group');
    groups.forEach(group => group.addEventListener('toggle', () => {
      if (group.open) groups.forEach(other => { if (other !== group) other.open = false; });
    }));
    nav.addEventListener('click', event => {
      const searchLink=event.target.closest('a.nav-search');
      if(searchLink && event.button===0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
        event.preventDefault();
        // Render synchronously from this user action so focus works on mobile too.
        if(routePath()!=='/sok'){
          history.pushState(null,'','#/sok');
          renderRoute();
        } else {
          $('#archive-search-input')?.focus({preventScroll:true});
        }
      }
      if(event.target.closest('a'))close();
    });
    document.addEventListener('click', event => { if (!event.target.closest('.site-header')) close(); });
    document.addEventListener('keydown', event => {
      if (event.key !== 'Escape') return;
      const openGroup = groups.find(group => group.open);
      if (openGroup) { openGroup.open = false; openGroup.querySelector('summary').focus(); }
      else if (nav.classList.contains('open')) { close(); toggle.focus(); }
    });
  }

  function updateNav(path) {
    path = path.split('?')[0];
    $$('#site-nav a').forEach(a => {
      const r=a.dataset.route;
      const active = r === '/' ? path === '/' : path === r || path.startsWith(`${r}/`) || (r === '/band' && path.startsWith('/band/')) || (r === '/personer' && path.startsWith('/person/')) || (r === '/utgavor' && path.startsWith('/utgava/'));
      a.classList.toggle('active', active);
      if (active) a.setAttribute('aria-current','page'); else a.removeAttribute('aria-current');
    });
    $$('#site-nav .nav-group').forEach(group => group.classList.toggle('active', Boolean(group.querySelector('a.active'))));
  }

  function renderLoadedRoute(path) {
    updateNav(path);
    closeNavGroups();
    $('#site-nav')?.classList.remove('open');
    $('.nav-toggle')?.setAttribute('aria-expanded','false');
    const parts = path.split('/').filter(Boolean);
    if (path === '/') renderHome();
    else if (parts[0] === 'sok') { let query = ''; try { query = decodeURIComponent(parts.slice(1).join('/')); } catch {} renderSearch(query); }
    else if (path === '/videor' || parts[0] === 'videor' && parts[1]) renderVideos(parts[1] || '');
    else if (path === '/band') renderBandIndex();
    else if (parts[0] === 'band' && parts[1]) { const b=findBand(parts[1]); b ? renderBandDetail(b) : renderNotFound(); }
    else if (path === '/personer') renderPeopleIndex();
    else if (parts[0] === 'person' && parts[1]) { const p=findPerson(parts[1]); p ? renderPersonDetail(p) : renderNotFound(); }
    else if (path === '/utgavor') renderReleasesIndex();
    else if (parts[0] === 'utgava' && parts[1]) { const r=findRelease(parts[1]); r ? renderReleaseDetail(r) : renderNotFound(); }
    else if (path === '/tidslinje') renderTimeline();
    else if (path === '/natverket') renderNetwork();
    else if (path === '/kallor') renderSources();
    else if (path === '/om') renderAbout();
    else if (path === '/kontakt' || (parts[0] === 'kontakt' && parts[1])) renderContact(parts[1] ? findBand(decodeURIComponent(parts[1])) : null);
    else renderNotFound();
    bindYoutubePreviews();
    window.scrollTo({top:0, behavior:'instant'});
    document.title = `${document.querySelector('.page-hero h1, .hero h1')?.textContent.trim().replace(/\s+/g,' ') || 'Uppsala Hårdrocksarkiv'} – Uppsala Hårdrocksarkiv`;
  }

  function handleArchiveImageError(img) {
    if (!(img instanceof HTMLImageElement)) return;
    const wrap = img.closest('.detail-media, .band-card, .person-card-portrait, .release-cover-thumb, .archive-gallery-media');
    if (!wrap) return;
    img.style.display = 'none';
    // Failed band photos should behave like the existing text-only band cards.
    if (wrap.classList.contains('band-card')) {
      wrap.classList.remove('has-media');
      const shade = wrap.querySelector('.band-card-shade');
      if (shade) shade.hidden = true;
      return;
    }
    wrap.classList.add('external-image-failed');
    if (wrap.querySelector('.image-unavailable')) return;
    const message = document.createElement('span');
    message.className = 'image-unavailable';
    message.textContent = wrap.classList.contains('release-cover-thumb') ? 'UHA' : 'Bild ej tillgänglig';
    wrap.appendChild(message);
  }

  document.addEventListener('error', e => handleArchiveImageError(e.target), true);

  window.addEventListener('hashchange', renderRoute);
  bindNavigation();
  if (!location.hash) history.replaceState(null,'','#/');
  renderRoute();
})();



