import { useEffect, useRef, useState, type CSSProperties } from "react";
import { getAudio } from "@/audio/audio";
import { RulesIcon } from "@/components/book/UiIcons";
import { prefersReducedMotion } from "./motion";
import {
  bossAlert,
  bossActionHelp,
  bossHerbalGain,
  bossHerbsLocked,
  BOSS_FIRE_LINE,
  COMPARE_HELP,
  canRetreatBoss,
  isBossId,
  riteClock,
  sealLockNote,
  visibleBossActions,
  type BossItemId,
} from "@/content/bosses";
import { applyCast } from "@/content/cast";
import {
  combatantName,
  combatTitle,
  COMBAT_STATS,
  damageOn,
  guardStatus,
  isGuardSelectable,
  roundLines,
  shortFightRule,
  statusKind,
  touchesLeft,
  visibleGuardIds,
} from "@/content/combat";
import { foePicture, HERO_PICTURE, itemPicture, pictureSrc } from "@/content/film";
import { hitsLeft, shortFight } from "@/content/shortFights";
import { UI } from "@/content/ui";
import { A1C_TEXT } from "@/content/a1c";
import { needsDerenCheck, preCombatParagraphs, raspGuardOutside } from "@/engine/encounter";
import type { A1aGuardId, A1aRoundLog, GameState } from "@/engine/types";
import { useGame } from "@/game/GameProvider";
import { FilmCheck } from "./FilmCheck";
import { FilmDie } from "./FilmDie";
import { haptic } from "./haptics";
import { useBack } from "./useBack";
import { useTumble } from "./useTumble";

/** Both dice are in the air, then yours lies still while his still turns, then the blow. */
type Blow = "still" | "both" | "his" | "hit" | "last";

const MINE_MS = 750;
const HIS_MS = 850;
const HIT_MS = 640;
/** The blow that ends the fight: time slows, a stroke of blood goes over the screen, and one of them falls. */
const LAST_MS = 2700;

const SHORT: Record<BossItemId, string> = {
  herbal_kit: UI.fightHerbs,
  smoke_vial: UI.fightSmoke,
  fire_mix: UI.fightFire,
  steel_mirror: UI.fightMirror,
  record: UI.fightRecord,
  seal: UI.fightSeal,
};

const LONG: Record<BossItemId, string> = {
  herbal_kit: UI.bossHerbs,
  smoke_vial: UI.bossSmoke,
  fire_mix: UI.bossFire,
  steel_mirror: UI.bossMirror,
  record: UI.bossRecord,
  seal: UI.bossSeal,
};

const PICTURE: Record<BossItemId, string> = {
  herbal_kit: "herbal_kit",
  smoke_vial: "smoke_vial",
  fire_mix: "fire_mix",
  steel_mirror: "steel_mirror",
  record: "father_order",
  seal: "seal_sketch",
};

function keyOf(log: A1aRoundLog | null | undefined): string {
  return log ? `${log.round}:${log.participants.map((entry) => `${entry.id}${entry.die}`).join()}` : "";
}

function useBlow(log: A1aRoundLog | null | undefined, over: boolean, wooden: boolean): [Blow, () => void] {
  const [blow, setBlow] = useState<Blow>("still");
  const key = keyOf(log);
  const seen = useRef(key);
  const latest = useRef(log);
  latest.current = log;
  const ends = useRef(over);
  // Wood on wood: no slow last blow and no blood.
  ends.current = over && !wooden;

  useEffect(() => {
    const log = latest.current;
    if (!log || seen.current === key) return;
    const strike = () => {
      const hurt = damageOn(log, "kalian") > 0;
      const struck = log.hits.length > 0;
      getAudio().playEffect(wooden && struck ? "parry" : hurt ? "hurt" : struck ? "hit" : log.participants.length ? "parry" : "heal");
      haptic(hurt ? "hurt" : struck ? "strike" : "land");
    };
    if (log.participants.length) getAudio().playEffect("diceRoll");
    // Nobody throws in the smoke, or under the seal: then there is nothing to wait for.
    if (prefersReducedMotion() || log.participants.length === 0) {
      seen.current = key;
      strike();
      setBlow("still");
      return;
    }
    // A fight can also end without a wound. Then nobody falls.
    const last = ends.current && (damageOn(log, "kalian") > 0 || log.hits.length > 0);
    const end = () => {
      getAudio().playEffect("lastBlow");
      getAudio().dipMusic(LAST_MS);
      haptic("last");
    };
    setBlow("both");
    haptic("roll");
    const timers = [
      window.setTimeout(() => { setBlow("his"); getAudio().playEffect("diceLand"); haptic("land"); }, MINE_MS),
      window.setTimeout(() => { setBlow(last ? "last" : "hit"); if (last) end(); else strike(); }, MINE_MS + HIS_MS),
      window.setTimeout(() => { seen.current = key; setBlow("still"); }, MINE_MS + HIS_MS + (last ? LAST_MS : HIT_MS)),
    ];
    return () => timers.forEach((id) => window.clearTimeout(id));
  }, [key, wooden]);

  // The round is known one render before the dice start: nothing of it may flash up.
  return [log && seen.current !== key && blow === "still" ? "both" : blow, () => { seen.current = key; setBlow("still"); }];
}

export function FilmFight({
  onClose,
  onResumeStory,
  onRetreat,
}: {
  onClose: () => void;
  onResumeStory: () => void;
  onRetreat: () => void;
}) {
  const { state, dispatch } = useGame();
  const encounter = state.encounter!;
  const log = encounter.lastRound;
  const wooden = Boolean(shortFight(encounter.id)?.wooden);
  const [blow, endBlow] = useBlow(log, encounter.phase === "victory" || encounter.phase === "defeat", wooden);
  const last = blow === "last";
  const [help, setHelp] = useState(false);
  const tumble = useTumble(blow === "both" || blow === "his");
  const main = useRef<HTMLButtonElement>(null);
  /** A fight opened again shows no old blow. */
  const wounded = useRef(false);
  if (blow === "hit" || last) wounded.current = true;
  const row = useRef<{ actions: BossItemId[]; seal: string | null; retreat: boolean } | null>(null);
  const pending = needsDerenCheck(encounter);
  const over = encounter.phase === "victory" || encounter.phase === "defeat";
  const quiet = encounter.branch === "quiet" && encounter.aftermathRevealed;
  const settled = encounter.phase === "combat" && encounter.combatStarted &&
    encounter.lastResolvedRound === encounter.round && blow === "still";

  // One button carries the whole fight: the next round opens by itself once the blow is seen.
  useEffect(() => {
    if (settled) dispatch({ type: "encounterAdvance" });
  }, [settled, dispatch]);
  // With two against him he goes on striking at the same one, until the reader touches the other.
  const next = encounter.phase === "combat" && !encounter.selectedTarget
    ? [log?.targetId, ...visibleGuardIds(encounter)].find((id) => id && isGuardSelectable(encounter, id))
    : undefined;
  useEffect(() => {
    if (next) dispatch({ type: "encounterSelect", guardId: next });
  }, [next, dispatch]);
  useEffect(() => {
    if (quiet) onResumeStory();
  }, [quiet, onResumeStory]);
  useEffect(() => {
    if (blow === "still") main.current?.focus({ preventScroll: true });
  }, [blow, pending]);
  useBack(!pending, over && blow === "still" ? onResumeStory : onClose);
  useBack(help, () => setHelp(false));

  if (pending) {
    const cellar = encounter.id === "a1c";
    return (
      <FilmCheck
        picture={foePicture(encounter, cellar ? "g1" : "g2")}
        title={cellar ? UI.storyCheckTitle : applyCast(UI.derenCheck)}
        text={cellar ? UI.parryPrompt : applyCast(UI.derenPrompt)}
        value={encounter.derenRoll ?? undefined}
        outcome={preCombatParagraphs(encounter)}
        rollLabel={cellar ? UI.throwDice : applyCast(UI.throwForDeren)}
        goLabel={encounter.branch === "quiet" ? UI.readOn : UI.startCombat}
        onRoll={() => dispatch({ type: "encounterDeren" })}
        onGo={() => dispatch({ type: "encounterBegin" })}
        onClose={onClose}
      />
    );
  }

  const moving = blow === "both" || blow === "his";
  const busy = blow !== "still" || settled;
  const foes = visibleGuardIds(encounter);
  const target = (blow !== "still" || over ? log?.targetId : encounter.selectedTarget) ??
    foes.find((id) => encounter.guards[id].active && encounter.guards[id].hp > 0) ?? foes[0]!;
  const mine = log?.participants.find((entry) => entry.id === "kalian");
  const rolled = (log?.participants ?? []).filter((entry) => entry.id !== "kalian");
  const his = rolled.find((entry) => entry.id === log?.targetId);
  const hp = wooden ? hitsLeft(encounter) + (moving && damageOn(log, "kalian") > 0 ? 1 : 0) : shownHp(state, log, "kalian", moving);
  const heroMax = wooden ? shortFight(encounter.id)!.hitsToLose : state.maxHealth;
  const hurt = (blow === "hit" || last) && damageOn(log, "kalian") > 0;
  const struck = (blow === "hit" || last) && Boolean(log?.hits.some((entry) => entry.from === "kalian"));
  // The wound is still drying when the next round opens, so it stays until the dice are thrown again.
  const seen = blow === "hit" || last || blow === "still";
  const cutFoe = !wooden && seen && wounded.current && log?.hits.some((entry) => entry.from === "kalian") ? `foe:${keyOf(log)}` : null;
  const cutHero = !wooden && seen && wounded.current && damageOn(log, "kalian") > 0 ? `hero:${keyOf(log)}` : null;
  // The row keeps its buttons while the dice turn, so nothing moves under the finger.
  const orders = { actions: visibleBossActions(state), seal: sealLockNote(state), retreat: canRetreatBoss(state) };
  if (!busy) row.current = orders;
  const shown = busy ? row.current ?? orders : orders;
  const boss = isBossId(encounter.id);
  const things: Array<{ id: BossItemId; why: string | null }> = over || !boss ? [] : [
    ...shown.actions.map((id) => ({ id, why: bossHerbsLocked(state, id) ? UI.herbsFull : null })),
    ...(shown.seal ? [{ id: "seal" as const, why: shown.seal }] : []),
  ];
  // Once the lid is spoiled the clock only repeats itself, so it is said before the first throw.
  const said = riteClock(state);
  const clock = said && (!log || !state.flags.includes("seal_delayed")) ? applyCast(said) : null;
  const alerts = blow === "still" && !over
    ? [bossAlert(state), clock, shortFightRule(encounter),
        encounter.bossFireUsed && encounter.round === 1 ? BOSS_FIRE_LINE : null].filter(Boolean) as string[]
    : [];

  return (
    <div
      className={["film-fight", hurt ? "is-hurt" : "", struck ? "is-struck" : "", wooden ? "is-wooden" : hp <= 5 && !moving ? "is-weak" : "", over && !moving ? (encounter.phase === "victory" ? "is-won" : "is-lost") : "", last ? "is-last" : ""].filter(Boolean).join(" ")}
      role="dialog"
      aria-modal="true"
      aria-label={combatTitle(encounter)}
      // The slow blow never holds up a reader: a touch ends it.
      onClickCapture={(event) => { if (last) { event.stopPropagation(); endBlow(); } }}
    >
      <div className="film-scene">
      <div className="film-duel" aria-hidden="true">
        <div className="film-foe-pane">
          {foes.map((id) => (
            <img key={id} src={pictureSrc(foePicture(encounter, id))} alt="" className={id === target ? "is-shown" : ""} />
          ))}
          {cutFoe ? <Cut key={cutFoe} src={pictureSrc(foePicture(encounter, target))} from={84} to={42} /> : null}
        </div>
        <div className="film-hero-pane">
          <img src={pictureSrc(HERO_PICTURE)} alt="" />
          {cutHero ? <Cut key={cutHero} src={pictureSrc(HERO_PICTURE)} from={106} to={62} /> : null}
        </div>
        <svg className="film-blade" viewBox="0 0 390 145" preserveAspectRatio="none">
          <path className="film-blade-flash" d="M0 145L390 0V11L0 136Z" />
          <image className="film-blade-paint" href="/images/ui/paint-seam.webp" x="-14" y="-16" width="418" height="32"
            preserveAspectRatio="none" transform="matrix(1 -0.359 0 1 0 141)" />
        </svg>
      </div>
      <div className="film-foes">
        {foes.map((id) => {
          const selectable = foes.length > 1 && isGuardSelectable(encounter, id) && !busy;
          const life = shownHp(state, log, id, moving);
          const max = encounter.bossMaxHp ?? shortFight(encounter.id)?.foeHp ?? COMBAT_STATS.guardHp;
          const falling = moving && statusKind(encounter, id) === "down" && (log?.guardHp?.[id]?.before ?? 0) > 0;
          const status = falling ? null : guardStatus(encounter, id);
          const card = (
            <>
              <span className="film-name">{combatantName(id, encounter)}</span>
              <span className="film-life">{status ?? (wooden ? touchesLeft(life) : UI.lifeOf.replace("{n}", String(life)).replace("{max}", String(max)))}</span>
              <Bar value={life} max={max} foe />
            </>
          );
          return foes.length > 1 ? (
            <button key={id} type="button" className={id === target ? "film-card is-target" : "film-card"} disabled={!selectable}
              aria-pressed={id === target} onClick={() => dispatch({ type: "encounterSelect", guardId: id })}>{card}</button>
          ) : <div key={id} className="film-card is-alone">{card}</div>;
        })}
      </div>
      <button type="button" className="film-rule" aria-label={UI.fightRules} title={UI.fightRules} aria-expanded={help} onClick={() => setHelp(!help)}>
        <RulesIcon />
      </button>

      <div className="film-dice">
        <span className="film-die-mine">
          <FilmDie value={blow === "both" || !mine ? tumble : mine.die} rolling={blow === "both"} label={combatantName("kalian")} />
          {mine && blow !== "both" ? <b className={!moving && his && mine.total > his.total ? "is-more" : ""}>{mine.total}</b> : null}
        </span>
        <span className="film-die-his">
          {(rolled.length ? rolled : [null]).map((entry, index) => (
            <span key={entry?.id ?? index}>
              <FilmDie foe value={moving || !entry ? tumble : entry.die} rolling={moving}
                label={entry ? combatantName(entry.id, encounter) : UI.die} />
              {entry && !moving ? <b>{entry.total}</b> : null}
            </span>
          ))}
        </span>
      </div>
      <div className="film-hero">
        <span className="film-name">{combatantName("kalian")}</span>
        <span className="film-life">{wooden ? touchesLeft(hp) : UI.lifeOf.replace("{n}", String(hp)).replace("{max}", String(heroMax))}</span>
        <Bar value={hp} max={heroMax} />
      </div>
      </div>

      <div className="film-orders">
        <div className="film-says" aria-live="polite">
          {log || !alerts.length ? <p>{says(state, log, blow)}</p> : null}
          {alerts.map((line) => <p key={line}>{line}</p>)}
        </div>
        {things.length ? (
          <div className="film-things">
            {things.map(({ id, why }) => (
              <button key={id} type="button" className="film-thing" disabled={busy || Boolean(why)} aria-label={LONG[id]}
                onClick={() => dispatch({ type: "encounterResolve", itemId: id })}>
                <img src={itemPicture(PICTURE[id])} alt="" />
                <span>{SHORT[id]}{id === "herbal_kit" && !why ? ` +${bossHerbalGain(state)}` : ""}</span>
              </button>
            ))}
          </div>
        ) : null}
        {things.filter(({ why }) => why).map(({ id, why }) => (
          <p key={id} className="film-why"><Lock />{why}</p>
        ))}
        {/* The main one stands on the right, where the thumb is. */}
        <div className="film-row">
          {!over && boss && shown.retreat ? (
            <button type="button" className="film-plain" disabled={busy} aria-label={UI.bossRetreat} onClick={onRetreat}>{UI.fightRetreat}</button>
          ) : null}
          {over ? (
            <button ref={main} type="button" className="film-main" disabled={busy} onClick={onResumeStory}>{busy ? "…" : UI.readOn}</button>
          ) : (
            <button ref={main} type="button" className="film-main" disabled={busy || !encounter.selectedTarget}
              onClick={() => dispatch({ type: "encounterResolve" })}>
              {busy ? "…" : UI.throwDice}
            </button>
          )}
        </div>
      </div>
      {help ? (
        <div className="film-rules" role="dialog" aria-modal="true" aria-label={UI.combatHelpTitle} onClick={() => setHelp(false)}>
          <h2>{UI.combatHelpTitle}</h2>
          <p>{boss ? COMPARE_HELP : wooden ? UI.sparHelp : encounter.id === "kilns_guard_fight" ? UI.ivorHelp : encounter.id === "boat_found_fight" ? UI.steersmanHelp : shortFight(encounter.id) ? UI.apronHelp : UI.combatHelp}</p>
          {things.length ? (
            <ul>
              {things.map(({ id, why }) => (
                <li key={id}>
                  <img src={itemPicture(PICTURE[id])} alt="" />
                  <span><strong>{SHORT[id]}</strong>{why ?? bossActionHelp(id)}</span>
                </li>
              ))}
            </ul>
          ) : null}
          <button type="button" className="film-main" onClick={() => setHelp(false)}>{UI.backToFight}</button>
        </div>
      ) : null}
      <div className="film-pain" aria-hidden="true" />
      {last ? <div className="film-last" aria-hidden="true"><span /></div> : null}
    </div>
  );
}

/** The painting of the one who is hit, in two parts along the way of the blade: under the chin, never through the eyes. */
function Cut({ src, from, to }: { src: string; from: number; to: number }) {
  return (
    <div className="film-cut" style={{ "--from": `${from}%`, "--to": `${to}%` } as CSSProperties}>
      <div className="is-upper"><img src={src} alt="" /></div>
      <div className="is-lower"><img src={src} alt="" /></div>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none">
        <path className="is-steel" d={`M0 ${from - 0.5}L100 ${to - 0.4}V${to + 0.6}L0 ${from + 0.5}Z`} />
        <image className="is-wound" href="/images/ui/paint-red.webp" x="14" y="-3.4" width="78" height="6.8" preserveAspectRatio="none"
          transform={`matrix(1 ${(to - from) / 100} 0 1 0 ${from})`} />
      </svg>
    </div>
  );
}

function Lock() {
  return (
    <svg className="film-lock" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M7 11V8a5 5 0 0 1 10 0v3M5.500 11h13v9h-13z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  );
}

function Bar({ value, max, foe }: { value: number; max: number; foe?: boolean }) {
  return (
    <span className={foe ? "film-bar is-foe" : "film-bar"} aria-hidden="true">
      <span style={{ width: `${Math.max(0, Math.min(100, (value / max) * 100))}%` }} />
    </span>
  );
}

/** While the dice turn, the life from before the blow stays on the screen. */
function shownHp(state: GameState, log: A1aRoundLog | null | undefined, id: "kalian" | A1aGuardId, moving: boolean): number {
  if (id === "kalian") return moving && log?.kalianHp ? log.kalianHp.before : state.health;
  return moving && log?.guardHp?.[id] ? log.guardHp[id].before : state.encounter?.guards[id].hp ?? 0;
}

function says(state: GameState, log: A1aRoundLog | null | undefined, blow: Blow): string {
  const encounter = state.encounter!;
  if (blow === "both") return UI.diceRolling;
  if (blow === "his") {
    const mine = log?.participants.find((entry) => entry.id === "kalian");
    return mine ? UI.yourTotal.replace("{n}", String(mine.total)) : UI.diceRolling;
  }
  if (!log) return UI.fightOpening;
  const lines = roundLines(log, encounter);
  const short = shortFight(encounter.id);
  if (encounter.phase === "victory") lines.push(short ? (short.wooden ? UI.sparWon : UI.apronWon) : UI.combatWonLine);
  if (encounter.phase === "defeat") lines.push(short ? (short.wooden ? UI.sparLost : encounter.id === "kilns_guard_fight" ? UI.ivorLost : encounter.id === "boat_found_fight" ? UI.steersmanLost : UI.apronLost) : UI.combatLostLine);
  if (encounter.phase === "combat" && raspGuardOutside(encounter) && encounter.guards.g1.hp <= 0) {
    lines.push(applyCast(A1C_TEXT.raspOutside));
  }
  return lines.join(" ");
}
