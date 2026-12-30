(() => {
  "use strict";

  const cfg = window.COMMENTATOR_CONFIG;
  const league = Object.freeze({
    name: cfg?.league?.name || "Hockeyettan",
    displayName: cfg?.league?.displayName || cfg?.league?.name || "Hockeyettan",
    upperName: cfg?.league?.upperName || String(cfg?.league?.name || "Hockeyettan").toUpperCase(),
    competitionSourceIds: Array.isArray(cfg?.league?.competitionSourceIds)
      ? cfg.league.competitionSourceIds.map(String)
      : ["21043","21044"],
    expectedCompetitionCount: Number(cfg?.league?.expectedCompetitionCount || 2),
    groupSummary: cfg?.league?.groupSummary || "Norra + Södra",
    sourceKey: cfg?.league?.sourceKey || "swehockey",
    sourceLabel: cfg?.league?.sourceLabel || "Swehockey",
    seasonLabel: cfg?.league?.seasonLabel || "2026/27",
    accessKey: cfg?.league?.accessKey || teamSlugForAccess(cfg?.league?.name || "hockeyettan")
  });
  function teamSlugForAccess(value) {
    return String(value||"")
      .toLocaleLowerCase("sv-SE")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g,"")
      .replace(/[^a-z0-9]+/g,"-")
      .replace(/^-+|-+$/g,"");
  }

  const sb = window.supabase;
  const client = cfg && sb ? sb.createClient(cfg.supabaseUrl, cfg.supabasePublishableKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
  }) : null;

  const state = {
    competition: null,
    teams: [],
    teamById: new Map(),
    teamByName: new Map(),
    focusTeam: null,
    opponent: null,
    nextGame: null,
    upcomingGames: [],
    standings: [],
    standingsByTeam: new Map(),
    roster: [],
    searchRoster: [],
    playerProfiles: new Map(),
    focusForm: [],
    opponentForm: [],
    latestFocusGame: null,
    latestEvents: [],
    latestTeamStats: new Map(),
    latestPlayerStats: [],
    latestGoalieStats: [],
    seasonPlayerStats: [],
    seasonGoalieStats: [],
    recentPlayerStats: [],
    recentGoalieStats: [],
    currentPlayerStats: [],
    currentGoalieStats: [],
    nextLineup: null,
    fallbackLineups: new Map(),
    seasonSpecialTeams: [],
    teamGameStats: [],
    competitionById: new Map(),
    h2hGames: [],
    currentEvents: [],
    seenFactIds: new Set(),
    lastQuickFactIds: [],
    liveRefreshBusy: false,
    notes: [],
    aiBrief: null,
    aiBriefSource: "local",
    aiBusy: false,
    aiError: "",
    aiUsedTopics: [],
    authUser: null,
    authBusy: false,
    authMessage: "",
    authMessageType: "",
    authEmailDraft: "",
    cloudSyncState: "local",
    notesLocalSaved: null,
    notesRevision: 0,
    notesCloudRevision: 0,
    cloudSyncMessage: "",
    access: null,
    accessRows: [],
    competitionTeams: [],
    teamCompetitionByTeam: new Map(),
    selectedCompetition: null,
    selectedTeam: null,
    selectedTeamSlug: "",
    teamDataLoaded: false,
    teamLoading: false,
    teamLoadError: "",
    loadWarnings: [],
    lastLiveRefreshAt: null,
    lastLiveRefreshError: "",
    accessAdminItems: [],
    accessAdminLoaded: false,
    accessAdminBusy: false,
    accessAdminError: "",
    baseDataLoaded: false
  };

  const panels = {
    prints: { kicker: "UTSKRIFTER", title: "Ditt matchpaket", cards: [] },
    match: {
      kicker: "MATCH",
      title: "Matchöversikt",
      cards: [
        ["Nästa match", "Laddar från " + league.displayName + " " + league.seasonLabel + "."],
        ["Datakälla", league.sourceLabel + " → collector → Supabase → cockpit."]
      ]
    },
    lines: {
      kicker: "KEDJOR",
      title: "Matchkedjor",
      cards: []
    },
    players: {
      kicker: "SPELARE",
      title: "Spelarstatistik",
      cards: []
    },
    goalies: {
      kicker: "MÅLVAKTER",
      title: "Målvaktsstatistik",
      cards: []
    },
    special: {
      kicker: "PP / BP",
      title: "Special teams",
      cards: []
    },
    live: {
      kicker: "LIVE",
      title: "Live matchdata",
      cards: [
        ["Matchcollector", "Matchrapport, lineup och events hämtas automatiskt när " + league.sourceLabel + " publicerar dem."],
        ["Grunddata", "Schema, resultat, tabell, roster och statistik synkas automatiskt."]
      ]
    },
    story: {
      kicker: "STORYLINES",
      title: "Matchens vinklar",
      cards: []
    },
    h2h: {
      kicker: "H2H",
      title: "Tidigare möten",
      cards: []
    },
    studio: {
      kicker: "STUDIO",
      title: "Periodunderlag",
      cards: []
    },
    notes: {
      kicker: "NOTES",
      title: "Redaktionella anteckningar",
      cards: []
    },
    ai: {
      kicker: "AI",
      title: "Sändningsassistent",
      cards: []
    },
    account: {
      kicker: "KONTO",
      title: "Inloggning & molnsynk",
      cards: []
    }
  };

  const drawer = document.getElementById("drawer");
  const drawerKicker = document.getElementById("drawerKicker");
  const drawerTitle = document.getElementById("drawerTitle");
  const drawerBody = document.getElementById("drawerBody");
  const THEME_STORAGE_KEY = "commentator-cockpit-theme";

  function currentTheme() {
    return document.documentElement.dataset.theme === "light" ? "light" : "dark";
  }

  function updateThemeToggle() {
    const button=document.getElementById("themeToggle");
    if(!button) return;
    const light=currentTheme()==="light";
    button.innerHTML='<span aria-hidden="true">'+(light?"☀":"☾")+'</span><strong>'+(light?"LJUS":"MÖRK")+'</strong>';
    button.setAttribute("aria-label",light?"Byt till mörkt läge":"Byt till ljust läge");
    button.setAttribute("title",light?"Byt till mörkt läge":"Byt till ljust läge");
  }

  function setTheme(theme) {
    const next=theme==="light"?"light":"dark";
    document.documentElement.dataset.theme=next;
    try{ localStorage.setItem(THEME_STORAGE_KEY,next); }catch{}
    updateThemeToggle();
  }

  function setDrawerOpen(open) {
    if(open) updateDrawerLayout();
    drawer.classList.toggle("open", open);
    drawer.setAttribute("aria-hidden", open ? "false" : "true");
    document.body.classList.toggle("drawer-open", open);
  }

  function updateDrawerLayout() {
    const workspace=document.querySelector('.cockpit:not(.hidden) .workspace');
    const feed=workspace?.querySelector('.event-panel');
    const tabletTouch=window.matchMedia('(pointer:coarse) and (max-width:1366px)').matches;
    const docked=!tabletTouch&&window.innerWidth>=1101&&window.innerHeight>=650&&Boolean(feed);
    drawer.classList.toggle('docked',docked);
    if(!docked) return;
    const area=workspace.getBoundingClientRect(),start=feed.getBoundingClientRect();
    for(const [name,value] of Object.entries({left:start.left,top:area.top,width:area.right-start.left,height:Math.max(200,Math.min(area.bottom,window.innerHeight-86)-area.top)})){
      drawer.style.setProperty('--drawer-'+name,value+'px');
    }
  }
  window.addEventListener('resize',()=>{if(drawer.classList.contains('open')) updateDrawerLayout();});
  window.addEventListener('scroll',()=>{if(drawer.classList.contains('open')) updateDrawerLayout();},{passive:true});

  const esc = (value) => String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");

  const NATIONALITIES = Object.freeze({
    SWE:["SE","Sverige"],
    FIN:["FI","Finland"],
    NOR:["NO","Norge"],
    CZE:["CZ","Tjeckien"],
    LAT:["LV","Lettland"],
    CAN:["CA","Kanada"],
    AUT:["AT","Österrike"],
    DEN:["DK","Danmark"],
    EST:["EE","Estland"],
    GBR:["GB","Storbritannien"],
    LTU:["LT","Litauen"],
    NED:["NL","Nederländerna"],
    ROM:["RO","Rumänien"],
    SUI:["CH","Schweiz"],
    UKR:["UA","Ukraina"],
    USA:["US","USA"]
  });

  function nationalityMarkup(playerId) {
    const code = String(state.playerProfiles.get(playerId)?.nationality_code || "").trim().toUpperCase();
    if (!code) return "";
    const entry = NATIONALITIES[code];
    const alpha2 = String(entry?.[0] || (code.length === 2 ? code : "")).toLowerCase();
    const label = entry?.[1] || code;
    return /^[a-z]{2}$/.test(alpha2)
      ? '<img class="player-flag" src="https://flagcdn.com/20x15/' + esc(alpha2) + '.png" srcset="https://flagcdn.com/40x30/' + esc(alpha2) + '.png 2x" width="20" height="15" loading="lazy" decoding="async" alt="' + esc(label) + '" title="' + esc(label) + '">'
      : '<span class="player-country-code" title="' + esc(label) + '">' + esc(code) + '</span>';
  }


  const HOCKEYETTAN_LOGO="https://commons.wikimedia.org/wiki/Special:Redirect/file/Logo_Hockeyettan.svg";
  const TEAM_LOGOS=Object.freeze({
    "Asplöven Haparanda Hockey Förening":"https://files.eliteprospects.com/layout/logos/425eee90-8102-491a-9e98-3ceebaa07264_large.png",
    "Bodens HF":"https://cdn.api.everysport.com/logos/ishockey/bodens_hf_37750/1580983280534.png.cropped.png",
    "Borlänge HF":"https://cdn.api.everysport.com/logos/ishockey/borl_nge_hf_3932/1580983254910.png",
    "Enköpings SK HK":"https://cdn.api.everysport.com/logos/ishockey/enk_pings_sk_hk_202686/1669289501830.png.cropped.png",
    "Hudiksvalls HC":"https://cdn.api.everysport.com/logos/ishockey/hudiksvalls_hc_117146/1637920246862.png.cropped.png",
    "IF Sundsvall Hockey":"https://files.eliteprospects.com/layout/logos/ce38e0bd-a849-4d8f-819a-da4a0f24361b_large.png",
    "Järfälla HC":"https://blob.api.swehockey.net/blob/184c68ef-a8a8-4ec8-8769-1c375f31bfd6.png",
    "Kalix HC":"https://cdn.api.everysport.com/logos/ishockey/kalix_hc_146840/1637918356560.png",
    "Kiruna IF":"https://imgk.svenskafans.com/articlemedia/image-original/559077.jpg?format=webp&quality=75&width=640",
    "Lindlövens IF":"https://files.eliteprospects.com/layout/logos/e6041f6d-5c6e-453c-87bc-50375a1dd451_large.png",
    "Norrtälje IK":"https://cdn.svenskalag.se/images/03bab0c9-5d40-4ec7-863b-43e1395cc270?v=0",
    "Örnsköldsvik HF":"https://files.eliteprospects.com/layout/logos/b2e5b5c7-0a8e-4547-b7f4-878c8309e756_large.png",
    "Piteå HC":"https://cdn.api.everysport.com/logos/ishockey/pite__hc_1190/1580983285788.png",
    "Sollentuna HC":"https://files.eliteprospects.com/layout/logos/cc541b05-7688-43b7-b473-907585078062_large.png",
    "Strömsbro IF":"https://files.eliteprospects.com/layout/logos/5b96a076-5d3d-4ccc-b3c2-dff4f449d616_large.png",
    "Surahammars IF":"https://files.eliteprospects.com/layout/logos/f4f38399-7162-4743-ae2d-a617ce931e8b_original.png",
    "Vallentuna Hockey":"https://cdn.sportadmin.se/2412/d214ea7801b7fc1b9afe4fc5a273120249a9189e056390c621115512406d7a48_L.png",
    "Väsby IK HK":"https://cdn.api.everysport.com/logos/ishockey/v_sby_ik_hk_183229/1638186314447.png.cropped.png",
    "Wings HC Arlanda":"https://cdn.api.everysport.com/logos/ishockey/wings_hc_arlanda_1209/1580983580402.png",
    "Borås HC":"https://cdn.api.everysport.com/logos/ishockey/bor_s_hc_87521/1636622668942.png.cropped.png",
    "Boro/Vetlanda HC":"https://files.eliteprospects.com/layout/logos/ca7f8b7e-e04b-45e9-b325-a9a83bca6b31_large.png",
    "Grästorps IK":"https://az729104.cdn.laget.se/emblem_5377808.png%3Bwidth%3D1170%3Bheight%3D600%3BpaddingWidth%3D15%3BbgColor%3D0c0f0f%3Bmode%3Dpad%3Bscale%3Dboth%3Banchor%3Dmiddlecenter",
    "Grums IK":"https://files.eliteprospects.com/layout/logos/8e5b87d0-2a77-41d7-b53b-4f27df45ff96_original.png",
    "Halmstad Hammers HC":"https://cdn.api.everysport.com/logos/ishockey/halmstad_hf_146068/1642229231194.png.cropped.png",
    "Hanvikens SK":"https://blob.api.swehockey.net/blob/101428e9-ee0c-49a4-9d13-ba79c098d2df.png",
    "HC Dalen":"https://files.eliteprospects.com/layout/logos/ed9a935b-e706-4ba2-bc2c-76b7533b0e36_large.png",
    "HC Vita Hästen":"https://cdn.api.everysport.com/logos/ishockey/hc_vita_h_sten_209544/1698416578799.png",
    "Huddinge IK":"https://files.eliteprospects.com/layout/logos/ee01eebb-22f1-4ee9-b33d-d27fb4e9a32e_large.png",
    "IF Troja-Ljungby":"https://cdn.api.everysport.com/logos/ishockey/if_troja_ljungby_25654/1636622596899.png",
    "Karlskrona HK":"https://dpsportsmanagement.se/wp-content/uploads/khk-logo.png",
    "Kungälvs IK":"https://s3-eu-west-1.amazonaws.com/myclub-site/uploads/images/000/122/017/KIK_logo_red__1_.png",
    "Mariestad BoIS HC":"https://files.eliteprospects.com/layout/logos/4715278e-94d6-40ec-8ead-ff57b4849c1a_original.png",
    "Mjölby HC":"https://cdn.svenskalag.se/images/6af498d7-4416-4b78-a81f-2f0bf0091cf0?v=0",
    "Mörrums GoIS IK":"https://files.livearenasports.com/files/892be289-ec35-4ee0-8eb7-461a94c44e0a",
    "Nyköpings SK":"https://vectorportal.com/storage/nykopingshockey_3948.jpg",
    "Tingsryds AIF":"https://pbs.twimg.com/profile_images/1856462130343444481/fN5SpDhr_400x400.jpg",
    "Tranås AIF":"https://www.hockeyettan.se/wp-content/uploads/2016/07/Logo-Tranas-2026.png",
    "Tyringe SoSS":"https://www.tsos.com/wp-content/uploads/2024/12/tsos400.png",
    "Västerviks IK":"https://edg01-prd-se-ixn.solidtango.com/cache/media_file/resize1280x720/3ad3d7f7-ddc2-47c9-9fee-b76529ed8c4f.png?cb=f75ebc0da6d7e4ca8c064823e7f93f6e"
  });

  function teamLogoUrl(name) {
    // These legacy feed URLs are broken or point to a background instead of a crest.
    if (["Tranås AIF", "Tyringe SoSS", "Vallentuna Hockey"].includes(name)) return TEAM_LOGOS[name];
    return state.teamByName.get(name)?.logo_url || TEAM_LOGOS[name] || "";
  }

  function teamLogoMarkup(name,className="team-logo-img") {
    const url=teamLogoUrl(name);
    if(!url) return '<span class="team-logo-fallback">'+esc(shortTeam(name))+'</span>';
    return '<img class="'+esc(className)+'" src="'+esc(url)+'" alt="'+esc(name)+' logotyp" loading="lazy" referrerpolicy="no-referrer" onerror="this.style.display=\'none\';this.nextElementSibling.style.display=\'grid\'"><span class="team-logo-fallback" style="display:none">'+esc(shortTeam(name))+'</span>';
  }

  function shortTeam(name) {
    if (!name) return "—";
    return name
      .replace(/ Hockey| IK| IF| HC| HK/g, "")
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 3)
      .map((part) => part[0])
      .join("")
      .toUpperCase()
      .slice(0, 3) || "—";
  }

  function swedishDate(iso) {
    if (!iso) return "Tid ej fastställd";
    return new Intl.DateTimeFormat("sv-SE", {
      weekday: "short",
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Europe/Stockholm"
    }).format(new Date(iso)).replace(",", " ·");
  }

  const LIVE_FALLBACK_WINDOW_MS=4*60*60*1000;

  function gameInferredRegulationFinal(game,events=null) {
    if(!game || game.status==="final") return false;
    if(game.went_overtime===true || game.went_shootout===true || Number(game.period||0)>3) return false;

    const homeScore=Number(game.home_score);
    const awayScore=Number(game.away_score);
    if(!Number.isFinite(homeScore)||!Number.isFinite(awayScore)||homeScore===awayScore) return false;

    const rows=events || (game.id===state.nextGame?.id ? state.currentEvents : []);
    if(!Array.isArray(rows)||!rows.length) return false;
    if(rows.some((event)=>Number(event.period||0)>3 || Number(event.event_seconds||0)>3600)) return false;

    const finalGoalieOutTeams=new Set(
      rows
        .filter((event)=>
          event.event_type==="goalie_out" &&
          Number(event.period)===3 &&
          (Number(event.event_seconds)===3600 || String(event.clock_display||"")==="60:00") &&
          (event.team_id===game.home_team_id || event.team_id===game.away_team_id)
        )
        .map((event)=>event.team_id)
    );

    return finalGoalieOutTeams.has(game.home_team_id) && finalGoalieOutTeams.has(game.away_team_id);
  }

  function gameIsEffectivelyFinal(game,events=null) {
    return Boolean(game && (game.status==="final" || gameInferredRegulationFinal(game,events)));
  }

  function gameIsLive(game) {
    if(!game || gameIsEffectivelyFinal(game)) return false;
    if(game.status==="live") return true;
    const start=Date.parse(game.scheduled_start||"");
    if(!Number.isFinite(start)) return false;
    const now=Date.now();
    return now>=start && now<=start+LIVE_FALLBACK_WINDOW_MS;
  }

  function ageOn(dateText, referenceIso) {
    if (!dateText) return null;
    const birth = new Date(dateText + "T12:00:00Z");
    const ref = referenceIso ? new Date(referenceIso) : new Date();
    let age = ref.getUTCFullYear() - birth.getUTCFullYear();
    const beforeBirthday =
      ref.getUTCMonth() < birth.getUTCMonth() ||
      (ref.getUTCMonth() === birth.getUTCMonth() && ref.getUTCDate() < birth.getUTCDate());
    if (beforeBirthday) age -= 1;
    return age;
  }

  function getTeamName(id) {
    return state.teamById.get(id)?.canonical_name || "Okänt lag";
  }

  function teamSlug(name) {
    return String(name||"")
      .toLocaleLowerCase("sv-SE")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g,"")
      .replace(/[^a-z0-9]+/g,"-")
      .replace(/^-+|-+$/g,"");
  }

  function requestedTeamSlug() {
    return new URLSearchParams(window.location.search).get("team")||"";
  }

  function globalAdminAccess() {
    return state.accessRows.find((row)=>
      row.active&&row.role==="admin"&&!row.team_id&&!row.league_key
    )||null;
  }

  function leagueAccess() {
    return state.accessRows.find((row)=>
      row.active&&row.role==="commentator"&&!row.team_id&&row.league_key===league.accessKey
    )||null;
  }

  function teamAccess(teamId) {
    return state.accessRows.find((row)=>
      row.active&&row.role==="commentator"&&row.team_id===teamId&&row.league_key===league.accessKey
    )||null;
  }

  function canAccessLeague() {
    return Boolean(
      state.authUser &&
      (
        globalAdminAccess() ||
        leagueAccess() ||
        state.accessRows.some((row)=>
          row.active&&row.role==="commentator"&&row.team_id&&row.league_key===league.accessKey
        )
      )
    );
  }

  function effectiveAccessForTeam(teamId) {
    return globalAdminAccess() || leagueAccess() || teamAccess(teamId) || null;
  }

  function canAccessTeam(teamId) {
    return Boolean(state.authUser&&effectiveAccessForTeam(teamId));
  }

  function allowedCommentatorTeams() {
    return state.accessRows
      .filter((row)=>
        row.active&&row.role==="commentator"&&row.team_id&&row.league_key===league.accessKey
      )
      .map((row)=>state.teamById.get(row.team_id))
      .filter((team)=>Boolean(team&&state.teamCompetitionByTeam.has(team.id)));
  }

  function visibleLeagueTeams() {
    if(globalAdminAccess()||leagueAccess()) return [...state.competitionTeams];
    return allowedCommentatorTeams();
  }

  function teamDirectoryState() {
    const owner=state.authUser?.id||'guest';
    if(state.teamDirectory?.owner!==owner||state.teamDirectory?.league!==league.accessKey){
      state.teamDirectory={owner,league:league.accessKey,mode:'mine'};
    }
    return state.teamDirectory;
  }

  function teamDirectoryTeams() {
    const teams=teamDirectoryState().mode==='all'?[...state.competitionTeams]:visibleLeagueTeams();
    return teams.slice().sort((a,b)=>Number(canAccessTeam(b.id))-Number(canAccessTeam(a.id))||a.canonical_name.localeCompare(b.canonical_name,'sv'));
  }

  function selectTeamInPlace(team) {
    if(!team) return false;
    state.selectedTeam=team;
    state.selectedTeamSlug=teamSlug(team.canonical_name);
    state.selectedCompetition=state.teamCompetitionByTeam.get(team.id)||null;
    state.teamDataLoaded=false;
    state.aiBrief=null;
    state.aiBriefSource="local";
    state.aiError="";
    state.aiUsedTopics=[];
    const url=new URL(window.location.href);
    url.searchParams.set("team",state.selectedTeamSlug);
    history.replaceState(null,"",url.pathname+url.search+url.hash);
    return true;
  }

  function normalizeTeamSelectionForAccess() {
    if(!state.authUser||!state.selectedTeamSlug||globalAdminAccess()||leagueAccess()) return false;
    const allowed=allowedCommentatorTeams();
    if(allowed.length!==1) return false;
    if(state.selectedTeam&&canAccessTeam(state.selectedTeam.id)) return false;
    return selectTeamInPlace(allowed[0]);
  }

  function setRouteScreen(name) {
    document.getElementById("homeScreen")?.classList.toggle("hidden",name!=="home");
    document.getElementById("lockScreen")?.classList.toggle("hidden",name!=="lock");
    document.getElementById("cockpitScreen")?.classList.toggle("hidden",name!=="cockpit");
    document.getElementById("cockpitDeck")?.classList.toggle("hidden",name!=="cockpit");
    document.getElementById("homeButton")?.classList.toggle("hidden",name==="home");
    if(name!=="cockpit") setDrawerOpen(false);
  }

  function openTeam(team) {
    const url=new URL(window.location.href);
    url.searchParams.set("team",teamSlug(team.canonical_name));
    window.location.href=url.toString();
  }

  function goHome() {
    const url=new URL(window.location.href);
    url.searchParams.delete("team");
    window.location.href=url.toString();
  }

  function teamFilterLabel(team) {
    const raw=String(state.teamCompetitionByTeam.get(team.id)?.group_name||"").trim();
    const lower=raw.toLocaleLowerCase("sv-SE");
    if(league.accessKey==="hockeyettan"){
      if(lower.includes("norr")) return "Norra";
      if(lower.includes("söd")||lower.includes("syd")) return "Södra";
    }
    if(league.accessKey==="hockeytvaan"){
      if(lower.includes("norr")) return "Norr";
      if(lower.includes("väst")) return "Väst";
      if(lower.includes("öst")) return "Öst";
      if(lower.includes("syd")||lower.includes("söd")) return "Syd";
    }
    return raw||league.displayName;
  }

  function removeTeamToolbar() {
    document.getElementById("teamToolbar")?.remove();
  }

  function renderTeamToolbar(teams,grid) {
    removeTeamToolbar();
    if(!state.authUser||!canAccessLeague()) return;

    const groups=[...new Set(teams.map(teamFilterLabel).filter(Boolean))];
    const toolbar=document.createElement("section");
    toolbar.className="team-toolbar";
    toolbar.id="teamToolbar";
    const directory=teamDirectoryState();
    toolbar.innerHTML=
      '<div class="team-visibility" role="group" aria-label="Vilka lag ska visas?"><button type="button" data-team-visibility="mine" aria-pressed="'+(directory.mode==='mine')+'">Mina lag <span>'+visibleLeagueTeams().length+'</span></button><button type="button" data-team-visibility="all" aria-pressed="'+(directory.mode==='all')+'">Alla lag <span>'+state.competitionTeams.length+'</span></button></div>'+
      '<label class="team-search"><span>SÖK LAG</span><input id="teamSearchInput" type="search" autocomplete="off" placeholder="Skriv lagnamn…"></label>'+
      (groups.length>1
        ? '<div class="team-filters" role="group" aria-label="Filtrera grupp"><button type="button" class="active" data-team-filter="ALL">ALLA</button>'+
          groups.map((group)=>'<button type="button" data-team-filter="'+esc(group)+'">'+esc(group.toUpperCase())+'</button>').join("")+
          '</div>'
        : '')+
      '<span class="team-result-count" id="teamResultCount">'+teams.length+' LAG</span>';
    grid.parentElement?.insertBefore(toolbar,grid);

    toolbar.querySelectorAll('[data-team-visibility]').forEach(button=>button.addEventListener('click',()=>{
      if(directory.mode===button.dataset.teamVisibility) return;
      directory.mode=button.dataset.teamVisibility;
      renderLeagueHome();
    }));

    let activeGroup="ALL";
    const input=toolbar.querySelector("#teamSearchInput");
    const count=toolbar.querySelector("#teamResultCount");
    const apply=()=>{
      const query=String(input?.value||"").trim().toLocaleLowerCase("sv-SE");
      let shown=0;
      grid.querySelectorAll(".team-card").forEach((card)=>{
        const group=card.dataset.teamGroup||"";
        const name=card.dataset.teamName||"";
        const visible=(activeGroup==="ALL"||group===activeGroup)&&(!query||name.includes(query));
        card.classList.toggle("filtered-out",!visible);
        if(visible) shown++;
      });
      if(count) count.textContent=shown+" "+(shown===1?"LAG":"LAG");
    };
    input?.addEventListener("input",apply);
    toolbar.querySelectorAll("[data-team-filter]").forEach((button)=>{
      button.addEventListener("click",()=>{
        activeGroup=button.dataset.teamFilter||"ALL";
        toolbar.querySelectorAll("[data-team-filter]").forEach((item)=>item.classList.toggle("active",item===button));
        apply();
      });
    });
  }

  function renderLeagueHome() {
    setRouteScreen("home");
    document.getElementById("homeScreen")?.classList.toggle("league-entry",!state.authUser||!canAccessLeague());
    document.getElementById("homeScreen")?.classList.toggle("league-teams",Boolean(state.authUser)&&canAccessLeague());
    document.title="Commentator Cockpit · "+league.displayName;
    document.getElementById("currentTeamButton")?.classList.add("hidden");
    const heroTitle=document.querySelector(".league-home-hero h2");
    const heroCopy=document.querySelector(".league-home-hero p");
    const grid=document.getElementById("teamGrid");
    if(!grid) return;
    removeTeamToolbar();

    if(!state.authUser){
      if(heroTitle) heroTitle.textContent="Din plats för matchen.";
      if(heroCopy) heroCopy.textContent="Förbered dig inför nedsläpp. Ha matchdata, spelare och dina egna vinklar samlade i Commentator Cockpit för "+league.displayName+".";
      grid.innerHTML=
        '<section class="league-access-gate"><span>VÄLKOMMEN TILL DIN COCKPIT</span><strong>Öppna '+esc(league.displayName)+'</strong>'+
        '<p>Logga in med din e-postadress. Vi skickar en personlig inloggningslänk till dig.</p>'+
        '<button type="button" id="leagueLoginButton">Logga in med e-post</button>'+
        '<small class="entry-login-caption">Inget lösenord behövs.</small>'+
        '<div class="entry-access-info"><b>Privat beta</b><p>Du behöver godkänd behörighet för ditt lag eller din liga. Vill du testa? <a href="mailto:info@swnworks.se?subject=Testa%20Commentator%20Cockpit">Kontakta oss</a>.</p></div>'+
        '<a class="entry-back-link" href="../">Till alla ligor</a></section>';
      document.getElementById("leagueLoginButton")?.addEventListener("click",()=>renderDrawer("account"));
      setSyncStatus("","Åtkomst krävs · "+league.displayName);
      return;
    }

    if(!canAccessLeague()){
      if(heroTitle) heroTitle.textContent="Ingen behörighet till "+league.displayName;
      if(heroCopy) heroCopy.textContent="Du är inloggad, men kontot har ingen liga- eller lagbehörighet i den här miljön.";
      grid.innerHTML=
        '<section class="league-access-gate denied"><span>INLOGGAD · INGEN ÅTKOMST</span><strong>'+esc(state.authUser.email||"Konto")+'</strong>'+
        '<p>En global admin kan ge dig hela ligan eller ett specifikt lag.</p>'+
        '<div class="league-gate-actions"><button type="button" id="leagueAccountButton">KONTO</button><a href="../">TILL LIGOR / TURNERINGAR</a></div></section>';
      document.getElementById("leagueAccountButton")?.addEventListener("click",()=>renderDrawer("account"));
      setSyncStatus("warn","Ingen behörighet · "+league.displayName);
      return;
    }

    const teams=teamDirectoryTeams();
    if(heroTitle) heroTitle.textContent=teams.length===1?"Öppna lag":"Välj lag";
    if(heroCopy){
      heroCopy.textContent=globalAdminAccess()
        ? "Global admin · alla lag i "+league.displayName+"."
        : leagueAccess()
          ? "Ligaaccess · alla lag i "+league.displayName+"."
          : teamDirectoryState().mode==='all'
            ? 'Dina lag går att öppna. Övriga lag visas som låsta.'
            : 'Här visas de lag som ditt konto har behörighet till. Välj Alla lag för att se hela ligan.';
    }

    grid.innerHTML=teams.map((team)=>{
      const unlocked=canAccessTeam(team.id);
      const status=!unlocked?"LÅST · BEHÖRIGHET KRÄVS":globalAdminAccess()
        ? "ADMIN · ÖPPEN"
        : leagueAccess()
          ? "LIGAACCESS · ÖPPEN"
          : "ÖPPEN FÖR DIG";
      const group=teamFilterLabel(team);
      return '<button class="team-card '+(unlocked?'unlocked':'locked')+'" '+(unlocked?'':'disabled aria-disabled="true" ')+'type="button" data-team-id="'+esc(team.id)+'" data-team-group="'+esc(group)+'" data-team-name="'+esc(team.canonical_name.toLocaleLowerCase("sv-SE"))+'">' +
        '<div class="team-card-badge">'+teamLogoMarkup(team.canonical_name,"team-card-logo")+'</div>' +
        '<div class="team-card-copy"><span>'+esc(group)+' · '+esc(league.upperName)+'</span><strong>'+esc(team.canonical_name)+'</strong><small>'+esc(status)+'</small></div>' +
        '<div class="team-card-arrow" aria-hidden="true">'+(unlocked?'→':'–')+'</div>' +
      '</button>';
    }).join("");
    renderTeamToolbar(teams,grid);
    grid.querySelectorAll(".team-card.unlocked[data-team-id]").forEach((button)=>{
      button.addEventListener("click",()=>{
        const team=state.teamById.get(button.dataset.teamId);
        if(team&&canAccessTeam(team.id)) openTeam(team);
      });
    });
    document.getElementById("syncText").textContent=visibleLeagueTeams().length+" åtkomliga "+league.displayName+"-lag · "+league.groupSummary;
  }

  function renderTeamLock() {
    setRouteScreen("lock");
    setLockMode("normal");
    const team=state.selectedTeam;
    if(!team) return;
    document.getElementById("lockBadge").innerHTML=teamLogoMarkup(team.canonical_name,"lock-team-logo");
    document.getElementById("lockTeamName").textContent=team.canonical_name;
    const message=!state.authUser
      ? "Logga in med ett konto som har behörighet till "+team.canonical_name+"."
      : "Du är inloggad som "+(state.authUser.email||"användare")+", men kontot saknar behörighet till "+team.canonical_name+".";
    document.getElementById("lockMessage").textContent=message;
    document.getElementById("syncText").textContent="Cockpit låst · "+team.canonical_name;
  }

  function showCockpit() {
    setRouteScreen("cockpit");
    if(state.selectedTeam){
      document.title=state.selectedTeam.canonical_name+" · Commentator Cockpit";
      const currentTeamButton=document.getElementById("currentTeamButton");
      if(currentTeamButton){
        currentTeamButton.classList.remove("hidden");
        currentTeamButton.textContent="COCKPIT · "+state.selectedTeam.canonical_name;
        currentTeamButton.title="Aktivt cockpit-lag: "+state.selectedTeam.canonical_name;
      }
    }
  }

  function setSyncStatus(kind,text) {
    const syncState=document.getElementById("syncState");
    const syncText=document.getElementById("syncText");
    if(!syncState||!syncText) return;
    syncState.classList.remove("ok","bad","warn","working");
    if(kind) syncState.classList.add(kind);
    syncText.textContent=text;
  }

  function syncAgeMinutes() {
    const value=state.competition?.updated_at;
    if(!value) return null;
    const ms=Date.now()-new Date(value).getTime();
    return Number.isFinite(ms) ? Math.max(0,Math.round(ms/60000)) : null;
  }

  function renderSyncFreshness() {
    if(!state.teamDataLoaded||!state.competition) return;
    if(state.lastLiveRefreshError){
      setSyncStatus("warn","Live-uppdatering misslyckades · senaste data visas");
      return;
    }
    const age=syncAgeMinutes();
    const timeFormat=new Intl.DateTimeFormat("sv-SE",{
      hour:"2-digit",minute:"2-digit",timeZone:"Europe/Stockholm"
    });
    const time=timeFormat.format(new Date(state.competition.updated_at));
    const ageText=age==null?"":age<1?" · nyss":" · "+age+" min sedan";
    const liveSourceAt=state.nextGame?.updated_at || state.lastLiveRefreshAt;
    const syncLabel=liveSourceAt && gameIsLive(state.nextGame)
      ? "LIVE-data "+timeFormat.format(new Date(liveSourceAt))+" · Grundsynk "+time+ageText
      : league.sourceLabel+" synkad · "+time+ageText;
    const warningText=state.loadWarnings.length ? " · "+state.loadWarnings.length+" delvarning"+(state.loadWarnings.length===1?"":"ar") : "";
    const kind=state.loadWarnings.length ? "warn" : age!=null&&age>180 ? "bad" : age!=null&&age>75 ? "warn" : "ok";
    setSyncStatus(kind,syncLabel+warningText);
  }

  function recordLoadWarning(scope,error) {
    const message=String(error?.message||error||"Okänt fel");
    state.loadWarnings.push({scope,message});
    console.warn("Commentator Cockpit partial data:",scope,error);
  }

  function optionalData(result,scope,fallback=[]) {
    if(result?.error){
      recordLoadWarning(scope,result.error);
      return fallback;
    }
    return result?.data ?? fallback;
  }

  async function optionalLoad(scope,loader,fallback=null) {
    try{
      return await loader();
    }catch(error){
      recordLoadWarning(scope,error);
      return fallback;
    }
  }

  function setLockMode(mode) {
    const card=document.querySelector(".team-lock-card");
    const login=document.getElementById("lockLoginButton");
    const retry=document.getElementById("lockRetryButton");
    card?.classList.toggle("loading",mode==="loading");
    card?.classList.toggle("error",mode==="error");
    login?.classList.toggle("hidden",mode==="loading"||mode==="error");
    retry?.classList.toggle("hidden",mode!=="error");
  }

  function showTeamLoading() {
    state.teamLoading=true;
    state.teamLoadError="";
    setRouteScreen("lock");
    setLockMode("loading");
    const team=state.selectedTeam;
    if(team){
      document.getElementById("lockBadge").innerHTML=teamLogoMarkup(team.canonical_name,"lock-team-logo");
      document.getElementById("lockTeamName").textContent=team.canonical_name;
      document.getElementById("lockMessage").textContent="Laddar lagdata · match, kedjor, statistik och live-underlag…";
      setSyncStatus("working","Laddar lagdata · "+team.canonical_name);
    }
  }

  function showTeamLoadError(error) {
    state.teamLoading=false;
    state.teamLoadError=String(error?.message||error||"Okänt fel");
    setRouteScreen("lock");
    setLockMode("error");
    const team=state.selectedTeam;
    if(team){
      document.getElementById("lockBadge").innerHTML=teamLogoMarkup(team.canonical_name,"lock-team-logo");
      document.getElementById("lockTeamName").textContent=team.canonical_name;
    }
    document.getElementById("lockMessage").textContent="Kunde inte ladda lagets cockpit. "+state.teamLoadError;
    setSyncStatus("bad","Lagdata kunde inte laddas");
  }


  const LEGACY_NOTE_STORAGE_KEY="commentator-cockpit-notes-v1";
  const NOTE_STORAGE_PREFIX="commentator-cockpit-notes-v2";
  const AUTH_REDIRECT_URL=window.location.origin+window.location.pathname;
  const AUTH_PENDING_TEAM_KEY="commentator-cockpit-auth-team";

  function noteStorageKey(userId=state.authUser?.id) {
    return userId ? NOTE_STORAGE_PREFIX+"-user-"+userId : NOTE_STORAGE_PREFIX+"-guest";
  }

  function readNotesFromStorage(key) {
    try{
      const parsed=JSON.parse(localStorage.getItem(key)||"[]");
      return Array.isArray(parsed)?parsed.filter((note)=>note&&note.id&&note.body):[];
    }catch{
      return [];
    }
  }

  function loadLocalNotes() {
    const key=noteStorageKey();
    let notes=readNotesFromStorage(key);
    if(!state.authUser&&notes.length===0){
      const legacy=readNotesFromStorage(LEGACY_NOTE_STORAGE_KEY);
      if(legacy.length){
        notes=legacy;
        try{
          localStorage.setItem(key,JSON.stringify(legacy));
          localStorage.removeItem(LEGACY_NOTE_STORAGE_KEY);
        }catch{}
      }
    }
    return notes;
  }

  function persistLocalNotes() {
    try{
      localStorage.setItem(noteStorageKey(),JSON.stringify(state.notes));
      state.notesLocalSaved=true;
      return true;
    }catch{
      state.notesLocalSaved=false;
      return false;
    }
  }

  function noteTimestamp(note) {
    const value=new Date(note?.updated_at||note?.created_at||0).getTime();
    return Number.isFinite(value)?value:0;
  }

  function mergeNoteSets(...sets) {
    const map=new Map();
    for(const set of sets){
      for(const note of set||[]){
        if(!note?.id||!note?.body) continue;
        const current=map.get(note.id);
        if(!current||noteTimestamp(note)>=noteTimestamp(current)) map.set(note.id,note);
      }
    }
    return [...map.values()].sort((a,b)=>noteTimestamp(b)-noteTimestamp(a));
  }

  function noteCloudPayload(note) {
    return {
      id:note.id,
      scope_type:note.scope_type,
      game_id:note.game_id||null,
      team_id:note.team_id||null,
      player_id:note.player_id||null,
      title:String(note.title||"").slice(0,120),
      body:String(note.body||"").slice(0,1200),
      tags:Array.isArray(note.tags)?note.tags.slice(0,8):[],
      pinned:Boolean(note.pinned),
      is_active:note.is_active!==false,
      created_at:note.created_at||new Date().toISOString(),
      updated_at:note.updated_at||new Date().toISOString()
    };
  }

  function notesSaveStatus() {
    const dirty=(state.notesRevision||0)>(state.notesCloudRevision||0);
    const local=state.notesLocalSaved!==false;
    if(state.cloudSyncState==="synced"&&!dirty) return {title:"Sparat i molnet",text:state.cloudSyncMessage||"Anteckningarna är sparade på ditt konto och kan hämtas på en annan enhet.",kind:"saved"};
    if(!local) return {title:"Inte säkert sparat",text:"Webbläsaren kunde inte spara anteckningarna på enheten. "+(state.cloudSyncState==="syncing"?"Molnsynk pågår; låt sidan vara öppen.":"Kopiera texten innan du stänger sidan och försök synka igen."),kind:"error"};
    if(state.cloudSyncState==="syncing"||(state.cloudSyncState==="synced"&&dirty)) return {title:"Väntar på synkning",text:"Sparat på den här enheten. Vänta på Sparat i molnet innan du byter enhet.",kind:"pending"};
    if(state.cloudSyncState==="error") return {title:"Sparat på enheten · synkfel",text:"Molnsynk misslyckades. Texten finns kvar i den här webbläsaren. Öppna KONTO och välj SYNKA NOTES NU för att försöka igen.",kind:"error"};
    return {title:state.notesLocalSaved===true?"Sparat på enheten":"Sparas på den här enheten",text:state.authUser?"Molnsynk kräver godkänd lagbehörighet.":"Anteckningarna finns i den här webbläsaren. Logga in med ett godkänt konto för molnsynk.",kind:"local"};
  }

  function updateNotesSaveStatus() {
    const status=notesSaveStatus();
    const badge=document.getElementById("notesSaveStatus");
    if(badge){badge.textContent=status.title;badge.dataset.kind=status.kind;badge.title=status.text;}
    const info=document.querySelector(".notes-storage-info");
    if(info){info.dataset.kind=status.kind;info.querySelector("strong").textContent=status.title;info.querySelector("span").textContent=status.text;}
  }

  function updateAuthButton() {
    updateNotesSaveStatus();
    const button=document.getElementById("accountButton");
    if(!button) return;
    state.access=state.selectedTeam
      ? effectiveAccessForTeam(state.selectedTeam.id)
      : globalAdminAccess() || leagueAccess() ||
        state.accessRows.find((row)=>row.active&&row.league_key===league.accessKey) || null;
    if(state.authUser){
      const label=state.authUser.email||"Inloggad";
      button.classList.toggle("signed-in",Boolean(state.access?.active));
      button.classList.toggle("pending",!state.access?.active);
      const sub=state.access?.active
        ? (state.access.role==="admin"?"ADMIN":leagueAccess()?"LIGAACCESS":state.selectedTeam?"LAGACCESS":"KOMMENTATOR")
        : "EJ GODKÄND";
      button.innerHTML='<span class="account-dot"></span><strong>'+esc(label)+'</strong><small>'+esc(sub)+'</small>';
    }else{
      button.classList.remove("signed-in","pending");
      button.innerHTML='<span class="account-dot"></span><strong>LOGGA IN</strong><small>LAGACCESS</small>';
    }
  }

  let notesSyncPromise=null;
  let notesSyncRequested=false;
  let notesSyncIncludeGuest=false;

  function syncNotesWithCloud({includeGuest=false}={}) {
    notesSyncRequested=true;
    notesSyncIncludeGuest ||= includeGuest;
    if(notesSyncPromise) return notesSyncPromise;
    // Defer the first pass so the shared promise exists before work starts.
    notesSyncPromise=Promise.resolve().then(async()=>{
      let result=false;
      while(notesSyncRequested){
        notesSyncRequested=false;
        const guest=notesSyncIncludeGuest;
        notesSyncIncludeGuest=false;
        result=await syncNotesPass({includeGuest:guest});
      }
      return result;
    }).finally(()=>{notesSyncPromise=null;});
    return notesSyncPromise;
  }

  async function syncNotesPass({includeGuest=false}={}) {
    if(!client||!state.authUser||!state.selectedTeam||!canAccessTeam(state.selectedTeam.id)){
      state.cloudSyncState=state.authUser?"blocked":"local";
      state.cloudSyncMessage=state.authUser
        ? "Kontot är inloggat men saknar godkänd cockpit-behörighet."
        : "";
      updateAuthButton();
      return false;
    }
    state.cloudSyncState="syncing";
    state.cloudSyncMessage="Synkar anteckningar…";
    updateAuthButton();

    const userId=state.authUser.id;
    const savingRevision=state.notesRevision||0;
    const teamId=state.selectedTeam.id;
    const stillAuthorized=()=>state.authUser?.id===userId&&canAccessTeam(teamId);
    const userKey=noteStorageKey(userId);
    const userLocal=readNotesFromStorage(userKey);
    const guestLocal=includeGuest?readNotesFromStorage(noteStorageKey(null)):[];
    const localMerged=mergeNoteSets(state.notes,userLocal,guestLocal);

    const {data:cloud,error:readError}=await client.from("commentator_notes")
      .select("id,scope_type,game_id,team_id,player_id,title,body,tags,pinned,is_active,created_at,updated_at")
      .order("updated_at",{ascending:false});
    if(readError){
      state.cloudSyncState="error";
      state.cloudSyncMessage=readError.message||"Molnsynk misslyckades.";
      updateAuthButton();
      return false;
    }

    if(!stillAuthorized()) return false;
    const merged=mergeNoteSets(cloud||[],localMerged,readNotesFromStorage(userKey),state.notes);
    if(merged.length){
      const {error:writeError}=await client.from("commentator_notes")
        .upsert(merged.map(noteCloudPayload),{onConflict:"id"});
      if(writeError){
        state.cloudSyncState="error";
        state.cloudSyncMessage=writeError.message||"Molnsynk misslyckades.";
        updateAuthButton();
        return false;
      }
    }

    if(!stillAuthorized()) return false;
    // Edits made while the request was in flight remain local for the queued pass.
    state.notes=mergeNoteSets(merged,readNotesFromStorage(userKey),state.notes);
    try{
      localStorage.setItem(userKey,JSON.stringify(state.notes));
      state.notesLocalSaved=true;
      if(includeGuest) localStorage.removeItem(noteStorageKey(null));
    }catch{state.notesLocalSaved=false;}

    state.notesCloudRevision=savingRevision;
    state.cloudSyncState="synced";
    state.cloudSyncMessage="Synkad "+new Intl.DateTimeFormat("sv-SE",{
      hour:"2-digit",minute:"2-digit",timeZone:"Europe/Stockholm"
    }).format(new Date());
    updateAuthButton();
    renderFacts();
    return true;
  }

  function saveNotes() {
    state.notesRevision=(state.notesRevision||0)+1;
    persistLocalNotes();
    if(state.authUser&&state.selectedTeam&&canAccessTeam(state.selectedTeam.id)){
      state.cloudSyncState="syncing";
      syncNotesWithCloud().catch((error)=>{
        console.error("Note cloud sync failed",error);
        state.cloudSyncState="error";
        state.cloudSyncMessage="Molnsynk misslyckades.";
        updateAuthButton();
      });
    }else{state.cloudSyncState=state.authUser?"blocked":"local";}
    updateNotesSaveStatus();
  }

  function noteId() {
    if(window.crypto?.randomUUID) return window.crypto.randomUUID();
    return "note-"+Date.now()+"-"+Math.random().toString(36).slice(2,9);
  }

  function notePlayerName(playerId) {
    const row=state.seasonPlayerStats.find((player)=>player.player_id===playerId);
    return row?humanSourceName(row.source_name):"Spelare";
  }

  function noteScopeLabel(note) {
    if(note.scope_type==="match"){
      if(note.game_id!==state.nextGame?.id) return "ANNAN MATCH";
      return "MATCH · "+(state.nextGame
        ? getTeamName(state.nextGame.home_team_id)+" – "+getTeamName(state.nextGame.away_team_id)
        : "match");
    }
    if(note.scope_type==="team") return getTeamName(note.team_id);
    if(note.scope_type==="player") return notePlayerName(note.player_id);
    return "ALLMÄNT";
  }

  function noteAppliesToCurrentMatch(note) {
    if(!note||note.is_active===false) return false;
    if(note.scope_type==="general") return true;
    if(note.scope_type==="match") return note.game_id===state.nextGame?.id;
    if(note.scope_type==="team"){
      return note.team_id===state.focusTeam?.id||note.team_id===state.opponent?.id;
    }
    if(note.scope_type==="player"){
      return state.seasonPlayerStats.some((row)=>
        row.player_id===note.player_id &&
        (row.team_id===state.focusTeam?.id||row.team_id===state.opponent?.id)
      );
    }
    return false;
  }

  function currentEditorialNotes() {
    return state.notes
      .filter(noteAppliesToCurrentMatch)
      .sort((a,b)=>
        Number(Boolean(b.pinned))-Number(Boolean(a.pinned)) ||
        (new Date(b.updated_at||b.created_at||0).getTime()-new Date(a.updated_at||a.created_at||0).getTime())
      );
  }

  function noteScopeOptionsHtml(selectedValue) {
    const opts=[];
    const push=(value,label)=>opts.push(
      '<option value="'+esc(value)+'" '+(value===selectedValue?"selected":"")+'>'+esc(label)+'</option>'
    );
    push("general|","Allmänt");
    if(state.nextGame){
      push("match|"+state.nextGame.id,"Match · "+getTeamName(state.nextGame.home_team_id)+" – "+getTeamName(state.nextGame.away_team_id));
    }
    if(state.focusTeam) push("team|"+state.focusTeam.id,"Lag · "+state.focusTeam.canonical_name);
    if(state.opponent) push("team|"+state.opponent.id,"Lag · "+state.opponent.canonical_name);

    const players=state.seasonPlayerStats
      .filter((row)=>row.player_id&&(row.team_id===state.focusTeam?.id||row.team_id===state.opponent?.id))
      .sort((a,b)=>
        getTeamName(a.team_id).localeCompare(getTeamName(b.team_id),"sv") ||
        humanSourceName(a.source_name).localeCompare(humanSourceName(b.source_name),"sv")
      );

    const seen=new Set();
    for(const row of players){
      if(seen.has(row.player_id)) continue;
      seen.add(row.player_id);
      push("player|"+row.player_id,"Spelare · "+humanSourceName(row.source_name)+" · "+getTeamName(row.team_id));
    }
    return opts.join("");
  }

  function parseNoteScope(value) {
    const [scopeType,targetId]=String(value||"general|").split("|");
    return {
      scope_type:["general","match","team","player"].includes(scopeType)?scopeType:"general",
      game_id:scopeType==="match"&&targetId?targetId:null,
      team_id:scopeType==="team"&&targetId?targetId:null,
      player_id:scopeType==="player"&&targetId?targetId:null
    };
  }

  const EDITORIAL_TAGS=Object.freeze([
    "Momentum","Målfarliga chanser","Nyckelspelare","Special teams","Story","Anfallare","Målvakt",
    "Vändpunkt","Försvarsspel","Disciplin","Matchbild","Milstolpe","Trend","Citat"
  ]);
  const MAX_NOTE_TAGS=8;

  function parseNoteTags(value) {
    const labels=new Map(EDITORIAL_TAGS.map((tag)=>[tag.toLocaleLowerCase("sv-SE"),tag]));
    const seen=new Set();
    return String(value||"").split(",").map((tag)=>tag.trim()).filter((tag)=>{
      const key=tag.toLocaleLowerCase("sv-SE");
      if(!key||seen.has(key)) return false;
      seen.add(key);
      return true;
    }).map((tag)=>labels.get(tag.toLocaleLowerCase("sv-SE"))||tag).slice(0,MAX_NOTE_TAGS);
  }

  function editorialTagButtons() {
    return '<fieldset class="note-tag-picker wide"><legend>VÄLJ TAGGAR</legend><div class="note-tag-options">'+
      EDITORIAL_TAGS.map((tag)=>'<button type="button" data-note-tag="'+esc(tag)+'" aria-pressed="false">'+esc(tag)+'</button>').join("")+
      '</div><p id="noteTagStatus" role="status" aria-live="polite">Välj upp till 8 taggar. Egna taggar kan skrivas i fältet nedan.</p></fieldset>';
  }

  function reportImportState() {
    const owner=state.authUser?.id||"local";
    if(!state.reportImport||state.reportImport.owner!==owner){
      state.reportImport={owner,text:"",source:"",points:[],busy:false,error:"",gameId:null};
    }
    return state.reportImport;
  }

  function reportNoteBody(body,source,excerpt) {
    return String(body||"").trim().slice(0,500)+"\n\nKälla: "+String(source||"Inklistrat referat").trim().slice(0,160)+
      '\nReferatutdrag: "'+String(excerpt||"").trim().slice(0,400)+'"';
  }

  function reportImportHtml() {
    const draft=reportImportState();
    const available=Boolean(client&&state.authUser&&state.nextGame&&state.focusTeam&&canAccessTeam(state.focusTeam.id));
    const sameGame=draft.gameId===state.nextGame?.id;
    return '<details class="report-import" '+(draft.points.length||draft.busy||draft.error?'open':'')+'><summary>REFERAT → PRATPUNKTER</summary>'+
      '<p>Klistra in ett referat. AI föreslår observationer och taggar. Granska förslagen innan du sparar dem i NOTES.</p>'+
      '<form id="reportImportForm">'+
        '<label><span>KÄLLA / REFERATETS NAMN</span><input id="reportSource" maxlength="160" placeholder="T.ex. klubbens referat, 8 oktober" value="'+esc(draft.source)+'"></label>'+
        '<label><span>REFERAT</span><textarea id="reportText" rows="6" minlength="40" maxlength="12000" required placeholder="Klistra in referatet här…">'+esc(draft.text)+'</textarea></label>'+
        '<button type="submit" class="primary" '+(!available||draft.busy?'disabled':'')+'>'+(draft.busy?'LÄSER REFERATET…':'FÖRESLÅ PRATPUNKTER')+'</button>'+
        '<small>'+(available?'Förslagen sparas först när du väljer SPARA I NOTES.':'Logga in med godkänd behörighet och välj en match för att använda referat-AI.')+'</small>'+
        '<div role="status">'+esc(draft.error)+'</div>'+
      '</form>'+
      (draft.points.length?'<div class="report-drafts"><p>Granska och ändra varje förslag. Underlaget är ett referat, inte officiell statistik.</p>'+
        (!sameGame?'<p>Du har bytt match. Välj matchen som förslagen skapades för eller analysera referatet igen.</p>':'')+
        draft.points.map((point,index)=>'<form class="report-draft" data-report-draft="'+index+'">'+
          '<label><span>RUBRIK</span><input name="title" maxlength="120" value="'+esc(point.title)+'"></label>'+
          '<label><span>PRATPUNKT</span><textarea name="body" rows="3" maxlength="500" required>'+esc(point.body)+'</textarea></label>'+
          '<label><span>TAGGAR</span><input name="tags" maxlength="320" value="'+esc((point.tags||[]).join(", "))+'"></label>'+
          '<label><span>KOPPLA TILL</span><select name="scope">'+noteScopeOptionsHtml(point.scope||"match|"+draft.gameId)+'</select></label>'+
          '<blockquote><strong>Utdrag · '+esc(draft.resultSource||"Inklistrat referat")+'</strong><p>'+esc(point.source_excerpt)+'</p></blockquote>'+
          '<div class="note-form-actions"><button type="button" data-report-discard="'+index+'">TA BORT FÖRSLAG</button>'+
          '<button type="submit" class="primary" '+(!sameGame?'disabled':'')+'>SPARA I NOTES</button></div></form>').join("")+'</div>':'')+
      '</details>';
  }

  function rerenderNotesWithDraft() {
    const ids=["noteEditId","noteTitle","noteBody","noteTags","noteScope"];
    const values=Object.fromEntries(ids.map((id)=>[id,document.getElementById(id)?.value||""]));
    const pinned=document.getElementById("notePinned")?.checked;
    state.noteEditorOpen=Boolean(document.getElementById("noteEditor")?.open);
    renderDrawer("notes");
    for(const id of ids.filter((id)=>id!=="noteScope")) if(document.getElementById(id)) document.getElementById(id).value=values[id];
    setNoteScopeValue(values.noteScope);
    if(values.noteEditId) document.querySelector("#noteEditor>summary").textContent="REDIGERA ANTECKNING";
    if(pinned!==undefined) document.getElementById("notePinned").checked=pinned;
    document.getElementById("noteTags")?.dispatchEvent(new Event("input"));
  }

  function bindReportImport() {
    const form=document.getElementById("reportImportForm");
    if(!form) return;
    const draft=reportImportState();
    document.getElementById("reportText").addEventListener("input",(event)=>{draft.text=event.target.value;});
    document.getElementById("reportSource").addEventListener("input",(event)=>{draft.source=event.target.value;});
    form.addEventListener("submit",async(event)=>{
      event.preventDefault();
      if(draft.busy||!state.nextGame||!state.focusTeam||!canAccessTeam(state.focusTeam.id)) return;
      const gameId=state.nextGame.id,teamId=state.focusTeam.id,owner=state.authUser?.id;
      const text=draft.text.trim(),source=draft.source.trim();
      if(text.length<40||text.length>12000) return;
      draft.busy=true;draft.error="";
      rerenderNotesWithDraft();
      try{
        const {data:{session}}=await client.auth.getSession();
        if(!session?.access_token) throw new Error("Logga in igen för att analysera referatet.");
        if(state.authUser?.id!==owner||state.nextGame?.id!==gameId||state.focusTeam?.id!==teamId) return;
        const {data,error}=await client.functions.invoke("commentator-ai",{body:{
          action:"extract_report",game_id:gameId,team_id:teamId,report:text,mode:aiMode()
        }});
        if(error||!data?.ok) throw new Error("Referatet kunde inte analyseras. Försök igen om en stund.");
        if(state.authUser?.id!==owner||state.nextGame?.id!==gameId||state.focusTeam?.id!==teamId) return;
        draft.points=(data.points||[]).slice(0,5);
        draft.gameId=gameId;draft.resultSource=source;
        draft.error=draft.points.length?"":"Inga förslag med ett styrkt referatutdrag hittades. Prova ett mer konkret referat.";
      }catch(error){
        draft.error=error.message||"Referatet kunde inte analyseras.";
      }finally{
        draft.busy=false;
        if(state.reportImport===draft&&activeButton?.dataset.panel==="notes") rerenderNotesWithDraft();
      }
    });
    drawerBody.querySelectorAll("[data-report-draft]").forEach((pointForm)=>{
      const point=draft.points[Number(pointForm.dataset.reportDraft)];
      pointForm.elements.scope.addEventListener("change",(event)=>{point.scope=event.target.value;});
      for(const name of ["title","body","tags"]){
        pointForm.elements[name].addEventListener("input",(event)=>{
          point[name]=name==="tags"?parseNoteTags(event.target.value):event.target.value;
        });
      }
      pointForm.addEventListener("submit",(event)=>{
        event.preventDefault();
        if(draft.owner!==(state.authUser?.id||"local")||draft.gameId!==state.nextGame?.id) return;
        const body=pointForm.elements.body.value.trim();
        if(!body) return;
        const now=new Date().toISOString();
        state.notes=[{
          id:noteId(),...parseNoteScope(pointForm.elements.scope.value),
          title:pointForm.elements.title.value.trim().slice(0,120),
          body:reportNoteBody(body,draft.resultSource,point.source_excerpt),
          tags:parseNoteTags(pointForm.elements.tags.value),pinned:true,is_active:true,created_at:now,updated_at:now
        },...state.notes];
        draft.points=draft.points.filter((item)=>item!==point);
        saveNotes();renderFacts();rerenderNotesWithDraft();
      });
    });
    drawerBody.querySelectorAll("[data-report-discard]").forEach((button)=>button.addEventListener("click",()=>{
      draft.points.splice(Number(button.dataset.reportDiscard),1);rerenderNotesWithDraft();
    }));
  }

  function notesSearchState() {
    const owner=state.authUser?.id||"guest";
    if(state.notesSearch?.owner!==owner) state.notesSearch={owner,query:"",tag:"",context:"current"};
    return state.notesSearch;
  }

  function normalizeNoteSearch(value) {
    return String(value||"").toLocaleLowerCase("sv-SE").normalize("NFD").replace(/[\u0300-\u036f]/g,"").trim();
  }

  function noteMatchesSearch(note,filters) {
    if(note.is_active===false) return false;
    if(filters.context!=="all"&&!noteAppliesToCurrentMatch(note)) return false;
    if(filters.tag&&!(note.tags||[]).some((tag)=>normalizeNoteSearch(tag)===normalizeNoteSearch(filters.tag))) return false;
    const hay=normalizeNoteSearch([note.title,note.body,...(note.tags||[]),noteScopeLabel(note)].join(" "));
    return normalizeNoteSearch(filters.query).split(/\s+/).filter(Boolean).every((term)=>hay.includes(term));
  }

  function applyNotesSearch() {
    const filters=notesSearchState();
    const byId=new Map(state.notes.map((note)=>[note.id,note]));
    let shown=0;
    drawerBody.querySelectorAll("[data-note-card]").forEach((card)=>{
      const note=byId.get(card.dataset.noteCard);
      const visible=Boolean(note&&noteMatchesSearch(note,filters));
      card.hidden=!visible;
      if(visible) shown++;
    });
    const count=document.getElementById("notesSearchCount");
    if(count) count.textContent=shown+" av "+state.notes.filter((note)=>note.is_active!==false).length+" anteckningar visas";
    const empty=document.getElementById("notesSearchEmpty");
    if(empty) empty.hidden=shown>0;
  }

  function renderNotes() {
    const filters=notesSearchState();
    const notes=state.notes.filter((note)=>note.is_active!==false).slice().sort((a,b)=>
      Number(Boolean(b.pinned))-Number(Boolean(a.pinned))||
      String(b.updated_at||b.created_at||"").localeCompare(String(a.updated_at||a.created_at||""))
    );
    const availableTags=[...new Set(notes.flatMap((note)=>note.tags||[]))].sort((a,b)=>a.localeCompare(b,"sv"));
    const playerCount=state.seasonPlayerStats.filter((row)=>row.player_id).length;

    const list=notes.length
      ? '<div class="notes-list">'+notes.map((note)=>{
          const tags=(note.tags||[]).map((tag)=>'<span>#'+esc(tag)+'</span>').join("");
          return '<article data-note-card="'+esc(note.id)+'" '+(!noteMatchesSearch(note,filters)?'hidden ':'')+'class="note-card '+(note.pinned?"pinned":"")+'">' +
            '<div class="note-card-head"><div><span>'+esc(noteScopeLabel(note))+'</span>' +
              (note.pinned?'<b>PINNAD</b>':'')+'</div>' +
              '<small>'+esc(shortDateOnly(note.updated_at||note.created_at))+'</small></div>' +
            (note.title?'<h3>'+esc(note.title)+'</h3>':'') +
            '<p>'+playerTextMarkup(note.body)+'</p>' +
            (tags?'<div class="note-tags">'+tags+'</div>':'') +
            '<div class="note-actions">' +
              '<button type="button" data-note-pin="'+esc(note.id)+'">'+(note.pinned?"TA BORT FRÅN STORY":"PINNA TILL STORY")+'</button>' +
              '<button type="button" data-note-edit="'+esc(note.id)+'">REDIGERA</button>' +
              '<button type="button" class="danger" data-note-delete="'+esc(note.id)+'">RADERA</button>' +
            '</div>' +
          '</article>';
        }).join("")+'</div>'
      : '';

    const storage=notesSaveStatus();
    return '<article class="drawer-card notes-storage-info" data-kind="'+storage.kind+'" role="status" aria-live="polite"><strong>'+esc(storage.title)+'</strong><span>'+esc(storage.text)+'</span></article>' +
      '<details class="note-editor" id="noteEditor" '+(state.noteEditorOpen?'open':'')+'><summary>NY ANTECKNING</summary><form class="note-form" id="noteForm">' +
        '<input type="hidden" id="noteEditId" value="">' +
        '<label><span>KOPPLA TILL</span><select id="noteScope">'+noteScopeOptionsHtml(state.nextGame?"match|"+state.nextGame.id:"general|")+'</select></label>' +
        '<label><span>RUBRIK</span><input id="noteTitle" maxlength="120" placeholder="T.ex. återvänder till moderklubben"></label>' +
        '<label class="wide"><span>ANTECKNING</span><textarea id="noteBody" required rows="6" maxlength="1200" placeholder="Skriv fakta, bakgrund eller ett citat från spelaren eller tränaren."></textarea></label>' +
        '<details class="note-extra wide"><summary>Taggar och visning i sändningen</summary>' + editorialTagButtons() +
        '<label class="wide"><span>VALDA OCH EGNA TAGGAR</span><input id="noteTags" maxlength="160" aria-describedby="noteTagStatus" placeholder="Momentum, Vändpunkt, egen tagg"></label>' +
        '<label class="note-pin-control"><input type="checkbox" id="notePinned" checked><span>PINNA TILL STORY / SNABBFAKTA</span></label>' +
        '</details><p id="noteDraftStatus" class="note-draft-status wide" role="status" aria-live="polite"></p>' +
        '<div class="note-form-actions"><button type="button" id="noteCancelEdit">RENSA</button><button type="submit" class="primary">SPARA ANTECKNING</button></div>' +
      '</form></details>' +
      '<div class="notes-search"><label><span>SÖK I NOTES</span><input type="search" id="notesSearch" value="'+esc(filters.query)+'" placeholder="Text, spelare eller lag" maxlength="200"></label>'+
        '<label><span>TAGG</span><select id="notesTagFilter"><option value="">Alla taggar</option>'+
          availableTags.map((tag)=>'<option value="'+esc(tag)+'" '+(tag===filters.tag?'selected':'')+'>'+esc(tag)+'</option>').join("")+'</select></label>'+
        '<label><span>VISA</span><select id="notesContextFilter"><option value="current" '+(filters.context==="current"?'selected':'')+'>Aktuell matchkontext</option>'+
          '<option value="all" '+(filters.context==="all"?'selected':'')+'>Alla mina anteckningar</option></select></label>'+
        '<button type="button" id="notesClearFilters">RENSA FILTER</button></div>'+
      '<div class="notes-meta"><span id="notesSearchCount" role="status"></span><small>'+esc(playerCount)+' spelare kan kopplas</small></div>' +
      list+'<div id="notesSearchEmpty" class="notes-empty" hidden><strong>Inga anteckningar matchar filtren.</strong><span>Prova andra sökord eller visa alla dina anteckningar.</span></div>'+reportImportHtml();
  }

  function bindNotesUi() {
    const editor=document.getElementById('noteEditor');
    editor?.addEventListener('toggle',()=>{if(editor.isConnected) state.noteEditorOpen=editor.open;});
    bindReportImport();
    const filters=notesSearchState();
    for(const [id,key,event] of [["notesSearch","query","input"],["notesTagFilter","tag","change"],["notesContextFilter","context","change"]]){
      document.getElementById(id)?.addEventListener(event,(event)=>{
        filters[key]=event.target.value;applyNotesSearch();
      });
    }
    document.getElementById("notesClearFilters")?.addEventListener("click",()=>{
      filters.query="";filters.tag="";filters.context="current";
      document.getElementById("notesSearch").value="";
      document.getElementById("notesTagFilter").value="";
      document.getElementById("notesContextFilter").value="current";
      applyNotesSearch();
    });
    applyNotesSearch();
    const form=document.getElementById("noteForm");
    if(!form) return;
    const tagsInput=document.getElementById("noteTags");
    const tagButtons=form.querySelectorAll("[data-note-tag]");
    const tagStatus=document.getElementById("noteTagStatus");
    const updateTagButtons=()=>{
      const tags=parseNoteTags(tagsInput.value);
      tagButtons.forEach((button)=>button.setAttribute("aria-pressed",String(tags.includes(button.dataset.noteTag))));
      tagStatus.textContent=tags.length+" av "+MAX_NOTE_TAGS+" taggar valda. Egna taggar kan skrivas i fältet nedan.";
    };
    tagsInput.addEventListener("input",updateTagButtons);
    tagButtons.forEach((button)=>button.addEventListener("click",()=>{
      const tags=parseNoteTags(tagsInput.value);
      const tag=button.dataset.noteTag;
      const selected=tags.includes(tag);
      if(!selected&&tags.length>=MAX_NOTE_TAGS){
        tagStatus.textContent="Du kan välja högst "+MAX_NOTE_TAGS+" taggar. Ta bort en tagg först.";
        return;
      }
      tagsInput.value=(selected?tags.filter((item)=>item!==tag):[...tags,tag]).join(", ");
      updateTagButtons();
    }));
    restoreNoteDraft();
    updateTagButtons();
    form.addEventListener('input',persistNoteDraft);
    form.addEventListener('change',persistNoteDraft);

    const resetForm=()=>{
      clearNoteDraft();
      document.getElementById("noteEditId").value="";
      document.querySelector("#noteEditor>summary").textContent="NY ANTECKNING";
      document.getElementById("noteTitle").value="";
      document.getElementById("noteBody").value="";
      document.getElementById("noteTags").value="";
      updateTagButtons();
      document.getElementById("notePinned").checked=true;
      document.getElementById("noteScope").value=state.nextGame?"match|"+state.nextGame.id:"general|";
    };

    form.addEventListener("submit",(event)=>{
      event.preventDefault();
      const body=String(document.getElementById("noteBody").value||"").trim();
      if(!body) return;
      const id=document.getElementById("noteEditId").value||noteId();
      const existing=state.notes.find((note)=>note.id===id);
      const scope=parseNoteScope(document.getElementById("noteScope").value);
      const now=new Date().toISOString();
      const note={
        id,
        ...scope,
        title:String(document.getElementById("noteTitle").value||"").trim(),
        body,
        tags:parseNoteTags(document.getElementById("noteTags").value),
        pinned:Boolean(document.getElementById("notePinned").checked),
        is_active:true,
        created_at:existing?.created_at||now,
        updated_at:now
      };
      state.notes=existing
        ? state.notes.map((item)=>item.id===id?note:item)
        : [note,...state.notes];
      clearNoteDraft();
      state.noteEditorOpen=false;
      drawerBody.scrollTop=0;
      saveNotes();
      renderFacts();
      renderDrawer("notes");
    });

    document.getElementById("noteCancelEdit")?.addEventListener("click",resetForm);

    drawerBody.querySelectorAll("[data-note-pin]").forEach((button)=>{
      button.addEventListener("click",()=>{
        const id=button.dataset.notePin;
        state.notes=state.notes.map((note)=>note.id===id
          ? {...note,pinned:!note.pinned,updated_at:new Date().toISOString()}
          : note
        );
        saveNotes();
        renderFacts();
        renderDrawer("notes");
      });
    });

    drawerBody.querySelectorAll("[data-note-delete]").forEach((button)=>{
      button.addEventListener("click",()=>{
        const id=button.dataset.noteDelete;
        state.notes=state.notes.map((note)=>note.id===id
          ? {...note,is_active:false,updated_at:new Date().toISOString()}
          : note
        );
        saveNotes();
        renderFacts();
        renderDrawer("notes");
      });
    });

    drawerBody.querySelectorAll("[data-note-edit]").forEach((button)=>{
      button.addEventListener("click",()=>{
        const note=state.notes.find((item)=>item.id===button.dataset.noteEdit);
        if(!note) return;
        state.noteEditorOpen=true;
        document.getElementById('noteEditor').open=true;
        document.querySelector('#noteEditor>summary').textContent='REDIGERA ANTECKNING';
        document.getElementById("noteEditId").value=note.id;
        document.getElementById("noteTitle").value=note.title||"";
        document.getElementById("noteBody").value=note.body||"";
        document.getElementById("noteTags").value=(note.tags||[]).join(", ");
        updateTagButtons();
        document.getElementById("notePinned").checked=Boolean(note.pinned);
        const value=note.scope_type+"|"+(note.game_id||note.team_id||note.player_id||"");
        setNoteScopeValue(value,noteScopeLabel(note));
        persistNoteDraft();
        document.getElementById("noteBody").focus();
      });
    });
  }

  // Keep interview drafts on the device, isolated by account and cockpit team.
  function noteDraftKey() {
    return "cockpit-note-draft-v1:"+(state.authUser?.id||"guest")+":"+(state.selectedTeam?.id||"none");
  }

  function persistNoteDraft() {
    if(!document.getElementById("noteBody")) return;
    const values=Object.fromEntries(["noteEditId","noteTitle","noteBody","noteTags","noteScope"].map(id=>[id,document.getElementById(id)?.value||""]));
    values.pinned=Boolean(document.getElementById("notePinned")?.checked);
    const status=document.getElementById("noteDraftStatus");
    try{
      localStorage.setItem(noteDraftKey(),JSON.stringify(values));
      if(status) status.textContent="Utkast sparat på enheten. Tryck Spara anteckning för att synka.";
    }catch{
      if(status) status.textContent="Utkastet kunde inte sparas. Kopiera texten innan du lämnar sidan.";
    }
  }

  function restoreNoteDraft() {
    let draft;
    try{draft=JSON.parse(localStorage.getItem(noteDraftKey())||"null");}catch{return;}
    if(!draft||typeof draft.noteBody!=="string") return;
    for(const id of ["noteEditId","noteTitle","noteBody","noteTags"]){
      if(typeof draft[id]==="string") document.getElementById(id).value=draft[id];
    }
    setNoteScopeValue(draft.noteScope||"general|");
    document.getElementById("notePinned").checked=Boolean(draft.pinned);
    if(draft.noteBody||draft.noteTitle){
      document.getElementById("noteEditor").open=true;
      document.querySelector("#noteEditor>summary").textContent=draft.noteEditId?"REDIGERA ANTECKNING":"FORTSÄTT PÅ UTKAST";
      document.getElementById("noteDraftStatus").textContent="Återställt utkast från den här enheten. Inte synkat ännu.";
    }
  }

  function clearNoteDraft() {
    try{localStorage.removeItem(noteDraftKey());}catch{}
    const status=document.getElementById("noteDraftStatus");
    if(status) status.textContent="";
  }

  function setNoteScopeValue(value,label="Tidigare koppling") {
    const scope=document.getElementById("noteScope");
    if(!scope) return;
    if(![...scope.options].some((option)=>option.value===value)){
      scope.add(new Option(label,value));
    }
    scope.value=value;
  }


  function hasApprovedAccess() {
    return Boolean(state.selectedTeam&&canAccessTeam(state.selectedTeam.id));
  }

  function isAccessAdmin() {
    return Boolean(state.authUser&&globalAdminAccess());
  }

  async function loadAccessForCurrentUser() {
    state.access=null;
    state.accessRows=[];
    if(!client||!state.authUser?.email) return [];
    const {data,error}=await client.from("commentator_access")
      .select("id,email,role,team_id,league_key,active,display_name")
      .order("role",{ascending:true});
    if(error){
      console.error("Access check failed",error);
      return [];
    }
    state.accessRows=data||[];
    state.access=state.selectedTeam
      ? effectiveAccessForTeam(state.selectedTeam.id)
      : globalAdminAccess() || leagueAccess() ||
        state.accessRows.find((row)=>row.active&&row.league_key===league.accessKey) || null;
    return state.accessRows;
  }

  async function invokeAccessAdmin(body) {
    if(!client||!isAccessAdmin()) return {ok:false,error:"admin_required"};
    try{
      const {data,error}=await client.functions.invoke("commentator-access-admin",{body});
      if(error) return {ok:false,error:String(error.message||error)};
      return data||{ok:false,error:"invalid_response"};
    }catch{return {ok:false,error:"request_failed"};}
  }

  async function refreshAccessAdminList() {
    if(!isAccessAdmin()||state.accessAdminBusy) return false;
    state.accessAdminBusy=true;
    // A successful list refresh must not erase an earlier save failure.
    const result=await invokeAccessAdmin({action:"list"});
    state.accessAdminBusy=false;
    state.accessAdminLoaded=true;
    if(!result?.ok){
      state.accessAdminError="Kunde inte läsa behörighetslistan.";
      return false;
    }
    state.accessAdminItems=result.items||[];
    return true;
  }

  function accessAdminHtml() {
    if(!isAccessAdmin()) return "";
    const teamOptions=state.competitionTeams
      .slice()
      .sort((a,b)=>a.canonical_name.localeCompare(b.canonical_name,"sv"))
      .map((team)=>'<option value="'+esc(team.id)+'">'+esc(team.canonical_name)+'</option>')
      .join("");

    const people=new Map();
    for(const item of state.accessAdminItems){
      const email=String(item.email||"").trim().toLowerCase();
      const key=email||item.id;
      if(!people.has(key)) people.set(key,{email,name:item.display_name||email,items:[]});
      const person=people.get(key);
      if(item.display_name) person.name=item.display_name;
      person.items.push(item);
    }
    const rows=[...people.values()].map((person)=>{
      const self=person.items.some(item=>item.id===globalAdminAccess()?.id);
      const grants=person.items.map((item)=>{
      const self=item.id===globalAdminAccess()?.id;
      const itemScope=item.role==="admin"?"admin":item.team_id?"team":"league";
      const scopeLabel=item.role==="admin"
        ? "GLOBAL ADMIN"
        : item.team_id
          ? (item.team_name||"LAG")
          : "LIGA · "+(item.league_key||"–");
      const action=item.active
        ? (self?"":'<button type="button" class="danger" data-access-deactivate="'+esc(item.id)+'">STÄNG AV</button>')
        : '<button type="button" data-access-reactivate="'+esc(item.id)+'" data-access-email="'+esc(item.email)+'" data-access-scope="'+esc(itemScope)+'" data-access-team="'+esc(item.team_id||"")+'" data-access-league="'+esc(item.league_key||"")+'" data-access-name="'+esc(item.display_name||"")+'">ÅTERAKTIVERA</button>';
      return '<div class="access-row '+(item.active?"active":"inactive")+'">' +
        '<span>'+esc(scopeLabel)+(item.team_id?' · '+esc(item.league_key||league.accessKey):'')+'</span>' +
        '<em>'+(item.active?"AKTIV":"AVSTÄNGD")+'</em>' +
        '<div>'+action+'</div>' +
      '</div>';
      }).join("");
      return '<article class="access-person"><header><div><strong>'+esc(person.name)+'</strong><small>'+esc(person.email)+'</small></div>'+
        (!self&&person.items.filter(item=>item.active).length>1?'<button type="button" class="danger" data-access-deactivate-all="'+esc(person.email)+'">STÄNG AV ALLA</button>':'')+'</header>'+
        '<div class="access-person-grants">'+grants+'</div>'+
        '<div class="access-person-add"><label>Liga <select data-access-person-league>'+['hockeyettan','hockeytvaan','suomi-sarja'].map(key=>'<option value="'+key+'" '+(key===league.accessKey?'selected':'')+'>'+({hockeyettan:'Hockeyettan',hockeytvaan:'Hockeytvåan','suomi-sarja':'Suomi-sarja'}[key])+'</option>').join('')+'</select></label>'+
        '<button type="button" data-access-add-team="'+esc(person.email)+'" data-access-name="'+esc(person.name)+'">+ LÄGG TILL LAG</button></div></article>';
    }).join("");

    return '<section class="access-admin">' +
      '<div class="section-title"><span>BEHÖRIGHETER</span><small>ADMIN</small></div>' +
      '<form class="access-form access-form-team" id="accessForm">' +
        '<input id="accessEmail" type="email" required placeholder="kommentator@example.com">' +
        '<input id="accessName" maxlength="120" placeholder="Namn (valfritt)">' +
        '<select id="accessScope"><option value="team">Lagaccess</option><option value="league">Ligaaccess · '+esc(league.displayName)+'</option><option value="admin">Global admin</option></select>' +
        '<select id="accessTeam">'+teamOptions+'</select>' +
        '<button type="submit" '+(state.accessAdminBusy?'disabled':'')+'>LÄGG TILL / UPPDATERA</button>' +
      '</form>' +
      '<div class="access-scope-note" id="accessScopeNote">Lagaccess gäller bara valt lag i '+esc(league.displayName)+'.</div>' +
      (state.accessAdminError?'<div class="account-message">'+esc(state.accessAdminError)+'</div>':"") +
      '<div class="access-list">'+
        (state.accessAdminBusy?'<div class="notes-empty"><strong>Laddar behörigheter…</strong></div>':
          rows||'<div class="notes-empty"><strong>Ingen godkänd användare ännu.</strong></div>')+
      '</div>' +
    '</section>';
  }

  function swahnworksAboutCard() {
    return '<article class="drawer-card swahnworks-about">' +
      '<span>SWNWORKS</span>' +
      '<strong>Koncept & utveckling</strong>' +
      '<p>Sports technology & broadcast tools · Commentator Cockpit är utvecklad av SWNWORKS.</p>' +
      '<a href="mailto:info@swnworks.se">info@swnworks.se</a>' +
    '</article>';
  }

  function renderAccount() {
    if(state.authUser){
      const email=state.authUser.email||"Inloggad användare";
      const allowedTeams=visibleLeagueTeams();
      const teamText=isAccessAdmin()
        ? "Global admin · alla ligor och lag"
        : leagueAccess()
          ? "Ligaaccess · "+league.displayName+" · alla lag"
          : allowedTeams.length
            ? allowedTeams.map((team)=>team.canonical_name).join(" · ")
            : "Ingen åtkomst till "+league.displayName;

      if(!state.accessRows.some((row)=>row.active)){
        return '<article class="account-card pending">' +
          '<span>INLOGGAD · EJ GODKÄND</span><h3>'+esc(email)+'</h3>' +
          '<p>Kontot är verifierat, men har ännu ingen liga- eller lagbehörighet.</p>' +
        '</article>' +
        '<div class="account-actions"><button type="button" id="refreshAccessButton">KONTROLLERA BEHÖRIGHET</button>' +
        '<button type="button" class="danger" id="signOutButton">LOGGA UT</button></div>' +
        '<article class="drawer-card"><strong>Behörighetsstyrt</strong><span>En admin kan ge åtkomst till hela '+esc(league.displayName)+' eller till ett specifikt lag.</span></article>' +
        swahnworksAboutCard();
      }

      return '<article class="account-card signed-in">' +
        '<span>'+esc(isAccessAdmin()?"GLOBAL ADMIN":"GODKÄND KOMMENTATOR")+'</span><h3>'+esc(email)+'</h3>' +
        '<p>'+esc(teamText)+'</p>' +
      '</article>' +
      '<div class="account-actions">' +
        (state.selectedTeam&&canAccessTeam(state.selectedTeam.id)?'<button type="button" id="syncNotesNow">SYNKA NOTES NU</button>':'') +
        '<button type="button" class="danger" id="signOutButton">LOGGA UT</button>' +
      '</div>' +
      '<article class="drawer-card"><strong>Åtkomst</strong><span>Behörighet kan ges per lag, per liga eller globalt för hela Commentator Cockpit.</span></article>' +
      accessAdminHtml() +
      swahnworksAboutCard();
    }

    return '<article class="drawer-card"><strong>E-postinloggning</strong><span>Du får en personlig engångslänk via e-post. Inget lösenord behövs. Efter inloggningen kontrolleras din liga- eller lagbehörighet.</span></article>' +
      '<form class="account-form" id="accountForm">' +
        '<label><span>E-POST</span><input id="accountEmail" type="email" inputmode="email" autocomplete="email" autocapitalize="none" spellcheck="false" required placeholder="namn@example.com" value="'+esc(state.authEmailDraft)+'"></label>' +
        '<button type="submit" '+(state.authBusy?"disabled":"")+'>'+(state.authBusy?"SKICKAR…":"SKICKA INLOGGNINGSLÄNK")+'</button>' +
      '</form>' +
      (state.authMessage?'<div class="account-message '+esc(state.authMessageType||"")+'" role="status" aria-live="polite">'+esc(state.authMessage)+'</div>':'') +
      '<article class="drawer-card"><strong>Behörighet</strong><span>Inloggning och cockpitåtkomst är separata. En admin kan ge dig hela '+esc(league.displayName)+' eller ett specifikt lag.</span></article>' +
      swahnworksAboutCard();
  }

  function restoreAccessFormDraft(payload) {
    state.accessAdminDraft=payload;
    const values={accessEmail:payload.email,accessName:payload.display_name,accessScope:payload.scope,accessTeam:payload.team_id};
    for(const [id,value] of Object.entries(values)){
      const field=document.getElementById(id);
      if(field&&value!==null&&value!==undefined) field.value=value;
    }
    document.getElementById("accessScope")?.dispatchEvent(new Event("change"));
  }

  function bindAccountUi() {
    if(state.accessAdminDraft) restoreAccessFormDraft(state.accessAdminDraft);
    // Cross-league additions retain identity only, never an administrator role.
    try{
      const draft=JSON.parse(sessionStorage.getItem('cockpit-access-add-team')||'null');
      if(isAccessAdmin()&&draft?.league_key===league.accessKey&&document.getElementById('accessForm')){
        sessionStorage.removeItem('cockpit-access-add-team');
        restoreAccessFormDraft({email:draft.email,display_name:draft.display_name,scope:'team'});
      }
    }catch{}
    drawerBody.querySelectorAll('[data-access-add-team]').forEach(button=>button.addEventListener('click',()=>{
      if(state.accessAdminBusy||!isAccessAdmin()) return;
      const key=button.closest('.access-person').querySelector('[data-access-person-league]').value;
      const draft={email:button.dataset.accessAddTeam,display_name:button.dataset.accessName,league_key:key,scope:'team'};
      if(key!==league.accessKey){
        try{sessionStorage.setItem('cockpit-access-add-team',JSON.stringify(draft));}
        catch{state.accessAdminError='Kunde inte föra över formuläret till vald liga.';renderDrawer('account');return;}
        window.location.assign(new URL('../'+key+'/',window.location.href).href);
        return;
      }
      restoreAccessFormDraft(draft);
      document.getElementById('accessForm')?.scrollIntoView({block:'nearest'});
      document.getElementById('accessTeam')?.focus();
    }));
    drawerBody.querySelectorAll('[data-access-deactivate-all]').forEach(button=>button.addEventListener('click',async()=>{
      if(state.accessAdminBusy||!isAccessAdmin()) return;
      const email=button.dataset.accessDeactivateAll;
      const items=state.accessAdminItems.filter(item=>String(item.email||'').trim().toLowerCase()===email&&item.active);
      if(items.some(item=>item.id===globalAdminAccess()?.id)||!window.confirm('Stäng av all åtkomst för '+email+' ('+items.length+' behörigheter)?')) return;
      state.accessAdminBusy=true;state.accessAdminError='';renderDrawer('account');
      let failures=0;
      for(const item of items){const result=await invokeAccessAdmin({action:'deactivate',id:item.id});if(!result?.ok)failures++;}
      state.accessAdminBusy=false;
      if(failures)state.accessAdminError=failures+' behörigheter kunde inte stängas av. Kontrollera listan och försök igen.';
      await refreshAccessAdminList();renderDrawer('account');
    }));
    const form=document.getElementById("accountForm");
    if(form){
      form.addEventListener("submit",async(event)=>{
        event.preventDefault();
        if(state.authBusy||!client) return;
        const email=String(document.getElementById("accountEmail")?.value||"").trim();
        if(!email) return;
        state.authBusy=true;
        state.authMessage="";
        state.authMessageType="";
        state.authEmailDraft=email;
        renderDrawer("account");
        if(state.selectedTeamSlug){
          try{ localStorage.setItem(AUTH_PENDING_TEAM_KEY,state.selectedTeamSlug); }catch{}
        }
        const redirectUrl=new URL(AUTH_REDIRECT_URL);
        if(state.selectedTeamSlug) redirectUrl.searchParams.set("team",state.selectedTeamSlug);
        const {error}=await client.auth.signInWithOtp({
          email,
          options:{
            emailRedirectTo:redirectUrl.toString(),
            shouldCreateUser:true
          }
        });
        state.authBusy=false;
        state.authMessageType=error?"error":"success";
        state.authMessage=error
          ? "Kunde inte skicka inloggningslänken: "+error.message
          : "Inloggningslänk skickad till "+email+". Öppna mejlet och klicka på Logga in.";
        renderDrawer("account");
      });
    }

    document.getElementById("refreshAccessButton")?.addEventListener("click",async()=>{
      await loadAccessForCurrentUser();
      if(state.selectedTeam&&canAccessTeam(state.selectedTeam.id)){
        const includeGuest=readNotesFromStorage(noteStorageKey(null)).length>0;
        await syncNotesWithCloud({includeGuest});
      }
      updateAuthButton();
      await routeApp();
      renderDrawer("account");
    });

    document.getElementById("syncNotesNow")?.addEventListener("click",async()=>{
      await syncNotesWithCloud();
      renderDrawer("account");
    });

    document.getElementById("signOutButton")?.addEventListener("click",async()=>{
      if(!client) return;
      await client.auth.signOut();
    });

    const accessForm=document.getElementById("accessForm");
    if(accessForm){
      accessForm.addEventListener("submit",async(event)=>{
        event.preventDefault();
        if(state.accessAdminBusy) return;
        const email=String(document.getElementById("accessEmail")?.value||"").trim();
        if(!email) return;
        const scope=document.getElementById("accessScope")?.value||"team";
        const payload={
          action:"upsert",
          email,
          display_name:String(document.getElementById("accessName")?.value||"").trim(),
          scope,
          league_key:scope==="admin"?null:league.accessKey,
          team_id:scope==="team"?document.getElementById("accessTeam")?.value:null
        };
        if(scope==='team'&&state.accessAdminItems.some(item=>item.active&&String(item.email||'').trim().toLowerCase()===email.toLowerCase()&&item.team_id===payload.team_id&&item.league_key===payload.league_key)){
          state.accessAdminError='Personen har redan aktiv åtkomst till det laget.';
          renderDrawer('account');restoreAccessFormDraft(payload);return;
        }
        state.accessAdminBusy=true;
        state.accessAdminError="";
        renderDrawer("account");
        restoreAccessFormDraft(payload);
        const result=await invokeAccessAdmin(payload);
        state.accessAdminBusy=false;
        if(!result?.ok){
          state.accessAdminError="Kunde inte uppdatera användaren.";
          renderDrawer("account");
          restoreAccessFormDraft(payload);
          return;
        }
        state.accessAdminDraft=null;
        await refreshAccessAdminList();
        renderDrawer("account");
      });
    }

    drawerBody.querySelectorAll("[data-access-deactivate]").forEach((button)=>{
      button.addEventListener("click",async()=>{
        if(state.accessAdminBusy||!isAccessAdmin()) return;
        state.accessAdminBusy=true;
        state.accessAdminError="";
        renderDrawer("account");
        const result=await invokeAccessAdmin({
          action:"deactivate",
          id:button.dataset.accessDeactivate
        });
        state.accessAdminBusy=false;
        if(!result?.ok) state.accessAdminError="Kunde inte stänga av användaren.";
        await refreshAccessAdminList();
        renderDrawer("account");
      });
    });

    drawerBody.querySelectorAll("[data-access-reactivate]").forEach((button)=>{
      button.addEventListener("click",async()=>{
        if(state.accessAdminBusy||!isAccessAdmin()) return;
        state.accessAdminBusy=true;
        state.accessAdminError="";
        renderDrawer("account");
        const scope=button.dataset.accessScope||"team";
        const result=await invokeAccessAdmin({
          action:"upsert",
          email:button.dataset.accessEmail,
          display_name:button.dataset.accessName||"",
          scope,
          league_key:scope==="admin"?null:(button.dataset.accessLeague||league.accessKey),
          team_id:scope==="team"?button.dataset.accessTeam:null
        });
        state.accessAdminBusy=false;
        if(!result?.ok) state.accessAdminError="Kunde inte återaktivera användaren.";
        await refreshAccessAdminList();
        renderDrawer("account");
      });
    });

    const scopeSelect=document.getElementById("accessScope");
    const teamSelect=document.getElementById("accessTeam");
    const scopeNote=document.getElementById("accessScopeNote");
    const syncScopeSelect=()=>{
      const scope=scopeSelect?.value||"team";
      if(teamSelect) teamSelect.disabled=scope!=="team";
      if(scopeNote){
        scopeNote.textContent=scope==="admin"
          ? "Global admin kan öppna alla ligor och alla lag."
          : scope==="league"
            ? "Ligaaccess gäller alla lag i "+league.displayName+"."
            : "Lagaccess gäller bara valt lag i "+league.displayName+".";
      }
    };
    scopeSelect?.addEventListener("change",syncScopeSelect);
    syncScopeSelect();

    if(isAccessAdmin()&&!state.accessAdminLoaded&&!state.accessAdminBusy){
      window.setTimeout(async()=>{
        await refreshAccessAdminList();
        if(drawer.classList.contains("open")&&drawerKicker.textContent==="KONTO"){
          renderDrawer("account");
        }
      },0);
    }
  }

  let baseDataLoadPromise=null;

  async function ensureLeagueBaseData() {
    if(!state.authUser||!canAccessLeague()||state.baseDataLoaded) return false;
    if(baseDataLoadPromise) return baseDataLoadPromise;
    setRouteScreen("home");
    const grid=document.getElementById("teamGrid");
    if(grid) grid.innerHTML='<div class="home-loading">Laddar '+esc(league.displayName)+'…</div>';
    setSyncStatus("working","Laddar "+league.displayName+"-data…");
    baseDataLoadPromise=Promise.resolve().then(async()=>{
      await loadBaseData();
      state.baseDataLoaded=true;
      return true;
    }).finally(()=>{baseDataLoadPromise=null;});
    return baseDataLoadPromise;
  }

  async function handleAuthSession(session) {
    const previousId=state.authUser?.id||null;
    const nextUser=session?.user||null;
    state.authUser=nextUser;
    state.authMessage="";
    state.access=null;
    state.accessRows=[];
    state.accessAdminItems=[];
    state.accessAdminLoaded=false;
    state.accessAdminError="";

    if(nextUser){
      state.authEmailDraft="";
      state.authMessageType="";
      try{ localStorage.removeItem(AUTH_PENDING_TEAM_KEY); }catch{}
      await loadAccessForCurrentUser();
      await ensureLeagueBaseData();
      normalizeTeamSelectionForAccess();
      const includeGuest=previousId!==nextUser.id && readNotesFromStorage(noteStorageKey(null)).length>0;
      state.notes=mergeNoteSets(
        readNotesFromStorage(noteStorageKey(nextUser.id)),
        includeGuest?readNotesFromStorage(noteStorageKey(null)):[]
      );

      if(state.selectedTeam&&canAccessTeam(state.selectedTeam.id)){
        await syncNotesWithCloud({includeGuest});
      }else{
        persistLocalNotes();
        state.cloudSyncState="blocked";
        state.cloudSyncMessage="Molnsynk aktiveras när du öppnar ett lag du har behörighet till.";
      }
    }else{
      state.cloudSyncState="local";
      state.cloudSyncMessage="";
      state.notes=loadLocalNotes();
    }

    updateAuthButton();
    await routeApp();

    const activeButton=document.querySelector(".deck-key.active");
    if(drawer.classList.contains("open")){
      if(activeButton?.dataset.panel==="notes") renderDrawer("notes");
      else if(drawerKicker.textContent==="KONTO") renderDrawer("account");
      else if(activeButton?.dataset.panel==="ai") renderDrawer("ai");
    }
  }

  async function initAuth() {
    if(!client) return;
    client.auth.onAuthStateChange((_event,session)=>{
      window.setTimeout(()=>{
        handleAuthSession(session).catch((error)=>console.error("Auth state handling failed",error));
      },0);
    });
    const {data,error}=await client.auth.getSession();
    if(error) throw error;
    await handleAuthSession(data.session||null);
  }

  function resultForTeam(game, teamId) {
    const home = game.home_team_id === teamId;
    const gf = home ? game.home_score : game.away_score;
    const ga = home ? game.away_score : game.home_score;
    if (gf > ga) return "win";
    if (gf < ga) return "loss";
    return "tie";
  }

  function formatPct(value) {
    if (value == null || value === "") return "–";
    const n = Number(value);
    return Number.isFinite(n) ? n.toLocaleString("sv-SE", { maximumFractionDigits: 1 }) + "%" : "–";
  }

  function formatClockSeconds(value) {
    if (value == null || value === "") return "";
    const n = Number(value);
    if (!Number.isFinite(n)) return "";
    const minutes = Math.floor(n / 60);
    const seconds = Math.floor(n % 60);
    return minutes + ":" + String(seconds).padStart(2, "0");
  }

  function displayGame() {
    return (gameIsLive(state.nextGame) || gameIsEffectivelyFinal(state.nextGame))
      ? state.nextGame
      : state.latestFocusGame;
  }

  function statsPairForGame(game) {
    if (!game) return { home: null, away: null };
    if (game.id === state.nextGame?.id) {
      return {
        home: state.teamGameStats.find((row)=>row.game_id===game.id&&row.team_id===game.home_team_id) || null,
        away: state.teamGameStats.find((row)=>row.game_id===game.id&&row.team_id===game.away_team_id) || null
      };
    }
    return {
      home: state.latestTeamStats.get(game.home_team_id) || null,
      away: state.latestTeamStats.get(game.away_team_id) || null
    };
  }

  function statPair(a, b, formatter = (v) => v ?? "–") {
    if(a==null&&b==null) return "–";
    return formatter(a) + "–" + formatter(b);
  }

  function latestStatChangedAt(home, away, key) {
    const values=[
      home?.source_fragment?.stat_changed_at?.[key],
      away?.source_fragment?.stat_changed_at?.[key]
    ].filter(Boolean)
      .map((value)=>new Date(value))
      .filter((date)=>Number.isFinite(date.getTime()))
      .sort((a,b)=>b.getTime()-a.getTime());
    return values[0] || null;
  }

  function renderStatChanged(elementId, home, away, key, game) {
    const element=document.getElementById(elementId);
    if(!element) return;
    if(!gameIsLive(game)) {
      element.textContent="";
      return;
    }
    const changedAt=latestStatChangedAt(home,away,key);
    element.textContent=changedAt
      ? "senast ändrad " + new Intl.DateTimeFormat("sv-SE",{
          hour:"2-digit",minute:"2-digit",timeZone:"Europe/Stockholm"
        }).format(changedAt)
      : "";
  }

  function renderMatchStats() {
    const game = officialLineupState().count > 0 ? state.nextGame : displayGame();
    if (!game) return;
    const { home, away } = statsPairForGame(game);
    const homeName = getTeamName(game.home_team_id);
    const awayName = getTeamName(game.away_team_id);
    const detail = shortTeam(homeName) + "–" + shortTeam(awayName);
    const overviewContext=document.getElementById("overviewContext");
    if(overviewContext){
      const opponentName=game.home_team_id===state.focusTeam?.id ? awayName : homeName;
      const focusName=state.focusTeam?.canonical_name || "";
      const currentFinal=game.id===state.nextGame?.id && gameIsEffectivelyFinal(game);
      overviewContext.textContent=(focusName ? focusName+" · " : "") +
        (currentFinal ? "MATCH SLUT · VS " : gameIsLive(game) ? "LIVE MATCH · VS " : game.id===state.nextGame?.id ? "DAGENS MATCH · VS " : "SENASTE MATCH · VS ") + opponentName;
    }

    const missingLabel=gameIsLive(game) ? "väntar på "+league.sourceLabel : game.id===state.nextGame?.id && !gameIsEffectivelyFinal(game) ? "inväntar matchstart" : "ej publicerat";
    const bothMissing=(a,b)=>a==null&&b==null;

    document.getElementById("shotsValue").textContent =
      statPair(home?.shots, away?.shots);
    document.getElementById("shotsDetail").textContent =
      bothMissing(home?.shots,away?.shots) ? missingLabel : detail;

    document.getElementById("savesValue").textContent =
      statPair(home?.saves, away?.saves);
    document.getElementById("savesDetail").textContent =
      bothMissing(home?.saves,away?.saves) ? missingLabel : detail;

    document.getElementById("ppValue").textContent =
      statPair(home?.power_play_pct, away?.power_play_pct, formatPct);
    const ppTimes = [formatClockSeconds(home?.power_play_seconds), formatClockSeconds(away?.power_play_seconds)]
      .filter(Boolean);
    document.getElementById("ppDetail").textContent =
      bothMissing(home?.power_play_pct,away?.power_play_pct)
        ? missingLabel
        : (ppTimes.length === 2 ? ppTimes.join("–") : detail);

    document.getElementById("pimValue").textContent =
      statPair(home?.pim, away?.pim);
    document.getElementById("pimDetail").textContent =
      bothMissing(home?.pim,away?.pim) ? missingLabel : detail;

    renderStatChanged("shotsUpdated",home,away,"shots",game);
    renderStatChanged("savesUpdated",home,away,"saves",game);
    renderStatChanged("ppUpdated",home,away,"pp",game);
    renderStatChanged("pimUpdated",home,away,"pim",game);
  }

  function matchStatsStripHtml(game=displayGame()) {
    if (!game) return "";
    const { home, away } = statsPairForGame(game);
    if (!home && !away) return "";
    const items = [
      ["SKOTT", statPair(home?.shots, away?.shots)],
      ["RÄDDNINGAR", statPair(home?.saves, away?.saves)],
      ["PP", statPair(home?.power_play_pct, away?.power_play_pct, formatPct)],
      ["PIM", statPair(home?.pim, away?.pim)]
    ];
    return '<div class="match-stats-strip">' +
      items.map(([label, value]) =>
        '<div><span>' + esc(label) + '</span><strong>' + esc(value) + '</strong></div>'
      ).join("") +
    '</div>';
  }

  function renderForm(elementId, games, teamId) {
    const el = document.getElementById(elementId);
    if (!el) return;
    const results = games.map((game) => resultForTeam(game, teamId));
    el.innerHTML = Array.from({ length: 5 }, (_, i) =>
      '<i class="' + (results[i] || "") + '"></i>'
    ).join("");
  }


  // Provisional league table: keep official snapshot untouched for AI/other statistics.
  let leagueBoard={competitionId:null,date:null,games:[],allGames:[],checkedAt:null,fetchedAt:null,snapshotId:null,baseRows:null,baseKey:null,error:'',busy:false,requestedAt:0};
  let standingsMode='live';
  const swedenDay=value=>new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Stockholm'}).format(new Date(value));
  const standingsColumns='team_id,rank,games_played,wins,ties,losses,goals_for,goals_against,goal_diff,points';
  function calculateLiveStandings(official,baseline,games,now){
    const rows=official.map(row=>({...row,officialRank:Number(row.rank),projected:false}));
    const byId=new Map(rows.map(row=>[row.team_id,row]));
    const base=baseline?new Map(baseline.map(row=>[row.team_id,row])):null;
    const counts=new Map();
    const started=games.filter(game=>Date.parse(game.scheduled_start)<=now);
    for(const game of started){for(const id of [game.home_team_id,game.away_team_id])counts.set(id,(counts.get(id)||0)+1);}
    let included=0,missing=0;
    for(const game of started){
      const h=byId.get(game.home_team_id),a=byId.get(game.away_team_id),bh=base?.get(game.home_team_id),ba=base?.get(game.away_team_id);
      if(!h||!a||!bh||!ba||(counts.get(game.home_team_id)||0)>1||(counts.get(game.away_team_id)||0)>1){missing++;continue;}
      const hd=Number(h.games_played)-Number(bh.games_played),ad=Number(a.games_played)-Number(ba.games_played);
      if(hd>=1&&ad>=1)continue; // Already counted in the new official snapshot.
      if(hd!==0||ad!==0){missing++;continue;}
      if(!['live','final'].includes(game.status)||game.home_score==null||game.away_score==null){missing++;continue;}
      const hs=Number(game.home_score),as=Number(game.away_score);
      if(!Number.isInteger(hs)||!Number.isInteger(as)||hs<0||as<0){missing++;continue;}
      const matchClock=String(game.clock_display||'').match(/^(\d+):(\d{2})$/);
      const overtime=game.went_overtime===true||game.went_shootout===true||Number(game.period)>=4||(matchClock&&Number(matchClock[1])>=60&&Number(matchClock[1])*60+Number(matchClock[2])>3600);
      // A one-goal final with no reliable period/OT evidence waits for the official table.
      if(game.status==='final'&&((hs===as)||(!overtime&&Math.abs(hs-as)===1&&Number(game.period)!==3))){missing++;continue;}
      const hp=hs===as?1:hs>as?(overtime?2:3):(overtime?1:0);
      const ap=hs===as?1:as>hs?(overtime?2:3):(overtime?1:0);
      if([h,a].some(row=>['games_played','goals_for','goals_against','points'].some(key=>row[key]==null||!Number.isFinite(Number(row[key]))))){missing++;continue;}
      for(const [row,gf,ga,points] of [[h,hs,as,hp],[a,as,hs,ap]]){
        row.games_played=Number(row.games_played)+1;
        row.goals_for=Number(row.goals_for)+gf;row.goals_against=Number(row.goals_against)+ga;
        row.goal_diff=row.goals_for-row.goals_against;row.points=Number(row.points)+points;row.projected=true;
      }
      included++;
    }
    rows.sort((a,b)=>Number(b.points)-Number(a.points)||Number(b.goal_diff)-Number(a.goal_diff)||Number(b.goals_for)-Number(a.goals_for)||a.officialRank-b.officialRank);
    rows.forEach((row,index)=>row.rank=index+1);
    return {rows,included,missing};
  }
  function leagueMatchesHtml(){
    const date=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Stockholm'}).format(new Date(state.nextGame?.scheduled_start||Date.now()));
    if(leagueBoard.competitionId!==(state.selectedCompetition?.id||state.competition?.id)||leagueBoard.date!==date)return '<p>'+esc(leagueBoard.error||'Hämtar matcher för vald serie och matchdag…')+'</p>';
    const stamp=leagueBoard.checkedAt?new Date(leagueBoard.checkedAt).toLocaleTimeString('sv-SE',{hour:'2-digit',minute:'2-digit',timeZone:'Europe/Stockholm'}):'–';
    return '<p class="league-board-status" role="status">'+esc(leagueBoard.error||'Kontrollerad '+stamp+' · läser importerade resultat var 15:e sekund. Fördröjning från källan kan förekomma.')+'</p>'+ (leagueBoard.games.length?'<div class="league-match-list">'+leagueBoard.games.map(game=>'<article class="league-match '+(game.status==='live'?'is-live':'')+'"><span>'+esc(getTeamName(game.home_team_id))+'</span><strong>'+esc(['live','final'].includes(game.status)?(game.home_score??'–')+'–'+(game.away_score??'–'):'–')+'</strong><span>'+esc(getTeamName(game.away_team_id))+'</span><small>'+esc(game.status==='live'?'LIVE · P'+(game.period||'–')+' · '+(game.clock_display||'tid saknas'):game.status==='final'?'SLUT':Date.parse(game.scheduled_start)<=Date.now()?'Inväntar liveresultat':swedishDate(game.scheduled_start))+'</small></article>').join('')+'</div>':'<p>Inga publicerade matcher för den valda matchdagen.</p>');
  }

  async function refreshLeagueBoard(){
    const competitionId=state.selectedCompetition?.id||state.competition?.id,teamId=state.selectedTeam?.id;
    if(!client||!competitionId||!teamId||!canAccessTeam(teamId)||document.hidden||leagueBoard.busy)return;
    const date=swedenDay(state.nextGame?.scheduled_start||Date.now());
    if(leagueBoard.competitionId===competitionId&&leagueBoard.date===date&&Date.now()-leagueBoard.requestedAt<12000)return;
    if(leagueBoard.competitionId!==competitionId||leagueBoard.date!==date)leagueBoard={competitionId,date,games:[],allGames:[],checkedAt:null,fetchedAt:null,snapshotId:null,baseRows:null,baseKey:null,error:'',busy:false,requestedAt:0};
    leagueBoard={...leagueBoard,requestedAt:Date.now(),busy:true};
    const midnight=Date.parse(date+'T00:00:00Z');
    try{
      const [games,snapshot]=await Promise.all([
        client.from('games').select('id,scheduled_start,home_team_id,away_team_id,home_score,away_score,status,period,clock_display,updated_at,went_overtime,went_shootout').eq('competition_id',competitionId).gte('scheduled_start',new Date(midnight-3*3600000).toISOString()).lt('scheduled_start',new Date(midnight+27*3600000).toISOString()).order('scheduled_start',{ascending:true}).limit(100),
        client.from('standings_snapshots').select('id,fetched_at').eq('competition_id',competitionId).order('fetched_at',{ascending:false}).limit(1).maybeSingle()
      ]);
      if(games.error||snapshot.error)throw games.error||snapshot.error;
      const allGames=(games.data||[]).filter(game=>swedenDay(game.scheduled_start)===date);
      let rows=state.standings;
      if(snapshot.data&&snapshot.data.id!==leagueBoard.snapshotId){
        const result=await client.from('standings_snapshot_rows').select(standingsColumns).eq('snapshot_id',snapshot.data.id).order('rank',{ascending:true});
        if(result.error)throw result.error;rows=result.data||[];
      }
      let baseRows=leagueBoard.baseRows,baseKey=leagueBoard.baseKey;
      const first=allGames.map(game=>Date.parse(game.scheduled_start)).filter(Number.isFinite).sort((a,b)=>a-b)[0];
      if(snapshot.data&&Number.isFinite(first)&&date===swedenDay(Date.now())&&first<=Date.now()){
        if(Date.parse(snapshot.data.fetched_at)<first){baseRows=rows;baseKey=competitionId+':'+date+':'+first;}
        else if(baseKey!==competitionId+':'+date+':'+first){
          const prior=await client.from('standings_snapshots').select('id').eq('competition_id',competitionId).lt('fetched_at',new Date(first).toISOString()).order('fetched_at',{ascending:false}).limit(1).maybeSingle();
          if(prior.error)throw prior.error;
          if(prior.data){const result=await client.from('standings_snapshot_rows').select(standingsColumns).eq('snapshot_id',prior.data.id);if(result.error)throw result.error;baseRows=result.data||[];}else baseRows=null;
          baseKey=competitionId+':'+date+':'+first;
        }
      }
      if((state.selectedCompetition?.id||state.competition?.id)!==competitionId||state.selectedTeam?.id!==teamId||swedenDay(state.nextGame?.scheduled_start||Date.now())!==date)return;
      leagueBoard={...leagueBoard,date,allGames,games:allGames.filter(game=>game.id!==state.nextGame?.id),checkedAt:new Date().toISOString(),fetchedAt:snapshot.data?.fetched_at||null,snapshotId:snapshot.data?.id||null,baseRows,baseKey,error:''};
      if(rows){state.standings=rows;state.standingsByTeam=new Map(rows.map(row=>[row.team_id,row]));}
      renderStandingsQuick();window.dispatchEvent(new Event('cockpit:render'));
    }catch(error){leagueBoard.error='Kunde inte uppdatera. Senast hämtade underlag visas.';renderStandingsQuick();window.dispatchEvent(new Event('cockpit:render'));}
    finally{leagueBoard.busy=false;}
  }
  function renderStandingsQuick() {
    const el = document.getElementById("standingsQuick");
    if (!el || !state.focusTeam || !state.opponent) return;
    if (!state.standings.length) {
      el.innerHTML = '<p class="standings-empty">Serietabellen är inte tillgänglig ännu.</p>';
      return;
    }
    const current=leagueBoard.competitionId===(state.selectedCompetition?.id||state.competition?.id)&&leagueBoard.date===swedenDay(Date.now());
    const live=standingsMode==='live';
    const projection=current&&live?calculateLiveStandings(state.standings,leagueBoard.baseRows,leagueBoard.allGames,Date.now()):null;
    const rows=projection?.included?projection.rows:[...state.standings].sort((a,b)=>Number(a.rank??Infinity)-Number(b.rank??Infinity));
    const controls='<div class="standings-freshness"><strong>'+(live?'Livetabell':'Officiell tabell')+'</strong> · <button type="button" data-standings-toggle aria-label="Växla mellan livetabell och officiell tabell">'+(live?'Visa officiell tabell':'Visa livetabell')+'</button></div>';
    const label=live?'Livetabell · preliminär':'Officiell tabell';
    const note=live?(projection?.included?projection.included+' matcher inräknade. Oavgjort ger preliminärt 1 poäng/lag.':'Inga aktuella liveresultat inräknade; officiellt underlag visas.')+(projection?.missing?' '+projection.missing+' matcher inväntar verifierat underlag.':''):'Importerad tabell utan prognos.';
    el.innerHTML = controls+'<table class="standings-full"><caption class="sr-only">Hela serietabellen</caption><thead><tr><th scope="col">#</th><th scope="col">Lag</th><th scope="col" title="Spelade matcher">M</th><th scope="col" title="Målskillnad">+/−</th><th scope="col" title="Poäng">P</th></tr></thead><tbody>'+rows.map(row=>{
      const focus=row.team_id===state.focusTeam.id,opponent=row.team_id===state.opponent.id;
      const team=state.teamById.get(row.team_id);
      const difference=row.goal_diff;
      return '<tr class="'+(focus?'standings-focus':opponent?'standings-opponent':'')+'"><td>'+esc(row.rank??'–')+(live&&row.projected?'<small title="Ändring mot officiell placering">'+(row.officialRank>row.rank?'▲'+(row.officialRank-row.rank):row.officialRank<row.rank?'▼'+(row.rank-row.officialRank):'•')+'</small>':'')+'</td><th scope="row">'+esc(team?.canonical_name||'Okänt lag')+(focus?'<small>Valt lag</small>':opponent?'<small>Motståndare</small>':'')+'</th><td>'+esc(row.games_played??'–')+'</td><td>'+esc(difference==null?'–':Number(difference)>0?'+'+difference:difference)+'</td><td><strong>'+esc(row.points??'–')+'</strong></td></tr>';
    }).join('')+'</tbody></table><p class="standings-freshness">'+esc(label)+(leagueBoard.fetchedAt?' · underlag '+esc(new Date(leagueBoard.fetchedAt).toLocaleString('sv-SE',{timeZone:'Europe/Stockholm'})):'')+'. '+esc(note)+(leagueBoard.error?' '+esc(leagueBoard.error):'')+'</p>';
  }


  document.addEventListener('click',event=>{
    if(!event.target?.closest?.('[data-standings-toggle]'))return;
    standingsMode=standingsMode==='live'?'official':'live';
    renderStandingsQuick();window.dispatchEvent(new Event('cockpit:render'));
  });
  function renderLatestGame() {
    const feed = document.getElementById("eventFeed");
    if (!feed) return;

    const live=gameIsLive(state.nextGame);
    const ended=gameIsEffectivelyFinal(state.nextGame);
    const nextStart=Date.parse(state.nextGame?.scheduled_start||"");
    const minutesToStart=Number.isFinite(nextStart) ? (nextStart-Date.now())/60000 : null;
    const pregame=Boolean(
      !live &&
      !ended &&
      state.nextGame &&
      (
        state.nextLineup ||
        (minutesToStart!=null && minutesToStart>=0 && minutesToStart<=90)
      )
    );
    const game=live||pregame||ended ? state.nextGame : state.latestFocusGame;
    const events=live||ended ? state.currentEvents : pregame ? [] : state.latestEvents;
    const eventPanelTitle=document.getElementById("eventPanelTitle");
    if(eventPanelTitle) eventPanelTitle.textContent=ended ? "SLUT · Matchhändelser" : live ? "LIVE · Senaste händelser" : pregame ? "Inför nedsläpp" : game ? "Föregående match: "+getTeamName(game.home_team_id)+" – "+getTeamName(game.away_team_id) : "Ingen föregående match";

    if(!game){
      feed.className="empty-state";
      feed.innerHTML='<div class="empty-icon">↯</div><strong>Ingen tidigare matchdata ännu</strong><p>Cockpiten har nästa match, men ingen importerad slutrapport för det valda laget ännu.</p>';
      return;
    }
    feed.className = "event-feed-live";

    if(pregame){
      const lineupStatus=officialLineupState();
      const lineupText=lineupStatus.ready
        ? "OFFICIELL LINEUP KLAR"
        : lineupStatus.partial
          ? "LINEUP DELVIS PUBLICERAD"
          : "LINEUP INVÄNTAS";
      const countdown=minutesToStart!=null&&minutesToStart>0
        ? Math.max(1,Math.round(minutesToStart))+" MIN TILL NEDSLÄPP"
        : "MATCHSTART NÄRA";
      feed.innerHTML =
        '<article class="recent-game pregame-game">' +
          '<div class="recent-game-top"><span>PREMATCH · '+esc(lineupText)+'</span><span>'+esc(countdown)+'</span></div>' +
          '<div class="recent-game-score">' +
            '<span>' + esc(getTeamName(game.home_team_id)) + '</span>' +
            '<strong>– : –</strong>' +
            '<span>' + esc(getTeamName(game.away_team_id)) + '</span>' +
          '</div>' +
          '<div class="recent-game-foot">'+esc(game.venue_name||"Arena ej angiven")+' · '+esc(swedishDate(game.scheduled_start))+'</div>' +
        '</article>' +
        '<div class="recent-game-foot pregame-wait">Matchfeed växlar automatiskt till dagens livehändelser vid matchstart. '+esc(league.sourceLabel)+' synkas varje minut.</div>';
      return;
    }

    const eventRows = events.length
      ? '<div class="event-list">' + events.slice(0,12).map((event) => {
          const teamName = event.team_id ? getTeamName(event.team_id) : "";
          const label = event.event_type === "goal" ? "MÅL" :
            event.event_type === "shootout_winner" ? "STRAFFAVGÖRANDE" :
            event.event_type === "penalty" ? "UTVISNING" :
            event.event_type === "goalie_in" ? "MV IN" :
            event.event_type === "goalie_out" ? "MV UT" :
            event.event_type === "timeout" ? "TIMEOUT" :
            event.event_type === "powerbreak" ? "POWERBREAK" : event.event_type.replaceAll("_", " ").toUpperCase();
          const score = event.home_score != null && event.away_score != null
            ? '<b>' + event.home_score + '–' + event.away_score + '</b>'
            : '';
          const isShootout=event.event_type === "shootout_winner";
          const eventSeconds=Number(event.event_seconds);
          const timePrimary=isShootout ? "STRAFF" : (event.clock_display || "–");
          const timeSecondary=isShootout
            ? "GWS"
            : event.period
              ? "P" + event.period
              : (Number.isFinite(eventSeconds) && eventSeconds >= 3600 ? "OT" : "–");
          const rowTeamName=isShootout ? "" : teamName;
          return '<div class="event-row ' + ((event.event_type === "goal" || isShootout) ? "goal" : "") + '">' +
            '<div class="event-time"><strong>' + esc(timePrimary) + '</strong><span>' + esc(timeSecondary) + '</span></div>' +
            '<div class="event-copy"><div><em>' + esc(label) + '</em>' + (rowTeamName ? '<span>' + esc(rowTeamName) + '</span>' : '') + '</div>' +
            '<p>' + playerTextMarkup(event.description,event.team_id) + '</p></div>' +
            '<div class="event-score">' + score + '</div>' +
          '</div>';
        }).join("") + '</div>'
      : '<div class="recent-game-foot">'+(live?'Inväntar första importerade matchhändelsen.':'Inga importerade händelser för matchen ännu.')+'</div>';

    const scoreEvent=events.find((event)=>event.home_score!=null&&event.away_score!=null);
    const shootoutEvent=events.find((event)=>event.event_type==="shootout_winner"&&event.home_score!=null&&event.away_score!=null);
    const officialLive=game.status==="live";
    const homeScore=live
      ? (officialLive&&game.home_score!=null ? game.home_score : scoreEvent?.home_score)
      : (shootoutEvent?.home_score ?? game.home_score);
    const awayScore=live
      ? (officialLive&&game.away_score!=null ? game.away_score : scoreEvent?.away_score)
      : (shootoutEvent?.away_score ?? game.away_score);
    const header=ended
      ? 'MATCH SLUT · 60:00'
      : live
        ? 'LIVE MATCH · ' + esc(state.focusTeam.canonical_name.toUpperCase()) + ' · ' + (events.length?'OFFICIELL EVENTDATA':'INVÄNTAR MATCHDATA')
        : 'FÖREGÅENDE MATCH · AVSLUTAD';
    const footer=esc(game.venue_name || "") + ' · ' +
      (live
        ? (events.length ? events.length + ' importerade händelser' : 'väntar på '+league.sourceLabel+'-data')
        : events.length + ' importerade händelser' + (shootoutEvent ? ' · efter straffar' : ''));

    if (live) {
      const latestEvent=events[0] || null;
      const liveContext=latestEvent
        ? '<div class="recent-game-top"><span>P' + esc(latestEvent.period || game.period || "–") + ' · SENASTE HÄNDELSE ' + esc(latestEvent.clock_display || game.clock_display || "–") + '</span></div>'
        : '<div class="recent-game-top"><span>LIVE · INVÄNTAR FÖRSTA HÄNDELSEN</span></div>';
      feed.innerHTML = liveContext + eventRows;
      return;
    }

    feed.innerHTML =
      '<article class="recent-game">' +
        '<div class="recent-game-top"><span>' + header + '</span><span>' + esc(swedishDate(game.scheduled_start)) + '</span></div>' +
        '<div class="recent-game-score">' +
          '<span>' + esc(getTeamName(game.home_team_id)) + '</span>' +
          '<strong>' + esc(homeScore ?? "–") + '–' + esc(awayScore ?? "–") + '</strong>' +
          '<span>' + esc(getTeamName(game.away_team_id)) + '</span>' +
        '</div>' +
        '<div class="recent-game-foot">' + footer + '</div>' +
      '</article>' +
      matchStatsStripHtml(game) +
      eventRows;
  }

  function formSummary(games, teamId) {
    const summary={games:0,wins:0,ties:0,losses:0,gf:0,ga:0};
    for(const game of (games || []).slice(0,5)){
      const home=game.home_team_id===teamId;
      const gf=Number(home?game.home_score:game.away_score);
      const ga=Number(home?game.away_score:game.home_score);
      if(!Number.isFinite(gf)||!Number.isFinite(ga)) continue;
      summary.games++;
      summary.gf+=gf;
      summary.ga+=ga;
      if(gf>ga) summary.wins++;
      else if(gf<ga) summary.losses++;
      else summary.ties++;
    }
    return summary;
  }

  function formText(summary) {
    return summary.wins+"–"+summary.ties+"–"+summary.losses+" · mål "+summary.gf+"–"+summary.ga;
  }

  function latestResultText(games, teamId) {
    const game=games?.[0];
    if(!game) return null;
    const home=game.home_team_id===teamId;
    const gf=Number(home?game.home_score:game.away_score);
    const ga=Number(home?game.away_score:game.home_score);
    const opponentId=home?game.away_team_id:game.home_team_id;
    return {
      gf,ga,
      result:gf>ga?"vann":gf<ga?"föll":"spelade oavgjort",
      opponent:getTeamName(opponentId),
      game
    };
  }

  function topSkater(teamId) {
    return state.seasonPlayerStats
      .filter((row)=>row.team_id===teamId && row.position!=="GK" && Number(row.games_played||0)>0)
      .sort((a,b)=>
        Number(b.points||0)-Number(a.points||0) ||
        Number(b.goals||0)-Number(a.goals||0) ||
        Number(b.shots||0)-Number(a.shots||0)
      )[0] || null;
  }

  function leadingGoalie(teamId) {
    return state.seasonGoalieStats
      .filter((row)=>row.team_id===teamId && Number(row.games_played||0)>0 && row.save_pct!=null)
      .sort((a,b)=>
        Number(b.games_played||0)-Number(a.games_played||0) ||
        Number(b.save_pct||0)-Number(a.save_pct||0)
      )[0] || null;
  }

  function buildInsightFacts() {
    if(!state.nextGame||!state.focusTeam||!state.opponent) return [];
    const facts=[];
    const game=state.nextGame;
    const live=gameIsLive(game);
    const ended=gameIsEffectivelyFinal(game);
    const focusStanding=state.standingsByTeam.get(state.focusTeam.id);
    const oppStanding=state.standingsByTeam.get(state.opponent.id);
    const focusForm=formSummary(state.focusForm,state.focusTeam.id);
    const oppForm=formSummary(state.opponentForm,state.opponent.id);

    const add=(fact)=>{
      if(!fact?.id||!fact?.title||!fact?.text) return;
      facts.push({story:false,score:50,...fact});
    };

    if(ended){
      const home=getTeamName(game.home_team_id);
      const away=getTeamName(game.away_team_id);
      add({
        id:"final-score",
        tag:"SLUT",
        title:home+" "+game.home_score+"–"+game.away_score+" "+away,
        text:"60:00 · matchen är avslutad efter ordinarie tid.",
        score:225,
        story:true
      });
    }else if(live){
      const home=getTeamName(game.home_team_id);
      const away=getTeamName(game.away_team_id);
      add({
        id:"live-score",
        tag:"LIVE",
        title:home+" "+game.home_score+"–"+game.away_score+" "+away,
        text:"Period "+(game.period||"–")+" · "+(game.clock_display||"matchen pågår"),
        score:220,
        story:true
      });

      const latestGoal=state.currentEvents.find((event)=>event.event_type==="goal");
      if(latestGoal){
        add({
          id:"live-latest-goal",
          tag:"SENASTE MÅLET",
          title:latestGoal.description || "Mål registrerat",
          text:(latestGoal.clock_display||"–")+" · P"+(latestGoal.period||"–")+
            (latestGoal.home_score!=null?" · "+latestGoal.home_score+"–"+latestGoal.away_score:""),
          score:205,
          story:true
        });
      }

      const focusLive=state.teamGameStats.find((row)=>row.game_id===game.id&&row.team_id===state.focusTeam.id);
      const oppLive=state.teamGameStats.find((row)=>row.game_id===game.id&&row.team_id===state.opponent.id);
      if(focusLive||oppLive){
        add({
          id:"live-special",
          tag:"SPECIAL TEAMS LIVE",
          title:state.focusTeam.canonical_name+" PP "+specialRecord(focusLive?.power_play_goals,focusLive?.power_play_opportunities)+
            " · "+state.opponent.canonical_name+" PP "+specialRecord(oppLive?.power_play_goals,oppLive?.power_play_opportunities),
          text:"Aktuell matchdata från officiella matchrapporten.",
          score:180,
          story:true
        });
      }
    }else{
      add({
        id:"next-match",
        tag:"NÄSTA MATCH",
        title:state.focusTeam.canonical_name+" – "+state.opponent.canonical_name,
        text:swedishDate(game.scheduled_start)+" · "+(game.venue_name||"Arena ej angiven"),
        score:74
      });
    }

    if(focusStanding&&oppStanding){
      add({
        id:"standings",
        tag:"TABELL",
        title:state.opponent.canonical_name+" #"+oppStanding.rank+" · "+state.focusTeam.canonical_name+" #"+focusStanding.rank,
        text:"Efter "+oppStanding.games_played+" respektive "+focusStanding.games_played+
          " spelade matcher. Poäng "+oppStanding.points+"–"+focusStanding.points+".",
        score:72,
        story:true
      });
    }

    if(focusForm.games||oppForm.games){
      add({
        id:"form",
        tag:"FORM",
        title:state.focusTeam.canonical_name+" "+formText(focusForm),
        text:state.opponent.canonical_name+" "+formText(oppForm)+".",
        score:104,
        story:true
      });

      const focusLatest=latestResultText(state.focusForm,state.focusTeam.id);
      const oppLatest=latestResultText(state.opponentForm,state.opponent.id);
      if(focusLatest&&oppLatest){
        add({
          id:"latest-results",
          tag:"SENAST",
          title:state.focusTeam.canonical_name+" "+focusLatest.result+" "+focusLatest.gf+"–"+focusLatest.ga+" mot "+focusLatest.opponent,
          text:state.opponent.canonical_name+" "+oppLatest.result+" "+oppLatest.gf+"–"+oppLatest.ga+" mot "+oppLatest.opponent+".",
          score:96,
          story:true
        });
      }
    }

    if(state.h2hGames.length){
      const h=h2hSummary();
      const latest=state.h2hGames[0];
      const latestScore=h2hScoreFor(latest,state.focusTeam.id);
      add({
        id:"h2h",
        tag:"H2H",
        title:"Importerad historik: "+h.focusWins+"–"+h.opponentWins+" i vinster · mål "+h.focusGoals+"–"+h.opponentGoals,
        text:"Senaste mötet: "+state.focusTeam.canonical_name+" "+latestScore.gf+"–"+latestScore.ga+" "+state.opponent.canonical_name+
          " · "+shortDateOnly(latest.scheduled_start)+".",
        score:118,
        story:true
      });
    }

    const focusSpecial=seasonSpecialForTeam(state.focusTeam.id);
    const oppSpecial=seasonSpecialForTeam(state.opponent.id);
    if(focusSpecial&&oppSpecial){
      const focusPkKills=Number(focusSpecial.pk_opportunities||0)-Number(focusSpecial.pk_goals_against||0);
      const oppPkKills=Number(oppSpecial.pk_opportunities||0)-Number(oppSpecial.pk_goals_against||0);
      add({
        id:"special-teams",
        tag:"PP / BP",
        title:state.focusTeam.canonical_name+" PP "+specialRecord(focusSpecial.pp_goals,focusSpecial.pp_opportunities)+
          " · BP "+specialRecord(focusPkKills,focusSpecial.pk_opportunities),
        text:state.opponent.canonical_name+" PP "+specialRecord(oppSpecial.pp_goals,oppSpecial.pp_opportunities)+
          " · BP "+specialRecord(oppPkKills,oppSpecial.pk_opportunities)+
          ". Tidigt säsongsunderlag.",
        score:112,
        story:true
      });
    }

    const focusTop=topSkater(state.focusTeam.id);
    const oppTop=topSkater(state.opponent.id);
    if(focusTop&&oppTop){
      add({
        id:"points-leaders",
        tag:"POÄNGLIGAN I LAGEN",
        title:"#"+focusTop.jersey_number+" "+humanSourceName(focusTop.source_name)+
          " "+focusTop.goals+"+"+focusTop.assists+" · "+focusTop.points+" P",
        text:state.opponent.canonical_name+": #"+oppTop.jersey_number+" "+humanSourceName(oppTop.source_name)+
          " "+oppTop.goals+"+"+oppTop.assists+" · "+oppTop.points+" P.",
        score:89,
        story:true
      });
    }

    const focusGoalie=leadingGoalie(state.focusTeam.id);
    const oppGoalie=leadingGoalie(state.opponent.id);
    if(focusGoalie&&oppGoalie){
      add({
        id:"goalie-numbers",
        tag:"MÅLVAKTSSIFFROR",
        title:humanSourceName(focusGoalie.source_name)+" "+formatPct(focusGoalie.save_pct),
        text:humanSourceName(oppGoalie.source_name)+" "+formatPct(oppGoalie.save_pct)+
          ". Statistik, inte bekräftade starters.",
        score:67
      });
    }

    {
      const lineupStatus=officialLineupState();
      if(lineupStatus.ready||lineupStatus.partial){
        add({
          id:"official-lineup",
          tag:"LINEUP",
          title:lineupStatus.ready
            ? "Officiell lineup klar för båda lagen"
            : "Officiell lineup: " + lineupPublicationNames().published,
          text:lineupStatus.ready
            ? "KEDJOR-panelen visar dagens officiella uppställningar från "+league.sourceLabel+"."
            : "Inväntar " + lineupPublicationNames().waiting + ". KEDJOR visar lagets senaste kända uppställning tills dagens lineup publiceras.",
          score:150,
          story:true
        });
      }
    }

    for(const note of currentEditorialNotes().filter((item)=>item.pinned)){
      const scopeScore=note.scope_type==="match"?190:
        note.scope_type==="team"?165:
        note.scope_type==="player"?160:135;
      add({
        id:"editorial-"+note.id,
        tag:"REDAKTIONELLT · "+noteScopeLabel(note),
        title:note.title||note.body.slice(0,100),
        text:note.title?note.body:((note.tags||[]).length?"Taggar: "+note.tags.join(", "):"Egen anteckning."),
        score:scopeScore,
        tags:Array.isArray(note.tags)?note.tags:[],
        story:true,
        noteId:note.id,
        editorial:true
      });
    }

    const unique=new Map();
    for(const fact of facts){
      const old=unique.get(fact.id);
      if(!old||fact.score>old.score) unique.set(fact.id,fact);
    }
    return [...unique.values()].sort((a,b)=>b.score-a.score);
  }

  function rankedQuickFacts() {
    return buildInsightFacts().sort((a,b)=>{
      const aScore=a.score-(state.seenFactIds.has(a.id)?55:0);
      const bScore=b.score-(state.seenFactIds.has(b.id)?55:0);
      return bScore-aScore;
    });
  }

  function factBodyHtml(fact){
    const teams=[state.focusTeam,state.opponent];
    let values=null;
    if(teams.every(Boolean)){
      if(fact.id==='form')values=[state.focusForm,state.opponentForm].map((games,i)=>formText(formSummary(games,teams[i].id)));
      if(fact.id==='standings')values=teams.map(team=>{const row=state.standingsByTeam.get(team.id);return row?'#'+row.rank+' · '+row.points+' P · '+row.games_played+' matcher':'Underlag saknas';});
      if(fact.id==='special-teams')values=teams.map(team=>{const s=seasonSpecialForTeam(team.id);return s?'PP '+specialRecord(s.pp_goals,s.pp_opportunities)+' · BP '+specialRecord(s.pk_opportunities==null||s.pk_goals_against==null?null:Number(s.pk_opportunities)-Number(s.pk_goals_against),s.pk_opportunities):'Underlag saknas';});
      if(fact.id==='points-leaders')values=teams.map(team=>{const p=topSkater(team.id);return p?'#'+p.jersey_number+' '+humanSourceName(p.source_name)+' · '+p.goals+' G · '+p.assists+' A · '+p.points+' P':'Underlag saknas';});
      if(fact.id==='latest-results')values=[state.focusForm,state.opponentForm].map((games,i)=>{const r=latestResultText(games,teams[i].id);return r?r.result+' '+r.gf+'–'+r.ga+' mot '+r.opponent:'Underlag saknas';});
    }
    return values?'<div class="fact-comparison">'+teams.map((team,i)=>'<div><strong>'+esc(team.canonical_name)+'</strong><span>'+playerTextMarkup(values[i])+'</span></div>').join('')+'</div>':'<strong>'+playerTextMarkup(fact.title)+'</strong><p>'+playerTextMarkup(fact.text)+'</p>';
  }

  function renderFacts() {
    const box=document.getElementById("factStack");
    if(!box) return;
    const facts=rankedQuickFacts().filter((fact)=>!fact.editorial);

    const shown=facts.slice(0,3);
    state.lastQuickFactIds=shown.map((fact)=>fact.id);
    box.innerHTML=pinnedFactsHtml()+shown.map((fact,index)=>
      '<article class="fact-card '+(index===0?"primary ":"")+(fact.editorial?"editorial ":"")+'insight-card">' +
        '<span>'+esc(fact.tag)+'</span>' +
        factBodyHtml(fact) +
        '<button type="button" class="fact-pin" data-pin-quick="'+index+'" aria-pressed="'+aiWorkflowState().entries.some((entry)=>entry.pinned&&entry.key===aiPointKey(quickFactPoint(fact)))+'">'+(aiWorkflowState().entries.some((entry)=>entry.pinned&&entry.key===aiPointKey(quickFactPoint(fact)))?'LÖSGÖR FAKTA':'FÄST FAKTA')+'</button>' +
      '</article>'
    ).join("") + (!facts.length?'<article class="fact-card"><span>SNABBFAKTA</span><strong>Ingen verifierad fakta ännu.</strong><p>Väntar på mer matchdata.</p></article>':'') +
    (facts.length>3
      ? '<button class="quick-fact-next" id="nextQuickFact" type="button"><span>↻</span><strong>NY SNABBFAKTA</strong><small>Redan visade fakta prioriteras ned</small></button>'
      : "");

    box.querySelectorAll('[data-pin-quick]').forEach((button)=>button.addEventListener('click',()=>{
      const fact=shown[Number(button.dataset.pinQuick)];
      toggleAiPointState(quickFactPoint(fact),'pinned');
      renderFacts();
    }));
    box.querySelectorAll('[data-unpin-fact]').forEach((button)=>button.addEventListener('click',()=>{
      const point=aiWorkflowState().entries.filter((entry)=>entry.pinned)[Number(button.dataset.unpinFact)]?.point;
      toggleAiPointState(point,'pinned');renderFacts();
    }));
    const next=document.getElementById("nextQuickFact");
    if(next){
      next.addEventListener("click",()=>{
        state.lastQuickFactIds.forEach((id)=>state.seenFactIds.add(id));
        const all=buildInsightFacts();
        if(all.length&&all.every((fact)=>state.seenFactIds.has(fact.id))){
          state.seenFactIds.clear();
        }
        renderFacts();
      });
    }
  }

  function quickFactPoint(fact) {
    return {label:fact.tag,text:fact.title+(fact.text?' '+fact.text:''),why_now:'Sparad snabbfakta · kontrollera mot aktuell matchdata.'};
  }

  function pinnedFactsHtml() {
    const pinned=aiWorkflowState().entries.filter((entry)=>entry.pinned);
    const notes=currentEditorialNotes().filter((note)=>note.pinned);
    if(!pinned.length&&!notes.length&&!aiWorkflowState().error) return '';
    return '<section class="pinned-facts"><h3>FÄST FAKTA · '+(pinned.length+notes.length)+'</h3><small>Pinnade NOTES + fästa fakta. Fästa fakta sparas i den här webbläsaren och uppdateras inte automatiskt.</small>'+
      (aiWorkflowState().error?'<p role="status">'+esc(aiWorkflowState().error)+'</p>':'')+
      '<div class="pinned-facts-list">'+notes.map((note)=>'<article class="fact-card editorial"><span>NOTES · '+esc(noteScopeLabel(note))+'</span><strong>'+playerTextMarkup(note.title||'Anteckning')+'</strong><p>'+playerTextMarkup(note.body)+'</p></article>').join('')+
      pinned.map((entry,index)=>'<article class="fact-card"><span>SPARAD · '+esc(entry.point.label)+'</span><strong>'+esc(entry.point.text)+'</strong><button type="button" class="fact-pin" data-unpin-fact="'+index+'">LÖSGÖR FAKTA</button></article>').join('')+'</div></section>';
  }

  function renderStorylines() {
    const stories=buildInsightFacts()
      .filter((fact)=>fact.story)
      .sort((a,b)=>b.score-a.score)
      .slice(0,7);

    if(!stories.length){
      return '<article class="drawer-card"><strong>Inga storylines ännu</strong><span>Väntar på verifierad matchdata.</span></article>';
    }

    const earlySeason=Math.max(
      Number(state.standingsByTeam.get(state.focusTeam.id)?.games_played||0),
      Number(state.standingsByTeam.get(state.opponent.id)?.games_played||0)
    )<5;

    return (earlySeason
      ? '<article class="drawer-card story-note"><strong>Tidigt på säsongen</strong><span>Form, tabell och procenttal bygger ännu på få matcher. Cockpiten visar siffrorna men drar inga stora slutsatser av dem.</span></article>'
      : "") +
      '<div class="story-grid">'+stories.map((fact,index)=>
        '<article class="story-card '+(fact.editorial?"editorial":"")+'">' +
          '<div class="story-index">'+String(index+1).padStart(2,"0")+'</div>' +
          '<div><span>'+esc(fact.tag)+'</span><strong>'+playerTextMarkup(fact.title)+'</strong><p>'+playerTextMarkup(fact.text)+'</p></div>' +
        '</article>'
      ).join("")+'</div>';
  }


  function aiQuestionBonus(fact,question) {
    const q=String(question||"").toLocaleLowerCase("sv-SE");
    if(!q) return 0;
    const hay=(fact.id+" "+fact.tag+" "+fact.title+" "+fact.text+" "+(fact.tags||[]).join(" ")).toLocaleLowerCase("sv-SE");
    const groups=[
      [["pp","powerplay","bp","boxplay","utvis"],80],
      [["mål","goal","gör mål","poäng"],55],
      [["målvakt","goalie","sv%","gaa"],75],
      [["h2h","historik","möten","senast mot"],85],
      [["form","senaste","svit"],70],
      [["tabell","placering","poäng"],65],
      [["kedja","lineup","uppställning"],70],
      [["spelare","poängliga"],45]
    ];
    let bonus=(fact.tags||[]).some((tag)=>q.includes(String(tag).toLocaleLowerCase("sv-SE")))?90:0;
    for(const [terms,score] of groups){
      if(terms.some((term)=>q.includes(term))&&terms.some((term)=>hay.includes(term))){
        bonus=Math.max(bonus,score);
      }
    }
    return bonus;
  }

  function localAiBrief(question="",limit=3) {
    const unpinnedEditorial=currentEditorialNotes()
      .filter((note)=>!note.pinned)
      .map((note)=>({
        id:"editorial-fallback-"+note.id,
        tag:"REDAKTIONELLT · "+noteScopeLabel(note),
        title:note.title||note.body.slice(0,100),
        text:note.title?note.body:((note.tags||[]).length?"Taggar: "+note.tags.join(", "):"Egen anteckning."),
        score:108,
        tags:Array.isArray(note.tags)?note.tags:[],
        story:false,
        noteId:note.id,
        editorial:true
      }));
    const facts=[...buildInsightFacts(),...unpinnedEditorial]
      .map((fact)=>({...fact,localRank:Number(fact.score||0)+aiQuestionBonus(fact,question)}))
      .sort((a,b)=>b.localRank-a.localRank)
      .slice(0,limit);

    return {
      headline:question
        ? "Talking points för frågan"
        : "Mest relevant just nu",
      talking_points:facts.map((fact)=>({
        label:fact.tag,
        text:fact.title+(fact.text?" "+fact.text:""),
        why_now:fact.editorial
          ? "Redaktionell anteckning för den aktuella matchkontexten."
          : "Hög relevans i den verifierade matchkontexten.",
        source_refs:[fact.editorial?"editorial_notes":"verified_stats"],
        sources:fact.editorial
          ? currentEditorialNotes().filter((note)=>note.id===fact.noteId).map((note)=>({
              label:"Egen anteckning · "+noteScopeLabel(note),category:"editorial_notes",
              record:{title:note.title,body:note.body,tags:note.tags,updated_at:note.updated_at}
            }))
          : [{label:"Beräknad observation · "+fact.tag,category:"verified_stats",record:{observation:fact.title,detail:fact.text}}]
      })),
      caution:"Regelbaserad fallback. Ingen extern språkmodell har använts."
    };
  }

  function aiMode() {
    if(gameIsLive(state.nextGame)) return "live";
    return "pregame";
  }

  function aiTopicsFromBrief(brief) {
    return (brief?.talking_points||[])
      .slice(0,3)
      .map((point)=>String((point?.label||"")+" · "+(point?.text||"")).replace(/\s+/g," ").trim())
      .filter(Boolean);
  }

  function rememberAiTopics(brief) {
    const merged=[...state.aiUsedTopics,...aiTopicsFromBrief(brief)];
    state.aiUsedTopics=[...new Set(merged)].slice(-9);
  }

  async function requestServerAi(question="",requestStyle="relevant") {
    if(!client||!state.nextGame?.id||!state.focusTeam?.id) return {used:false,reason:"missing_context"};
    if(!canAccessTeam(state.focusTeam.id)) return {used:false,reason:"access_not_approved"};
    const {data:{session}}=await client.auth.getSession();
    if(!session?.access_token) return {used:false,reason:"not_authenticated"};

    const body={
      game_id:state.nextGame.id,
      team_id:state.focusTeam.id,
      question:String(question||"").trim().slice(0,500),
      mode:aiMode(),
      request_style:requestStyle
    };
    if(requestStyle==="fresh"){
      body.avoid_topics=state.aiUsedTopics.slice(-9);
    }

    const {data,error}=await client.functions.invoke("commentator-ai",{body});

    if(error){
      const message=String(error.message||error);
      return {used:false,reason:message};
    }
    if(!data?.ok||!data?.brief){
      return {used:false,reason:data?.error||"invalid_response"};
    }
    return {used:true,brief:data.brief,model:data.model||"gpt-6-luna"};
  }

  function aiSourcesHtml(point) {
    const labels={
      game:"Matchöversikt",standings:"Tabell",form_last_5:"Senaste fem matcherna",h2h:"Inbördes möten",
      special_teams:"Special teams",top_skaters:"Spelarstatistik",goalies:"Målvaktsstatistik",
      current_match_stats:"Aktuell matchstatistik",current_events:"Matchhändelser",
      editorial_notes:"Egna anteckningar",verified_stats:"Matchunderlag",
      player_registrations:"Swehockey · truppregistrering",player_background:"Klubbens spelarbakgrund",personal_player_history:"Egen spelarhistorik"
    };
    const fields={
      title:"Rubrik",body:"Anteckning",tags:"Taggar",updated_at:"Uppdaterad",observation:"Observation",detail:"Underlag",
      player_name:"Spelare",season:"Säsong",club:"Klubb",league:"Serie",headline:"Rubrik",details:"Bakgrund",source_url:"Källänk",source_label:"Källa",record_type:"Typ av underlag",published_on:"Publicerad",checked_on:"Kontrollerad",
      rank:"Placering",games_played:"Matcher",wins:"Vinster",ties:"Oavgjorda",losses:"Förluster",
      goals_for:"Gjorda mål",goals_against:"Insläppta mål",goal_diff:"Målskillnad",points:"Poäng",
      source_name:"Spelare",jersey_number:"Nummer",position:"Position",goals:"Mål",assists:"Assist",
      shots:"Skott",saves:"Räddningar",save_pct:"Räddningsprocent",gaa:"Insläppta per match",shutouts:"Nollor",
      pp_pct:"Powerplay %",pk_pct:"Boxplay %",pp_goals:"Powerplaymål",pp_opportunities:"Powerplaytillfällen",
      pk_opportunities:"Boxplaytillfällen",pk_goals_against:"Insläppta i boxplay",pim:"Utvisningsminuter",
      date:"Datum",scheduled_start:"Matchstart",opponent:"Motståndare",gf:"Gjorda mål",ga:"Insläppta mål",
      home:"Hemma",away:"Borta",score:"Resultat",venue:"Arena",status:"Status",period:"Period",clock:"Klocka",
      clock_display:"Klocka",event_type:"Händelse",description:"Beskrivning",strength:"Spelform",
      home_score:"Hemmalagets mål",away_score:"Bortalagets mål",team:"Lag",pinned:"Pinnad",scope_type:"Koppling"
    };
    const valueText=(key,value)=>{
      if(typeof value==="boolean") return value?"Ja":"Nej";
      if(["date","updated_at","scheduled_start"].includes(key)&&!Number.isNaN(Date.parse(value))){
        return new Date(value).toLocaleString("sv-SE",{dateStyle:"short",timeStyle:"short"});
      }
      if(key==="scope_type") return ({match:"Match",team:"Lag",player:"Spelare",general:"Allmänt"})[value]||value;
      return Array.isArray(value)?value.join(", "):typeof value==="object"?JSON.stringify(value):String(value);
    };
    const evidence=(record)=>Object.entries(record||{}).filter(([key,value])=>
      value!==null&&value!==undefined&&value!==""&&!/(^id$|_id$)/.test(key)
    ).map(([key,value])=>'<div><dt>'+esc(fields[key]||key.replace(/_/g," "))+'</dt><dd>'+
      (key==="source_url"&&safeHistoryUrl(value)?'<a href="'+esc(safeHistoryUrl(value))+'" target="_blank" rel="noopener noreferrer">Öppna originalkällan</a>':esc(valueText(key,value)))+'</dd></div>').join("");
    const sources=Array.isArray(point.sources)?point.sources.slice(0,5):[];
    if(sources.length){
      return '<details class="ai-sources"><summary>VISA KÄLLA'+(sources.length>1?' · '+sources.length:'')+'</summary>'+
        sources.map((source)=>'<section><strong>'+esc(source.label||labels[source.category]||"Underlag")+'</strong>'+
          (["editorial_notes","personal_player_history"].includes(source.category)?'<p>Egen uppgift · kontrollera mot originalkällan.</p>':source.category==="player_registrations"?'<p>Truppregistrering · bevisar inte spelade matcher eller övergångsdatum.</p>':'')+
          '<dl>'+evidence(source.record)+'</dl></section>').join("")+'</details>';
    }
    const refs=Array.isArray(point.source_refs)?point.source_refs:[];
    return refs.length?'<small>Källkategori: '+esc(refs.map((ref)=>labels[ref]||ref).join(" · "))+'</small>':"";
  }

  function aiPointKey(point) {
    return String(point?.label||"").trim().toLocaleLowerCase("sv-SE")+"|"+
      String(point?.text||"").replace(/\s+/g," ").trim().toLocaleLowerCase("sv-SE");
  }

  function aiWorkflowState() {
    const key=noteStorageKey()+":broadcast:"+league.accessKey+":"+(state.nextGame?.id||state.focusTeam?.id||"general");
    if(state.aiWorkflow?.key!==key){
      let entries=[];
      try{
        const stored=JSON.parse(localStorage.getItem(key)||"[]");
        if(Array.isArray(stored)) entries=stored.filter((entry)=>
          entry&&typeof entry.key==="string"&&typeof entry.point?.text==="string"&&
          entry.key===aiPointKey(entry.point)&&(entry.used||entry.paused||entry.pinned)
        ).slice(-100).map((entry)=>({...entry,used:Boolean(entry.used),paused:Boolean(entry.paused),pinned:Boolean(entry.pinned)}));
      }catch{}
      state.aiWorkflow={key,entries,error:""};
    }
    return state.aiWorkflow;
  }

  function toggleAiPointState(point,action) {
    if(!point||!["used","paused","pinned"].includes(action)) return;
    const workflow=aiWorkflowState(),key=aiPointKey(point);
    let entry=workflow.entries.find((entry)=>entry.key===key);
    if(!entry){
      if(workflow.entries.length>=100){
        workflow.error="Listan är full. Ta bort en markering eller en sparad pauspunkt först.";
        return;
      }
      entry={key,point:JSON.parse(JSON.stringify(point)),used:false,paused:false};
      workflow.entries.push(entry);
    }
    entry[action]=!entry[action];
    if((action==="paused"||action==="pinned")&&entry[action]) entry.point=JSON.parse(JSON.stringify(point));
    workflow.entries=workflow.entries.filter((entry)=>entry.used||entry.paused||entry.pinned);
    workflow.error="";
    try{ localStorage.setItem(workflow.key,JSON.stringify(workflow.entries)); }
    catch{ workflow.error="Markeringen fungerar nu men kunde inte sparas i webbläsaren."; }
  }

  function aiPointHtml(point,index,location="brief") {
    const usage=aiWorkflowState().entries.find((entry)=>entry.key===aiPointKey(point));
    return '<article class="ai-point '+(usage?.used?'ai-point-used':'')+'">'+
      '<b>'+String(index+1).padStart(2,"0")+'</b><div><span>'+esc(point.label||"PRATPUNKT")+'</span>'+
      '<strong>'+playerTextMarkup(point.text||"")+'</strong><p>'+esc(point.why_now||"")+'</p>'+
      aiSourcesHtml(point)+
      '<div class="ai-point-actions">'+
        '<button type="button" data-ai-action="used" data-ai-location="'+location+'" data-ai-index="'+index+'" aria-pressed="'+Boolean(usage?.used)+'">'+
          (usage?.used?'ANVÄND · ÅNGRA':'MARKERA ANVÄND')+'</button>'+
        '<button type="button" data-ai-action="paused" data-ai-location="'+location+'" data-ai-index="'+index+'" aria-pressed="'+Boolean(usage?.paused)+'">'+
          (usage?.paused?'TA BORT FRÅN PAUS':'SPARA TILL PAUS')+'</button>'+
        '<button type="button" data-ai-action="pinned" data-ai-location="'+location+'" data-ai-index="'+index+'" aria-pressed="'+Boolean(usage?.pinned)+'">'+
          (usage?.pinned?'LÖSGÖR FAKTA':'FÄST FAKTA')+'</button>'+
      '</div></div></article>';
  }

  function aiPauseHtml() {
    const workflow=aiWorkflowState();
    const paused=workflow.entries.filter((entry)=>entry.paused);
    return '<section class="ai-pause"><h3>SPARAT TILL PAUS · '+paused.length+'</h3>'+
      '<p>Personligt för den här matchen. Sparas i den här webbläsaren och ligger kvar när du tar fram nya vinklar.</p>'+
      (workflow.error?'<p role="status">'+esc(workflow.error)+'</p>':'')+
      (paused.length?'<div class="ai-points">'+paused.map((entry,index)=>aiPointHtml(entry.point,index,"pause")).join("")+'</div>':
        '<div class="notes-empty"><span>Välj SPARA TILL PAUS på en pratpunkt för att lägga den här.</span></div>')+'</section>';
  }

  function aiBriefHtml(brief,source) {
    if(!brief?.talking_points?.length){
      return '<div class="notes-empty"><strong>Inga talking points ännu.</strong><span>Matchkontexten är för tunn.</span></div>';
    }
    const sourceLabel=source==="server"?"OPENAI · GPT-6 LUNA":"VERIFIERAD FALLBACK";
    return '<div class="ai-result-head"><span>'+esc(sourceLabel)+'</span><strong>'+esc(brief.headline||"Talking points")+'</strong></div>' +
      '<div class="ai-points">'+brief.talking_points.slice(0,3).map((point,index)=>aiPointHtml(point,index)).join("")+'</div>' +
      (brief.caution?'<div class="ai-caution">'+esc(brief.caution)+'</div>':"");
  }

  function renderAi() {
    const contextKey=aiWorkflowState().key;
    if(state.aiBriefContext!==contextKey){
      state.aiBriefContext=contextKey;
      state.aiBrief=null;state.aiBriefSource="local";state.aiBusy=false;state.aiError="";state.aiUsedTopics=[];
      state.aiRequestId=(state.aiRequestId||0)+1;
    }
    const brief=state.aiBrief||localAiBrief("");
    state.aiDisplayedBrief=brief;
    const serverReady=state.aiBriefSource==="server";
    const relevantNoteCount=currentEditorialNotes().length;
    const statusText=serverReady
      ? "Svar från servermodellen, byggt på officiell matchdata och relevanta redaktionella NOTES."
      : !state.authUser
        ? "Fallbacken fungerar direkt. Server-AI kräver inloggning, godkänd behörighet och OPENAI_API_KEY."
        : !state.access?.active
          ? "Kontot är inloggat men inte godkänt för server-AI. Fallbacken fungerar fortfarande."
          : "Server-AI är konfigurerad. Om ett anrop misslyckas visas verifierad fallback automatiskt.";

    return '<div class="ai-trust-strip"><span>DATA + NOTES</span><strong>AI:n använder officiell matchdata och '+esc(relevantNoteCount)+' relevanta NOTES för aktuell matchkontext. NOTES behandlas som redaktionellt underlag, inte som officiell statistik.</strong></div>' +
      '<div class="ai-status '+(serverReady?"ready":"fallback")+'"><span>'+(serverReady?"SERVER-AI · AKTIV":"FALLBACK · VISAS NU")+'</span><strong>'+esc(statusText)+'</strong></div>' +
      '<form class="ai-form" id="aiForm">' +
        '<label><span>FRÅGA / VINKEL</span><textarea id="aiQuestion" rows="2" maxlength="500" placeholder="T.ex. Vad är mest relevant att säga om lagets powerplay just nu?"></textarea></label>' +
        '<div class="ai-form-actions">' +
          '<button type="button" id="aiReset" '+(state.aiBusy?"disabled":"")+'>MEST RELEVANT NU</button>' +
          '<button type="button" id="aiFresh" class="fresh" '+(state.aiBusy?"disabled":"")+'>NYA VINKLAR</button>' +
          '<button type="submit" class="primary" '+(state.aiBusy?"disabled":"")+'>'+(state.aiBusy?"JOBBAR…":"GENERERA TALKING POINTS")+'</button>' +
        '</div>' +
      '</form>' +
      (state.aiError?'<div class="ai-error">'+esc(state.aiError)+'</div>':"") +
      '<div class="ai-output">'+aiBriefHtml(brief,state.aiBriefSource)+'</div>'+
      aiPauseHtml()+'<section class="ai-print-tools"><h3>Pratpunkter på papper</h3><p>Generera ett färskt A4-blad med upp till sex pratpunkter, underlag och egna noteringar. Förhandsvisa före utskrift.</p><button type="button" id="generateAiPrint" class="ai-print-action">Generera utskriftsblad</button><div id="aiPrintPreviewContainer" role="status" aria-live="polite"></div></section>';
  }

  function bindAiUi() {
    document.getElementById('generateAiPrint')?.addEventListener('click',generateAiPrintPreview);
    drawerBody.querySelectorAll("[data-ai-action]").forEach((button)=>button.addEventListener("click",()=>{
      const index=Number(button.dataset.aiIndex);
      const point=button.dataset.aiLocation==="pause"
        ? aiWorkflowState().entries.filter((entry)=>entry.paused)[index]?.point
        : state.aiDisplayedBrief?.talking_points?.[index];
      const question=document.getElementById("aiQuestion")?.value||"";
      toggleAiPointState(point,button.dataset.aiAction);
      renderFacts();
      renderDrawer("ai");
      const input=document.getElementById("aiQuestion");
      if(input) input.value=question;
    }));
    const form=document.getElementById("aiForm");
    if(!form) return;

    async function runAi(question="",requestStyle="relevant") {
      if(state.aiBusy) return;
      const contextKey=aiWorkflowState().key;
      const requestId=state.aiRequestId=(state.aiRequestId||0)+1;
      state.aiBusy=true;
      state.aiError="";
      state.aiBrief=localAiBrief(question);
      state.aiBriefSource="local";
      renderDrawer("ai");

      let result;
      try{ result=await requestServerAi(question,requestStyle); }
      catch{ result={used:false,reason:"request_failed"}; }
      if(state.aiRequestId!==requestId||aiWorkflowState().key!==contextKey) return;
      state.aiBusy=false;
      if(result.used){
        state.aiBrief=result.brief;
        state.aiBriefSource="server";
        state.aiError="";
        rememberAiTopics(result.brief);
      }else if(result.reason==="not_authenticated"){
        state.aiError="Server-AI kräver inloggning. Fallbacken ovan använder cockpit-data och relevanta lokala NOTES.";
      }else if(result.reason==="access_not_approved"){
        state.aiError="Kontot är inte godkänt för server-AI ännu. Den verifierade fallbacken används.";
      }else if(String(result.reason||"").includes("ai_not_configured")){
        state.aiError="OPENAI_API_KEY är inte konfigurerad på servern ännu. Fallbacken används tills dess.";
      }else if(result.reason&&result.reason!=="missing_context"){
        state.aiError="Server-AI fick inget användbart svar just nu. Verifierad fallback visas i stället.";
      }
      renderDrawer("ai");
    }

    document.getElementById("aiReset")?.addEventListener("click",()=>{
      runAi("","relevant");
    });

    document.getElementById("aiFresh")?.addEventListener("click",()=>{
      runAi("","fresh");
    });

    form.addEventListener("submit",(event)=>{
      event.preventDefault();
      const question=String(document.getElementById("aiQuestion")?.value||"").trim();
      runAi(question,question?"question":"relevant");
    });
  }

  function renderRoster() {
    const groups = [
      ["MÅLVAKTER", (p) => p.position === "GK"],
      ["BACKAR", (p) => p.position === "LD" || p.position === "RD"],
      ["FORWARDS", (p) => !["GK", "LD", "RD"].includes(p.position)]
    ];
    return groups.map(([title, test]) => {
      const items = state.roster.filter(test);
      if (!items.length) return "";
      return '<section class="roster-section"><h3 class="roster-section-title">' + title + '</h3><div class="roster-list">' +
        items.map((item) => {
          const p = item.player;
          const age = ageOn(p?.birth_date, state.nextGame?.scheduled_start);
          const meta = [
            item.position,
            age != null ? age + " år" : null,
            p?.shoots_catches ? p.shoots_catches + "-fattad" : null,
            p?.height_cm ? p.height_cm + " cm" : null,
            p?.weight_kg ? p.weight_kg + " kg" : null
          ].filter(Boolean).join(" · ");
          return '<div class="roster-player">' +
            '<b>' + esc(item.jersey_number ?? "–") + '</b>' +
            '<div><strong>' + esc(p?.display_name || item.source_name || "Okänd spelare") + '</strong>' +
            '<small>' + esc(meta) + (p?.youth_club ? ' · ' + esc(p.youth_club) : '') + '</small></div>' +
            '<em>' + esc(item.position || "") + '</em>' +
          '</div>';
        }).join("") +
      '</div></section>';
    }).join("");
  }

  function humanSourceName(sourceName) {
    const value = String(sourceName || "").replace(/\*+/g, "");
    const comma = value.indexOf(",");
    if (comma < 0) return value;
    return value.slice(comma + 1).trim() + " " + value.slice(0, comma).trim();
  }

  function cleanLineupSourceName(sourceName) {
    return String(sourceName || "").replace(/\s*\((RD|LD|RW|LW|CE|GK)\)\s*$/i, "").trim();
  }


  let lineupChanges=[];
  let lineupChangedAt=null;
  function acceptLineup(next,initial=false){
    if(!next)return;
    if(initial||state.nextLineup?.game.id!==next.game.id){lineupChanges=[];lineupChangedAt=null;}
    else {
      const changes=window.CockpitLineupChanges.compare(state.nextLineup,next);
      if(changes.length){lineupChanges=changes;lineupChangedAt=new Date().toISOString();}
    }
    state.nextLineup=next;
    renderLineupNotice();
  }
  function renderLineupNotice(){
    let notice=document.getElementById('lineupChangeNotice');
    if(!notice){
      notice=document.createElement('button');notice.id='lineupChangeNotice';notice.type='button';
      notice.setAttribute('aria-live','polite');
      notice.onclick=()=>{document.querySelectorAll('.deck-key').forEach(item=>item.classList.toggle('active',item.dataset.panel==='lines'));renderDrawer('lines');};
      document.querySelector('.topbar')?.after(notice);
    }
    notice.hidden=!lineupChanges.length;
    if(lineupChanges.length){
      const names=[...new Set(lineupChanges.map(change=>getTeamName(change.row.team_id)))];
      notice.textContent='⚠ Lineup ändrad – '+names.join(' / ')+' · '+lineupUpdateTime(lineupChangedAt)+' · Visa ändringar i KEDJOR';
    }
  }
  function lineupChangesMarkup(){
    if(!lineupChanges.length)return '';
    return '<article class="drawer-card lineup-change-details"><strong>Lineup ändrad · '+esc(lineupUpdateTime(lineupChangedAt))+'</strong><span>Upptäckt vid senaste kontrollen. Före → Nu:</span>'+lineupChanges.map(change=>'<div><b>'+ (change.kind==='before'?'Före: ':'Nu: ')+esc(getTeamName(change.row.team_id))+'</b> · #'+esc(change.row.jersey_number??'–')+' '+esc(cleanLineupSourceName(change.row.source_name))+' · '+esc(change.row.position??'–')+' · Kedja '+esc(change.row.line_number??'–')+(change.row.goalie_role?' · '+esc(change.row.goalie_role):'')+(change.row.is_extra?' · Extra':'')+'</div>').join('')+'</article>';
  }

  async function loadLineup(game) {
    if (!game?.id) return null;
    const { data: revision, error: revisionError } = await client.from("game_lineup_revisions")
      .select("id,game_id,fetched_at,source_updated_at,status,source_url")
      .eq("game_id", game.id)
      .eq("is_current", true)
      .order("fetched_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (revisionError) throw revisionError;
    if (!revision) return null;

    const { data: players, error: playersError } = await client.from("game_lineup_players")
      .select("team_id,player_id,source_name,jersey_number,position,line_number,goalie_role,is_extra")
      .eq("lineup_revision_id", revision.id)
      .order("line_number", { ascending: true, nullsFirst: true })
      .order("jersey_number", { ascending: true });
    if (playersError) throw playersError;

    return { game, revision, players: players || [] };
  }

  function lineupPublicationNames() {
    const ids=new Set((state.nextLineup?.players||[]).map(row=>row.team_id));
    const teams=[state.focusTeam,state.opponent].filter(Boolean);
    return {
      published:teams.filter(team=>ids.has(team.id)).map(team=>getTeamName(team.id)).join(' och '),
      waiting:teams.filter(team=>!ids.has(team.id)).map(team=>getTeamName(team.id)).join(' och ')
    };
  }
  function officialLineupState() {
    const players=state.nextLineup?.players||[];
    const teamIds=new Set(players.map((row)=>row.team_id).filter(Boolean));
    const focusReady=Boolean(state.focusTeam?.id&&teamIds.has(state.focusTeam.id));
    const opponentReady=Boolean(state.opponent?.id&&teamIds.has(state.opponent.id));
    const count=Number(focusReady)+Number(opponentReady);
    return {
      count,
      ready:count===2,
      partial:count===1,
      updatedAt:state.nextLineup?.revision?.source_updated_at || state.nextLineup?.revision?.fetched_at || null
    };
  }

  function lineupUpdateTime(iso) {
    if(!iso) return "";
    const date=new Date(iso);
    if(Number.isNaN(date.getTime())) return "";
    return new Intl.DateTimeFormat("sv-SE",{
      hour:"2-digit",
      minute:"2-digit",
      timeZone:"Europe/Stockholm"
    }).format(date);
  }

  let personalLineups=new Map(),personalLineupGame=null,personalLineupOwner=null;
  async function loadPersonalLineups(){
    personalLineups=new Map();personalLineupGame=state.nextGame?.id;personalLineupOwner=state.authUser?.id;
    if(!personalLineupGame||!personalLineupOwner)return;
    const gameId=personalLineupGame,ownerId=personalLineupOwner;
    const {data,error}=await client.from('commentator_lineup_overrides').select('team_id,players').eq('game_id',gameId).eq('owner_id',ownerId);
    if(error){console.error('Personal lineup load failed',error);return;}
    if(state.nextGame?.id===gameId&&state.authUser?.id===ownerId)personalLineups=new Map((data||[]).map(row=>[row.team_id,row.players]));
  }
  function editPersonalLineup(teamId){
    const gameId=state.nextGame?.id,ownerId=state.authUser?.id;
    if(!gameId||!ownerId||!canAccessTeam(state.selectedTeam.id))return;
    let draft=(lineupContextForTeam(teamId)?.players||[]).filter(row=>row.team_id===teamId).map(row=>({...row}));
    const positions=['GK','LW','CE','RW','LD','RD'];
    function paint(){
      drawerBody.innerHTML='<section id="personalLineupEditor" class="drawer-card"><h3>Redigera '+esc(getTeamName(teamId))+'</h3><p>Egen lineup för denna match och ditt konto. Swehockeys synk ändrar inte dina sparade val.</p><div class="lineup-edit-table">'+draft.map((row,i)=>'<div class="lineup-edit-row" data-row="'+i+'"><label>Namn<input data-field="source_name" maxlength="100" value="'+esc(row.source_name||'')+'"></label><label>Nummer<input data-field="jersey_number" type="number" min="0" max="999" value="'+esc(row.jersey_number??'')+'"></label><label>Position<select data-field="position">'+positions.map(pos=>'<option value="'+pos+'"'+(row.position===pos?' selected':'')+'>'+ (pos==='GK'?'G':pos==='CE'?'C':pos)+'</option>').join('')+'</select></label><label>Kedja<select data-field="line_number">'+['','1','2','3','4'].map(line=>'<option value="'+line+'"'+(String(row.line_number??'')===line?' selected':'')+'>'+(line||'Extra / målvakt')+'</option>').join('')+'</select></label><label>Målvaktsroll<select data-field="goalie_role">'+[['','Ej vald'],['starter','Startmålvakt'],['reserve','Reserv']].map(([value,label])=>'<option value="'+value+'"'+(row.goalie_role===value?' selected':'')+'>'+label+'</option>').join('')+'</select></label><button type="button" data-remove="'+i+'">Ta bort</button></div>').join('')+'</div><div class="lineup-edit-actions"><button id="lineupAdd">Lägg till spelare</button><button id="lineupSave">Spara lineup</button><button id="lineupReset">Återgå till Swehockey</button><button id="lineupCancel">Avbryt</button></div><p id="lineupEditStatus" role="status"></p></section>';
      drawerBody.querySelectorAll('[data-field]').forEach(input=>input.onchange=()=>{const row=draft[Number(input.closest('[data-row]').dataset.row)];row[input.dataset.field]=input.value; if(input.dataset.field==='source_name')row.player_id=null;});
      drawerBody.querySelectorAll('[data-remove]').forEach(button=>button.onclick=()=>{draft.splice(Number(button.dataset.remove),1);paint();});
      document.getElementById('lineupAdd').onclick=()=>{draft.push({team_id:teamId,source_name:'',jersey_number:null,position:'LW',line_number:1,goalie_role:null});paint();};
      document.getElementById('lineupCancel').onclick=()=>renderDrawer('lines');
      async function persist(reset){
        const status=document.getElementById('lineupEditStatus');
        const players=draft.map(row=>({...row,team_id:teamId,source_name:String(row.source_name||'').trim(),jersey_number:row.jersey_number==null||row.jersey_number===''?null:Number(row.jersey_number),line_number:row.position==='GK'?null:row.line_number==null||row.line_number===''?null:Number(row.line_number),goalie_role:row.position==='GK'?row.goalie_role||null:null,is_extra:row.position!=='GK'&&!row.line_number}));
        if(!reset&&(players.some(row=>!row.source_name||row.jersey_number!==null&&(!Number.isInteger(row.jersey_number)||row.jersey_number<0||row.jersey_number>999))||players.filter(row=>row.goalie_role==='starter').length>1)){status.textContent='Fyll i namn och giltiga nummer. Välj högst en startmålvakt.';return;}
        const slots=players.filter(row=>row.position!=='GK'&&row.line_number).map(row=>row.line_number+':'+row.position);
        if(!reset&&new Set(slots).size!==slots.length){status.textContent='Två spelare har samma position i samma kedja. Ändra kedja eller position, eller välj Extra.';return;}
        if(state.nextGame?.id!==gameId||state.authUser?.id!==ownerId){status.textContent='Match eller konto har ändrats. Öppna editorn igen.';return;}
        const buttons=[...drawerBody.querySelectorAll('button')];buttons.forEach(button=>button.disabled=true);status.textContent='Sparar…';
        const result=reset?await client.from('commentator_lineup_overrides').delete().eq('owner_id',ownerId).eq('game_id',gameId).eq('team_id',teamId):await client.from('commentator_lineup_overrides').upsert({owner_id:ownerId,game_id:gameId,team_id:teamId,players,updated_at:new Date().toISOString()});
        if(result.error){status.textContent='Kunde inte spara. Dina ändringar finns kvar här; försök igen.';buttons.forEach(button=>button.disabled=false);return;}
        if(reset)personalLineups.delete(teamId);else personalLineups.set(teamId,players);
        personalLineupOwner=ownerId;personalLineupGame=gameId;renderDrawer('lines');
      }
      document.getElementById('lineupSave').onclick=()=>persist(false);
      document.getElementById('lineupReset').onclick=()=>persist(true);
    }
    paint();
  }
  function lineupContextForTeam(teamId) {
    const manual=personalLineups.get(teamId);
    if(manual&&personalLineupGame===state.nextGame?.id&&personalLineupOwner===state.authUser?.id) return {players:manual,mode:'manual',game:state.nextGame};
    const official = state.nextLineup?.players?.some((row) => row.team_id === teamId);
    if (official) {
      return { ...state.nextLineup, mode: "official" };
    }
    const fallback = state.fallbackLineups.get(teamId) || null;
    return fallback ? { ...fallback, mode: "previous" } : null;
  }

  function lineupIndividualStats(row){
    const candidates=state.seasonPlayerStats.filter(item=>item.team_id===row.team_id&&(row.player_id&&item.player_id?row.player_id===item.player_id:sourceNameKey(humanSourceName(cleanLineupSourceName(row.source_name)))===sourceNameKey(humanSourceName(cleanLineupSourceName(item.source_name)))));
    const stats=candidates.length===1?candidates[0]:null;
    return '<small class="lineup-individual-stats">SÄSONG · '+(stats?esc(stats.games_played??'–')+' matcher · '+esc(stats.goals??'–')+' mål · '+esc(stats.assists??'–')+' assist · '+esc(stats.points??'–')+' poäng':'Statistik saknas')+'</small>';
  }
  function lineupSlot(row, position) {
    if (!row) {
      return '<div class="lineup-slot empty"><span>' + esc(position) + '</span><strong>–</strong></div>';
    }
    const changed=lineupChanges.some(change=>change.kind==='after'&&window.CockpitLineupChanges.key(change.row)===window.CockpitLineupChanges.key(row));
    return '<div class="lineup-slot'+(changed?' lineup-slot-changed':'')+'">' +
      '<span>' + esc(position) + '</span>' +
      '<b>' + esc(row.jersey_number ?? "–") + '</b>' +
      '<strong>' + playerCardLink(row) + '</strong>' +lineupIndividualStats(row)+
    '</div>';
  }

  function lineupSeasonTotals(players,teamId){
    const stats=state.seasonPlayerStats.filter(row=>row.team_id===teamId);
    const seen=new Set();let goals=0,points=0,matched=0;
    for(const player of players){
      const name=sourceNameKey(humanSourceName(cleanLineupSourceName(player.source_name)));
      const key=player.player_id||name;
      if(seen.has(key))continue;seen.add(key);
      const candidates=stats.filter(row=>player.player_id&&row.player_id?player.player_id===row.player_id:sourceNameKey(humanSourceName(cleanLineupSourceName(row.source_name)))===name);
      if(candidates.length!==1)continue;
      const row=candidates[0];
      if(row.goals==null||row.points==null)continue;
      goals+=Number(row.goals);points+=Number(row.points);matched++;
    }
    return {goals,points,matched,total:seen.size};
  }
  function lineupSeasonTotalsHtml(players,teamId){
    const totals=lineupSeasonTotals(players,teamId);
    return '<div class="lineup-season-totals"><span>SÄSONG · FEMMANS SPELARE</span><strong>'+ (totals.matched ? totals.goals+' mål · '+totals.points+' poäng' : 'Statistik saknas') +'</strong>'+(totals.matched<totals.total?'<small>Underlag för '+totals.matched+'/'+totals.total+' spelare · ofullständig summa</small>':'')+'</div>';
  }
  function renderLineupTeam(teamId) {
    const ctx = lineupContextForTeam(teamId);
    const teamName = getTeamName(teamId);

    if (!ctx) {
      return '<section class="lineup-team">' +
        '<div class="lineup-team-head"><div><span>INGEN LINEUP</span><h3>' + esc(teamName) + '</h3></div></div>' +
        '<div class="drawer-card"><strong>Uppställning saknas</strong><span>Ingen tidigare lineup är importerad för laget ännu.</span><button data-edit-lineup="'+esc(teamId)+'">LÄGG TILL SPELARE / SKAPA LINEUP</button></div>' +
      '</section>';
    }

    const rows = ctx.players.filter((row) => row.team_id === teamId);
    const goalies = rows
      .filter((row) => row.position === "GK")
      .sort((a, b) => Number(b.goalie_role === "starter")-Number(a.goalie_role === "starter") || String(a.goalie_role || "").localeCompare(String(b.goalie_role || "")));
    const extras = rows.filter((row) => row.line_number == null && row.position !== "GK");
    const statusLabel = ctx.mode === 'manual' ? 'EGEN LINEUP · SPARAD I MOLNET' : ctx.mode === "official" ? "OFFICIELL LINEUP ✓" : "SENAST ANVÄNDA";
    const meta = ctx.mode !== "previous"
      ? swedishDate(state.nextGame.scheduled_start)
      : "Från " + swedishDate(ctx.game.scheduled_start);

    const lineHtml = [1,2,3,4].map((lineNumber) => {
      const line = rows.filter((row) => Number(row.line_number) === lineNumber);
      const byPos = new Map(line.filter((row) => row.position).map((row) => [row.position, row]));
      if (!line.length) return "";
      return '<article class="lineup-line">' +
        '<div class="lineup-line-head"><strong>' + lineNumber + ':A</strong><span>' + esc(teamName) + '</span></div>' +
        lineupSeasonTotalsHtml([...byPos.values()],teamId)+
        '<div class="lineup-forwards">' +
          lineupSlot(byPos.get("LW"), "LW") +
          lineupSlot(byPos.get("CE"), "C") +
          lineupSlot(byPos.get("RW"), "RW") +
        '</div>' +
        '<div class="lineup-defense">' +
          lineupSlot(byPos.get("LD"), "LD") +
          lineupSlot(byPos.get("RD"), "RD") +
        '</div>' +
      '</article>';
    }).join("");

    const goaliesHtml = '<div class="lineup-goalies">' +
      goalies.map((row, i) =>
        '<div class="'+(ctx.mode !== "previous" && row.goalie_role === "starter" ? 'lineup-starter' : '')+'"><span>' + (ctx.mode !== "previous" && row.goalie_role === "starter" ? "STARTMÅLVAKT" : ctx.mode !== "previous" && goalies.some(goalie=>goalie.goalie_role === "starter") ? "RESERV" : ctx.mode !== "previous" ? "MÅLVAKT" : i === 0 ? "G1 · SENASTE" : "G2 · SENASTE") + '</span><b>' + esc(row.jersey_number ?? "–") + '</b><strong>' +
        playerCardLink(row) + '</strong></div>'
      ).join("") +
    '</div>';

    const extrasHtml = extras.length
      ? '<div class="lineup-extras"><span>EXTRA</span>' + extras.map((row) =>
          '<strong>#' + esc(row.jersey_number ?? "–") + ' ' + playerCardLink(row) + '</strong>'
        ).join("") + '</div>'
      : "";

    return '<section class="lineup-team">' +
      '<div class="lineup-team-head"><div><span class="' + (ctx.mode === "official" ? "official" : "") + '">' + statusLabel + '</span><h3>' + esc(teamName) + '</h3></div><small>' + esc(meta) + '</small></div>' +
      '<button type="button" data-edit-lineup="'+esc(teamId)+'">REDIGERA LINEUP / LÄGG TILL SPELARE</button>'+goaliesHtml +
      '<div class="lineup-lines">' + lineHtml + '</div>' +
      extrasHtml +
    '</section>';
  }

  function lineupPrintTeam(teamId) {
    const ctx=lineupContextForTeam(teamId);
    const rows=(ctx?.players||[]).filter(row=>row.team_id===teamId);
    const name=row=>esc(humanSourceName(cleanLineupSourceName(row.source_name||'')));
    const player=(row,pos)=>'<div class="player"><small>'+esc(pos)+'</small><b>'+esc(row?.jersey_number??'–')+'</b><span>'+(row?name(row):'–')+'</span></div>';
    const status=!ctx?'UPPSTÄLLNING SAKNAS':ctx.mode==='manual'?'EGEN UPPSTÄLLNING':ctx.mode==='official'?'OFFICIELL UPPSTÄLLNING':'PRELIMINÄR · SENAST KÄNDA';
    const sourceDate=ctx?.mode==='previous'&&ctx.game?.scheduled_start?' · Från '+swedishDate(ctx.game.scheduled_start):'';
    const goalies=rows.filter(row=>row.position==='GK').sort((a,b)=>Number(b.goalie_role==='starter')-Number(a.goalie_role==='starter'));
    return '<section class="team"><h2>'+esc(getTeamName(teamId))+'</h2><p class="status">'+status+esc(sourceDate)+'</p>'+
      '<div class="goalies">'+goalies.map(row=>player(row,ctx.mode!=='previous'&&row.goalie_role==='starter'?'Startmålvakt':ctx.mode!=='previous'&&row.goalie_role==='reserve'?'Reserv':'Målvakt')).join('')+'</div>'+
      [1,2,3,4].map(n=>{
        const line=rows.filter(row=>Number(row.line_number)===n&&row.position!=='GK');
        if(!line.length)return '';
        const at=pos=>line.find(row=>row.position===pos||(pos==='CE'&&row.position==='C'));
        return '<article class="line"><h3>Kedja '+n+'</h3><div class="forwards">'+player(at('LW'),'LW')+player(at('CE'),'C')+player(at('RW'),'RW')+'</div><div class="defense">'+player(at('LD'),'LD')+player(at('RD'),'RD')+'</div></article>';
      }).join('')+
      (rows.some(row=>row.position!=='GK'&&!row.line_number)?'<div class="extras"><h3>Extra</h3>'+rows.filter(row=>row.position!=='GK'&&!row.line_number).map(row=>player(row,row.position==='CE'?'C':row.position||'Extra')).join('')+'</div>':'')+
      (!rows.length?'<p>Uppställning saknas.</p>':'')+'<div class="notes"><h3>Anteckningar / ändringar</h3><div></div><div></div><div></div></div></section>';
  }

  function lineupPrintDocument() {
    const game=state.nextGame||{};
    const ids=[game.home_team_id||state.focusTeam.id,game.away_team_id||state.opponent.id];
    const title=ids.map(getTeamName).join(' – ');
    const stamp=new Intl.DateTimeFormat('sv-SE',{dateStyle:'short',timeStyle:'short',timeZone:'Europe/Stockholm'}).format(new Date());
    return '<!doctype html><html lang="sv"><head><meta charset="utf-8"><title>'+esc(title)+' · Matchkedjor</title><style>'+
      '@page{size:A4 landscape;margin:9mm}*{box-sizing:border-box}body{margin:0;color:#111;background:white;font:10pt Arial,sans-serif}header{border-bottom:2px solid #111;padding-bottom:3mm;margin-bottom:4mm}h1{font-size:17pt;margin:0 0 2mm}header p{margin:0;font-size:9pt}.teams{display:grid;grid-template-columns:1fr 1fr;gap:7mm}.team{min-width:0}h2{font-size:15pt;margin:0 0 1mm}.status{font-size:8pt;margin:0 0 3mm;font-weight:bold}.line{margin:2mm 0;break-inside:avoid}h3{font-size:8pt;margin:0 0 1mm;text-transform:uppercase}.forwards,.defense,.goalies{display:grid;gap:1.5mm}.forwards{grid-template-columns:repeat(3,minmax(0,1fr))}.defense,.goalies{grid-template-columns:repeat(2,minmax(0,1fr));margin-top:1mm}.player{border:1px solid #aaa;min-height:10mm;padding:1mm;display:grid;grid-template-columns:auto 1fr;column-gap:1.5mm;align-items:center;break-inside:avoid}.player small{grid-column:1/-1;font-size:6.5pt;color:#444}.player b{font-size:17pt;line-height:1}.player span{font-size:9pt;overflow-wrap:anywhere}.notes{margin-top:3mm;break-inside:avoid}.notes div{height:5mm;border-bottom:1px solid #bbb}.extras{margin-top:2mm;display:flex;gap:1mm;flex-wrap:wrap}.extras h3{width:100%}.extras .player{flex:1;min-width:30mm}footer{margin-top:3mm;font-size:7pt;border-top:1px solid #aaa;padding-top:1mm}'+
      '</style></head><body><header><h1>'+esc(title)+'</h1><p>Matchkedjor · '+esc(game.scheduled_start?swedishDate(game.scheduled_start):'Matchtid saknas')+(game.venue_name?' · '+esc(game.venue_name):'')+'</p></header><main class="teams">'+ids.map(lineupPrintTeam).join('')+'</main><footer>Commentator Cockpit · Utskrivet '+esc(stamp)+' (svensk tid) · Ögonblicksbild – kontrollera sena ändringar.</footer></body></html>';
  }

  function printLineups() { printDocument(printCenter.documentHtml(['lines'])); }

  function printDocument(html) {
    document.getElementById('lineupPrintFrame')?.remove();
    const frame=document.createElement('iframe');
    frame.id='lineupPrintFrame';frame.title='Utskrift av matchkedjor';
    frame.style.cssText='position:fixed;left:-10000px;top:0;width:1123px;height:794px;border:0';
    frame.onload=()=>{frame.contentWindow.focus();frame.contentWindow.print();};
    frame.srcdoc=html;document.body.appendChild(frame);
  }



  const aiPrint=window.createCockpitAiPrint({esc,requestServerAi,localAiBrief,contextKey:()=>JSON.stringify([state.authUser?.id,state.nextGame?.id,state.focusTeam?.id])});
  async function generateAiPrintPreview(){
    const host=document.getElementById('aiPrintPreviewContainer');
    if(!host)return;
    const button=document.getElementById('generateAiPrint');
    if(button.disabled)return;
    button.disabled=true;host.textContent='Genererar pratpunktsblad…';
    host.scrollIntoView({behavior:'smooth',block:'start'});
    try{
      await aiPrint.prepare(true);
      if(document.getElementById('aiPrintPreviewContainer')!==host)return;
      const html=printCenter.documentHtml(['ai']);
      const print=document.createElement('button');print.type='button';print.textContent='Skriv ut / spara som PDF';print.className='ai-print-action';print.onclick=()=>printDocument(html);
      const frame=document.createElement('iframe');frame.title='Förhandsvisning av AI-pratpunktsblad';frame.className='print-package-preview';frame.srcdoc=html;
      host.replaceChildren(print,frame);
    }catch(error){if(document.getElementById('aiPrintPreviewContainer')===host)host.textContent=error.message||'Kunde inte generera bladet. Försök igen.';}
    finally{button.disabled=false;}
  }
  const printCenter=window.createCockpitPrintCenter({prepareAiPrint:force=>aiPrint.prepare(force),aiPrintHtml:()=>aiPrint.html(),state,esc,getTeamName,swedishDate,lineupPrintDocument,lineupPrintTeam,lineupContextForTeam,humanSourceName,cleanLineupSourceName,currentEditorialNotes,noteScopeLabel,printDocument,seasonLabel:league.seasonLabel});

  function renderLineups() {
    const officialTeams = state.nextLineup
      ? new Set(state.nextLineup.players.map((row) => row.team_id))
      : new Set();
    const officialReady = officialTeams.has(state.focusTeam.id) && officialTeams.has(state.opponent.id);

    const names=lineupPublicationNames();
    const intro = officialReady
      ? '<article class="drawer-card lineup-info official"><strong>Officiell lineup publicerad</strong><span>Uppställningen för nästa match hämtas direkt från '+esc(league.sourceLabel)+' och ersätter automatiskt tidigare kedjor.</span></article>'
      : '<article class="drawer-card lineup-info"><strong>'+ (names.published ? 'Officiell lineup publicerad: '+esc(names.published) : 'Officiell lineup är inte publicerad ännu') +'</strong><span>Inväntar '+esc(names.waiting)+'. Visar senaste importerade uppställningen för laget som saknar dagens lineup. Den byts ut automatiskt när lineupen publiceras.</span></article>';

    return lineupChangesMarkup() + intro +
      '<div class="lineup-team-grid">' +
        renderLineupTeam(state.focusTeam.id) +
        renderLineupTeam(state.opponent.id) +
      '</div>';
  }

  function sourceNameKey(value) {
    return humanSourceName(cleanLineupSourceName(value)).replace(/\s+/g, " ").trim().toLocaleLowerCase("sv-SE");
  }

  function uniqueSeasonStatRows(rows,roster) {
    const seen=new Set();
    return rows.map(row=>{
      const candidates=roster.filter(item=>item.team_id===row.team_id&&sourceNameKey(item.source_name)===sourceNameKey(row.source_name));
      const ids=[...new Set(candidates.map(item=>item.player_id).filter(Boolean))];
      if(ids.length!==1||(row.player_id&&row.player_id!==ids[0]))return row;
      const matches=candidates.filter(item=>item.player_id===ids[0]);
      const numbers=[...new Set(matches.map(item=>item.jersey_number).filter(number=>number!=null))];
      return {...row,player_id:ids[0],source_name:matches[0].source_name,jersey_number:numbers.length===1?numbers[0]:row.jersey_number};
    }).filter(row=>{
      // Only collapse identical statistics with an established registry identity.
      // Different totals remain separate rather than guessing or adding them.
      if(!row.player_id)return true;
      const stats=Object.keys(row).filter(key=>!['source_name','jersey_number','player_id','team_id'].includes(key)).sort().map(key=>[key,row[key]]);
      const key=JSON.stringify([row.team_id,row.player_id,stats]);
      if(seen.has(key))return false;
      seen.add(key);return true;
    });
  }

  function recentGameIdsForTeam(teamId) {
    return (teamId === state.focusTeam?.id ? state.focusForm : state.opponentForm)
      .map((game) => game.id);
  }

  function sameStatPlayer(seasonRow, gameRow) {
    if (seasonRow.player_id && gameRow.player_id) {
      return seasonRow.player_id === gameRow.player_id;
    }
    return seasonRow.team_id === gameRow.team_id &&
      sourceNameKey(seasonRow.source_name) === sourceNameKey(gameRow.source_name);
  }

  function aggregateRecentPlayer(seasonRow) {
    const allowedGames = new Set(recentGameIdsForTeam(seasonRow.team_id));
    const rows = state.recentPlayerStats.filter((row) =>
      allowedGames.has(row.game_id) && sameStatPlayer(seasonRow, row)
    );
    const goals = rows.reduce((sum, row) => sum + Number(row.goals || 0), 0);
    const assists = rows.reduce((sum, row) => sum + Number(row.assists || 0), 0);
    const points = rows.reduce((sum, row) => sum + Number(row.points || 0), 0);
    const shots = rows.reduce((sum, row) => sum + Number(row.shots || 0), 0);
    const pim = rows.reduce((sum, row) => sum + Number(row.pim || 0), 0);
    const plusMinus = rows.reduce((sum, row) => sum + Number(row.plus_minus || 0), 0);
    const faceoffWins = rows.reduce((sum, row) => sum + Number(row.faceoff_wins || 0), 0);
    const faceoffLosses = rows.reduce((sum, row) => sum + Number(row.faceoff_losses || 0), 0);
    const foTotal = faceoffWins + faceoffLosses;
    return {
      games: rows.length,
      goals,
      assists,
      points,
      shots,
      pim,
      plusMinus,
      faceoffPct: foTotal ? (faceoffWins / foTotal) * 100 : null
    };
  }

  function aggregateRecentGoalie(seasonRow) {
    const allowedGames = new Set(recentGameIdsForTeam(seasonRow.team_id));
    const rows = state.recentGoalieStats.filter((row) =>
      allowedGames.has(row.game_id) && sameStatPlayer(seasonRow, row)
    );
    const saves = rows.reduce((sum, row) => sum + Number(row.saves || 0), 0);
    const shotsAgainst = rows.reduce((sum, row) => sum + Number(row.shots_against || 0), 0);
    const goalsAgainst = rows.reduce((sum, row) => sum + Number(row.goals_against || 0), 0);
    const seconds = rows.reduce((sum, row) => sum + Number(row.minutes_played_seconds || 0), 0);
    return {
      games: rows.length,
      saves,
      shotsAgainst,
      goalsAgainst,
      seconds,
      savePct: shotsAgainst ? (saves / shotsAgainst) * 100 : null,
      gaa: seconds ? (goalsAgainst * 3600) / seconds : null
    };
  }

  function currentPlayerGameRow(seasonRow) {
    if(!gameIsLive(state.nextGame)) return null;
    return state.currentPlayerStats.find((row)=>sameStatPlayer(seasonRow,row)) || null;
  }

  function currentGoalieGameRow(seasonRow) {
    if(!gameIsLive(state.nextGame)) return null;
    return state.currentGoalieStats.find((row)=>sameStatPlayer(seasonRow,row)) || null;
  }

  function signedStat(value) {
    const n=Number(value || 0);
    return n>0 ? "+"+n : String(n);
  }

  function livePlayerDetail(row) {
    if(!row) return "";
    const fo=row.faceoff_pct==null ? "" : " · FO "+Number(row.faceoff_pct).toLocaleString("sv-SE",{maximumFractionDigits:1})+"%";
    return '<span class="live-stat-line"><b>LIVE</b> '+esc(Number(row.goals||0)+"+"+Number(row.assists||0)+" · "+Number(row.points||0)+" P · "+Number(row.shots||0)+" SOG · "+Number(row.pim||0)+" PIM · +/- "+signedStat(row.plus_minus))+esc(fo)+'</span>';
  }

  function liveGoalieDetail(row) {
    if(!row) return "";
    const sv=row.save_pct==null ? "–" : Number(row.save_pct).toLocaleString("sv-SE",{minimumFractionDigits:2,maximumFractionDigits:2})+"%";
    const gaa=row.gaa==null ? "–" : Number(row.gaa).toLocaleString("sv-SE",{minimumFractionDigits:2,maximumFractionDigits:2});
    return '<div class="goalie-live"><span>LIVE</span><strong>'+esc(Number(row.saves||0)+"/"+Number(row.shots_against||0)+" · "+sv+" · GAA "+gaa+" · "+formatClockSeconds(row.minutes_played_seconds))+'</strong></div>';
  }

  function playerSearchRows(query) {
    const clean=(value)=>String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('sv-SE').trim();
    const q=clean(query).replace(/^#\s*/,'');
    if(!q) return [];
    const teams=[state.focusTeam?.id,state.opponent?.id].filter(Boolean);
    const rows=new Map();
    for(const row of [...(state.searchRoster||[]),...state.seasonPlayerStats,...state.seasonGoalieStats,...state.currentPlayerStats,...state.currentGoalieStats]){
      if(!teams.includes(row.team_id)) continue;
      const key=row.team_id+':'+(row.player_id||clean(row.source_name));
      if(!rows.has(key)) rows.set(key,row);
    }
    return [...rows.values()].filter((row)=>/^\d+$/.test(q)
      ? row.jersey_number!=null&&Number(row.jersey_number)===Number(q)
      : q.split(/\s+/).every((word)=>clean(humanSourceName(row.source_name)).includes(word)))
      .sort((a,b)=>teams.indexOf(a.team_id)-teams.indexOf(b.team_id)||Number(a.jersey_number||0)-Number(b.jersey_number||0));
  }

  function playerTextMarkup(value,teamId){
    const text=String(value||'');
    const candidates=[...(state.searchRoster||[]),...state.seasonPlayerStats,...state.seasonGoalieStats,...state.recentPlayerStats,...state.recentGoalieStats,...state.currentPlayerStats,...state.currentGoalieStats];
    const matches=[];
    for(const row of candidates){
      if(teamId&&row.team_id!==teamId)continue;
      const name=humanSourceName(cleanLineupSourceName(row.source_name||''));
      if(name.length<5)continue;
      const start=text.toLocaleLowerCase('sv-SE').indexOf(name.toLocaleLowerCase('sv-SE'));
      if(start<0)continue;
      const before=text[start-1]||'',after=text[start+name.length]||'';
      if(/[\p{L}]/u.test(before)||/[\p{L}]/u.test(after))continue;
      const existing=matches.find(item=>item.start===start&&item.end===start+name.length);
      if(existing){if(existing.row.player_id!==row.player_id||existing.row.team_id!==row.team_id)existing.ambiguous=true;continue;}
      matches.push({start,end:start+name.length,row});
    }
    // Historical match participants can belong to the previous opponent.
    // Keep their original name, number and team even if no profile is loaded.
    if(teamId)for(const match of text.matchAll(/#(\d+)\s+([^#(),·]+?)(?=\s*\(\d+\)|\s*·|,\s*#|$)/g)){
      const name=match[2].trim(),start=match.index+match[0].indexOf(match[2]);
      if(name.includes('Ass:')||matches.some(item=>start>=item.start&&start<item.end))continue;
      matches.push({start,end:start+name.length,row:{team_id:teamId,source_name:name,jersey_number:Number(match[1])}});
    }
    let result='',cursor=0;
    for(const item of matches.filter(item=>!item.ambiguous).sort((a,b)=>a.start-b.start||b.end-a.end)){
      if(item.start<cursor)continue;
      result+=esc(text.slice(cursor,item.start))+playerCardLink(item.row,text.slice(item.start,item.end));cursor=item.end;
    }
    return result+esc(text.slice(cursor));
  }
  function playerCardLink(row,label){
    return '<button type="button" class="player-card-link" data-player-card="'+esc(JSON.stringify({team_id:row.team_id,player_id:row.player_id,source_name:row.source_name,jersey_number:row.jersey_number,position:row.position}))+'">'+(label==null?nationalityMarkup(row.player_id)+esc(humanSourceName(cleanLineupSourceName(row.source_name))):esc(label))+'</button>';
  }
  const playerCardDialog=document.createElement('dialog');
  playerCardDialog.id='playerCardDialog';
  playerCardDialog.setAttribute('aria-labelledby','playerCardTitle');
  document.body.appendChild(playerCardDialog);
  const outsidePlayerCard=event=>{
    const bounds=playerCardDialog.getBoundingClientRect();
    return event.clientX<bounds.left||event.clientX>bounds.right||event.clientY<bounds.top||event.clientY>bounds.bottom;
  };
  let playerCardBackdropPress=false;
  playerCardDialog.addEventListener('pointerdown',event=>{
    playerCardBackdropPress=event.target===playerCardDialog&&outsidePlayerCard(event);
  });
  playerCardDialog.addEventListener('click',event=>{
    if(playerCardBackdropPress&&event.target===playerCardDialog&&outsidePlayerCard(event))playerCardDialog.close();
    playerCardBackdropPress=false;
  });
  let playerCardReturnFocus=null;
  let playerHistoryRequest=0;
  function safeHistoryUrl(value){
    try{const url=new URL(value);return ['https:','http:'].includes(url.protocol)&&!url.username&&!url.password?url.href:null;}catch{return null;}
  }
  function isSwehockeyStatisticsUrl(value){
    const url=safeHistoryUrl(value);
    if(!url)return false;
    const parsed=new URL(url);
    if(parsed.protocol!=='https:')return false;
    return parsed.hostname==='stats.swehockey.se'&&/^\/Teams\/Info\/PlayersByTeam\/\d+$/.test(parsed.pathname)||parsed.hostname==='historical.stats.swehockey.se'&&/^\/\d{4}\/(?:pdf\/[A-Za-z0-9_-]+\/Players\.pdf|html\/[A-Za-z0-9_-]+\/page\d{4}\.html)$/.test(parsed.pathname);
  }
  // Manually reviewed pilot links. Never guess a profile from a name alone.
  const GRAET_HISTORY_PILOT={
    '3b932414-906a-44d3-9779-81329fbc3039':{slug:'viggo-nordstrom',name:'Viggo Nordström',birthYear:2003},
    '78472350-786f-416f-8417-c5f2e9761d3d':{slug:'romans-semjonovs',name:'Romans Semjonovs',birthYear:1994}
  };
  const graetProfileSearches=new Map();
  function graetNameKey(value){return String(value||'').normalize('NFD').replace(/\p{M}/gu,'').toLocaleLowerCase('sv-SE').replace(/[^a-z0-9]/g,'');}
  function selectGraetProfile(payload,identity){
    if(!identity.name||!identity.birthYear||!identity.club||payload?.pageInfo?.hasNextPage||!Array.isArray(payload?.data))return null;
    const matches=payload.data.filter(candidate=>graetNameKey(candidate.name)===graetNameKey(identity.name)&&candidate.birthYear===identity.birthYear&&historyClubKey(candidate.currentTeam?.name)===historyClubKey(identity.club));
    if(matches.length!==1)return null;
    const player=matches[0];
    if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(player.slug)||player.profileUrl!=='https://www.graet.com/'+player.slug)return null;
    return {slug:player.slug,name:player.name,birthYear:player.birthYear};
  }
  async function resolveGraetProfile(row){
    if(GRAET_HISTORY_PILOT[row.player_id])return GRAET_HISTORY_PILOT[row.player_id];
    let profile=state.playerProfiles.get(row.player_id);
    if(!profile?.birth_date){
      const result=await client.from('players').select('id,display_name,birth_date').eq('id',row.player_id).maybeSingle();
      if(result.error||!result.data)return null;
      profile=result.data;
    }
    const identity={name:profile.display_name,birthYear:Number(String(profile.birth_date||'').slice(0,4)),club:getTeamName(row.team_id)};
    if(!identity.name||!identity.birthYear||!identity.club)return null;
    const signature=JSON.stringify(identity),key='cockpit-graet-search-v1:'+row.player_id;
    try{
      const cached=JSON.parse(sessionStorage.getItem(key)||'null'),age=Date.now()-cached?.fetchedAt;
      if(cached?.signature===signature&&age>=0&&age<GRAET_HISTORY_TTL){
        const match=selectGraetProfile(cached.payload,identity);
        if(match)GRAET_HISTORY_PILOT[row.player_id]=match;
        return match;
      }
    }catch{}
    if(graetProfileSearches.has(key))return graetProfileSearches.get(key);
    const request=(async()=>{
      const response=await fetch('https://www.graet.com/api/public/v1/players?query='+encodeURIComponent(identity.name)+'&limit=5',{headers:{Accept:'application/json'},credentials:'omit',signal:AbortSignal.timeout(12000)});
      if(!response.ok)throw new Error('GRAET search unavailable');
      const payload=await response.json(),match=selectGraetProfile(payload,identity);
      // Store only the search result for this explicitly opened player.
      try{sessionStorage.setItem(key,JSON.stringify({signature,payload,fetchedAt:Date.now()}));}catch{}
      if(match)GRAET_HISTORY_PILOT[row.player_id]=match;
      return match;
    })();
    graetProfileSearches.set(key,request);
    try{return await request;}finally{graetProfileSearches.delete(key);}
  }
  const graetHistoryRequests=new Map();
  const GRAET_HISTORY_TTL=60*60*1000;
  function validateGraetHistory(profile,payload,expected){
    const canonical='https://www.graet.com/'+expected.slug;
    if(profile?.data?.slug!==expected.slug||profile.data.birthYear!==expected.birthYear||profile.data.name!==expected.name||profile.data.profileUrl!==canonical||payload?.player?.slug!==expected.slug||!Array.isArray(payload.data)||payload.data.length>250)throw new Error('GRAET profile mismatch');
    const seen=new Set();
    const rows=payload.data.map(item=>{
      if(!/^\d{4}-\d{4}$/.test(item.season)||Number(item.season.slice(5))!==Number(item.season.slice(0,4))+1||typeof item.team!=='string'||!item.team.trim()||item.team.length>160||typeof item.league!=='string'||!item.league.trim()||item.league.length>160)throw new Error('Invalid GRAET season');
      const key=[item.season,item.team,item.league].join('|');
      if(seen.has(key))throw new Error('Duplicate GRAET season');
      seen.add(key);
      const row={season:item.season.slice(0,4)+'/'+item.season.slice(-2),team:item.team,league:item.league,goalie:/goal|målvakt/i.test(item.position||'')};
      for(const field of ['gamesPlayed','goals','assists','points','penaltyMinutes']){
        const value=item[field];
        if(value!==null&&(!Number.isInteger(value)||value<0))throw new Error('Invalid GRAET statistic');
        row[field]=value;
      }
      for(const field of ['savePercentage','goalsAgainstAverage','shutouts']){
        const value=item[field]??null;
        if(value!==null&&(typeof value!=='number'||!Number.isFinite(value)||value<0||(field==='savePercentage'&&value>100)||(field==='shutouts'&&!Number.isInteger(value))))throw new Error('Invalid GRAET goalie statistic');
        row[field]=value;
      }
      if(row.goals!==null&&row.assists!==null&&row.points!==null&&row.goals+row.assists!==row.points)throw new Error('Invalid GRAET points');
      return row;
    }).sort((a,b)=>b.season.localeCompare(a.season));
    return {profileUrl:canonical,name:profile.data.name,rows};
  }
  async function loadGraetHistory(playerId){
    const expected=GRAET_HISTORY_PILOT[playerId];
    if(!expected)return null;
    const key='cockpit-graet-pilot-v1:'+expected.slug;
    try{
      const cached=JSON.parse(sessionStorage.getItem(key)||'null');
      const age=Date.now()-cached?.fetchedAt;
      if(age>=0&&age<GRAET_HISTORY_TTL){
        const result=validateGraetHistory(cached.profile,cached.payload,expected);
        return {...result,fetchedAt:cached.fetchedAt};
      }
    }catch{/* Invalid/unavailable cache is replaced by a fresh public response. */}
    if(graetHistoryRequests.has(playerId))return graetHistoryRequests.get(playerId);
    const request=(async()=>{
      const base='https://www.graet.com/api/public/v1/players/'+expected.slug;
      const responses=await Promise.all([base,base+'/stats'].map(url=>fetch(url,{headers:{Accept:'application/json'},credentials:'omit',signal:AbortSignal.timeout(12000)})));
      if(responses.some(response=>!response.ok))throw new Error('GRAET unavailable');
      const [profile,payload]=await Promise.all(responses.map(response=>response.json()));
      const result=validateGraetHistory(profile,payload,expected),fetchedAt=Date.now();
      try{sessionStorage.setItem(key,JSON.stringify({profile,payload,fetchedAt}));}catch{/* Storage disabled: keep showing the requested response. */}
      return {...result,fetchedAt};
    })();
    graetHistoryRequests.set(playerId,request);
    try{return await request;}finally{graetHistoryRequests.delete(playerId);}
  }
  function graetHistoryRowHtml(row,profileUrl){
    const fields=row.goalie?[['gamesPlayed','M'],['savePercentage','Räddn.%'],['goalsAgainstAverage','GAA'],['shutouts','Nollor']]:[['gamesPlayed','M'],['goals','Mål'],['assists','Assist'],['points','Poäng'],['penaltyMinutes','Utv.min']];
    return '<details class="player-card-game player-history-collapse"><summary><strong>'+esc(row.season)+' · '+esc(row.team)+'</strong><span class="history-summary-league">'+esc(row.league)+'</span><span class="history-summary-stats"><span class="history-summary-numbers">'+fields.map(([field,label])=>'<span class="history-summary-cell"><small>'+label+'</small><b>'+esc(row[field]??'–')+'</b></span>').join('')+'</span><b class="history-summary-arrow" aria-hidden="true">▾</b></summary><div class="player-history-body"><a href="'+esc(profileUrl)+'" target="_blank" rel="noopener noreferrer">Data: GRAET</a><p>Säsongsvärden enligt GRAET. Uppdelning i grundserie och slutspel samt +/− saknas i detta API-svar. Siffrorna summeras inte med Swehockey.</p></div></details>';
  }
  function historyCompetitionKey(league){
    const text=String(league||'');
    if(/TV[\s-]*pucken/i.test(text))return 'TV-pucken';
    if(/U20|J20|SuperElit/i.test(text))return 'U20';
    if(/U18|J18/i.test(text))return historyJuniorCompetitionKey(text,18);
    if(/U16|J16/i.test(text))return historyJuniorCompetitionKey(text,16);
    if(/Hockey[\s-]*tv(?:å|a)an|\bDivision\s+2\b/i.test(text))return 'Hockeytvåan';
    if(/Champions|\bCHL\b/i.test(text))return 'CHL';
    if(/SHL|Elitserien/i.test(text))return 'SHL';
    if(/Hockey\s*Ettan|All.?ettan/i.test(text))return 'Hockeyettan';
    if(/Allsvenskan/i.test(text))return 'Hockeyallsvenskan';
    return text.toLocaleLowerCase('sv-SE').replace(/[^a-zåäö0-9]/g,'');
  }
  function historyJuniorCompetitionKey(text,age){
    if(age===16&&/\bSM\b/i.test(text)&&!/kval/i.test(text))return 'U16 SM';
    if(age===16&&/Örebro\/Västmanland/i.test(text)&&!/Region|Div/i.test(text))return 'U16 Örebro/Västmanland';
    const parent=String(text).split(/[·,]/)[0];
    const level=new RegExp('[UJ]'+age,'i').test(parent)&&/Region|Elit|Allsvenskan|Div/i.test(parent)?parent:String(text);
    const division=level.match(/\bDiv(?:ision)?[.\s]*([1-9])(?:[A-Z])?\b/i);
    if(division)return 'U'+age+' Div. '+division[1];
    if(age===16&&/Stockholms Ishockeyförbund/i.test(text)&&/^U16(?:P)?\s+(?:Blå |Röd )?Grupp\b/i.test(text))return 'U16 Stockholm';
    if(/Region|Elit/i.test(level))return 'U'+age+' Regional';
    if(/Allsvenskan/i.test(level))return 'U'+age+' Allsvenskan';
    return 'U'+age;
  }
  function historyClubKey(club){
    const normalize=value=>value.normalize('NFD').replace(/\p{M}/gu,'').toLocaleLowerCase('sv-SE').replace(/[^a-z0-9]/g,'');
    const text=String(club||''),raw=normalize(text),key=normalize(text.replace(/\s+(?:[UJ](?:16|18|20)|(?:16|18|20)U)(?:\s+(\d+))?$/i,' $1').replace(/\s+SHL$/i,''));
    const aliases={'vasbyikhk':'vasbyik','mariestadbois':'mariestadboishc','asplovenhf':'asplovenhc','ifkarbogau18':'ifkarbogaik','ifkarbogau20':'ifkarbogaik','ifkarboga':'ifkarbogaik','haningeanchors':'haningeanchorshc','tyresohanviken':'hanvikenssk','tyresohanvikenhockey':'hanvikenssk','enkopingssk':'enkopingsskhk','smedjebackenhc':'smedjebackenshc'};
    return aliases[raw]||aliases[key]||key;
  }
  function mergePlayerHistory(items,graet){
    const rows=items.map(item=>({...item,sources:[...item.sources],graetSupplements:[]}));
    const primaryClubs=new Map(items.map(item=>[historyClubKey(item.club),item.club]));
    for(const entry of graet?.rows||[]){
      const family=historyCompetitionKey(entry.league),clubKey=historyClubKey(entry.team);
      let row=rows.find(item=>item.season===entry.season&&historyClubKey(item.club)===clubKey);
      if(row){
        // Stockholm publishes group names, not GRAET's division labels.
        // Replace a fallback only when every scoring total agrees exactly.
        const district=row.sources.filter(source=>historyCompetitionKey(source.league)==='U16 Stockholm');
        const districtTotals=historyTotalsGroups(district);
        const sameDistrictTotals=/^U16 Div\. [12]$/.test(family)&&entry.gamesPlayed>0&&districtTotals.length===1&&!districtTotals[0].uncertain&&districtTotals[0].kind==='skater'&&[['games','gamesPlayed'],['goals','goals'],['assists','assists'],['points','points'],['penalty_minutes','penaltyMinutes']].every(([a,b])=>districtTotals[0].rows.every(stat=>Number.isInteger(stat[a]))&&districtTotals[0].rows.reduce((sum,stat)=>sum+stat[a],0)===entry[b]);
        if(sameDistrictTotals)continue;
        const covered=row.sources.some(source=>{
          const url=safeHistoryUrl(source.source_url);
          const stats=source.statistics?.entries||[source.statistics];
          const primaryFamily=historyCompetitionKey(source.league);
          const exactDistrictRow=primaryFamily==='U16 Örebro/Västmanland'&&family==='U16 Div. 1'&&entry.gamesPlayed>0&&stats.some(stat=>stat&&[['games','gamesPlayed'],['goals','goals'],['assists','assists'],['points','points'],['penalty_minutes','penaltyMinutes']].every(([a,b])=>Number.isInteger(stat[a])&&stat[a]===entry[b]));
          return isSwehockeyStatisticsUrl(url)&&(primaryFamily===family||exactDistrictRow)&&stats.some(stat=>stat&&Number.isInteger(stat.games));
        });
        if(covered)continue;
        // Hide superseded foreign roster-only evidence in the merged view.
        // Preserve the original records for the source's unavailable state.
        row.sources=row.sources.filter(source=>{
          const url=safeHistoryUrl(source.source_url);
          return !url||new URL(url).hostname==='stats.swehockey.se'||source.statistics||historyCompetitionKey(source.league)!==family;
        });
      }else{const club=primaryClubs.get(clubKey)||(clubKey==='ifkarbogaik'?'IFK Arboga IK':entry.team);row={season:entry.season,club,sources:[],graetSupplements:[]};rows.push(row);}
      row.graetSupplements.push({...entry,profileUrl:graet.profileUrl});
    }
    return rows.sort((a,b)=>b.season.localeCompare(a.season));
  }
  function graetSummaryHtml(row){
    const fields=row.goalie?[['gamesPlayed','M'],['savePercentage','Räddn.%'],['goalsAgainstAverage','GAA'],['shutouts','Nollor']]:[['gamesPlayed','M'],['goals','Mål'],['assists','Assist'],['points','Poäng'],['penaltyMinutes','Utv.min']];
    return '<span class="history-summary-group"><a href="'+esc(row.profileUrl)+'" target="_blank" rel="noopener noreferrer" class="history-graet-credit">Data: GRAET</a><span class="history-summary-numbers">'+fields.map(([field,label])=>'<span class="history-summary-cell"><small>'+label+'</small><b>'+esc(row[field]??'–')+'</b></span>').join('')+'</span></span>';
  }
  function graetStatisticsHtml(row){
    const fields=row.goalie?[['gamesPlayed','M'],['savePercentage','Räddn.%'],['goalsAgainstAverage','GAA'],['shutouts','Nollor']]:[['gamesPlayed','M'],['goals','Mål'],['assists','Assist'],['points','Poäng'],['penaltyMinutes','Utv.min']];
    return '<div class="player-history-statistics"><a href="'+esc(row.profileUrl)+'" target="_blank" rel="noopener noreferrer">Data: GRAET</a><table class="player-history-statistics-table"><thead><tr><th scope="col">Tävling / seriedel</th>'+fields.map(([,label])=>'<th scope="col">'+label+'</th>').join('')+'</tr></thead><tbody><tr><td>'+esc(row.league)+' · Säsong totalt</td>'+fields.map(([field])=>'<td>'+esc(row[field]??'–')+'</td>').join('')+'</tr></tbody></table><p>Säsongsvärden enligt GRAET; uppdelning i grundserie/slutspel saknas. Summeras inte med Swehockey.</p></div>';
  }
  function splitHistoryCompetitions(item){
    const groups=new Map();
    const get=key=>{if(!groups.has(key))groups.set(key,{...item,sources:[],graetSupplements:[]});return groups.get(key);};
    for(const source of item.sources.filter(source=>source.statistics))get(historyCompetitionKey(source.league)).sources.push(source);
    for(const source of item.sources.filter(source=>!source.statistics)){
      let key=historyCompetitionKey(source.league);
      if(!groups.has(key)&&/^U(16|18|20)$/.test(key)){
        const related=[...groups.keys()].filter(value=>value.startsWith(key));
        if(related.length===1)key=related[0];
      }
      get(key).sources.push(source);
    }
    // Generic junior playoff headings belong with the sole verified junior
    // regular competition, not in an extra zero-valued league row.
    for(const [key,group] of [...groups]){
      if(!/^U(16|18|20)$/.test(key)||!group.sources.some(source=>source.statistics))continue;
      const numeric=group.sources.filter(source=>source.statistics);
      // An explicit national parent is not an unspecified regional playoff.
      // Keep its SM games on a separate row even with only one regional group.
      const nationalParent=numeric.some(source=>/Nationell|Allsvenskan/i.test(source.league));
      if(!numeric.every(source=>(source.statistics.entries||[source.statistics]).every(stat=>stat.phase==='playoffs')))continue;
      const candidates=[...groups.keys()].filter(other=>other!==key&&other.startsWith(key+' ')&&(!nationalParent||/ Allsvenskan$/.test(other))&&groups.get(other).sources.some(source=>source.statistics));
      if(candidates.length===1){get(candidates[0]).sources.push(...group.sources);groups.delete(key);}
    }
    for(const supplement of item.graetSupplements||[])get(historyCompetitionKey(supplement.league)).graetSupplements.push(supplement);
    const numericGroups=[...groups.values()].filter(group=>group.sources.some(source=>source.statistics));
    const graets=[...groups.values()].filter(group=>group.graetSupplements.length);
    if(!numericGroups.length&&graets.length===1){
      for(const [key,group] of [...groups]){
        if(group!==graets[0]&&!group.graetSupplements.length){graets[0].sources.push(...group.sources);groups.delete(key);}
      }
    }
    return [...groups.entries()].map(([key,group])=>({...group,displayCompetition:/^U(?:16|18) /.test(key)?key:undefined}));
  }
  function mergedPlayerHistoryHtml(items,graet){
    return mergePlayerHistory(items,graet).flatMap(splitHistoryCompetitions).map(rosterHistoryRowHtml).join('');
  }
  function historyFilterCompetition(league){
    const text=String(league||'');
    if(/U20|J20|SuperElit/i.test(text)){
      const division=text.match(/\bDiv(?:ision)?[.\s]*([1-9])\b/i);
      if(division)return 'U20 Div. '+division[1];
      if(/Nationell|SuperElit/i.test(text))return 'U20 Nationell';
      if(/Region|Elit/i.test(text))return 'U20 Regional';
      if(/Allsvenskan/i.test(text))return 'U20 Allsvenskan';
      return 'U20 (ospecificerad serie)';
    }
    const key=historyCompetitionKey(text);
    return /^(?:U(?:16|18)|Hockey|SHL|CHL|TV-pucken)/.test(key)?key:(text||'Ospecificerad serie');
  }
  function historyFilterModel(items,graet,filters={}){
    const merged=mergePlayerHistory(items,graet),clubs=new Map(),competitions=new Set();
    for(const item of merged){
      const key=historyClubKey(item.club);
      if(!clubs.has(key))clubs.set(key,item.club);
      for(const source of item.sources)competitions.add(historyFilterCompetition(source.league));
      for(const source of item.graetSupplements)competitions.add(historyFilterCompetition(source.league));
    }
    const club=clubs.has(filters.club)?filters.club:'',competition=competitions.has(filters.competition)?filters.competition:'';
    const rows=merged.filter(item=>!club||historyClubKey(item.club)===club).map(item=>({...item,
      sources:item.sources.filter(source=>!competition||historyFilterCompetition(source.league)===competition),
      graetSupplements:item.graetSupplements.filter(source=>!competition||historyFilterCompetition(source.league)===competition)
    })).filter(item=>item.sources.length||item.graetSupplements.length).flatMap(splitHistoryCompetitions);
    return {club,competition,clubs:[...clubs].sort((a,b)=>a[1].localeCompare(b[1],'sv')),competitions:[...competitions].sort((a,b)=>a.localeCompare(b,'sv')),rows};
  }
  function renderFilteredPlayerHistory(list,items,graet){
    const filters={club:list.querySelector('[data-history-filter="club"]')?.value||'',competition:list.querySelector('[data-history-filter="competition"]')?.value||''};
    const model=historyFilterModel(items,graet,filters);
    const options=(values,selected)=>values.map(([value,label])=>'<option value="'+esc(value)+'"'+(value===selected?' selected':'')+'>'+esc(label)+'</option>').join('');
    list.innerHTML='<div class="player-history-filters"><label>Serie / division<select data-history-filter="competition"><option value="">Alla serier</option>'+options(model.competitions.map(value=>[value,value]),model.competition)+'</select></label><label>Klubb<select data-history-filter="club"><option value="">Alla klubbar</option>'+options(model.clubs,model.club)+'</select></label><button type="button" data-history-reset>Visa allt</button></div><p class="history-filter-count" role="status"></p><div class="history-filter-results"></div>';
    const update=()=>{
      const current=historyFilterModel(items,graet,{club:list.querySelector('[data-history-filter="club"]').value,competition:list.querySelector('[data-history-filter="competition"]').value});
      list.querySelector('.history-filter-count').textContent=current.rows.length+' historikrader';
      list.querySelector('.history-filter-results').innerHTML=current.rows.length?current.rows.map(rosterHistoryRowHtml).join(''):'<p>Ingen historik matchar valda filter.</p>';
    };
    list.onchange=event=>{if(event.target.matches('[data-history-filter]'))update();};
    list.querySelector('[data-history-reset]').onclick=()=>{list.querySelectorAll('[data-history-filter]').forEach(select=>select.value='');update();};
    update();
  }
  async function bindGraetPlayerHistory(row,section,current,items=[],list=null){
    try{
      const matched=await resolveGraetProfile(row);
      if(!current()||!section.isConnected)return;
      if(!matched){section.textContent='Ingen entydig GRAET-profil kunde matchas på namn, födelseår och klubb. Swehockey-historiken visas.';return;}
      const result=await loadGraetHistory(row.player_id);
      if(!current()||!section.isConnected||!result)return;
      if(list?.isConnected)renderFilteredPlayerHistory(list,items,result);
      section.innerHTML='<a href="'+esc(result.profileUrl)+'" target="_blank" rel="noopener noreferrer">Data: GRAET</a> · '+esc(result.name)+' · Kompletterar luckor. Uppdaterad '+esc(new Date(result.fetchedAt).toLocaleString('sv-SE'));
    }catch{
      if(current()&&section.isConnected)section.innerHTML='GRAET kunde inte hämtas. Öppna historiken igen för att försöka på nytt. Swehockey-historiken visas fortfarande.';
    }
  }
  function historyStatisticsHtml(sources){
    const order={regular:0,playoffs:1,qualification:2};
    const rows=sources.flatMap(source=>Array.isArray(source.statistics?.entries)?source.statistics.entries.map(statistics=>({...source,statistics})): [source]).filter(source=>source.statistics&&Number.isInteger(source.statistics.games)).sort((a,b)=>(order[a.statistics.phase]??3)-(order[b.statistics.phase]??3));
    if(!rows.length)return '';
    return '<div class="player-history-statistics">'+[false,true].map(goalie=>{
      const group=rows.filter(source=>(source.statistics.kind==='goalie')===goalie);
      if(!group.length)return '';
      const fields=goalie?['games','save_percentage','goals_against_average','saves','goals_against']:['games','goals','assists','points','penalty_minutes','plus_minus'];
      const labels=goalie?['M (spelat)','Räddn.%','GAA','Räddningar','Insläppta']:['M','Mål','Assist','Poäng','Utv.min','+/−'];
      return '<table class="player-history-statistics-table">'+(goalie?'<caption>Målvaktsstatistik</caption>':'')+'<thead><tr><th scope="col">Tävling / seriedel</th>'+labels.map(label=>'<th scope="col">'+label+'</th>').join('')+'</tr></thead><tbody>'+group.map(source=>{
        const s=source.statistics,phase=historyTournamentTotalRank(source,s)?'Turnering totalt':{regular:'Grundserie',playoffs:'Slutspel',qualification:'Kval',tournament_total:'Turnering totalt'}[s.phase]||'Seriedel';
        return '<tr><td>'+esc(source.league)+' · '+phase+'</td>'+fields.map(field=>'<td>'+esc(typeof s[field]==='number'&&Number.isFinite(s[field])?s[field]:'–')+'</td>').join('')+'</tr>';
      }).join('')+'</tbody></table>';
    }).join('')+'</div>';
  }
  function historyTournamentTotalRank(source,stat){
    const competition=historyCompetitionKey(source.league);
    if(!['TV-pucken','U16 SM'].includes(competition))return 0;
    if(stat?.phase==='tournament_total')return 2;
    // The bare competition heading is Swehockey's tournament aggregate.
    // Group/playoff headings are retained as provenance, not added to it.
    const title=String(source.league||'').trim();
    return (competition==='TV-pucken'?title.split(/\s*·\s*/).every(part=>/^TV[\s-]*pucken(?:\s+(?:pojkar|boys))?$/i.test(part)):/^U16\s+SM(?:-slutspel)?$/i.test(title))?1:0;
  }
  function historyTotalsGroups(sources){
    const groups=new Map(),seen=new Set();
    const tournamentRanks=new Map();
    for(const source of sources){
      if(!isSwehockeyStatisticsUrl(source.source_url))continue;
      for(const stat of source.statistics?.entries||[source.statistics]){
        if(!stat||!Number.isInteger(stat.games))continue;
        const kind=stat.kind==='goalie'?'goalie':'skater',rank=historyTournamentTotalRank(source,stat);
        const key=historyCompetitionKey(source.league)+'|'+kind;
        tournamentRanks.set(key,Math.max(tournamentRanks.get(key)||0,rank));
      }
    }
    for(const source of sources){
      if(!isSwehockeyStatisticsUrl(source.source_url))continue;
      const league=String(source.league||'');
      const competitionKey=historyCompetitionKey(league);
      const family=['TV-pucken','Hockeytvåan'].includes(competitionKey)||/^U(?:16|18) (?:Regional|Stockholm|SM|Div\. [1-9])$/.test(competitionKey)?competitionKey:/U20|J20|SuperElit/i.test(league)?'U20':/U18|J18/i.test(league)?'U18':/U16|J16/i.test(league)?'U16':/SHL|Elitserien/i.test(league)?'SHL':/Hockeyettan|Allettan/i.test(league)?'Hockeyettan':/HockeyAllsvenskan|Allsvenskan/i.test(league)?'Hockeyallsvenskan':league;
      for(const stat of source.statistics?.entries||[source.statistics]){
        if(!stat||!['regular','playoffs','qualification','tournament_total'].includes(stat.phase))continue;
        const kind=stat.kind==='goalie'?'goalie':'skater',identity=source.source_url+'|'+kind;
        if(['TV-pucken','U16 SM'].includes(family)&&historyTournamentTotalRank(source,stat)<(tournamentRanks.get(competitionKey+'|'+kind)||0))continue;
        if(seen.has(identity))continue;
        seen.add(identity);
        const key=family+'|'+kind;
        if(!groups.has(key))groups.set(key,{family,kind,rows:[],titles:new Set(),uncertain:false});
        const group=groups.get(key),title=league.toLocaleLowerCase('sv-SE').replace(/[^a-zåäö0-9]/g,'')+'|'+stat.phase;
        if(group.titles.has(title))group.uncertain=true;
        group.titles.add(title);group.rows.push(stat);
      }
    }
    return [...groups.values()];
  }
  function historyTotalsText(sources){
    const groups=historyTotalsGroups(sources);
    return groups.map(group=>{
      const fields=group.kind==='goalie'?['games']:['games','goals','assists','points'];
      const prefix=groups.length>1?group.family+(group.kind==='goalie'?' MV':'')+': ':'';
      if(group.uncertain||group.rows.some(row=>fields.some(field=>!Number.isInteger(row[field])||row[field]<0)))return prefix+'Visa statistik';
      const total=Object.fromEntries(fields.map(field=>[field,group.rows.reduce((sum,row)=>sum+row[field],0)]));
      return prefix+total.games+' M'+(group.kind==='goalie'?' · MV':' · '+total.goals+' mål · '+total.assists+' assist · '+total.points+' P');
    }).join(' · ');
  }
  function historySummaryHtml(sources){
    const multiple=historyTotalsGroups(sources).length>1;
    return historyTotalsGroups(sources).map(group=>{
      const sum=field=>group.rows.every(row=>Number.isInteger(row[field]))?group.rows.reduce((n,row)=>n+row[field],0):null;
      const fields=group.kind==='goalie'?[['games','M'],['save_percentage','Räddn.%'],['goals_against_average','GAA'],['saves','Räddn.'],['goals_against','Insl.']]:[['games','M'],['goals','Mål'],['assists','Assist'],['points','Poäng'],['penalty_minutes','Utv.min'],['plus_minus','+/−']];
      const value=field=>{
        if(group.uncertain)return '–';
        if(field==='goals_against_average')return group.rows.length===1?group.rows[0][field]??'–':'–';
        if(field==='save_percentage'){
          if(group.rows.length===1)return group.rows[0][field]??'–';
          const saves=sum('saves'),shots=sum('shots_against');
          return saves!==null&&shots>0?(100*saves/shots).toFixed(2):'–';
        }
        return sum(field)??'–';
      };
      return '<span class="history-summary-group"><span class="history-summary-competition">'+(multiple?esc(group.family):'')+(group.kind==='goalie'?' · Målvakt':'')+'</span><span class="history-summary-numbers">'+fields.map(([field,label])=>'<span class="history-summary-cell"><small>'+label+'</small><b>'+esc(value(field))+'</b></span>').join('')+'</span></span>';
    }).join('');
  }
  function rosterHistoryRowHtml(item){
    const leagues=[...new Set(item.sources.map(source=>String(source.league||'').trim()).filter(Boolean))];
    const sources=new Map();
    for(const source of item.sources){
      const url=safeHistoryUrl(source.source_url);
      if(url&&!sources.has(url))sources.set(url,source);
    }
    const supplements=item.graetSupplements||[];
    const statistics=historyStatisticsHtml(item.sources)+supplements.map(entry=>graetStatisticsHtml(entry)).join('');
    const total=historyTotalsText(item.sources);
    const groups=historyTotalsGroups(item.sources);
    const overlappingTournament=item.sources.some(source=>(source.statistics?.entries||[source.statistics]).some(stat=>stat&&historyTournamentTotalRank(source,stat)))&&item.sources.some(source=>historyCompetitionKey(source.league)==='TV-pucken'&&(source.statistics?.entries||[source.statistics]).some(stat=>stat&&!historyTournamentTotalRank(source,stat)));
    const competition=item.displayCompetition||[...new Set([...groups.map(group=>group.family),...supplements.map(entry=>entry.league)])].join(' / ')||leagues.join(' · ')||'Klubbregistrering';
    return '<details class="player-card-game player-history-collapse"><summary title="Totalt i inläst underlag. Öppna för seriedelar och källor."><strong>'+esc(item.season)+' · '+esc(item.club)+'</strong><span class="history-summary-league">'+esc(competition)+'</span><span class="history-summary-stats">'+(historySummaryHtml(item.sources)+supplements.map(graetSummaryHtml).join('')||(statistics?'Visa statistik':'Statistik saknas i underlaget'))+'</span><b class="history-summary-arrow" aria-hidden="true">▾</b></summary><div class="player-history-body">'+(total?'<small>Totalt i inläst underlag · olika ligor och åldersklasser hålls isär.</small>':'')+
      (overlappingTournament?'<p>Sammanfattningen visar turneringstotalen. Grupp- och slutspelsraderna är underlag och läggs inte till en gång till.</p>':'')+statistics+(sources.size?'<details class="player-history-sources"><summary>Visa källor · '+sources.size+'</summary><div>'+Array.from(sources.entries()).map(([url,source],index)=>'<a href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">Källa '+(index+1)+(new URL(url).hostname==='historical.stats.swehockey.se'?' · Swehockeys statistikarkiv':url.includes('/Teams/Info/PlayersByTeam/')?' · Säsongsstatistik':url.includes('/Game/Reports/OfficialLineup/')?' · Officiell laguppställning':new URL(url).hostname==='stats.swehockey.se'?' · Truppregistrering':' · Officiellt klubbregister')+(source.league?' · '+esc(source.league):'')+'</a>').join('')+'</div></details>':'')+'</div></details>';
  }
  function historySourcesWithSeasonStats(sources,skaters,goalies,playerId){
    const verified=sources.filter(item=>item.statistics?.identity_review_required!==true);
    const incoming=new Map(),conflicts=new Set();
    for(const [kind,rows] of [['skater',skaters],['goalie',goalies]]){
      for(const row of rows){
        const c=row.competition,club=row.team?.canonical_name;
        if(row.player_id!==playerId||c?.source!=='swehockey'||!/^\d+$/.test(c.source_competition_id||'')||!club)continue;
        const rosterUrl='https://stats.swehockey.se/Teams/Info/TeamRoster/'+c.source_competition_id;
        // A linked season-stat row alone does not establish a new club identity.
        const proof=verified.find(item=>item.season===c.season_label&&item.club===club&&item.source_url===rosterUrl&&!item.statistics);
        if(!proof)continue;
        const phase=/slutspel|play.?off/i.test(c.name)?'playoffs':/play out|kval|qualification/i.test(c.name)?'qualification':'regular';
        const stats={kind,games:row.games_played,phase,identity_source_url:rosterUrl,identity_method:'same_club_season_registry_link'};
        if(!Number.isInteger(stats.games)||stats.games<0)continue;
        if(kind==='skater'){
          if(!['goals','assists','points','pim'].every(key=>Number.isInteger(row[key])&&row[key]>=0)||row.points!==row.goals+row.assists)continue;
          Object.assign(stats,{goals:row.goals,assists:row.assists,points:row.points,penalty_minutes:row.pim,plus_minus:row.plus_minus});
        }else{
          Object.assign(stats,{saves:row.saves,shots_against:row.shots_against,goals_against:row.goals_against,save_percentage:row.save_pct,goals_against_average:row.gaa});
        }
        const source_url='https://stats.swehockey.se/Teams/Info/PlayersByTeam/'+c.source_competition_id;
        const key=source_url+'|'+club,roleKey=key+'|'+kind;
        if(conflicts.has(roleKey))continue;
        if(!incoming.has(key))incoming.set(key,{season:c.season_label,club,league:c.name,source_url,roles:new Map()});
        const item=incoming.get(key),old=item.roles.get(kind);
        if(old&&JSON.stringify(old)!==JSON.stringify(stats)){item.roles.delete(kind);conflicts.add(roleKey);continue;}
        item.roles.set(kind,stats);
      }
    }
    const result=verified.slice();
    for(const item of incoming.values()){
      if(!item.roles.size)continue;
      const entries=[...item.roles.values()];
      const statistics=entries.length===1?entries[0]:{kind:'dual',entries};
      const existing=result.findIndex(source=>source.source_url===item.source_url&&source.club===item.club&&source.season===item.season);
      // Do not replace a dual-role report with an incomplete season-table role.
      if(existing>=0&&result[existing].statistics?.kind==='dual'&&statistics.kind!=='dual')continue;
      const next={season:item.season,club:item.club,league:item.league,source_url:item.source_url,statistics};
      if(existing>=0)result[existing]=next;else result.push(next);
    }
    return result;
  }

  async function bindPlayerHistory(row){
    const request=++playerHistoryRequest,ownerId=state.authUser?.id,container=playerCardDialog.querySelector('#playerHistory');
    if(!row.player_id){container.textContent='Spelaren saknar en säker koppling till spelarregistret. Historik kan inte sparas ännu.';return;}
    if(!ownerId){container.textContent='Logga in för att använda egen spelarhistorik.';return;}
    const current=()=>request===playerHistoryRequest&&container.isConnected&&state.authUser?.id===ownerId;
    const [{data,error},automatic,background,seasonSkaters,seasonGoalies]=await Promise.all([
      client.from('commentator_player_history').select('id,season,club,league,details,source_url,checked_on,updated_at').eq('owner_id',ownerId).eq('player_id',row.player_id).order('season',{ascending:false}),
      client.from('swehockey_player_history').select('season,club,league,source_url,checked_at,statistics').eq('player_id',row.player_id).order('season',{ascending:false}),
      client.from('player_background_sources').select('headline,details,source_label,source_url,published_on').eq('player_id',row.player_id).order('published_on',{ascending:false}),
      client.from('player_season_stats').select('player_id,games_played,goals,assists,points,pim,plus_minus,competition:competitions(source,source_competition_id,season_label,name),team:teams(canonical_name)').eq('player_id',row.player_id),
      client.from('goalie_season_stats').select('player_id,games_played,saves,shots_against,goals_against,save_pct,gaa,competition:competitions(source,source_competition_id,season_label,name),team:teams(canonical_name)').eq('player_id',row.player_id)
    ]);
    if(!current())return;
    if(error){container.textContent='Historiken kunde inte hämtas. Öppna fliken igen för att försöka på nytt.';return;}
    let editingId=null;
    container.innerHTML='<p>Egen klubbhistorik för ditt konto. Lägg in verifierade uppgifter med källänk. Uppgifterna ersätter inte Swehockeys data.</p><div>'+ (data||[]).map(item=>'<article class="player-card-game"><strong>'+esc(item.season)+' · '+esc(item.club)+'</strong><span>'+esc(item.league)+'</span><p>'+esc(item.details)+'</p>'+(safeHistoryUrl(item.source_url)?'<a href="'+esc(safeHistoryUrl(item.source_url))+'" target="_blank" rel="noopener noreferrer">Visa källa</a>':'')+'<small> · Kontrollerad '+esc(item.checked_on)+' · Egen uppgift</small><div><button type="button" data-history-edit="'+esc(item.id)+'">Redigera</button> <button type="button" data-history-delete="'+esc(item.id)+'">Ta bort</button></div></article>').join('')+'</div><h3 id="historyFormTitle">Lägg till klubb / övergång</h3><form id="historyForm"><div class="player-history-fields"><label>Säsong<input name="season" required maxlength="30" placeholder="2025/26"></label><label>Klubb<input name="club" required maxlength="120"></label><label>Liga<input name="league" maxlength="120"></label><label>Kontrollerad datum<input name="checked_on" type="date" required value="'+new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Stockholm',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())+'"></label><label class="history-wide">Källänk<input name="source_url" type="url" required maxlength="2000" placeholder="https://klubbens-webbplats/... "></label><label class="history-wide">Bakgrund / övergång / lån<textarea name="details" maxlength="1200" rows="3"></textarea></label></div><button type="submit">Spara historik</button> <button type="button" id="cancelHistoryEdit">Rensa formulär</button><p id="historyStatus" role="status"></p></form>';
    const form=container.querySelector('#historyForm'),status=container.querySelector('#historyStatus');
    const automaticSection=document.createElement('section');
    const seasons=new Map();
    for(const item of historySourcesWithSeasonStats(automatic.data||[],seasonSkaters.data||[],seasonGoalies.data||[],row.player_id)){
      const key=item.season+'|'+item.club;
      if(!seasons.has(key))seasons.set(key,{season:item.season,club:item.club,sources:[]});
      seasons.get(key).sources.push(item);
    }
    automaticSection.innerHTML='<h3>Klubbhistorik · verifierade källor</h3><p>Klubbhistorik från verifierade källor. Öppna en rad för statistik per seriedel och källhänvisningar. Swehockey används i första hand; GRAET kompletterar luckor och märks på raden. Historiken kan vara ofullständig.</p>'+ (automatic.error?'<p role="status">Swehockey-historiken kunde inte hämtas. Öppna fliken igen för att försöka på nytt.</p>':seasons.size?'<div class="merged-player-history-list">'+mergedPlayerHistoryHtml(Array.from(seasons.values()),null)+'</div>':'<div class="merged-player-history-list"><p>Ingen äldre klubbregistrering hittades för spelaren i det importerade underlaget.</p></div>')+'<h3>Egna kompletteringar</h3>';
    if((automatic.data||[]).some(item=>item.statistics?.identity_review_required===true))automaticSection.insertAdjacentHTML('afterbegin','<p>Vissa källrader visas inte eftersom kopplingen till spelaren inte har kunnat verifieras.</p>');
    if(seasonSkaters.error||seasonGoalies.error)automaticSection.insertAdjacentHTML('afterbegin','<p role="status">Aktuell säsongsstatistik kunde inte hämtas. Historiken kan sakna siffror.</p>');
    const historyList=automaticSection.querySelector('.merged-player-history-list');
    if(historyList&&!automatic.error)renderFilteredPlayerHistory(historyList,Array.from(seasons.values()),null);
    container.prepend(automaticSection);
    if(background.error||(background.data||[]).length){
      const backgroundSection=document.createElement('section');
      backgroundSection.innerHTML='<h3>Tidigare klubbar och bakgrund</h3><p>Uppgifter från klubbarnas publicerade artiklar. Statistik här avser den säsong eller period som artikeln beskriver.</p>'+(background.error?'<p role="status">Klubbarnas bakgrundsuppgifter kunde inte hämtas. Öppna fliken igen för att försöka på nytt.</p>':background.data.map(item=>'<article class="player-card-game"><strong>'+esc(item.headline)+'</strong><p>'+esc(item.details)+'</p><a href="'+esc(safeHistoryUrl(item.source_url))+'" target="_blank" rel="noopener noreferrer">'+esc(item.source_label)+'</a></article>').join(''));
      automaticSection.lastElementChild.before(backgroundSection);
    }
    if(row.player_id){
      const section=document.createElement('section');
      section.setAttribute('role','status');
      section.innerHTML='<p>Hämtar kompletteringar från GRAET…</p>';
      automaticSection.lastElementChild.before(section);
      void bindGraetPlayerHistory(row,section,current,Array.from(seasons.values()),automaticSection.querySelector('.merged-player-history-list'));
    }
    const reset=()=>{editingId=null;form.reset();container.querySelector('#historyFormTitle').textContent='Lägg till klubb / övergång';};
    container.querySelector('#cancelHistoryEdit').onclick=reset;
    container.querySelectorAll('[data-history-edit]').forEach(button=>button.onclick=()=>{const item=data.find(item=>item.id===button.dataset.historyEdit);editingId=item.id;for(const field of ['season','club','league','source_url','checked_on','details'])form.elements.namedItem(field).value=item[field]||'';container.querySelector('#historyFormTitle').textContent='Redigera klubbhistorik';form.elements.namedItem('season').focus();});
    container.querySelectorAll('[data-history-delete]').forEach(button=>button.onclick=async()=>{
      if(!current())return;button.disabled=true;
      const result=await client.from('commentator_player_history').delete().eq('id',button.dataset.historyDelete).eq('owner_id',ownerId).eq('player_id',row.player_id);
      if(!current())return;
      if(result.error){status.textContent='Kunde inte ta bort uppgiften.';button.disabled=false;return;}
      await bindPlayerHistory(row);
    });
    form.onsubmit=async event=>{
      event.preventDefault();if(!current())return;
      const values=Object.fromEntries(new FormData(form)),url=safeHistoryUrl(values.source_url);
      if(!url||!values.club.trim()||!values.season.trim()){status.textContent='Fyll i säsong, klubb och en giltig http- eller https-källänk.';return;}
      const payload={...values,season:values.season.trim(),club:values.club.trim(),source_url:url,owner_id:ownerId,player_id:row.player_id,updated_at:new Date().toISOString()};
      const buttons=[...container.querySelectorAll('button')];buttons.forEach(button=>button.disabled=true);status.textContent='Sparar…';
      const result=editingId?await client.from('commentator_player_history').update(payload).eq('id',editingId).eq('owner_id',ownerId).eq('player_id',row.player_id):await client.from('commentator_player_history').insert(payload);
      if(!current())return;
      if(result.error){status.textContent='Kunde inte spara. Formuläret finns kvar; försök igen.';buttons.forEach(button=>button.disabled=false);return;}
      await bindPlayerHistory(row);
    };
  }
  function openPlayerCard(row,tab='overview'){
    if(!row.player_id){
      const candidates=[...(state.searchRoster||[]),...state.seasonPlayerStats,...state.seasonGoalieStats].filter(item=>item.team_id===row.team_id&&sourceNameKey(humanSourceName(cleanLineupSourceName(item.source_name)))===sourceNameKey(humanSourceName(cleanLineupSourceName(row.source_name))));
      const ids=[...new Set(candidates.map(item=>item.player_id).filter(Boolean))];
      if(ids.length===1)row={...row,player_id:ids[0]};
    }
    const season=state.seasonPlayerStats.find(item=>item.team_id===row.team_id&&sameStatPlayer(item,row));
    const goalie=state.seasonGoalieStats.find(item=>item.team_id===row.team_id&&sameStatPlayer(item,row));
    const profile=state.playerProfiles.get(row.player_id)||{};
    const metric=(label,value)=>'<div><span>'+esc(label)+'</span><strong>'+esc(value??'–')+'</strong></div>';
    let content='';
    if(tab==='overview'){
      const age=profile.birth_date?ageOn(profile.birth_date,state.nextGame?.scheduled_start):null;
      content='<div class="player-card-metrics">'+metric('Lag',getTeamName(row.team_id))+metric('Position',row.position||profile.primary_position)+metric('Ålder',age==null?null:age+' år')+metric('Född',profile.birth_date)+metric('Längd',profile.height_cm?profile.height_cm+' cm':null)+metric('Vikt',profile.weight_kg?profile.weight_kg+' kg':null)+metric('Fattning',profile.shoots_catches)+metric('Moderklubb',profile.youth_club)+'</div><p>Streck betyder att uppgiften saknas. Spelarbild och full karriärhistorik finns ännu inte i underlaget.</p>';
    }else if(tab==='stats'){
      content='<h3>Säsong</h3><div class="player-card-metrics">'+(goalie?metric('Matcher',goalie.games_played)+metric('SV%',goalie.save_pct)+metric('GAA',goalie.gaa)+metric('Vinster',goalie.wins)+metric('Förluster',goalie.losses):season?metric('Matcher',season.games_played)+metric('Mål',season.goals)+metric('Assist',season.assists)+metric('Poäng',season.points)+metric('Skott',season.shots)+metric('FO%',season.faceoff_pct)+metric('PIM',season.pim)+metric('+ / −',season.plus_minus):metric('Statistik','Ej publicerad'))+'</div><h3>Dagens match</h3>'+(goalie||row.position==='GK'?liveGoalieDetail(currentGoalieGameRow(row)):livePlayerDetail(currentPlayerGameRow(row)))+'<p>Liveuppgifter visas när de är publicerade för aktuell match.</p>';
    }else if(tab==='history'){
      content='<div id="playerHistory" aria-live="polite">Hämtar klubbhistorik…</div>';
    }else if(tab==='recent'){
      const games=(row.team_id===state.focusTeam?.id?state.focusForm:state.opponentForm)||[];
      const stats=(goalie||row.position==='GK'?state.recentGoalieStats:state.recentPlayerStats).filter(item=>item.team_id===row.team_id&&sameStatPlayer(item,row));
      content='<p>Senaste fem matcher med publicerad individuell statistik i vårt underlag.</p>'+games.slice(0,5).map(game=>{const stat=stats.find(item=>item.game_id===game.id),opponent=game.home_team_id===row.team_id?game.away_team_id:game.home_team_id;return '<article class="player-card-game"><strong>'+esc(swedishDate(game.scheduled_start))+' · '+esc(getTeamName(opponent))+'</strong><span>'+esc(game.home_score??'–')+'–'+esc(game.away_score??'–')+' · '+(stat?goalie||row.position==='GK'?esc(stat.saves??'–')+'/'+esc(stat.shots_against??'–')+' räddningar · GAA '+esc(stat.gaa??'–'):esc(stat.goals??'–')+' mål · '+esc(stat.assists??'–')+' assist · '+esc(stat.points??'–')+' poäng':'Individuell matchstatistik saknas')+'</span></article>';}).join('');
    }else{
      const notes=row.player_id?currentEditorialNotes().filter(note=>note.scope_type==='player'&&note.player_id===row.player_id&&(!note.team_id||note.team_id===row.team_id)):[];
      content=notes.length?notes.map(note=>'<article class="player-card-game"><strong>'+playerTextMarkup(note.title||'Anteckning')+'</strong><p>'+playerTextMarkup(note.body)+'</p></article>').join(''):'<p>Inga spelaranteckningar för denna spelare.</p>';
      content+='<button type="button" id="playerCardNotes">Öppna Anteckningar</button>';
    }
    playerCardDialog.innerHTML='<header><div><span>'+esc(getTeamName(row.team_id))+' · #'+esc(row.jersey_number??'–')+'</span><h2 id="playerCardTitle">'+nationalityMarkup(row.player_id)+esc(humanSourceName(cleanLineupSourceName(row.source_name)))+'</h2></div><button id="closePlayerCard" aria-label="Stäng spelarkort">×</button></header><nav aria-label="Spelarkort">'+[['overview','Översikt'],['stats','Statistik'],['recent','Senaste matcher'],['history','Historik'],['notes','Anteckningar']].map(([key,label])=>'<button type="button" data-card-tab="'+key+'" aria-pressed="'+(tab===key)+'">'+label+'</button>').join('')+'</nav><section>'+content+'</section>';
    playerCardDialog.querySelector('#closePlayerCard').onclick=()=>playerCardDialog.close();
    playerCardDialog.querySelectorAll('[data-card-tab]').forEach(button=>button.onclick=()=>openPlayerCard(row,button.dataset.cardTab));
    playerCardDialog.querySelector('#playerCardNotes')?.addEventListener('click',()=>{playerCardDialog.close();renderDrawer('notes');});
    if(!playerCardDialog.open)playerCardDialog.showModal();
    if(tab==='history')void bindPlayerHistory(row);
  }
  playerCardDialog.addEventListener('close',()=>{playerCardBackdropPress=false;if(playerCardReturnFocus?.isConnected)playerCardReturnFocus.focus();});
  let playerCardOpenRequest=0;
  document.addEventListener('click',async event=>{
    const button=event.target.closest?.('[data-player-card]');
    if(!button)return;
    const request=++playerCardOpenRequest,row=JSON.parse(button.dataset.playerCard);
    if(!row.player_id&&row.team_id){
      const {data}=await client.from('team_rosters').select('player_id,source_name,jersey_number,position').eq('team_id',row.team_id);
      const candidates=(data||[]).filter(item=>sourceNameKey(humanSourceName(cleanLineupSourceName(item.source_name)))===sourceNameKey(row.source_name));
      const ids=new Set(candidates.map(item=>item.player_id).filter(Boolean));
      if(ids.size===1){
        row.player_id=candidates.find(item=>item.player_id).player_id;
        row.position=candidates.find(item=>item.player_id===row.player_id).position;
        if(!state.playerProfiles.has(row.player_id)){
          const {data:profile}=await client.from('players').select('id,display_name,birth_date,nationality_code,shoots_catches,primary_position,height_cm,weight_kg,youth_club').eq('id',row.player_id).maybeSingle();
          if(profile)state.playerProfiles.set(row.player_id,profile);
        }
      }
    }
    if(request!==playerCardOpenRequest)return;
    playerCardReturnFocus=button;openPlayerCard(row);
  });
  function playerSearchResults(query) {
    if(!String(query||'').trim()) return '<p class="search-hint">Sök i båda lagen, även målvakter. Nummer matchas exakt.</p>';
    const rows=playerSearchRows(query);
    if(!rows.length) return '<p class="search-hint">Ingen träff i de publicerade trupperna. Prova namn eller ett annat nummer.</p>';
    return rows.map((row)=>{
      const goalie=row.position==='GK'||state.seasonGoalieStats.some((item)=>item.team_id===row.team_id&&sameStatPlayer(row,item));
      const stats=(goalie?state.seasonGoalieStats:state.seasonPlayerStats).find((item)=>item.team_id===row.team_id&&sameStatPlayer(row,item));
      const detail=stats?(goalie?'SV% '+(stats.save_pct??'–')+' · GAA '+(stats.gaa??'–'):
        Number(stats.goals||0)+' mål · '+Number(stats.assists||0)+' assist · '+Number(stats.points||0)+' poäng'):'Säsongsstatistik ej publicerad';
      const notes=currentEditorialNotes().filter((note)=>note.scope_type==='player'&&note.player_id===row.player_id&&(!note.team_id||note.team_id===row.team_id));
      return '<article class="drawer-card player-search-card"><span>'+esc(getTeamName(row.team_id))+' · '+esc(goalie?'Målvakt':row.position||'Position ej publicerad')+'</span><strong>#'+esc(row.jersey_number??'–')+' '+playerCardLink(row)+'</strong><span>SÄSONG · '+esc(detail)+'</span>'+
        (goalie?liveGoalieDetail(currentGoalieGameRow(row)):livePlayerDetail(currentPlayerGameRow(row)))+
        notes.map((note)=>'<p>NOTES · '+esc(note.title?note.title+': ':'')+playerTextMarkup(note.body)+'</p>').join('')+'</article>';
    }).join('');
  }

  function playerSearchHtml() {
    return '<section class="player-search"><form id="playerSearchForm" role="search"><label for="playerSearchInput">SNABBSÖK · NUMMER / NAMN</label><div><input id="playerSearchInput" type="search" autocomplete="off" placeholder="86, #31 eller spelarnamn" value="'+esc(state.playerSearchQuery||'')+'"><button type="button" id="clearPlayerSearch">RENSA</button></div></form><div id="playerSearchResults" aria-live="polite">'+playerSearchResults(state.playerSearchQuery)+'</div></section>';
  }

  function bindPlayerSearch() {
    const input=document.getElementById('playerSearchInput');
    document.getElementById('playerSearchForm')?.addEventListener('submit',(event)=>event.preventDefault());
    const update=()=>{state.playerSearchQuery=input.value;document.getElementById('playerSearchResults').innerHTML=playerSearchResults(input.value);};
    input?.addEventListener('input',update);
    document.getElementById('clearPlayerSearch')?.addEventListener('click',()=>{input.value='';update();input.focus();});
  }

  const playerStatSort=new Map();
  function comparePlayerStats(a,b,sort){
    const av=a[sort.key],bv=b[sort.key];
    if(av==null&&bv!=null)return 1;
    if(bv==null&&av!=null)return -1;
    const result=sort.key==='source_name'?humanSourceName(av||'').localeCompare(humanSourceName(bv||''),'sv'):Number(av||0)-Number(bv||0);
    return result*sort.direction||Number(b.points||0)-Number(a.points||0)||Number(b.goals||0)-Number(a.goals||0)||Number(b.shots||0)-Number(a.shots||0)||Number(a.jersey_number??999)-Number(b.jersey_number??999);
  }
  function playerSortButton(teamId,key,label){
    const sort=playerStatSort.get(teamId)||{key:'points',direction:-1};
    return '<button type="button" data-stat-team="'+esc(teamId)+'" data-stat-sort="'+key+'" aria-label="Sortera efter '+label+'"'+(sort.key===key?' aria-pressed="true"':' aria-pressed="false"')+'>'+label+(sort.key===key?(sort.direction===1?' ▲':' ▼'):'')+'</button>';
  }
  function bindPlayerStatSort(){
    drawerBody.querySelectorAll('[data-stat-sort]').forEach(button=>button.onclick=()=>{
      const teamId=button.dataset.statTeam,key=button.dataset.statSort,previous=playerStatSort.get(teamId)||{key:'points',direction:-1};
      playerStatSort.set(teamId,{key,direction:previous.key===key?-previous.direction:['jersey_number','source_name'].includes(key)?1:-1});
      renderDrawer('players');
    });
  }
  function renderPlayerStats() {
    if ((!state.seasonPlayerStats.length && !state.currentPlayerStats.length) || !state.nextGame) {
      return '<div class="drawer-card"><strong>Ingen säsongsstatistik ännu</strong><span>'+esc(league.sourceLabel)+' har ännu inte gett oss spelardata.</span></div>';
    }

    const teamOrder = [state.focusTeam.id, state.opponent.id];
    return teamOrder.map((teamId) => {
      const seasonRows = state.seasonPlayerStats
        .filter((row) => row.team_id === teamId && row.position !== "GK");
      const liveOnlyRows = state.currentPlayerStats
        .filter((row)=>row.team_id===teamId && row.position!=="GK")
        .filter((liveRow)=>!seasonRows.some((seasonRow)=>sameStatPlayer(seasonRow,liveRow)))
        .map((row)=>({
          ...row,
          games_played:0,goals:0,assists:0,points:0,shots:0,pim:0,plus_minus:0,
          faceoff_pct:null,
          live_only:true
        }));
      const rows = [...seasonRows,...liveOnlyRows]
        .sort((a,b)=>comparePlayerStats(a,b,playerStatSort.get(teamId)||{key:'points',direction:-1}));

      if (!rows.length) return "";
      return '<section class="player-stat-section">' +
        '<h3 class="roster-section-title">' + esc(getTeamName(teamId)) + ' · SÄSONG</h3>' +
        '<div class="player-stat-head"><span>'+playerSortButton(teamId,'jersey_number','#')+' '+playerSortButton(teamId,'source_name','SPELARE')+'</span>'+[['games_played','GP'],['goals','G'],['assists','A'],['points','P'],['shots','SOG'],['faceoff_pct','FO%']].map(([key,label])=>'<span>'+playerSortButton(teamId,key,label)+'</span>').join('')+'</div>' +
        '<div class="player-stat-list">' +
          rows.map((row) => {
            const recent = aggregateRecentPlayer(row);
            const fo = row.faceoff_pct == null ? "–" :
              Number(row.faceoff_pct).toLocaleString("sv-SE", { maximumFractionDigits: 1 });
            const recentText = recent.games
              ? 'S5 ' + recent.games + ' GP · ' + recent.goals + '+' + recent.assists + ' · ' + recent.points + ' P'
              : 'Spelarstatistik saknas för lagets senaste 5 matcher';
            const liveRow=currentPlayerGameRow(row);
            return '<div class="player-stat-row' + (liveRow ? ' is-live' : '') + '">' +
              '<div class="player-stat-name"><b>' + esc(row.jersey_number ?? "–") + '</b><span>' +
                '<strong>' + playerCardLink(row) + '</strong>' +
                livePlayerDetail(liveRow) +
                '<small>' + esc((row.position || "") + ' · ' + recentText) + '</small>' +
              '</span></div>' +
              '<em>' + esc(row.games_played ?? 0) + '</em>' +
              '<em>' + esc(row.goals ?? 0) + '</em>' +
              '<em>' + esc(row.assists ?? 0) + '</em>' +
              '<em class="pts">' + esc(row.points ?? 0) + '</em>' +
              '<em>' + esc(row.shots ?? 0) + '</em>' +
              '<em>' + esc(fo) + '</em>' +
            '</div>';
          }).join("") +
        '</div>' +
      '</section>';
    }).join("");
  }

  function individualReportNotice(kind) {
    if(!state.latestFocusGame) return "";
    const rows=kind==="goalies" ? state.latestGoalieStats : state.latestPlayerStats;
    if(rows.length) return "";
    const label=kind==="goalies" ? "målvaktsstatistik" : "individuell matchstatistik";
    const leagueNote=league.name==="HockeyTvåan"
      ? "I Hockeytvåan publiceras den här delen inte för alla matcher."
      : "Den här delen har inte publicerats för senaste matchen.";
    return '<article class="drawer-card data-availability"><strong>'+esc(label.charAt(0).toUpperCase()+label.slice(1))+' ej publicerad</strong><span>'+esc(league.sourceLabel)+' saknar '+esc(label)+' för senaste matchen. '+esc(leagueNote)+' Säsongsdata och övriga tillgängliga matchlager visas ändå.</span></article>';
  }

  function renderGoalieStats() {
    if ((!state.seasonGoalieStats.length && !state.currentGoalieStats.length) || !state.nextGame) {
      return '<div class="drawer-card"><strong>Ingen målvaktsstatistik ännu</strong><span>'+esc(league.sourceLabel)+' har ännu inte gett oss målvaktsdata.</span></div>';
    }

    const teamOrder = [state.focusTeam.id, state.opponent.id];
    return teamOrder.map((teamId) => {
      const seasonRows=state.seasonGoalieStats.filter((row)=>row.team_id===teamId);
      const liveOnlyRows=state.currentGoalieStats
        .filter((row)=>row.team_id===teamId)
        .filter((liveRow)=>!seasonRows.some((seasonRow)=>sameStatPlayer(seasonRow,liveRow)))
        .map((row)=>({
          ...row,games_played:0,wins:0,losses:0,save_pct:null,gaa:null,minutes_played_seconds:0,live_only:true
        }));
      const rows = [...seasonRows,...liveOnlyRows]
        .sort((a, b) =>
          Number(b.games_played || 0) - Number(a.games_played || 0) ||
          Number(b.minutes_played_seconds || 0) - Number(a.minutes_played_seconds || 0)
        );
      if (!rows.length) return "";

      return '<section class="goalie-team-section">' +
        '<h3 class="roster-section-title">' + esc(getTeamName(teamId)) + ' · SÄSONG</h3>' +
        '<div class="goalie-card-grid">' + rows.map((row) => {
          const recent = aggregateRecentGoalie(row);
          const svPct = row.save_pct == null ? "–" :
            Number(row.save_pct).toLocaleString("sv-SE", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + "%";
          const gaa = row.gaa == null ? "–" :
            Number(row.gaa).toLocaleString("sv-SE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
          const record = Number(row.games_played || 0)
            ? String(row.wins ?? 0) + "–" + String(row.losses ?? 0)
            : "–";
          const recentSv = recent.savePct == null ? "–" :
            recent.savePct.toLocaleString("sv-SE", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + "%";
          const recentGaa = recent.gaa == null ? "–" :
            recent.gaa.toLocaleString("sv-SE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

          return '<article class="goalie-card">' +
            '<div class="goalie-card-head"><span>SÄSONG</span><b>' + esc(row.jersey_number ?? "–") + '</b></div>' +
            '<h3>' + playerCardLink(row) + '</h3>' +
            '<div class="goalie-metrics goalie-season-metrics">' +
              '<div><span>GP</span><strong>' + esc(row.games_played ?? 0) + '</strong></div>' +
              '<div><span>SV%</span><strong>' + esc(svPct) + '</strong></div>' +
              '<div><span>GAA</span><strong>' + esc(gaa) + '</strong></div>' +
              '<div><span>W–L</span><strong>' + esc(record) + '</strong></div>' +
            '</div>' +
            liveGoalieDetail(currentGoalieGameRow(row)) +
            '<div class="goalie-recent">' +
              '<span>S5</span><strong>' + esc(recent.games + ' GP · ' + recent.saves + '/' + recent.shotsAgainst + ' · ' + recentSv + ' · GAA ' + recentGaa) + '</strong>' +
            '</div>' +
          '</article>';
        }).join("") + '</div>' +
      '</section>';
    }).join("");
  }


  function seasonSpecialForTeam(teamId) {
    return state.seasonSpecialTeams.find((row) => row.team_id === teamId) || null;
  }

  function aggregateRecentSpecial(teamId) {
    const allowed = new Set(recentGameIdsForTeam(teamId));
    const rows = state.teamGameStats.filter((row) =>
      row.team_id === teamId &&
      allowed.has(row.game_id) &&
      row.power_play_opportunities != null &&
      row.penalty_kill_opportunities != null
    );
    const games = new Set(rows.map((row) => row.game_id)).size;
    const ppOpp = rows.reduce((sum,row)=>sum+Number(row.power_play_opportunities||0),0);
    const ppGoals = rows.reduce((sum,row)=>sum+Number(row.power_play_goals||0),0);
    const pkOpp = rows.reduce((sum,row)=>sum+Number(row.penalty_kill_opportunities||0),0);
    const pkGa = rows.reduce((sum,row)=>sum+Number(row.penalty_kill_goals_against||0),0);
    return {
      games,
      ppOpp,
      ppGoals,
      ppPct: ppOpp ? ppGoals/ppOpp*100 : null,
      pkOpp,
      pkGa,
      pkPct: pkOpp ? (pkOpp-pkGa)/pkOpp*100 : null
    };
  }

  function nextGameSpecialForTeam(teamId) {
    return state.teamGameStats.find((row) =>
      row.game_id === state.nextGame?.id && row.team_id === teamId
    ) || null;
  }

  function specialRecord(goals, opportunities) {
    if (goals == null || opportunities == null) return "–";
    return String(goals) + "/" + String(opportunities);
  }

  function renderSpecialTeamCard(teamId) {
    const season=seasonSpecialForTeam(teamId);
    const recent=aggregateRecentSpecial(teamId);
    const current=nextGameSpecialForTeam(teamId);
    const name=getTeamName(teamId);

    if(!season){
      return '<section class="special-team-card"><h3>'+esc(name)+'</h3><div class="drawer-card"><strong>Ingen special teams-data</strong><span>'+esc(league.sourceLabel)+' har ännu inte publicerat säsongsraden.</span></div></section>';
    }

    const seasonPkKills = season.pk_opportunities == null || season.pk_goals_against == null
      ? null
      : Number(season.pk_opportunities)-Number(season.pk_goals_against);
    const recentPkKills = recent.pkOpp-recent.pkGa;

    const currentHtml=current && current.power_play_opportunities != null
      ? '<div class="special-current"><span>AKTUELL MATCH</span><strong>PP '+
          esc(specialRecord(current.power_play_goals,current.power_play_opportunities))+
          ' · BP '+esc(specialRecord(
            Number(current.penalty_kill_opportunities||0)-Number(current.penalty_kill_goals_against||0),
            current.penalty_kill_opportunities
          ))+'</strong></div>'
      : '<div class="special-current muted"><span>NÄSTA MATCH</span><strong>Väntar på matchdata</strong></div>';

    return '<section class="special-team-card">' +
      '<div class="special-team-head"><span>SÄSONG</span><h3>'+esc(name)+'</h3></div>' +
      '<div class="special-primary">' +
        '<div><span>POWERPLAY</span><strong>'+esc(formatPct(season.pp_pct))+'</strong><small>'+
          esc(specialRecord(season.pp_goals,season.pp_opportunities))+' · '+esc(formatClockSeconds(season.pp_seconds))+
        '</small></div>' +
        '<div><span>BOXPLAY</span><strong>'+esc(formatPct(season.pk_pct))+'</strong><small>'+
          esc(specialRecord(seasonPkKills,season.pk_opportunities))+' dödade</small></div>' +
      '</div>' +
      '<div class="special-recent">' +
        '<span>SENASTE 5 · '+esc(recent.games)+' SPELADE</span>' +
        '<strong>PP '+esc(specialRecord(recent.ppGoals,recent.ppOpp))+
          ' ('+esc(formatPct(recent.ppPct))+') · BP '+
          esc(specialRecord(recentPkKills,recent.pkOpp))+
          ' ('+esc(formatPct(recent.pkPct))+')</strong>' +
      '</div>' +
      currentHtml +
    '</section>';
  }

  function renderSpecialTeams() {
    return '<article class="drawer-card special-intro"><strong>PP / BP</strong><span>Säsongen kommer från '+esc(league.sourceLabel)+'s officiella lagstatistik. Senaste 5 räknas från importerade officiella matchrapporter.</span></article>' +
      '<div class="special-team-grid">' +
        renderSpecialTeamCard(state.focusTeam.id) +
        renderSpecialTeamCard(state.opponent.id) +
      '</div>';
  }

  function h2hScoreFor(game,teamId) {
    const home=game.home_team_id===teamId;
    return {
      gf:Number(home?game.home_score:game.away_score),
      ga:Number(home?game.away_score:game.home_score)
    };
  }

  function h2hWinner(game) {
    const v=h2hScoreFor(game,state.focusTeam.id);
    if(v.gf>v.ga) return state.focusTeam.id;
    if(v.gf<v.ga) return state.opponent.id;
    return null;
  }

  function h2hSummary() {
    const games=state.h2hGames;
    let focusWins=0,opponentWins=0,ties=0,focusGoals=0,opponentGoals=0;
    for(const game of games) {
      const score=h2hScoreFor(game,state.focusTeam.id);
      focusGoals+=score.gf;
      opponentGoals+=score.ga;
      if(score.gf>score.ga) focusWins++;
      else if(score.gf<score.ga) opponentWins++;
      else ties++;
    }

    let streakTeam=null;
    let streak=0;
    for(const game of games) {
      const winner=h2hWinner(game);
      if(!winner) break;
      if(streakTeam===null) {
        streakTeam=winner;
        streak=1;
      } else if(winner===streakTeam) {
        streak++;
      } else {
        break;
      }
    }

    return {games:games.length,focusWins,opponentWins,ties,focusGoals,opponentGoals,streakTeam,streak};
  }

  function seasonForGame(game) {
    return state.competitionById.get(game.competition_id)?.season_label || "–";
  }

  function shortDateOnly(iso) {
    if(!iso) return "–";
    return new Intl.DateTimeFormat("sv-SE",{
      day:"numeric",month:"short",year:"numeric",timeZone:"Europe/Stockholm"
    }).format(new Date(iso));
  }

  function renderH2H() {
    if(!state.h2hGames.length) {
      return '<article class="drawer-card"><strong>Inga tidigare möten importerade</strong><span>Historikcollectorn har ännu inte hittat en match mellan lagen.</span></article>';
    }

    const s=h2hSummary();
    const latest=state.h2hGames[0];
    const latestScore=h2hScoreFor(latest,state.focusTeam.id);
    const streakName=s.streakTeam?getTeamName(s.streakTeam):"Ingen";
    const historySeasons=[...new Set(state.h2hGames.map(seasonForGame))].filter(Boolean);

    const rows=state.h2hGames.slice(0,10).map((game)=>{
      const v=h2hScoreFor(game,state.focusTeam.id);
      const result=v.gf>v.ga?"win":v.gf<v.ga?"loss":"tie";
      const home=getTeamName(game.home_team_id);
      const away=getTeamName(game.away_team_id);
      return '<div class="h2h-row '+result+'">' +
        '<div class="h2h-date"><strong>'+esc(shortDateOnly(game.scheduled_start))+'</strong><span>'+esc(seasonForGame(game))+'</span></div>' +
        '<div class="h2h-teams"><span>'+esc(home)+'</span><span>'+esc(away)+'</span></div>' +
        '<div class="h2h-score"><strong>'+esc(game.home_score)+'–'+esc(game.away_score)+'</strong><small>'+esc(game.venue_name||"")+'</small></div>' +
      '</div>';
    }).join("");

    return '<article class="drawer-card h2h-intro"><strong>Historik från '+esc(league.sourceLabel)+'</strong><span>'+esc(historySeasons.join(" · "))+' · siffrorna räknas direkt från importerade matcher.</span></article>' +
      '<div class="h2h-summary">' +
        '<div><span>MÖTEN</span><strong>'+esc(s.games)+'</strong></div>' +
        '<div><span>VINSTER</span><strong>'+esc(s.focusWins)+'–'+esc(s.opponentWins)+'</strong><small>'+esc(state.focusTeam.canonical_name)+' – '+esc(state.opponent.canonical_name)+'</small></div>' +
        '<div><span>MÅL</span><strong>'+esc(s.focusGoals)+'–'+esc(s.opponentGoals)+'</strong><small>'+esc(state.focusTeam.canonical_name)+' – '+esc(state.opponent.canonical_name)+'</small></div>' +
        '<div><span>SVIT</span><strong>'+esc(s.streak||"–")+'</strong><small>'+esc(s.streak?streakName:"Ingen pågående")+'</small></div>' +
      '</div>' +
      '<article class="h2h-latest">' +
        '<span>SENASTE MÖTET · '+esc(seasonForGame(latest))+'</span>' +
        '<strong>'+esc(state.focusTeam.canonical_name)+' '+esc(latestScore.gf)+'–'+esc(latestScore.ga)+' '+esc(state.opponent.canonical_name)+'</strong>' +
        '<small>'+esc(shortDateOnly(latest.scheduled_start))+' · '+esc(latest.venue_name||"Arena saknas")+'</small>' +
      '</article>' +
      '<div class="h2h-list">'+rows+'</div>';
  }


  function studioGame() {
    return gameIsLive(state.nextGame) ? state.nextGame : state.latestFocusGame;
  }

  function studioEvents(game) {
    if(!game) return [];
    return game.id === state.nextGame?.id && gameIsLive(state.nextGame)
      ? state.currentEvents
      : state.latestEvents;
  }

  function studioStatsForTeam(game,teamId) {
    if(!game) return null;
    const current=state.teamGameStats.find((row)=>row.game_id===game.id&&row.team_id===teamId);
    if(current) return current;
    if(game.id===state.latestFocusGame?.id) return state.latestTeamStats.get(teamId)||null;
    return null;
  }

  function studioPeriod(game,events) {
    if(state.studioSelection?.gameId===game.id&&state.studioSelection.period>=1&&state.studioSelection.period<=studioAvailablePeriods(game,events)) return state.studioSelection.period;
    const eventPeriods=events.map((event)=>Number(event.period||0)).filter((period)=>period>0&&period<=5);
    const maxEventPeriod=eventPeriods.length?Math.max(...eventPeriods):1;
    if(gameIsLive(game)&&Number(game.period)>0) return Math.max(1,Number(game.period));
    return Math.max(1,maxEventPeriod);
  }

  function studioAvailablePeriods(game,events) {
    return Math.min(5,Math.max(1,Number(game.period)||1,...events.map((event)=>Number(event.period)||1)));
  }

  function periodStat(stats,key,period) {
    const values=stats?.period_stats?.[key];
    if(!Array.isArray(values)) return null;
    const value=values[period-1];
    return value==null?null:Number(value);
  }

  function periodGoalCounts(events,period,homeId,awayId) {
    let home=0,away=0;
    for(const event of events){
      if(Number(event.period)!==period||event.event_type!=="goal") continue;
      if(event.team_id===homeId) home++;
      else if(event.team_id===awayId) away++;
    }
    return {home,away};
  }

  function scoreAfterPeriod(events,period) {
    const goals=events
      .filter((event)=>event.event_type==="goal"&&Number(event.period)<=period&&event.home_score!=null&&event.away_score!=null)
      .sort((a,b)=>Number(b.event_seconds||0)-Number(a.event_seconds||0));
    return goals[0]
      ? {home:Number(goals[0].home_score),away:Number(goals[0].away_score)}
      : {home:0,away:0};
  }

  function contributorName(text) {
    return String(text||"")
      .replace(/^#\d+\s+/,"")
      .replace(/\s*\(\d+\)\s*$/,"")
      .trim();
  }

  function periodKeyPlayer(events,period) {
    const points=new Map();
    const add=(name,teamId,value)=>{
      if(!name) return;
      const key=teamId+"|"+name;
      const current=points.get(key)||{name,teamId,goals:0,assists:0,weight:0};
      if(value===2) current.goals++;
      else current.assists++;
      current.weight+=value;
      points.set(key,current);
    };

    for(const event of events){
      if(Number(event.period)!==period||event.event_type!=="goal") continue;
      const description=String(event.description||"");
      const parts=description.split("· Ass:");
      const scorer=parts[0].replace(/\s*\(\d+\)\s*$/,"").trim();
      add(contributorName(scorer),event.team_id,2);
      if(parts[1]){
        parts[1].split(",").forEach((assist)=>add(contributorName(assist.trim()),event.team_id,1));
      }
    }

    return [...points.values()].sort((a,b)=>
      b.weight-a.weight || b.goals-a.goals || a.name.localeCompare(b.name,"sv")
    )[0]||null;
  }

  function periodLabel(period) {
    if(period===4) return "OT";
    if(period===5) return "SO";
    return "P"+period;
  }

  function studioEditorialHtml(game) {
    if(game.id!==state.nextGame?.id) return '<article class="drawer-card"><strong>Underlag från tidigare match</strong><span>Aktuella NOTES och sparade pauspunkter visas när den kommande matchen är igång.</span></article>';
    const notes=currentEditorialNotes().filter((note)=>note.pinned);
    const points=aiWorkflowState().entries.filter((entry)=>entry.paused);
    return '<section class="pause-editorial"><h3>ATT TA UPP I PAUSEN · '+(notes.length+points.length)+'</h3><p>Matchens pinnade NOTES och dina sparade AI-punkter. Redaktionellt underlag.</p>'+
      notes.map((note)=>'<article class="drawer-card"><span>NOTES · '+esc(noteScopeLabel(note))+'</span><strong>'+playerTextMarkup(note.title||'Anteckning')+'</strong><span>'+playerTextMarkup(note.body)+'</span></article>').join('')+
      points.map((entry)=>'<article class="drawer-card"><span>SPARAD AI-PUNKT'+(entry.used?' · REDAN ANVÄND':'')+'</span><strong>'+esc(entry.point.text)+'</strong>'+aiSourcesHtml(entry.point)+'</article>').join('')+
      (!notes.length&&!points.length?'<div class="notes-empty"><span>Pinna en anteckning i NOTES eller välj SPARA TILL PAUS i AI för att samla punkter här.</span></div>':'')+'</section>';
  }

  function renderStudio() {
    const game=studioGame();
    if(!game){
      return '<article class="drawer-card"><strong>Ingen match att sammanfatta</strong><span>Studio-underlaget aktiveras när matchdata finns.</span></article>';
    }

    const events=studioEvents(game);
    const period=studioPeriod(game,events);
    const homeId=game.home_team_id;
    const awayId=game.away_team_id;
    const homeName=getTeamName(homeId);
    const awayName=getTeamName(awayId);
    const homeStats=studioStatsForTeam(game,homeId);
    const awayStats=studioStatsForTeam(game,awayId);
    const goals=periodGoalCounts(events,period,homeId,awayId);
    const overall=scoreAfterPeriod(events,period);
    const homeShots=periodStat(homeStats,"shots",period);
    const awayShots=periodStat(awayStats,"shots",period);
    const homePim=periodStat(homeStats,"pim",period);
    const awayPim=periodStat(awayStats,"pim",period);
    const periodEvents=events
      .filter((event)=>Number(event.period)===period&&(event.event_type==="goal"||event.event_type==="penalty"))
      .sort((a,b)=>Number(a.event_seconds||0)-Number(b.event_seconds||0));
    const ppGoals={
      home:periodEvents.filter((event)=>event.event_type==="goal"&&event.team_id===homeId&&String(event.strength||"").toUpperCase().startsWith("PP")).length,
      away:periodEvents.filter((event)=>event.event_type==="goal"&&event.team_id===awayId&&String(event.strength||"").toUpperCase().startsWith("PP")).length
    };
    const keyPlayer=periodKeyPlayer(events,period);
    const live=gameIsLive(game);
    const modeLabel=live?"AKTUELL MATCH":"TESTLÄGE · SENASTE MATCH";

    const periodResult=goals.home===goals.away
      ? "Perioden "+goals.home+"–"+goals.away
      : (goals.home>goals.away?homeName:awayName)+" vann perioden "+goals.home+"–"+goals.away;

    const shotText=homeShots!=null&&awayShots!=null
      ? "Skotten "+homeShots+"–"+awayShots+"."
      : "Periodskott saknas ännu.";

    const specialText=(ppGoals.home||ppGoals.away)
      ? "PP-mål "+ppGoals.home+"–"+ppGoals.away+
        (homePim!=null&&awayPim!=null?" · PIM "+homePim+"–"+awayPim+".":".")
      : "Inga PP-mål i perioden"+
        (homePim!=null&&awayPim!=null?". PIM "+homePim+"–"+awayPim+".":".");

    const keyText=keyPlayer
      ? keyPlayer.name+" · "+keyPlayer.goals+" mål · "+keyPlayer.assists+" assist"
      : "Ingen poängspelare sticker ut i eventdata för perioden.";

    const talkingPoints=[
      {
        tag:"PERIODBILD",
        title:periodResult,
        text:shotText+" Totalt efter perioden: "+homeName+" "+overall.home+"–"+overall.away+" "+awayName+"."
      },
      {
        tag:"SPECIAL TEAMS / DISCIPLIN",
        title:specialText,
        text:"Bygger på periodens mål, utvisningar och officiella periodstatistik."
      },
      {
        tag:"NYCKELSPELARE",
        title:keyText,
        text:keyPlayer?"Poängbidrag i periodens registrerade mål.":"Använd skottbild och matchhändelser som huvudspår."
      }
    ];

    const eventsHtml=periodEvents.length
      ? '<div class="studio-events">'+periodEvents.map((event)=>{
          const label=event.event_type==="goal"?"MÅL":"UTVISNING";
          return '<div class="studio-event '+event.event_type+'">' +
            '<div><span>'+esc(event.clock_display||"–")+'</span><b>'+label+'</b></div>' +
            '<strong>'+esc(event.team_id?getTeamName(event.team_id):"")+'</strong>' +
            '<p>'+playerTextMarkup(event.description,event.team_id)+'</p>' +
          '</div>';
        }).join("")+'</div>'
      : '<div class="drawer-card"><strong>Inga mål eller utvisningar i perioden</strong><span>Eventflödet innehåller inga sådana händelser ännu.</span></div>';

    return '<article class="studio-banner '+(live?"live":"")+'">' +
      '<div><span>'+esc(modeLabel)+'</span><h3>'+esc(periodLabel(period))+' · '+esc(homeName)+' – '+esc(awayName)+'</h3><label class="studio-period-control" for="studioPeriodSelect">PAUSKORT · PERIOD <select id="studioPeriodSelect">'+Array.from({length:studioAvailablePeriods(game,events)},(_,index)=>index+1).map((value)=>'<option value="'+value+'" '+(value===period?'selected':'')+'>'+esc(periodLabel(value))+'</option>').join('')+'</select></label></div>' +
      '<strong>'+esc(overall.home)+'–'+esc(overall.away)+'</strong>' +
    '</article>' +
    '<div class="studio-summary-grid">' +
      '<div><span>PERIOD</span><strong>'+esc(goals.home)+'–'+esc(goals.away)+'</strong><small>'+esc(periodLabel(period))+'</small></div>' +
      '<div><span>SKOTT</span><strong>'+esc(homeShots??"–")+'–'+esc(awayShots??"–")+'</strong><small>'+esc(periodLabel(period))+'</small></div>' +
      '<div><span>PP-MÅL</span><strong>'+esc(ppGoals.home)+'–'+esc(ppGoals.away)+'</strong><small>'+esc(periodLabel(period))+'</small></div>' +
      '<div><span>PIM</span><strong>'+esc(homePim??"–")+'–'+esc(awayPim??"–")+'</strong><small>'+esc(periodLabel(period))+'</small></div>' +
    '</div>' +
    '<div class="studio-section-title"><span>3 TALKING POINTS</span><small>VERIFIERAD DATA</small></div>' +
    '<div class="studio-talking-points">'+talkingPoints.map((point,index)=>
      '<article><b>'+String(index+1).padStart(2,"0")+'</b><div><span>'+esc(point.tag)+'</span><strong>'+playerTextMarkup(point.title)+'</strong><p>'+playerTextMarkup(point.text)+'</p></div></article>'
    ).join("")+'</div>' +
    '<div class="studio-section-title"><span>PERIODENS HÄNDELSER</span><small>'+esc(periodLabel(period))+'</small></div>' +
    eventsHtml+studioEditorialHtml(game);
  }

  function renderUpcomingGames() {
    const games = state.upcomingGames || [];
    if (!games.length) {
      return '<section class="upcoming-schedule">' +
        '<div class="upcoming-schedule-head"><span>KOMMANDE MATCHER</span><small>SCHEMA</small></div>' +
        '<div class="drawer-card"><strong>Inga kommande matcher</strong><span>Det finns inga framtida matcher importerade för laget just nu.</span></div>' +
      '</section>';
    }

    return '<section class="upcoming-schedule">' +
      '<div class="upcoming-schedule-head"><span>KOMMANDE MATCHER</span><small>NÄSTA ' + games.length + '</small></div>' +
      '<div class="upcoming-game-list">' +
        games.map((game, index) => {
          const home = state.teamById.get(game.home_team_id);
          const away = state.teamById.get(game.away_team_id);
          const active = game.id === state.nextGame?.id;
          const live = gameIsLive(game);
          const tag = live ? "LIVE" : active ? "NÄSTA" : "";
          return '<article class="upcoming-game' + (active ? ' active' : '') + (live ? ' live' : '') + '">' +
            '<div class="upcoming-game-time"><strong>' + esc(swedishDate(game.scheduled_start)) + '</strong>' +
              '<span>' + esc(game.venue_name || "Arena ej angiven") + '</span></div>' +
            '<div class="upcoming-game-teams">' +
              '<span>' + esc(home?.canonical_name || "Hemmalag") + '</span>' +
              '<b>–</b>' +
              '<span>' + esc(away?.canonical_name || "Bortalag") + '</span>' +
            '</div>' +
            (tag ? '<em>' + tag + '</em>' : '<em aria-hidden="true"></em>') +
          '</article>';
        }).join("") +
      '</div>' +
    '</section>';
  }

  function renderMatchCheck() {
    const lineup=officialLineupState();
    const teams=[state.focusTeam?.id,state.opponent?.id].filter(Boolean);
    const goalies=new Set((state.nextLineup?.players||[]).filter((row)=>row.position==='GK'&&teams.includes(row.team_id)).map((row)=>row.team_id));
    const live=gameIsLive(state.nextGame);
    const sourceAt=state.nextGame?.updated_at;
    const sourceAge=sourceAt?(Date.now()-new Date(sourceAt).getTime())/60000:null;
    const stale=live&&(sourceAge==null||!Number.isFinite(sourceAge)||sourceAge>5);
    const failed=Boolean(state.lastLiveRefreshError);
    const stamp=(iso)=>{const date=new Date(iso);return iso&&!Number.isNaN(date.getTime())?date.toLocaleString('sv-SE',{timeZone:'Europe/Stockholm',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'}):'Tid saknas';};
    const items=[
      ['Laguppställningar',lineup.ready?'Båda lagen klara':lineup.partial?'1 av 2 lag klara':'Inväntar officiella uppställningar',lineup.ready?'ready':'waiting'],
      ['Målvakter i officiell lineup',goalies.size===2?'Publicerade för båda lagen':goalies.size===1?'Publicerade för ett lag':'Inväntar publicering',goalies.size===2?'ready':'waiting'],
      ['Livedata',failed?'Uppdatering misslyckades':stale?'Källdata är fördröjd':live?state.currentEvents.length?'Matchhändelser finns':'Matchen startad · inväntar händelser':'Matchen har inte startat',failed||stale?'warn':live&&state.currentEvents.length?'ready':'waiting']
    ];
    return '<section class="match-check"><h3>MATCHCHECK</h3><div class="match-check-grid">'+items.map(([label,text,kind])=>'<article class="'+kind+'"><span>'+esc(label)+'</span><strong>'+esc(text)+'</strong></article>').join('')+'</div><p>Lineup uppdaterad: '+esc(stamp(lineup.updatedAt))+' · Matchkälla uppdaterad: '+esc(stamp(sourceAt))+'</p><p>Senaste lyckade kontroll: '+esc(stamp(state.lastLiveRefreshAt))+' · Målvaktslistan bekräftar inte vem som startar.</p><small><kbd>/</kbd> Spelarsök · <kbd>N</kbd> Ny anteckning · <kbd>Esc</kbd> Stäng panel</small></section>';
  }

  function updateMatchCheck() {
    const check=document.querySelector('.drawer.open .match-check');
    if(check) check.outerHTML=renderMatchCheck();
  }

  function renderDataHealth() {
    const official=officialLineupState();
    const lineupStatus=official.ready?["ready","OFFICIELL"]:official.partial?["warn","DELVIS"]
      : state.fallbackLineups.size ? ["warn","SENASTE"] : ["waiting","VÄNTAR"];
    const statsTotal=state.seasonPlayerStats.length+state.seasonGoalieStats.length+state.seasonSpecialTeams.length;
    const statsStatus=statsTotal
      ? (state.loadWarnings.some((item)=>/statistik|special/i.test(item.scope)) ? ["warn","DELVIS"] : ["ready","REDO"])
      : ["waiting","VÄNTAR"];
    const liveStatus=gameIsLive(state.nextGame)
      ? (state.currentEvents.length ? ["ready","LIVE"] : ["warn","STARTAD"])
      : (state.nextGame?.source_event_game_id ? ["ready","FÖRBEREDD"] : ["waiting","VÄNTAR"]);
    const items=[
      ["MATCH",state.nextGame?["ready","REDO"]:["waiting","VÄNTAR"]],
      ["KEDJOR",lineupStatus],
      ["STATISTIK",statsStatus],
      ["LIVE",liveStatus]
    ];
    const warning=state.loadWarnings.length
      ? '<article class="drawer-card data-warning"><strong>Delvis data</strong><span>'+esc(state.loadWarnings.length)+' sekundär'+(state.loadWarnings.length===1?" datakälla svarade inte.":"a datakällor svarade inte.")+' Resten av cockpiten visas som vanligt.</span></article>'
      : "";
    return '<div class="data-health">'+items.map(([label,status])=>
      '<div class="'+status[0]+'"><span>'+esc(label)+'</span><strong>'+esc(status[1])+'</strong></div>'
    ).join("")+'</div>'+warning;
  }

  function overviewRecentGames(games,teamId) {
    const rows=(games||[]).slice(0,5);
    if(!rows.length) return '<div class="overview-empty">Inga spelade matcher ännu.</div>';
    return '<div class="overview-recent">'+rows.map((game)=>{
      const home=game.home_team_id===teamId;
      const gf=Number(home?game.home_score:game.away_score);
      const ga=Number(home?game.away_score:game.home_score);
      const opponentId=home?game.away_team_id:game.home_team_id;
      const result=gf>ga?"V":gf<ga?"F":"O";
      return '<div class="overview-recent-row '+(result==="V"?"win":result==="F"?"loss":"tie")+'">'+
        '<b>'+esc(result)+'</b><span>'+esc(shortDateOnly(game.scheduled_start))+'</span>'+
        '<strong>'+esc(gf)+'–'+esc(ga)+'</strong><em>'+esc(getTeamName(opponentId))+'</em>'+
      '</div>';
    }).join("")+'</div>';
  }

  function overviewWatchPlayers(teamId) {
    const skaters=state.seasonPlayerStats
      .filter((row)=>row.team_id===teamId&&row.position!=="GK"&&Number(row.games_played||0)>0)
      .sort((a,b)=>
        Number(b.points||0)-Number(a.points||0) ||
        Number(b.goals||0)-Number(a.goals||0) ||
        Number(b.shots||0)-Number(a.shots||0)
      ).slice(0,2);
    const goalie=leadingGoalie(teamId);
    const rows=[...skaters,...(goalie?[goalie]:[])];
    if(!rows.length) return '<div class="overview-empty">Väntar på spelarstatistik.</div>';

    return '<div class="overview-watch-list">'+rows.map((row)=>{
      const isGoalie=state.seasonGoalieStats.includes(row);
      const profile=state.playerProfiles.get(row.player_id)||null;
      const age=ageOn(profile?.birth_date,state.nextGame?.scheduled_start);
      if(isGoalie){
        const recent=aggregateRecentGoalie(row);
        return '<div class="overview-watch-row"><b>#'+esc(row.jersey_number??"–")+'</b><div><strong>'+
          playerCardLink(row)+'</strong><span>'+
          esc([age!=null?age+" år":null,"MV",formatPct(row.save_pct),row.gaa!=null?"GAA "+Number(row.gaa).toLocaleString("sv-SE",{maximumFractionDigits:2}):null].filter(Boolean).join(" · "))+
          '</span><small>S5 '+esc(recent.games)+' GP · '+esc(formatPct(recent.savePct))+' SV%</small></div></div>';
      }
      const recent=aggregateRecentPlayer(row);
      const seasonLine=Number(row.goals||0)+"+"+Number(row.assists||0)+" · "+Number(row.points||0)+" P";
      const extra=[
        age!=null?age+" år":null,
        row.position||null,
        "Säsong "+seasonLine,
        row.power_play_goals!=null?"PP-mål "+Number(row.power_play_goals||0):null
      ].filter(Boolean).join(" · ");
      return '<div class="overview-watch-row"><b>#'+esc(row.jersey_number??"–")+'</b><div><strong>'+
        playerCardLink(row)+'</strong><span>'+esc(extra)+
        '</span><small>S5 '+esc(recent.games)+' GP · '+esc(recent.goals)+'+'+esc(recent.assists)+' · '+esc(recent.points)+' P'+
        (profile?.youth_club?' · moderklubb '+esc(profile.youth_club):'')+'</small></div></div>';
    }).join("")+'</div>';
  }

  function renderPregameCockpit() {
    if(!state.nextGame||!state.focusTeam||!state.opponent) return "";
    const game=state.nextGame;
    const focusStanding=state.standingsByTeam.get(state.focusTeam.id);
    const oppStanding=state.standingsByTeam.get(state.opponent.id);
    const focusForm=formSummary(state.focusForm,state.focusTeam.id);
    const oppForm=formSummary(state.opponentForm,state.opponent.id);
    const h=state.h2hGames.length?h2hSummary():null;
    const latestH2h=state.h2hGames[0]||null;
    const latestH2hScore=latestH2h?h2hScoreFor(latestH2h,state.focusTeam.id):null;
    const stories=buildInsightFacts().filter((fact)=>fact.story).sort((a,b)=>b.score-a.score).slice(0,3);

    return '<section class="pregame-cockpit">'+
      '<div class="pregame-head"><span>SÄNDNINGSKORT</span><strong>'+esc(state.focusTeam.canonical_name)+' – '+esc(state.opponent.canonical_name)+'</strong><small>'+
        esc(swedishDate(game.scheduled_start))+' · '+esc(game.venue_name||"Arena ej angiven")+'</small></div>'+
      '<div class="pregame-grid">'+
        '<article class="fact-card"><span>TABELL</span>'+factBodyHtml({id:'standings'})+'</article>'+
        '<article class="fact-card"><span>FORM · S5</span>'+factBodyHtml({id:'form'})+'</article>'+
        '<article><span>H2H</span><strong>'+(h?esc(h.focusWins)+'–'+esc(h.opponentWins)+' i vinster':'Ingen importerad historik')+'</strong><small>'+
          (latestH2h?'Senast '+esc(latestH2hScore.gf)+'–'+esc(latestH2hScore.ga)+' · '+esc(shortDateOnly(latestH2h.scheduled_start)):'Väntar på historik')+'</small></article>'+
        '<article><span>DATA INFÖR MATCH</span><strong>'+(state.nextLineup?'Officiell lineup klar':'Senaste kända kedjor')+'</strong><small>'+
          esc(league.sourceLabel)+' · livecollectorn tar över när matchdata publiceras</small></article>'+
      '</div>'+
      '<div class="pregame-columns">'+
        '<section><h3>SENASTE MATCHER · '+esc(state.focusTeam.canonical_name)+'</h3>'+overviewRecentGames(state.focusForm,state.focusTeam.id)+'</section>'+
        '<section><h3>SENASTE MATCHER · '+esc(state.opponent.canonical_name)+'</h3>'+overviewRecentGames(state.opponentForm,state.opponent.id)+'</section>'+
      '</div>'+
      '<div class="pregame-columns watch">'+
        '<section><h3>HÅLL KOLL PÅ · '+esc(state.focusTeam.canonical_name)+'</h3>'+overviewWatchPlayers(state.focusTeam.id)+'</section>'+
        '<section><h3>HÅLL KOLL PÅ · '+esc(state.opponent.canonical_name)+'</h3>'+overviewWatchPlayers(state.opponent.id)+'</section>'+
      '</div>'+
      '<section class="pregame-stories"><h3>VIKTIGA VINKLAR</h3>'+
        (stories.length?stories.map((fact)=>'<article><span>'+esc(fact.tag)+'</span><strong>'+playerTextMarkup(fact.title)+'</strong><small>'+playerTextMarkup(fact.text)+'</small></article>').join("")
          :'<div class="overview-empty">Väntar på verifierade storylines.</div>')+
      '</section>'+
    '</section>';
  }

  function renderMatchOverview() {
    const cards = panels.match.cards || [];
    const rest = cards.slice(1).map(([title, text]) =>
      '<article class="drawer-card"><strong>' + esc(title) + '</strong><span>' + esc(text) + '</span></article>'
    ).join("");
    return renderMatchCheck() + renderPregameCockpit() + renderDataHealth() + renderUpcomingGames() + '<section><h3>ÖVRIGA MATCHER · SAMMA SERIE OCH MATCHDAG</h3><div data-league-board>'+leagueMatchesHtml()+'</div></section>' + rest;
  }

  function dashboardNotesHtml() {
    const notes=currentEditorialNotes().filter(note=>note.is_active!==false).slice().sort((a,b)=>Number(Boolean(b.pinned))-Number(Boolean(a.pinned))||String(b.updated_at||b.created_at||'').localeCompare(String(a.updated_at||a.created_at||'')));
    return '<button type="button" data-dashboard-open="notes">Skriv / redigera anteckningar</button>'+(notes.length?notes.map(note=>'<article class="note-card"><small>'+esc(noteScopeLabel(note))+(note.pinned?' · PINNAD':'')+'</small>'+(note.title?'<h3>'+esc(note.title)+'</h3>':'')+'<p>'+playerTextMarkup(note.body)+'</p></article>').join(''):'<p>Inga anteckningar ännu. Lägg till dina pratpunkter i Notes.</p>');
  }
  function dashboardPlayersHtml() {
    if(!state.focusTeam||!state.opponent)return '<p>Välj en match först.</p>';
    return '<label>Visa lag<select data-dashboard-player-team><option value="both">Båda lagen</option>'+[state.focusTeam,state.opponent].map((team,i)=>'<option value="'+i+'">'+esc(team.canonical_name)+'</option>').join('')+'</select></label>'+[state.focusTeam,state.opponent].map((team,i)=>{
      const rows=state.seasonPlayerStats.filter(row=>row.team_id===team.id&&row.position!=='GK').slice().sort((a,b)=>Number(b.points||0)-Number(a.points||0));
      return '<section data-dashboard-player-group="'+i+'"><h3>'+esc(team.canonical_name)+' · Säsong</h3>'+(rows.length?'<table class="dashboard-player-table"><thead><tr><th>Spelare</th><th title="Matcher">M</th><th>Mål</th><th>Ass</th><th>P</th></tr></thead><tbody>'+rows.map(row=>'<tr><td><b>#'+esc(row.jersey_number??'–')+'</b> '+playerCardLink(row)+'</td><td>'+esc(row.games_played??0)+'</td><td>'+esc(row.goals??0)+'</td><td>'+esc(row.assists??0)+'</td><td><strong>'+esc(row.points??0)+'</strong></td></tr>').join('')+'</tbody></table>':'<p>Spelarstatistik har inte publicerats.</p>')+'</section>';
    }).join('');
  }

  function renderDrawer(key) {
    const searchFocus=key==='players'&&document.activeElement?.id==='playerSearchInput'
      ? {start:document.activeElement.selectionStart,end:document.activeElement.selectionEnd}:null;
    const changedPanel=drawer.dataset.panel!==key;
    drawer.dataset.panel=key;
    document.getElementById('printLineups').hidden=!['lines','players','match','notes','ai'].includes(key);
    document.getElementById('printLineups').textContent=key==='ai'?'Generera utskriftsblad':'Skriv ut';
    const data = panels[key] || panels.match;
    drawerKicker.textContent = data.kicker;
    drawerTitle.textContent = data.title;

    const statsWide = key === "players" || key === "goalies";
    const fullWork = key === "lines" || key === "players";
    const medium = key === "prints" || key === "match" || key === "goalies" || key === "story" || key === "h2h" || key === "studio" || key === "notes" || key === "ai" || key === "account";
    drawer.classList.remove("wide","medium","full-work","ai-work");
    drawer.classList.toggle("stats-wide", statsWide);
    drawer.classList.toggle("full-work", fullWork);
    drawer.classList.toggle("medium", medium);
    drawer.classList.toggle("ai-work", key === "ai");
    if (key === "prints") {
      drawerBody.innerHTML=printCenter.render();
      printCenter.bind(drawerBody);
    } else if (key === "lines") {
      drawerBody.innerHTML = renderLineups();
      drawerBody.querySelectorAll('[data-edit-lineup]').forEach(button=>button.onclick=()=>editPersonalLineup(button.dataset.editLineup));
    } else if (key === "players") {
      drawerBody.innerHTML =
        playerSearchHtml()+
        '<article class="drawer-card stats-intro"><strong>'+(gameIsLive(state.nextGame)?"LIVE + säsong + senaste 5":"Säsong + senaste 5")+'</strong><span>'+(gameIsLive(state.nextGame)?"LIVE-raden kommer från pågående officiell matchstatistik när "+esc(league.sourceLabel)+" publicerar den. ":"")+'Säsongstotalen kommer direkt från '+esc(league.sourceLabel)+'. S5 räknas från de matchrapporter som faktiskt är publicerade.</span></article>' +
        individualReportNotice("players") +
        '<div class="stats-team-grid players-grid">' + renderPlayerStats() + '</div>';
      bindPlayerSearch();
      bindPlayerStatSort();
      if(searchFocus){
        const input=document.getElementById('playerSearchInput');
        input.focus();input.setSelectionRange(searchFocus.start,searchFocus.end);
      }
    } else if (key === "goalies") {
      drawerBody.innerHTML =
        '<article class="drawer-card stats-intro"><strong>'+(gameIsLive(state.nextGame)?"LIVE + säsong + senaste 5":"Säsong + senaste 5")+'</strong><span>'+(gameIsLive(state.nextGame)?"LIVE-raden uppdateras från pågående officiell målvaktsstatistik när den finns. ":"")+'SV%, GAA och record kommer från '+esc(league.sourceLabel)+'. S5 räknas från de matchrapporter som faktiskt är publicerade.</span></article>' +
        individualReportNotice("goalies") +
        '<div class="stats-team-grid goalies-grid">' + renderGoalieStats() + '</div>';
    } else if (key === "special") {
      drawerBody.innerHTML = renderSpecialTeams();
    } else if (key === "story") {
      drawerBody.innerHTML = renderStorylines();
    } else if (key === "h2h") {
      drawerBody.innerHTML = renderH2H();
    } else if (key === "studio") {
      drawerBody.innerHTML = renderStudio();
      document.getElementById('studioPeriodSelect')?.addEventListener('change',(event)=>{
        state.studioSelection={gameId:studioGame().id,period:Number(event.target.value)};
        renderDrawer('studio');
      });
    } else if (key === "notes") {
      if(changedPanel && window.innerWidth<=760) state.noteEditorOpen=true;
      drawerBody.innerHTML = renderNotes();
      bindNotesUi();
    } else if (key === "ai") {
      drawerBody.innerHTML = renderAi();
      bindAiUi();
    } else if (key === "account") {
      drawerBody.innerHTML = renderAccount();
      bindAccountUi();
    } else if (key === "match") {
      drawerBody.innerHTML = renderMatchOverview();
    } else {
      drawerBody.innerHTML = data.cards.map(([title, text]) =>
        '<article class="drawer-card"><strong>' + esc(title) + '</strong><span>' + esc(text) + '</span></article>'
      ).join("");
    }
    if(changedPanel) drawerBody.scrollTop=0;
    setDrawerOpen(true);
  }

  async function loadForm(teamId) {
    const { data, error } = await client.from("games")
      .select("id,scheduled_start,home_team_id,away_team_id,home_score,away_score,venue_name,status")
      .eq("competition_id", state.competition.id)
      .eq("status", "final")
      .or("home_team_id.eq." + teamId + ",away_team_id.eq." + teamId)
      .order("scheduled_start", { ascending: false })
      .limit(5);
    if (error) throw error;
    return data || [];
  }

  async function loadBaseData() {
    if(!client) throw new Error("Supabase-klienten kunde inte startas.");

    const {data:competitions,error:compError}=await client.from("competitions")
      .select("id,name,season_label,group_name,updated_at,source_competition_id")
      .eq("source",league.sourceKey);
    if(compError) throw compError;
    state.competitionById=new Map((competitions||[]).map((row)=>[row.id,row]));

    const leagueCompetitions=(competitions||[])
      .filter((row)=>league.competitionSourceIds.includes(String(row.source_competition_id)));
    if(leagueCompetitions.length<league.expectedCompetitionCount){
      throw new Error(league.displayName+" är inte färdigimporterad ännu ("+leagueCompetitions.length+"/"+league.expectedCompetitionCount+" serier).");
    }

    const competitionIds=leagueCompetitions.map((row)=>row.id);
    const [
      {data:teams,error:teamError},
      {data:rosters,error:rosterError},
      {data:standingSnapshots,error:standingSnapshotsError}
    ]=await Promise.all([
      client.from("teams").select("id,canonical_name,short_name,logo_url,logo_source,logo_source_url"),
      client.from("team_rosters").select("team_id,competition_id")
        .in("competition_id",competitionIds).eq("is_active",true),
      client.from("standings_snapshots")
        .select("id,competition_id,fetched_at")
        .in("competition_id",competitionIds)
        .order("fetched_at",{ascending:false})
    ]);
    if(teamError) throw teamError;
    if(rosterError) throw rosterError;
    if(standingSnapshotsError) throw standingSnapshotsError;

    state.teams=teams||[];
    state.teamById=new Map(state.teams.map((team)=>[team.id,team]));
    state.teamByName=new Map(state.teams.map((team)=>[team.canonical_name,team]));
    state.teamCompetitionByTeam=new Map();
    for(const row of rosters||[]){
      const competition=state.competitionById.get(row.competition_id);
      if(competition&&!state.teamCompetitionByTeam.has(row.team_id)){
        state.teamCompetitionByTeam.set(row.team_id,competition);
      }
    }

    const latestSnapshotByCompetition=new Map();
    for(const snapshot of standingSnapshots||[]){
      if(!latestSnapshotByCompetition.has(snapshot.competition_id)){
        latestSnapshotByCompetition.set(snapshot.competition_id,snapshot.id);
      }
    }
    const snapshotIds=[...latestSnapshotByCompetition.values()];
    if(snapshotIds.length){
      const {data:standingRows,error:standingRowsError}=await client.from("standings_snapshot_rows")
        .select("snapshot_id,team_id")
        .in("snapshot_id",snapshotIds);
      if(standingRowsError) throw standingRowsError;
      const competitionBySnapshot=new Map(
        [...latestSnapshotByCompetition.entries()].map(([competitionId,snapshotId])=>[snapshotId,competitionId])
      );
      for(const row of standingRows||[]){
        const competitionId=competitionBySnapshot.get(row.snapshot_id);
        const competition=state.competitionById.get(competitionId);
        if(competition&&!state.teamCompetitionByTeam.has(row.team_id)){
          state.teamCompetitionByTeam.set(row.team_id,competition);
        }
      }
    }

    state.competitionTeams=state.teams.filter((team)=>state.teamCompetitionByTeam.has(team.id));
    state.competition=null;

    state.selectedTeamSlug=requestedTeamSlug();
    if(!state.selectedTeamSlug){
      try{
        const pending=localStorage.getItem(AUTH_PENDING_TEAM_KEY)||"";
        if(pending){
          state.selectedTeamSlug=pending;
          const url=new URL(window.location.href);
          url.searchParams.set("team",pending);
          history.replaceState(null,"",url.pathname+url.search+url.hash);
        }
      }catch{}
    }
    state.selectedTeam=state.selectedTeamSlug
      ? state.competitionTeams.find((team)=>teamSlug(team.canonical_name)===state.selectedTeamSlug)||null
      : null;
    state.selectedCompetition=state.selectedTeam
      ? state.teamCompetitionByTeam.get(state.selectedTeam.id)||null
      : null;
    state.competition=state.selectedCompetition;

    if(state.selectedTeamSlug&&!state.selectedTeam){
      state.selectedTeamSlug="";
      state.selectedCompetition=null;
      history.replaceState(null,"",window.location.pathname);
    }
  }

  async function routeApp() {
    updateAuthButton();

    if(!state.authUser||!canAccessLeague()){
      renderLeagueHome();
      return;
    }

    if(!state.baseDataLoaded){
      try{
        await ensureLeagueBaseData();
        normalizeTeamSelectionForAccess();
      }catch(error){
        console.error("League base load failed",error);
        showLoadError(error);
        return;
      }
    }

    if(!state.selectedTeam){
      renderLeagueHome();
      return;
    }

    if(!canAccessTeam(state.selectedTeam.id)){
      renderLeagueHome();
      return;
    }

    state.access=effectiveAccessForTeam(state.selectedTeam.id);
    if(!state.teamDataLoaded){
      if(state.teamLoading) return;
      showTeamLoading();
      try{
        await loadData();
      }catch(error){
        console.error("Team cockpit load failed",error);
        showTeamLoadError(error);
      }
      return;
    }

    if(!state.nextGame){
      renderNoMatchWorkspace();
      return;
    }
    showCockpit();
    render();
  }

  async function selectTeamMatch(competitionId,teamId) {
    const fields="id,scheduled_start,home_team_id,away_team_id,venue_name,status,period,clock_display,home_score,away_score,source_game_id,source_event_game_id,game_number,updated_at";
    const {data:upcoming,error}=await client.from("games").select(fields)
      .eq("competition_id",competitionId).neq("status","final")
      .or("home_team_id.eq."+teamId+",away_team_id.eq."+teamId)
      .gte("scheduled_start",new Date(Date.now()-8*60*60*1000).toISOString())
      .order("scheduled_start",{ascending:true}).limit(5);
    if(error) throw error;
    if(upcoming?.length) return {game:upcoming[0],upcoming};
    const {data:latest,error:latestError}=await client.from("games").select(fields)
      .eq("competition_id",competitionId).eq("status","final")
      .or("home_team_id.eq."+teamId+",away_team_id.eq."+teamId)
      .order("scheduled_start",{ascending:false}).limit(1).maybeSingle();
    if(latestError) throw latestError;
    return {game:latest||null,upcoming:[]};
  }

  async function loadNoMatchTeamData() {
    const teamId=state.focusTeam.id;
    const competitionId=state.competition.id;
    const [players,goalies,special]=await Promise.all([
      client.from("player_season_stats").select("team_id,player_id,source_name,jersey_number,position,games_played,goals,assists,points").eq("competition_id",competitionId).eq("team_id",teamId),
      client.from("goalie_season_stats").select("team_id,player_id,source_name,jersey_number,games_played,save_pct,gaa").eq("competition_id",competitionId).eq("team_id",teamId),
      client.from("team_special_teams_stats").select("team_id,games_played,pp_pct,pk_pct").eq("competition_id",competitionId).eq("team_id",teamId)
    ]);
    state.seasonPlayerStats=optionalData(players,"Spelarstatistik",[]);
    state.seasonGoalieStats=optionalData(goalies,"Målvaktsstatistik",[]);
    state.seasonSpecialTeams=optionalData(special,"Special teams",[]);
    state.opponent=null;
    state.teamDataLoaded=true;
    state.teamLoading=false;
    renderNoMatchWorkspace();
  }

  function renderNoMatchWorkspace() {
    setRouteScreen("home");
    removeTeamToolbar();
    document.title=state.focusTeam.canonical_name+" · Commentator Cockpit";
    document.querySelector(".league-home-hero h2").textContent=state.focusTeam.canonical_name;
    document.querySelector(".league-home-hero p").textContent="Ingen match är importerad för laget i den här serien ännu. Anteckningar och tillgänglig säsongsstatistik kan användas som vanligt.";
    const rows=state.seasonPlayerStats.map((row)=>'<article class="drawer-card"><strong>'+playerCardLink(row)+'</strong><span>'+esc(row.games_played??"–")+' matcher · '+esc(row.goals??"–")+' mål · '+esc(row.assists??"–")+' assist · '+esc(row.points??"–")+' poäng</span></article>').join("");
    const goalies=state.seasonGoalieStats.map((row)=>'<article class="drawer-card"><strong>'+playerCardLink(row)+'</strong><span>'+esc(row.games_played??"–")+' matcher · SV% '+esc(formatPct(row.save_pct))+' · GAA '+esc(row.gaa??"–")+'</span></article>').join("");
    const special=state.seasonSpecialTeams.map((row)=>'<article class="drawer-card"><strong>Special teams</strong><span>PP '+esc(formatPct(row.pp_pct))+' · BP '+esc(formatPct(row.pk_pct))+'</span></article>').join("");
    document.getElementById("teamGrid").innerHTML='<section class="league-access-gate"><span>LAGARBETSYTA</span><strong>Ingen kommande match</strong><div class="league-gate-actions"><button type="button" id="noMatchNotes">ÖPPNA ANTECKNINGAR</button><button type="button" id="noMatchReload">UPPDATERA MATCHER</button></div>'+rows+goalies+special+(!rows&&!goalies&&!special?'<p>Ingen säsongsstatistik är importerad ännu.</p>':'')+'</section>';
    document.getElementById("noMatchNotes").addEventListener("click",()=>renderDrawer("notes"));
    document.getElementById("noMatchReload").addEventListener("click",()=>window.location.reload());
    setSyncStatus(state.loadWarnings.length?"warn":"ok","Lagarbetsyta · ingen match importerad");
  }

  async function loadData() {
    if (!client) throw new Error("Supabase-klienten kunde inte startas.");
    state.loadWarnings=[];
    state.teamLoadError="";
    state.lastLiveRefreshError="";
    state.notes=loadLocalNotes();

    const competition=state.selectedCompetition;
    if(!competition) throw new Error("Serie saknas för valt "+league.displayName+"-lag.");
    state.competition=competition;

    const { data: teams, error: teamError } = await client.from("teams")
      .select("id,canonical_name,short_name,logo_url,logo_source,logo_source_url");
    if (teamError) throw teamError;
    state.teams = teams || [];
    state.teamById = new Map(state.teams.map((team) => [team.id, team]));
    state.teamByName = new Map(state.teams.map((team) => [team.canonical_name, team]));
    state.focusTeam = state.selectedTeam
      ? state.teamById.get(state.selectedTeam.id)
      : null;
    if (!state.focusTeam) throw new Error("Valt lag saknas i importerad data.");

    const matchSelection=await selectTeamMatch(competition.id,state.focusTeam.id);
    state.upcomingGames=matchSelection.upcoming;
    state.nextGame=matchSelection.game;
    if(!state.nextGame){
      await loadNoMatchTeamData();
      return;
    }

    const opponentId = state.nextGame.home_team_id === state.focusTeam.id
      ? state.nextGame.away_team_id
      : state.nextGame.home_team_id;
    state.opponent = state.teamById.get(opponentId);
    if (!state.opponent) throw new Error("Motståndarlaget saknas.");

    const { data: focusHistory, error: h2hError } = await client.from("games")
      .select("id,competition_id,scheduled_start,home_team_id,away_team_id,home_score,away_score,venue_name,status,source_event_game_id")
      .eq("status","final")
      .or("home_team_id.eq."+state.focusTeam.id+",away_team_id.eq."+state.focusTeam.id)
      .order("scheduled_start",{ascending:false})
      .limit(150);
    if (h2hError) recordLoadWarning("H2H-historik",h2hError);
    state.h2hGames = (h2hError ? [] : (focusHistory || []))
      .filter((game) =>
        (game.home_team_id === state.focusTeam.id && game.away_team_id === state.opponent.id) ||
        (game.home_team_id === state.opponent.id && game.away_team_id === state.focusTeam.id)
      )
      .sort((a,b)=>new Date(b.scheduled_start).getTime()-new Date(a.scheduled_start).getTime());

    const { data: latestSnapshot, error: snapError } = await client.from("standings_snapshots")
      .select("id,fetched_at")
      .eq("competition_id", competition.id)
      .order("fetched_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (snapError) recordLoadWarning("Tabell",snapError);

    state.standings=[];
    state.standingsByTeam=new Map();
    if (!snapError && latestSnapshot) {
      const { data: standings, error: standingsError } = await client.from("standings_snapshot_rows")
        .select("team_id,rank,games_played,wins,ties,losses,goals_for,goals_against,goal_diff,points")
        .eq("snapshot_id", latestSnapshot.id)
        .order("rank", { ascending: true });
      if (standingsError) {
        recordLoadWarning("Tabellrader",standingsError);
      } else {
        state.standings = standings || [];
        state.standingsByTeam = new Map(state.standings.map((row) => [row.team_id, row]));
      }
    }

    const rosterResult = await client.from("team_rosters")
      .select("team_id,player_id,jersey_number,position,source_name,is_active")
      .eq("competition_id", competition.id)
      .in("team_id", [state.focusTeam.id, state.opponent.id])
      .order("jersey_number", { ascending: true });
    const identityRosterRows=optionalData(rosterResult,"Trupper",[]);
    const rosterRows=identityRosterRows.filter(row=>row.is_active===true);

    const playerIds = [...new Set(identityRosterRows.map((row) => row.player_id).filter(Boolean))];
    let playerMap = new Map();
    if (playerIds.length) {
      const { data: players, error: playerError } = await client.from("players")
        .select("id,display_name,birth_date,nationality_code,shoots_catches,primary_position,height_cm,weight_kg,youth_club")
        .in("id", playerIds);
      if (playerError) {
        recordLoadWarning("Spelarprofiler",playerError);
      } else {
        playerMap = new Map((players || []).map((player) => [player.id, player]));
      }
    }
    state.playerProfiles = playerMap;
    state.searchRoster = rosterRows || [];
    state.roster = (rosterRows || [])
      .filter((row) => row.team_id === state.focusTeam.id)
      .map((row) => ({ ...row, player: playerMap.get(row.player_id) || null }));

    const [focusForm, opponentForm] = await Promise.all([
      optionalLoad("Form · "+state.focusTeam.canonical_name,()=>loadForm(state.focusTeam.id),[]),
      optionalLoad("Form · "+state.opponent.canonical_name,()=>loadForm(state.opponent.id),[])
    ]);
    state.focusForm = focusForm.filter((game)=>
      game.home_team_id===state.focusTeam.id || game.away_team_id===state.focusTeam.id
    );
    state.opponentForm = opponentForm.filter((game)=>
      game.home_team_id===state.opponent.id || game.away_team_id===state.opponent.id
    );
    state.latestFocusGame = state.focusForm[0] || null;

    const [nextLineup, focusFallbackLineup, opponentFallbackLineup] = await Promise.all([
      optionalLoad("Kedjor · nästa match",()=>loadLineup(state.nextGame),null),
      optionalLoad("Kedjor · "+state.focusTeam.canonical_name,()=>loadLineup(state.focusForm[0]),null),
      optionalLoad("Kedjor · "+state.opponent.canonical_name,()=>loadLineup(state.opponentForm[0]),null)
    ]);
    lineupChanges=[]; lineupChangedAt=null;
    state.nextLineup = nextLineup;
    await loadPersonalLineups();
    renderLineupNotice();
    state.fallbackLineups = new Map();
    if (focusFallbackLineup) state.fallbackLineups.set(state.focusTeam.id, focusFallbackLineup);
    if (opponentFallbackLineup) state.fallbackLineups.set(state.opponent.id, opponentFallbackLineup);

    const focusTeamIds = [state.focusTeam.id, state.opponent.id];
    const recentGameIds = [...new Set([...state.focusForm, ...state.opponentForm].map((game) => game.id))];

    const statGameIds = [...new Set([...recentGameIds, state.nextGame.id])];

    const [seasonPlayerResult, seasonGoalieResult, specialSeasonResult, teamGameStatsResult] = await Promise.all([
      client.from("player_season_stats")
        .select("team_id,player_id,source_name,jersey_number,position,games_played,goals,assists,points,pim,plus_minus,game_winning_goals,power_play_goals,shorthanded_goals,shots,shooting_pct,faceoff_wins,faceoff_losses,faceoff_total,faceoff_pct")
        .eq("competition_id", competition.id)
        .in("team_id", focusTeamIds),
      client.from("goalie_season_stats")
        .select("team_id,player_id,source_name,jersey_number,games_played,minutes_played_seconds,goals_against,saves,shots_against,save_pct,gaa,shutouts,wins,losses")
        .eq("competition_id", competition.id)
        .in("team_id", focusTeamIds),
      client.from("team_special_teams_stats")
        .select("team_id,games_played,pp_rank,pp_opportunities,pp_goals,pp_pct,pp_seconds,pk_rank,pk_opportunities,pk_goals_against,pk_pct,pk_seconds,shorthanded_goals_for,shorthanded_goals_against")
        .eq("competition_id", competition.id)
        .in("team_id", focusTeamIds),
      client.from("team_game_stats")
        .select("game_id,team_id,goals,shots,saves,pim,period_stats,power_play_opportunities,power_play_goals,power_play_pct,power_play_seconds,penalty_kill_opportunities,penalty_kill_goals_against,penalty_kill_pct,source_fragment")
        .in("game_id", statGameIds)
        .in("team_id", focusTeamIds)
    ]);
    state.seasonPlayerStats = uniqueSeasonStatRows(optionalData(seasonPlayerResult,"Spelarstatistik",[]),identityRosterRows);
    state.seasonGoalieStats = uniqueSeasonStatRows(optionalData(seasonGoalieResult,"Målvaktsstatistik",[]),identityRosterRows);
    state.seasonSpecialTeams = optionalData(specialSeasonResult,"Special teams",[]);
    state.teamGameStats = optionalData(teamGameStatsResult,"Matchstatistik",[]);

    if (recentGameIds.length) {
      const [recentPlayerResult, recentGoalieResult] = await Promise.all([
        client.from("player_game_stats")
          .select("game_id,team_id,player_id,source_name,jersey_number,position,goals,assists,points,plus_minus,pim,shots,faceoff_wins,faceoff_losses,faceoff_pct")
          .in("game_id", recentGameIds),
        client.from("goalie_game_stats")
          .select("game_id,team_id,player_id,source_name,jersey_number,shots_against,goals_against,saves,save_pct,minutes_played_seconds,gaa")
          .in("game_id", recentGameIds)
      ]);
      state.recentPlayerStats = optionalData(recentPlayerResult,"Senaste spelarstatistik",[]);
      state.recentGoalieStats = optionalData(recentGoalieResult,"Senaste målvaktsstatistik",[]);
    } else {
      state.recentPlayerStats = [];
      state.recentGoalieStats = [];
    }

    const [currentPlayerResult,currentGoalieResult]=await Promise.all([
      client.from("player_game_stats")
        .select("game_id,team_id,player_id,source_name,jersey_number,position,goals,assists,points,plus_minus,pim,shots,faceoff_wins,faceoff_losses,faceoff_pct")
        .eq("game_id",state.nextGame.id),
      client.from("goalie_game_stats")
        .select("game_id,team_id,player_id,source_name,jersey_number,shots_against,goals_against,saves,save_pct,minutes_played_seconds,gaa")
        .eq("game_id",state.nextGame.id)
    ]);
    state.currentPlayerStats=optionalData(currentPlayerResult,"Aktuell spelarstatistik",[]);
    state.currentGoalieStats=optionalData(currentGoalieResult,"Aktuell målvaktsstatistik",[]);

    if (state.latestFocusGame) {
      state.latestPlayerStats = state.recentPlayerStats.filter((row) => row.game_id === state.latestFocusGame.id);
      state.latestGoalieStats = state.recentGoalieStats.filter((row) => row.game_id === state.latestFocusGame.id);
    }

    if (state.latestFocusGame) {
      const { data: events, error: eventsError } = await client.from("game_events")
        .select("id,period,clock_display,event_seconds,event_type,team_id,strength,home_score,away_score,description")
        .eq("game_id", state.latestFocusGame.id)
        .eq("is_active", true)
        .order("event_seconds", { ascending: false })
        .order("ordinal", { ascending: true })
        .limit(100);
      if (eventsError) {
        recordLoadWarning("Senaste matchhändelser",eventsError);
        state.latestEvents=[];
      } else {
        state.latestEvents = events || [];
      }
    } else {
      state.latestEvents=[];
    }

    state.currentEvents = [];
    if (gameIsLive(state.nextGame)) {
      const { data: currentEvents, error: currentEventsError } = await client.from("game_events")
        .select("id,period,clock_display,event_seconds,event_type,team_id,strength,home_score,away_score,description")
        .eq("game_id", state.nextGame.id)
        .eq("is_active", true)
        .order("event_seconds", { ascending: false })
        .order("ordinal", { ascending: true })
        .limit(100);
      if (currentEventsError) {
        recordLoadWarning("Live-händelser",currentEventsError);
      } else {
        state.currentEvents = currentEvents || [];
      }
    }

    if (state.latestFocusGame) {
      const { data: teamStats, error: teamStatsError } = await client.from("team_game_stats")
        .select("team_id,goals,shots,saves,save_pct,pim,power_play_pct,power_play_seconds,period_stats,source_fragment")
        .eq("game_id", state.latestFocusGame.id);
      if (teamStatsError) {
        recordLoadWarning("Senaste matchstatistik",teamStatsError);
        state.latestTeamStats=new Map();
      } else {
        state.latestTeamStats = new Map((teamStats || []).map((row) => [row.team_id, row]));
      }
    } else {
      state.latestTeamStats=new Map();
    }

    panels.live.cards = [
      ["Matchcollector", state.latestEvents.length + " händelser lästa från senaste "+state.focusTeam.canonical_name+"-matchen."],
      ["Spelardata", state.seasonPlayerStats.filter((row) => row.position !== "GK").length + " säsongsrader · " + state.recentPlayerStats.length + " S5-matchrader."],
      ["Special teams", state.seasonSpecialTeams.length + " säsongsrader · " + state.teamGameStats.filter((row) => row.power_play_opportunities != null).length + " matchrader."],
      ["Nästa match-ID", state.nextGame.source_event_game_id
        ? "Live-/rapport-ID: " + state.nextGame.source_event_game_id
        : "Schema-ID " + (state.nextGame.game_number || "saknas") + " är känt. Live-ID väntas senare."],
      ["Datakvalitet", state.loadWarnings.length
        ? state.loadWarnings.length + " sekundär" + (state.loadWarnings.length===1?" datakälla":"a datakällor") + " saknas just nu. Övrig data visas."
        : "Alla efterfrågade datalager svarade."]
    ];

    state.teamDataLoaded=true;
    state.teamLoading=false;
    showCockpit();
    render();
  }

  function render() {
    const game = state.nextGame;
    const home = state.teamById.get(game.home_team_id);
    const away = state.teamById.get(game.away_team_id);

    document.getElementById("competitionLabel").textContent =
      state.competition.name + " · " + state.competition.season_label;
    document.getElementById("venueLabel").textContent = game.venue_name || "Arena ej angiven";
    document.getElementById("homeName").textContent = home?.canonical_name || "Hemmalag";
    document.getElementById("awayName").textContent = away?.canonical_name || "Bortalag";
    document.querySelector(".team.home .team-badge").innerHTML = teamLogoMarkup(home?.canonical_name,"score-team-logo");
    document.querySelector(".team.away .team-badge").innerHTML = teamLogoMarkup(away?.canonical_name,"score-team-logo");
    const isFinal = gameIsEffectivelyFinal(game);
    const isLive = gameIsLive(game);
    const officialLive = game.status === "live";
    const latestLiveEvent = state.currentEvents.find((event)=>event.home_score!=null&&event.away_score!=null) || state.currentEvents[0] || null;
    const livePeriod = game.period || latestLiveEvent?.period || null;
    const liveClock = game.clock_display || latestLiveEvent?.clock_display || null;
    const homeLiveScore = officialLive && game.home_score!=null ? game.home_score : latestLiveEvent?.home_score;
    const awayLiveScore = officialLive && game.away_score!=null ? game.away_score : latestLiveEvent?.away_score;
    const startMs=Date.parse(game.scheduled_start||"");
    const minutesToStart=Number.isFinite(startMs)?Math.ceil((startMs-Date.now())/60000):null;
    const pregameSoon=!isLive&&!isFinal&&minutesToStart!=null&&minutesToStart>=0&&minutesToStart<=90;
    const lineupState=officialLineupState();
    const lineupBanner=document.getElementById("lineupReadyBanner");
    const linesDeckButton=document.querySelector('.deck-key[data-panel="lines"]');
    const livePill = document.querySelector(".live-pill");
    const liveBanner = document.getElementById("liveNowBanner");
    const matchHero = document.querySelector(".match-hero");
    const scoreCenter = document.querySelector(".score-center");
    const eventPanel = document.querySelector(".event-panel");

    livePill.textContent = isFinal
      ? "SLUT"
      : isLive
        ? "LIVE NU"
        : pregameSoon
          ? "IDAG · "+Math.max(1,minutesToStart)+" MIN"
          : "NÄSTA MATCH";
    livePill.classList.toggle("is-live", isLive);
    livePill.classList.toggle("is-pregame", pregameSoon);
    livePill.classList.toggle("is-final", isFinal);
    matchHero?.classList.toggle("is-live", isLive);
    matchHero?.classList.toggle("is-pregame", pregameSoon);
    matchHero?.classList.toggle("is-final", isFinal);
    scoreCenter?.classList.toggle("is-live", isLive);
    scoreCenter?.classList.toggle("is-pregame", pregameSoon);
    scoreCenter?.classList.toggle("is-final", isFinal);
    eventPanel?.classList.toggle("is-live", isLive);
    eventPanel?.classList.toggle("is-final", isFinal);

    if(lineupBanner){
      const show=!isLive&&!isFinal&&(lineupState.ready||lineupState.partial);
      lineupBanner.classList.toggle("hidden",!show);
      lineupBanner.classList.toggle("is-partial",lineupState.partial);
      lineupBanner.classList.toggle("is-ready",lineupState.ready);
      if(show){
        const updated=lineupUpdateTime(lineupState.updatedAt);
        lineupBanner.innerHTML=lineupState.ready
          ? '<span class="lineup-ready-dot"></span><span class="lineup-ready-copy"><span class="lineup-ready-label">LINEUP</span><strong>Båda lagen klara</strong><small>Officiella uppställningar'+(updated?' · uppdaterad '+esc(updated):'')+'</small></span><em>KEDJOR <b>→</b></em>'
          : '<span class="lineup-ready-dot"></span><span class="lineup-ready-copy"><span class="lineup-ready-label">LINEUP</span><strong>Första laget klart</strong><small>1 av 2 lag publicerat'+(updated?' · '+esc(updated):'')+'</small></span><em>KEDJOR <b>→</b></em>';
        lineupBanner.onclick=()=>renderDrawer("lines");
      }else{
        lineupBanner.onclick=null;
      }
    }
    if(linesDeckButton){
      linesDeckButton.classList.toggle("lineup-ready",lineupState.ready);
      linesDeckButton.classList.toggle("lineup-partial",lineupState.partial);
      linesDeckButton.setAttribute("title",lineupState.ready
        ? "Officiell lineup klar för båda lagen"
        : lineupState.partial
          ? "Officiell lineup publicerad för ett av lagen"
          : "Kedjor");
    }

    if(liveBanner){
      liveBanner.classList.toggle("hidden",!isLive);
      liveBanner.innerHTML=isLive
        ? '<span class="live-dot"></span><strong>LIVE NU</strong><em>'+
          esc((officialLive||latestLiveEvent)
            ? "P"+(livePeriod||"–")+" · "+(liveClock||"inväntar tid")
            : "inväntar officiell matchdata")+
          '</em>'
        : "";
    }

    document.getElementById("gameState").textContent = isFinal
      ? "MATCH SLUT · 60:00"
      : isLive
        ? (officialLive || latestLiveEvent
            ? "P" + (livePeriod || "–") + " · SENASTE HÄNDELSE " + (liveClock || "–")
            : "MATCHEN ÄR LIVE · INVÄNTAR MATCHDATA")
        : pregameSoon
          ? "NEDSLÄPP OM "+Math.max(1,minutesToStart)+" MIN · "+new Intl.DateTimeFormat("sv-SE",{hour:"2-digit",minute:"2-digit",timeZone:"Europe/Stockholm"}).format(new Date(game.scheduled_start))
          : swedishDate(game.scheduled_start);
    document.getElementById("homeScore").textContent = isFinal ? (game.home_score ?? "–") : isLive ? (homeLiveScore ?? "–") : "–";
    document.getElementById("awayScore").textContent = isFinal ? (game.away_score ?? "–") : isLive ? (awayLiveScore ?? "–") : "–";

    document.getElementById("homeFormLabel").textContent = state.focusTeam.canonical_name;
    document.getElementById("awayFormLabel").textContent = state.opponent.canonical_name;
    renderForm("homeFormDots", state.focusForm, state.focusTeam.id);
    renderForm("awayFormDots", state.opponentForm, state.opponent.id);

    renderStandingsQuick();
    renderMatchStats();
    renderLatestGame();
    renderFacts();
    void refreshLeagueBoard();
    window.dispatchEvent(new Event('cockpit:render'));

    const focusStanding = state.standingsByTeam.get(state.focusTeam.id);
    const oppStanding = state.standingsByTeam.get(state.opponent.id);
    panels.match.cards = [
      [isFinal ? "Match slut" : isLive ? "Aktuell match" : "Nästa match", swedishDate(game.scheduled_start) + " · " + (game.venue_name || "Arena ej angiven")],
      ["Tabell", state.focusTeam.canonical_name + " #" + (focusStanding?.rank ?? "–") + " (" + (focusStanding?.points ?? "–") + " p) · " +
        state.opponent.canonical_name + " #" + (oppStanding?.rank ?? "–") + " (" + (oppStanding?.points ?? "–") + " p)"],
      ["Kedjor", officialLineupState().ready
        ? "Officiell lineup är klar för båda lagen."
        : officialLineupState().partial
          ? "Officiell lineup är publicerad för ett av lagen."
          : "Visar senaste kända kedjor tills nästa lineup publiceras."],
      ["H2H", state.h2hGames.length
        ? state.h2hGames.length + " tidigare möten importerade."
        : "Inga tidigare möten importerade ännu."],
      ["Notes", currentEditorialNotes().length + " relevanta anteckningar · " +
        currentEditorialNotes().filter((note)=>note.pinned).length + " pinnade till STORY."],
      ["AI", state.aiBriefSource === "server"
        ? "Server-AI har genererat senaste talking points."
        : "Verifierad fallback är aktiv. Server-AI är förberedd."]
    ];

    renderSyncFreshness();
  }

  let lastCompetitionCheckAt=0;
  async function refreshActiveMatch() {
    if(document.getElementById('personalLineupEditor')) return;
    if(!client||!state.teamDataLoaded||!state.selectedTeam||!canAccessTeam(state.selectedTeam.id)||state.teamLoading||state.liveRefreshBusy||document.hidden) return;
    state.liveRefreshBusy=true;
    if(gameIsLive(state.nextGame)) setSyncStatus("working","Uppdaterar live-data…");
    try{
      // Refresh the import timestamp from the server, not just its displayed age.
      if(state.selectedCompetition?.id&&Date.now()-lastCompetitionCheckAt>=60000){
        const previous=state.selectedCompetition;
        const {data:competition,error}=await client.from("competitions")
          .select("id,name,season_label,group_name,updated_at,source_competition_id")
          .eq("id",previous.id).single();
        if(error)throw error;
        // Ignore a response if the user switched teams/competitions meanwhile.
        if(state.selectedCompetition?.id!==previous.id)return;
        lastCompetitionCheckAt=Date.now();
        if(competition.updated_at!==previous.updated_at){
          state.selectedCompetition=competition;
          state.competitionById.set(competition.id,competition);
          for(const [teamId,row] of state.teamCompetitionByTeam){
            if(row.id===competition.id)state.teamCompetitionByTeam.set(teamId,competition);
          }
          try{
            await loadData();
            state.lastLiveRefreshAt=new Date().toISOString();
          }catch(error){
            state.selectedCompetition=previous;state.competition=previous;
            lastCompetitionCheckAt=0;throw error;
          }
          return;
        }
        state.competition=competition;
      }
      if(!state.nextGame?.id)return;
      const {data:game,error:gameError}=await client.from("games")
        .select("id,scheduled_start,home_team_id,away_team_id,venue_name,status,period,clock_display,home_score,away_score,source_game_id,source_event_game_id,game_number,updated_at")
        .eq("id",state.nextGame.id)
        .single();
      if(gameError) throw gameError;

      const wasFinal=state.nextGame.status==="final";
      state.nextGame={...state.nextGame,...game};

      if(game.status==="final"&&!wasFinal){
        await loadData();
        return;
      }

      const inferredEnded=gameInferredRegulationFinal(game,state.currentEvents);
      if(gameIsLive(game)||inferredEnded){
        const [eventResult,statsResult,playerResult,goalieResult,lineupResult]=await Promise.all([
          client.from("game_events")
            .select("id,period,clock_display,event_seconds,event_type,team_id,strength,home_score,away_score,description")
            .eq("game_id",game.id)
            .eq("is_active",true)
            .order("event_seconds",{ascending:false})
            .order("ordinal",{ascending:true})
            .limit(100),
          client.from("team_game_stats")
            .select("game_id,team_id,goals,shots,saves,pim,period_stats,power_play_opportunities,power_play_goals,power_play_pct,power_play_seconds,penalty_kill_opportunities,penalty_kill_goals_against,penalty_kill_pct,source_fragment")
            .eq("game_id",game.id),
          client.from("player_game_stats")
            .select("game_id,team_id,player_id,source_name,jersey_number,position,goals,assists,points,plus_minus,pim,shots,faceoff_wins,faceoff_losses,faceoff_pct")
            .eq("game_id",game.id),
          client.from("goalie_game_stats")
            .select("game_id,team_id,player_id,source_name,jersey_number,shots_against,goals_against,saves,save_pct,minutes_played_seconds,gaa")
            .eq("game_id",game.id),
          game.source_event_game_id ? loadLineup(game) : Promise.resolve(null)
        ]);
        if(eventResult.error) throw eventResult.error;
        if(statsResult.error) throw statsResult.error;
        if(playerResult.error) throw playerResult.error;
        if(goalieResult.error) throw goalieResult.error;
        state.currentEvents=eventResult.data||[];
        if((playerResult.data||[]).length || !state.currentPlayerStats.length) state.currentPlayerStats=playerResult.data||[];
        if((goalieResult.data||[]).length || !state.currentGoalieStats.length) state.currentGoalieStats=goalieResult.data||[];
        if(lineupResult) acceptLineup(lineupResult);
        state.teamGameStats=[
          ...state.teamGameStats.filter((row)=>row.game_id!==game.id),
          ...(statsResult.data||[])
        ];
      }else{
        state.currentEvents=[];
        state.currentPlayerStats=[];
        state.currentGoalieStats=[];
        if(game.source_event_game_id){
          const latestLineup=await loadLineup(game);
          if(latestLineup) acceptLineup(latestLineup);
        }

        if(state.latestFocusGame?.id){
          const [latestGameResult,latestEventsResult,latestStatsResult]=await Promise.all([
            client.from("games")
              .select("id,scheduled_start,home_team_id,away_team_id,venue_name,status,period,clock_display,home_score,away_score,source_event_game_id,updated_at")
              .eq("id",state.latestFocusGame.id)
              .single(),
            client.from("game_events")
              .select("id,period,clock_display,event_seconds,event_type,team_id,strength,home_score,away_score,description")
              .eq("game_id",state.latestFocusGame.id)
              .eq("is_active",true)
              .order("event_seconds",{ascending:false})
              .order("ordinal",{ascending:true})
              .limit(100),
            client.from("team_game_stats")
              .select("team_id,goals,shots,saves,save_pct,pim,power_play_pct,power_play_seconds,period_stats,source_fragment")
              .eq("game_id",state.latestFocusGame.id)
          ]);
          if(latestGameResult.error) throw latestGameResult.error;
          if(latestEventsResult.error) throw latestEventsResult.error;
          if(latestStatsResult.error) throw latestStatsResult.error;
          state.latestFocusGame={...state.latestFocusGame,...latestGameResult.data};
          state.latestEvents=latestEventsResult.data||[];
          state.latestTeamStats=new Map((latestStatsResult.data||[]).map((row)=>[row.team_id,row]));
        }
      }

      state.lastLiveRefreshError="";
      state.lastLiveRefreshAt=new Date().toISOString();
      render();
      updateMatchCheck();
      const activeButton=document.querySelector(".deck-key.active");
      const livePanels=new Set(["lines","players","goalies","special","live","studio"]);
      if(drawer.classList.contains("open")&&livePanels.has(activeButton?.dataset.panel||"")){
        renderDrawer(activeButton.dataset.panel);
      }
    }catch(error){
      console.error("Live refresh failed",error);
      state.lastLiveRefreshError=String(error?.message||error||"Okänt fel");
      updateMatchCheck();
      if(gameIsLive(state.nextGame)) setSyncStatus("warn","Live-uppdatering misslyckades · senaste data visas");
    }finally{
      state.liveRefreshBusy=false;
      if(!state.lastLiveRefreshError) renderSyncFreshness();
    }
  }

  function showLoadError(error) {
    console.error("Commentator Cockpit data load failed", error);
    if(state.selectedTeam&&canAccessTeam(state.selectedTeam.id)){
      showTeamLoadError(error);
      return;
    }
    setRouteScreen("home");
    setSyncStatus("bad","Datakoppling misslyckades");
    const grid=document.getElementById("teamGrid");
    if(grid){
      grid.innerHTML='<div class="home-load-error"><strong>Kunde inte läsa '+esc(league.displayName)+'-data.</strong><span>'+esc(error?.message||error)+'</span><button type="button" id="homeRetryButton">FÖRSÖK IGEN</button></div>';
      document.getElementById("homeRetryButton")?.addEventListener("click",()=>window.location.reload());
    }
  }

  document.querySelectorAll(".deck-key").forEach((button) => {
    button.addEventListener("click", () => {
      const samePanel = button.classList.contains("active");
      const drawerOpen = drawer.classList.contains("open");
      if (samePanel && drawerOpen) {
        setDrawerOpen(false);
        return;
      }

      document.querySelectorAll(".deck-key").forEach((item) => item.classList.remove("active"));
      button.classList.add("active");
      renderDrawer(button.dataset.panel);
    });
  });

  document.getElementById('printLineups').addEventListener('click',()=>{
    const key=drawer.dataset.panel;
    if(key==='ai'){generateAiPrintPreview();return;}
    if(key==='lines'){printLineups();return;}
    const part={players:'players',match:'match',notes:'notes'}[key];
    if(part)printDocument(printCenter.documentHtml([part]));
  });
  document.getElementById("closeDrawer").addEventListener("click", () => setDrawerOpen(false));
  document.getElementById('expandDrawer').addEventListener('click',()=>{
    const expanded=drawer.classList.toggle('page-expanded');
    const button=document.getElementById('expandDrawer');
    button.textContent=expanded?'Vanlig storlek':'Helbild';
    button.setAttribute('aria-pressed',String(expanded));
    updateDrawerLayout();
  });

  document.addEventListener("click",(event)=>{
    if(!drawer.classList.contains("open")) return;
    const target=event.target instanceof Element ? event.target : null;
    if(!target) return;

    if(
      event.composedPath().includes(playerCardDialog) || target.closest('[data-player-card]') ||
      event.composedPath().includes(drawer) ||
      drawer.contains(target) ||
      target.closest(".deck-key") || target.closest("[data-dashboard-open]") ||
      target.closest("#lineupChangeNotice") ||
      target.closest("#accountButton") ||
      target.closest("#lockLoginButton") ||
      target.closest("#leagueLoginButton") ||
      target.closest("#leagueAccountButton") ||
      target.closest("#noMatchNotes") ||
      target.closest("#playerLookupButton") ||
      target.closest("#aiButton")
    ) return;

    setDrawerOpen(false);
  });

  function cockpitShortcut(event) {
    if(event.ctrlKey||event.metaKey||event.altKey||event.isComposing||event.repeat||event.defaultPrevented) return null;
    const target=event.target;
    if(target?.closest?.('input,textarea,select,[contenteditable]:not([contenteditable="false"]),[role="textbox"],[role="searchbox"],[role="combobox"]')) return null;
    return event.key==='/'?'players':String(event.key).toLowerCase()==='n'?'notes':null;
  }

  document.addEventListener("keydown",(event)=>{
    if(event.key==="Escape"&&drawer.classList.contains("open")) setDrawerOpen(false);
    const panel=cockpitShortcut(event);
    if(!panel||!state.teamDataLoaded||!state.selectedTeam||!canAccessTeam(state.selectedTeam.id)) return;
    event.preventDefault();
    if(panel==='notes'&&drawer.classList.contains('open')&&drawer.dataset.panel==='notes'&&document.getElementById('noteEditor')?.open){
      document.getElementById('noteBody')?.focus();return;
    }
    document.querySelectorAll('.deck-key').forEach((item)=>item.classList.toggle('active',item.dataset.panel===panel));
    renderDrawer(panel);
    if(panel==='players') document.getElementById('playerSearchInput')?.focus();
    else {
      state.noteEditorOpen=true;
      document.getElementById('noteEditor').open=true;
      document.getElementById('noteBody')?.focus();
    }
  });

  document.getElementById("accountButton")?.addEventListener("click",()=>{
    renderDrawer("account");
  });

  document.getElementById("themeToggle")?.addEventListener("click",()=>{
    setTheme(currentTheme()==="light"?"dark":"light");
  });
  updateThemeToggle();

  document.getElementById("homeButton")?.addEventListener("click",goHome);
  document.getElementById("lockHomeButton")?.addEventListener("click",goHome);
  document.getElementById("lockRetryButton")?.addEventListener("click",async()=>{
    if(state.teamLoading) return;
    state.teamDataLoaded=false;
    state.teamLoadError="";
    await routeApp();
  });
  document.getElementById("lockLoginButton")?.addEventListener("click",()=>{
    renderDrawer("account");
  });

  document.getElementById("aiButton")?.addEventListener("click",()=>{
    document.querySelectorAll(".deck-key").forEach((item)=>item.classList.remove("active"));
    document.querySelector('.deck-key[data-panel="ai"]')?.classList.add("active");
    renderDrawer("ai");
  });

  document.getElementById('playerLookupButton')?.addEventListener('click',()=>{
    document.querySelectorAll('.deck-key').forEach((item)=>item.classList.remove('active'));
    document.querySelector('.deck-key[data-panel="players"]')?.classList.add('active');
    renderDrawer('players');
    document.getElementById('playerSearchInput')?.focus();
  });

  function updateClock() {
    const now = new Date();
    document.getElementById("clock").textContent = now.toLocaleTimeString("sv-SE", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit"
    });
  }

  function toggleTopbar(hidden){
    document.documentElement.dataset.topbarHidden=String(hidden);
    try{localStorage.setItem('commentator-cockpit-topbar-hidden-v2',String(hidden));}catch{}
    document.getElementById(hidden?'showTopbar':'hideTopbar').focus();
  }
  document.getElementById('hideTopbar').onclick=()=>toggleTopbar(true);
  document.getElementById('showTopbar').onclick=()=>toggleTopbar(false);
  updateClock();
  updateAuthButton();
  window.setInterval(updateClock, 1000);
  window.setInterval(refreshActiveMatch, 15000);
  window.setInterval(refreshLeagueBoard,15000);
  window.setInterval(renderSyncFreshness, 60000);
  document.addEventListener("visibilitychange",()=>{if(!document.hidden){lastCompetitionCheckAt=0;void refreshActiveMatch();}});
  window.addEventListener("online",()=>{lastCompetitionCheckAt=0;void refreshActiveMatch();});

  async function boot() {
    state.selectedTeamSlug=requestedTeamSlug();
    renderLeagueHome();
    try{
      await initAuth();
      try{if(isAccessAdmin()&&sessionStorage.getItem('cockpit-access-add-team'))renderDrawer('account');}catch{}
    }catch(error){
      console.error("Auth init failed",error);
      state.authMessage="Inloggningen kunde inte starta.";
      updateAuthButton();
      await routeApp();
    }
  }

  boot().catch(showLoadError);

  window.CommentatorCockpit = {
    config: cfg || null,
    state,
    reload: () => routeApp().catch(showLoadError),
    openPanel: renderDrawer,
    widgets:{notesHtml:dashboardNotesHtml,playersHtml:dashboardPlayersHtml,linesHtml:()=>state.focusTeam&&state.opponent?'<button type="button" data-dashboard-open="lines">Öppna / redigera matchkedjor</button>'+renderLineups():'<p>Välj en match först.</p>',goaliesHtml:()=>state.focusTeam&&state.opponent?renderGoalieStats():'<p>Välj en match först.</p>',h2hHtml:()=>state.focusTeam&&state.opponent?renderH2H():'<p>Välj en match först.</p>',specialHtml:()=>state.focusTeam&&state.opponent?renderSpecialTeams():'<p>Välj en match först.</p>',leagueHtml:leagueMatchesHtml,standingsHtml:()=>document.getElementById('standingsQuick')?.innerHTML||'<p>Tabell saknas.</p>'},
    editorialNotes: () => currentEditorialNotes(),
    aiFallback: (question="") => localAiBrief(question),
    syncNotes: () => syncNotesWithCloud(),
    theme: () => currentTheme(),
    setTheme
  };
})();
