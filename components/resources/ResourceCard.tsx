import type { Resource } from "@/lib/resources";

interface ResourceCardProps {
  resource: Resource;
  pulse: boolean;
  animationDelay: number;
}

export default function ResourceCard({
  resource,
  pulse,
  animationDelay,
}: ResourceCardProps) {
  return (
    <a
      className={`nebula-card${pulse ? " is-pulse" : ""}`}
      data-category={resource.category}
      href={resource.link}
      target="_blank"
      rel="noopener noreferrer"
      style={{ "--enter-delay": `${animationDelay}s` } as React.CSSProperties}
    >
      <div className="nebula-card-icon">
        <i className={`fas ${resource.icon}`} />
      </div>
      <h3 className="nebula-card-title">{resource.title}</h3>
      <p className="nebula-card-desc">{resource.description}</p>
      <span className="nebula-card-tag">{resource.category}</span>
      <span className="nebula-card-arrow" aria-hidden="true">
        <i className="fas fa-arrow-up-right-from-square" />
      </span>
    </a>
  );
}
