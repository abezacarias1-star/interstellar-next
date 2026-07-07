"use client";

import {
  formatPosted,
  locationIcon,
  type Internship,
} from "@/lib/internships";
import { Star } from "lucide-react";
import Icon from "@/components/ui/Icon";
import { faIcon } from "@/components/ui/icon-map";

export type MatchPct = number | null;

export function matchBadgeClass(pct: MatchPct): string {
  if (pct === null) return "match-none";
  if (pct >= 75) return "match-high";
  if (pct >= 55) return "match-mid";
  if (pct >= 35) return "match-low-mid";
  return "match-low";
}

export function matchBadgeLabel(pct: MatchPct): string {
  if (pct === null) return "No Profile";
  return `${pct}% Match`;
}

interface InternshipCardProps {
  internship: Internship;
  matchPct: MatchPct;
  studentSkills: string[];
  animationDelay: number;
  onSelect: (internship: Internship) => void;
}

export default function InternshipCard({
  internship,
  matchPct,
  studentSkills,
  animationDelay,
  onSelect,
}: InternshipCardProps) {
  const required = internship.requiredSkills ?? [];
  const locIcon = locationIcon(internship.location);
  const badgeCls = matchBadgeClass(matchPct);

  return (
    <div
      className="exp-card"
      data-id={internship.id}
      data-match={matchPct ?? 0}
      onClick={() => onSelect(internship)}
      style={{ "--enter-delay": `${animationDelay}s` } as React.CSSProperties}
    >
      <div className="exp-card-top">
        <div>
          <p className="exp-card-company">{internship.companyName}</p>
          <h3 className="exp-card-role">{internship.roleTitle}</h3>
        </div>
        <div className="exp-card-badges">
          <span className={`exp-match-badge ${badgeCls}`}>
            {matchBadgeLabel(matchPct)}
          </span>
          {internship.isExclusive ? (
            <span className="exc-badge">
              <Icon icon={Star} /> Exclusive
            </span>
          ) : null}
        </div>
      </div>

      <div className="exp-card-location">
        <Icon icon={faIcon(locIcon)} /> {internship.location || ""}
      </div>

      <p className="exp-card-desc">{internship.description || ""}</p>

      <div className="exp-card-skills">
        {required.map((skill) => {
          const skLc = skill.toLowerCase();
          const hit = studentSkills.some(
            (s) => s === skLc || s.includes(skLc) || skLc.includes(s),
          );
          return (
            <span
              key={skill}
              className={`exp-skill-chip${hit ? " matched" : ""}`}
            >
              {skill}
            </span>
          );
        })}
      </div>

      <div className="exp-card-footer">
        <span className="exp-card-posted">
          Posted {formatPosted(internship.posted)}
        </span>
        <button
          type="button"
          className="exp-apply-btn"
          data-id={internship.id}
          onClick={(event) => {
            event.stopPropagation();
            onSelect(internship);
          }}
        >
          View Details
        </button>
      </div>
    </div>
  );
}
