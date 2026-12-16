-- CASENO virtual-coin rollout. Run this entire statement once in PostgreSQL.
-- Locks and versions catalog settings only. Does not mint or transfer coins.
DO $rollout$
DECLARE
  roster CONSTANT jsonb := $roster$[{"slug":"ocean-hunter","engine":"1.1.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[2500,5000,7500,12000],"defaultEntryFee":50}},
{"slug":"nova-raid","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[8000,10500,13000,17000],"defaultEntryFee":50}},
{"slug":"disc-duel","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[2000,2600,3200,3800],"defaultEntryFee":50}},
{"slug":"fruit-catch","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[1400,1800,2200,2800],"defaultEntryFee":50}},
{"slug":"brick-blitz","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[1700,2200,2800,3500],"defaultEntryFee":50}},
{"slug":"galaxy-defender","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[8800,10600,12300,14800],"defaultEntryFee":50}},
{"slug":"alien-attack","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[2100,2700,3250,4200],"defaultEntryFee":50}},
{"slug":"bubble-burst","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[7000,9000,11600,14500],"defaultEntryFee":50}},
{"slug":"asteroid-blast","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[13000,15200,17200,19000],"defaultEntryFee":50}},
{"slug":"shark-hunter","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[5400,6500,7650,9600],"defaultEntryFee":50}},
{"slug":"target-master","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[13000,15000,16500,18000],"defaultEntryFee":50}},
{"slug":"submarine-battle","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[11000,14000,17700,20000],"defaultEntryFee":50}},
{"slug":"deep-sea-dive","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[1550,1750,1920,2060],"defaultEntryFee":50}},
{"slug":"snake-rush","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[1000,1600,2200,3200],"defaultEntryFee":50}},
{"slug":"sky-hopper","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[450,600,770,950],"defaultEntryFee":50}},
{"slug":"stack-tower","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[290,345,395,450],"defaultEntryFee":50}},
{"slug":"ball-bounce","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[700,950,1300,1800],"defaultEntryFee":50}},
{"slug":"neon-runner","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[1800,2400,3100,3900],"defaultEntryFee":50}},
{"slug":"coin-collector","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[500,800,1150,1500],"defaultEntryFee":50}},
{"slug":"jump-master","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[550,750,1000,1300],"defaultEntryFee":50}},
{"slug":"endless-road","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[300,460,620,780],"defaultEntryFee":50}},
{"slug":"merge-tiles","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[1600,2400,3400,4100],"defaultEntryFee":50}},
{"slug":"sudoku-sprint","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[1700,2100,2450,2750],"defaultEntryFee":50}},
{"slug":"pair-flip","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[2250,2600,2900,3150],"defaultEntryFee":50}},
{"slug":"block-fit","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[700,950,1200,1450],"defaultEntryFee":50}},
{"slug":"gem-swap","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[3800,4600,5500,6600],"defaultEntryFee":50}},
{"slug":"liquid-sort","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[1250,1600,1900,2500],"defaultEntryFee":50}},
{"slug":"maze-escape","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[2600,3000,3400,3600],"defaultEntryFee":50}},
{"slug":"word-hunt","engine":"1.0.1","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[1550,1950,2200,2400],"defaultEntryFee":50}},
{"slug":"slide-tiles","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[1050,1300,1650,1980],"defaultEntryFee":50}},
{"slug":"number-drop","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[3400,3900,4300,5100],"defaultEntryFee":50}},
{"slug":"highway-racer","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[3800,5000,6800,8800],"defaultEntryFee":50}},
{"slug":"rocket-dash","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[3000,4800,6800,7700],"defaultEntryFee":50}},
{"slug":"ninja-run","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[1600,2300,3100,3800],"defaultEntryFee":50}},
{"slug":"bike-rush","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[3000,3900,4580,4800],"defaultEntryFee":50}},
{"slug":"drift-master","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[3500,4200,4750,5200],"defaultEntryFee":50}},
{"slug":"traffic-escape","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[900,1270,1540,1800],"defaultEntryFee":50}},
{"slug":"boat-racing","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[2680,2850,3070,3210],"defaultEntryFee":50}},
{"slug":"hill-rider","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[1655,1673,1698,1708],"defaultEntryFee":50}},
{"slug":"zombie-escape","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[650,950,1300,1700],"defaultEntryFee":50}},
{"slug":"tank-battle","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[1150,1400,1750,2450],"defaultEntryFee":50}},
{"slug":"four-in-a-row","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[1000,1800,3000,3900],"defaultEntryFee":50}},
{"slug":"mine-sweep","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[2800,4200,5200,6200],"defaultEntryFee":50}},
{"slug":"tic-tac-toe-plus","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[700,1100,1600,2300],"defaultEntryFee":50}},
{"slug":"checkers-duel","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[600,1100,1850,2300],"defaultEntryFee":50}},
{"slug":"klondike-solitaire","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[1300,2000,2700,3400],"defaultEntryFee":50}},
{"slug":"sea-battle","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[1800,2800,3300,4400],"defaultEntryFee":50}},
{"slug":"mahjong-tiles","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[1500,1950,2290,2600],"defaultEntryFee":50}},
{"slug":"ludo-race","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[350,550,720,1100],"defaultEntryFee":50}},
{"slug":"chess-duel","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[100,200,300,1100],"defaultEntryFee":50}},
{"slug":"hoop-shot","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[500,620,760,940],"defaultEntryFee":50}},
{"slug":"darts-pro","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[620,670,770,930],"defaultEntryFee":50}},
{"slug":"archery-pro","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[2530,2600,2660,2790],"defaultEntryFee":50}},
{"slug":"penalty-kick","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[720,860,1050,1140],"defaultEntryFee":50}},
{"slug":"bowling-strike","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[145,155,163,178],"defaultEntryFee":50}},
{"slug":"mini-golf","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[630,700,840,990],"defaultEntryFee":50}},
{"slug":"cricket-hit","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[500,670,870,1080],"defaultEntryFee":50}},
{"slug":"air-hockey","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[415,565,725,890],"defaultEntryFee":50}},
{"slug":"table-tennis","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[340,365,410,600],"defaultEntryFee":50}},
{"slug":"pool-shot","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[1575,1700,2025,2400],"defaultEntryFee":50}}]$roster$;
  single_slug text := nullif(current_setting('caseno.game_slug', true), '');
  deploy boolean := coalesce(current_setting('caseno.deploy_once', true), '') = 'yes';
  marker CONSTANT text := 'CASENO_ALL_60_SETTLEMENT_V1';
  item record;
  cfg jsonb;
  next_version integer;
  changed integer := 0;
  matched integer := 0;
BEGIN
  PERFORM pg_advisory_xact_lock(6412091601);
  IF deploy AND EXISTS (SELECT 1 FROM public.audit_logs WHERE action = marker) THEN RETURN; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.coin_wallets WHERE account_type = 'GAME_POOL' AND balance > reserved_balance) THEN
    RAISE EXCEPTION 'Fund GAME_POOL through the Super Admin workflow first';
  END IF;
  IF to_regprocedure('public.caseno_apply_wallet_reservation_delta(uuid,integer,bigint)') IS NULL
     OR to_regprocedure('public.caseno_settle_reserved_wallet_debit(uuid,integer,bigint)') IS NULL
     OR to_regprocedure('public.caseno_lock_coin_wallets(uuid[])') IS NULL
     OR to_regprocedure('public.caseno_apply_wallet_delta(uuid,integer,bigint)') IS NULL THEN
    RAISE EXCEPTION 'Missing wallet SQL functions. Apply the repository privilege scripts first';
  END IF;
  FOR item IN
    SELECT g.*, r.defaults, r.engine FROM public.game_catalog g
    JOIN jsonb_to_recordset(roster) AS r(slug text, defaults jsonb, engine text) ON r.slug = g.slug
    WHERE single_slug IS NULL OR g.slug = single_slug
    ORDER BY g.slug FOR UPDATE OF g
  LOOP
    matched := matched + 1;
    IF coalesce(item.engine_key,item.slug) <> item.slug OR jsonb_typeof(item.game_config) IS DISTINCT FROM 'object' THEN
      RAISE EXCEPTION 'Unexpected engine or config in %', item.slug;
    END IF;
    cfg := item.defaults || item.game_config || '{"gameMode":"COMPETITIVE","walletSettlementEnabled":true}'::jsonb;
    IF jsonb_array_length(cfg->'entryFeeOptions') IS DISTINCT FROM 4 OR
       jsonb_array_length(cfg->'targetScoreByFee') IS DISTINCT FROM 4 THEN
      RAISE EXCEPTION 'Review fee and target tiers for %', item.slug;
    END IF;
    IF cfg = item.game_config THEN CONTINUE; END IF;
    SELECT greatest(item.config_version, coalesce(max(version),0)) + 1 INTO next_version
      FROM public.game_configuration_versions WHERE game_id = item.id;
    INSERT INTO public.game_configuration_versions
      (id,game_id,version,engine_key,engine_version,supported_difficulties,game_config,
       max_session_duration_minutes,achievements_enabled,change_reason)
    VALUES (gen_random_uuid(),item.id,next_version,item.slug,coalesce(item.engine_version,item.engine),
       item.supported_difficulties,cfg,
       coalesce((SELECT max_session_duration_minutes FROM public.game_configuration_versions
                 WHERE game_id = item.id AND version = item.config_version),60),
       item.achievements_enabled,'Enable competitive virtual-coin rounds');
    UPDATE public.game_catalog SET game_config = cfg, config_version = next_version,
      updated_at = now() WHERE id = item.id;
    INSERT INTO public.audit_logs(id,action,target_type,target_id,metadata)
    VALUES (gen_random_uuid(),'GAME_CONFIG_SETTLEMENT_ENABLED','game_catalog',item.id::text,
      jsonb_build_object('slug',item.slug,'versionBefore',item.config_version,'versionAfter',next_version));
    changed := changed + 1;
  END LOOP;
  IF matched <> (CASE WHEN single_slug IS NULL THEN 60 ELSE 1 END) THEN
    RAISE EXCEPTION 'Found % matching games. Seed the catalog first or check the slug.',matched;
  END IF;
  IF single_slug IS NULL AND NOT EXISTS (SELECT 1 FROM public.audit_logs WHERE action = marker) THEN
    INSERT INTO public.audit_logs(id,action,target_type,target_id,metadata)
      VALUES (gen_random_uuid(),marker,'game_catalog','registered_games',jsonb_build_object('changed',changed));
  END IF;
  RAISE NOTICE 'Matched % games and updated %',matched,changed;
END;
$rollout$;
