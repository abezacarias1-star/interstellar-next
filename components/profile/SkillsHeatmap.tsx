import type { Skill } from "@/lib/profile";
import { Info, Layers, Users, Wrench } from "lucide-react";
import Icon from "@/components/ui/Icon";

const LABELS = ["", "Learning", "Basic", "Proficient", "Advanced", "Expert"];

interface SkillsHeatmapProps {
  technical: Skill[];
  soft: Skill[];
}

export default function SkillsHeatmap({ technical, soft }: SkillsHeatmapProps) {
  return (
    <div className="content-panel profile-skills-card">
      <h3>
        <Icon icon={Layers} /> Skills Heatmap
      </h3>
      <div className="skills-heatmap">
        <div className="skills-col">
          <h4 className="skills-col-title">
            <Icon icon={Wrench} /> Technical
          </h4>
          <div className="skill-bar-list" id="technicalSkills">
            {technical.map((skill) => (
              <SkillBar key={skill.name} skill={skill} />
            ))}
          </div>
        </div>
        <div className="skills-col">
          <h4 className="skills-col-title">
            <Icon icon={Users} /> Soft Skills
          </h4>
          <div className="skill-bar-list" id="softSkills">
            {soft.map((skill) => (
              <SkillBar key={skill.name} skill={skill} />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function SkillBar({ skill }: { skill: Skill }) {
  const level = Math.max(1, Math.min(5, skill.level));
  const pct = (level / 5) * 100;
  const label = LABELS[level] ?? "";

  return (
    <div className="skill-bar-row">
      <div className="skill-bar-label">
        <span className="skill-bar-name">{skill.name}</span>
        <span className={`skill-bar-level skill-lvl-${level}`}>{label}</span>
      </div>
      <div className="skill-bar-track">
        <div
          className={`skill-bar-fill skill-lvl-fill-${level}`}
          style={{ width: `${pct}%` }}
        />
      </div>
      <div className="skill-bar-proof">
        <Icon icon={Info} /> Listed in skills — add projects or
        experience to verify.
      </div>
    </div>
  );
}
