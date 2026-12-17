import { formatGb, useI18n } from "../i18n";
import type { MessageKey } from "../locales/fr";
import type { RamTierId, SystemInfo } from "../types";

const TIER_ORDER: RamTierId[] = ["min", "medium", "optimal", "max"];

/** Same estimate as the server (server/src/system.ts): about 128 MB per player after a 768 MB base. */
function estimatePlayers(memoryMb: number, cores: number): number {
  if (memoryMb <= 768) return 1;
  const ramPlayers = Math.floor((memoryMb - 768) / 128);
  const coreCap = Math.max(4, cores * 25);
  return Math.max(1, Math.min(ramPlayers, coreCap));
}

type Props = {
  system: SystemInfo | null;
  memoryMb: number;
  onPick?: (memoryMb: number) => void;
};

/** Shows the RAM tiers the current machine can handle: minimum, medium, optimal and maximum. */
export function RamPlan({ system, memoryMb, onPick }: Props) {
  const { lang, t } = useI18n();
  const gb = (mb: number) => formatGb(mb, lang, t("common.gb"));
  const plan = system?.memoryPlan;
  if (!plan) return null;

  const cores = plan.cores || system?.cores || 1;
  const currentPlayers = estimatePlayers(memoryMb, cores);

  return (
    <div className="ram-plan">
      <strong className="ram-plan-title">{t("ram.title")}</strong>
      <p className="hint">
        {t("ram.subtitle", {
          total: gb(plan.totalRamMb),
          cores: plan.cores,
          max: gb(plan.maxRamMb),
        })}
      </p>
      <div className="ram-tier-grid">
        {TIER_ORDER.map((id) => {
          const tier = plan.tiers.find((item) => item.id === id);
          if (!tier) return null;
          const active = memoryMb === tier.memoryMb;
          const desc = t(`ram.tier.${id}Desc` as MessageKey, { players: tier.players });
          const body = (
            <>
              <span className="ram-tier-label">{t(`ram.tier.${id}` as MessageKey)}</span>
              <span className="ram-tier-size">{gb(tier.memoryMb)}</span>
              <span className="ram-tier-players">{t("ram.players", { count: tier.players })}</span>
              <span className="ram-tier-desc">{desc}</span>
            </>
          );
          return onPick ? (
            <button
              key={id}
              type="button"
              className={active ? "ram-tier active" : "ram-tier"}
              aria-pressed={active}
              title={desc}
              onClick={() => onPick(tier.memoryMb)}
            >
              {body}
            </button>
          ) : (
            <div key={id} className={active ? "ram-tier active" : "ram-tier"}>
              {body}
            </div>
          );
        })}
      </div>
      <p className="ram-current">{t("ram.current", { memory: gb(memoryMb), players: currentPlayers })}</p>
      <p className="hint">{t("ram.note")}</p>
    </div>
  );
}
