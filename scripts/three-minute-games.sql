-- Execute this single PostgreSQL statement as the catalog migration role.
-- Pause new launches, drain live rounds and deploy the matching game code first.
-- Replacing these four targets intentionally supersedes custom targets on these games.
-- No wallet, fee, payout, availability, difficulty or legacy settings are changed.
DO $rounds$
DECLARE
  changes CONSTANT jsonb := $data$[{"slug":"air-hockey","targets":[586,732,895,1171]},
{"slug":"alien-attack","targets":[4729,5157,5528,6124]},
{"slug":"ancient-shark-chase","targets":[82117,88762,91272,96850]},
{"slug":"archery-pro","targets":[8905,9094,9147,9288]},
{"slug":"asteroid-blast","targets":[24070,25460,26828,28100]},
{"slug":"balance-dragon-rhythm","targets":[62345,63795,65880,69775]},
{"slug":"ball-bounce","targets":[3179,3222,3300,3467]},
{"slug":"bengal-tiger-trail","targets":[86618,90311,92860,97950]},
{"slug":"bike-rush","targets":[10854,11214,11382,11726]},
{"slug":"bison-triple-stamp","targets":[47558,63990,73944,97802]},
{"slug":"block-fit","targets":[685,773,843,969]},
{"slug":"boat-racing","targets":[7685,7948,8182,8433]},
{"slug":"bone-beat-festival","targets":[27177,29385,31646,37308]},
{"slug":"bowling-strike","targets":[322,343,356,384]},
{"slug":"bright-star-constellations","targets":[91134,93711,95880,98157]},
{"slug":"bubble-burst","targets":[13947,18566,20948,25454]},
{"slug":"buccaneer-map-quest","targets":[82395,87410,90449,95955]},
{"slug":"capital-debate-duel","targets":[31527,32472,32999,33803]},
{"slug":"capitol-strategy-cards","targets":[20933,21611,22358,23735]},
{"slug":"carnival-wild-cards","targets":[20681,21252,21693,22549]},
{"slug":"cat-relic-quest","targets":[88448,91853,93972,98450]},
{"slug":"cavern-gold-rush","targets":[58499,70815,77300,98138]},
{"slug":"celestial-fortune-seals","targets":[87064,92563,95193,98249]},
{"slug":"celestial-qilin-dash","targets":[83818,86169,88687,92886]},
{"slug":"checkers-duel","targets":[180,420,480,580]},
{"slug":"chess-duel","targets":[549,824,964,1157]},
{"slug":"citadel-siege-run","targets":[48427,52210,53053,60153]},
{"slug":"city-block-route","targets":[94456,97297,97512,98903]},
{"slug":"clover-duck-pond","targets":[93944,95700,96378,97679]},
{"slug":"coin-collector","targets":[1780,2315,2588,2875]},
{"slug":"color-orbit-precision","targets":[85761,88447,91981,97890]},
{"slug":"coral-circuit-trials","targets":[92194,95823,96655,98620]},
{"slug":"coral-crown-expedition","targets":[87528,92860,95102,98661]},
{"slug":"cricket-hit","targets":[1610,1710,1794,2110]},
{"slug":"crimson-bull-charge","targets":[59039,64743,71365,79650]},
{"slug":"crown-combination-cards","targets":[20889,21621,22142,23183]},
{"slug":"crown-jewel-cache","targets":[81047,87055,89665,93922]},
{"slug":"crystal-chain-crusher","targets":[57095,65590,69073,74695]},
{"slug":"darts-pro","targets":[3451,3670,3881,4196]},
{"slug":"deep-sea-dive","targets":[2770,3200,3296,3570]},
{"slug":"deep-tentacle-escape","targets":[95943,96869,97080,98223]},
{"slug":"desert-lantern-quest","targets":[83450,88460,91169,96850]},
{"slug":"diamond-vault-clusters","targets":[85870,87536,91806,96038]},
{"slug":"drift-master","targets":[8743,9048,10077,10563]},
{"slug":"ducky-pond-rescue","targets":[91491,94887,96366,98950]},
{"slug":"eight-armed-reef-rescue","targets":[49655,58519,61706,68000]},
{"slug":"ember-imp-rush","targets":[94713,96444,96580,97923]},
{"slug":"emberwing-flight","targets":[92356,95578,96488,98098]},
{"slug":"emerald-clover-cache","targets":[85295,87113,90495,97709]},
{"slug":"endless-road","targets":[2590,2810,2894,3010]},
{"slug":"feather-frenzy","targets":[92839,94832,96664,98026]},
{"slug":"festival-beat-party","targets":[12592,13257,14092,17265]},
{"slug":"fiesta-tile-parade","targets":[79439,87080,89077,98551]},
{"slug":"four-in-a-row","targets":[690,1362,1566,2539]},
{"slug":"fox-crystal-trail","targets":[81611,85008,90003,94037]},
{"slug":"galaxy-defender","targets":[15070,16470,18540,20067]},
{"slug":"gem-swap","targets":[5620,6390,6816,8340]},
{"slug":"gilded-triple-align","targets":[10592,13704,15424,18425]},
{"slug":"global-football-cup","targets":[52219,61732,73247,98348]},
{"slug":"golden-celestial-seal","targets":[70441,76123,82390,86071]},
{"slug":"golden-wyrm-quest","targets":[81296,90958,92889,97693]},
{"slug":"gorilla-canopy-dash","targets":[35496,38371,39618,44465]},
{"slug":"haunted-relic-search","targets":[75250,80545,84004,88730]},
{"slug":"highway-racer","targets":[34416,35897,37146,40318]},
{"slug":"hill-rider","targets":[6668,6743,6782,6854]},
{"slug":"hoop-shot","targets":[950,1120,1228,1420]},
{"slug":"island-compass-quest","targets":[83269,85993,88500,96468]},
{"slug":"jade-palace-relics","targets":[60810,66600,70695,76020]},
{"slug":"jade-toad-jump","targets":[87109,90364,93950,98474]},
{"slug":"jazz-crown-cards","targets":[18959,19968,20488,21565]},
{"slug":"jewel-cluster-gallery","targets":[10136,12385,13493,15020]},
{"slug":"jump-master","targets":[2347,3516,3665,3896]},
{"slug":"klondike-solitaire","targets":[670,820,1664,2396]},
{"slug":"lantern-festival-tiles","targets":[87372,90782,92928,98496]},
{"slug":"last-light-outpost","targets":[33830,45005,49355,55510]},
{"slug":"leopard-relic-hunt","targets":[74488,82753,86818,95616]},
{"slug":"liquid-sort","targets":[1126,1294,1732,1871]},
{"slug":"lucky-hog-savings","targets":[20671,21539,21990,22565]},
{"slug":"ludo-race","targets":[266,406,702,1014]},
{"slug":"mahjong-tiles","targets":[875,995,1293,1583]},
{"slug":"marble-legion-route","targets":[80769,89167,93797,96363]},
{"slug":"maze-escape","targets":[2938,3047,3172,3436]},
{"slug":"merge-tiles","targets":[6220,6536,6661,7312]},
{"slug":"midnight-outbreak-escape","targets":[80360,81380,82856,84500]},
{"slug":"midnight-triple-align","targets":[73601,79962,83422,87785]},
{"slug":"mine-sweep","targets":[3992,4498,5220,5962]},
{"slug":"mini-golf","targets":[2790,3165,3300,3465]},
{"slug":"molten-triple-align","targets":[91418,94198,95693,97162]},
{"slug":"moonlight-bingo-grid","targets":[9323,11469,12341,17579]},
{"slug":"moonwolf-trail","targets":[3063,3496,4279,6753]},
{"slug":"mummy-relic-vault","targets":[82773,86564,91398,98070]},
{"slug":"neon-night-beat","targets":[58307,59874,61203,62062]},
{"slug":"neon-runner","targets":[6721,6866,6944,7070]},
{"slug":"night-citadel-maze","targets":[88875,90818,93914,98110]},
{"slug":"ninja-run","targets":[11815,12030,12169,12535]},
{"slug":"number-constellation","targets":[81213,90099,92429,98733]},
{"slug":"number-drop","targets":[7716,8972,9790,11184]},
{"slug":"number-galaxy-memory","targets":[87546,91404,93607,97850]},
{"slug":"orchard-cluster-party","targets":[39145,44075,47936,52800]},
{"slug":"pair-flip","targets":[2420,2565,2679,2925]},
{"slug":"penalty-kick","targets":[4020,4810,4876,5010]},
{"slug":"pepper-triple-heat","targets":[92904,95214,96653,98347]},
{"slug":"piggy-vault-puzzle","targets":[25065,28215,29166,30660]},
{"slug":"piglet-savings-match","targets":[10653,14621,16110,19598]},
{"slug":"polar-compass-board","targets":[94532,95445,96602,97735]},
{"slug":"pool-shot","targets":[1400,1625,1850,2190]},
{"slug":"prairie-bison-run","targets":[85472,90727,93529,98517]},
{"slug":"prosperity-puzzle-vault","targets":[32161,32769,33344,34757]},
{"slug":"pumpkin-light-match","targets":[87173,91517,93446,98140]},
{"slug":"quantum-symbol-circuit","targets":[75741,79512,81171,87357]},
{"slug":"retro-triple-align","targets":[61590,68440,70012,72915]},
{"slug":"river-angler-challenge","targets":[91724,94349,96062,98847]},
{"slug":"rocket-dash","targets":[14898,15647,15821,16117]},
{"slug":"sandstone-prince-quest","targets":[50502,60948,62689,69736]},
{"slug":"savanna-trail-ride","targets":[48519,52245,53657,56291]},
{"slug":"sea-battle","targets":[905,1020,1083,2375]},
{"slug":"serpent-temple-expedition","targets":[77205,84038,87199,91759]},
{"slug":"serpent-temple-trial","targets":[85329,86830,91789,97760]},
{"slug":"shark-hunter","targets":[8340,9464,10059,11349]},
{"slug":"skeleton-rock-rhythm","targets":[46725,50635,53062,59400]},
{"slug":"sky-hopper","targets":[3140,3220,3316,3465]},
{"slug":"slide-tiles","targets":[1864,1900,2376,2380]},
{"slug":"snake-rush","targets":[2825,3725,4415,5525]},
{"slug":"snowfall-parcel-hunt","targets":[15860,16800,17860,20140]},
{"slug":"solar-firebird-realm","targets":[85145,90659,93144,97773]},
{"slug":"spring-rabbit-match","targets":[26044,31201,34974,39667]},
{"slug":"stack-tower","targets":[2495,2635,2686,2770]},
{"slug":"starlight-number-memory","targets":[85074,90408,93508,98666]},
{"slug":"submarine-battle","targets":[28328,30940,31522,32274]},
{"slug":"sudoku-sprint","targets":[1005,1460,1496,1590]},
{"slug":"sunny-duck-pond","targets":[74040,81195,86151,93405]},
{"slug":"sunstone-vault","targets":[75148,79244,81792,85924]},
{"slug":"table-tennis","targets":[404,480,505,676]},
{"slug":"tank-battle","targets":[6215,6980,7187,7640]},
{"slug":"target-master","targets":[25871,26973,27793,28622]},
{"slug":"thunder-crown-trial","targets":[73517,77787,80186,83063]},
{"slug":"tic-tac-toe-plus","targets":[480,481,552,720]},
{"slug":"tiger-guardian-trial","targets":[71176,77729,78564,83654]},
{"slug":"traffic-escape","targets":[2857,2981,3118,3282]},
{"slug":"triple-orbit-challenge","targets":[79923,87328,91953,93421]},
{"slug":"tropical-fruit-clusters","targets":[92513,95399,96296,97944]},
{"slug":"tropical-parade-rhythm","targets":[45262,47045,47601,48809]},
{"slug":"twenty-one-studio","targets":[20843,22106,22569,23410]},
{"slug":"twin-crystal-alignment","targets":[45310,48745,51982,55295]},
{"slug":"twin-orbit-timing","targets":[190,1195,1480,3545]},
{"slug":"velocity-breakpoint","targets":[85903,89872,91159,96531]},
{"slug":"vintage-symbol-align","targets":[26226,28591,32632,37808]},
{"slug":"wildlife-tracker-challenge","targets":[92014,95110,96151,98106]},
{"slug":"winter-gift-workshop","targets":[51072,63648,76815,98746]},
{"slug":"winter-surprise-search","targets":[14610,16660,17818,19175]},
{"slug":"word-hunt","targets":[1904,2012,2180,2316]},
{"slug":"wyrm-crystal-cache","targets":[84827,89661,91367,97866]},
{"slug":"wyrm-sentinel-trial","targets":[82035,85620,88167,90025]},
{"slug":"yuletide-tile-lights","targets":[49937,55852,56787,59686]},
{"slug":"zombie-escape","targets":[1515,2960,3923,5200]}]$data$::jsonb;
  item record;
  cfg jsonb;
  next_version integer;
  changed integer := 0;
  matched integer := 0;
  minutes integer;
BEGIN
  -- Refuse to block production traffic or change the rules of an ongoing round.
  LOCK TABLE public.game_sessions IN SHARE MODE NOWAIT;
  FOR item IN
    SELECT g.*, r.targets
    FROM public.game_catalog g
    JOIN jsonb_to_recordset(changes) AS r(slug text, targets jsonb) ON r.slug = g.slug
    ORDER BY g.slug FOR UPDATE OF g NOWAIT
  LOOP
    matched := matched + 1;
    IF coalesce(item.engine_key, item.slug) <> item.slug OR
       jsonb_typeof(item.game_config) IS DISTINCT FROM 'object' THEN
      RAISE EXCEPTION 'Unexpected engine/config for %', item.slug;
    END IF;
    cfg := item.game_config || jsonb_build_object(
      'sessionDurationSeconds', 180, 'targetScoreByFee', item.targets);
    SELECT coalesce(max(max_session_duration_minutes),60) INTO minutes
      FROM public.game_configuration_versions
      WHERE game_id = item.id AND version = item.config_version;
    IF cfg = item.game_config AND minutes >= 4 THEN CONTINUE; END IF;
    IF EXISTS (SELECT 1 FROM public.game_sessions
               WHERE game_id = item.id AND status IN ('CREATED','ACTIVE','PAUSED')) THEN
      RAISE EXCEPTION 'Drain open sessions for % before applying this rollout', item.slug;
    END IF;
    SELECT greatest(item.config_version, coalesce(max(version),0)) + 1 INTO next_version
      FROM public.game_configuration_versions WHERE game_id = item.id;
    INSERT INTO public.game_configuration_versions
      (id,game_id,version,engine_key,engine_version,supported_difficulties,game_config,
       max_session_duration_minutes,achievements_enabled,change_reason)
    VALUES (gen_random_uuid(),item.id,next_version,item.slug,coalesce(item.engine_version,'1.0.0'),
            item.supported_difficulties,cfg,greatest(minutes,4),item.achievements_enabled,
            'Three-minute round and four calibrated score targets');
    UPDATE public.game_catalog SET game_config = cfg, config_version = next_version,
      updated_at = now() WHERE id = item.id;
    INSERT INTO public.audit_logs(id,action,target_type,target_id,metadata)
    VALUES (gen_random_uuid(),'GAME_ROUND_CONFIG_UPDATED','game_catalog',item.id::text,
      jsonb_build_object('slug',item.slug,'versionBefore',item.config_version,'versionAfter',next_version));
    changed := changed + 1;
  END LOOP;
  IF matched <> 155 THEN
    RAISE EXCEPTION 'Expected 155 seeded tick games, found %. No changes applied.',matched;
  END IF;
  RAISE NOTICE 'Matched % games, updated %',matched,changed;
END
$rounds$;
