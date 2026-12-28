import { useState } from "react";
import type { GameView } from "../engine/state";
import { Icon } from "./Icon";

type Member = GameView["party"][number];
const skillIcons: Record<string, string> = {
  攻击: "attack",
  医术: "skill:heal",
  偷取: "item",
  牵制: "降魔符",
  增益: "defense",
};

export function SkillBook({
  actor,
  party,
  onCast,
}: {
  actor: Member;
  party: Member[];
  onCast: (skillId: string, targetId: string) => void;
}) {
  const [preview, setPreview] = useState(false);
  const [selectedId, select] = useState<string>();
  const learned = actor.skills.length;
  const list = actor.skillBook.filter(
    (skill) => (skill.unlockLevel !== undefined) === preview,
  );
  const selected = list.find((skill) => skill.id === selectedId) ?? list[0];
  const remedy = preview
    ? undefined
    : actor.remedies?.find((item) => item.id === selected?.id);

  return (
    <div className="skillBook">
      <div className="skillIndex">
        <nav aria-label="学习状态">
          {([false, true] as const).map((upcoming) => (
            <button
              key={String(upcoming)}
              aria-pressed={preview === upcoming}
              onClick={() => {
                setPreview(upcoming);
                select(undefined);
              }}
            >
              {upcoming ? "等级解锁" : "已习得"}
              <small>
                {upcoming ? actor.skillBook.length - learned : learned}
              </small>
            </button>
          ))}
        </nav>
        <ul
          key={String(preview)}
          className="skillList"
          aria-label={preview ? "待解锁技能" : "已习得技能"}
        >
          {list.map((skill) => (
            <li key={skill.id}>
              <button
                aria-pressed={skill.id === selected?.id}
                aria-controls="skill-detail"
                onClick={() => select(skill.id)}
                data-kind={skill.kind}
              >
                <Icon id={skillIcons[skill.kind]} />
                <span>
                  {skill.name}
                  <small>
                    {skill.kind} · {skill.target}
                  </small>
                </span>
                <small>
                  {skill.unlockLevel === undefined
                    ? skill.cost + (skill.perAlly ? " 真气/人" : " 真气")
                    : "Lv. " + skill.unlockLevel}
                </small>
              </button>
            </li>
          ))}
          {!list.length && (
            <li className="skillEmpty">
              {preview ? "没有待解锁的等级技能" : "尚未习得技能"}
            </li>
          )}
        </ul>
      </div>
      <section id="skill-detail" className="skillDetail" aria-label="技能详情">
        {selected && (
          <div
            key={selected.id}
            className="skillLeaf"
            data-kind={selected.kind}
          >
            <div className="skillTitle">
              <Icon id={skillIcons[selected.kind]} />
              <div>
                <small>{selected.kind}</small>
                <h2>{selected.name}</h2>
              </div>
              {selected.unlockLevel !== undefined && (
                <span>Lv. {selected.unlockLevel} 习得</span>
              )}
            </div>
            <dl>
              <div>
                <dt>真气消耗</dt>
                <dd>
                  {selected.cost}
                  {selected.perAlly && " / 人"}
                </dd>
              </div>
              <div>
                <dt>施法目标</dt>
                <dd>{selected.target}</dd>
              </div>
            </dl>
            <h3>技能效果</h3>
            {selected.effects.map((effect, index) => (
              <p key={index}>{effect}</p>
            ))}
            {remedy && (
              <div className="fieldCast">
                <h3>探索施法</h3>
                <p>
                  消耗 {remedy.cost} 点真气，为所选队员恢复 {remedy.amount}{" "}
                  点生命。
                </p>
                <div className="castTargets">
                  {party.map((target) => {
                    const blocked = !actor.hp
                      ? "施法者已倒地"
                      : actor.mp < remedy.cost
                        ? "真气不足"
                        : !target.hp
                          ? "目标已倒地"
                          : target.hp >= target.maxHp
                            ? "生命已满"
                            : undefined;
                    return (
                      <button
                        key={target.actorId}
                        disabled={!!blocked}
                        aria-label={
                          actor.name + "对" + target.name + "施放" + remedy.name
                        }
                        onClick={() => onCast(remedy.id, target.actorId)}
                      >
                        治疗{target.name}
                        <small>
                          {blocked ?? target.hp + " / " + target.maxHp}
                        </small>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
